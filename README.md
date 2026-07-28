# Rezulv

Results, not intentions.

A Nimiq Pay Mini App for challenge communities. Put money behind a goal, check in
daily, get paid when you finish. Every stake and every payout is read back off
the Nimiq chain, so the numbers on screen are things you can go and verify.

Built for the Nimiq Mini Apps Competition, Cycle I.

## The idea

Habit apps are full of intentions and short on consequences. Rezulv adds the
consequence: a challenge can carry an entry fee, and everyone who hits the target
splits the pot. Outcomes come from check-ins and streak length only. There is no
element of chance anywhere in the payout logic.

You can browse the whole app, join free challenges and keep a streak without ever
connecting a wallet. The wallet shows up at exactly one moment: when there is
money on the line.

### Zero to using it

The competition scores "can someone go from zero to using the Mini App in under
60 seconds". The path is four taps and no typing:

1. **Open**: the app lands on the feed. There is no landing page and no sign-up.
   A session bootstraps from a device identifier on mount, so you are a user the
   moment the page paints.
2. **Tap a challenge**: full detail, leaderboard and rules, readable signed out.
3. **Join**: one tap. Free challenges mint no payment memo and need no wallet.
4. **Check in**: one tap. The streak grid fills.

Nothing is deferred behind an account, an email or a wallet.

Onboarding is a **welcome shown once**, on the first open, as an overlay rather
than a route. Three steps, readable in one breath, then it never appears again.
Sending a first-time visitor to a separate page and back would cost two page
loads and a redirect, and every one of those seconds comes out of the sixty.

The same content lives permanently at **`/welcome`**, which is what marketing
links and the submission point at. Written once and rendered in both places,
because two versions of the pitch drift apart within a week.

The launch screen shows **once per device** and runs 1.5 seconds. Brand on a
first run is a moment; the same thing on every open is a toll charged against
the same budget.

## How the money works, honestly

Nimiq has no general smart contracts, so there is no escrow contract to hide
behind. Rather than build a custodial treasury and hold everyone's funds behind
one hot key, Rezulv holds nothing at all:

- entry fees go **straight to the host's own Nimiq address**
- the host pays the winners from that address when the challenge ends
- Rezulv never touches a private key and never holds a balance

That means a host could in principle take the money and run. So the app says so,
in plain words, on every staked challenge page, and it does the one thing it
genuinely can do about it: check the chain. Every stake is confirmed against a
Nimiq node before it counts toward a pot, every payout is confirmed the same way,
and anything a host has not paid stays visible as outstanding.

An honest trust model with public receipts beats a fake guarantee.

### What stops a payment being counted twice

Before a user is asked to send anything, the server mints a unique reference and
writes it down. That reference rides inside the transaction's data field.

- `participants.stake_memo` has a unique index, so one payment can credit exactly
  one entry no matter how many times a flaky phone retries
- the confirmation update is status-guarded (`pending` to `confirmed` only), so
  two concurrent requests cannot inflate a pot
- a `txHash` from the wallet is treated as a **hint about where to look**, never
  as evidence. The server re-reads the transaction from a node and independently
  checks network, recipient, amount, memo and execution result
- every transaction relied on is stored in `onchain_events`, so any figure in the
  UI traces back to a block

## Wallet integrations used

| Feature | Nimiq API |
|---|---|
| Connect | `listAccounts()` |
| Prove address ownership | `sign()`, verified server-side against a public key that hashes to the claimed address |
| Pay an entry fee | `sendBasicTransactionWithData()` with the entry's memo |
| Pay a winner | `sendBasicTransactionWithData()` with the payout's memo |
| Identity for streaks | `requestDeviceIdentifier()` |
| Match the user's language | `getHostLanguage()` |
| Chain state | `isConsensusEstablished()`, `getBlockNumber()` |

Address ownership can be proved two ways, and the UI distinguishes them: a
signature, or a stake payment. The chain names the sender, so the payment is the
stronger proof of the two.

## Stack

- **Next.js 16 App Router**, TypeScript strict. One deployable for UI and API, and
  route handlers keep database and RPC access off the client.
- **Neon Postgres + Drizzle**. The serverless HTTP driver survives a function
  lifecycle without a pooler; Drizzle gives checked-in migration SQL rather than
  push-and-pray.
- **zod** at every boundary where input enters.
- **jose** for a signed HttpOnly session cookie.
- **@noble/curves + blakejs** to derive a Nimiq address from a public key and
  verify Ed25519, in pure JS. Pulling the Albatross WASM client into a serverless
  function for two hash calls was not worth the megabytes.
- **Tailwind v4** with design tokens as CSS variables.

## Running it

