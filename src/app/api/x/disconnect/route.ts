import { eq } from 'drizzle-orm'
import { errors, handler, ok } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { currentUser } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Drop the X identity.
 *
 * The display name is deliberately left alone. By the time someone disconnects
 * it is simply their name on leaderboards, and silently blanking it would
 * change how they appear in every challenge they are running.
 */
export const POST = handler(async () => {
  const user = await currentUser()
  if (!user) return errors.unauthorized()

  await db
    .update(schema.users)
    .set({ xUserId: null, xHandle: null, xName: null, xAvatarUrl: null })
    .where(eq(schema.users.id, user.id))

  return ok({ disconnected: true })
})
