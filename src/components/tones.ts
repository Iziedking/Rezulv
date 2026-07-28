/**
 * The card palette: sage and bone, and the ground between them.
 *
 * The brief is a fitness product, and fitness brands earn their calm by holding
 * to almost no colour at all. So these are not six hues, they are one green
 * walked from pale to full and interleaved with warm neutrals. On a bone page
 * the feed reads as one material rather than as a set of swatches.
 *
 * Sage at full strength is reserved for the accent, and only two cards come
 * close to it, so a filled button still reads as the most deliberate green on
 * screen.
 *
 * All of them clear 10:1 against ink, so text on them is ink rather than a
 * compromise. Class strings are written out in full because Tailwind only
 * generates what it can see in the source.
 */

export const MOSS = 'bg-[#a8c686]'
export const SAGE_TINT = 'bg-[#c3d9a5]'
export const MEADOW = 'bg-[#d6e5c0]'
export const BONE = 'bg-[#e7e4da]'
export const SAND = 'bg-[#ded7c7]'
export const STONE = 'bg-[#d4d6cc]'

/** Fullest green to quietest neutral. */
export const RAMP = [SAGE_TINT, BONE, MOSS, STONE, MEADOW, SAND]

export function toneAt(index: number): string {
  return RAMP[index % RAMP.length]
}

export const CATEGORY_LABEL: Record<string, string> = {
  fitness: 'Fitness',
  learning: 'Learning',
  finance: 'Finance',
  wellness: 'Wellness',
  productivity: 'Productivity',
}
