'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { api, ApiClientError } from '@/lib/client/api-client'
import { sendPayment, WalletError } from '@/lib/client/nimiq-client'
import { lunaToNim } from '@/lib/scoring'
import type { ChallengeDetail } from '@/lib/domain/challenges'
import { useNimiq } from './nimiq-provider'
import { OpenInNimiqPay } from './open-in-nimiq-pay'
import { Button, Card, ErrorNote, Identifier, Label, Pill } from './ui'

type JoinResult = {
  stakeStatus: string
  stakeMemo: string | null
  stakeLuna: string
  payTo: string | null
}

type StakeResult =
  | { status: 'confirmed'; txHash: string }
  | { status: 'pending'; txHash: string; confirmations: number; needed: number }
  | { status: 'failed'; code: string; message: string }

/**
 * Everything on this screen a user can press.
 *
 * The money path is deliberately three separate steps with a visible state
 * between each, rather than one button that does it all: join (a memo is
 * minted and written down), pay (the wallet sends it), confirm (the server
 * re-reads it from a node). If a phone dies between any two of them, coming
 * back and pressing the next step still works, because nothing depends on
 * client state surviving.
 */
export function ChallengeActions({ detail }: { detail: ChallengeDetail }) {
  const router = useRouter()
  const { challenge, you } = detail
  const { wallet, connectWallet, connecting, insideNimiqPay, ready, userId } = useNimiq()

  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [join, setJoin] = useState<JoinResult | null>(null)

  const staked = BigInt(challenge.stakeLuna) > 0n
  const stakeStatus = join?.stakeStatus ?? you?.stakeStatus ?? 'none'
  const stakeMemo = join?.stakeMemo ?? you?.stakeMemo ?? null
  const joined = Boolean(you?.joined) || Boolean(join)

  const run = useCallback(async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    setError(null)
    setNotice(null)
    try {
      await fn()
    } catch (err) {
      setError(
        err instanceof ApiClientError || err instanceof WalletError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'That did not work. Try again.',
      )
    } finally {
      setBusy(null)
    }
  }, [])

  const doJoin = () =>
    run('join', async () => {
      // A staked challenge needs a payout address before anything is sent, not
      // after. Asking afterwards would mean taking money with nowhere to
      // return it.
      if (staked && !wallet) {
        const connected = await connectWallet()
        if (!connected) {
          setError('Connect a Nimiq wallet to join a staked challenge.')
          return
        }
      }
      const result = await api.post<JoinResult>(`/api/challenges/${challenge.slug}/join`)
      setJoin(result)
      router.refresh()
    })

  const doPay = () =>
    run('pay', async () => {
      if (!stakeMemo || !challenge.hostAddress) {
        setError('This entry has no payment reference. Reload and try joining again.')
        return
      }
      // The hint is whatever the wallet hands back. The server does not trust
      // it; it finds the payment by memo and re-reads every field from a node.
      const hint = await sendPayment({
        recipient: challenge.hostAddress,
        valueLuna: Number(challenge.stakeLuna),
        memo: stakeMemo,
      })
      const result = await api.post<StakeResult>(`/api/challenges/${challenge.slug}/stake`, {
        txHint: hint,
      })
      handleStakeResult(result)
    })

  const doCheckStake = () =>
    run('check', async () => {
      const result = await api.post<StakeResult>(`/api/challenges/${challenge.slug}/stake`, {})
      handleStakeResult(result)
    })

  function handleStakeResult(result: StakeResult) {
    if (result.status === 'confirmed') {
      setNotice('Stake confirmed on chain.')
      router.refresh()
    } else if (result.status === 'pending') {
      setNotice(
        `Seen on chain, waiting for confirmations (${result.confirmations} of ${result.needed}). Check again in a moment.`,
      )
    } else {
      setError(result.message)
    }
  }

  const doCheckin = () =>
    run('checkin', async () => {
      const result = await api.post<{
        alreadyCheckedIn: boolean
        currentStreak: number
        checkinCount: number
        target: number
        completed: boolean
      }>(`/api/challenges/${challenge.slug}/checkin`, {})

      setNotice(
        result.alreadyCheckedIn
          ? 'Already checked in today.'
          : result.completed
            ? `Done. ${result.checkinCount} of ${result.target}, target hit.`
            : `Day logged. ${result.currentStreak} day streak, ${result.checkinCount} of ${result.target}.`,
      )
      router.refresh()
    })

  if (!ready) {
    return <div className="animate-pending h-[46px] rounded-[12px] bg-surface-2" />
  }

  if (!userId) {
    return (
      <ErrorNote>
        Could not start a session on this device. Reload the page. Browsing still works without one.
      </ErrorNote>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {notice ? (
        <div className="rounded-[12px] border border-sage/40 bg-sage/10 px-4 py-3 text-[14px] leading-relaxed text-sage">
          {notice}
        </div>
      ) : null}

      {!joined ? (
        <>
          <Button onClick={doJoin} disabled={busy === 'join' || connecting || challenge.hasEnded}>
            {challenge.hasEnded
              ? 'This challenge has ended'
              : busy === 'join' || connecting
                ? 'Joining…'
                : staked
                  ? `Join for ${lunaToNim(challenge.stakeLuna)} NIM`
                  : 'Join, free'}
          </Button>
          {staked && !insideNimiqPay ? (
            <OpenInNimiqPay reason="This challenge has an entry fee, so joining it moves real NIM and needs a wallet. Rezulv runs inside Nimiq Pay, where the wallet already is. Browsing and following work fine right here." />
          ) : null}
        </>
      ) : null}

      {joined && staked && stakeStatus !== 'confirmed' ? (
        <Card className="border-warn/40 bg-warn/5">
          <div className="flex items-center justify-between gap-3">
            <Label>Entry fee</Label>
            <Pill tone="warn">{stakeStatus === 'pending' ? 'Not paid yet' : 'Unpaid'}</Pill>
          </div>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">
            Send {lunaToNim(challenge.stakeLuna)} NIM to the host. Your entry only counts once the
            payment is confirmed on chain.
          </p>
          {challenge.hostAddress ? (
            <div className="mt-3">
              <Label>Goes to</Label>
              <Identifier value={challenge.hostAddress} className="mt-1 block text-text" />
            </div>
          ) : null}
          {stakeMemo ? (
            <div className="mt-3">
              <Label>Reference, carried in the transaction</Label>
              <Identifier value={stakeMemo} className="mt-1 block text-text" />
            </div>
          ) : null}
          <div className="mt-4 flex flex-col gap-2">
            <Button onClick={doPay} disabled={busy !== null || !insideNimiqPay}>
              {busy === 'pay' ? 'Waiting for the wallet…' : `Send ${lunaToNim(challenge.stakeLuna)} NIM`}
            </Button>
            <Button variant="ghost" onClick={doCheckStake} disabled={busy !== null}>
              {busy === 'check' ? 'Checking the chain…' : 'Already paid, check the chain'}
            </Button>
          </div>
          {!insideNimiqPay ? (
            <div className="mt-3">
              <OpenInNimiqPay reason="Sending the entry fee needs your wallet, which lives in Nimiq Pay. Your place is already held: the reference above stays valid, so you can pay from your phone and come back." />
            </div>
          ) : null}
        </Card>
      ) : null}

      {joined && (!staked || stakeStatus === 'confirmed') ? (
        <>
          <Button
            onClick={doCheckin}
            disabled={
              busy !== null ||
              you?.checkedInToday === true ||
              challenge.todayIndex === null
            }
          >
            {you?.checkedInToday
              ? 'Checked in today'
              : challenge.todayIndex === null
                ? challenge.hasEnded
                  ? 'Challenge is over'
                  : 'Starts soon'
                : busy === 'checkin'
                  ? 'Logging…'
                  : 'Check in for today'}
          </Button>
          <p className="text-[13px] leading-relaxed text-faint">
            Check-ins are self-reported. One per day, and the day is set by the server clock, not
            your phone.
          </p>
        </>
      ) : null}
    </div>
  )
}
