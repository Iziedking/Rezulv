import 'server-only'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { handler } from '@/lib/api'
import { readSession } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CLIENT_ID = process.env.X_CLIENT_ID
const REDIRECT_URI = process.env.X_REDIRECT_URI

export const GET = handler(async () => {
  /**
   * Back to the profile. Relative on purpose, for the reasons in the callback:
   * this used to fall back to a hardcoded `http://localhost:3000` and sent
   * production users to their own machine. The browser resolves a relative
   * `Location` against the URL it just asked for, which is always right.
   */
  const back = (status: string) =>
    new NextResponse(null, { status: 303, headers: { Location: `/me?x=${status}` } })

  if (!CLIENT_ID || !REDIRECT_URI) return back('unconfigured')

  const session = await readSession()
  if (!session) return back('nosession')

  // Generate PKCE code verifier and challenge
  const verifier = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '')
  const encoder = new TextEncoder()
  const data = encoder.encode(verifier)
  const digest = await crypto.subtle.digest('SHA-256', data)
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')

  // State ties the callback back to this session
  const state = crypto.randomUUID()

  const jar = await cookies()
  jar.set('x_oauth_state', state, { httpOnly: true, sameSite: 'lax', maxAge: 600, path: '/' })
  jar.set('x_oauth_verifier', verifier, { httpOnly: true, sameSite: 'lax', maxAge: 600, path: '/' })

  const url = new URL('https://twitter.com/i/oauth2/authorize')
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', CLIENT_ID)
  url.searchParams.set('redirect_uri', REDIRECT_URI)
  url.searchParams.set('scope', 'users.read tweet.read')
  url.searchParams.set('state', state)
  url.searchParams.set('code_challenge', challenge)
  url.searchParams.set('code_challenge_method', 'S256')

  return NextResponse.redirect(url)
})