```bash
npm install
cp .env.example .env.local     # then fill in DATABASE_URL and SESSION_SECRET
npm run db:migrate
npm run seed                   # optional, fills the browse feed
npm run dev
```

`SESSION_SECRET` needs at least 32 characters:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

### Testing inside Nimiq Pay

1. `npm run dev` and note the network URL, for example `http://192.168.1.42:3000`
2. Phone on the same wifi, open Nimiq Pay, go to Mini Apps, paste that URL into
   the Custom URL field
3. For the money loop, switch Nimiq Pay to testnet: long-press the settings
   button for ten seconds to reach the hidden dev menu, then use the
   "Get free NIM" faucet

The dev URL is plain HTTP and therefore not a secure context, so
`crypto.randomUUID` is missing there. The device id helper feature-detects and
falls back rather than throwing.

### Checks

```bash
npm run typecheck    # tsc --noEmit
npm test             # 52 unit tests, pure logic
npm run smoke        # 41 end-to-end checks against a running server
```

`SMOKE_BASE` points the smoke run at a deployed URL instead of localhost:

```bash
SMOKE_BASE=https://rezulv.vercel.app npm run smoke
npm run cleanup:smoke   # afterwards, because the app refuses to self-clean in production
```

`npm test` covers the parts where a bug costs money: streak arithmetic, pot
conservation across awkward participant counts, Nimiq address encoding against
the published `NQ07 0000 ...` vector, real Ed25519 sign-and-verify round trips,
forged signature rejection, and memo parsing.

`npm run smoke` walks the real loop over HTTP with a cookie jar and pushes on the
guards: joining twice, checking in twice in a day, settling early, settling as the
wrong user, a staked challenge with no wallet, a bad address checksum, a forged
signature. It cleans up after itself, except against production where the
cleanup route is disabled on purpose and `npm run cleanup:smoke` does it instead.

## Environment

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Neon Postgres connection string |
| `SESSION_SECRET` | yes | 32+ chars, signs the session cookie |
| `NEXT_PUBLIC_NIMIQ_NETWORK` | no | `test` (default) or `main` |
| `NIMIQ_RPC_URLS_TEST` | no | Comma-separated, tried in order with failover |
| `NIMIQ_RPC_URLS_MAIN` | no | Same, for mainnet |
| `NIMIQ_MIN_CONFIRMATIONS` | no | Defaults to 2 |

Config is validated once, at boot, in `src/lib/config.ts`. Nothing else in the
codebase reads `process.env`. A missing required key fails loudly at startup
rather than on the first request.

`GET /api/health` reports the database and the chain link separately, and returns
`degraded` rather than `down` when only the chain is unreachable, because
browsing and check-ins keep working without it.

### A note on speed

Every page reads from Postgres, so **the Neon region and the Vercel function
region need to match**. Vercel defaults to `iad1`. Mismatched, each query pays a
cross-region round trip and each page makes several.

Neon's free tier also autosuspends after a few minutes idle, and the next query
wakes it at a cost of seconds. The tell for both is a page that takes 300ms one
minute and five seconds the next with nothing having changed.

The render itself is not the bottleneck. Measured locally, `/brand`, which
touches no database, held at 0.35 to 0.68s while `/api/challenges` swung between
0.71 and 5.58s. Queries are already batched with `Promise.all`; the remaining
cost is distance and wake-up.

## Layout

```
src/
  app/
    page.tsx              browse feed, server rendered, no session needed
    c/[slug]/page.tsx     challenge detail, leaderboard, settlement
    new/page.tsx          host a challenge
    me/page.tsx           runs, streaks, badges, what you are owed
    api/                  session, wallet, challenges, join, stake,
                          checkin, settle, payouts, me, health
    welcome/page.tsx      the shareable welcome, same content as the overlay
    brand/page.tsx        live lockup, for brand-kit screenshots
    icon.svg              favicon
  components/             UI, light-first and mobile-first
    logo.tsx              the mark and the lockup
  lib/
    config.ts             zod-validated env, single source
    scoring.ts            pure deterministic core: days, streaks, settlement
    session.ts            signed cookie
    api.ts                response envelope and error codes
    db/                   Drizzle schema and client
    domain/challenges.ts  queries shared by pages and routes
    nimiq/
      rpc.ts              server RPC client, retry and failover
      address.ts          address derivation, signature verification
      memo.ts             the payment binding
      verify.ts           on-chain confirmation
    client/               browser-side wallet and fetch wrappers
public/brand/             logo assets and the brand rules
test/                     unit tests
scripts/                  seed, smoke, cleanup, brand rasters
drizzle/                  migration SQL, checked in
```

