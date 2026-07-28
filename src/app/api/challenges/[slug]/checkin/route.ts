import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { errors, handler, ok, readBody } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { bestStreak, currentStreak, dayIndexFor } from '@/lib/scoring'
import { currentUser } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  note: z.string().trim().max(200).optional(),
})

/**
 * The daily check-in.
 *
 * Streaks decide who gets paid, so the day index is computed here from the
 * server's clock and the challenge's own start time. The client never gets to
 * say what day it is. Beyond that, a unique index on
 * (challenge, user, day) makes a second check-in on the same day impossible at
 * the database level rather than merely discouraged in application code.
 *
 * What this does not do is verify that the thing was actually done. Check-ins
 * are self-reported for now, and the UI says so plainly rather than implying
 * proof it does not have.
 */
export const POST = handler(
  async (request: Request, { params }: { params: Promise<{ slug: string }> }) => {
    const { slug } = await params
    const user = await currentUser()
    if (!user) return errors.unauthorized()

    const { data, error } = await readBody(request, bodySchema)
    if (error) return error

    const [challenge] = await db
      .select()
      .from(schema.challenges)
      .where(eq(schema.challenges.slug, slug))
    if (!challenge) return errors.notFound('That challenge')

    const now = new Date()
    const dayIndex = dayIndexFor(challenge.startsAt, challenge.durationDays, now)

    if (dayIndex === null) {
      return errors.conflict(
        now < challenge.startsAt
          ? 'That challenge has not started yet.'
          : 'That challenge is over. No more check-ins.',
      )
    }

    const [participant] = await db
      .select()
      .from(schema.participants)
      .where(
        and(
          eq(schema.participants.challengeId, challenge.id),
          eq(schema.participants.userId, user.id),
        ),
      )
    if (!participant) return errors.conflict('Join the challenge before checking in.')

    const inserted = await db
      .insert(schema.checkins)
      .values({
        challengeId: challenge.id,
        userId: user.id,
        dayIndex,
        note: data.note ?? null,
      })
      // The constraint does the work. A double tap lands here and is answered
      // honestly rather than being counted twice.
      .onConflictDoNothing()
      .returning()

    const rows = await db
      .select({ dayIndex: schema.checkins.dayIndex })
      .from(schema.checkins)
      .where(
        and(eq(schema.checkins.challengeId, challenge.id), eq(schema.checkins.userId, user.id)),
      )

    const days = rows.map((r) => r.dayIndex)
    const best = bestStreak(days)
    const streak = currentStreak(days, dayIndex)

    // Denormalized so leaderboards do not have to recount every check-in.
    // The checkins table stays the source of truth.
    await db
      .update(schema.participants)
      .set({ checkinCount: days.length, currentStreak: streak, bestStreak: best })
      .where(eq(schema.participants.id, participant.id))

    return ok({
      alreadyCheckedIn: inserted.length === 0,
      dayIndex,
      checkinCount: days.length,
      currentStreak: streak,
      bestStreak: best,
      target: challenge.targetCheckins,
      completed: days.length >= challenge.targetCheckins,
    })
  },
)
