/**
 * The deterministic core: days, streaks, XP, and who gets paid what.
 *
 * Pure functions, no database, no clock of its own. Everything that decides
 * money lives here so it can be tested with hand-worked examples, and so no
 * part of it can quietly depend on a client-supplied timestamp.
 *
 * There is no randomness anywhere in this file, by design. Outcomes come from
 * effort only: check-ins, streak length, completion. The competition bars
 * chance-based mechanics and this is where that rule is actually kept.
 */

export const MS_PER_DAY = 86_400_000
export const LUNA_PER_NIM = 100_000

/**
 * Which day of the challenge a moment falls on. Day 0 is the start day.
 * Returns null when the moment is outside the challenge window, which is what
 * stops someone checking in before a challenge opens or after it closes.
 */
export function dayIndexFor(startsAt: Date, durationDays: number, at: Date): number | null {
  const elapsed = at.getTime() - startsAt.getTime()
  if (elapsed < 0) return null
  const index = Math.floor(elapsed / MS_PER_DAY)
  return index >= durationDays ? null : index
}

/** Longest run of consecutive day indexes. Order of the input does not matter. */
export function bestStreak(dayIndexes: number[]): number {
  if (dayIndexes.length === 0) return 0
  const sorted = [...new Set(dayIndexes)].sort((a, b) => a - b)
  let best = 1
  let run = 1
  for (let i = 1; i < sorted.length; i++) {
    run = sorted[i] === sorted[i - 1] + 1 ? run + 1 : 1
    if (run > best) best = run
  }
  return best
}

/**
 * The run that is still alive as of `today`.
 *
 * A streak survives one missed day only in the sense that today itself has not
 * been missed yet: if the last check-in was yesterday the run is live, if it
 * was the day before that the run is broken. Anything looser and the streak
 * stops meaning anything.
 */
export function currentStreak(dayIndexes: number[], today: number): number {
  if (dayIndexes.length === 0) return 0
  const days = new Set(dayIndexes)
  let cursor = days.has(today) ? today : today - 1
  if (!days.has(cursor)) return 0
  let run = 0
  while (days.has(cursor)) {
    run++
    cursor--
  }
  return run
}

/** Flat per check-in, plus a bonus that grows with the streak it belongs to. */
export function xpFor(checkinCount: number, best: number): number {
  return checkinCount * 10 + Math.max(0, best - 1) * 5
}

export interface BadgeAward {
  id: string
  label: string
  earned: boolean
}

export function badgesFor(args: {
  checkinCount: number
  bestStreak: number
  completed: boolean
  challengesFinished: number
}): BadgeAward[] {
  return [
    { id: 'first-step', label: 'First check-in', earned: args.checkinCount >= 1 },
    { id: 'week-one', label: '7 day streak', earned: args.bestStreak >= 7 },
    { id: 'fortnight', label: '14 day streak', earned: args.bestStreak >= 14 },
    { id: 'finisher', label: 'Finished a challenge', earned: args.completed },
    { id: 'repeat', label: 'Finished three challenges', earned: args.challengesFinished >= 3 },
  ]
}

export interface StandingInput {
  userId: string
  address: string | null
  checkinCount: number
  bestStreak: number
  /** Only confirmed stakes are counted. A pending stake is not money. */
  stakeConfirmed: boolean
}

export interface Standing extends StandingInput {
  completed: boolean
  xp: number
  rank: number
}

/**
 * Leaderboard order: check-ins first, then longest streak, then user id.
 *
 * The user id tiebreak exists so the ordering is stable and reproducible from
 * public data rather than depending on whatever order the database returned.
 */
export function rankStandings(entries: StandingInput[], targetCheckins: number): Standing[] {
  return [...entries]
    .map((e) => ({
      ...e,
      completed: e.checkinCount >= targetCheckins,
      xp: xpFor(e.checkinCount, e.bestStreak),
      rank: 0,
    }))
    .sort(
      (a, b) =>
        b.checkinCount - a.checkinCount ||
        b.bestStreak - a.bestStreak ||
        a.userId.localeCompare(b.userId),
    )
    .map((e, i) => ({ ...e, rank: i + 1 }))
}

