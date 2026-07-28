import Image from 'next/image'

/**
 * Photographs, cross-fading on a loop.
 *
 * The whole cycle is carried by animation-delay, one slot per photo, so there
 * is no timer, no state and no JavaScript. Each frame holds, fades out as the
 * next fades in, and the sequence repeats. Adding or removing a photo changes
 * the timing automatically, because every value below is derived from the
 * length of the list.
 *
 * Drop files into `public/photos` and list them in PHOTOS. Nothing else needs
 * to change. If the list is empty the tile still renders, as a plain block, so
 * a missing photo never leaves a hole in the board.
 */

/** Each photo holds for this long before the next one takes over. */
const HOLD_SECONDS = 1.5
const FADE_SECONDS = 0.45

/**
 * Photographs only, deliberately.
 *
 * `public/picx` also holds four flat vector illustrations. They are good
 * artwork, but they are a different visual language: a cross-fade that alternates
 * between a photograph of someone running and a flat illustration of a carrot
 * reads as an accident rather than a rhythm. The brief was a fitness brand built
 * on real photography, so the rail is photographs and nothing else.
 *
 * Landscape crops work best: the tile is wider than it is tall on a desktop and
 * roughly square on a phone.
 */
export const PHOTOS: Array<{ src: string; alt: string }> = [
  { src: '/picx/istockphoto-958446232-612x612.jpg', alt: 'Runners on the road during a race' },
  {
    src: '/picx/istockphoto-1156862895-612x612.jpg',
    alt: 'Two people running together on a wooded path',
  },
  {
    src: '/picx/istockphoto-1849342295-612x612.jpg',
    alt: 'Two people doing weighted lunges in a gym',
  },
]

export function PhotoRail({ className }: { className?: string }) {
  const count = PHOTOS.length
  const cycle = count * HOLD_SECONDS

  if (count === 0) {
    // No photos yet. A flat block keeps the grid intact rather than collapsing
    // a cell and reflowing everything around it.
    return <div className={`bg-surface-2 ${className ?? ''}`} aria-hidden />
  }

  return (
    <div className={`relative overflow-hidden ${className ?? ''}`}>
      {PHOTOS.map((photo, i) => (
        <Image
          key={photo.src}
          src={photo.src}
          alt={i === 0 ? photo.alt : ''}
          aria-hidden={i === 0 ? undefined : true}
          fill
          sizes="(min-width: 1024px) 600px, 100vw"
          priority={i === 0}
          className="photo-frame object-cover"
          style={{
            animationDuration: `${cycle}s`,
            animationDelay: `${i * HOLD_SECONDS - FADE_SECONDS}s`,
          }}
        />
      ))}
    </div>
  )
}

/**
 * The keyframe percentages depend on how many photos there are, so they are
 * emitted here rather than written by hand in globals.css. Rendered once, by
 * the page that uses the rail.
 */
export function PhotoRailStyles() {
  if (PHOTOS.length === 0) return null
  const cycle = PHOTOS.length * HOLD_SECONDS
  const fade = (FADE_SECONDS / cycle) * 100
  const hold = (HOLD_SECONDS / cycle) * 100

  return (
    <style>{`
      .photo-frame {
        opacity: 0;
        animation-name: photo-cross;
        animation-timing-function: ease-in-out;
        animation-iteration-count: infinite;
      }
      @keyframes photo-cross {
        0% { opacity: 0 }
        ${fade.toFixed(2)}% { opacity: 1 }
        ${(fade + hold).toFixed(2)}% { opacity: 1 }
        ${(fade * 2 + hold).toFixed(2)}% { opacity: 0 }
        100% { opacity: 0 }
      }
      @media (prefers-reduced-motion: reduce) {
        .photo-frame { animation: none }
        .photo-frame:first-of-type { opacity: 1 }
      }
    `}</style>
  )
}
