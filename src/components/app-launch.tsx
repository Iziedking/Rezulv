'use client'

import { useEffect, useState } from 'react'
import { Mark } from './logo'
import { cx } from './ui'

/**
 * The launch screen.
 *
 * Lives in the root layout, so it mounts once and is gone for the rest of the
 * session. Client-side navigation never brings it back; that is what the
 * per-route loading files are for.
 *
 * It is deliberately short. Opening a Mini App from Nimiq Pay already costs a
 * WebView cold start, and a splash that outstays it turns a brand moment into a
 * delay. It fades at 750ms and unmounts at 1050ms, so nothing invisible is left
 * sitting over the app swallowing taps.
 *
 * Rendered on the server too, which means it covers the first paint rather than
 * flashing in after hydration.
 */
export function AppLaunch() {
  const [phase, setPhase] = useState<'in' | 'out' | 'gone'>('in')

  useEffect(() => {
    const fade = setTimeout(() => setPhase('out'), 750)
    const drop = setTimeout(() => setPhase('gone'), 1050)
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
        'bg-ink fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 transition-opacity duration-300',
        phase === 'out' && 'pointer-events-none opacity-0',
      )}
    >
      <div className="flex flex-col items-center">
        <Mark className="text-text animate-mark-bounce h-16 w-16" />
        <span className="bg-ember animate-mark-floor mt-4 block h-[3px] w-12 rounded-full" />
      </div>

      {/* The wordmark alone here, not the lockup. The mark is already bouncing
          above it, and showing it twice would read as a mistake. */}
      <div className="flex flex-col items-center gap-3">
        <span className="display text-text text-[26px] leading-none tracking-[-0.03em]">
          rezul<span className="text-ember">v</span>
        </span>
        <span className="label text-faint">Results, not intentions</span>
      </div>
    </div>
  )
}
