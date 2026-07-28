/**
 * Seed the browse feed so a first-time visitor is not staring at an empty app.
 *
 * Two kinds of rows go in, and the difference is visible in the UI rather than
 * hidden:
 *
 *  - real, open, free challenges anyone can actually join right now
 *  - one clearly labelled demo challenge that has already finished, with
 *    demo participants, so the leaderboard and settlement screens can be seen
 *    without waiting two weeks for a real one to end
 *
 * The demo rows say so in their title, description and participant names. An
 * unlabelled fake leaderboard would be worse than an empty one.
 *
 * Safe to run more than once: it skips seeding if any of its challenges exist.
 */
import 'dotenv/config'
import { like } from 'drizzle-orm'
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from '../src/lib/db/schema.ts'
import { bestStreak, currentStreak } from '../src/lib/scoring.ts'

// Its own connection rather than importing src/lib/db, which is marked
// server-only and throws the moment it is loaded outside a Next runtime.
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')
const db = drizzle(neon(process.env.DATABASE_URL), { schema })

const DAY = 86_400_000

async function main() {
  const existing = await db
    .select({ slug: schema.challenges.slug })
    .from(schema.challenges)
    .where(like(schema.challenges.slug, 'seed-%'))

  if (existing.length > 0) {
    console.log(`[seed] ${existing.length} seeded challenges already present, nothing to do`)
    return
  }

  const [host] = await db
    .insert(schema.users)
    .values({ deviceHash: 'seed-host-rezulv', displayName: 'Rezulv' })
    .onConflictDoUpdate({
      target: schema.users.deviceHash,
      set: { displayName: 'Rezulv' },
    })
    .returning()

  const now = Date.now()

  const open = [
    {
      slug: 'seed-morning-movement',
      title: 'Move every morning for 14 days',
      description:
        'Anything that gets your heart rate up before you open a laptop. A run, a walk, a workout, twenty minutes minimum. Check in once you have done it.',
      category: 'fitness',
      durationDays: 14,
      targetCheckins: 11,
    },
    {
      slug: 'seed-deep-work-hour',
      title: 'One hour of deep work, no phone',
      description:
        'One uninterrupted hour on the thing you keep postponing. Phone in another room. Check in with what you actually worked on.',
      category: 'productivity',
      durationDays: 21,
      targetCheckins: 15,
    },
    {
      slug: 'seed-no-spend-fortnight',
      title: 'No unplanned spending for 14 days',
      description:
        'Groceries, rent and bills are fine. Everything else waits. If you buy something unplanned, do not check in that day.',
      category: 'finance',
      durationDays: 14,
      targetCheckins: 12,
    },
    {
      slug: 'seed-thirty-pages',
      title: 'Thirty pages a day',
      description:
        'Thirty pages of a book, not a feed. Any book. Check in with the title and where you got to.',
      category: 'learning',
      durationDays: 21,
      targetCheckins: 16,
    },
    {
      slug: 'seed-lights-out',
      title: 'In bed before midnight',
      description:
        'Phone down, lights off, before midnight. Check in the following morning for the night before.',
      category: 'wellness',
      durationDays: 14,
      targetCheckins: 11,
    },
  ]

  for (const c of open) {
    await db.insert(schema.challenges).values({
      ...c,
      hostUserId: host.id,
      hostAddress: null,
      stakeLuna: '0',
      currency: 'NIM',
      payoutRule: 'equal_split',
      startsAt: new Date(now),
      endsAt: new Date(now + c.durationDays * DAY),
      status: 'open',
    })
  }

  // One finished challenge so the leaderboard and settlement screens have
  // something to show. Labelled as a demo everywhere it appears.
  const durationDays = 14
  const [demo] = await db
    .insert(schema.challenges)
    .values({
      slug: 'seed-demo-finished',
      title: 'Demo: a finished 14 day run',
      description:
        'Seeded demo data, not real participants. It exists so you can see what a finished challenge, its leaderboard and its settlement look like without waiting two weeks. Free to enter, so there is no pot.',
      category: 'fitness',
      hostUserId: host.id,
      hostAddress: null,
      stakeLuna: '0',
      currency: 'NIM',
      durationDays,
      targetCheckins: 10,
      payoutRule: 'equal_split',
      startsAt: new Date(now - (durationDays + 1) * DAY),
      endsAt: new Date(now - DAY),
      status: 'open',
    })
    .returning()

  // Fixed patterns, not random, so the seeded leaderboard is reproducible.
  const runners: Array<{ name: string; days: number[] }> = [
    { name: 'Demo runner A', days: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] },
    { name: 'Demo runner B', days: [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11] },
    { name: 'Demo runner C', days: [0, 1, 2, 3, 4, 5, 6, 7, 9, 10] },
    { name: 'Demo runner D', days: [0, 1, 2, 5, 6, 7] },
    { name: 'Demo runner E', days: [0, 1] },
  ]

  for (const [i, runner] of runners.entries()) {
    const [user] = await db
      .insert(schema.users)
      .values({ deviceHash: `seed-runner-${i}`, displayName: runner.name })
      .onConflictDoUpdate({
        target: schema.users.deviceHash,
        set: { displayName: runner.name },
      })
      .returning()

    const best = bestStreak(runner.days)

    await db.insert(schema.participants).values({
      challengeId: demo.id,
      userId: user.id,
      stakeStatus: 'none',
      checkinCount: runner.days.length,
      bestStreak: best,
      currentStreak: currentStreak(runner.days, durationDays - 1),
    })

    for (const dayIndex of runner.days) {
      await db
        .insert(schema.checkins)
        .values({ challengeId: demo.id, userId: user.id, dayIndex })
        .onConflictDoNothing()
    }
  }

  const total = await db.select({ slug: schema.challenges.slug }).from(schema.challenges)
  console.log(`[seed] done. ${total.length} challenges in the database.`)
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[seed] failed:', err)
    process.exit(1)
  })
