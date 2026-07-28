import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  bestStreak,
  currentStreak,
  dayIndexFor,
  lunaToNim,
  nimToLuna,
  rankStandings,
  settle,
  xpFor,
  type Standing,
} from '../src/lib/scoring.ts'

const START = new Date('2026-07-01T00:00:00Z')
const day = (n: number, hours = 0) =>
  new Date(START.getTime() + n * 86_400_000 + hours * 3_600_000)

describe('dayIndexFor', () => {
  it('puts the start moment on day 0 and holds it all day', () => {
    assert.equal(dayIndexFor(START, 30, day(0)), 0)
    assert.equal(dayIndexFor(START, 30, day(0, 23)), 0)
  })

  it('rolls over at the day boundary', () => {
    assert.equal(dayIndexFor(START, 30, day(1)), 1)
    assert.equal(dayIndexFor(START, 30, day(29, 23)), 29)
  })

  it('refuses moments outside the window', () => {
    assert.equal(dayIndexFor(START, 30, new Date(START.getTime() - 1)), null)
    assert.equal(dayIndexFor(START, 30, day(30)), null)
  })
})

describe('bestStreak', () => {
  it('is zero with no check-ins', () => {
    assert.equal(bestStreak([]), 0)
  })

  it('finds the longest consecutive run regardless of input order', () => {
    assert.equal(bestStreak([5, 1, 2, 3, 9]), 3)
    assert.equal(bestStreak([9, 3, 2, 1, 5]), 3)
  })

  it('ignores duplicates rather than counting them twice', () => {
    assert.equal(bestStreak([1, 1, 2, 2, 3]), 3)
  })

  it('handles a single check-in and a fully unbroken run', () => {
    assert.equal(bestStreak([7]), 1)
    assert.equal(bestStreak([0, 1, 2, 3, 4, 5, 6]), 7)
  })
})

describe('currentStreak', () => {
  it('counts back from today when today is done', () => {
    assert.equal(currentStreak([3, 4, 5], 5), 3)
  })

  it('stays alive when yesterday was the last check-in', () => {
    assert.equal(currentStreak([3, 4, 5], 6), 3)
  })

  it('breaks once a whole day is skipped', () => {
    assert.equal(currentStreak([3, 4, 5], 7), 0)
  })

  it('is zero with no check-ins', () => {
    assert.equal(currentStreak([], 4), 0)
  })

  it('only counts the live run, not an older longer one', () => {
    assert.equal(currentStreak([0, 1, 2, 3, 9], 9), 1)
  })
})

describe('xpFor', () => {
  it('pays per check-in plus a streak bonus', () => {
    assert.equal(xpFor(0, 0), 0)
    assert.equal(xpFor(1, 1), 10)
    assert.equal(xpFor(10, 7), 130)
  })
})

const standing = (over: Partial<Standing> & { userId: string }): Standing => ({
  address: `NQ00 ${over.userId}`,
  checkinCount: 0,
  bestStreak: 0,
  stakeConfirmed: true,
  completed: false,
  xp: 0,
  rank: 0,
  ...over,
})

describe('rankStandings', () => {
  it('orders by check-ins, then streak, then user id', () => {
    const ranked = rankStandings(
      [
        { userId: 'c', address: null, checkinCount: 5, bestStreak: 2, stakeConfirmed: false },
        { userId: 'a', address: null, checkinCount: 5, bestStreak: 5, stakeConfirmed: false },
        { userId: 'b', address: null, checkinCount: 9, bestStreak: 1, stakeConfirmed: false },
      ],
      5,
    )
    assert.deepEqual(
      ranked.map((r) => r.userId),
      ['b', 'a', 'c'],
    )
    assert.deepEqual(
      ranked.map((r) => r.rank),
      [1, 2, 3],
    )
  })

  it('is stable for equal entries, so the same input always ranks the same', () => {
    const input = [
      { userId: 'z', address: null, checkinCount: 3, bestStreak: 3, stakeConfirmed: false },
      { userId: 'y', address: null, checkinCount: 3, bestStreak: 3, stakeConfirmed: false },
    ]
    const first = rankStandings(input, 3).map((r) => r.userId)
    const second = rankStandings([...input].reverse(), 3).map((r) => r.userId)
    assert.deepEqual(first, second)
  })

  it('marks completion off the target, not off finishing first', () => {
    const ranked = rankStandings(
      [{ userId: 'a', address: null, checkinCount: 20, bestStreak: 20, stakeConfirmed: false }],
      21,
    )
    assert.equal(ranked[0].completed, false)
  })
})

