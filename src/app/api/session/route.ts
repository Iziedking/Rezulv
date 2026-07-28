import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { handler, ok, readBody } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { issueSession, sessionCookieOptions, currentUser } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  /**
   * Nimiq Pay's requestDeviceIdentifier returns a 64-char hex SHA-256. Outside
   * Nimiq Pay the client generates its own and keeps it in localStorage, so
   * browser testing works without pretending to be a device we cannot see.
   */
  deviceId: z.string().min(16).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  displayName: z.string().trim().min(1).max(32).optional(),
})

/**
 * Exchange a device identifier for a session cookie.
 *
 * Deliberately does not authenticate anything. A device identifier is a handle
 * for device-scoped state, not a credential, and Nimiq's own docs say so. It
 * is enough to carry streaks and challenge membership. It is never enough to
 * claim an address, which is proved separately.
 */
export const POST = handler(async (request: Request) => {
  const { data, error } = await readBody(request, bodySchema)
  if (error) return error

  const [user] = await db
    .insert(schema.users)
    .values({ deviceHash: data.deviceId, displayName: data.displayName ?? null })
    .onConflictDoUpdate({
      target: schema.users.deviceHash,
      // Only overwrite the name when a new one was actually supplied, so a
      // plain session refresh cannot wipe a name the user already set.
      set: data.displayName ? { displayName: data.displayName } : { deviceHash: data.deviceId },
    })
    .returning()

  const token = await issueSession(user.id)
  const response = ok({
    userId: user.id,
    displayName: user.displayName,
  }) as NextResponse
  response.cookies.set({ ...sessionCookieOptions(), value: token })
  return response
})

/** Who am I, according to the cookie. */
export const GET = handler(async () => {
  const user = await currentUser()
  if (!user) return ok({ userId: null, displayName: null, wallet: null })

  const wallets = await db.select().from(schema.wallets).where(eq(schema.wallets.userId, user.id))
  const wallet = wallets.find((w) => w.verified) ?? wallets[0] ?? null

  return ok({
    userId: user.id,
    displayName: user.displayName,
    wallet: wallet
      ? { address: wallet.address, verified: wallet.verified, verifiedVia: wallet.verifiedVia }
      : null,
  })
})
