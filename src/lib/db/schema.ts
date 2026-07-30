import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

/**
 * Money-path invariants are enforced here, in the database, not in application
 * code. Two of them matter most:
 *
 *  - participants.stakeMemo is unique, so one on-chain payment can credit
 *    exactly one entry, no matter how many times a flaky client retries
 *  - payouts.memo is unique, so a host cannot be credited twice for paying
 *    the same winner once
 *
 * Amounts are Luna (1 NIM = 100_000 Luna) stored as bigint-safe text, because
 * Postgres bigint arrives as a string in the JS driver anyway and silent
 * float coercion on a money column is not a risk worth taking.
 */

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /**
     * SHA-256 hex from Nimiq Pay's requestDeviceIdentifier, or a locally
     * generated fallback when running outside Nimiq Pay. This identifies a
     * DEVICE, not a person. Never treat it as an authenticated user identity.
     */
    deviceHash: text('device_hash').notNull(),
    displayName: text('display_name'),
    /**
     * X identity, set only by a completed OAuth round trip. Unlike deviceHash
     * this IS an authenticated identity: the handle and picture came back from
     * X's own API against a token we exchanged ourselves, so a person cannot
     * claim someone else's handle.
     *
     * xUserId is the stable one. Handles are renameable, so the numeric id is
     * what identifies an account and the handle is only what we show.
     */
    xUserId: text('x_user_id'),
    xHandle: text('x_handle'),
    xName: text('x_name'),
    xAvatarUrl: text('x_avatar_url'),
    /**
     * When this device last drew from the testnet faucet.
     *
     * Only a cooldown, not an entitlement: the public faucet imposes no limit
     * of its own, so this exists to stop one person hammering a button that
     * makes an outbound request on our behalf. Testnet only, and it is a
     * device rather than a person, so it is a speed bump rather than a control.
     */
    faucetClaimedAt: timestamp('faucet_claimed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('users_device_hash_idx').on(t.deviceHash),
    // One X account cannot back two devices. Without this, someone could
    // connect the same handle on two phones and appear twice on a leaderboard.
    uniqueIndex('users_x_user_id_idx').on(t.xUserId),
  ],
)

export const wallets = pgTable(
  'wallets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Normalized: uppercase, no spaces. Always compare in this form. */
    address: text('address').notNull(),
    publicKey: text('public_key'),
    /**
     * false means the user merely claimed this address via listAccounts().
     * true means we proved it: either an Ed25519 signature verified against a
     * public key that hashes to this address, or an on-chain payment whose
     * `from` field was this address.
     */
    verified: boolean('verified').default(false).notNull(),
    verifiedVia: text('verified_via'), // 'signature' | 'payment'
    boundAt: timestamp('bound_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('wallets_user_address_idx').on(t.userId, t.address),
    index('wallets_address_idx').on(t.address),
  ],
)

export const challenges = pgTable(
  'challenges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    category: text('category').notNull(), // fitness | learning | finance | wellness | productivity
    /**
     * Which chain this challenge lives on: 'test' or 'main'.
     *
     * Stamped when the challenge is created and never changed, because it is
     * what every payment on this challenge is verified against. Reading the
     * viewer's current network preference instead would be a hole: someone
     * could switch to testnet and settle a mainnet pot with free coins. The
     * viewer's choice decides what they see; this decides what counts.
     *
     * Existing rows are backfilled to 'test', which is the only network the
     * app has ever run on.
     */
    network: text('network').default('test').notNull(),
    hostUserId: uuid('host_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Where stakes are sent. Rezulv never holds this key or these funds. */
    hostAddress: text('host_address'),
    /** 0 means a free challenge. Luna. */
    stakeLuna: text('stake_luna').default('0').notNull(),
    currency: text('currency').default('NIM').notNull(), // NIM | USDT
    durationDays: integer('duration_days').notNull(),
    /** Check-ins needed to count as finished. Always <= durationDays. */
    targetCheckins: integer('target_checkins').notNull(),
    /** 'equal_split' among finishers, or 'top_streak' weighted by streak length. */
    payoutRule: text('payout_rule').default('equal_split').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    status: text('status').default('open').notNull(), // open | running | settling | settled
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('challenges_slug_idx').on(t.slug),
    index('challenges_status_idx').on(t.status),
    index('challenges_category_idx').on(t.category),
  ],
)

