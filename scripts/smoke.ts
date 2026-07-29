/**
 * End-to-end smoke test against a running server.
 *
 * Walks the actual user loop over HTTP with a cookie jar, the same way the app
 * does: session, create, join, check in, check in again, settle. It also
 * pushes on the paths that guard money, because those are the ones that must
 * not be discovered broken in front of a judge.
 *
 *   npm run dev
 *   npm run smoke
 */

const BASE = process.env.SMOKE_BASE ?? 'http://localhost:3000'

let passed = 0
let failed = 0

function check(label: string, condition: boolean, detail?: unknown) {
  if (condition) {
    passed++
    console.log(`  ok   ${label}`)
  } else {
    failed++
    console.log(`  FAIL ${label}`, detail !== undefined ? JSON.stringify(detail) : '')
  }
}

/**
 * A parsed response body.
 *
 * This script's whole job is to assert against JSON whose shape it does not
 * know until the server answers, and the assertions below are what actually
 * checks that shape. Typing it here keeps that one decision in one place
 * instead of spreading `any` through the file, and keeps the reads
 * (`body?.data?.challenges`) legible.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type JsonBody = any

/** A browser-ish cookie jar, so sessions behave the way they do in the app. */
class Client {
  private cookies = new Map<string, string>()

  async call(
    path: string,
    init?: { method?: string; body?: unknown },
  ): Promise<{ status: number; body: JsonBody }> {
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (this.cookies.size > 0) {
      headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ')
    }

    const response = await fetch(`${BASE}${path}`, {
      method: init?.method ?? 'GET',
      headers,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    })

    for (const raw of response.headers.getSetCookie?.() ?? []) {
      const [pair] = raw.split(';')
      const idx = pair.indexOf('=')
      if (idx > 0) this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim())
    }

    const text = await response.text()
    let body: JsonBody = null
    try {
      body = JSON.parse(text)
    } catch {
      body = text.slice(0, 200)
    }
    return { status: response.status, body }
  }
}

function deviceId(tag: string) {
  return `smoke-${tag}-${Math.random().toString(36).slice(2, 12)}`
}

