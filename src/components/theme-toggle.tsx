'use client'

import { cx } from './ui'

/**
 * Light and dark, with the device as the starting point.
 *
 * There is no third "system" state on purpose. The device preference is already
 * the default, so a three-way control would mostly be a way to sit in a state
 * that looks identical to the one either side of it.
 *
 * No React state at all. The current theme lives on the root element, put there
 * before first paint by the inline script in the layout, and which icon to show
 * is decided by CSS from that same attribute. Mirroring it into component state
 * would mean an effect that reads the DOM on mount and re-renders, which is
 * both a wasted render and a hydration mismatch waiting to happen.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const toggle = () => {
    const root = document.documentElement
    // The chosen theme wins; with no choice made, fall back to the device.
    const dark =
      root.dataset.theme === 'dark' ||
      (!root.dataset.theme && window.matchMedia('(prefers-color-scheme: dark)').matches)
    const next = dark ? 'light' : 'dark'

    root.dataset.theme = next
    try {
      window.localStorage.setItem('rezulv-theme', next)
    } catch {
      // Private mode, or storage disabled. The theme still applies for this
      // visit, it just will not be remembered, which is a fine way to fail.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch between light and dark"
      title="Switch between light and dark"
      className={cx(
        'border-line text-muted hover:text-text hover:border-line-bright inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors',
        className,
      )}
    >
      {/* Both icons ship; CSS shows whichever matches the active theme. */}
      <MoonIcon className="icon-in-light" />
      <SunIcon className="icon-in-dark" />
    </button>
  )
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cx('h-[18px] w-[18px]', className)} aria-hidden>
      <path
        d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function SunIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cx('h-[18px] w-[18px]', className)} aria-hidden>
      <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2" />
        <path d="M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6" />
      </g>
    </svg>
  )
}
