import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Geist, Geist_Mono } from 'next/font/google'
import { AppLaunch } from '@/components/app-launch'
import { NimiqProvider } from '@/components/nimiq-provider'
import { SiteFooter } from '@/components/site-footer'
import { TabBar } from '@/components/tab-bar'
import { TopNav } from '@/components/top-nav'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })
// Bricolage Grotesque, not Inter and not another anonymous grotesque. It has
// actual drawing in it: flat-cut terminals, a tight bowl on the R, and an
// optical-size axis that keeps the big hero from going limp. The display face
// is the only place this product gets to have a voice, so it uses one.
const bricolage = Bricolage_Grotesque({
  variable: '--font-display',
  subsets: ['latin'],
  weight: ['600', '700', '800'],
})

export const metadata: Metadata = {
  title: 'Rezulv — results, not intentions',
  description:
    'Challenge communities with real stakes. Put money behind a goal, check in daily, get paid when you finish. A Nimiq Pay Mini App.',
  applicationName: 'Rezulv',
  other: { 'format-detection': 'telephone=no' },
}

export const viewport: Viewport = {
  // viewportFit cover is what lets the safe-area insets below mean anything
  // on a notched phone inside the Nimiq Pay WebView.
  viewportFit: 'cover',
  width: 'device-width',
  initialScale: 1,
  // Locked, because an accidental pinch-zoom inside a WebView with no browser
  // chrome is close to impossible for a user to undo.
  maximumScale: 1,
  userScalable: false,
  themeColor: '#0b0c0a',
}

/**
 * Two shapes from one tree.
 *
 * Below `lg` this is the phone app: a single centred column, a bottom tab bar,
 * and enough bottom padding to clear it plus the home indicator. That is the
 * shape Nimiq Pay actually renders, and it is the one that had to stay right.
 *
 * At `lg` and up the column cap comes off, the tab bar is replaced by a sticky
 * top nav, and pages spread into their own grids. Nothing is centred in a
 * 560px gutter on a desktop any more.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <AppLaunch />
        <NimiqProvider>
          <div
            className="flex min-h-dvh flex-col"
            style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
          >
            <TopNav />
            {/* The tab-bar clearance lives in a class, not an inline style, so
                the lg breakpoint can actually drop it. */}
            <div className="app-shell mx-auto flex w-full max-w-[560px] flex-1 flex-col lg:max-w-none">
              {children}
            </div>
            <SiteFooter />
          </div>
          <TabBar />
        </NimiqProvider>
      </body>
    </html>
  )
}
