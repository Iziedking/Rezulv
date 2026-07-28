/**
 * Ember's family, as one ramp through the warm end of the wheel.
 *
 * These are not five unrelated hues. Put together a page reads as one brand
 * rather than as a paint chart, which a rainbow of greens and blues never could
 * however well each colour behaved on its own.
 *
 * Every one is kept lighter or earthier than ember itself, so the accent stays
 * the most electric orange in the product and never has to compete with a tile
 * for attention. That is also why money always renders as an ink chip with
 * ember text: with the whole surface warm, hue alone can no longer carry the
 * money signal, so it is carried by contrast instead.
 *
 * All of them clear 7:1 against ink, so text on them is ink rather than a
 * compromise. Class strings are written out in full because Tailwind only
 * generates what it can see in the source.
 */

export const SAND = 'bg-[#efdcb0]'
export const PEACH = 'bg-[#ffcaa8]'
export const AMBER = 'bg-[#f8be4c]'
export const APRICOT = 'bg-[#ff9d63]'
export const CLAY = 'bg-[#e08a5e]'

/** Palest to most grounded, for anywhere that wants the ramp without meaning. */
export const RAMP = [SAND, PEACH, AMBER, APRICOT, CLAY]

const BY_CATEGORY: Record<string, string> = {
  wellness: SAND,
  learning: PEACH,
  productivity: AMBER,
  fitness: APRICOT,
  finance: CLAY,
}

const FALLBACK = 'bg-[#e6d8c6]'

export function toneFor(category: string): string {
  return BY_CATEGORY[category] ?? FALLBACK
}

export const CATEGORY_LABEL: Record<string, string> = {
  fitness: 'Fitness',
  learning: 'Learning',
  finance: 'Finance',
  wellness: 'Wellness',
  productivity: 'Productivity',
}
