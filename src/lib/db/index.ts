import 'server-only'
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { config } from '@/lib/config'
import * as schema from './schema'

/**
 * Neon's HTTP driver, not a TCP pool. Vercel functions are short-lived and a
 * pool would either leak sockets or spend its life reconnecting.
 *
 * Caveat that shapes the code elsewhere: neon-http does not support
 * interactive transactions. Where atomicity matters we lean on unique
 * constraints and single-statement writes with WHERE guards rather than
 * pretending we have BEGIN/COMMIT.
 */
const sql = neon(config.databaseUrl)

export const db = drizzle(sql, { schema })
export { schema }
