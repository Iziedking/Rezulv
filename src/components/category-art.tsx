import Image from 'next/image'

/**
 * The illustration that heads a challenge page.
 *
 * These are the flat vector pieces from `public/picx`, deliberately kept off
 * the landing board: mixing them into a photographic cross-fade would read as
 * an accident. Here they work, because a detail page shows exactly one and
 * nobody sees two side by side, so the fact that they are a different language
 * to the photography never surfaces.
 *
 * Each entry carries its own fit and panel colour, because the artwork does not
 * agree with itself. Most of these are wide compositions on a warm ground and
 * can be cropped edge to edge. The raised-hands piece cannot: its subject runs
 * to the top of the frame and cropping decapitates it, so it is contained on a
 * white panel that matches its own background and disappears into it.
 *
 * A category with no artwork renders nothing at all rather than borrowing a
 * piece that does not fit. Every category has one now, but the fallback stays,
 * because a new category added later should look clean rather than wrong.
 */
const ART: Record<string, { src: string; alt: string; fit: 'cover' | 'contain'; panel: string }> = {
  fitness: {
    src: '/picx/istockphoto-1141191007-612x612.jpg',
    alt: 'Silhouettes of athletes across many sports',
    fit: 'cover',
    panel: 'bg-[#f0ede6]',
  },
  wellness: {
    src: '/picx/istockphoto-2161475173-612x612.jpg',
    alt: 'A person sitting calmly, surrounded by icons for rest, reading and tea',
    fit: 'cover',
    panel: 'bg-[#e4ddd0]',
  },
  productivity: {
    src: '/picx/istockphoto-2211451446-612x612.jpg',
    alt: 'Three running posters in flat colour',
    fit: 'cover',
    panel: 'bg-[#f3efe6]',
  },
  learning: {
    src: '/picx/istockphoto-1459130410-612x612.jpg',
    alt: 'Raised hands holding fruit, water, a dumbbell and a basketball',
    fit: 'contain',
    panel: 'bg-white',
  },
  finance: {
    src: '/picx/finance.jpg',
    alt: 'Hands stacking columns of coins',
    fit: 'contain',
    panel: 'bg-[#dcdbd9]',
  },
}

export function CategoryArt({ category }: { category: string }) {
  const art = ART[category]
  if (!art) return null

  return (
    <div className={`block-flat relative h-[8.5rem] overflow-hidden sm:h-[11rem] ${art.panel}`}>
      <Image
        src={art.src}
        alt={art.alt}
        fill
        sizes="(min-width: 1024px) 860px, 100vw"
        className={art.fit === 'cover' ? 'object-cover object-center' : 'object-contain p-2'}
        priority
      />
    </div>
  )
}
