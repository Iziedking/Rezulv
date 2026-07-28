import { cx } from './ui'

/**
 * Sage is mixed for paper, which is where the app now lives. On a dark surface
 * it goes muddy and needs lifting, so the app icon and any inverted artwork use
 * the brighter mix. Both live here rather than in each caller, so nobody has to
 * remember the rule.
 */
export const SAGE = 'var(--color-sage)'
export const SKY_ON_DARK = '#b9d89b'

/**
 * The Rezulv mark: an R whose leg does not stop.
 *
 * The stem and bowl are drawn as one closed path with the counter punched out,
 * so the letter reads as a single cut shape rather than parts assembled. The
 * leg is separate and in sage, and instead of planting on the baseline the way
 * an R's leg normally does, it kicks back up past the bowl.
 *
 * That upstroke is the whole product in one gesture. Everything else in Rezulv
 * is about the difference between stopping and carrying on, so the letter does
 * the same thing: it descends, hits the floor, and goes up anyway.
 *
 * The body takes `currentColor` so the mark inherits whatever it sits on. The
 * leg keeps its accent at every size, because it is the half that means
 * something.
 */
export function Mark({
  className,
  title,
  accent = SAGE,
}: {
  className?: string
  title?: string
  accent?: string
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <g transform="translate(-4.5 3.5)">
        {/* Stem and bowl as one cut shape, counter punched out by evenodd. */}
        <path
          d="M14 10 H46 A21 21 0 0 1 46 52 H28 V76 H14 Z M28 24 H46 A7 7 0 0 1 46 38 H28 Z"
          fill="currentColor"
          fillRule="evenodd"
        />
        {/* The leg, in the letter's own colour, so the R is complete and legible
            on its own before the accent does anything. */}
        <path
          d="M40 50 L60 76"
          fill="none"
          stroke="currentColor"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {/* The same stroke carrying on past where a leg would stop. Same width,
            same round cap, so it reads as one movement that changes colour at
            the floor rather than as a second mark laid on top. */}
        <path
          d="M60 76 L88 34"
          fill="none"
          stroke={accent}
          strokeWidth="14"
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}

/**
 * Mark plus logotype. `rezul` in the inherited colour, the final `v` in the
 * accent, so the wordmark ends on the same upstroke the mark ends on.
 */
export function Logo({
  className,
  size = 'md',
  markOnly,
  accent = SAGE,
}: {
  className?: string
  size?: 'sm' | 'md' | 'lg'
  markOnly?: boolean
  accent?: string
}) {
  const dims = {
    sm: { mark: 'h-6 w-6', text: 'text-[17px]', gap: 'gap-2' },
    md: { mark: 'h-8 w-8', text: 'text-[22px]', gap: 'gap-2.5' },
    lg: { mark: 'h-12 w-12', text: 'text-[34px]', gap: 'gap-3.5' },
  }[size]

  return (
    <span className={cx('inline-flex items-center', dims.gap, className)}>
      <Mark className={dims.mark} title={markOnly ? 'Rezulv' : undefined} accent={accent} />
      {markOnly ? null : (
        <span className={cx('display leading-none tracking-[-0.03em]', dims.text)}>
          rezul<span style={{ color: accent }}>v</span>
        </span>
      )}
    </span>
  )
}
