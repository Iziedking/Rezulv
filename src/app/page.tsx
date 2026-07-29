import type { Metadata } from 'next'
import Link from 'next/link'
import { WelcomeContent } from '@/components/welcome-content'

// Rendered per request, so the photo rail draws a different set each visit
// rather than baking one selection in at build time.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Rezulv · put money behind a goal',
  description:
    'Challenge communities with real stakes. Pick a challenge, check in daily, and split the pot with everyone who finishes. A Nimiq Pay Mini App.',
  openGraph: {
    title: 'Rezulv · results, not intentions',
    description:
      'Put money behind a goal, check in daily, get paid when you finish. Every stake and payout is confirmed on the Nimiq chain.',
    type: 'website',
  },
}

/**
 * The shareable version of the welcome.
 *
 * The overlay on first open is what most people will actually see, but a
 * marketing link needs somewhere real to point, and so does the competition
 * submission. This is that page. It is indexable and has its own Open Graph
 * copy, which the in-app overlay obviously cannot have.
 *
 * It sits outside the (app) route group on purpose, so it carries no navigation
 * and no footer. A landing page wearing the app's own chrome reads as a screen
 * you are already inside rather than as a way in.
 *
 * This is the root now. The main link lands here every time rather than once,
 * and the wordmark in the app returns to it, so it is a place you can go back
 * to rather than a thing that happened once on your first visit.
 */
export default function WelcomePage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-3 lg:p-5">
      <WelcomeContent
        action={
          <Link
            href="/browse"
            className="lift bg-sage text-ink inline-flex min-h-[48px] w-full items-center justify-center rounded-full px-6 text-[16px] font-semibold"
          >
            Enter Rezulv
          </Link>
        }
      />
    </main>
  )
}
