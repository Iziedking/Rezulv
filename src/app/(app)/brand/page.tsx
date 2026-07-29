import type { Metadata } from 'next'
import { BackButton } from '@/components/back-button'
import { SKY_ON_DARK, Logo, Mark } from '@/components/logo'

export const metadata: Metadata = {
  title: 'Rezulv brand',
  description: 'The Rezulv mark, logotype and palette.',
  robots: { index: false },
}

/**
 * The brand sheet, rendered live with Schibsted Grotesk loaded.
 *
 * Exists because the exported SVG lockups reference Schibsted Grotesk by name and only
 * render correctly where that font is installed. Screenshotting this page is
 * the reliable way to get a clean lockup at any size.
 */
export default function BrandPage() {
  return (
    <main className="wrap flex-1 py-14">
      <BackButton fallback="/browse" />
      <h1 className="display text-text mt-5 text-[34px] leading-none">Brand</h1>
      <p className="text-muted mt-3 max-w-[58ch] text-[15px] leading-relaxed">
        An <span className="text-text">R</span>{' '}whose leg does not stop. It descends the way any
        R&apos;s leg does, reaches the floor, and then goes up anyway, changing colour at the turn.
        That is the product in one gesture: everything here is about the difference between stopping
        and carrying on.
      </p>
      <p className="text-muted mt-3 max-w-[58ch] text-[15px] leading-relaxed">
        The letter is complete in a single colour before the accent does anything, so the mark stays
        readable as an R at sixteen pixels and the sage reads as a continuation rather than as a
        second mark laid on top.
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <Swatch tone="light">
          <span className="text-ink">
            <Logo size="lg" />
          </span>
        </Swatch>
        <Swatch tone="dark">
          <span className="text-surface">
            <Logo size="lg" accent={SKY_ON_DARK} />
          </span>
        </Swatch>
      </div>

      <h2 className="display text-text mt-14 text-[22px]">Mark alone</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Swatch tone="light">
          <div className="text-ink flex items-end gap-8">
            <Mark className="h-24 w-24" />
            <Mark className="h-12 w-12" />
            <Mark className="h-8 w-8" />
            <Mark className="h-4 w-4" />
          </div>
        </Swatch>
        <Swatch tone="dark">
          <div className="text-surface flex items-end gap-8">
            <Mark className="h-24 w-24" accent={SKY_ON_DARK} />
            <Mark className="h-12 w-12" accent={SKY_ON_DARK} />
            <Mark className="h-8 w-8" accent={SKY_ON_DARK} />
            <Mark className="h-4 w-4" accent={SKY_ON_DARK} />
          </div>
        </Swatch>
      </div>

      <h2 className="display text-text mt-14 text-[22px]">Palette</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Chip name="Page" hex="#F7F9FC" />
        <Chip name="Surface" hex="#FFFFFF" />
        <Chip name="Ink" hex="#0E1B2A" />
        <Chip name="Sage" hex="#2E9BE6" />
        <Chip name="Danger" hex="#D3283C" />
        <Chip name="Warn" hex="#F5B93D" />
      </div>
      <p className="text-muted mt-4 max-w-[58ch] text-[14px] leading-relaxed">
        Sage is mixed for paper. On a dark surface it goes muddy, so the app icon and any inverted
        artwork use <span className="identifier text-text">#4FB4F5</span> instead. Text on a sage
        fill is ink, never white: navy on sage is 5.7:1 and white on sage is 3.0:1, which is the
        opposite of the intuition.
      </p>

      <h2 className="display text-text mt-14 text-[22px]">Objects</h2>
      <p className="text-muted mt-3 max-w-[58ch] text-[15px] leading-relaxed">
        Flat blocks, no outlines and no drop shadows. Solidity comes from the colour, the type
        hierarchy and the spacing, not from borrowed chrome. A white block takes a hairline to
        separate it from the page; a coloured one needs nothing, because the colour already does
        that job.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <span className="block-outlined bg-surface px-5 py-4 text-[15px]">Card</span>
        <span className="lift bg-sage text-ink rounded-full px-5 py-3 text-[15px] font-semibold">
          Button
        </span>
        <span className="label bg-ink text-bone rounded-full px-2.5 py-1">5 NIM</span>
        <span className="label bg-ink/10 text-ink rounded-full px-2.5 py-1">Free</span>
      </div>
    </main>
  )
}

function Swatch({ tone, children }: { tone: 'dark' | 'light'; children: React.ReactNode }) {
  return (
    <div
      className={`border-line flex min-h-[190px] items-center justify-center rounded-[14px] border ${
        tone === 'dark' ? 'bg-ink' : 'bg-surface'
      }`}
    >
      {children}
    </div>
  )
}

function Chip({ name, hex }: { name: string; hex: string }) {
  return (
    <div className="border-line overflow-hidden rounded-[12px] border">
      <div className="h-20" style={{ background: hex }} />
      <div className="bg-surface px-3 py-2">
        <div className="label text-muted">{name}</div>
        <div className="identifier text-text mt-1">{hex}</div>
      </div>
    </div>
  )
}
