import Link from 'next/link'
import { Logo } from './logo'
import { NavLinks } from './nav-links'
import { NetworkBadge } from './network-badge'
import { ThemeToggle } from './theme-toggle'

/**
 * The wide-screen navigation.
 *
 * Hidden below `lg`, where the bottom tab bar takes over. Inside Nimiq Pay this
 * never renders, because that WebView is always phone width. It exists so the
 * app does not look like a phone screenshot stranded in the middle of a desktop
 * browser when a judge opens the deployed URL.
 *
 * A server component on purpose: NetworkBadge reads the server-only config, so
 * only the active-link state is pushed down into a client child.
 */
export function TopNav() {
  return (
    <header className="border-line bg-page/95 sticky top-0 z-30 hidden border-b backdrop-blur-sm lg:block">
      <div className="mx-auto flex w-full max-w-[1240px] items-center gap-10 px-8 py-4">
        {/* Home is the landing page, not the feed. Tapping the wordmark is how
            you get back to it. */}
        <Link href="/" className="text-text shrink-0" aria-label="Rezulv, back to the landing page">
          <Logo size="sm" />
        </Link>

        <nav className="flex flex-1 items-center gap-8">
          <NavLinks />
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          <NetworkBadge />
          <ThemeToggle />
          <Link
            href="/new"
            className="label lift bg-sage text-ink rounded-full px-4 py-2.5"
          >
            Host a challenge
          </Link>
        </div>
      </div>
    </header>
  )
}
