import Link from 'next/link'
import { lunaToNim } from '@/lib/scoring'
import type { ChallengeView } from '@/lib/domain/challenges'
import { CATEGORY_LABEL, toneFor } from './tones'
import { Label } from './ui'

function daysLeft(endsAt: Date): number {
  return Math.max(0, Math.ceil((endsAt.getTime() - Date.now()) / 86_400_000))
}

export function ChallengeCard({ challenge }: { challenge: ChallengeView }) {
  const staked = BigInt(challenge.stakeLuna) > 0n
  const pot = BigInt(challenge.potLuna)
  const left = daysLeft(challenge.endsAt)
  const tone = toneFor(challenge.category)

  return (
    <Link
      href={`/c/${challenge.slug}`}
      className={`text-ink flex h-full flex-col rounded-[14px] p-4 transition-transform duration-100 hover:-translate-y-0.5 ${tone}`}
    >
      <div className="flex items-center justify-between gap-3">
        <Label className="text-ink/60">
          {CATEGORY_LABEL[challenge.category] ?? challenge.category}
        </Label>
        {/*
          The money chip is an ink pill with ember text, not an ember pill.
          Ember on lime or on gold is unreadable, and ink reads as "this one
          costs something" on every card colour without needing five variants.
        */}
        {staked ? (
          <span className="label bg-ink text-ember rounded-full px-2 py-1">
            {lunaToNim(challenge.stakeLuna)} NIM
          </span>
        ) : (
          <span className="label border-ink/30 text-ink/75 rounded-full border px-2 py-1">Free</span>
        )}
      </div>

      <h2 className="display text-ink mt-3 text-[18px] leading-snug">{challenge.title}</h2>
      <p className="text-ink/70 mt-1.5 mb-4 line-clamp-2 text-[14px] leading-relaxed">
        {challenge.description}
      </p>

      <div className="border-ink/15 mt-auto flex items-center gap-4 border-t pt-3">
        <Stat label="In" value={String(challenge.participantCount)} />
        <Stat label="Target" value={`${challenge.targetCheckins}/${challenge.durationDays}d`} />
        {/* Only shown once real money is actually confirmed on chain. An
            unconfirmed stake is not a pot and is not counted here. */}
        {pot > 0n ? <Stat label="Pot" value={`${lunaToNim(pot)} NIM`} /> : null}
        <div className="ml-auto">
          <Stat
            label={challenge.hasEnded ? 'Status' : 'Left'}
            value={
              challenge.hasEnded
                ? challenge.status === 'settled'
                  ? 'Settled'
                  : 'Ended'
                : challenge.hasStarted
                  ? `${left}d`
                  : 'Soon'
            }
          />
        </div>
      </div>
    </Link>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Label className="text-ink/60">{label}</Label>
      <div className="text-ink mt-0.5 font-mono text-[13px]">{value}</div>
    </div>
  )
}
