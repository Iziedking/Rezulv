import { and, eq } from 'drizzle-orm'
import { errors, handler, ok } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { formatAddress } from '@/lib/nimiq/address'
import { mintMemo } from '@/lib/nimiq/memo'
import { currentUser, currentWallet } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Join a challenge.
 *
 * For a free challenge this is the whole story. For a staked one it does the
 * important half of the money path: it mints a memo and writes it down BEFORE
 * telling the client what to send. If the user then walks away, the row sits
 * at `pending` forever and no money was ever at risk. If the user pays, the
 * memo is what lets us find their payment on chain and credit exactly this
 * row, once, no matter how many times the client retries.
 *
 * Joining twice is not an error. It returns the same memo, because a second
 * request from a flaky connection must not mint a second payment reference.
 */
export const POST = handler(
  async (_request: Request, { params }: { params: Promise<{ slug: string }> }) => {
    const { slug } = await params
    const user = await currentUser()
    if (!user) return errors.unauthorized()

    const [challenge] = await db
      .select()
      .from(schema.challenges)
      .where(eq(schema.challenges.slug, slug))
    if (!challenge) return errors.notFound('That challenge')

    if (new Date() >= challenge.endsAt) {
      return errors.conflict('That challenge has already finished.')
    }

    const staked = BigInt(challenge.stakeLuna) > 0n

    const [existing] = await db
      .select()
      .from(schema.participants)
      .where(
        and(
          eq(schema.participants.challengeId, challenge.id),
          eq(schema.participants.userId, user.id),
        ),
      )

    if (existing) {
      return ok({
        joined: true,
        alreadyJoined: true,
        stakeStatus: existing.stakeStatus,
        stakeMemo: existing.stakeMemo,
        stakeLuna: challenge.stakeLuna,
        payTo: challenge.hostAddress ? formatAddress(challenge.hostAddress) : null,
      })
    }

    if (staked) {
      if (!challenge.hostAddress) {
        return errors.conflict('This challenge has no payout address, so it cannot take stakes.')
      }
      // A winner needs somewhere to be paid, and asking for that after they
      // have already staked would be the wrong order.
      const wallet = await currentWallet(user.id)
      if (!wallet) {
        return errors.conflict(
          'Connect your Nimiq wallet first, so a payout has somewhere to land.',
        )
      }
    }

    const [participant] = await db
      .insert(schema.participants)
      .values({
        challengeId: challenge.id,
        userId: user.id,
        stakeStatus: staked ? 'pending' : 'none',
        stakeMemo: staked ? mintMemo('stake') : null,
      })
      .returning()

    return ok(
      {
        joined: true,
        alreadyJoined: false,
        stakeStatus: participant.stakeStatus,
        stakeMemo: participant.stakeMemo,
        stakeLuna: challenge.stakeLuna,
        payTo: challenge.hostAddress ? formatAddress(challenge.hostAddress) : null,
      },
      { status: 201 },
    )
  },
)
