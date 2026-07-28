'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { LogoLoader } from '@/components/logo-loader'
import { useNimiq } from '@/components/nimiq-provider'
import { StreakGrid } from '@/components/streak-grid'
import { Button, Card, Empty, ErrorNote, Identifier, Label, PageHeader, Pill } from '@/components/ui'
import { api } from '@/lib/client/api-client'
import { lunaToNim } from '@/lib/scoring'

interface Run {
  slug: string
  title: string
  durationDays: number
  targetCheckins: number
  stakeLuna: string
  stakeStatus: string
  checkinCount: number
  checkinDays: number[]
  todayIndex: number | null
  checkedInToday: boolean
  currentStreak: number
  bestStreak: number
  completed: boolean
  hasEnded: boolean
}

interface Me {
  signedIn: boolean
  displayName: string | null
  wallet: { address: string; verified: boolean; verifiedVia: string | null } | null
  runs: Run[]
  totals: { xp: number; challenges: number; finished: number; checkins: number; bestStreak: number } | null
  badges: Array<{ id: string; label: string; earned: boolean }>
  owed: Array<{ id: string; amountLuna: string; status: string; txHash: string | null }>
}

export default function ProfilePage() {
  const { wallet, connectWallet, connecting, insideNimiqPay, walletError, setDisplayName } =
    useNimiq()
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [savingName, setSavingName] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get<Me>('/api/me')
      .then((data) => {
        if (cancelled) return
        setMe(data)
        setName(data.displayName ?? '')
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load your profile.')
      })
    return () => {
      cancelled = true
    }
  }, [wallet])

  const saveName = async () => {
    setSavingName(true)
    try {
      await setDisplayName(name.trim())
      setMe((prev) => (prev ? { ...prev, displayName: name.trim() } : prev))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that name.')
    } finally {
      setSavingName(false)
    }
  }

  const owedTotal = (me?.owed ?? [])
    .filter((p) => p.status !== 'confirmed')
    .reduce((sum, p) => sum + BigInt(p.amountLuna), 0n)

  return (
    <main className="mx-auto w-full flex-1 lg:max-w-[760px] lg:pt-8">
      <PageHeader title="You" subtitle="Your runs, your streaks, and what you are owed." />

      <div className="flex flex-col gap-5 px-5 pb-10">
        {error ? <ErrorNote>{error}</ErrorNote> : null}
        {walletError ? <ErrorNote>{walletError}</ErrorNote> : null}

        <Card>
          <Label>Display name</Label>
          <div className="mt-2 flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={32}
              placeholder="Shown on leaderboards"
              className="border-line bg-surface-2 text-text placeholder:text-faint min-h-[46px] flex-1 rounded-[12px] border px-4 text-[15px]"
            />
            <Button
              className="w-auto px-5"
              variant="ghost"
              onClick={saveName}
              disabled={savingName || !name.trim()}
            >
              {savingName ? 'Saving' : 'Save'}
            </Button>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-3">
            <Label>Nimiq wallet</Label>
            {wallet ? (
              <Pill tone={wallet.verified ? 'ember' : 'warn'}>
                {wallet.verified
                  ? wallet.verifiedVia === 'payment'
                    ? 'Verified by payment'
                    : 'Verified by signature'
                  : 'Claimed, not proved'}
              </Pill>
            ) : null}
          </div>

          {wallet ? (
            <>
              <Identifier value={wallet.address} className="mt-3 block text-text" />
              {!wallet.verified ? (
                <p className="mt-2 text-[13px] leading-relaxed text-muted">
                  Your wallet listed this address but did not sign for it. It gets proved
                  automatically the first time you stake, because the chain names the sender.
                </p>
              ) : null}
            </>
          ) : (
            <>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                You only need a wallet for staked challenges, entry fees, and payouts. Free
                challenges work without one.
              </p>
              <div className="mt-4">
                <Button onClick={connectWallet} disabled={connecting || !insideNimiqPay}>
                  {connecting ? 'Connecting…' : 'Connect Nimiq wallet'}
                </Button>
                {!insideNimiqPay ? (
                  <p className="mt-2 text-[13px] leading-relaxed text-muted">
                    Open Rezulv inside Nimiq Pay to connect a wallet.
                  </p>
                ) : null}
              </div>
            </>
          )}
        </Card>

        {owedTotal > 0n ? (
          <Card className="border-ember/40 bg-ember/5">
            <Label>Owed to you</Label>
            <div className="text-ember mt-1 font-mono text-[22px]">{lunaToNim(owedTotal)} NIM</div>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              Waiting on the host to send it. The challenge page shows whether they have.
            </p>
          </Card>
        ) : null}

        {!me ? (
          // This page is a client component, so its own fetch is the wait the
          // route-level loading file never sees.
          <LogoLoader size="sm" />
        ) : (
          <>
            {me.totals ? (
              <div className="grid grid-cols-4 gap-2">
                <Stat label="XP" value={String(me.totals.xp)} accent />
                <Stat label="Runs" value={String(me.totals.challenges)} />
                <Stat label="Done" value={String(me.totals.finished)} />
                <Stat label="Best" value={String(me.totals.bestStreak)} />
              </div>
            ) : null}

            <section>
              <h2 className="display pb-3 text-[17px] text-text">Badges</h2>
              <div className="flex flex-wrap gap-2">
                {me.badges.map((b) => (
                  <Pill key={b.id} tone={b.earned ? 'ember' : 'neutral'}>
                    {b.label}
                  </Pill>
                ))}
              </div>
            </section>

            <section>
              <h2 className="display pb-3 text-[17px] text-text">Your challenges</h2>
              {me.runs.length === 0 ? (
                <Empty
                  title="You have not joined anything yet"
                  body="Find a challenge worth committing to. You can start with a free one."
                  action={
                    <Link href="/">
                      <Button>Browse challenges</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="flex flex-col gap-3">
                  {me.runs.map((run) => (
                    <Card key={run.slug} href={`/c/${run.slug}`}>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="display text-[16px] leading-snug text-text">{run.title}</h3>
                        {run.completed ? (
                          <Pill tone="ember">Done</Pill>
                        ) : run.hasEnded ? (
                          <Pill tone="danger">Missed</Pill>
                        ) : run.checkedInToday ? (
                          <Pill tone="ember">Today done</Pill>
                        ) : (
                          <Pill tone="warn">Today open</Pill>
                        )}
                      </div>

                      <div className="mt-3">
                        <StreakGrid
                          durationDays={run.durationDays}
                          checkinDays={run.checkinDays}
                          todayIndex={run.todayIndex}
                        />
                      </div>

                      <div className="border-line mt-3 flex gap-5 border-t pt-3">
                        <Stat label="Streak" value={String(run.currentStreak)} bare accent />
                        <Stat
                          label="Progress"
                          value={`${run.checkinCount}/${run.targetCheckins}`}
                          bare
                        />
                        {BigInt(run.stakeLuna) > 0n ? (
                          <Stat
                            label="Stake"
                            value={
                              run.stakeStatus === 'confirmed'
                                ? `${lunaToNim(run.stakeLuna)} NIM`
                                : 'Unpaid'
                            }
                            bare
                          />
                        ) : null}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  )
}

function Stat({
  label,
  value,
  accent,
  bare,
}: {
  label: string
  value: string
  accent?: boolean
  bare?: boolean
}) {
  const content = (
    <>
      <Label>{label}</Label>
      <div className={`mt-1 font-mono text-[15px] ${accent ? 'text-ember' : 'text-text'}`}>
        {value}
      </div>
    </>
  )
  if (bare) return <div>{content}</div>
  return <div className="border-line bg-surface rounded-[12px] border px-3 py-3">{content}</div>
}
