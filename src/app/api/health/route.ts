import { sql } from 'drizzle-orm'
import { handler, ok } from '@/lib/api'
import { config } from '@/lib/config'
import { db } from '@/lib/db'
import { nimiqRpc } from '@/lib/nimiq/rpc'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Both dependencies, checked for real, in one call.
 *
 * Exists so a broken deploy is visible in two seconds instead of being
 * discovered by a judge tapping a button. Reports degraded rather than down
 * when the chain link is out, because browsing and check-ins keep working
 * without it and saying otherwise would be dishonest.
 */
/**
 * Wipe rows the smoke test created. Only ever reachable outside production,
 * and only ever touches titles the smoke test owns, so it cannot be turned
 * into a way to delete real challenges.
 */
export const DELETE = handler(async () => {
  if (process.env.NODE_ENV === 'production') {
    return ok({ cleaned: 0, note: 'disabled in production' }, { status: 403 })
  }
  const result = await db.execute(
    sql`delete from challenges where title in ('Smoke test challenge', 'Impossible target', 'Staked with no wallet', 'Nonsense entry fee')`,
  )
  await db.execute(sql`delete from users where device_hash like 'smoke-%'`)
  return ok({ cleaned: result.rowCount ?? 0 })
})

export const GET = handler(async () => {
  const [database, chain] = await Promise.all([
    db
      .execute(sql`select 1 as ok`)
      .then(() => ({ ok: true }))
      .catch((err: unknown) => ({
        ok: false,
        error: err instanceof Error ? err.message : 'database unreachable',
      })),
    nimiqRpc.health(),
  ])

  const status = database.ok && chain.ok ? 'ok' : database.ok ? 'degraded' : 'down'

  return ok(
    {
      status,
      network: config.nimiq.network,
      networkId: config.nimiq.networkId,
      minConfirmations: config.nimiq.minConfirmations,
      database,
      chain,
    },
    { status: status === 'down' ? 503 : 200 },
  )
})
