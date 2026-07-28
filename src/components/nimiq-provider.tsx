'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  WalletError,
  isInsideNimiqPay,
  listAccounts,
  resolveDeviceId,
  signMessage,
} from '@/lib/client/nimiq-client'
import { api } from '@/lib/client/api-client'

/**
 * Session and wallet state for the whole app.
 *
 * The session bootstraps on mount from a device identifier and needs no user
 * action, which is what makes browsing and joining free challenges work with
 * zero friction. The wallet is separate and only ever connects when the user
 * asks, because the whole point is that money only shows up where it is
 * earned.
 */

export interface WalletState {
  address: string
  verified: boolean
  verifiedVia: string | null
}

interface NimiqContextValue {
  ready: boolean
  userId: string | null
  displayName: string | null
  wallet: WalletState | null
  insideNimiqPay: boolean
  connecting: boolean
  walletError: string | null
  connectWallet: () => Promise<WalletState | null>
  refresh: () => Promise<void>
  setDisplayName: (name: string) => Promise<void>
}

const NimiqContext = createContext<NimiqContextValue | null>(null)

export function NimiqProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [displayName, setName] = useState<string | null>(null)
  const [wallet, setWallet] = useState<WalletState | null>(null)
  const [insideNimiqPay, setInside] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [walletError, setWalletError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const me = await api.get<{
      userId: string | null
      displayName: string | null
      wallet: WalletState | null
    }>('/api/session')
    setUserId(me.userId)
    setName(me.displayName)
    setWallet(me.wallet)
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setInside(isInsideNimiqPay())
      try {
        const deviceId = await resolveDeviceId()
        const session = await api.post<{ userId: string; displayName: string | null }>(
          '/api/session',
          { deviceId },
        )
        if (cancelled) return
        setUserId(session.userId)
        setName(session.displayName)
        await refresh()
      } catch (err) {
        // A failed bootstrap must not blank the app. Browsing is server
        // rendered and works without a session; the UI shows a signed-out
        // state and every action that needs one says so.
        console.error('[rezulv] session bootstrap failed', err)
      } finally {
        if (!cancelled) setReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [refresh])

  const connectWallet = useCallback(async (): Promise<WalletState | null> => {
    setConnecting(true)
    setWalletError(null)
    try {
      const [address] = await listAccounts()

      // Ask for a signature so the address can be proved rather than merely
      // claimed. The user can decline the second prompt and still end up
      // connected, just without the verified badge.
      let proof: { message: string; publicKey: string; signature: string } | undefined
      const message = `Rezulv: prove I control this address at ${new Date().toISOString().slice(0, 10)}`
      try {
        const signed = await signMessage(message)
        proof = { message, publicKey: signed.publicKey, signature: signed.signature }
      } catch {
        // Declined or unsupported. Falls back to a claimed address.
      }

      const result = await api.post<WalletState & { signatureNote?: string }>('/api/wallet', {
        address,
        proof,
      })
      setWallet(result)
      return result
    } catch (err) {
      const message =
        err instanceof WalletError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Could not reach the wallet.'
      setWalletError(message)
      return null
    } finally {
      setConnecting(false)
    }
  }, [])

  const setDisplayName = useCallback(
    async (name: string) => {
      const deviceId = await resolveDeviceId()
      await api.post('/api/session', { deviceId, displayName: name })
      setName(name)
    },
    [],
  )

  const value = useMemo(
    () => ({
      ready,
      userId,
      displayName,
      wallet,
      insideNimiqPay,
      connecting,
      walletError,
      connectWallet,
      refresh,
      setDisplayName,
    }),
    [
      ready,
      userId,
      displayName,
      wallet,
      insideNimiqPay,
      connecting,
      walletError,
      connectWallet,
      refresh,
      setDisplayName,
    ],
  )

  return <NimiqContext.Provider value={value}>{children}</NimiqContext.Provider>
}

export function useNimiq(): NimiqContextValue {
  const ctx = useContext(NimiqContext)
  if (!ctx) throw new Error('useNimiq must be used inside NimiqProvider')
  return ctx
}
