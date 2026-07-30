import { desc, eq, inArray } from 'drizzle-orm'
import { handler, ok } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { formatAddress } from '@/lib/nimiq/address'
import { badgesFor, bestStreak, dayIndexFor, currentStreak, xpFor } from '@/lib/scoring'
import { viewerNetwork } from '@/lib/nimiq/network'
import { currentUser } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Everything about the person holding this device: their runs, their XP, their
 * badges, and what they are owed.
 *
 * Signed out is a normal state here, not an error, because the app is designed
 * to be usable before anyone commits to anything.
 */
export const GET = handler(async () => {
  const user = await currentUser()
  if (!user) {
    return ok({
      signedIn: false,
      network: await viewerNetwork(),
      displayName: null,
      x: null,
      wallet: null,
      runs: [],
      totals: null,
      badges: [],
      owed: [],
    })
  }

  // Every query below is keyed on the user id, so they all go out together
  // rather than costing four serial round trips to Neon.
  const [parts, checkinRows, wallets, owedRows] = await Promise.all([
    db
      .select()
      .from(schema.participants)
      .where(eq(schema.participants.userId, user.id))
      .orderBy(desc(schema.participants.joinedAt)),
    db
      .select({
        challengeId: schema.checkins.challengeId,
        dayIndex: schema.checkins.dayIndex,
      })
      .from(schema.checkins)
      .where(eq(schema.checkins.userId, user.id)),
    db.select().from(schema.wallets).where(eq(schema.wallets.userId, user.id)),
    db.select().from(schema.payouts).where(eq(schema.payouts.toUserId, user.id)),
  ])

  const challengeIds = parts.map((p) => p.challengeId)
  const challenges = challengeIds.length
    ? await db.select().from(schema.challenges).where(inArray(schema.challenges.id, challengeIds))
    : []
  const challengeBy = new Map(challenges.map((c) => [c.id, c]))

  const daysBy = new Map<string, number[]>()
  for (const c of checkinRows) {
    const list = daysBy.get(c.challengeId) ?? []
    list.push(c.dayIndex)
    daysBy.set(c.challengeId, list)
  }

  const now = new Date()
  const runs = parts
    .map((p) => {
      const challenge = challengeBy.get(p.challengeId)
      if (!challenge) return null
      const days = daysBy.get(p.challengeId) ?? []
      const todayIndex = dayIndexFor(challenge.startsAt, challenge.durationDays, now)
      const best = bestStreak(days)
      return {
        slug: challenge.slug,
        title: challenge.title,
        category: challenge.category,
        durationDays: challenge.durationDays,
        targetCheckins: challenge.targetCheckins,
        stakeLuna: challenge.stakeLuna,
        stakeStatus: p.stakeStatus,
        checkinCount: days.length,
        checkinDays: days.sort((a, b) => a - b),
        todayIndex,
        checkedInToday: todayIndex !== null && days.includes(todayIndex),
        currentStreak: todayIndex === null ? 0 : currentStreak(days, todayIndex),
        bestStreak: best,
        completed: days.length >= challenge.targetCheckins,
        hasEnded: now >= challenge.endsAt,
        xp: xpFor(days.length, best),
      }
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)

  const wallet = wallets.find((w) => w.verified) ?? wallets[0] ?? null

  const totalXp = runs.reduce((sum, r) => sum + r.xp, 0)
  const finished = runs.filter((r) => r.completed).length

  return ok({
    signedIn: true,
    // Which chain this device is browsing, so the profile can show the switch
    // without a second round trip.
    network: await viewerNetwork(),
    displayName: user.displayName,
    // Present only after a completed OAuth round trip, so the client can treat
    // it as proven rather than claimed.
    x: user.xHandle
      ? { handle: user.xHandle, name: user.xName, avatarUrl: user.xAvatarUrl }
      : null,
    wallet: wallet
      ? { address: formatAddress(wallet.address), verified: wallet.verified, verifiedVia: wallet.verifiedVia }
      : null,
    runs,
    totals: {
      xp: totalXp,
      challenges: runs.length,
      finished,
      checkins: runs.reduce((sum, r) => sum + r.checkinCount, 0),
      bestStreak: runs.reduce((max, r) => Math.max(max, r.bestStreak), 0),
    },
    badges: badgesFor({
      checkinCount: runs.reduce((sum, r) => sum + r.checkinCount, 0),
      bestStreak: runs.reduce((max, r) => Math.max(max, r.bestStreak), 0),
      completed: finished > 0,
      challengesFinished: finished,
    }),
    owed: owedRows.map((p) => ({
      id: p.id,
      amountLuna: p.amountLuna,
      status: p.status,
      txHash: p.txHash,
    })),
  })
})
