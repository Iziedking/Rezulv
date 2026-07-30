import 'server-only'
import { cookies } from 'next/headers'
import { config, isNimiqNetwork, type NimiqNetwork } from '@/lib/config'

/**
 * Which chain a request is on.
 *
 * Two separate questions, deliberately answered by two separate functions,
 * because confusing them is the one way this feature can lose someone money:
 *
 *  - `challengeNetwork` is what a stored challenge says it lives on. It decides
 *    what counts: every payment is verified against it.
 *  - `viewerNetwork` is what the person is currently browsing. It decides only
 *    what they see.
 *
 * A viewer can flip their own switch freely. They cannot move a challenge.
 */

export const NETWORK_COOKIE = 'rezulv-network'

/** A year: this is a preference, not a session, and it should outlive one. */
export const NETWORK_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

/**
 * Narrow the stored column to a real network.
 *
 * Unrecognised values fall back to testnet on purpose. The column is free text
 * at the database level, so if a row is ever corrupt the safe reading is the
 * chain where nothing is worth anything: a real mainnet payment then fails to
 * verify and stays unconfirmed, rather than a testnet payment being accepted
 * against a mainnet pot.
 */
export function challengeNetwork(value: string | null | undefined): NimiqNetwork {
  return isNimiqNetwork(value) ? value : 'test'
}

/** The network this visitor is browsing, from their cookie or the default. */
export async function viewerNetwork(): Promise<NimiqNetwork> {
  const jar = await cookies()
  const chosen = jar.get(NETWORK_COOKIE)?.value
  return isNimiqNetwork(chosen) ? chosen : config.nimiq.network
}
