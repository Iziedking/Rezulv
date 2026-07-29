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

interface PayoutRow {
  id: string
  toAddress: string
  amountLuna: string
  memo: string
  status: string
  txHash: string | null
  displayName?: string | null
}

/**
 * The host's side of settlement.
 *
 * Rezulv computes who is owed what and freezes it, then the host pays from
 * their own wallet. Nothing here can move money on the host's behalf, which is
 * the trade for never holding a key. What it can do is check the chain and
 * show, per winner, whether the payment actually landed.
 */
export function HostSettlement({ detail }: { detail: ChallengeDetail }) {
  const router = useRouter()
  const { challenge } = detail
  const { insideNimiqPay } = useNimiq()

  const [rows, setRows] = useState<PayoutRow[]>(detail.payouts)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const run = useCallback(async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    setError(null)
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

  const doSettle = () =>
    run('settle', async () => {
      const result = await api.post<{ payouts: PayoutRow[]; note?: string }>(
        `/api/challenges/${challenge.slug}/settle`,
      )
      setRows(result.payouts)
      setNote(result.note ?? null)
      router.refresh()
    })

  const doPay = (row: PayoutRow) =>
    run(`pay-${row.id}`, async () => {
      const hint = await sendPayment({
        recipient: row.toAddress,
        valueLuna: Number(row.amountLuna),
        memo: row.memo,
      })
      const result = await api.post<{ status: string; message?: string; txHash?: string }>(
        `/api/payouts/${row.id}`,
        { txHint: hint },
      )
      applyResult(row.id, result)
    })

  const doConfirm = (row: PayoutRow) =>
    run(`confirm-${row.id}`, async () => {
      const result = await api.post<{ status: string; message?: string; txHash?: string }>(
        `/api/payouts/${row.id}`,
        {},
      )
      applyResult(row.id, result)
    })

  function applyResult(id: string, result: { status: string; message?: string; txHash?: string }) {
    if (result.status === 'failed') {
      setError(result.message ?? 'That payment could not be found on chain.')
      return
    }
    setRows((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: result.status, txHash: result.txHash ?? r.txHash } : r,
      ),
    )
    if (result.status === 'confirmed') router.refresh()
  }

  const outstanding = rows.filter((r) => r.status !== 'confirmed').length

  return (
    <section className="px-5 pb-8">
      <div className="flex items-center justify-between gap-3 pb-3">
        <h2 className="display text-[17px] text-text">Settlement</h2>
        {rows.length > 0 ? (
          <Pill tone={outstanding === 0 ? 'sage' : 'warn'}>
            {outstanding === 0 ? 'All paid' : `${outstanding} outstanding`}
          </Pill>
        ) : null}
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {rows.length === 0 ? (
        <Card>
          <p className="text-[14px] leading-relaxed text-muted">
            {note ??
              (challenge.hasEnded
                ? 'Work out who finished and what each of them is owed. This writes the result down; it does not move any money.'
                : 'You can settle once the challenge ends.')}
          </p>
          <div className="mt-4">
            <Button onClick={doSettle} disabled={busy !== null || !challenge.hasEnded}>
              {busy === 'settle' ? 'Working it out…' : 'Settle challenge'}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Once above the list rather than inside every row: the answer is the
              same for all of them, and repeating it per winner would bury the
              amounts the host actually came here to read. */}
          {!insideNimiqPay && rows.some((row) => row.status !== 'confirmed') ? (
            <OpenInNimiqPay reason="Rezulv works out who is owed what, but it never moves your money for you. Paying the winners below is something you do from your own wallet in Nimiq Pay." />
          ) : null}
          {rows.map((row) => (
            <Card key={row.id}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Label>{row.displayName ?? 'Winner'}</Label>
                  <Identifier value={row.toAddress} truncate className="mt-1 block" />
                </div>
                <div className="text-right">
                  <div className="text-sage font-mono text-[15px]">
                    {lunaToNim(row.amountLuna)} NIM
                  </div>
                  <Pill
                    tone={
                      row.status === 'confirmed' ? 'sage' : row.status === 'pending' ? 'warn' : 'neutral'
                    }
                    className="mt-1"
                  >
                    {row.status === 'confirmed'
                      ? 'Paid'
                      : row.status === 'pending'
                        ? 'Confirming'
                        : 'Owed'}
                  </Pill>
                </div>
              </div>

              {row.txHash ? (
                <div className="mt-3">
                  <Label>Transaction</Label>
                  <Identifier value={row.txHash} truncate className="mt-1 block" />
                </div>
              ) : (
                <div className="mt-3">
                  <Label>Reference</Label>
                  <Identifier value={row.memo} className="mt-1 block" />
                </div>
              )}

              {row.status !== 'confirmed' ? (
                <div className="mt-4 flex flex-col gap-2">
                  <Button onClick={() => doPay(row)} disabled={busy !== null || !insideNimiqPay}>
                    {busy === `pay-${row.id}`
                      ? 'Waiting for the wallet…'
                      : `Pay ${lunaToNim(row.amountLuna)} NIM`}
                  </Button>
                  <Button variant="ghost" onClick={() => doConfirm(row)} disabled={busy !== null}>
                    {busy === `confirm-${row.id}` ? 'Checking the chain…' : 'Already paid, check the chain'}
                  </Button>
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}
