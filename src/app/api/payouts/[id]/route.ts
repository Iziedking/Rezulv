import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { errors, handler, ok, readBody } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { normalizeAddress } from '@/lib/nimiq/address'
import { challengeNetwork } from '@/lib/nimiq/network'
import { verifyOutgoingPayout } from '@/lib/nimiq/verify'
import { currentUser } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  txHint: z.string().trim().min(1).max(4096).nullable().optional(),
})

/**
 * Confirm that a host actually paid a winner.
 *
 * This is the half of the trust model that makes the other half bearable.
 * Rezulv cannot force a host to pay, but it can check the chain and say
 * plainly whether they did, against the exact amount and memo that were
 * frozen at settlement. A host who pays gets a public record of it; a host who
 * does not gets a public record of that too.
 */
export const POST = handler(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params
    const user = await currentUser()
    if (!user) return errors.unauthorized()

    const { data, error } = await readBody(request, bodySchema)
    if (error) return error

    const [payout] = await db.select().from(schema.payouts).where(eq(schema.payouts.id, id))
    if (!payout) return errors.notFound('That payout')

    const [challenge] = await db
      .select()
      .from(schema.challenges)
      .where(eq(schema.challenges.id, payout.challengeId))
    if (!challenge) return errors.notFound('That challenge')

    // Anyone involved can trigger the check, since confirming a payment that
    // already happened cannot hurt anyone and a winner should not have to wait
    // for the host to press a button.
    if (challenge.hostUserId !== user.id && payout.toUserId !== user.id) {
      return errors.forbidden('Only the host or the recipient can confirm this payout.')
    }

    if (payout.status === 'confirmed') {
      return ok({ status: 'confirmed', txHash: payout.txHash, alreadyConfirmed: true })
    }

    const result = await verifyOutgoingPayout({
      hint: data.txHint ?? payout.txHash ?? null,
      expectedTo: payout.toAddress,
      expectedMemo: payout.memo,
      minValueLuna: BigInt(payout.amountLuna),
      // The challenge's chain, so a payout is proved on the chain the pot was
      // actually staked on.
      network: challengeNetwork(challenge.network),
    })

    if (result.status === 'failed') {
      return ok({ status: 'failed', code: result.code, message: result.message })
    }

    if (result.status === 'pending') {
      await db
        .update(schema.payouts)
        .set({ status: 'pending', txHash: result.transaction.hash })
        .where(and(eq(schema.payouts.id, payout.id), eq(schema.payouts.status, 'owed')))
      return ok({
        status: 'pending',
        txHash: result.transaction.hash,
        confirmations: result.confirmations,
        needed: result.needed,
      })
    }

    const tx = result.transaction

    await db
      .insert(schema.onchainEvents)
      .values({
        kind: 'payout',
        txHash: tx.hash,
        challengeId: challenge.id,
        fromAddress: normalizeAddress(tx.from),
        toAddress: normalizeAddress(tx.to),
        valueLuna: String(tx.value),
        memo: payout.memo,
        blockNumber: tx.blockNumber,
        networkId: tx.networkId,
        raw: tx,
      })
      .onConflictDoNothing()

    await db
      .update(schema.payouts)
      .set({ status: 'confirmed', txHash: tx.hash, confirmedAt: new Date() })
      .where(eq(schema.payouts.id, payout.id))

    // Once nothing is outstanding, the challenge is genuinely done.
    const remaining = await db
      .select({ id: schema.payouts.id })
      .from(schema.payouts)
      .where(
        and(
          eq(schema.payouts.challengeId, challenge.id),
          eq(schema.payouts.status, 'owed'),
        ),
      )

    if (remaining.length === 0) {
      await db
        .update(schema.challenges)
        .set({ status: 'settled' })
        .where(eq(schema.challenges.id, challenge.id))
    }

    return ok({
      status: 'confirmed',
      txHash: tx.hash,
      blockNumber: tx.blockNumber,
      valueLuna: String(tx.value),
    })
  },
)
