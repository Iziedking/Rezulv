import 'server-only'
import { cookies } from 'next/headers'
import { SignJWT, jwtVerify } from 'jose'
import { eq } from 'drizzle-orm'
import { config } from '@/lib/config'
import { db, schema } from '@/lib/db'

/**
 * Sessions are a signed cookie, not a database row.
 *
 * The subject is a Rezulv user id, which is created from a DEVICE identifier.
 * That distinction matters and the code keeps it: a device is not a person,
 * so a session is enough to hold streaks and join challenges, and is never
 * enough on its own to claim an address owns money. Address ownership is
 * proved separately, by signature or by an on-chain payment.
 */

const COOKIE = 'rezulv_session'
const MAX_AGE_SECONDS = 60 * 60 * 24 * 180
const secret = new TextEncoder().encode(config.sessionSecret)

export interface Session {
  userId: string
}

export async function issueSession(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret)
}

export function sessionCookieOptions() {
  return {
    name: COOKIE,
    httpOnly: true,
    sameSite: 'lax' as const,
    // Nimiq Pay serves local dev over plain http, so a hard secure:true would
    // silently drop the cookie on the exact device we need to test on.
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  }
}

export async function readSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, secret)
    return payload.sub ? { userId: payload.sub } : null
  } catch {
    // Expired or tampered. Treated as signed out rather than as an error,
    // because there is nothing the user can do about it but continue.
    return null
  }
}

/** The session's user row, or null. Never creates one as a side effect. */
export async function currentUser() {
  const session = await readSession()
  if (!session) return null
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, session.userId))
  return user ?? null
}

/**
 * Wallet for the current user, if one has been bound. Returns the verified
 * wallet in preference to a merely claimed one, since money should follow
 * proof rather than assertion.
 */
export async function currentWallet(userId: string) {
  const rows = await db.select().from(schema.wallets).where(eq(schema.wallets.userId, userId))
  return rows.find((w) => w.verified) ?? rows[0] ?? null
}
