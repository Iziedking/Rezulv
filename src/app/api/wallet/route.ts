import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { errors, handler, ok, readBody } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { formatAddress, isValidAddress, normalizeAddress, verifySignedMessage } from '@/lib/nimiq/address'
import { currentUser } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  address: z.string().min(36).max(64),
  /** Present only when the user agreed to the extra signing prompt. */
  proof: z
    .object({
      message: z.string().min(8).max(200),
      publicKey: z.string().regex(/^[0-9a-fA-F]{64}$/),
      signature: z.string().regex(/^[0-9a-fA-F]{128}$/),
    })
    .optional(),
})

/**
 * Bind a Nimiq address to the current session.
 *
 * Two tiers, and the difference is visible in the UI rather than glossed over:
 *
 *  - claimed: the wallet listed this address and we took its word for it. Fine
 *    for showing a balance or addressing a payout the user can check.
 *  - verified: an Ed25519 signature checked out against a public key that
 *    hashes to this exact address. That is proof.
 *
 * A stake payment upgrades an address to verified separately, since the chain
 * tells us the sender directly. Either route is enough; neither is faked.
 */
export const POST = handler(async (request: Request) => {
  const user = await currentUser()
  if (!user) return errors.unauthorized()

  const { data, error } = await readBody(request, bodySchema)
  if (error) return error

  if (!isValidAddress(data.address)) {
    return errors.conflict('That is not a valid Nimiq address. Check the checksum.')
  }
  const address = normalizeAddress(data.address)

  let verified = false
  let verifiedVia: string | null = null
  let reason: string | undefined

  if (data.proof) {
    const check = verifySignedMessage({
      message: data.proof.message,
      publicKey: data.proof.publicKey,
      signature: data.proof.signature,
      claimedAddress: address,
    })
    verified = check.valid
    verifiedVia = check.valid ? 'signature' : null
    reason = check.reason
    if (!check.valid) {
      console.warn('[rezulv] signature check failed for %s: %s', address, check.reason)
    }
  }

  const [existing] = await db
    .select()
    .from(schema.wallets)
    .where(and(eq(schema.wallets.userId, user.id), eq(schema.wallets.address, address)))

  const [wallet] = existing
    ? await db
        .update(schema.wallets)
        .set({
          publicKey: data.proof?.publicKey ?? existing.publicKey,
          // Never downgrade. An address already proved by a payment stays
          // proved even if a later signature prompt is dismissed.
          verified: existing.verified || verified,
          verifiedVia: existing.verified ? existing.verifiedVia : verifiedVia,
        })
        .where(eq(schema.wallets.id, existing.id))
        .returning()
    : await db
        .insert(schema.wallets)
        .values({
          userId: user.id,
          address,
          publicKey: data.proof?.publicKey ?? null,
          verified,
          verifiedVia,
        })
        .returning()

  return ok({
    address: formatAddress(wallet.address),
    verified: wallet.verified,
    verifiedVia: wallet.verifiedVia,
    // Surfaced rather than swallowed, so the UI can say why the badge is missing.
    signatureNote: data.proof && !wallet.verified ? reason : undefined,
  })
})
