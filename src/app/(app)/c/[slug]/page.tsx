import { notFound } from 'next/navigation'
import { Avatar } from '@/components/avatar'
import { BackButton } from '@/components/back-button'
import { CategoryArt } from '@/components/category-art'
import { ChallengeActions } from '@/components/challenge-actions'
import { HostSettlement } from '@/components/host-settlement'
import { ShareRow } from '@/components/share-row'
import { StreakGrid } from '@/components/streak-grid'
import { Card, Empty, Identifier, Label, Pill } from '@/components/ui'
import { getChallengeDetail } from '@/lib/domain/challenges'
import { lunaToNim } from '@/lib/scoring'
import { readSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

const CATEGORY_LABEL: Record<string, string> = {
  fitness: 'Fitness',
  learning: 'Learning',
  finance: 'Finance',
  wellness: 'Wellness',
  productivity: 'Productivity',
}

const RULE_LABEL: Record<string, string> = {
  equal_split: 'Everyone who finishes splits the pot equally',
  top_streak: 'Finishers share the pot weighted by their longest streak',
}

export default async function ChallengePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const session = await readSession()
  const detail = await getChallengeDetail(slug, session?.userId ?? null)
  if (!detail) notFound()

  const { challenge, leaderboard, you } = detail
  const staked = BigInt(challenge.stakeLuna) > 0n
  const pot = BigInt(challenge.potLuna)
  const isHost = session?.userId === challenge.hostUserId

  return (
    // A reading measure on wide screens rather than the full 1240px grid. This
    // page is a column of prose, numbers and a leaderboard, and stretching it
    // to the window edge would make every line too long to scan.
    <main className="mx-auto w-full flex-1 lg:max-w-[860px] lg:pt-8">
      <div className="px-5 pt-5">
        <BackButton fallback="/browse" />
      </div>

      <div className="px-5 pt-4">
        <CategoryArt category={challenge.category} />
      </div>

      <header className="px-5 pt-5 pb-5">
        <div className="flex items-center gap-2">
          <Pill>{CATEGORY_LABEL[challenge.category] ?? challenge.category}</Pill>
          {staked ? (
            <Pill tone="sage">{lunaToNim(challenge.stakeLuna)} NIM to enter</Pill>
          ) : (
            <Pill>Free</Pill>
          )}
          {challenge.hasEnded ? <Pill tone="warn">Ended</Pill> : null}
        </div>
        <h1 className="display mt-3 text-[24px] leading-tight text-text">{challenge.title}</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{challenge.description}</p>
      </header>

      <section className="grid grid-cols-3 gap-2 px-5 pb-5">
        <Metric label="In" value={String(challenge.participantCount)} />
        <Metric label="Target" value={`${challenge.targetCheckins} of ${challenge.durationDays}`} />
        <Metric
          label="Pot"
          value={pot > 0n ? `${lunaToNim(pot)} NIM` : staked ? '0 NIM' : '—'}
          accent={pot > 0n}
        />
      </section>

      {staked ? (
        <section className="px-5 pb-5">
          <Card className="border-line-bright">
            <Label>How the money works</Label>
            {/*
              The honest version, stated up front rather than buried. Nimiq has
              no general smart contracts, so there is no escrow to hide behind.
              Saying so is better than implying a guarantee that does not exist.
            */}
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Rezulv never holds your money and has no keys. Entry fees go straight to the host&apos;s
              own Nimiq address, and the host pays the winners from it. Every stake and every payout
              below is read back off the chain, so you can see exactly what has been paid and what
              has not.
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              {RULE_LABEL[challenge.payoutRule]}. Only check-ins decide it. There is no element of
              chance.
            </p>
            {challenge.hostAddress ? (
              <div className="mt-3">
                <Label>Host address</Label>
                <Identifier value={challenge.hostAddress} className="mt-1 block" />
              </div>
            ) : null}
          </Card>
        </section>
      ) : null}

      <section className="px-5 pb-6">
        <ChallengeActions detail={detail} />
      </section>

      {you?.joined ? (
        <section className="px-5 pb-6">
          <div className="flex items-baseline justify-between pb-3">
            <h2 className="display text-[17px] text-text">Your run</h2>
            <span className="text-sage font-mono text-[13px]">
              {you.currentStreak} day streak
            </span>
          </div>
          <Card>
            <StreakGrid
              durationDays={challenge.durationDays}
              checkinDays={you.checkinDays}
              todayIndex={challenge.todayIndex}
            />
            <div className="border-line mt-4 flex gap-5 border-t pt-3">
              <Metric label="Done" value={`${you.checkinDays.length}`} bare />
              <Metric label="Best" value={`${you.bestStreak}`} bare />
              <Metric
                label="To target"
                value={`${Math.max(0, challenge.targetCheckins - you.checkinDays.length)}`}
                bare
              />
            </div>
          </Card>
        </section>
      ) : null}

      <section className="px-5 pb-6">
        <h2 className="display pb-3 text-[17px] text-text">Leaderboard</h2>
        {leaderboard.length === 0 ? (
          <Empty
            title="Nobody has joined yet"
            body="Be the first in. The leaderboard fills up as people start checking in."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {leaderboard.map((row) => (
              <div
                key={row.userId}
                className={`flex items-center gap-3 rounded-[12px] border px-4 py-3 ${
                  row.isYou ? 'border-sage/40 bg-sage/5' : 'border-line bg-surface'
                }`}
              >
                <span className="w-6 shrink-0 font-mono text-[13px] text-faint">{row.rank}</span>
                <Avatar src={row.xAvatarUrl} name={row.displayName} size={30} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] text-text">
                    {row.displayName ?? (row.isYou ? 'You' : 'Anonymous')}
                    {row.isYou && row.displayName ? ' (you)' : ''}
                  </div>
                  {/* The handle when there is one, because it is a real identity
                      and more use than a truncated address. The address stays
                      when there is not, since it is the only other thing that
                      distinguishes one anonymous runner from another. */}
                  {row.xHandle ? (
                    <span className="identifier text-muted">@{row.xHandle}</span>
                  ) : row.address ? (
                    <Identifier value={row.address} truncate />
                  ) : null}
                </div>
                <div className="text-right">
                  <div className="font-mono text-[13px] text-text">{row.checkinCount}</div>
                  <Label>check-ins</Label>
                </div>
                {row.completed ? <Pill tone="sage">Done</Pill> : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {detail.payouts.length > 0 && !isHost ? (
        <section className="px-5 pb-6">
          <h2 className="display pb-3 text-[17px] text-text">Payouts</h2>
          <div className="flex flex-col gap-2">
            {detail.payouts.map((p) => (
              <Card key={p.id}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Label>{p.displayName ?? 'Winner'}</Label>
                    <Identifier value={p.toAddress} truncate className="mt-1 block" />
                  </div>
                  <div className="text-right">
                    <div className="text-sage font-mono text-[15px]">
                      {lunaToNim(p.amountLuna)} NIM
                    </div>
                    <Pill tone={p.status === 'confirmed' ? 'sage' : 'warn'} className="mt-1">
                      {p.status === 'confirmed' ? 'Paid' : 'Owed'}
                    </Pill>
                  </div>
                </div>
                {p.txHash ? (
                  <div className="mt-3">
                    <Label>Transaction</Label>
                    <Identifier value={p.txHash} truncate className="mt-1 block" />
                  </div>
                ) : null}
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {isHost ? <HostSettlement detail={detail} /> : null}

      <ShareRow slug={challenge.slug} title={challenge.title} />
    </main>
  )
}

function Metric({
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
      <div className={`mt-1 font-mono text-[15px] ${accent ? 'text-sage' : 'text-text'}`}>
        {value}
      </div>
    </>
  )
  if (bare) return <div>{content}</div>
  return <div className="border-line bg-surface rounded-[12px] border px-3 py-3">{content}</div>
}
