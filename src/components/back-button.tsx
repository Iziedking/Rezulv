'use client'

import { useRouter } from 'next/navigation'

/**
 * Back to wherever you actually came from.
 *
 * A fixed "back to browse" link is wrong on a challenge page reached from your
 * profile: it sends you somewhere you have never been. This uses real history
 * when there is any, so leaving a page returns you to the one that sent you.
 *
 * The fallback matters as much as the main path. Someone opening a shared
 * challenge link has no history to go back to, and calling `back()` would leave
 * them on the same page wondering why nothing happened, or take them out of the
 * app entirely. In that case it navigates to `fallback` instead.
 *
 * It always renders as a real link to the fallback and intercepts the click,
 * rather than deciding what kind of element to be after mount. That way it
 * works with JavaScript disabled, never shifts the layout, and reads history at
 * the moment it is used rather than at the moment it rendered, which is the
 * only time the answer is actually true.
 */
export function BackButton({
  fallback = '/',
  label = 'Back',
}: {
  fallback?: string
  label?: string
}) {
  const router = useRouter()

  const onClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    // A length above 1 means this tab has somewhere of its own to return to. A
    // fresh tab opened on a shared link has a length of exactly 1, and there
    // the plain href is the right behaviour, so the click is left alone.
    if (window.history.length > 1) {
      event.preventDefault()
      router.back()
    }
  }

  const className =
    'lift border-line bg-surface text-muted hover:text-text hover:border-line-bright inline-flex items-center gap-2 rounded-full border py-2 pr-4 pl-3 transition-colors'

  const inner = (
    <>
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden>
        <path
          d="M10 2 4 8l6 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="label">{label}</span>
    </>
  )

  return (
    <a href={fallback} onClick={onClick} className={className}>
      {inner}
    </a>
  )
}
