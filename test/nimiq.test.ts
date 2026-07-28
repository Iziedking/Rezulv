import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ed25519 } from '@noble/curves/ed25519.js'
import {
  addressBytesToUserFriendly,
  bytesToHex,
  formatAddress,
  hexToBytes,
  isValidAddress,
  normalizeAddress,
  publicKeyToAddress,
  verifySignedMessage,
} from '../src/lib/nimiq/address.ts'
import { decodeTransactionData, mintMemo, parseMemo, transactionCarriesMemo } from '../src/lib/nimiq/memo.ts'

describe('address encoding', () => {
  it('encodes 20 zero bytes as the burn address from the Nimiq docs', () => {
    // This vector comes straight out of the published Mini App API reference,
    // which uses NQ07 0000 ... as its example recipient. It pins the base32
    // alphabet and the IBAN checksum together in one assertion.
    assert.equal(
      addressBytesToUserFriendly(new Uint8Array(20)),
      'NQ07 0000 0000 0000 0000 0000 0000 0000 0000',
    )
  })

  it('accepts real addresses seen on chain', () => {
    assert.ok(isValidAddress('NQ07 0000 0000 0000 0000 0000 0000 0000 0000'))
    assert.ok(isValidAddress('NQ57 2F6C X3GB Y9B7 04U5 2BVA 4BVC M2T0 ELRL'))
    assert.ok(isValidAddress('NQ81 C01N BASE 0000 0000 0000 0000 0000 0000'))
  })

  it('accepts the same address without spaces or in lower case', () => {
    assert.ok(isValidAddress('nq572f6cx3gby9b704u52bva4bvcm2t0elrl'))
  })

  it('rejects a one-character corruption, which is the whole point of the checksum', () => {
    assert.equal(isValidAddress('NQ57 2F6C X3GB Y9B7 04U5 2BVA 4BVC M2T0 ELRM'), false)
    assert.equal(isValidAddress('NQ58 2F6C X3GB Y9B7 04U5 2BVA 4BVC M2T0 ELRL'), false)
  })

  it('rejects letters the Nimiq alphabet does not contain', () => {
    // I, O, W and Z are excluded to stop transcription mistakes.
    assert.equal(isValidAddress('NQ57 2F6C X3GB Y9B7 04U5 2BVA 4BVC M2T0 ELRI'), false)
    assert.equal(isValidAddress('NQ57 2F6C X3GB Y9B7 04U5 2BVA 4BVC M2T0 ELRZ'), false)
  })

  it('rejects wrong lengths and empty input', () => {
    assert.equal(isValidAddress(''), false)
    assert.equal(isValidAddress('NQ07'), false)
    assert.equal(isValidAddress('NQ07 0000 0000 0000 0000 0000 0000 0000 00000'), false)
  })

  it('normalizes and formats consistently', () => {
    const spaced = 'NQ57 2F6C X3GB Y9B7 04U5 2BVA 4BVC M2T0 ELRL'
    assert.equal(normalizeAddress(spaced), 'NQ572F6CX3GBY9B704U52BVA4BVCM2T0ELRL')
    assert.equal(formatAddress(normalizeAddress(spaced)), spaced)
    assert.equal(formatAddress(spaced.toLowerCase()), spaced)
  })

  it('refuses to derive an address from a wrongly sized key', () => {
    assert.throws(() => publicKeyToAddress(new Uint8Array(31)))
    assert.throws(() => publicKeyToAddress(new Uint8Array(33)))
  })

  it('derives a valid, stable address from a public key', () => {
    const key = new Uint8Array(32).fill(7)
    const address = publicKeyToAddress(key)
    assert.ok(isValidAddress(address), `derived address failed its own checksum: ${address}`)
    assert.equal(publicKeyToAddress(key), address)
    assert.notEqual(publicKeyToAddress(new Uint8Array(32).fill(8)), address)
  })
})

describe('hex helpers', () => {
  it('round-trips', () => {
    const bytes = new Uint8Array([0, 1, 15, 16, 255])
    assert.equal(bytesToHex(bytes), '00010f10ff')
    assert.deepEqual(hexToBytes('00010f10ff'), bytes)
  })

  it('tolerates an 0x prefix and rejects malformed input', () => {
    assert.deepEqual(hexToBytes('0xff'), new Uint8Array([255]))
    assert.throws(() => hexToBytes('abc'))
    assert.throws(() => hexToBytes('zz'))
  })
})