export interface PayoutLine {
  userId: string
  address: string
  amountLuna: bigint
  /** Whole-number weight this share was computed from. Shown in the UI. */
  weight: number
}

export interface SettlementResult {
  potLuna: bigint
  lines: PayoutLine[]
  /** Anything integer division could not divide, handed to the top-ranked winner. */
  remainderLuna: bigint
  /** Confirmed stakers who did not finish. Their stake funds the pot. */
  forfeited: string[]
  /** Confirmed stakers with no usable payout address, so nothing can be sent. */
  unpayable: string[]
}

/**
 * Work out who gets paid what.
 *
 * Two rules, both effort-based:
 *  - equal_split: every finisher takes an equal share of the pot
 *  - top_streak: shares are weighted by each finisher's best streak
 *
 * Everything is bigint Luna. No floats touch a money figure at any point, and
 * the remainder from integer division is assigned rather than lost, so the sum
 * of the lines always equals the pot exactly. That invariant is tested.
 *
 * When nobody finishes there is nothing to divide, and the function says so by
 * returning no lines. It never invents a winner.
 */
export function settle(args: {
  standings: Standing[]
  stakeLuna: bigint
  payoutRule: 'equal_split' | 'top_streak'
}): SettlementResult {
  const stakers = args.standings.filter((s) => s.stakeConfirmed)
  const potLuna = args.stakeLuna * BigInt(stakers.length)

  const finishers = stakers.filter((s) => s.completed)
  const forfeited = stakers.filter((s) => !s.completed).map((s) => s.userId)
  const unpayable = finishers.filter((s) => !s.address).map((s) => s.userId)
  const payable = finishers.filter((s): s is Standing & { address: string } => Boolean(s.address))

  if (potLuna === 0n || payable.length === 0) {
    return { potLuna, lines: [], remainderLuna: potLuna, forfeited, unpayable }
  }

  const weights = payable.map((s) =>
    args.payoutRule === 'top_streak' ? Math.max(1, s.bestStreak) : 1,
  )
  const totalWeight = BigInt(weights.reduce((a, b) => a + b, 0))

  const lines: PayoutLine[] = payable.map((s, i) => ({
    userId: s.userId,
    address: s.address,
    weight: weights[i],
    amountLuna: (potLuna * BigInt(weights[i])) / totalWeight,
  }))

  const distributed = lines.reduce((sum, l) => sum + l.amountLuna, 0n)
  const remainderLuna = potLuna - distributed

  // Rank order is already stable, so the remainder always lands in the same
  // place for the same inputs. Reproducible from public data.
  if (remainderLuna > 0n) lines[0].amountLuna += remainderLuna

  return { potLuna, lines, remainderLuna, forfeited, unpayable }
}

export function lunaToNim(luna: bigint | string | number, decimals = 2): string {
  const value = typeof luna === 'bigint' ? luna : BigInt(luna || 0)
  const whole = value / BigInt(LUNA_PER_NIM)
  const fraction = value % BigInt(LUNA_PER_NIM)
  if (decimals === 0) return whole.toString()
  const frac = fraction.toString().padStart(5, '0').slice(0, decimals)
  return `${whole}.${frac}`
}

export function nimToLuna(nim: string | number): bigint {
  const text = String(nim).trim()
  if (!/^\d*(\.\d*)?$/.test(text) || text === '' || text === '.') {
    throw new Error(`not a valid NIM amount: ${nim}`)
  }
  const [whole, fraction = ''] = text.split('.')
  const padded = fraction.padEnd(5, '0').slice(0, 5)
  return BigInt(whole || '0') * BigInt(LUNA_PER_NIM) + BigInt(padded || '0')
}
