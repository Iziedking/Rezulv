import type { Metadata, Viewport } from 'next'
import { Archivo, Geist, Geist_Mono } from 'next/font/google'
import { NimiqProvider } from '@/components/nimiq-provider'
import { TabBar } from '@/components/tab-bar'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })
// Archivo, not Inter. Inter as a display face is the house style of every
// generated landing page on the internet.
const archivo = Archivo({ variable: '--font-display', subsets: ['latin'], weight: ['600', '700'] })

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

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${archivo.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <NimiqProvider>
          <div
            className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col"
            style={{
              paddingTop: 'env(safe-area-inset-top, 0px)',
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 72px)',
            }}
          >
            {children}
          </div>
          <TabBar />
        </NimiqProvider>
      </body>
    </html>
  )
}
