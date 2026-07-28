import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { config } from '@/lib/config'
import { currentUser } from '@/lib/session'
import { authorizeUrl, createPkce, createState } from '@/lib/x/oauth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Start the X round trip.
 *
 * A redirect rather than JSON, because the browser has to leave for x.com and a
 * fetch cannot take it there. The state and the PKCE verifier ride in short
 * HttpOnly cookies: the verifier must never reach the client, and the state is
 * what proves the callback belongs to this request rather than to somebody
 * else's forged one.
 *
 * Ten minutes is generous for a login and short enough that an abandoned
 * attempt does not leave a usable token lying around.
 */
export async function GET() {
  if (!config.x.enabled) {
    return NextResponse.redirect(new URL('/me?x=unconfigured', baseUrl()))
  }

  // Connecting X attaches an identity to an existing account, so there has to
  // be one. Without a session there is nothing to attach it to.
  const user = await currentUser()
  if (!user) {
    return NextResponse.redirect(new URL('/me?x=nosession', baseUrl()))
  }

  const state = createState()
  const { verifier, challenge } = createPkce()

  const jar = await cookies()
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 600,
  }
  jar.set('x_oauth_state', state, options)
  jar.set('x_oauth_verifier', verifier, options)

  return NextResponse.redirect(authorizeUrl({ state, challenge }))
}

/** The callback URL is the one X was told about, so it is the source of truth. */
function baseUrl(): string {
  return config.x.enabled ? new URL(config.x.redirectUri).origin : 'http://localhost:3000'
}
