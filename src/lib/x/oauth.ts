import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { config } from '@/lib/config'

/**
 * X OAuth 2.0, Authorization Code with PKCE.
 *
 * X requires PKCE even for confidential clients, so every round trip carries a
 * verifier that never leaves this server and a challenge that does. The token
 * endpoint additionally wants HTTP Basic auth with the client id and secret,
 * which is the part that differs from most OAuth 2.0 providers and the part
 * that fails silently with a 401 if you send the credentials in the body.
 *
 * Scopes are the minimum that returns a profile: `users.read` needs `tweet.read`
 * alongside it, which X enforces, and `offline.access` is deliberately NOT
 * requested. We read the profile once at connect time and never again, so a
 * refresh token would be a credential we store, never use, and have to protect.
 */

const AUTHORIZE_URL = 'https://x.com/i/oauth2/authorize'
const TOKEN_URL = 'https://api.x.com/2/oauth2/token'
const ME_URL = 'https://api.x.com/2/users/me?user.fields=profile_image_url,name,username'

const SCOPES = ['tweet.read', 'users.read'] as const

/** URL-safe base64 with the padding stripped, which is what PKCE expects. */
function base64url(input: Buffer): string {
  return input.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function createPkce(): { verifier: string; challenge: string } {
  const verifier = base64url(randomBytes(32))
  const challenge = base64url(createHash('sha256').update(verifier).digest())
  return { verifier, challenge }
}

export function createState(): string {
  return base64url(randomBytes(16))
}

export function authorizeUrl({
  state,
  challenge,
}: {
  state: string
  challenge: string
}): string {
  if (!config.x.enabled) throw new Error('X sign-in is not configured')

  const url = new URL(AUTHORIZE_URL)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', config.x.clientId)
  url.searchParams.set('redirect_uri', config.x.redirectUri)
  url.searchParams.set('scope', SCOPES.join(' '))
  url.searchParams.set('state', state)
  url.searchParams.set('code_challenge', challenge)
  url.searchParams.set('code_challenge_method', 'S256')
  return url.toString()
}

export interface XProfile {
  id: string
  username: string
  name: string
  avatarUrl: string | null
}

/**
 * Swap the authorization code for a token, then read the profile with it.
 *
 * The token is used here and thrown away. Nothing about it is persisted: the
 * only thing worth keeping is who the person is, and once we know that, a stored
 * access token would be a liability rather than an asset.
 */
export async function exchangeCodeForProfile({
  code,
  verifier,
}: {
  code: string
  verifier: string
}): Promise<XProfile> {
  if (!config.x.enabled) throw new Error('X sign-in is not configured')

  const basic = Buffer.from(`${config.x.clientId}:${config.x.clientSecret}`).toString('base64')

  const tokenResponse = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      authorization: `Basic ${basic}`,
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.x.redirectUri,
      code_verifier: verifier,
    }),
    cache: 'no-store',
  })

  if (!tokenResponse.ok) {
    // The body carries X's own reason, and it is almost always a redirect_uri
    // that does not match the one registered on the app. Worth surfacing.
    const detail = await tokenResponse.text().catch(() => '')
    throw new Error(`token exchange failed (${tokenResponse.status}): ${detail.slice(0, 300)}`)
  }

  const token = (await tokenResponse.json()) as { access_token?: string }
  if (!token.access_token) throw new Error('token exchange returned no access_token')

  const meResponse = await fetch(ME_URL, {
    headers: { authorization: `Bearer ${token.access_token}` },
    cache: 'no-store',
  })

  if (!meResponse.ok) {
    const detail = await meResponse.text().catch(() => '')
    throw new Error(`profile read failed (${meResponse.status}): ${detail.slice(0, 300)}`)
  }

  const body = (await meResponse.json()) as {
    data?: { id?: string; username?: string; name?: string; profile_image_url?: string }
  }
  const me = body.data
  if (!me?.id || !me.username) throw new Error('profile read returned no id or username')

  return {
    id: me.id,
    username: me.username,
    name: me.name ?? me.username,
    // X hands back a 48px `_normal` crop by default. The same URL without that
    // suffix is the full-size original, which is what a retina avatar needs.
    avatarUrl: me.profile_image_url ? me.profile_image_url.replace('_normal', '') : null,
  }
}
