'use client'

import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { WelcomeContent } from './welcome-content'

/** Shared with the inline script in the layout, which reads it before paint. */
export const WELCOMED_KEY = 'rezulv-welcomed'

/**
 * The welcome, on the first open only.
 *
 * An overlay rather than a route, deliberately. Sending a first-time visitor to
 * `/welcome` and then back would cost two page loads and a redirect, and every
 * one of those seconds comes out of the sixty the app is scored on. This costs
 * nothing but the time spent reading it, and it never appears again.
 *
 * The inline script in the layout sets `data-welcomed` before first paint, so a
 * returning visitor never sees this flash up and disappear. Same mechanism as
 * the launch screen.
 *
 * Dismissing writes the flag immediately. Someone who opens the app, reads
 * this, and closes the tab without pressing Start will see it once more, which
 * is the right way round: the flag records that they got past it, not merely
 * that it rendered.
 */
export function FirstRunWelcome() {
  const pathname = usePathname()
  const [entered, setEntered] = useState(false)

  const start = () => {
    setEntered(true)
    try {
      window.localStorage.setItem(WELCOMED_KEY, '1')
    } catch {
      /* nothing to persist to, and nothing to do about it */
    }
  }

  // Only ever gates the feed. Someone opening a shared challenge link, or the
  // host page, arrived with an intent already: covering that with a welcome
  // loses them the thing they came for. It also means tapping the logo goes to
  // the feed rather than appearing to reopen the landing page.
  //
  // Whether this is a returning visitor is decided in CSS, from the attribute
  // the inline script sets before first paint. Reading localStorage here would
  // mean rendering, then hiding, which is a flash and a wasted render.
  if (pathname !== '/' || entered) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Rezulv"
      className="first-run-welcome bg-page fixed inset-0 z-40 flex items-center justify-center overflow-y-auto p-3 lg:p-5"
    >
      <WelcomeContent
        action={
          <button
            type="button"
            onClick={start}
            autoFocus
            className="lift bg-sage text-ink inline-flex min-h-[48px] w-full items-center justify-center rounded-full px-6 text-[16px] font-semibold"
          >
            Enter Rezulv
          </button>
        }
      />
    </div>
  )
}
