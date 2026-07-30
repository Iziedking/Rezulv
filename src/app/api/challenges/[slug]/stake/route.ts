import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { errors, handler, ok, readBody } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { normalizeAddress } from '@/lib/nimiq/address'
import { challengeNetwork } from '@/lib/nimiq/network'
import { verifyIncomingPayment } from '@/lib/nimiq/verify'
import { currentUser } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  /**
   * Whatever the wallet handed back. Treated purely as a hint about where to
   * look, never as evidence. The published API reference says this is a
   * transaction hash; the installed SDK's own JSDoc says it is a serialized
   * transaction. Either way the memo lookup is what actually decides.
   */
  txHint: z.string().trim().min(1).max(4096).nullable().optional(),
})

/**
 * Confirm a stake against the chain.
 *
 * Safe to call repeatedly. The client polls this while a transaction settles,
 * and an already-confirmed entry short-circuits without touching the chain.
 * The status-guarded update means two concurrent calls cannot double-credit.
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
    if (!challenge.hostAddress) return errors.conflict('This challenge does not take stakes.')

    const [participant] = await db
      .select()
      .from(schema.participants)
      .where(
        and(
          eq(schema.participants.challengeId, challenge.id),
          eq(schema.participants.userId, user.id),
        ),
      )
    if (!participant) return errors.conflict('Join the challenge before staking.')
    if (!participant.stakeMemo) return errors.conflict('This entry has no payment reference.')

    if (participant.stakeStatus === 'confirmed') {
      return ok({ status: 'confirmed', txHash: participant.stakeTxHash, alreadyConfirmed: true })
    }

    const result = await verifyIncomingPayment({
      hint: data.txHint ?? participant.stakeTxHash ?? null,
      expectedTo: challenge.hostAddress,
      expectedMemo: participant.stakeMemo,
      minValueLuna: BigInt(challenge.stakeLuna),
      // The challenge's own chain, never the payer's current view. Otherwise
      // switching to testnet would let a mainnet entry be paid in free coins.
      network: challengeNetwork(challenge.network),
    })

    if (result.status === 'failed') {
      return ok({ status: 'failed', code: result.code, message: result.message })
    }

    if (result.status === 'pending') {
      // Record the hash now so a later poll can find it even if the client
      // loses the value, but do not credit anything yet.
      await db
        .update(schema.participants)
        .set({ stakeTxHash: result.transaction.hash })
        .where(
          and(
            eq(schema.participants.id, participant.id),
            eq(schema.participants.stakeStatus, 'pending'),
          ),
        )
      return ok({
        status: 'pending',
        txHash: result.transaction.hash,
        confirmations: result.confirmations,
        needed: result.needed,
      })
    }

    const tx = result.transaction

    // Keep the raw transaction we relied on. Every pot figure in the UI can be
    // traced back to one of these rows, which is what makes the receipts real.
    await db
      .insert(schema.onchainEvents)
      .values({
        kind: 'stake',
        txHash: tx.hash,
        challengeId: challenge.id,
        fromAddress: normalizeAddress(tx.from),
        toAddress: normalizeAddress(tx.to),
        valueLuna: String(tx.value),
        memo: participant.stakeMemo,
        blockNumber: tx.blockNumber,
        networkId: tx.networkId,
        raw: tx,
      })
      .onConflictDoNothing()

    // The status guard is the idempotency lock: only a row still sitting at
    // pending can move to confirmed, so a concurrent duplicate request updates
    // nothing and the pot cannot be inflated.
    const updated = await db
      .update(schema.participants)
      .set({
        stakeStatus: 'confirmed',
        stakeTxHash: tx.hash,
        stakeConfirmedAt: new Date(),
      })
      .where(
        and(
          eq(schema.participants.id, participant.id),
          eq(schema.participants.stakeStatus, 'pending'),
        ),
      )
      .returning()

    // The chain named the sender, so this address is proved. Upgrade a claimed
    // wallet to verified, which is a stronger proof than the signature path.
    const sender = normalizeAddress(tx.from)
    await db
      .update(schema.wallets)
      .set({ verified: true, verifiedVia: 'payment' })
      .where(and(eq(schema.wallets.userId, user.id), eq(schema.wallets.address, sender)))

    return ok({
      status: 'confirmed',
      txHash: tx.hash,
      blockNumber: tx.blockNumber,
      valueLuna: String(tx.value),
      alreadyConfirmed: updated.length === 0,
    })
  },
)
