/**
 * Remove rows the smoke test leaves behind.
 *
 * `DELETE /api/health` does this automatically, but it is deliberately disabled
 * in production so the route can never be used to wipe real challenges. After a
 * smoke run against a deployed environment, this script is the way to tidy up:
 *
 *   npm run cleanup:smoke
 *
 * It only ever matches the exact titles the smoke test creates and device
 * hashes it owns, so it cannot take a real challenge with it.
 */
import 'dotenv/config'
import { neon } from '@neondatabase/serverless'

const SMOKE_TITLES = [
  'Smoke test challenge',
  'Impossible target',
  'Staked with no wallet',
  'Nonsense entry fee',
]

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')
const sql = neon(process.env.DATABASE_URL)

async function main() {
  const target = new URL(process.env.DATABASE_URL!).host
  console.log(`\n[cleanup] ${target}`)

  const challenges = await sql`
    delete from challenges where title = any(${SMOKE_TITLES}) returning id, title
  `
  const users = await sql`
    delete from users where device_hash like 'smoke-%' returning id
  `

  for (const c of challenges) console.log(`  removed challenge  ${c.title}`)
  console.log(`  removed users      ${users.length}`)

  const left = await sql`
    select count(*)::int as n from challenges where title = any(${SMOKE_TITLES})
  `
  if (left[0].n !== 0) throw new Error(`${left[0].n} smoke challenges still present`)
  console.log('\n[cleanup] feed is clean\n')
}

main().catch((err) => {
  console.error('\n[cleanup] failed:', err)
  process.exit(1)
})
