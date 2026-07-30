'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Avatar } from '@/components/avatar'
import { BackButton } from '@/components/back-button'
import { ConnectX, type XIdentity } from '@/components/connect-x'
import { FaucetButton } from '@/components/faucet-button'
import { LogoLoader } from '@/components/logo-loader'
import { useNimiq } from '@/components/nimiq-provider'
import { NetworkSwitch } from '@/components/network-switch'
import { OpenInNimiqPay } from '@/components/open-in-nimiq-pay'
import { StreakGrid } from '@/components/streak-grid'
import { BONE, CATEGORY_LABEL, MEADOW, MOSS, SAGE_TINT, toneAt } from '@/components/tones'
import { Button, Card, Empty, ErrorNote, Identifier, Label, PageHeader, Pill } from '@/components/ui'
import { api } from '@/lib/client/api-client'
import { lunaToNim } from '@/lib/scoring'

interface Run {
  slug: string
  title: string
  category: string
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
  network: 'test' | 'main'
  displayName: string | null
  x: XIdentity | null
  wallet: { address: string; verified: boolean; verifiedVia: string | null } | null
  runs: Run[]
  totals: { xp: number; challenges: number; finished: number; checkins: number; bestStreak: number } | null
  badges: Array<{ id: string; label: string; earned: boolean }>
  owed: Array<{ id: string; amountLuna: string; status: string; txHash: string | null }>
}

