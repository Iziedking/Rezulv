import Image from 'next/image'
import { cx } from './ui'

/**
 * Who someone is, at whatever size the layout has room for.
 *
 * Falls back to an initial on a flat disc rather than a generic silhouette. Most
 * people will not have connected X, and a row of identical grey person icons
 * says less than a row of different letters.
 *
 * The image is unoptimised on purpose. These are already small square crops on
 * X's CDN, and routing them through the optimiser would add a round trip per
 * face on a leaderboard to save almost nothing.
 */
export function Avatar({
  src,
  name,
  size = 24,
  className,
}: {
  src?: string | null
  name?: string | null
  size?: number
  className?: string
}) {
  const initial = (name ?? '').trim().charAt(0).toUpperCase()

  return (
    <span
      className={cx(
        'bg-ink/10 text-ink/70 relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full',
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {src ? (
        <Image src={src} alt="" width={size} height={size} unoptimized className="object-cover" />
      ) : (
        <span className="display leading-none" style={{ fontSize: Math.round(size * 0.45) }}>
          {initial || '·'}
        </span>
      )}
    </span>
  )
}

/** Overlapping faces, for "who is in this challenge" at a glance. */
export function AvatarStack({
  people,
  max = 5,
  size = 22,
}: {
  people: Array<{ avatarUrl?: string | null; name?: string | null }>
  max?: number
  size?: number
}) {
  const shown = people.slice(0, max)

  return (
    <div className="flex -space-x-1.5">
      {shown.map((person, i) => (
        <Avatar
          key={i}
          src={person.avatarUrl}
          name={person.name}
          size={size}
          className="ring-1 ring-black/5"
        />
      ))}
    </div>
  )
}
