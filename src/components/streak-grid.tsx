import { cx } from './ui'

/**
 * The whole challenge at a glance: one cell per day.
 *
 * Filled means a check-in landed. Outlined means today, still open. Red means a
 * day inside the window that was missed, and it is the only place in the
 * product besides errors where red appears, so a broken run is unmistakable.
 *
 * `onTone` switches the whole scale to ink for the warm category cards. Ember
 * on apricot is invisible and the dark hairline borders vanish entirely, so the
 * grid inverts rather than trying to survive both backgrounds with one palette.
 * The meaning of each state is identical either way.
 */
export function StreakGrid({
  durationDays,
  checkinDays,
  todayIndex,
  onTone,
}: {
  durationDays: number
  checkinDays: number[]
  todayIndex: number | null
  onTone?: boolean
}) {
  const done = new Set(checkinDays)

  return (
    <div className="flex flex-wrap gap-1.5" role="list" aria-label="Daily check-ins">
      {Array.from({ length: durationDays }, (_, day) => {
        const checked = done.has(day)
        const isToday = todayIndex === day
        // Only days that have actually passed can be missed. Future days are
        // simply not done yet, which is not the same thing.
        const missed = !checked && todayIndex !== null && day < todayIndex

        return (
          <span
            key={day}
            role="listitem"
            aria-label={`Day ${day + 1}: ${checked ? 'done' : missed ? 'missed' : isToday ? 'today' : 'upcoming'}`}
            className={cx(
              'h-6 w-6 rounded-[5px] border text-center font-mono text-[9px] leading-[22px]',
              onTone
                ? cx(
                    checked && 'border-ink bg-ink text-ember',
                    !checked && isToday && 'border-ink text-ink',
                    !checked && missed && 'border-danger bg-danger text-ink',
                    !checked && !isToday && !missed && 'border-ink/30 text-ink/50',
                  )
                : cx(
                    checked && 'border-ember bg-ember text-ink',
                    !checked && isToday && 'border-ember text-ember',
                    !checked && missed && 'border-danger/40 bg-danger/10 text-danger/70',
                    !checked && !isToday && !missed && 'border-line text-faint',
                  ),
            )}
          >
            {day + 1}
          </span>
        )
      })}
    </div>
  )
}
