import Link from 'next/link'
import { ChallengeCard } from '@/components/challenge-card'
import { Logo } from '@/components/logo'
import { NetworkBadge } from '@/components/network-badge'
import { Button, Empty, Label } from '@/components/ui'
import { CATEGORIES, listChallenges } from '@/lib/domain/challenges'
import { lunaToNim } from '@/lib/scoring'

export const dynamic = 'force-dynamic'

const CATEGORY_LABEL: Record<string, string> = {
  fitness: 'Fitness',
  learning: 'Learning',
  finance: 'Finance',
  wellness: 'Wellness',
  productivity: 'Productivity',
}

/**
 * The feed. Server rendered and readable with no session and no wallet, which
 * is the whole onboarding argument: look first, commit later.
 */
export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>
}) {
  const { category } = await searchParams
  const active = category && CATEGORIES.includes(category as never) ? category : undefined
  const challenges = await listChallenges({ category: active })

  const open = challenges.filter((c) => !c.hasEnded).length
  const pot = challenges.reduce((sum, c) => sum + BigInt(c.potLuna), 0n)

  return (
    <main className="flex-1">
      {/* Phone header. The wide header below carries the logo itself, so this
          one only shows where TopNav is hidden. */}
      <header className="px-5 pt-6 pb-4 lg:hidden">
        <div className="flex items-start justify-between gap-3">
          <Link href="/" className="text-text" aria-label="Rezulv, home">
            <Logo size="sm" />
          </Link>
          <NetworkBadge />
        </div>
        <h1 className="display text-text mt-4 text-[28px] leading-[1.1]">
          Results, not <span className="text-ember">intentions</span>.
        </h1>
        <p className="text-muted mt-2 max-w-[42ch] text-[14px] leading-relaxed">
          Put money behind a goal. Check in daily. Get paid when you finish.
        </p>
      </header>

      {/* Wide header: an editorial lede with the live numbers beside it. */}
      <section className="hidden lg:block">
        <div className="wrap flex items-end justify-between gap-16 pt-16 pb-12">
          <div>
            <div className="flex items-center gap-3">
              <span className="bg-ember h-2.5 w-6 rounded-full" />
              <span className="label text-muted">Challenge communities with real stakes</span>
            </div>
            <h1 className="display text-text mt-5 text-[76px] leading-[0.94] tracking-[-0.03em]">
              Results, not
              <br />
              <span className="text-ember">intentions</span>.
            </h1>
            <p className="text-muted mt-6 max-w-[52ch] text-[16px] leading-relaxed">
              Put money behind a goal, check in daily, and split the pot with everyone who finishes.
              Outcomes come from check-ins and streak length only, never chance.
            </p>
          </div>

          <dl className="flex shrink-0 gap-12 pb-3">
            <HeroStat label="Open now" value={String(open)} />
            <HeroStat label="Listed" value={String(challenges.length)} />
            <HeroStat label="Confirmed pots" value={`${lunaToNim(pot)} NIM`} accent={pot > 0n} />
          </dl>
        </div>
      </section>

      <div className="wrap">
        <nav className="no-scrollbar flex gap-2 overflow-x-auto pb-4 lg:pb-6">
          <CategoryChip href="/" label="All" active={!active} />
          {CATEGORIES.map((c) => (
            <CategoryChip
              key={c}
              href={`/?category=${c}`}
              label={CATEGORY_LABEL[c]}
              active={active === c}
            />
          ))}
        </nav>

        {/* Columns are tied to lg, not md, because the 560px column cap only
            lifts at lg. Going two-up before that would split 560px into two
            270px cards on a tablet. */}
        <section className="grid grid-cols-1 gap-3 pb-10 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3 xl:pb-20">
          {challenges.length === 0 ? (
            <div className="lg:col-span-2 xl:col-span-3">
              <Empty
                title={active ? `Nothing in ${CATEGORY_LABEL[active]} yet` : 'No challenges yet'}
                body={
                  active
                    ? 'Be the first to host one here, or try another category.'
                    : 'Host the first one. Pick a goal, set a target, decide whether there is money on it.'
                }
                action={
                  <Link href="/new" className="inline-block">
                    <Button>Host a challenge</Button>
                  </Link>
                }
              />
            </div>
          ) : (
            challenges.map((challenge) => (
              <ChallengeCard key={challenge.id} challenge={challenge} />
            ))
          )}
        </section>
      </div>
    </main>
  )
}

function HeroStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div>
      <dt className="label text-faint">{label}</dt>
      <dd
        className={`display mt-2 text-[34px] leading-none ${accent ? 'text-ember' : 'text-text'}`}
      >
        {value}
      </dd>
    </div>
  )
}

function CategoryChip({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      className={`shrink-0 rounded-full border px-3 py-2 transition-colors ${
        active
          ? 'border-ember bg-ember'
          : 'border-line bg-surface active:border-line-bright hover:border-line-bright'
      }`}
    >
      <Label className={active ? 'text-ink' : 'text-muted'}>{label}</Label>
    </Link>
  )
}
