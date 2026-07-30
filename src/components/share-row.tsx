'use client'

import { useRef, useState } from 'react'
import { Button, Label } from './ui'

/**
 * Distribution, built in.
 *
 * What gets shared is the ordinary https URL, not the `nimiqpay://` deeplink.
 * Two reasons, and the first one is a hard constraint: the Web Share API
 * rejects any scheme that is not http or https, so handing it the deeplink
 * threw a TypeError on every platform that supports sharing and dropped
 * straight into the failure branch.
 *
 * The second is that it is no longer needed. A challenge page opened in a
 * browser now offers Nimiq Pay itself, with a button on a phone and a QR on a
 * desktop, so a plain link routes people to the wallet just as well and works
 * everywhere a link works. The deeplink is still what that button and that QR
 * are built from.
 *
 * Three outcomes rather than two, because "it did not work" is not the same as
 * "you changed your mind": dismissing the share sheet is a choice and says
 * nothing, a copy that lands confirms itself, and a copy that is refused hands
 * the URL over to be copied by hand instead of blaming the URL bar.
 */
export function ShareRow({ slug, title }: { slug: string; title: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const [link, setLink] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const share = async () => {
    const url = `${window.location.origin}/c/${slug}`

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: `${title} on Rezulv`, url })
        return
      } catch (err) {
        // AbortError means the sheet was dismissed. Nothing failed, so nothing
        // should be reported; anything else falls through to the clipboard.
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }

    try {
      await navigator.clipboard.writeText(url)
      setState('copied')
      setTimeout(() => setState('idle'), 2200)
    } catch {
      // Clipboard access is refused outside a secure context and inside some
      // WebViews. Showing the URL is the one thing that always works.
      setLink(url)
      setState('manual')
      // Selecting it means copying is one keystroke rather than a careful drag.
      requestAnimationFrame(() => inputRef.current?.select())
    }
  }

  return (
    <section className="px-5 pb-10">
      <Button variant="ghost" onClick={share}>
        {state === 'copied' ? 'Link copied' : 'Share this challenge'}
      </Button>

      {state === 'manual' ? (
        <div className="mt-3">
          <Label>Copy this link</Label>
          <input
            ref={inputRef}
            readOnly
            value={link}
            onFocus={(event) => event.currentTarget.select()}
            className="border-line bg-surface text-text identifier mt-1 w-full rounded-[10px] border px-3 py-2 text-[13px]"
          />
        </div>
      ) : (
        <Label className="mt-2 block text-center">Opens the challenge, wallet and all</Label>
      )}
    </section>
  )
}