export const participants = pgTable(
  'participants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    challengeId: uuid('challenge_id')
      .notNull()
      .references(() => challenges.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
    /** none (free challenge) | pending (memo issued, chain not seen yet) | confirmed */
    stakeStatus: text('stake_status').default('none').notNull(),
    /**
     * The idempotency key for the whole money path. Written BEFORE the user is
     * asked to send anything, carried in the transaction's data field, and
     * unique across the table so one payment can never credit two entries.
     */
    stakeMemo: text('stake_memo'),
    stakeTxHash: text('stake_tx_hash'),
    stakeConfirmedAt: timestamp('stake_confirmed_at', { withTimezone: true }),
    checkinCount: integer('checkin_count').default(0).notNull(),
    currentStreak: integer('current_streak').default(0).notNull(),
    bestStreak: integer('best_streak').default(0).notNull(),
  },
  (t) => [
    uniqueIndex('participants_challenge_user_idx').on(t.challengeId, t.userId),
    uniqueIndex('participants_stake_memo_idx').on(t.stakeMemo),
    index('participants_challenge_idx').on(t.challengeId),
  ],
)

export const checkins = pgTable(
  'checkins',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    challengeId: uuid('challenge_id')
      .notNull()
      .references(() => challenges.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Whole days since the challenge start, computed server-side from a server clock. */
    dayIndex: integer('day_index').notNull(),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // One check-in per person per day. The server clock decides the day, and
    // this constraint means a double-tap or a replayed request cannot inflate
    // a streak that money depends on.
    uniqueIndex('checkins_unique_day_idx').on(t.challengeId, t.userId, t.dayIndex),
  ],
)

export const payouts = pgTable(
  'payouts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    challengeId: uuid('challenge_id')
      .notNull()
      .references(() => challenges.id, { onDelete: 'cascade' }),
    toUserId: uuid('to_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    toAddress: text('to_address').notNull(),
    amountLuna: text('amount_luna').notNull(),
    /** Unique, same reasoning as participants.stakeMemo. */
    memo: text('memo').notNull(),
    txHash: text('tx_hash'),
    status: text('status').default('owed').notNull(), // owed | pending | confirmed
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('payouts_memo_idx').on(t.memo),
    index('payouts_challenge_idx').on(t.challengeId),
  ],
)

/**
 * Every on-chain read we relied on, kept verbatim. If a number appears in the
 * UI, it can be traced from here to a block. This is what makes the receipts
 * real rather than decorative.
 */
export const onchainEvents = pgTable(
  'onchain_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    kind: text('kind').notNull(), // stake | payout
    txHash: text('tx_hash').notNull(),
    challengeId: uuid('challenge_id').references(() => challenges.id, { onDelete: 'set null' }),
    fromAddress: text('from_address'),
    toAddress: text('to_address'),
    valueLuna: text('value_luna'),
    memo: text('memo'),
    blockNumber: integer('block_number'),
    networkId: integer('network_id'),
    raw: jsonb('raw'),
    seenAt: timestamp('seen_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('onchain_events_kind_hash_idx').on(t.kind, t.txHash)],
)

export type User = typeof users.$inferSelect
export type Wallet = typeof wallets.$inferSelect
export type Challenge = typeof challenges.$inferSelect
export type Participant = typeof participants.$inferSelect
export type Checkin = typeof checkins.$inferSelect
export type Payout = typeof payouts.$inferSelect
