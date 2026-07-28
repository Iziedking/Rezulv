import { eq, ne, and } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { config } from '@/lib/config'
import { db, schema } from '@/lib/db'
import { currentUser } from '@/lib/session'
import { exchangeCodeForProfile } from '@/lib/x/oauth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Where X sends the browser back to.
 *
 * Everything here is checked before anything is written. The state cookie is
 * compared against the state in the query, which is what makes a forged
 * callback useless: an attacker can send someone to this URL with their own
 * code, but they cannot set a cookie on this origin to match it.
 *
 * Failures redirect with a reason rather than rendering an error page. The user
 * is mid-journey and belongs back on their profile with something readable, not
 * on a dead end.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const back = (reason: string) => NextResponse.redirect(new URL(`/me?x=${reason}`, url.origin))

  if (!config.x.enabled) return back('unconfigured')

  // X reports a refusal here rather than by failing the exchange.
  if (url.searchParams.get('error')) return back('denied')

  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  if (!code || !state) return back('failed')

  const jar = await cookies()
  const expectedState = jar.get('x_oauth_state')?.value
  const verifier = jar.get('x_oauth_verifier')?.value

  // Single use, whatever happens next.
  jar.delete('x_oauth_state')
  jar.delete('x_oauth_verifier')

  if (!expectedState || !verifier || state !== expectedState) return back('failed')

  const user = await currentUser()
  if (!user) return back('nosession')

  let profile
  try {
    profile = await exchangeCodeForProfile({ code, verifier })
  } catch (err) {
    console.error('[rezulv] X connect failed', err)
    return back('failed')
  }

  // One X account cannot back two devices, or the same person appears twice on
  // a leaderboard. The unique index would refuse the write anyway; catching it
  // here means the user gets a sentence instead of a 500.
  const [claimed] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(eq(schema.users.xUserId, profile.id), ne(schema.users.id, user.id)))

  if (claimed) return back('taken')

  await db
    .update(schema.users)
    .set({
      xUserId: profile.id,
      xHandle: profile.username,
      xName: profile.name,
      xAvatarUrl: profile.avatarUrl,
      // Only fill the display name if the person has not chosen one. Their own
      // choice outranks whatever X happens to hold.
      displayName: user.displayName ?? profile.name,
    })
    .where(eq(schema.users.id, user.id))

  return back('connected')
}
