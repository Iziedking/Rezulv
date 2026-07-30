import { z } from 'zod'
import { errors, handler, ok, readBody } from '@/lib/api'
import { db, schema } from '@/lib/db'
import { CATEGORIES, PAYOUT_RULES, listChallenges, slugify } from '@/lib/domain/challenges'
import { isValidAddress, normalizeAddress } from '@/lib/nimiq/address'
import { nimToLuna } from '@/lib/scoring'
import { viewerNetwork } from '@/lib/nimiq/network'
import { currentUser, currentWallet } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const GET = handler(async (request: Request) => {
  const url = new URL(request.url)
  const category = url.searchParams.get('category') ?? undefined
  const status = url.searchParams.get('status') ?? undefined

  if (category && !CATEGORIES.includes(category as never)) {
    return errors.conflict(`Unknown category: ${category}`)
  }

  const network = await viewerNetwork()
  return ok({ challenges: await listChallenges({ category, status, network }), network })
})

const createSchema = z
  .object({
    title: z.string().trim().min(4).max(80),
    description: z.string().trim().min(10).max(600),
    category: z.enum(CATEGORIES),
    durationDays: z.number().int().min(1).max(90),
    targetCheckins: z.number().int().min(1).max(90),
    payoutRule: z.enum(PAYOUT_RULES).default('equal_split'),
    /** NIM as a decimal string. "0" makes it a free challenge. */
    stakeNim: z.string().default('0'),
    startsInDays: z.number().int().min(0).max(30).default(0),
  })
  .refine((v) => v.targetCheckins <= v.durationDays, {
    message: 'You cannot require more check-ins than the challenge has days.',
    path: ['targetCheckins'],
  })

export const POST = handler(async (request: Request) => {
  const user = await currentUser()
  if (!user) return errors.unauthorized()

  const { data, error } = await readBody(request, createSchema)
  if (error) return error

  let stakeLuna: bigint
  try {
    stakeLuna = nimToLuna(data.stakeNim)
  } catch {
    return errors.conflict('That entry fee is not a valid NIM amount.')
  }

  // A staked challenge needs somewhere for the money to go, and since Rezulv
  // holds nothing, that has to be the host's own address. Refusing to create
  // the challenge is better than creating one whose pot has no destination.
  const wallet = await currentWallet(user.id)
  if (stakeLuna > 0n) {
    if (!wallet) {
      return errors.conflict(
        'Connect a Nimiq wallet first. Entry fees go straight to your address, so a staked challenge needs one.',
      )
    }
    if (!isValidAddress(wallet.address)) {
      return errors.conflict('The address on your account does not pass its checksum.')
    }
  }

  const now = new Date()
  const startsAt = new Date(now.getTime() + data.startsInDays * 86_400_000)
  const endsAt = new Date(startsAt.getTime() + data.durationDays * 86_400_000)

  const [row] = await db
    .insert(schema.challenges)
    .values({
      slug: slugify(data.title),
      title: data.title,
      description: data.description,
      category: data.category,
      // Stamped from the host's current view, once, and never changed after.
      network: await viewerNetwork(),
      hostUserId: user.id,
      hostAddress: stakeLuna > 0n && wallet ? normalizeAddress(wallet.address) : null,
      stakeLuna: stakeLuna.toString(),
      currency: 'NIM',
      durationDays: data.durationDays,
      targetCheckins: data.targetCheckins,
      payoutRule: data.payoutRule,
      startsAt,
      endsAt,
      status: 'open',
    })
    .returning()

  return ok({ slug: row.slug }, { status: 201 })
})
