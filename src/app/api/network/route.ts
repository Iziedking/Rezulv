import 'server-only'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { fail, handler, ok, readBody } from '@/lib/api'
import { NETWORK_COOKIE, NETWORK_COOKIE_MAX_AGE, viewerNetwork } from '@/lib/nimiq/network'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.object({ network: z.enum(['test', 'main']) })

/**
 * Choose a chain to browse.
 *
 * A cookie rather than a column on the user, because it is a property of the
 * device you are sitting at rather than of who you are, and because it has to
 * be readable during a server render of the feed without a database round trip.
 *
 * Not HttpOnly on purpose: nothing is protected by it. It selects which
 * challenges you see, and every decision that touches money is taken from the
 * challenge's own stored network instead, so forging this cookie changes the
 * view and nothing else.
 */
export const GET = handler(async () => ok({ network: await viewerNetwork() }))

export const POST = handler(async (request: Request) => {
  const { data, error } = await readBody(request, bodySchema)
  if (error) return error

  const jar = await cookies()
  jar.set(NETWORK_COOKIE, data.network, {
    path: '/',
    maxAge: NETWORK_COOKIE_MAX_AGE,
    sameSite: 'lax',
  })

  return ok({ network: data.network })
})

/** Kept so a bad value cannot wedge someone: clearing falls back to the default. */
export const DELETE = handler(async () => {
  const jar = await cookies()
  jar.delete(NETWORK_COOKIE)
  return ok({ cleared: true })
})

export const PUT = handler(async () => fail('method_not_allowed', 'Use POST.', 405))
