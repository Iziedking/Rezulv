'use client'

import { useState } from 'react'
import { miniAppDeeplink } from '@/lib/nimiq/deeplink'
import { Button, Label } from './ui'

/**
 * Distribution, built in.
 *
 * The copied link is the `nimiqpay://miniapp` deeplink rather than a plain
 * URL, so tapping it on a phone opens Rezulv inside Nimiq Pay with wallet
 * access already there, instead of dumping someone into a mobile browser where
 * none of the money features work.
 */
export function ShareRow({ slug, title }: { slug: string; title: string }) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)

  const share = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const url = `${origin}/c/${slug}`
    const deeplink = miniAppDeeplink(url)
    const text = `${title} on Rezulv · ${deeplink}`

    // navigator.share is unavailable on the plain-http dev URL, and clipboard
    // access can be refused inside a WebView, so there are two fallbacks and
    // the last one tells the truth rather than pretending it worked.
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: `${title} on Rezulv`, text: title, url: deeplink })
        return
      }
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      setFailed(true)
      setTimeout(() => setFailed(false), 3500)
    }
  }

  return (
    <section className="px-5 pb-10">
      <Button variant="ghost" onClick={share}>
        {copied ? 'Link copied' : failed ? 'Could not copy, long-press the URL bar' : 'Share this challenge'}
      </Button>
      <Label className="mt-2 block text-center">Opens straight into Nimiq Pay</Label>
    </section>
  )
}
