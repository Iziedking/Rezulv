/**
 * The memo is the whole money path in one short string.
 *
 * It is minted server-side and written to the database BEFORE the user is
 * asked to send anything. It rides in the transaction's data field, and the
 * database holds a unique index on it. That combination is what makes a
 * payment idempotent: a retried client, a double-tapped button, or a replayed
 * request can only ever resolve to the one row that already owns the memo.
 *
 * Kept short on purpose. A Nimiq extended transaction carries 64 bytes of
 * data; `rzv1:s:` plus a 16-character nonce is 23 bytes, which leaves room and
 * still stays readable in a block explorer.
 */

const PREFIX = 'rzv1'
const NONCE_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'
const NONCE_LENGTH = 16

export type MemoKind = 'stake' | 'payout'

const KIND_CODE: Record<MemoKind, string> = { stake: 's', payout: 'p' }
const CODE_KIND: Record<string, MemoKind> = { s: 'stake', p: 'payout' }

/** Max bytes of data a Nimiq extended transaction will carry. */
export const MAX_MEMO_BYTES = 64

function randomNonce(): string {
  const bytes = new Uint8Array(NONCE_LENGTH)
  crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += NONCE_ALPHABET[b % NONCE_ALPHABET.length]
  return out
}

export function mintMemo(kind: MemoKind): string {
  const memo = `${PREFIX}:${KIND_CODE[kind]}:${randomNonce()}`
  if (new TextEncoder().encode(memo).length > MAX_MEMO_BYTES) {
    throw new Error(`memo exceeds ${MAX_MEMO_BYTES} bytes: ${memo}`)
  }
  return memo
}

export function parseMemo(memo: string): { kind: MemoKind; nonce: string } | null {
  const match = /^rzv1:([sp]):([a-z0-9]{16})$/.exec(memo.trim())
  if (!match) return null
  return { kind: CODE_KIND[match[1]], nonce: match[2] }
}

/**
 * Read a memo back out of a transaction's `recipientData`.
 *
 * The RPC hands this field back hex-encoded, but the SDK accepts a plain
 * string on the way in, so both shapes turn up depending on which side you are
 * looking from. Try hex first, then fall back to treating it as literal text.
 */
export function decodeTransactionData(recipientData: string | null | undefined): string {
  if (!recipientData) return ''
  const trimmed = recipientData.trim()
  if (!trimmed) return ''

  if (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length % 2 === 0) {
    try {
      const bytes = new Uint8Array(trimmed.length / 2)
      for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(trimmed.substr(i * 2, 2), 16)
      const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      // Only trust the hex reading when it produced printable text. Otherwise
      // the field was almost certainly literal already.
      if (/^[\x20-\x7e]*$/.test(decoded)) return decoded
    } catch {
      // not valid utf-8, fall through
    }
  }

  return trimmed
}

/** True when a transaction's data field carries exactly this memo. */
export function transactionCarriesMemo(recipientData: string | null | undefined, memo: string) {
  return decodeTransactionData(recipientData) === memo
}
