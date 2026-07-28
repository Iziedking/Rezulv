import { blake2b } from 'blakejs'
// The .js suffix is required: @noble/curves v2 dropped the extensionless
// subpath exports that v1 shipped.
import { ed25519 } from '@noble/curves/ed25519.js'

/**
 * Nimiq address handling, in pure JS.
 *
 * Deriving an address from a public key is the load-bearing part: it is
 * deterministic and unambiguous, so it lets the server check that a signature
 * a wallet handed us actually belongs to the address the wallet claims.
 *
 * Pulling in the Albatross WASM client just for this would add megabytes to a
 * serverless function for two hash calls, hence blakejs + @noble/curves.
 */

/** Nimiq's base32 alphabet. Note the missing I, O, W and Z. */
const BASE32_ALPHABET = '0123456789ABCDEFGHJKLMNPQRSTUVXY'
const COUNTRY_CODE = 'NQ'

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().replace(/^0x/i, '')
  if (clean.length % 2 !== 0) throw new Error('hex string has an odd length')
  if (!/^[0-9a-fA-F]*$/.test(clean)) throw new Error('hex string has non-hex characters')
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16)
  return out
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function toBase32(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  return out
}

/**
 * IBAN mod-97 check, chunked at six digits at a time because the concatenated
 * numeric string overflows a JS number long before the end.
 */
function ibanCheck(input: string): number {
  const numeric = input
    .split('')
    .map((c) => {
      const code = c.toUpperCase().charCodeAt(0)
      return code >= 48 && code <= 57 ? c : (code - 55).toString()
    })
    .join('')

  let remainder = ''
  for (let i = 0; i < Math.ceil(numeric.length / 6); i++) {
    remainder = (Number(remainder + numeric.substr(i * 6, 6)) % 97).toString()
  }
  return Number(remainder)
}

/** 20 raw address bytes to the user-friendly `NQ.. .... ....` form. */
export function addressBytesToUserFriendly(bytes: Uint8Array, withSpaces = true): string {
  if (bytes.length !== 20) throw new Error(`address must be 20 bytes, got ${bytes.length}`)
  const base32 = toBase32(bytes)
  const check = `00${98 - ibanCheck(`${base32}${COUNTRY_CODE}00`)}`.slice(-2)
  const address = `${COUNTRY_CODE}${check}${base32}`
  return withSpaces ? (address.match(/.{1,4}/g) ?? []).join(' ') : address
}

/** Ed25519 public key (32 bytes) to a Nimiq address. Blake2b-256, first 20 bytes. */
export function publicKeyToAddress(publicKey: Uint8Array | string): string {
  const key = typeof publicKey === 'string' ? hexToBytes(publicKey) : publicKey
  if (key.length !== 32) throw new Error(`public key must be 32 bytes, got ${key.length}`)
  const hash = blake2b(key, undefined, 32)
  return addressBytesToUserFriendly(hash.subarray(0, 20))
}

/** Uppercase, spaces stripped. Always compare addresses in this form. */
export function normalizeAddress(address: string): string {
  return address.replace(/\s+/g, '').toUpperCase()
}

/** Display form: uppercase, regrouped into blocks of four. */
export function formatAddress(address: string): string {
  const normalized = normalizeAddress(address)
  return (normalized.match(/.{1,4}/g) ?? []).join(' ')
}

export function isValidAddress(address: string): boolean {
  const normalized = normalizeAddress(address)
  if (!/^NQ\d{2}[0-9A-HJ-NP-VXY]{32}$/.test(normalized)) return false
  return ibanCheck(`${normalized.slice(4)}${normalized.slice(0, 4)}`) === 1
}

const encoder = new TextEncoder()

/**
 * Candidate encodings a Nimiq wallet might have signed, tried in order.
 *
 * Message signing is prefixed to stop a wallet being tricked into signing raw
 * transaction bytes, but the exact framing is not pinned in the Mini App docs.
 * Rather than guess once and silently mark everyone unverified, we try the
 * plausible framings and record which one matched. If none match we say so
 * instead of pretending.
 */
function candidateMessages(message: string): Array<{ label: string; bytes: Uint8Array }> {
  const raw = encoder.encode(message)
  const prefix = encoder.encode('\x16Nimiq Signed Message:\n')
  const withLength = encoder.encode(`\x16Nimiq Signed Message:\n${raw.length}`)

  const concat = (...parts: Uint8Array[]) => {
    const total = parts.reduce((n, p) => n + p.length, 0)
    const out = new Uint8Array(total)
    let offset = 0
    for (const p of parts) {
      out.set(p, offset)
      offset += p.length
    }
    return out
  }

  return [
    { label: 'raw', bytes: raw },
    { label: 'prefixed', bytes: concat(prefix, raw) },
    { label: 'prefixed-with-length', bytes: concat(withLength, raw) },
  ]
}

export interface SignatureCheck {
  /** True only when a signature verified AND the key hashes to the claimed address. */
  valid: boolean
  /** Address derived from the public key. Trustworthy even when valid is false. */
  derivedAddress: string
  /** Which message framing verified, useful for pinning this down later. */
  encoding?: string
  reason?: string
}

/**
 * Verify a `sign()` result from the Mini App SDK against a claimed address.
 *
 * Two independent things are checked and both must hold:
 *  1. the public key hashes to the address the client claims
 *  2. the signature over the expected message verifies under that public key
 */
export function verifySignedMessage(args: {
  message: string
  publicKey: string
  signature: string
  claimedAddress: string
}): SignatureCheck {
  let derivedAddress: string
  try {
    derivedAddress = publicKeyToAddress(args.publicKey)
  } catch (err) {
    return {
      valid: false,
      derivedAddress: '',
      reason: err instanceof Error ? err.message : 'could not derive address from public key',
    }
  }

  if (normalizeAddress(derivedAddress) !== normalizeAddress(args.claimedAddress)) {
    return {
      valid: false,
      derivedAddress,
      reason: 'public key does not belong to the claimed address',
    }
  }

  let signatureBytes: Uint8Array
  let publicKeyBytes: Uint8Array
  try {
    signatureBytes = hexToBytes(args.signature)
    publicKeyBytes = hexToBytes(args.publicKey)
  } catch (err) {
    return {
      valid: false,
      derivedAddress,
      reason: err instanceof Error ? err.message : 'signature or public key is not valid hex',
    }
  }

  if (signatureBytes.length !== 64) {
    return {
      valid: false,
      derivedAddress,
      reason: `signature must be 64 bytes, got ${signatureBytes.length}`,
    }
  }

  for (const candidate of candidateMessages(args.message)) {
    try {
      if (ed25519.verify(signatureBytes, candidate.bytes, publicKeyBytes)) {
        return { valid: true, derivedAddress, encoding: candidate.label }
      }
    } catch {
      // A malformed point or scalar just means this candidate is not it.
    }
  }

  return {
    valid: false,
    derivedAddress,
    reason: 'signature did not verify under any known Nimiq message encoding',
  }
}
