'use client'

import { useState } from 'react'
import { api, ApiClientError } from '@/lib/client/api-client'
import { Button, Label } from './ui'

/**
 * Test NIM, one press away.
 *
 * Anyone judging or trying Rezulv on testnet hits the same wall: the staked
 * half of the product is the interesting half, and it needs a funded wallet.
 * Sending people off to find a faucet, work out their own address and paste it
 * into a form is where most of them stop.
 *
 * Shown only on testnet, and only once a wallet is connected, because until
 * then there is nowhere for the NIM to go and the button would be a promise
 * the app cannot keep.
 */
export function FaucetButton({ network }: { network: 'test' | 'main' }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // The viewer's chosen network, not the deployment default: both chains are
  // live now. The route refuses on mainnet regardless, so this only decides
  // whether to offer it.
  if (network === 'main') return null

  const topUp = async () => {
    setBusy(true)
    setNote(null)
    setError(null)
    try {
      const result = await api.post<{ note: string }>('/api/faucet')
      setNote(result.note)
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'That did not go through. Try again in a moment.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-4">
      <Button variant="ghost" onClick={topUp} disabled={busy}>
        {busy ? 'Asking the faucet…' : 'Get test NIM'}
      </Button>
      {note ? <p className="text-sage mt-2 text-[13px] leading-relaxed">{note}</p> : null}
      {error ? <p className="text-danger mt-2 text-[13px] leading-relaxed">{error}</p> : null}
      {!note && !error ? (
        <Label className="mt-2 block">Free test NIM from Nimiq&rsquo;s public faucet</Label>
      ) : null}
    </div>
  )
}
