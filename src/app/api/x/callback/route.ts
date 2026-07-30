import 'server-only'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { eq } from 'drizzle-orm'
import { handler } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { readSession } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CLIENT_ID = process.env.X_CLIENT_ID
const CLIENT_SECRET = process.env.X_CLIENT_SECRET
const REDIRECT_URI = process.env.X_REDIRECT_URI

/** X can be slow, and a hung OAuth callback looks identical to a broken one. */
const X_TIMEOUT_MS = 10_000

export const GET = handler(async (request: NextRequest) => {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')

  /**
   * Back to the profile.
   *
   * The origin used to come from `NEXT_PUBLIC_APP_URL`, which was set nowhere
   * and validated nowhere, so it always fell through to `http://localhost:3000`.
   * In production that meant the account genuinely connected and the browser
   * was then sent to a machine that was not there: a sign-in that looked like
   * it hung for minutes and had in fact already succeeded.
   *
   * The fix is to not name an origin at all. A relative `Location` is resolved
   * by the browser against the URL it just asked for, so this is correct on the
   * deployment, on a preview URL and in local development, with no environment
   * variable to forget and no forwarded host header to trust.
   */
  const redirect = (status: string) =>
    new NextResponse(null, { status: 303, headers: { Location: `/me?x=${status}` } })

  if (error === 'access_denied') return redirect('denied')
  if (!CLIENT_ID || !CLIENT_SECRET || !REDIRECT_URI) return redirect('unconfigured')
  if (!code || !state) return redirect('failed')

  const jar = await cookies()
  const savedState = jar.get('x_oauth_state')?.value
  const verifier = jar.get('x_oauth_verifier')?.value

  // Clear the temporary cookies
  jar.delete('x_oauth_state')
  jar.delete('x_oauth_verifier')

  if (!savedState || !verifier || state !== savedState) return redirect('failed')

  const session = await readSession()
  if (!session) return redirect('nosession')

  // Both calls are bounded. Without a timeout a stalled connection to X keeps
  // the whole function alive until the platform kills it minutes later, and
  // the person waiting sees a spinner the entire time with no way to tell a
  // slow sign-in from a broken one.
  let xUser: { id: string; username: string; name: string; profile_image_url?: string }

  try {
    const tokenRes = await fetch('https://api.twitter.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI,
        code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(X_TIMEOUT_MS),
    })

    if (!tokenRes.ok) {
      console.error('[rezulv] x token exchange failed:', await tokenRes.text())
      return redirect('failed')
    }

    const { access_token } = await tokenRes.json()

    const profileRes = await fetch(
      'https://api.twitter.com/2/users/me?user.fields=profile_image_url,name,username',
      {
        headers: { Authorization: `Bearer ${access_token}` },
        signal: AbortSignal.timeout(X_TIMEOUT_MS),
      },
    )

    if (!profileRes.ok) {
      console.error('[rezulv] x profile fetch failed:', await profileRes.text())
      return redirect('failed')
    }

    xUser = (await profileRes.json()).data
  } catch (err) {
    console.error('[rezulv] x sign-in did not complete:', err)
    return redirect('failed')
  }

  // Check if this X account is already linked to a different user
  const [existing] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.xUserId, xUser.id))

  if (existing && existing.id !== session.userId) {
    return redirect('taken')
  }

  // Store X identity on the user row
  await db
    .update(schema.users)
    .set({
      xUserId: xUser.id,
      xHandle: xUser.username,
      xName: xUser.name,
      xAvatarUrl: xUser.profile_image_url ?? null,
    })
    .where(eq(schema.users.id, session.userId))

  return redirect('connected')
})