## Design

Light first: white paper, deep navy ink `#0E1B2A`, one accent in sky blue
`#2E9BE6`, and that accent is spent on a single idea: you showed up. Red appears
only on broken streaks and failures, so when it appears it means something.
Every on-chain identifier renders in monospace, which tells the user they are
looking at something real they can check.

Two token names do the heavy lifting and are not interchangeable. `page` and
`surface` are backgrounds. `ink` is the navy the text is set in, and it stays
dark on a light theme because it is also the text colour on the category cards
and the fill of the chips that carry money.

Danger `#D3283C` and warn `#A9700B` are both darker and less saturated than the
versions the dark build used. Colours mixed to survive a near-black page go
washed out and candyish on white, where a warning has to hold its own against
far more light.

### Category colours

Feed cards carry a solid colour per category with ink text, so the browse page
reads as a deck rather than as six white slabs.

One cool family, spread by hue rather than by lightness. On a white page a ramp
that varies only in lightness collapses into a single washed-out blue:

| Category | Colour | |
|---|---|---|
| Wellness | `#CDEAE0` | mint |
| Learning | `#DDDDF7` | lavender |
| Productivity | `#BFE0F7` | sky |
| Fitness | `#A9DCE8` | aqua |
| Finance | `#D5DFEC` | slate |

Different enough to tell apart at a glance, close enough that six cards still
read as one brand. Every one is far less saturated than the sky accent, which is
the point: the accent has to stay the most vivid thing on any screen it appears
on or it stops meaning anything.

All five clear 10:1 against ink, which is why the text on them is ink rather
than a compromise.

The entry-fee chip is a navy pill rather than a sky pill. With the page white
and the cards pale, contrast carries the money signal rather than hue, and navy
reads as "this one costs something" on every card colour without needing five
variants of the chip.

### Objects

Everything you can act on carries a thick ink outline and a hard offset shadow
with no blur: cards, buttons, chips, tiles, inputs. A blurred shadow reads as a
surface floating above a page, a hard one reads as something sitting on it, and
that is the difference between an interface that feels rendered and one that
feels solid. Hovering lifts the object and lengthens its shadow; pressing pushes
it into the page and removes the shadow, so the click has somewhere to go.

Display type is **Outfit** at 800, tracked in to `-0.035em`. Geometric enough
that at that weight it reads as built rather than written, which is the point:
the personality comes from the structure around the type rather than from quirks
inside the letterforms. Body is Geist Sans, mono is Geist Mono.

### The mark

An **R whose leg does not stop**. It descends the way any R's leg does, reaches
the floor, and then goes up anyway, changing colour at the turn. The letter is
complete in one colour before the accent does anything, so it still reads as an
R at sixteen pixels and the sky upstroke reads as a continuation rather than
as a second mark laid on top.

Assets and the usage rules live in [`public/brand`](public/brand/README.md), and
`/brand` renders the lockup live with Schibsted Grotesk loaded for clean screenshots. The
rasters regenerate from geometry with `python scripts/render-brand.py`, so the
mark has no font dependency.

### Two shapes from one tree

Below `lg` this is the phone app: one 560px column, a bottom tab bar, safe-area
padding. That is the shape Nimiq Pay actually renders and it is the one that had
to stay right. At `lg` the column cap comes off, a sticky top nav replaces the
tab bar, and the feed spreads to two then three columns inside a 1240px measure.
Reading pages keep their own narrower measure rather than stretching to the
window edge.

| Width | Feed columns | Navigation |
|---|---|---|
| 390 | 1 | bottom tab bar |
| 820 | 1 | bottom tab bar |
| 1100 | 2 | top nav |
| 1500 | 3 | top nav |

Card columns are tied to `lg` rather than `md` on purpose: the width cap only
lifts at `lg`, so going two-up earlier would split 560px into two 270px cards.

## Known limits

Stated rather than papered over:

- **Check-ins are self-reported.** One per day, and the day index is computed from
  the server clock and the challenge's start time, so a client cannot claim a day
  it is not. There is no photo proof or device integration yet, and the UI says as
  much.
- **Hosts can default.** See the trust model above. Rezulv makes it visible; it
  cannot make it impossible.
- **Message-signature framing is not fully pinned.** The Mini App docs do not
  specify the exact framing Nimiq Pay signs, so verification tries the plausible
  encodings and marks an address verified only if one checks out. Address
  derivation from the public key is exact either way, and a stake payment proves
  ownership regardless.
- **USDT on Polygon is not wired up yet.** The path is documented (chain `0x89`,
  contract `0xc2132D05...`, 6 decimals via `window.ethereum`) but stakes are NIM
  only today.
