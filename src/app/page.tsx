import Link from 'next/link'
import { ChallengeCard } from '@/components/challenge-card'
import { NetworkBadge } from '@/components/network-badge'
import { Button, Empty, Label } from '@/components/ui'
import { CATEGORIES, listChallenges } from '@/lib/domain/challenges'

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

  return (
    <main className="flex-1">
      <header className="px-5 pt-6 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="display text-acid text-[13px] tracking-[0.2em] uppercase">Rezulv</div>
            <h1 className="display mt-1 text-[27px] leading-tight text-text">
              Results, not intentions.
            </h1>
          </div>
          <NetworkBadge />
        </div>
        <p className="mt-2 max-w-[42ch] text-[14px] leading-relaxed text-muted">
          Put money behind a goal. Check in daily. Get paid when you finish.
        </p>
      </header>

      <nav className="no-scrollbar flex gap-2 overflow-x-auto px-5 pb-4">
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

      <section className="flex flex-col gap-3 px-5 pb-8">
        {challenges.length === 0 ? (
          <Empty
            title={active ? `Nothing in ${CATEGORY_LABEL[active]} yet` : 'No challenges yet'}
            body={
              active
                ? 'Be the first to host one here, or try another category.'
                : 'Host the first one. Pick a goal, set a target, decide whether there is money on it.'
            }
            action={
              <Link href="/new">
                <Button>Host a challenge</Button>
              </Link>
            }
          />
        ) : (
          challenges.map((challenge) => <ChallengeCard key={challenge.id} challenge={challenge} />)
        )}
      </section>
    </main>
  )
}

function CategoryChip({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      className={`shrink-0 rounded-full border px-3 py-2 transition-colors ${
        active
          ? 'border-acid bg-acid'
          : 'border-line bg-surface active:border-line-bright'
      }`}
    >
      <Label className={active ? 'text-ink' : 'text-muted'}>{label}</Label>
    </Link>
  )
}
