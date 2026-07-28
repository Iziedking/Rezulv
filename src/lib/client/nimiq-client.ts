'use client'

import { getHostLanguage, init, requestDeviceIdentifier } from '@nimiq/mini-app-sdk'
import type { NimiqProvider } from '@nimiq/mini-app-sdk'

/**
 * The only place in the app that touches the Nimiq provider.
 *
 * Two things make this messier than it looks, and both are handled here rather
 * than smeared across the UI:
 *
 *  1. Every provider method can RESOLVE with `{error:{...}}` instead of
 *     throwing. A naive `await nimiq.listAccounts()` therefore hands you an
 *     object that is not an array and your `.map` explodes later, somewhere
 *     else. `unwrap` turns that into a thrown WalletError at the call site.
 *  2. Outside Nimiq Pay there is no provider at all, and the app still has to
 *     work: browsing, joining free challenges, and checking in are all
 *     supposed to run in a plain browser.
 */

export class WalletError extends Error {
  constructor(
    message: string,
    readonly type?: string,
  ) {
    super(message)
    this.name = 'WalletError'
  }
}

type MaybeError<T> = T | { error: { type: string; message: string } }

function unwrap<T>(value: MaybeError<T>): T {
  if (value && typeof value === 'object' && 'error' in value) {
    const { error } = value as { error: { type: string; message: string } }
    throw new WalletError(error.message || 'The wallet refused that request.', error.type)
  }
  return value as T
}

/**
 * `window.nimiqPay` is seeded before page scripts run, so this is reliable
 * from the first render and does not need to wait for the provider.
 */
export function isInsideNimiqPay(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean(window.nimiqPay)
}

export function hostLanguage(): string {
  if (typeof window === 'undefined') return 'en'
  try {
    return getHostLanguage() ?? navigator.language.split('-')[0] ?? 'en'
  } catch {
    return 'en'
  }
}

let providerPromise: Promise<NimiqProvider> | null = null

/** Resolves the provider once and reuses it. Rejects outside Nimiq Pay. */
export function getProvider(timeout = 8_000): Promise<NimiqProvider> {
  if (typeof window === 'undefined') {
    return Promise.reject(new WalletError('The wallet is not available during server rendering.'))
  }
  if (!isInsideNimiqPay()) {
    return Promise.reject(
      new WalletError('Open Rezulv inside Nimiq Pay to use a wallet.', 'not_in_host'),
    )
  }
  if (!providerPromise) {
    providerPromise = init({ timeout }).catch((err) => {
      // Do not cache a failure, or a transient timeout permanently bricks the
      // wallet for the rest of the session.
      providerPromise = null
      throw new WalletError(
        err instanceof Error ? err.message : 'Nimiq Pay did not hand over a wallet in time.',
      )
    })
  }
  return providerPromise
}

const DEVICE_KEY = 'rezulv.device'

/**
 * A stable handle for this device.
 *
 * Inside Nimiq Pay this asks the host, which prompts the user once per origin.
 * Everywhere else, and whenever the user declines, it falls back to a locally
 * generated id so the app keeps working instead of dead-ending on a prompt.
 *
 * `crypto.randomUUID` is missing on the plain-http dev URL Nimiq Pay uses for
 * local testing, since that is not a secure context, hence the fallback.
 */
export async function resolveDeviceId(): Promise<string> {
  const cached = safeGet(DEVICE_KEY)
  if (cached) return cached

  let id: string | null = null
  if (isInsideNimiqPay()) {
    try {
      id = await requestDeviceIdentifier({
        reason: 'Keep your streaks and leaderboard place on this device',
      })
    } catch {
      // Declined, or not available. The local fallback below covers it.
    }
  }

  if (!id) id = `local-${randomId()}`
  safeSet(DEVICE_KEY, id)
  return id
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '')
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 12)}`
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null // private mode, or storage disabled in the WebView
  }
}

function safeSet(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Nothing to do. A fresh id next launch is better than a crash.
  }
}

export async function listAccounts(): Promise<string[]> {
  const nimiq = await getProvider()
  const accounts = unwrap(await nimiq.listAccounts())
  if (!Array.isArray(accounts) || accounts.length === 0) {
    throw new WalletError('No Nimiq account came back from the wallet.')
  }
  return accounts
}

export async function signMessage(message: string) {
  const nimiq = await getProvider()
  const result = unwrap(await nimiq.sign(message))
  if (!result?.publicKey || !result?.signature) {
    throw new WalletError('The wallet returned an incomplete signature.')
  }
  return result
}

/**
 * Send a stake or a payout.
 *
 * The return value is deliberately called a hint. The published API reference
 * says this method returns a transaction hash; the installed SDK's own JSDoc
 * says it returns a serialized transaction. The server does not care which,
 * because it finds the payment by memo and re-reads every field from a node.
 */
export async function sendPayment(args: {
  recipient: string
  valueLuna: number
  memo: string
}): Promise<string> {
  const nimiq = await getProvider()
  const hint = unwrap(
    await nimiq.sendBasicTransactionWithData({
      recipient: args.recipient,
      value: args.valueLuna,
      data: args.memo,
    }),
  )
  if (typeof hint !== 'string' || hint.length === 0) {
    throw new WalletError('The wallet did not confirm that the payment was sent.')
  }
  return hint
}

export async function chainStatus() {
  const nimiq = await getProvider()
  const [consensus, blockNumber] = await Promise.all([
    nimiq.isConsensusEstablished(),
    nimiq.getBlockNumber(),
  ])
  return { consensus, blockNumber }
}
