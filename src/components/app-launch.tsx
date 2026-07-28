'use client'

import { useEffect, useState } from 'react'
import { Mark } from './logo'
import { cx } from './ui'

/** Shared with the inline script in the layout, which reads it before paint. */
export const SEEN_KEY = 'rezulv-launched'

/**
 * The launch screen, shown once per device.
 *
 * The competition scores "can someone go from zero to using the Mini App in
 * under 60 seconds", and a splash on every open spends that budget on something
 * that is not using the app. Shown once it is a brand moment; shown every time
 * it is a toll.
 *
 * Returning visitors never see it at all, and never see it flash either: the
 * inline script in the layout sets `data-launched` on the root element before
 * first paint and the CSS hides this outright, so there is nothing to catch.
 *
 * On a first run it holds 1.5 seconds, fades, and unmounts at 1800ms so
 * nothing invisible is left sitting over the app swallowing taps. That is long
 * enough to register the mark and short enough that nobody waits on it.
 */
export function AppLaunch() {
  const [phase, setPhase] = useState<'in' | 'out' | 'gone'>('in')

  useEffect(() => {
    try {
      window.localStorage.setItem(SEEN_KEY, '1')
    } catch {
      // Storage disabled. The splash then shows every time, which is the
      // harmless way to be wrong about this.
    }

    // The timers run either way. A returning visitor never sees any of it: the
    // inline script sets data-launched before first paint and the stylesheet
    // hides this outright, so there is nothing to hurry off the screen.
    const fade = setTimeout(() => setPhase('out'), 1500)
    const drop = setTimeout(() => setPhase('gone'), 1800)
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
