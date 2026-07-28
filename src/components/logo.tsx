import { cx } from './ui'

/**
 * Acid is tuned for ink. On a light surface it drops to roughly 1.2:1 and the
 * check all but disappears, so light artwork uses the darker mix instead. Both
 * live here rather than in each caller, so nobody has to remember the rule.
 */
export const ACID = '#c8ff00'
export const ACID_ON_LIGHT = '#a4d000'

/**
 * The Rezulv mark.
 *
 * A rounded square, which is the day cell from the streak grid, holding a check
 * in acid. The check is deliberately the same shape as the `v` that ends the
 * wordmark, so the emblem and the logotype are the same idea drawn twice: the
 * day you showed up.
 *
 * The ring takes `currentColor` so the mark inherits whatever it sits on. The
 * check keeps its accent at every size, because dropping it would leave a
 * generic tick in a box.
 */
export function Mark({
  className,
  title,
  accent = ACID,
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
      <rect
        x="7"
        y="7"
        width="86"
        height="86"
        rx="25"
        fill="none"
        stroke="currentColor"
        strokeWidth="6.5"
      />
      <path
        d="M31.5 51 L44 63.5 L68.5 35"
        fill="none"
        stroke={accent}
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * Mark plus logotype. `rezul` in the inherited colour, the final `v` in the
 * accent, rhyming with the check inside the mark.
 */
export function Logo({
  className,
  size = 'md',
  markOnly,
  accent = ACID,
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