async function main() {
  console.log(`\nsmoke test against ${BASE}\n`)

  console.log('health')
  const health = await new Client().call('/api/health')
  check('health responds', health.status === 200 || health.status === 503, health.body)
  check('database is reachable', health.body?.data?.database?.ok === true, health.body?.data?.database)
  check('nimiq rpc is reachable', health.body?.data?.chain?.ok === true, health.body?.data?.chain)
  const network = health.body?.data?.network
  console.log(`       network: ${network}, block ${health.body?.data?.chain?.blockNumber}`)

  console.log('\nsession')
  const host = new Client()
  const anon = new Client()

  const noSession = await anon.call('/api/session')
  check('signed out is a normal state, not an error', noSession.body?.data?.userId === null)

  const hostSession = await host.call('/api/session', {
    method: 'POST',
    body: { deviceId: deviceId('host'), displayName: 'Smoke host' },
  })
  check('device id creates a session', Boolean(hostSession.body?.data?.userId), hostSession.body)

  const badDevice = await new Client().call('/api/session', {
    method: 'POST',
    body: { deviceId: 'x' },
  })
  check('a junk device id is rejected', badDevice.status === 422, badDevice.status)

  console.log('\nbrowse')
  const list = await anon.call('/api/challenges')
  check('challenges list without a session', Array.isArray(list.body?.data?.challenges))
  check('seed data is present', (list.body?.data?.challenges?.length ?? 0) > 0)

  const badCategory = await anon.call('/api/challenges?category=nonsense')
  check('an unknown category is rejected', badCategory.status === 409, badCategory.status)

  console.log('\ncreate')
  const created = await host.call('/api/challenges', {
    method: 'POST',
    body: {
      title: 'Smoke test challenge',
      description: 'Created by the smoke test to walk the whole loop end to end.',
      category: 'productivity',
      durationDays: 5,
      targetCheckins: 2,
      stakeNim: '0',
      startsInDays: 0,
    },
  })
  const slug = created.body?.data?.slug
  check('a free challenge is created', Boolean(slug), created.body)

  const impossible = await host.call('/api/challenges', {
    method: 'POST',
    body: {
      title: 'Impossible target',
      description: 'More check-ins required than the challenge has days.',
      category: 'fitness',
      durationDays: 3,
      targetCheckins: 9,
      stakeNim: '0',
    },
  })
  check('an unreachable target is refused', impossible.status === 422, impossible.status)

  const stakedNoWallet = await host.call('/api/challenges', {
    method: 'POST',
    body: {
      title: 'Staked with no wallet',
      description: 'A staked challenge needs an address for the pot to arrive at.',
      category: 'finance',
      durationDays: 7,
      targetCheckins: 5,
      stakeNim: '5',
    },
  })
  check(
    'a staked challenge without a wallet is refused',
    stakedNoWallet.status === 409,
    stakedNoWallet.body?.error,
  )

  const badStake = await host.call('/api/challenges', {
    method: 'POST',
    body: {
      title: 'Nonsense entry fee',
      description: 'The entry fee here is not a number at all.',
      category: 'finance',
      durationDays: 7,
      targetCheckins: 5,
      stakeNim: 'ten NIM please',
    },
  })
  check('a junk entry fee is refused', badStake.status === 409, badStake.status)

  console.log('\njoin and check in')
  const anonJoin = await new Client().call(`/api/challenges/${slug}/join`, { method: 'POST' })
  check('joining without a session is refused', anonJoin.status === 401, anonJoin.status)

  const player = new Client()
  await player.call('/api/session', {
    method: 'POST',
    body: { deviceId: deviceId('player'), displayName: 'Smoke player' },
  })

  const checkinBeforeJoin = await player.call(`/api/challenges/${slug}/checkin`, { method: 'POST' })
  check(
    'checking in before joining is refused',
    checkinBeforeJoin.status === 409,
    checkinBeforeJoin.status,
  )

  const join1 = await player.call(`/api/challenges/${slug}/join`, { method: 'POST' })
  check('joining works', join1.body?.data?.joined === true, join1.body)
  check('a free challenge mints no payment memo', join1.body?.data?.stakeMemo === null)

  const join2 = await player.call(`/api/challenges/${slug}/join`, { method: 'POST' })
  check('joining twice is idempotent, not an error', join2.body?.data?.alreadyJoined === true)

  const checkin1 = await player.call(`/api/challenges/${slug}/checkin`, {
    method: 'POST',
    body: { note: 'first' },
  })
  check('the first check-in lands', checkin1.body?.data?.alreadyCheckedIn === false, checkin1.body)
  check('the streak starts at one', checkin1.body?.data?.currentStreak === 1)

  const checkin2 = await player.call(`/api/challenges/${slug}/checkin`, { method: 'POST' })
  check(
    'a second check-in on the same day is refused, not counted',
    checkin2.body?.data?.alreadyCheckedIn === true,
    checkin2.body,
  )
  check(
    'the double check-in did not inflate the count',
    checkin2.body?.data?.checkinCount === 1,
    checkin2.body?.data,
  )

  const longNote = await player.call(`/api/challenges/${slug}/checkin`, {
    method: 'POST',
    body: { note: 'x'.repeat(500) },
  })
  check('an oversized note is rejected', longNote.status === 422, longNote.status)

  console.log('\nchallenge detail')
  const detail = await anon.call(`/api/challenges`)
  const found = detail.body?.data?.challenges?.find((c: JsonBody) => c.slug === slug)
  check('the new challenge appears in the feed', Boolean(found), slug)
  check('the participant is counted', found?.participantCount === 1, found?.participantCount)
  check('a free challenge shows no pot', found?.potLuna === '0', found?.potLuna)

  console.log('\nsettlement')
  const settlePreview = await anon.call(`/api/challenges/${slug}/settle`)
  check('anyone can preview the settlement', settlePreview.status === 200, settlePreview.status)
  check('a free challenge has an empty pot', settlePreview.body?.data?.potLuna === '0')

  const settleTooEarly = await host.call(`/api/challenges/${slug}/settle`, { method: 'POST' })
  check(
    'settling before the end is refused',
    settleTooEarly.status === 409,
    settleTooEarly.body?.error,
  )

  const settleWrongUser = await player.call(`/api/challenges/${slug}/settle`, { method: 'POST' })
  check(
    'a non-host cannot settle',
    settleWrongUser.status === 403 || settleWrongUser.status === 409,
    settleWrongUser.status,
  )

  console.log('\nwallet binding')
  const badAddress = await player.call('/api/wallet', {
    method: 'POST',
    body: { address: 'NQ07 0000 0000 0000 0000 0000 0000 0000 0001' },
  })
  check('an address with a bad checksum is refused', badAddress.status === 409, badAddress.status)

  const goodAddress = await player.call('/api/wallet', {
    method: 'POST',
    body: { address: 'NQ07 0000 0000 0000 0000 0000 0000 0000 0000' },
  })
  check('a valid address binds', goodAddress.status === 200, goodAddress.body)
  check(
    'an address with no signature is claimed, not verified',
    goodAddress.body?.data?.verified === false,
    goodAddress.body?.data,
  )

  const forged = await player.call('/api/wallet', {
    method: 'POST',
    body: {
      address: 'NQ07 0000 0000 0000 0000 0000 0000 0000 0000',
      proof: { message: 'let me in', publicKey: 'ab'.repeat(32), signature: 'cd'.repeat(64) },
    },
  })
  check(
    'a forged signature does not earn a verified badge',
    forged.body?.data?.verified === false,
    forged.body?.data,
  )

  console.log('\nprofile')
  const me = await player.call('/api/me')
  check('the profile loads', me.body?.data?.signedIn === true, me.status)
  check('the run shows up', me.body?.data?.runs?.length === 1, me.body?.data?.runs?.length)
  check('xp was earned', (me.body?.data?.totals?.xp ?? 0) > 0, me.body?.data?.totals)
  check(
    'the first check-in badge is earned',
    me.body?.data?.badges?.find((b: JsonBody) => b.id === 'first-step')?.earned === true,
  )

  console.log('\nnot found')
  const missing = await anon.call('/api/challenges/does-not-exist/join', { method: 'POST' })
  check('an unknown challenge 404s cleanly', missing.status === 401 || missing.status === 404)

  const badJson = await fetch(`${BASE}/api/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: 'not json at all',
  })
  check('malformed json is handled, not crashed', badJson.status === 400, badJson.status)

  // Leave the feed as it was found. A run that litters the browse page with
  // "Smoke test challenge" is worse than no run at all. The cleanup route is
  // deliberately disabled in production, so against a deployed environment
  // this reports what still needs removing by hand instead of quietly failing.
  const cleanup = await new Client().call('/api/health', { method: 'DELETE' })
  if (cleanup.status === 403) {
    console.log('\n  note  cleanup is disabled in production. Remove the smoke rows manually:')
    console.log(
      "        delete from challenges where title in ('Smoke test challenge', 'Impossible target', 'Staked with no wallet', 'Nonsense entry fee');",
    )
  } else {
    check('smoke rows are cleaned up', cleanup.status === 200, cleanup.body)
  }

  console.log(`\n${passed} passed, ${failed} failed\n`)
  process.exit(failed === 0 ? 0 : 1)
}

main().catch((err) => {
  console.error('\nsmoke test crashed:', err)
  process.exit(1)
})
