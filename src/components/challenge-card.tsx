import { lunaToNim } from '@/lib/scoring'
import type { ChallengeView } from '@/lib/domain/challenges'
import { Card, Label, Pill } from './ui'

const CATEGORY_LABEL: Record<string, string> = {
  fitness: 'Fitness',
  learning: 'Learning',
  finance: 'Finance',
  wellness: 'Wellness',
  productivity: 'Productivity',
}

function daysLeft(endsAt: Date): number {
  return Math.max(0, Math.ceil((endsAt.getTime() - Date.now()) / 86_400_000))
}

export function ChallengeCard({ challenge }: { challenge: ChallengeView }) {
  const staked = BigInt(challenge.stakeLuna) > 0n
  const pot = BigInt(challenge.potLuna)
  const left = daysLeft(challenge.endsAt)

  return (
    <Card href={`/c/${challenge.slug}`}>
      <div className="flex items-center justify-between gap-3">
        <Label>{CATEGORY_LABEL[challenge.category] ?? challenge.category}</Label>
        {staked ? (
          <Pill tone="acid">{lunaToNim(challenge.stakeLuna)} NIM</Pill>
        ) : (
          <Pill>Free</Pill>
        )}
      </div>

      <h2 className="display mt-3 text-[18px] leading-snug text-text">{challenge.title}</h2>
      <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-muted">
        {challenge.description}
      </p>

      <div className="border-line mt-4 flex items-center gap-4 border-t pt-3">
        <Stat label="In" value={String(challenge.participantCount)} />
        <Stat label="Target" value={`${challenge.targetCheckins}/${challenge.durationDays}d`} />
        {/* Only shown once real money is actually confirmed on chain. An
            unconfirmed stake is not a pot and is not counted here. */}
        {pot > 0n ? <Stat label="Pot" value={`${lunaToNim(pot)} NIM`} accent /> : null}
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
    </Card>
  )
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div>
      <Label>{label}</Label>
      <div
        className={`mt-0.5 font-mono text-[13px] ${accent ? 'text-acid' : 'text-text'}`}
      >
        {value}
      </div>
    </div>
  )
}
