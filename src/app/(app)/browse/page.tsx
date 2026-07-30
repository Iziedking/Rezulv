import Link from 'next/link'
import { ChallengeCard } from '@/components/challenge-card'
import { Logo } from '@/components/logo'
import { NetworkBadge } from '@/components/network-badge'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button, Empty, Label } from '@/components/ui'
import { CATEGORIES, listChallenges } from '@/lib/domain/challenges'
import { viewerNetwork } from '@/lib/nimiq/network'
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
  // Scoped to the chain this visitor is on, so testnet play money and mainnet
  // pots never share a feed.
  const network = await viewerNetwork()
  const challenges = await listChallenges({ category: active, network })

  const open = challenges.filter((c) => !c.hasEnded).length
  const pot = challenges.reduce((sum, c) => sum + BigInt(c.potLuna), 0n)

  return (
    <main className="flex-1">
      {/* Phone header. The wide header below carries the logo itself, so this
          one only shows where TopNav is hidden. */}
      <header className="px-4 pt-4 pb-4 lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="text-text" aria-label="Rezulv, back to the landing page">
            <Logo size="sm" />
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <NetworkBadge />
            <ThemeToggle />
          </div>
        </div>

        {/*
          An ink panel, the same object as the headline tile on the landing
          board. On a phone the headline had been sitting loose on the page
          background at the size a single line allows, which is small, and it
          read as a caption rather than as the top of the app. Two lines inside
          a panel is both louder and calmer: the type can be twice the size
          because it is no longer fighting to fit one line in 375px.
        */}
        <div className="block-flat bg-ink text-bone mt-4 p-5">
          <span className="label text-bone/55">Challenge communities with real stakes</span>
          <h1 className="display mt-3 text-[clamp(30px,9.4vw,42px)] leading-[0.98]">
            Results, not
            <br />
            <span className="text-sage">intentions.</span>
          </h1>
          <p className="text-bone/70 mt-3 text-[14px] leading-relaxed">
            Put money behind a goal. Check in daily. Get paid when you finish.
          </p>
        </div>
      </header>

      {/* Wide header. The headline takes the full measure on its own row and
          the numbers sit under it, because a one-line headline sharing a row
          with a stats block has only about two thirds of the width to work in
          and has to shrink to fit it. */}
      <section className="hidden lg:block">
        <div className="wrap pt-14 pb-10">
          <div className="flex items-center gap-3">
            <span className="bg-sage h-2.5 w-6 rounded-full" />
            <span className="label text-muted">Challenge communities with real stakes</span>
          </div>

          {/* `nowrap` plus a clamp: the type shrinks to fit rather than breaking,
              which is the only way it holds one line at every width. */}
          <h1 className="display text-text mt-5 text-[clamp(30px,6.4vw,88px)] leading-[1.02] whitespace-nowrap">
            Results, not <span className="text-sage">intentions.</span>
          </h1>

          <div className="mt-8 flex items-end justify-between gap-16">
            <p className="text-muted max-w-[52ch] text-[16px] leading-relaxed">
              Put money behind a goal, check in daily, and split the pot with everyone who finishes.
              Outcomes come from check-ins and streak length only, never chance.
            </p>

            <dl className="flex shrink-0 gap-12">
              <HeroStat label="Open now" value={String(open)} />
              <HeroStat label="Listed" value={String(challenges.length)} />
              <HeroStat label="Confirmed pots" value={`${lunaToNim(pot)} NIM`} accent={pot > 0n} />
            </dl>
          </div>
        </div>
      </section>

      <div className="wrap">
        <nav className="no-scrollbar flex gap-2 overflow-x-auto pb-4 lg:pb-6">
          <CategoryChip href="/browse" label="All" active={!active} />
          {CATEGORIES.map((c) => (
            <CategoryChip
              key={c}
              href={`/browse?category=${c}`}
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
            challenges.map((challenge, i) => (
              <ChallengeCard key={challenge.id} challenge={challenge} index={i} />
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
        className={`display mt-2 text-[34px] leading-none ${accent ? 'text-sage' : 'text-text'}`}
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
      className={`lift shrink-0 rounded-full px-3.5 py-2 border ${
        active ? 'bg-sage border-sage' : 'bg-surface border-line hover:border-line-bright'
      }`}
    >
      <Label className={active ? 'text-ink' : 'text-muted'}>{label}</Label>
    </Link>
  )
}
