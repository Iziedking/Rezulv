import Image from 'next/image'

/**
 * Photographs, cross-fading on a loop.
 *
 * The whole cycle is carried by animation-delay, one slot per photo, so there
 * is no timer, no state and no JavaScript. Each frame holds, fades out as the
 * next fades in, and the sequence repeats.
 *
 * Which photos appear is drawn per render rather than fixed, so the landing
 * page is not the same picture every time. The page is server rendered on each
 * request, so "per render" means per visit.
 */

/** Each photo holds for this long before the next takes over. */
const HOLD_SECONDS = 1.5
const FADE_SECONDS = 0.45

/** How many of the pool are shown in one visit. */
const PER_VISIT = 4

/**
 * The pool. Photographs only, and one per idea rather than four of the same
 * one, so a visit that draws four of these still covers the range of things
 * people run challenges about: moving, reading, focus, money.
 *
 * `public/picx` also holds four flat vector illustrations. They stay out of
 * here: a cross-fade that alternates between a photograph of someone running
 * and a flat drawing of a carrot reads as an accident rather than a rhythm.
 * They head challenge pages instead, where only one is ever on screen.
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
  {
    src: '/picx/geralt-library-10171008_1920.jpg',
    alt: 'A reading group talking over books around a library table',
  },
  {
    src: '/picx/stocksnap-people-2557396_1920.jpg',
    alt: 'A group working together over paper and pens at a shared table',
  },
  {
    src: '/picx/melinda257-planner-4233900_1920.jpg',
    alt: 'A productivity planner and notebooks beside a keyboard',
  },
  {
    src: '/picx/peggy_marco-man-4749237_1920.jpg',
    alt: 'Someone working on a laptop outdoors in the sun',
  },
  {
    src: '/picx/shameersrk-india-3887561_1920.jpg',
    alt: 'A hand writing figures in a ledger beside banknotes',
  },
  {
    src: '/picx/stocksnap-laptop-2562361_1920.jpg',
    alt: 'Someone typing at a laptop at a clear desk',
  },
]

/**
 * A shuffled slice of the pool.
 *
 * Fisher-Yates on a copy, so the source list is never mutated and no photo can
 * appear twice in one cycle. Picking at random per slot would allow a repeat,
 * which reads as a stutter rather than a rotation.
 */
function pickPhotos(): typeof PHOTOS {
  const pool = [...PHOTOS]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, Math.min(PER_VISIT, pool.length))
}

export function PhotoRail({ className }: { className?: string }) {
  const photos = pickPhotos()
  const count = photos.length
  const cycle = count * HOLD_SECONDS

  if (count === 0) {
    // A flat block keeps the grid intact rather than collapsing a cell and
    // reflowing everything around it.
    return <div className={`bg-surface-2 ${className ?? ''}`} aria-hidden />
  }

  return (
    <div className={`relative overflow-hidden ${className ?? ''}`}>
      {photos.map((photo, i) => (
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
 * The keyframe percentages depend on how many photos are shown, so they are
 * emitted here rather than written by hand in globals.css.
 */
export function PhotoRailStyles() {
  const count = Math.min(PER_VISIT, PHOTOS.length)
  if (count === 0) return null
  const cycle = count * HOLD_SECONDS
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