describe('verifySignedMessage', () => {
  const REAL_ADDRESS = 'NQ57 2F6C X3GB Y9B7 04U5 2BVA 4BVC M2T0 ELRL'

  it('refuses a public key that does not hash to the claimed address', () => {
    const result = verifySignedMessage({
      message: 'rezulv',
      publicKey: bytesToHex(new Uint8Array(32).fill(1)),
      signature: bytesToHex(new Uint8Array(64)),
      claimedAddress: REAL_ADDRESS,
    })
    assert.equal(result.valid, false)
    assert.match(result.reason ?? '', /does not belong/)
  })

  it('refuses a signature of the wrong length', () => {
    const key = new Uint8Array(32).fill(3)
    const result = verifySignedMessage({
      message: 'rezulv',
      publicKey: bytesToHex(key),
      signature: bytesToHex(new Uint8Array(32)),
      claimedAddress: publicKeyToAddress(key),
    })
    assert.equal(result.valid, false)
    assert.match(result.reason ?? '', /64 bytes/)
  })

  it('refuses a forged signature even when the key matches the address', () => {
    const key = new Uint8Array(32).fill(3)
    const result = verifySignedMessage({
      message: 'rezulv',
      publicKey: bytesToHex(key),
      signature: bytesToHex(new Uint8Array(64).fill(9)),
      claimedAddress: publicKeyToAddress(key),
    })
    assert.equal(result.valid, false)
    assert.match(result.reason ?? '', /did not verify/)
  })

  it('accepts a genuine signature and says which encoding matched', () => {
    // A rejection-only test suite would still pass if verification were
    // hard-wired to false, so this signs for real with a throwaway key.
    const priv = ed25519.utils.randomSecretKey()
    const pub = ed25519.getPublicKey(priv)
    const message = 'Rezulv wallet check: rzv1:s:abcdefghijklmnop'
    const signature = ed25519.sign(new TextEncoder().encode(message), priv)

    const result = verifySignedMessage({
      message,
      publicKey: bytesToHex(pub),
      signature: bytesToHex(signature),
      claimedAddress: publicKeyToAddress(pub),
    })
    assert.equal(result.valid, true, result.reason)
    assert.equal(result.encoding, 'raw')
  })

  it('accepts the Nimiq prefixed encoding too', () => {
    const priv = ed25519.utils.randomSecretKey()
    const pub = ed25519.getPublicKey(priv)
    const message = 'Rezulv wallet check'
    const framed = new TextEncoder().encode(`\x16Nimiq Signed Message:\n${message}`)
    const signature = ed25519.sign(framed, priv)

    const result = verifySignedMessage({
      message,
      publicKey: bytesToHex(pub),
      signature: bytesToHex(signature),
      claimedAddress: publicKeyToAddress(pub),
    })
    assert.equal(result.valid, true, result.reason)
    assert.equal(result.encoding, 'prefixed')
  })

  it('rejects a genuine signature over a different message', () => {
    const priv = ed25519.utils.randomSecretKey()
    const pub = ed25519.getPublicKey(priv)
    const signature = ed25519.sign(new TextEncoder().encode('some other message'), priv)

    const result = verifySignedMessage({
      message: 'Rezulv wallet check',
      publicKey: bytesToHex(pub),
      signature: bytesToHex(signature),
      claimedAddress: publicKeyToAddress(pub),
    })
    assert.equal(result.valid, false)
  })

  it('never throws on malformed input, it reports', () => {
    const result = verifySignedMessage({
      message: 'rezulv',
      publicKey: 'not-hex',
      signature: 'also-not-hex',
      claimedAddress: REAL_ADDRESS,
    })
    assert.equal(result.valid, false)
    assert.ok(result.reason)
  })
})

describe('memo', () => {
  it('mints a parseable memo that fits in a transaction data field', () => {
    const memo = mintMemo('stake')
    assert.match(memo, /^rzv1:s:[a-z0-9]{16}$/)
    assert.ok(new TextEncoder().encode(memo).length <= 64)
    assert.deepEqual(parseMemo(memo), { kind: 'stake', nonce: memo.slice(7) })
  })

  it('mints distinct memos, which is what makes it an idempotency key', () => {
    const seen = new Set(Array.from({ length: 500 }, () => mintMemo('stake')))
    assert.equal(seen.size, 500)
  })

  it('distinguishes stake from payout', () => {
    assert.equal(parseMemo(mintMemo('payout'))?.kind, 'payout')
  })

  it('rejects anything that is not one of our memos', () => {
    assert.equal(parseMemo('hello'), null)
    assert.equal(parseMemo('rzv1:x:aaaaaaaaaaaaaaaa'), null)
    assert.equal(parseMemo('rzv1:s:TOOSHORT'), null)
    assert.equal(parseMemo('rzv1:s:AAAAAAAAAAAAAAAA'), null) // uppercase is not our alphabet
  })

  it('reads a memo back from hex-encoded transaction data', () => {
    const memo = mintMemo('stake')
    const hex = Buffer.from(memo, 'utf8').toString('hex')
    assert.equal(decodeTransactionData(hex), memo)
    assert.ok(transactionCarriesMemo(hex, memo))
  })

  it('reads a memo back from plain-text transaction data', () => {
    const memo = mintMemo('stake')
    assert.equal(decodeTransactionData(memo), memo)
    assert.ok(transactionCarriesMemo(memo, memo))
  })

  it('does not match a different memo, or an empty field', () => {
    assert.equal(transactionCarriesMemo(mintMemo('stake'), mintMemo('stake')), false)
    assert.equal(transactionCarriesMemo('', 'rzv1:s:aaaaaaaaaaaaaaaa'), false)
    assert.equal(transactionCarriesMemo(null, 'rzv1:s:aaaaaaaaaaaaaaaa'), false)
    assert.equal(decodeTransactionData(undefined), '')
  })
})