export default function ProfilePage() {
  const { wallet, connectWallet, connecting, insideNimiqPay, walletError, setDisplayName } =
    useNimiq()
  const searchParams = useSearchParams()
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [savingName, setSavingName] = useState(false)
  const [justSaved, setJustSaved] = useState(false)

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

  /**
   * Whether the box differs from what is actually stored.
   *
   * The button used to stay live after a successful save, so the only way to
   * find out whether a name had stuck was to press it again and watch nothing
   * happen. Comparing against the loaded profile means the control reflects
   * real state: pressable when there is a change to make, quiet when there is
   * not.
   */
  const savedName = (me?.displayName ?? '').trim()
  const nameChanged = name.trim() !== savedName

  const saveName = async () => {
    setSavingName(true)
    setError(null)
    try {
      const next = name.trim()
      await setDisplayName(next)
      setMe((prev) => (prev ? { ...prev, displayName: next } : prev))
      setJustSaved(true)
      setTimeout(() => setJustSaved(false), 2000)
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
      <PageHeader
        back={<BackButton fallback="/browse" />}
        title="You"
        subtitle="Your runs, your streaks, and what you are owed."
        right={
          me?.x ? <Avatar src={me.x.avatarUrl} name={me.x.name ?? me.x.handle} size={44} /> : null
        }
      />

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
              className="block-outlined bg-surface text-text placeholder:text-faint min-h-[48px] flex-1 rounded-full px-4 text-[15px]"
            />
            <Button
              className="w-auto px-5"
              variant="ghost"
              onClick={saveName}
              disabled={savingName || !name.trim() || !nameChanged}
            >
              {savingName ? 'Saving' : justSaved && !nameChanged ? 'Saved' : 'Save'}
            </Button>
          </div>
        </Card>

        <ConnectX x={me?.x ?? null} status={searchParams.get('x') ?? undefined} />

        {/* Only once the profile has loaded, so the control never shows the
            wrong network for a moment and invites a tap that undoes itself. */}
        {me ? <NetworkSwitch current={me.network} /> : null}

        <Card>
          <div className="flex items-center justify-between gap-3">
            <Label>Nimiq wallet</Label>
            {wallet ? (
              <Pill tone={wallet.verified ? 'sage' : 'warn'}>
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
              {/* Renders nothing on mainnet; it gates itself. */}
              <FaucetButton network={me?.network ?? "test"} />
            </>
          ) : (
            // Inside Nimiq Pay the button needs a line of context above it.
            // Outside, the block below carries its own, and stacking both said
            // the same thing twice in two adjacent paragraphs.
            insideNimiqPay ? (
              <>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">
                  You only need a wallet for staked challenges, entry fees, and payouts. Free
                  challenges work without one.
                </p>
                <div className="mt-4">
                  <Button onClick={connectWallet} disabled={connecting}>
                    {connecting ? 'Connecting…' : 'Connect Nimiq wallet'}
                  </Button>
                </div>
              </>
            ) : (
              <div className="mt-3">
                <OpenInNimiqPay reason="Entry fees leave your wallet and winnings come back to it, and it lives in Nimiq Pay rather than in this browser. Free challenges work without one." />
              </div>
            )
          )}
        </Card>

        {owedTotal > 0n ? (
          <Card className="border-sage/40 bg-sage/5">
            <Label>Owed to you</Label>
            <div className="text-sage mt-1 font-mono text-[22px]">{lunaToNim(owedTotal)} NIM</div>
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
            {/* The numbers are the reward, so they get the colour. Walking the
                ramp rather than picking four tones at random keeps the row
                reading as one object. */}
            {me.totals ? (
              <div className="grid grid-cols-4 gap-2">
                <ToneStat label="XP" value={String(me.totals.xp)} tone={MOSS} />
                <ToneStat label="Runs" value={String(me.totals.challenges)} tone={SAGE_TINT} />
                <ToneStat label="Done" value={String(me.totals.finished)} tone={MEADOW} />
                <ToneStat label="Best" value={String(me.totals.bestStreak)} tone={BONE} />
              </div>
            ) : null}

            <section>
              <h2 className="display pb-3 text-[17px] text-text">Badges</h2>
              <div className="flex flex-wrap gap-2">
                {me.badges.map((b) =>
                  // An earned badge is filled and an unearned one is an empty
                  // outline, so the wall reads at a glance instead of needing
                  // the colours compared.
                  b.earned ? (
                    <span
                      key={b.id}
                      className={`label text-ink rounded-full px-3 py-1.5 ${SAGE_TINT}`}
                    >
                      {b.label}
                    </span>
                  ) : (
                    <Pill key={b.id} tone="neutral">
                      {b.label}
                    </Pill>
                  ),
                )}
              </div>
            </section>

            <section>
              <h2 className="display pb-3 text-[17px] text-text">Your challenges</h2>
              {me.runs.length === 0 ? (
                <Empty
                  title="You have not joined anything yet"
                  body="Find a challenge worth committing to. You can start with a free one."
                  action={
                    <Link href="/browse">
                      <Button>Browse challenges</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="flex flex-col gap-3">
                  {me.runs.map((run, i) => (
                    <Link
                      key={run.slug}
                      href={`/c/${run.slug}`}
                      className={`block-flat lift text-ink block p-4 ${toneAt(i)}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Label className="text-ink/60">
                            {CATEGORY_LABEL[run.category] ?? run.category}
                          </Label>
                          <h3 className="display text-ink mt-1 text-[16px] leading-snug">
                            {run.title}
                          </h3>
                        </div>
                        <RunStatus run={run} />
                      </div>

                      <div className="mt-3">
                        <StreakGrid
                          durationDays={run.durationDays}
                          checkinDays={run.checkinDays}
                          todayIndex={run.todayIndex}
                          onTone
                        />
                      </div>

                      <div className="border-ink/15 mt-3 flex gap-5 border-t pt-3">
                        <ToneStat label="Streak" value={String(run.currentStreak)} bare />
                        <ToneStat
                          label="Progress"
                          value={`${run.checkinCount}/${run.targetCheckins}`}
                          bare
                        />
                        {BigInt(run.stakeLuna) > 0n ? (
                          <ToneStat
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
                    </Link>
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

/**
 * The one status chip on a run card.
 *
 * Ink for anything good, because sage on apricot is unreadable and ink is the
 * strongest thing available on every card colour. Missed keeps danger, since it
 * is the one state that has to stop the eye.
 */
function RunStatus({ run }: { run: Run }) {
  const [text, className] = run.completed
    ? ['Done', 'bg-ink text-bone']
    : run.hasEnded
      ? ['Missed', 'bg-danger text-bone']
      : run.checkedInToday
        ? ['Today done', 'bg-ink text-bone']
        : ['Today open', 'bg-bone text-ink']

  return (
    <span className={`label shrink-0 rounded-full px-2.5 py-1 ${className}`}>{text}</span>
  )
}

/** A stat rendered in ink, for the warm tiles and cards. */
function ToneStat({
  label,
  value,
  tone,
  bare,
}: {
  label: string
  value: string
  tone?: string
  bare?: boolean
}) {
  const content = (
    <>
      <Label className="text-ink/60">{label}</Label>
      <div className="text-ink mt-1 font-mono text-[15px]">{value}</div>
    </>
  )
  if (bare) return <div>{content}</div>
  return <div className={`block-flat px-3 py-3 ${tone}`}>{content}</div>
}
