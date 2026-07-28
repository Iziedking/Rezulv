'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cx } from './ui'

/**
 * Three destinations, fixed to the bottom, sitting above the home indicator.
 *
 * A WebView inside Nimiq Pay has no browser chrome and no reliable back
 * button, so navigation has to be visible at all times or people get stranded.
 */

const TABS = [
  { href: '/', label: 'Browse', match: (p: string) => p === '/' || p.startsWith('/c/') },
  { href: '/new', label: 'Host', match: (p: string) => p === '/new' },
  { href: '/me', label: 'You', match: (p: string) => p === '/me' },
]

export function TabBar() {
  const pathname = usePathname()

  return (
    <nav
      className="border-line bg-ink/95 fixed inset-x-0 bottom-0 z-20 border-t backdrop-blur-none"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="mx-auto flex w-full max-w-[560px]">
        {TABS.map((tab) => {
          const active = tab.match(pathname)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'label flex-1 py-4 text-center transition-colors',
                active ? 'text-acid' : 'text-faint active:text-muted',
              )}
            >
              {tab.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
