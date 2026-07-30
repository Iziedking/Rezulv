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

/**
 * Treat a blank value as absent.
 *
 * A `.env` file has no way to say "unset". Commenting a line out works, but the
 * natural thing to do with a placeholder is leave it as `KEY=""`, and an empty
 * string is still a string, so a plain `.optional()` would reject it as too
 * short rather than reading it as unconfigured. Anything optional goes through
 * here so that setting it blank and not setting it at all mean the same thing.
 */
const blankIsUnset = <T extends z.ZodTypeAny>(inner: T) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), inner.optional())

const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  SESSION_SECRET: z
    .string()
    .min(32, 'SESSION_SECRET must be at least 32 chars; generate one with crypto.randomBytes(32)'),
  NEXT_PUBLIC_NIMIQ_NETWORK: z.enum(['test', 'main']).default('test'),
  NIMIQ_RPC_URLS_TEST: csv('https://rpc.testnet.nimiqwatch.com'),
  NIMIQ_RPC_URLS_MAIN: csv('https://rpc.nimiqwatch.com'),
  NIMIQ_MIN_CONFIRMATIONS: z.coerce.number().int().min(0).max(100).default(2),

  /*
    X sign-in. All three are optional together: with any of them missing the
    feature turns itself off and the rest of the app is unaffected, which is the
    rule this file follows for anything that is not rail-critical. Nothing about
    challenges, check-ins or money depends on X being configured.
  */
  X_CLIENT_ID: blankIsUnset(z.string().min(1)),
  X_CLIENT_SECRET: blankIsUnset(z.string().min(1)),
  /** Must match a callback URL registered on the X app, exactly. */
  X_REDIRECT_URI: blankIsUnset(z.string().url()),
})

const parsed = schema.safeParse({
  DATABASE_URL: process.env.DATABASE_URL,
  SESSION_SECRET: process.env.SESSION_SECRET,
  NEXT_PUBLIC_NIMIQ_NETWORK: process.env.NEXT_PUBLIC_NIMIQ_NETWORK,
  NIMIQ_RPC_URLS_TEST: process.env.NIMIQ_RPC_URLS_TEST,
  NIMIQ_RPC_URLS_MAIN: process.env.NIMIQ_RPC_URLS_MAIN,
  NIMIQ_MIN_CONFIRMATIONS: process.env.NIMIQ_MIN_CONFIRMATIONS,
  X_CLIENT_ID: process.env.X_CLIENT_ID,
  X_CLIENT_SECRET: process.env.X_CLIENT_SECRET,
  X_REDIRECT_URI: process.env.X_REDIRECT_URI,
})

if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  ${i.path.join('.') || '(root)'}: ${i.message}`)
  throw new Error(`[rezulv] invalid environment:\n${lines.join('\n')}`)
}

const env = parsed.data

/**
 * X is on only when all three pieces are present. Half a configuration is worse
 * than none: a client id with no redirect gets the user to X and then strands
 * them on a callback that cannot complete.
 */
const x =
  env.X_CLIENT_ID && env.X_CLIENT_SECRET && env.X_REDIRECT_URI
    ? {
        enabled: true as const,
        clientId: env.X_CLIENT_ID,
        clientSecret: env.X_CLIENT_SECRET,
        redirectUri: env.X_REDIRECT_URI,
      }
    : { enabled: false as const }

if (!x.enabled && process.env.NODE_ENV === 'production') {
  console.error(
    '[rezulv] X sign-in is off: set X_CLIENT_ID, X_CLIENT_SECRET and X_REDIRECT_URI to enable it',
  )
}

/** networkId returned by the Nimiq RPC, checked on every transaction we trust. */
const NETWORK_ID = { test: 5, main: 24 } as const

/** Both chains, always available, so a request can pick one at run time. */
const NETWORKS = {
  test: { networkId: NETWORK_ID.test, rpcUrls: env.NIMIQ_RPC_URLS_TEST },
  main: { networkId: NETWORK_ID.main, rpcUrls: env.NIMIQ_RPC_URLS_MAIN },
} as const

export const config = {
  databaseUrl: env.DATABASE_URL,
  sessionSecret: env.SESSION_SECRET,
  nimiq: {
    /**
     * The network a visitor gets when they have not chosen one.
     *
     * Both chains are wired now, so this is only a starting point rather than
     * the single network the whole deployment runs on.
     */
    network: env.NEXT_PUBLIC_NIMIQ_NETWORK,
    networkId: NETWORK_ID[env.NEXT_PUBLIC_NIMIQ_NETWORK],
    rpcUrls:
      env.NEXT_PUBLIC_NIMIQ_NETWORK === 'main' ? env.NIMIQ_RPC_URLS_MAIN : env.NIMIQ_RPC_URLS_TEST,
    minConfirmations: env.NIMIQ_MIN_CONFIRMATIONS,
    networks: NETWORKS,
  },
  x,
} as const

export type NimiqNetwork = keyof typeof NETWORKS

export function isNimiqNetwork(value: unknown): value is NimiqNetwork {
  return value === 'test' || value === 'main'
}

export type Config = typeof config
