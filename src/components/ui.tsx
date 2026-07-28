import Link from 'next/link'
import type { ReactNode } from 'react'

/** Shared primitives. Deliberately small: no component library, no glass, no gradients. */

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

export function Card({
  children,
  className,
  href,
}: {
  children: ReactNode
  className?: string
  href?: string
}) {
  const base = cx(
    'block-outlined bg-surface block p-4',
    href && 'lift',
    className,
  )
  return href ? (
    <Link href={href} className={base}>
      {children}
    </Link>
  ) : (
    <div className={base}>{children}</div>
  )
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('label text-faint', className)}>{children}</div>
}

/**
 * Anything a user could go and verify on chain renders through here: addresses,
 * hashes, memos. Mono and tracked out, so the form itself signals "this is a
 * real identifier, not a label we made up".
 */
export function Identifier({
  value,
  className,
  truncate,
}: {
  value: string
  className?: string
  truncate?: boolean
}) {
  const shown =
    truncate && value.length > 22 ? `${value.slice(0, 10)}…${value.slice(-8)}` : value
  return (
    <span className={cx('identifier text-muted', className)} title={value}>
      {shown}
    </span>
  )
}

const TONES = {
  neutral: 'bg-surface text-muted',
  sage: 'bg-sage text-ink',
  danger: 'bg-danger text-bone',
  warn: 'bg-warn text-ink',
} as const

export function Pill({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: keyof typeof TONES
  className?: string
}) {
  return (
    <span
      className={cx(
        'label inline-flex items-center gap-1 rounded-full px-2.5 py-1',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Button({
  children,
  variant = 'primary',
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'danger'
}) {
  const styles = {
    primary: 'bg-sage text-ink disabled:bg-surface-2 disabled:text-faint',
    ghost: 'bg-surface text-text disabled:text-faint',
    danger: 'bg-danger text-bone',
  }[variant]

  return (
    <button
      {...rest}
      className={cx(
        // Disabled loses the shadow and the hover entirely: a button that still
        // looks liftable but does nothing is worse than one that looks inert.
        'lift inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold disabled:cursor-not-allowed',
        
        styles,
        className,
      )}
    >
      {children}
    </button>
  )
}

/**
 * Empty states always carry one action. A dead end with nothing to press is
 * where a demo stalls.
 */
export function Empty({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-[18px] border-2 border-dashed border-line-bright px-5 py-10 text-center">
      <p className="display text-[17px] text-text">{title}</p>
      <p className="mx-auto mt-2 max-w-[36ch] text-[14px] leading-relaxed text-muted">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

/** Failure states name what broke, rather than showing a spinner forever. */
export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[14px] bg-danger px-4 py-3 text-[14px] leading-relaxed text-bone">
      {children}
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  right,
  back,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
  back?: ReactNode
}) {
  return (
    <header className="px-5 pt-5 pb-4">
      {back ? <div className="mb-4">{back}</div> : null}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="display text-[26px] leading-tight text-text">{title}</h1>
          {subtitle ? <p className="mt-1 text-[14px] text-muted">{subtitle}</p> : null}
        </div>
        {right}
      </div>
    </header>
  )
}
