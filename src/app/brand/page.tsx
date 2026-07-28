import type { Metadata } from 'next'
import { ACID_ON_LIGHT, Logo, Mark } from '@/components/logo'

export const metadata: Metadata = {
  title: 'Rezulv brand',
  description: 'The Rezulv mark, logotype and palette.',
  robots: { index: false },
}

/**
 * The brand sheet, rendered live with Archivo loaded.
 *
 * Exists because the exported SVG lockups reference Archivo by name and only
 * render correctly where that font is installed. Screenshotting this page is
 * the reliable way to get a clean lockup at any size.
 */
export default function BrandPage() {
  return (
    <main className="wrap flex-1 py-14">
      <h1 className="display text-text text-[34px] leading-none">Brand</h1>
      <p className="text-muted mt-3 max-w-[56ch] text-[15px] leading-relaxed">
        A rounded square holding a check in acid. The square is the day cell from the streak grid.
        The check is the same shape as the <span className="text-text">v</span> that ends the
        wordmark, so the emblem and the logotype are the same idea drawn twice.
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <Swatch tone="dark">
          <Logo size="lg" />
        </Swatch>
        <Swatch tone="light">
          <span className="text-ink">
            <Logo size="lg" accent={ACID_ON_LIGHT} />
          </span>
        </Swatch>
      </div>

      <h2 className="display text-text mt-14 text-[22px]">Mark alone</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Swatch tone="dark">
          <div className="flex items-end gap-8">
            <Mark className="h-24 w-24" />
            <Mark className="h-12 w-12" />
            <Mark className="h-8 w-8" />
            <Mark className="h-4 w-4" />
          </div>
        </Swatch>
        <Swatch tone="light">
          <div className="text-ink flex items-end gap-8">
            <Mark className="h-24 w-24" accent={ACID_ON_LIGHT} />
            <Mark className="h-12 w-12" accent={ACID_ON_LIGHT} />
            <Mark className="h-8 w-8" accent={ACID_ON_LIGHT} />
            <Mark className="h-4 w-4" accent={ACID_ON_LIGHT} />
          </div>
        </Swatch>
      </div>

      <h2 className="display text-text mt-14 text-[22px]">Palette</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Chip name="Ink" hex="#0B0C0A" />
        <Chip name="Surface" hex="#131512" />
        <Chip name="Text" hex="#F3F4EF" />
        <Chip name="Acid" hex="#C8FF00" />
      </div>
      <p className="text-muted mt-4 max-w-[56ch] text-[14px] leading-relaxed">
        Acid is tuned for ink and disappears on white, so light-surface artwork uses
        <span className="identifier text-text"> #A4D000</span> instead. Danger red appears only on
        broken streaks and failures, which is why it means something when it does.
      </p>
    </main>
  )
}

function Swatch({ tone, children }: { tone: 'dark' | 'light'; children: React.ReactNode }) {
  return (
    <div
      className={`border-line flex min-h-[190px] items-center justify-center rounded-[14px] border ${
        tone === 'dark' ? 'bg-ink' : 'bg-[#f3f4ef]'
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
