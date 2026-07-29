'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Logo } from '@/components/logo'
import { useNimiq } from '@/components/nimiq-provider'
import { OpenInNimiqPay } from '@/components/open-in-nimiq-pay'
import { Button, ErrorNote } from '@/components/ui'

/**
 * The wallet step, between the landing page and the app.
 *
 * Rezulv is a money product, so the wallet is not an afterthought buried in a
 * profile screen. Asking here means someone arrives at their first challenge
 * already able to stake, rather than discovering three screens later that the
 * interesting half needs an app they do not have.
 *
 * It sits outside the `(app)` route group deliberately, so there is no nav and
 * no tab bar: this is a step you pass through, not a place you are inside.
 *
 * There is a way past it. That is a considered decision rather than a hedge.
 * The competition scores whether someone can go from zero to using the Mini App
 * in under sixty seconds, and Nimiq Pay is a phone app, so a hard block would
 * leave anyone on a desktop staring at a QR code with the product permanently
 * out of reach. Free challenges genuinely work without a wallet, so refusing to
 * show them would be a lie about our own app. The wallet is led with, strongly,
 * and skipping it is quiet.
 */
export default function StartPage() {
  const router = useRouter()
  const { ready, wallet, insideNimiqPay, connecting, connectWallet, walletError } = useNimiq()

  // Already connected, so there is nothing to ask. Straight through, and in an
  // effect rather than in the render body, because navigating while rendering
  // updates the router mid-render and React is right to complain about it.
  // `replace` rather than `push` so Back does not bounce off this screen.
  useEffect(() => {
    if (ready && wallet) router.replace('/browse')
  }, [ready, wallet, router])

  const connect = async () => {
    const result = await connectWallet()
    if (result) router.replace('/browse')
  }

  // The effect above is already navigating. Rendering the prompt in the meantime
  // would flash "bring your wallet" at someone who brought one.
  const leaving = ready && wallet !== null
  if (leaving) return <main className="min-h-dvh" />

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center p-5">
      <div className="w-full max-w-[420px]">
        {/* Logo already renders the mark and the logotype together, so it needs
            no sizing class and no wordmark beside it. */}
        <Logo size="md" className="text-text" />

        <h1 className="display text-text mt-6 text-[clamp(28px,7vw,38px)] leading-[1.02]">
          Bring your <span className="text-sage">wallet.</span>
        </h1>
        <p className="text-muted mt-3 text-[15px] leading-relaxed">
          Challenges here carry real stakes. Entry fees leave your wallet and winnings come back to
          it, so connecting now means you can join anything you find.
        </p>

        {walletError ? (
          <div className="mt-4">
            <ErrorNote>{walletError}</ErrorNote>
          </div>
        ) : null}

        <div className="mt-6">
          {!ready ? (
            <div className="animate-pending bg-surface-2 h-[46px] rounded-[12px]" />
          ) : insideNimiqPay ? (
            <Button onClick={connect} disabled={connecting}>
              {connecting ? 'Connecting…' : 'Connect Nimiq wallet'}
            </Button>
          ) : (
            <OpenInNimiqPay reason="Your wallet lives in Nimiq Pay rather than in this browser, so that is where Rezulv can reach it." />
          )}
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/browse"
            className="text-faint hover:text-muted text-[14px] underline underline-offset-4 transition-colors"
          >
            Skip for now, browse free challenges
          </Link>
        </div>
      </div>
    </main>
  )
}
