import 'server-only'
import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { db, schema } from '@/lib/db'
import { formatAddress } from '@/lib/nimiq/address'
import {
  currentStreak as computeCurrentStreak,
  bestStreak as computeBestStreak,
  dayIndexFor,
  rankStandings,
  settle,
  type Standing,
} from '@/lib/scoring'

export const CATEGORIES = ['fitness', 'learning', 'finance', 'wellness', 'productivity'] as const
export type Category = (typeof CATEGORIES)[number]

export const PAYOUT_RULES = ['equal_split', 'top_streak'] as const
export type PayoutRule = (typeof PAYOUT_RULES)[number]

export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  const suffix = Math.random().toString(36).slice(2, 7)
  return `${base || 'challenge'}-${suffix}`
}

export interface ChallengeView {
  id: string
  slug: string
  title: string
  description: string
  category: string
  payoutRule: PayoutRule
  status: string
  stakeLuna: string
  currency: string
  hostAddress: string | null
  hostUserId: string
  hostName: string | null
  startsAt: Date
  endsAt: Date
  durationDays: number
  targetCheckins: number
  participantCount: number
  confirmedStakeCount: number
  potLuna: string
  /** Which day of the challenge it is right now, or null when outside the window. */
  todayIndex: number | null
  hasStarted: boolean
  hasEnded: boolean
}

function toView(
  row: typeof schema.challenges.$inferSelect,
  counts: { participants: number; confirmedStakes: number },
  hostName: string | null,
  now: Date,
): ChallengeView {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category: row.category,
    payoutRule: row.payoutRule as PayoutRule,
    status: row.status,
    stakeLuna: row.stakeLuna,
    currency: row.currency,
    hostAddress: row.hostAddress ? formatAddress(row.hostAddress) : null,
    hostUserId: row.hostUserId,
    hostName,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    durationDays: row.durationDays,
    targetCheckins: row.targetCheckins,
    participantCount: counts.participants,
    confirmedStakeCount: counts.confirmedStakes,
    potLuna: (BigInt(row.stakeLuna) * BigInt(counts.confirmedStakes)).toString(),
    todayIndex: dayIndexFor(row.startsAt, row.durationDays, now),
    hasStarted: now >= row.startsAt,
    hasEnded: now >= row.endsAt,
  }
}

export async function listChallenges(filter?: {
  category?: string
  status?: string
  /** Which chain's challenges to show. Omitted means both, which only the health check wants. */
  network?: string
}) {
  const now = new Date()
  const where = [
    filter?.category ? eq(schema.challenges.category, filter.category) : undefined,
    filter?.status ? eq(schema.challenges.status, filter.status) : undefined,
    // Without this the two chains share one feed, and a testnet challenge with
    // a free-money pot sits next to a mainnet one worth real NIM.
    filter?.network ? eq(schema.challenges.network, filter.network) : undefined,
  ].filter(Boolean)

  const rows = await db
    .select()
    .from(schema.challenges)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(schema.challenges.createdAt))
    .limit(60)

  if (rows.length === 0) return []

  const ids = rows.map((r) => r.id)

  // Independent of each other, so one round trip instead of two.
  const [counts, hosts] = await Promise.all([
    db
      .select({
        challengeId: schema.participants.challengeId,
        participants: sql<number>`count(*)::int`,
        confirmedStakes: sql<number>`count(*) filter (where ${schema.participants.stakeStatus} = 'confirmed')::int`,
      })
      .from(schema.participants)
      .where(inArray(schema.participants.challengeId, ids))
      .groupBy(schema.participants.challengeId),
    db
      .select({ id: schema.users.id, displayName: schema.users.displayName })
      .from(schema.users)
      .where(inArray(schema.users.id, [...new Set(rows.map((r) => r.hostUserId))])),
  ])

  const countBy = new Map(counts.map((c) => [c.challengeId, c]))
  const hostBy = new Map(hosts.map((h) => [h.id, h.displayName]))

  return rows.map((row) =>
    toView(
      row,
      countBy.get(row.id) ?? { participants: 0, confirmedStakes: 0 },
      hostBy.get(row.hostUserId) ?? null,
      now,
    ),
  )
}

export interface LeaderboardRow extends Standing {
  displayName: string | null
  /** Present only when the person completed the X round trip, so it is proof. */
  xHandle: string | null
  xAvatarUrl: string | null
  isYou: boolean
}

export interface ChallengeDetail {
  challenge: ChallengeView
  leaderboard: LeaderboardRow[]
  you: {
    joined: boolean
    stakeStatus: string
    stakeMemo: string | null
    stakeTxHash: string | null
    checkedInToday: boolean
    checkinDays: number[]
    currentStreak: number
    bestStreak: number
  } | null
  payouts: Array<{
    id: string
    toAddress: string
    amountLuna: string
    memo: string
    txHash: string | null
    status: string
    displayName: string | null
  }>
}

