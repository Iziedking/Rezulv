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
    'block rounded-[14px] border border-line bg-surface p-4 transition-colors',
    href && 'active:border-line-bright hover:border-line-bright',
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
  neutral: 'border-line bg-surface-2 text-muted',
  ember: 'border-ember/40 bg-ember/10 text-ember',
  danger: 'border-danger/40 bg-danger/10 text-danger',
  warn: 'border-warn/40 bg-warn/10 text-warn',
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
        'label inline-flex items-center gap-1 rounded-full border px-2 py-1',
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
    primary: 'bg-ember text-ink font-semibold active:bg-ember-dim disabled:bg-line disabled:text-faint',
    ghost:
      'border border-line bg-transparent text-text active:bg-surface-2 disabled:text-faint disabled:border-line',
    danger: 'border border-danger/50 bg-danger/10 text-danger active:bg-danger/20',
  }[variant]

  return (
    <button
      {...rest}
      className={cx(
        'inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[12px] px-4 text-[15px] transition-colors disabled:cursor-not-allowed',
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
    <div className="rounded-[14px] border border-dashed border-line px-5 py-10 text-center">
      <p className="display text-[17px] text-text">{title}</p>
      <p className="mx-auto mt-2 max-w-[36ch] text-[14px] leading-relaxed text-muted">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

/** Failure states name what broke, rather than showing a spinner forever. */
export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[12px] border border-danger/40 bg-danger/10 px-4 py-3 text-[14px] leading-relaxed text-danger">
      {children}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pending rounded-[10px] bg-surface-2', className)} />
}

export function PageHeader({
  title,
  subtitle,
  right,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
}) {
  return (
    <header className="flex items-start justify-between gap-4 px-5 pt-6 pb-4">
      <div className="min-w-0">
        <h1 className="display text-[26px] leading-tight text-text">{title}</h1>
        {subtitle ? <p className="mt-1 text-[14px] text-muted">{subtitle}</p> : null}
      </div>
      {right}
    </header>
  )
}
