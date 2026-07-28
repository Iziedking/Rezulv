import type { Metadata, Viewport } from 'next'
import { Archivo, Figtree, Geist_Mono } from 'next/font/google'
import { AppLaunch } from '@/components/app-launch'
import { FirstRunWelcome } from '@/components/first-run-welcome'
import { NimiqProvider } from '@/components/nimiq-provider'
import './globals.css'

const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })

// Archivo, run wide. The wdth axis goes to 125, which is what gives the
// display face the extended, engineered look a wearable brand wants; a heavy
// grotesk at default width reads as generic bold instead.
const display = Archivo({
  variable: '--font-display',
  subsets: ['latin'],
  axes: ['wdth'],
})

// Figtree for everything else. Geometric and slightly soft, so the interface
// stays friendly under a display face that is deliberately not.
const body = Figtree({
  variable: '--font-body',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'Rezulv · results, not intentions',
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
  themeColor: '#f2f1ed',
}

/**
 * The document only.
 *
 * Fonts, the pre-paint script, the splash and the first-run welcome live here
 * because they apply everywhere. The navigation, the footer and the phone
 * column cap live in the (app) route group instead, so that `/welcome` can opt
 * out of all of them. A landing page wearing the app's own nav reads as a
 * screen you are already inside rather than as a way in.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      // The inline script below stamps data-theme and data-launched onto this
      // element before React hydrates, so React finds attributes the server
      // never rendered and reports a mismatch. That is the intended design, not
      // a bug: the alternative is a flash of the wrong theme. This suppresses
      // the warning for this element only, one level deep, which is exactly the
      // case the escape hatch is for.
      suppressHydrationWarning
      className={`${display.variable} ${body.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/*
          Applies the saved theme, and skips the splash and the welcome for
          returning visitors, all before first paint. This has to be inline and blocking: anything
          that runs after hydration would show the light page and then snap to
          dark, or flash a splash screen and then remove it, which is worse than
          not having either feature.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var d=document.documentElement;var t=localStorage.getItem('rezulv-theme');if(t==='dark'||t==='light')d.dataset.theme=t;if(localStorage.getItem('rezulv-launched')==='1')d.dataset.launched='1';if(localStorage.getItem('rezulv-welcomed')==='1')d.dataset.welcomed='1'}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full">
        <AppLaunch />
        <FirstRunWelcome />
        <NimiqProvider>{children}</NimiqProvider>
      </body>
    </html>
  )
}
