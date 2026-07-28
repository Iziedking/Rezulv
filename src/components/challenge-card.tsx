import Link from 'next/link'
import { lunaToNim } from '@/lib/scoring'
import type { ChallengeView } from '@/lib/domain/challenges'
import { CATEGORY_LABEL, toneAt } from './tones'

function daysLeft(endsAt: Date): number {
  return Math.max(0, Math.ceil((endsAt.getTime() - Date.now()) / 86_400_000))
}

/**
 * A challenge card that shows the challenge rather than describing it.
 *
 * The previous version was a title, two lines of prose and four small numbers,
 * which made a feed of six read as a list of paragraphs. The shape of a
 * challenge is the thing worth seeing at a glance: how long it runs, how far
 * through it is, how many check-ins finish it, and whether money is on it. All
 * four are visual now.
 *
 * The day strip is the streak grid's idea drawn small: one bar per day, filled
 * up to today, with the target marked taller. Someone scanning the feed can
 * tell a fortnight sprint from a three week grind without reading a word.
 */
export function ChallengeCard({ challenge, index }: { challenge: ChallengeView; index: number }) {
  const staked = BigInt(challenge.stakeLuna) > 0n
  const pot = BigInt(challenge.potLuna)
  const left = daysLeft(challenge.endsAt)
  const tone = toneAt(index)

  const elapsed = Math.max(0, challenge.durationDays - left)
  const status = challenge.hasEnded
    ? challenge.status === 'settled'
      ? 'Settled'
      : 'Ended'
    : challenge.hasStarted
      ? `${left} days left`
      : 'Starts soon'

  return (
    <Link
      href={`/c/${challenge.slug}`}
      className={`block-flat lift text-ink flex h-full flex-col p-4 ${tone}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="label text-ink/60">
          {CATEGORY_LABEL[challenge.category] ?? challenge.category}
        </span>
        {/* Money is a navy chip on every card colour, because with the page
            white and the cards pale, contrast carries the signal, not hue. */}
        {staked ? (
          <span className="label bg-ink text-bone rounded-full px-2.5 py-1">
            {lunaToNim(challenge.stakeLuna)} NIM
          </span>
        ) : (
          <span className="label bg-ink/10 text-ink rounded-full px-2.5 py-1">Free</span>
        )}
      </div>

      <h2 className="display text-ink mt-2.5 text-[19px] leading-snug">{challenge.title}</h2>

      <div className="mt-4 mb-4">
        <DayStrip
          days={challenge.durationDays}
          elapsed={elapsed}
          target={challenge.targetCheckins}
        />
      </div>

      <div className="mt-auto flex items-end justify-between gap-3">
        <People count={challenge.participantCount} />
        <div className="text-right">
          {pot > 0n ? (
            <p className="display text-ink text-[18px] leading-none">{lunaToNim(pot)} NIM</p>
          ) : (
            <p className="display text-ink text-[18px] leading-none">
              {challenge.targetCheckins}
              <span className="text-ink/45">/{challenge.durationDays}</span>
            </p>
          )}
          <p className="label text-ink/55 mt-1.5">{pot > 0n ? 'in the pot' : 'to finish'}</p>
        </div>
      </div>

      <p className="label text-ink/50 border-ink/15 mt-3 border-t pt-2.5">{status}</p>
    </Link>
  )
}

/**
 * One bar per day. Filled bars are days gone, the taller bar is the target, the
 * rest are still to come.
 *
 * Capped at 21 bars: past that they are too thin to read as anything, and a
 * challenge that long is better described by its numbers than by its ticks.
 */
function DayStrip({ days, elapsed, target }: { days: number; elapsed: number; target: number }) {
  const shown = Math.min(days, 21)
  const scale = shown / days
  const goneCount = Math.round(elapsed * scale)
  const targetIndex = Math.min(shown - 1, Math.max(0, Math.round(target * scale) - 1))

  return (
    <div className="flex items-end gap-[3px]" aria-hidden>
      {Array.from({ length: shown }, (_, i) => {
        const gone = i < goneCount
        const isTarget = i === targetIndex
        return (
          <span
            key={i}
            className={[
              'flex-1 rounded-[2px]',
              isTarget ? 'h-4' : 'h-2.5',
              gone ? 'bg-ink/75' : isTarget ? 'bg-ink/35' : 'bg-ink/15',
            ].join(' ')}
          />
        )
      })}
    </div>
  )
}

/** Presence as dots, which reads faster than a number nobody looks at. */
function People({ count }: { count: number }) {
  const dots = Math.min(count, 5)
  return (
    <div className="flex items-center gap-2">
      <div className="flex -space-x-1.5">
        {count === 0 ? (
          <span className="border-ink/30 h-4 w-4 rounded-full border border-dashed" />
        ) : (
          Array.from({ length: dots }, (_, i) => (
            <span key={i} className="bg-ink/65 h-4 w-4 rounded-full" />
          ))
        )}
      </div>
      <span className="label text-ink/55">{count === 0 ? 'Be first' : `${count} in`}</span>
    </div>
  )
}
