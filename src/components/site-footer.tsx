import Link from 'next/link'
import { Logo } from './logo'

/**
 * Wide screens only.
 *
 * On a phone the bottom tab bar already owns that edge and a footer under it
 * would just be dead scroll. On a desktop the page needs somewhere to end, and
 * this is also the honest place to restate that Rezulv never holds the money.
 */
export function SiteFooter() {
  return (
    <footer className="border-line mt-auto hidden border-t lg:block">
      <div className="wrap flex items-start justify-between gap-16 py-12">
        <div className="max-w-[38ch]">
          <Link href="/" className="text-text" aria-label="Rezulv, home">
            <Logo size="sm" />
          </Link>
          <p className="text-muted mt-4 text-[14px] leading-relaxed">
            Entry fees go straight to the host and the host pays the winners. Rezulv never holds a
            balance and never touches a private key. Every stake and payout is confirmed on the
            Nimiq chain before it counts.
          </p>
        </div>

        <div className="flex gap-16">
          <FooterCol
            heading="App"
            links={[
              { href: '/browse', label: 'Browse' },
              { href: '/new', label: 'Host a challenge' },
              { href: '/me', label: 'Your runs' },
            ]}
          />
          <FooterCol
            heading="Built on"
            links={[
              { href: 'https://nimiq.dev/mini-apps/', label: 'Nimiq Mini Apps' },
              { href: 'https://nimiq.com', label: 'Nimiq' },
            ]}
          />
        </div>
      </div>

      <div className="border-line border-t">
        <div className="wrap flex items-center justify-between gap-4 py-5">
          <span className="label text-faint">Results, not intentions</span>
          <span className="label text-faint">Nimiq Mini Apps Competition, Cycle I</span>
        </div>
      </div>
    </footer>
  )
}

function FooterCol({
  heading,
  links,
}: {
  heading: string
  links: Array<{ href: string; label: string }>
}) {
  const external = (href: string) => href.startsWith('http')
  return (
    <div className="flex flex-col gap-3">
      <span className="label text-sage">{heading}</span>
      {links.map((link) =>
        external(link.href) ? (
          <a
            key={link.href}
            href={link.href}
            target="_blank"
            rel="noreferrer"
            className="text-muted hover:text-text text-[14px] transition-colors"
          >
            {link.label}
          </a>
        ) : (
          <Link
            key={link.href}
            href={link.href}
            className="text-muted hover:text-text text-[14px] transition-colors"
          >
            {link.label}
          </Link>
        ),
      )}
    </div>
  )
}
