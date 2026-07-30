import 'server-only'
import { config, type NimiqNetwork } from '@/lib/config'
import { normalizeAddress } from './address'
import { transactionCarriesMemo } from './memo'
import { nimiqRpc, type NimiqTransaction } from './rpc'

/**
 * Confirming that money actually moved.
 *
 * A txHash handed over by a client proves nothing at all: it can be invented,
 * replayed from someone else's payment, or point at a transaction that sent
 * one luna to the wrong address. So nothing is trusted from the client except
 * as a hint about where to look. Every field that matters is re-read from a
 * Nimiq node and checked here.
 *
 * The memo is what binds an anonymous on-chain payment to one specific row in
 * our database, and it is unique in Postgres, so a confirmed payment can only
 * ever credit the entry that minted it.
 */

export type VerifyFailureCode =
  | 'not_found'
  | 'wrong_network'
  | 'wrong_recipient'
  | 'insufficient_value'
  | 'memo_mismatch'
  | 'reverted'
  | 'unconfirmed'

export type VerifyResult =
  | { status: 'confirmed'; transaction: NimiqTransaction }
  | { status: 'pending'; transaction: NimiqTransaction; confirmations: number; needed: number }
  | { status: 'failed'; code: VerifyFailureCode; message: string; transaction?: NimiqTransaction }

/** A Nimiq transaction hash is 32 bytes of hex. Anything else is not one. */
export function looksLikeTxHash(value: string): boolean {
  return /^[0-9a-fA-F]{64}$/.test(value.trim())
}

/**
 * Find the transaction the client is talking about.
 *
 * The installed SDK's own JSDoc says `sendBasicTransactionWithData` returns
 * "the serialized transaction" while the published API reference says it
 * returns a hash. Rather than bet the money path on which one is right, this
 * treats a 64-char hex string as a hash and falls back to scanning the
 * recipient's history for our memo. The memo lookup is the authoritative path
 * either way, because the memo is what we actually care about.
 */
async function locate(args: {
  hint: string | null
  expectedTo: string
  expectedMemo: string
  network: NimiqNetwork
}): Promise<NimiqTransaction | null> {
  if (args.hint && looksLikeTxHash(args.hint)) {
    const byHash = await nimiqRpc.getTransactionByHash(args.hint.trim(), args.network)
    if (byHash) return byHash
  }

  const recent = await nimiqRpc.getTransactionsByAddress(args.expectedTo, 100, args.network)
  return recent.find((tx) => transactionCarriesMemo(tx.recipientData, args.expectedMemo)) ?? null
}

export async function verifyIncomingPayment(args: {
  /** txHash or serialized transaction from the wallet. Only ever a hint. */
  hint: string | null
  expectedTo: string
  expectedMemo: string
  minValueLuna: bigint
  /**
   * The chain this payment must be on: the challenge's own network, not the
   * viewer's. Required rather than defaulted, so a new call site cannot quietly
   * verify a mainnet pot against testnet.
   */
  network: NimiqNetwork
}): Promise<VerifyResult> {
  const transaction = await locate(args)

  if (!transaction) {
    return {
      status: 'failed',
      code: 'not_found',
      message: 'No matching payment has reached the chain yet.',
    }
  }

  // Order matters below: check the things that mean "this is the wrong
  // transaction entirely" before the things that mean "right transaction,
  // just not settled yet".

  const expectedNetworkId = config.nimiq.networks[args.network].networkId
  if (transaction.networkId !== expectedNetworkId) {
    return {
      status: 'failed',
      code: 'wrong_network',
      message: `That payment is on network ${transaction.networkId}, but this challenge is on Nimiq ${args.network}net.`,
      transaction,
    }
  }

  if (normalizeAddress(transaction.to) !== normalizeAddress(args.expectedTo)) {
    return {
      status: 'failed',
      code: 'wrong_recipient',
      message: 'That payment went to a different address.',
      transaction,
    }
  }

  if (!transactionCarriesMemo(transaction.recipientData, args.expectedMemo)) {
    return {
      status: 'failed',
      code: 'memo_mismatch',
      message: 'That payment does not carry this entry’s reference.',
      transaction,
    }
  }

  if (BigInt(transaction.value) < args.minValueLuna) {
    return {
      status: 'failed',
      code: 'insufficient_value',
      message: 'That payment is smaller than the entry fee.',
      transaction,
    }
  }

  if (transaction.executionResult === false) {
    return {
      status: 'failed',
      code: 'reverted',
      message: 'That transaction failed on chain.',
      transaction,
    }
  }

  const needed = config.nimiq.minConfirmations
  if (transaction.confirmations < needed) {
    return {
      status: 'pending',
      transaction,
      confirmations: transaction.confirmations,
      needed,
    }
  }

  return { status: 'confirmed', transaction }
}

/**
 * Payouts are the same check from the other direction: the host sends, the
 * winner receives, and we confirm the winner's address actually got the amount
 * that was owed.
 */
export async function verifyOutgoingPayout(args: {
  hint: string | null
  expectedTo: string
  expectedMemo: string
  minValueLuna: bigint
  network: NimiqNetwork
}): Promise<VerifyResult> {
  return verifyIncomingPayment(args)
}
