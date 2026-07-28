'use client'

import { useState } from 'react'
import { Avatar } from './avatar'
import { Button, Card, Label } from './ui'

export interface XIdentity {
  handle: string
  name: string | null
  avatarUrl: string | null
}

/**
 * The X connection, on the profile.
 *
 * Connecting is a full page navigation rather than a fetch, because OAuth means
 * leaving for x.com and coming back. Disconnecting is a normal request, since
 * nothing has to leave the app to undo it.
 *
 * The outcome of the round trip arrives as `?x=` on the way back. Reading it
 * from the URL rather than holding it in state is what makes the message
 * survive the navigation at all: this component is unmounted while the browser
 * is away on x.com.
 */
const MESSAGES: Record<string, string> = {
  connected: 'Connected. Your X name and picture are now how you appear here.',
  denied: 'You cancelled that. Nothing was connected.',
  taken: 'That X account is already connected to another device.',
  nosession: 'Open the app once first, then connect.',
  unconfigured: 'X sign-in is not switched on for this deployment yet.',
  failed: 'That did not complete. Try again.',
}

export function ConnectX({ x, status }: { x: XIdentity | null; status?: string }) {
  const [busy, setBusy] = useState(false)
  const message = status ? MESSAGES[status] : undefined

  const disconnect = async () => {
    setBusy(true)
    try {
      await fetch('/api/x/disconnect', { method: 'POST' })
      window.location.href = '/me'
    } catch {
      setBusy(false)
    }
  }

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <Label>Your identity</Label>
      </div>

      {x ? (
        <>
          <div className="mt-3 flex items-center gap-3">
            <Avatar src={x.avatarUrl} name={x.name ?? x.handle} size={44} />
            <div className="min-w-0">
              <p className="text-text truncate text-[15px]">{x.name ?? x.handle}</p>
              <p className="identifier text-muted">@{x.handle}</p>
            </div>
          </div>
          <p className="text-muted mt-3 text-[13px] leading-relaxed">
            This came from X itself, so it is proof rather than a claim. It is how you appear on
            every leaderboard.
          </p>
          <div className="mt-4">
            <Button variant="ghost" onClick={disconnect} disabled={busy}>
              {busy ? 'Disconnecting' : 'Disconnect X'}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-muted mt-2 text-[14px] leading-relaxed">
            Connect X and your name and picture become how people see you on leaderboards. Optional:
            challenges and check-ins work without it.
          </p>
          <div className="mt-4">
            {/* A link, not a fetch. OAuth has to take the browser to x.com. */}
            <a
              href="/api/x/start"
              className="lift bg-sage text-ink inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold"
            >
              <XLogo />
              Connect X
            </a>
          </div>
        </>
      )}

      {message ? (
        <p
          className={`mt-3 text-[13px] leading-relaxed ${
            status === 'connected' ? 'text-muted' : 'text-danger'
          }`}
        >
          {message}
        </p>
      ) : null}
    </Card>
  )
}

function XLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden fill="currentColor">
      <path d="M18.9 2H22l-7.1 8.1L23 22h-6.6l-5.2-6.8L5.3 22H2.2l7.6-8.7L1.7 2h6.8l4.7 6.2Zm-1.1 18h1.7L7.4 3.7H5.6Z" />
    </svg>
  )
}
