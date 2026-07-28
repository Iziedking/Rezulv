import 'server-only'
import { z } from 'zod'

/**
 * Every knob Rezulv has, validated once, read from here everywhere else.
 *
 * Rules this module follows:
 *  - a missing rail-critical key throws at boot, loudly, rather than failing
 *    on the first request in front of a judge
 *  - a missing optional key degrades its feature and logs an ERROR, it never
 *    crashes the process
 *  - nothing outside this file reads process.env
 */

const csv = (fallback: string) =>
  z
    .string()
    .default(fallback)
    .transform((raw) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().url()).min(1))

const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  SESSION_SECRET: z
    .string()
    .min(32, 'SESSION_SECRET must be at least 32 chars; generate one with crypto.randomBytes(32)'),
  NEXT_PUBLIC_NIMIQ_NETWORK: z.enum(['test', 'main']).default('test'),
  NIMIQ_RPC_URLS_TEST: csv('https://rpc.testnet.nimiqwatch.com'),
  NIMIQ_RPC_URLS_MAIN: csv('https://rpc.nimiqwatch.com'),
  NIMIQ_MIN_CONFIRMATIONS: z.coerce.number().int().min(0).max(100).default(2),
})

const parsed = schema.safeParse({
  DATABASE_URL: process.env.DATABASE_URL,
  SESSION_SECRET: process.env.SESSION_SECRET,
  NEXT_PUBLIC_NIMIQ_NETWORK: process.env.NEXT_PUBLIC_NIMIQ_NETWORK,
  NIMIQ_RPC_URLS_TEST: process.env.NIMIQ_RPC_URLS_TEST,
  NIMIQ_RPC_URLS_MAIN: process.env.NIMIQ_RPC_URLS_MAIN,
  NIMIQ_MIN_CONFIRMATIONS: process.env.NIMIQ_MIN_CONFIRMATIONS,
})

if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  ${i.path.join('.') || '(root)'}: ${i.message}`)
  throw new Error(`[rezulv] invalid environment:\n${lines.join('\n')}`)
}

const env = parsed.data

/** networkId returned by the Nimiq RPC, checked on every transaction we trust. */
const NETWORK_ID = { test: 5, main: 24 } as const

export const config = {
  databaseUrl: env.DATABASE_URL,
  sessionSecret: env.SESSION_SECRET,
  nimiq: {
    network: env.NEXT_PUBLIC_NIMIQ_NETWORK,
    networkId: NETWORK_ID[env.NEXT_PUBLIC_NIMIQ_NETWORK],
    rpcUrls:
      env.NEXT_PUBLIC_NIMIQ_NETWORK === 'main' ? env.NIMIQ_RPC_URLS_MAIN : env.NIMIQ_RPC_URLS_TEST,
    minConfirmations: env.NIMIQ_MIN_CONFIRMATIONS,
  },
} as const

export type Config = typeof config
