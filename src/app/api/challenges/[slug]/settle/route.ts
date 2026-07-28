import { eq } from 'drizzle-orm'
import { errors, handler, ok } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { formatAddress } from '@/lib/nimiq/address'
import { mintMemo } from '@/lib/nimiq/memo'
import { previewSettlement } from '@/lib/domain/challenges'
import { currentUser } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** What the settlement would be, for anyone. Read only, no rows written. */
export const GET = handler(
  async (_request: Request, { params }: { params: Promise<{ slug: string }> }) => {
    const { slug } = await params
    const [challenge] = await db
      .select()
      .from(schema.challenges)
      .where(eq(schema.challenges.slug, slug))
    if (!challenge) return errors.notFound('That challenge')

    const preview = await previewSettlement(challenge.id)
    if (!preview) return errors.notFound('That challenge')

    return ok({
      potLuna: preview.result.potLuna.toString(),
      remainderLuna: preview.result.remainderLuna.toString(),
      forfeited: preview.result.forfeited,
      unpayable: preview.result.unpayable,
      lines: preview.result.lines.map((l) => ({
        userId: l.userId,
        address: formatAddress(l.address),
        amountLuna: l.amountLuna.toString(),
        weight: l.weight,
      })),
    })
  },
)

/**
 * Freeze the settlement into payout rows the host can then pay.
 *
 * Rezulv holds no funds and no key, so this does not move money. It writes
 * down exactly what is owed, to which address, under which memo, and that
 * record is what the host pays against and what everyone else can audit. The
 * memo on each row is unique, so a host cannot be credited twice for paying
 * one winner once.
 *
 * Host only, and only after the challenge has actually ended, because
 * settling early would be settling on incomplete streaks.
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

    if (challenge.hostUserId !== user.id) {
      return errors.forbidden('Only the host can settle this challenge.')
    }
    if (new Date() < challenge.endsAt) {
      return errors.conflict('This challenge is still running. Settle it once it ends.')
    }

    const existing = await db
      .select()
      .from(schema.payouts)
      .where(eq(schema.payouts.challengeId, challenge.id))

    // Settling twice must not remint memos, or the host would be told to pay
    // the same winners again under different references.
    if (existing.length > 0) {
      return ok({
        alreadySettled: true,
        payouts: existing.map((p) => ({
          id: p.id,
          toAddress: formatAddress(p.toAddress),
          amountLuna: p.amountLuna,
          memo: p.memo,
          status: p.status,
          txHash: p.txHash,
        })),
      })
    }

    const preview = await previewSettlement(challenge.id)
    if (!preview) return errors.notFound('That challenge')

    if (preview.result.lines.length === 0) {
      await db
        .update(schema.challenges)
        .set({ status: 'settled' })
        .where(eq(schema.challenges.id, challenge.id))
      return ok({
        alreadySettled: false,
        payouts: [],
        note:
          preview.result.potLuna > 0n
            ? 'Nobody hit the target, so there is nothing to pay out.'
            : 'This was a free challenge. Nothing to pay out.',
      })
    }

    const rows = await db
      .insert(schema.payouts)
      .values(
        preview.result.lines.map((line) => ({
          challengeId: challenge.id,
          toUserId: line.userId,
          toAddress: line.address,
          amountLuna: line.amountLuna.toString(),
          memo: mintMemo('payout'),
          status: 'owed',
        })),
      )
      .returning()

    await db
      .update(schema.challenges)
      .set({ status: 'settling' })
      .where(eq(schema.challenges.id, challenge.id))

    return ok({
      alreadySettled: false,
      payouts: rows.map((p) => ({
        id: p.id,
        toAddress: formatAddress(p.toAddress),
        amountLuna: p.amountLuna,
        memo: p.memo,
        status: p.status,
        txHash: p.txHash,
      })),
    })
  },
)
