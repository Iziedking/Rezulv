'use client'

import { useState } from 'react'
import { isInsideNimiqPay } from '@/lib/client/nimiq-client'
import { miniAppDeeplink } from '@/lib/nimiq/deeplink'
import { Button, Card, Label } from './ui'

/**
 * The way out of a dead end.
 *
 * Every money path needs a wallet, and the wallet only exists inside Nimiq Pay.
 * For a long time the app said exactly that and stopped: "Open Rezulv inside
 * Nimiq Pay." Someone reading it in a desktop browser had no idea what to do
 * next, which made the whole staking half of the product look broken to anyone
 * who did not already own the app.
 *
 * So this replaces the sentence with something pressable, and it has to answer
 * two different people:
 *
 *  - on a phone, the `nimiqpay://` deeplink opens the app directly, so a button
 *    is the whole answer.
 *  - on a desktop, that scheme does nothing at all. There is no browser
 *    extension and no desktop Nimiq Pay, so the only real handoff is to the
 *    phone in their pocket, and that means a QR code.
 *
 * The QR is generated on demand rather than on mount. It is roughly 50KB of
 * encoder that most visitors never need, and doing it in a click handler keeps
 * it out of the initial bundle and out of an effect.
 */
export function OpenInNimiqPay({ reason }: { reason: string }) {
  const [qr, setQr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  // Rendered by pages that are themselves already client components, so this
  // reads correctly on the first paint inside the WebView and there is no
  // flash of a "get the app" card at people who are already in the app.
  if (isInsideNimiqPay()) return null

  const open = () => {
    window.location.href = miniAppDeeplink(window.location.href)
  }

  const showQr = async () => {
    if (qr) {
      setQr(null)
      return
    }
    setBusy(true)
    setFailed(false)
    try {
      // Loaded here, not at the top of the file, so the encoder is fetched only
      // by the desktop visitors who actually asked to see a code.
      //
      // qrcode is CommonJS, and bundlers disagree about whether the module
      // object lands on `default` or on the namespace itself, so both are
      // tried. `toDataURL` rather than the SVG renderer specifically because
      // `toString` would collide with Object.prototype.toString: if the interop
      // guess were wrong, that one would not throw, it would quietly hand back
      // "[object Module]" and we would render nonsense.
      const mod = await import('qrcode')
      const encoder = mod.default ?? mod
      if (typeof encoder?.toDataURL !== 'function') {
        throw new Error('The QR encoder did not load in a shape we recognise.')
      }
      const png = await encoder.toDataURL(miniAppDeeplink(window.location.href), {
        margin: 1,
        width: 512,
        errorCorrectionLevel: 'M',
        // Transparent behind the modules, so the code sits on the card in
        // either theme rather than punching a white square into a dark page.
        color: { dark: '#0a0a0a', light: '#00000000' },
      })
      setQr(png)
    } catch (err) {
      // The card already tells the visitor what to do instead, but a swallowed
      // failure here is invisible to us, and this path only runs on machines we
      // will never see.
      console.error('[rezulv] QR generation failed', err)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="border-sage/40 bg-sage/5">
      <Label>Wallet needed</Label>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{reason}</p>

      {/* Order flips on a mouse. Tapping the deeplink is the whole answer on a
          phone, but on a desktop it is silent by design, because `nimiqpay://`
          has nothing registered to handle it. Leading with it there means
          pressing the obvious button and watching nothing happen, so the QR
          takes the top slot instead. */}
      <div className="mt-4 flex flex-col gap-2">
        <Button type="button" onClick={open} className="[@media(pointer:fine)]:order-2">
          Open in Nimiq Pay
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={showQr}
          disabled={busy}
          className="[@media(pointer:fine)]:order-1"
        >
          {busy ? 'Building the code…' : qr ? 'Hide the QR code' : 'On a computer? Show a QR code'}
        </Button>
      </div>

      <p className="mt-3 text-center text-[13px] leading-relaxed text-faint [@media(pointer:coarse)]:hidden">
        Nimiq Pay is a phone app, so the button above will not do anything on a computer. Scan the
        code instead.
      </p>

      {failed ? (
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          The code would not generate. Open this page on your phone instead.
        </p>
      ) : null}

      {qr ? (
        <div className="mt-4 flex flex-col items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL
              built in this browser a moment ago; there is nothing for the image
              optimiser to fetch, resize or cache. */}
          <img
            src={qr}
            alt="QR code that opens this page inside Nimiq Pay"
            className="bg-bone h-44 w-44 rounded-[12px] p-3"
          />
          <p className="text-center text-[13px] leading-relaxed text-muted">
            Scan it with your phone camera. It opens this exact page inside Nimiq Pay, wallet and
            all.
          </p>
        </div>
      ) : null}

      <p className="mt-4 text-center text-[13px] leading-relaxed text-faint">
        No Nimiq Pay yet?{' '}
        <a
          className="text-text underline underline-offset-2"
          href="https://apps.apple.com/app/nimiq-pay/id6471844738"
          target="_blank"
          rel="noreferrer noopener"
        >
          iOS
        </a>{' '}
        ·{' '}
        <a
          className="text-text underline underline-offset-2"
          href="https://play.google.com/store/apps/details?id=com.nimiq.pay"
          target="_blank"
          rel="noreferrer noopener"
        >
          Android
        </a>
      </p>
    </Card>
  )
}
