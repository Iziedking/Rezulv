'use client'

import { useState } from 'react'
import { api } from '@/lib/client/api-client'
import { Card, Label, cx } from './ui'

/**
 * Mainnet or testnet, chosen by the person using the app.
 *
 * Both chains are live, and they are kept completely apart: a challenge is
 * stamped with the network it was created on and stays there, so this switch
 * changes which challenges you see and never what a pot is worth. Nothing that
 * touches money reads it.
 *
 * The reload is deliberate rather than lazy. The feed is server rendered and
 * scoped to this cookie, so re-fetching the page is what actually swaps the
 * world, and doing it explicitly is clearer than watching half the screen
 * update while the other half lags.
 */
export function NetworkSwitch({ current }: { current: 'test' | 'main' }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const choose = async (network: 'test' | 'main') => {
    if (network === current || busy) return
    setBusy(network)
    setError(null)
    try {
      await api.post('/api/network', { network })
      window.location.reload()
    } catch {
      setError('Could not switch. Try again.')
      setBusy(null)
    }
  }

  const option = (network: 'test' | 'main', label: string) => (
    <button
      type="button"
      onClick={() => choose(network)}
      disabled={busy !== null}
      aria-pressed={current === network}
      className={cx(
        'min-h-[44px] flex-1 rounded-full px-4 text-[14px] font-semibold transition-colors',
        current === network
          ? 'bg-ink text-bone'
          : 'bg-surface-2 text-muted hover:text-text disabled:cursor-not-allowed',
      )}
    >
      {busy === network ? 'Switching…' : label}
    </button>
  )

  return (
    <Card>
      <Label>Network</Label>
      <div className="mt-3 flex gap-2">
        {option('main', 'Mainnet')}
        {option('test', 'Testnet')}
      </div>
      <p className="text-muted mt-3 text-[13px] leading-relaxed">
        {current === 'main'
          ? 'You are on mainnet, where entry fees and winnings are real NIM. Switch to testnet to try the whole loop with free coins first.'
          : 'You are on testnet. Everything works exactly as it does on mainnet, but the NIM is free and the winnings are not real money.'}
      </p>
      <p className="text-faint mt-2 text-[13px] leading-relaxed">
        Challenges belong to the network they were created on, so the two never
        mix and switching cannot move a pot.
      </p>
      {error ? <p className="text-danger mt-2 text-[13px] leading-relaxed">{error}</p> : null}
    </Card>
  )
}