export async function getChallengeDetail(
  slug: string,
  viewerId: string | null,
): Promise<ChallengeDetail | null> {
  const now = new Date()
  const [row] = await db.select().from(schema.challenges).where(eq(schema.challenges.slug, slug))
  if (!row) return null

  // Neon's HTTP driver costs a full round trip per statement, so anything that
  // does not depend on another query's result goes out together. Serially this
  // page was six round trips and felt it.
  const [parts, allCheckins, payoutRows] = await Promise.all([
    db.select().from(schema.participants).where(eq(schema.participants.challengeId, row.id)),
    db
      .select({
        userId: schema.checkins.userId,
        dayIndex: schema.checkins.dayIndex,
      })
      .from(schema.checkins)
      .where(eq(schema.checkins.challengeId, row.id)),
    db.select().from(schema.payouts).where(eq(schema.payouts.challengeId, row.id)),
  ])

  const userIds = [...new Set([...parts.map((p) => p.userId), row.hostUserId])]
  const [people, walletRows] = userIds.length
    ? await Promise.all([
        db
          .select({
            id: schema.users.id,
            displayName: schema.users.displayName,
            xHandle: schema.users.xHandle,
            xAvatarUrl: schema.users.xAvatarUrl,
          })
          .from(schema.users)
          .where(inArray(schema.users.id, userIds)),
        db.select().from(schema.wallets).where(inArray(schema.wallets.userId, userIds)),
      ])
    : [[], []]

  const nameBy = new Map(people.map((p) => [p.id, p.displayName]))
  // Handle and avatar only exist for someone who completed the X round trip, so
  // an entry here is proof of identity rather than a claim.
  const xBy = new Map(people.map((p) => [p.id, { handle: p.xHandle, avatarUrl: p.xAvatarUrl }]))

  const addressBy = new Map<string, string>()
  for (const w of walletRows) {
    // Prefer a proven address over a merely claimed one.
    if (w.verified || !addressBy.has(w.userId)) addressBy.set(w.userId, w.address)
  }

  const daysBy = new Map<string, number[]>()
  for (const c of allCheckins) {
    const list = daysBy.get(c.userId) ?? []
    list.push(c.dayIndex)
    daysBy.set(c.userId, list)
  }

  const todayIndex = dayIndexFor(row.startsAt, row.durationDays, now)

  const standings = rankStandings(
    parts.map((p) => {
      const days = daysBy.get(p.userId) ?? []
      return {
        userId: p.userId,
        address: addressBy.get(p.userId) ?? null,
        checkinCount: days.length,
        bestStreak: computeBestStreak(days),
        stakeConfirmed: p.stakeStatus === 'confirmed',
      }
    }),
    row.targetCheckins,
  )

  const mine = viewerId ? parts.find((p) => p.userId === viewerId) : undefined
  const myDays = viewerId ? (daysBy.get(viewerId) ?? []) : []

  return {
    challenge: toView(
      row,
      {
        participants: parts.length,
        confirmedStakes: parts.filter((p) => p.stakeStatus === 'confirmed').length,
      },
      nameBy.get(row.hostUserId) ?? null,
      now,
    ),
    leaderboard: standings.map((s) => ({
      ...s,
      address: s.address ? formatAddress(s.address) : null,
      displayName: nameBy.get(s.userId) ?? null,
      xHandle: xBy.get(s.userId)?.handle ?? null,
      xAvatarUrl: xBy.get(s.userId)?.avatarUrl ?? null,
      isYou: s.userId === viewerId,
    })),
    you: mine
      ? {
          joined: true,
          stakeStatus: mine.stakeStatus,
          stakeMemo: mine.stakeMemo,
          stakeTxHash: mine.stakeTxHash,
          checkedInToday: todayIndex !== null && myDays.includes(todayIndex),
          checkinDays: myDays.sort((a, b) => a - b),
          currentStreak: todayIndex === null ? 0 : computeCurrentStreak(myDays, todayIndex),
          bestStreak: computeBestStreak(myDays),
        }
      : viewerId
        ? {
            joined: false,
            stakeStatus: 'none',
            stakeMemo: null,
            stakeTxHash: null,
            checkedInToday: false,
            checkinDays: [],
            currentStreak: 0,
            bestStreak: 0,
          }
        : null,
    payouts: payoutRows.map((p) => ({
      id: p.id,
      toAddress: formatAddress(p.toAddress),
      amountLuna: p.amountLuna,
      memo: p.memo,
      txHash: p.txHash,
      status: p.status,
      displayName: nameBy.get(p.toUserId) ?? null,
    })),
  }
}

/** The settlement the host is about to be asked to pay. Pure read, no writes. */
export async function previewSettlement(challengeId: string) {
  const [row] = await db.select().from(schema.challenges).where(eq(schema.challenges.id, challengeId))
  if (!row) return null

  const [parts, checkinRows] = await Promise.all([
    db.select().from(schema.participants).where(eq(schema.participants.challengeId, challengeId)),
    db
      .select({ userId: schema.checkins.userId, dayIndex: schema.checkins.dayIndex })
      .from(schema.checkins)
      .where(eq(schema.checkins.challengeId, challengeId)),
  ])

  const userIds = parts.map((p) => p.userId)
  const walletRows = userIds.length
    ? await db.select().from(schema.wallets).where(inArray(schema.wallets.userId, userIds))
    : []
  const addressBy = new Map<string, string>()
  for (const w of walletRows) {
    if (w.verified || !addressBy.has(w.userId)) addressBy.set(w.userId, w.address)
  }

  const daysBy = new Map<string, number[]>()
  for (const c of checkinRows) {
    const list = daysBy.get(c.userId) ?? []
    list.push(c.dayIndex)
    daysBy.set(c.userId, list)
  }

  const standings = rankStandings(
    parts.map((p) => {
      const days = daysBy.get(p.userId) ?? []
      return {
        userId: p.userId,
        address: addressBy.get(p.userId) ?? null,
        checkinCount: days.length,
        bestStreak: computeBestStreak(days),
        stakeConfirmed: p.stakeStatus === 'confirmed',
      }
    }),
    row.targetCheckins,
  )

  return {
    challenge: row,
    standings,
    result: settle({
      standings,
      stakeLuna: BigInt(row.stakeLuna),
      payoutRule: row.payoutRule as PayoutRule,
    }),
  }
}
