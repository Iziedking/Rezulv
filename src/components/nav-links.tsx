'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cx } from './ui'

/**
 * The only part of the navigation that needs the current route, split out so
 * the surrounding chrome can stay a server component and keep rendering
 * NetworkBadge, which reads the server-only config.
 */

export const DESTINATIONS = [
  { href: '/browse', label: 'Browse', match: (p: string) => p.startsWith('/browse') || p.startsWith('/c/') },
  { href: '/new', label: 'Host', match: (p: string) => p === '/new' },
  { href: '/me', label: 'You', match: (p: string) => p === '/me' },
]

export function NavLinks() {
  const pathname = usePathname()

  return (
    <>
      {DESTINATIONS.map((link) => {
        const active = link.match(pathname)
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={cx(
              'label group transition-colors',
              active ? 'text-text' : 'text-faint hover:text-muted',
            )}
          >
            {link.label}
            <span
              className={cx(
                'mt-1.5 block h-[2px] rounded-full transition-colors',
                active ? 'bg-sage' : 'bg-transparent',
              )}
            />
          </Link>
        )
      })}
    </>
  )
}

/** The phone-width version: three destinations pinned to the bottom edge. */
export function TabLinks() {
  const pathname = usePathname()

  return (
    <>
      {DESTINATIONS.map((tab) => {
        const active = tab.match(pathname)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cx(
              'label flex-1 py-4 text-center transition-colors',
              active ? 'text-sage' : 'text-faint active:text-muted',
            )}
          >
            {tab.label}
          </Link>
        )
      })}
    </>
  )
}