describe('settle', () => {
  const STAKE = 500_000n // 5 NIM

  it('splits the pot equally and conserves every luna', () => {
    const standings = rankStandings(
      [
        { userId: 'a', address: 'NQ_A', checkinCount: 10, bestStreak: 10, stakeConfirmed: true },
        { userId: 'b', address: 'NQ_B', checkinCount: 10, bestStreak: 4, stakeConfirmed: true },
        { userId: 'c', address: 'NQ_C', checkinCount: 2, bestStreak: 1, stakeConfirmed: true },
      ],
      10,
    )
    const result = settle({ standings, stakeLuna: STAKE, payoutRule: 'equal_split' })

    assert.equal(result.potLuna, 1_500_000n)
    assert.equal(result.lines.length, 2)
    assert.deepEqual(result.forfeited, ['c'])
    const total = result.lines.reduce((s, l) => s + l.amountLuna, 0n)
    assert.equal(total, result.potLuna, 'lines must sum to exactly the pot')
  })

  it('weights by streak under top_streak and still conserves the pot', () => {
    const standings = rankStandings(
      [
        { userId: 'a', address: 'NQ_A', checkinCount: 10, bestStreak: 10, stakeConfirmed: true },
        { userId: 'b', address: 'NQ_B', checkinCount: 10, bestStreak: 5, stakeConfirmed: true },
      ],
      10,
    )
    const result = settle({ standings, stakeLuna: STAKE, payoutRule: 'top_streak' })

    assert.equal(result.potLuna, 1_000_000n)
    const byUser = Object.fromEntries(result.lines.map((l) => [l.userId, l.amountLuna]))
    assert.ok(byUser['a'] > byUser['b'], 'the longer streak takes the larger share')
    assert.equal(byUser['a'] + byUser['b'], result.potLuna)
  })

  it('assigns the integer-division remainder instead of losing it', () => {
    // 3 stakers of 1 luna into 3 finishers divides cleanly; 1 luna over 3
    // finishers does not, and that leftover has to land somewhere.
    const standings = rankStandings(
      [
        { userId: 'a', address: 'NQ_A', checkinCount: 3, bestStreak: 3, stakeConfirmed: true },
        { userId: 'b', address: 'NQ_B', checkinCount: 3, bestStreak: 3, stakeConfirmed: true },
        { userId: 'c', address: 'NQ_C', checkinCount: 3, bestStreak: 3, stakeConfirmed: false },
      ],
      3,
    )
    const result = settle({ standings, stakeLuna: 1n, payoutRule: 'equal_split' })
    assert.equal(result.potLuna, 2n)
    assert.equal(
      result.lines.reduce((s, l) => s + l.amountLuna, 0n),
      2n,
    )
  })

  it('never invents a winner when nobody finished', () => {
    const standings = rankStandings(
      [{ userId: 'a', address: 'NQ_A', checkinCount: 1, bestStreak: 1, stakeConfirmed: true }],
      10,
    )
    const result = settle({ standings, stakeLuna: STAKE, payoutRule: 'equal_split' })
    assert.deepEqual(result.lines, [])
    assert.equal(result.remainderLuna, result.potLuna)
    assert.deepEqual(result.forfeited, ['a'])
  })

  it('ignores unconfirmed stakes when sizing the pot', () => {
    const standings = rankStandings(
      [
        { userId: 'a', address: 'NQ_A', checkinCount: 10, bestStreak: 10, stakeConfirmed: true },
        { userId: 'b', address: 'NQ_B', checkinCount: 10, bestStreak: 10, stakeConfirmed: false },
      ],
      10,
    )
    const result = settle({ standings, stakeLuna: STAKE, payoutRule: 'equal_split' })
    assert.equal(result.potLuna, STAKE, 'a pending stake is not money')
    assert.equal(result.lines.length, 1)
    assert.equal(result.lines[0].userId, 'a')
  })

  it('reports a finisher with no address as unpayable rather than dropping them silently', () => {
    const standings = rankStandings(
      [{ userId: 'a', address: null, checkinCount: 10, bestStreak: 10, stakeConfirmed: true }],
      10,
    )
    const result = settle({ standings, stakeLuna: STAKE, payoutRule: 'equal_split' })
    assert.deepEqual(result.unpayable, ['a'])
    assert.deepEqual(result.lines, [])
  })

  it('is a free challenge when the stake is zero', () => {
    const standings = rankStandings(
      [{ userId: 'a', address: 'NQ_A', checkinCount: 10, bestStreak: 10, stakeConfirmed: true }],
      10,
    )
    const result = settle({ standings, stakeLuna: 0n, payoutRule: 'equal_split' })
    assert.equal(result.potLuna, 0n)
    assert.deepEqual(result.lines, [])
  })

  it('conserves the pot across a spread of awkward sizes', () => {
    for (const count of [1, 2, 3, 7, 11, 13, 97]) {
      const standings = rankStandings(
        Array.from({ length: count }, (_, i) => ({
          userId: `u${String(i).padStart(3, '0')}`,
          address: `NQ_${i}`,
          checkinCount: 10,
          bestStreak: (i % 9) + 1,
          stakeConfirmed: true,
        })),
        10,
      )
      for (const rule of ['equal_split', 'top_streak'] as const) {
        const result = settle({ standings, stakeLuna: 333_337n, payoutRule: rule })
        const total = result.lines.reduce((s, l) => s + l.amountLuna, 0n)
        assert.equal(total, result.potLuna, `${rule} lost luna with ${count} finishers`)
      }
    }
  })
})

describe('luna conversion', () => {
  it('round-trips NIM through luna without drift', () => {
    for (const nim of ['0', '1', '0.00001', '12345.6789', '999999.99999']) {
      assert.equal(lunaToNim(nimToLuna(nim), 5), Number(nim).toFixed(5))
    }
  })

  it('rejects junk instead of coercing it to zero', () => {
    assert.throws(() => nimToLuna('abc'))
    assert.throws(() => nimToLuna(''))
    assert.throws(() => nimToLuna('-5'))
  })

  it('truncates below luna precision rather than rounding money up', () => {
    assert.equal(nimToLuna('0.000019'), 1n)
  })
})
