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
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

export const GET = handler(async (request: NextRequest) => {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')

  const redirect = (status: string) =>
    NextResponse.redirect(new URL(`/me?x=${status}`, APP_URL))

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

  // Exchange code for token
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
  })

  if (!tokenRes.ok) {
    console.error('[rezulv] x token exchange failed:', await tokenRes.text())
    return redirect('failed')
  }

  const { access_token } = await tokenRes.json()

  // Fetch the X profile
  const profileRes = await fetch('https://api.twitter.com/2/users/me?user.fields=profile_image_url,name,username', {
    headers: { Authorization: `Bearer ${access_token}` },
  })

  if (!profileRes.ok) {
    console.error('[rezulv] x profile fetch failed:', await profileRes.text())
    return redirect('failed')
  }

  const { data: xUser } = await profileRes.json()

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