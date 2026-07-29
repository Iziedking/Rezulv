'use client'

import { useEffect, useState } from 'react'
import { Mark } from './logo'
import { cx } from './ui'

/**
 * The launch screen.
 *
 * Held for 2.4 seconds, faded, and unmounted at 2800ms so nothing invisible is
 * left sitting over the page swallowing taps.
 *
 * It runs on every load rather than once per device, because it now opens the
 * landing page rather than dropping someone straight into the app. Arriving at
 * a pitch with no transition reads as a page that half-loaded; the splash is
 * what makes it read as an entrance.
 */
export function AppLaunch() {
  const [phase, setPhase] = useState<'in' | 'out' | 'gone'>('in')

  useEffect(() => {
    const fade = setTimeout(() => setPhase('out'), 2400)
    const drop = setTimeout(() => setPhase('gone'), 2800)
    return () => {
      clearTimeout(fade)
      clearTimeout(drop)
    }
  }, [])

  if (phase === 'gone') return null

  return (
    <div
      aria-hidden
      className={cx(
        'app-launch bg-page fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 transition-opacity duration-300',
        phase === 'out' && 'pointer-events-none opacity-0',
      )}
    >
      <div className="flex flex-col items-center">
        <Mark className="text-text animate-mark-bounce h-16 w-16" />
        <span className="bg-sage animate-mark-floor mt-4 block h-[3px] w-12 rounded-full" />
      </div>

      {/* The wordmark alone here, not the lockup. The mark is already bouncing
          above it, and showing it twice would read as a mistake. */}
      <div className="flex flex-col items-center gap-3">
        <span className="display text-text text-[30px] leading-none">
          rezul<span className="text-sage">v</span>
        </span>
        <span className="label text-faint">Results, not intentions</span>
      </div>
    </div>
  )
}
