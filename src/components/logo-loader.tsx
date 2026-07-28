import { Mark } from './logo'
import { cx } from './ui'

/**
 * The bouncing mark, used for every wait in the product.
 *
 * The animation is the letter's own gesture: it falls, lands, and goes back up.
 * A generic spinner would say nothing, and waiting is exactly the moment there
 * is nothing else on screen to say it.
 *
 * `role="status"` with a visually hidden message, so a screen reader announces
 * the wait rather than silently sitting on an empty region. Under
 * prefers-reduced-motion the mark simply holds still, which globals.css handles.
 */
export function LogoLoader({
  label,
  className,
  size = 'md',
}: {
  label?: string
  className?: string
  size?: 'sm' | 'md'
}) {
  const dims = size === 'sm' ? { mark: 'h-8 w-8', floor: 'w-7' } : { mark: 'h-12 w-12', floor: 'w-10' }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cx('flex flex-col items-center justify-center gap-5 py-16', className)}
    >
      <div className="flex flex-col items-center">
        <Mark className={cx('text-text animate-mark-bounce', dims.mark)} />
        <span
          className={cx('bg-ember animate-mark-floor mt-3 block h-[3px] rounded-full', dims.floor)}
        />
      </div>
      {label ? <span className="label text-faint">{label}</span> : null}
      <span className="sr-only">Loading</span>
    </div>
  )
}

/** Fills the viewport, for a route that has nothing on screen yet. */
export function PageLoader({ label }: { label?: string }) {
  return (
    <main className="flex flex-1 items-center justify-center">
      <LogoLoader label={label} />
    </main>
  )
}
