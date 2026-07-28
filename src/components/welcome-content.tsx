import { Mark } from './logo'
import { PhotoRail, PhotoRailStyles } from './photo-rail'

/**
 * The welcome, as a board rather than a column.
 *
 * A stacked list of steps reads as documentation. A bento reads as a product
 * that knows what it is, and it lets the pieces carry the explaining: the mark,
 * a photograph, a run of days filling in, a pot splitting. Someone can take the
 * whole thing in without reading a sentence, which is the point.
 *
 * Tiles arrive on a stagger so the board assembles rather than fading up. The
 * delays are set here, next to the markup, because the order they land in is a
 * design decision rather than a stylesheet detail.
 */
export function WelcomeContent({ action }: { action: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[92rem]">
      {/*
        On a wide screen the board is given the viewport height and the middle
        two rows take `1fr` each, so the tiles stretch to fill instead of sitting
        in a small box with dead space around it. On a phone it goes back to
        flowing at its natural height, where filling the screen would only mean
        cramming.
      */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:h-[calc(100dvh-7rem)] lg:grid-cols-4 lg:grid-rows-[auto_1fr_1fr_auto]">
        {/*
          The statement, full width and on one line.

          `nowrap` plus a clamped size holds it to one line at every width: the
          type shrinks to fit rather than the line breaking. The vw ceiling is
          tuned so the longest line still clears the tile at its widest, since
          vw measures the viewport and the tile is only part of it.
        */}
        <Tile delay={0} className="bg-ink text-bone col-span-2 p-6 lg:col-span-4 lg:p-10">
          <span className="label text-bone/55">Challenges with real stakes</span>
          <h1 className="display mt-5 text-[clamp(19px,5.6vw,92px)] leading-[1.02] whitespace-nowrap">
            Results, not <span className="text-sage">intentions.</span>
          </h1>
        </Tile>

        {/*
          Mark and wordmark are a pair and sit side by side.

          They used to be separated by the photograph, which spans two columns.
          On a phone this is a two column grid, so the photo could not fit beside
          the mark and wrapped, leaving the mark alone with a hole next to it.
          Putting the wordmark second fills that space, and a desktop still gets
          a clean 1 + 1 + 2 row.
        */}
        <Tile delay={80} className="bg-sage aspect-square p-6 lg:aspect-auto">
          <div className="flex h-full items-center justify-center">
            {/* The upstroke goes bone here, not sage: sage on a sage tile is
                the one place the accent disappears entirely. */}
            <Mark className="text-ink h-20 w-20 lg:h-32 lg:w-32" accent="var(--color-bone)" />
          </div>
        </Tile>

        <Tile
          delay={160}
          className="bg-surface flex aspect-square items-center justify-center p-4 lg:aspect-auto"
        >
          <span className="display text-text text-[clamp(22px,7vw,32px)] leading-none whitespace-nowrap lg:text-[44px]">
            rezul<span className="text-sage">v</span>
          </span>
        </Tile>

        {/* Photographs, cross-fading. A flat block until files are added, so a
            missing photo never leaves a hole in the board. */}
        <Tile delay={240} className="col-span-2 aspect-[4/3] lg:aspect-auto">
          <PhotoRail className="h-full w-full" />
        </Tile>

        {/* A run of days laying itself down, over and over. Two columns wide so
            the cells are big enough to read as days rather than as dots. */}
        <Tile
          delay={320}
          className="bg-surface col-span-2 flex flex-col justify-between p-6 lg:p-8"
        >
          <span className="label text-muted">Check in, once a day</span>
          <SnakeRun />
        </Tile>

        {/* The money, shown splitting rather than described. */}
        <Tile
          delay={400}
          className="bg-sage col-span-2 flex flex-col justify-between p-6 lg:p-8"
        >
          <span className="label text-ink/60">Finishers split the pot</span>
          <PotSplit />
        </Tile>

        <Tile delay={480} className="col-span-2 lg:col-span-4">
          {action}
        </Tile>
      </div>

      <p className="text-faint mt-4 text-center text-[12px]">
        No wallet · No account · Non-custodial · Confirmed on the Nimiq chain
      </p>

      <PhotoRailStyles />
    </div>
  )
}

function Tile({
  delay,
  className,
  children,
}: {
  delay: number
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={`brick block-flat overflow-hidden ${className ?? ''}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

/**
 * Twelve days, filling one after another and clearing together.
 *
 * The whole sequence is carried by animation-delay, one step per cell, so there
 * is no timer and no state. It is the same shape as the streak grid on a
 * challenge page, which is the point: this is the product's core gesture,
 * running on a loop.
 */
function SnakeRun() {
  const days = 12
  const step = 3.4 / (days + 3) // a beat at the end before it starts over

  return (
    <div className="mt-6 flex gap-2" aria-hidden>
      {Array.from({ length: days }, (_, i) => (
        <span
          key={i}
          className="snake-cell border-text h-8 flex-1 rounded-[7px] border-2 lg:h-12 lg:rounded-[10px]"
          style={{ animationDelay: `${(i * step).toFixed(2)}s` }}
        />
      ))}
    </div>
  )
}

/** A pot, and the finishers it goes to, in the real chip styling. */
function PotSplit() {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <span className="display bg-ink text-bone rounded-full px-4 py-2 text-[18px] leading-none">
        120 NIM
      </span>
      <svg viewBox="0 0 34 12" className="text-ink/40 h-3 w-8 shrink-0" aria-hidden>
        <path
          d="M0 6h26M22 2l4 4-4 4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="display bg-bone text-ink rounded-full px-3 py-2 text-[16px] leading-none"
          >
            40
          </span>
        ))}
      </div>
    </div>
  )
}
