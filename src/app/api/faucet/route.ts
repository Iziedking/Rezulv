import 'server-only'
import { eq } from 'drizzle-orm'
import { errors, fail, handler, ok } from '@/lib/api'
import { viewerNetwork } from '@/lib/nimiq/network'
import { db, schema } from '@/lib/db'
import { formatAddress } from '@/lib/nimiq/address'
import { currentUser, currentWallet } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Test NIM, on request.
 *
 * Trying a staked challenge needs a funded wallet, and telling someone to go
 * and find a faucet is where most people stop. This puts it one press away.
 *
 * It proxies Nimiq's public testnet faucet rather than paying out of a wallet
 * of our own. That choice is the whole point: holding a funded key in an
 * environment variable would make Rezulv custodial, put a spendable secret in
 * a repo that has already leaked one credential, and buy nothing the public
 * faucet does not already give away for free.
 */

const FAUCET_URL = 'https://faucet.pos.nimiq-testnet.com/tapit'
const TIMEOUT_MS = 15_000

/** Long enough to stop a button being held down, short enough to be useless as a gate. */
const COOLDOWN_MS = 6 * 60 * 60 * 1000

export const POST = handler(async () => {
  // Mainnet has no faucet, and there is no version of this that should ever
  // move real NIM. Checked against the caller's own network so the refusal
  // holds however they got here, not just on a testnet-only deployment.
  if ((await viewerNetwork()) !== 'test') {
    return errors.conflict('The faucet only exists on testnet. On mainnet, NIM has to be bought.')
  }

  const user = await currentUser()
  if (!user) return errors.unauthorized()

  const wallet = await currentWallet(user.id)
  if (!wallet) {
    return errors.conflict('Connect a Nimiq wallet first, so the test NIM has somewhere to land.')
  }

  const last = user.faucetClaimedAt?.getTime() ?? 0
  const waited = Date.now() - last
  if (waited < COOLDOWN_MS) {
    const hours = Math.ceil((COOLDOWN_MS - waited) / (60 * 60 * 1000))
    return fail(
      'rate_limited',
      `You have already topped up recently. Try again in about ${hours} hour${hours === 1 ? '' : 's'}.`,
      429,
    )
  }

  let payload: { success?: boolean; msg?: string; error?: string }
  try {
    const response = await fetch(FAUCET_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ address: formatAddress(wallet.address) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    // The faucet answers 200 even when it refuses, so the status code says
    // nothing and `success` is the only field worth reading.
    payload = await response.json()
  } catch (err) {
    console.error('[rezulv] faucet request failed:', err)
    return fail('faucet_unreachable', 'The testnet faucet did not answer. Try again shortly.', 502)
  }

  if (!payload.success) {
    console.warn('[rezulv] faucet refused: %s', payload.error)
    return fail(
      'faucet_refused',
      payload.msg ?? 'The testnet faucet turned that request down. Try again shortly.',
      409,
    )
  }

  // Stamped only on success, so a refusal or an outage does not cost someone
  // their next six hours.
  await db
    .update(schema.users)
    .set({ faucetClaimedAt: new Date() })
    .where(eq(schema.users.id, user.id))

  return ok({
    funded: true,
    address: formatAddress(wallet.address),
    note: 'Test NIM is on its way. It should land in your wallet within a block or two.',
  })
})
