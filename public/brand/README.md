# Rezulv brand kit

## The mark

An **R whose leg does not stop**. It descends the way any R's leg does, reaches
the floor, and then goes up anyway, changing colour at the turn. That is the
product in one gesture: everything in Rezulv is about the difference between
stopping and carrying on.

The letter is complete in a single colour before the accent does anything, so
the mark stays readable as an R at sixteen pixels and the sky upstroke reads
as a continuation rather than as a second mark laid on top.

| File | Use |
| --- | --- |
| `rezulv-mark-dark.svg` | mark alone, transparent, for dark surfaces |
| `rezulv-mark-light.svg` | mark alone, transparent, for light surfaces |
| `rezulv-lockup-dark.svg` | mark and wordmark, for dark surfaces |
| `rezulv-lockup-light.svg` | mark and wordmark, for light surfaces |
| `rezulv-mark-1024.png` | mark alone, transparent, raster |
| `rezulv-icon-512.png` | app icon, ink squircle, for store and launcher listings |
| `rezulv-icon-1024.png` | same at 1024, for anywhere that wants the larger source |

The live lockup also renders at `/brand` with Schibsted Grotesk loaded, which is the
easiest way to take a clean screenshot at any size.

## Colours

- Page `#F7F9FC` · Surface `#FFFFFF` · Ink `#0E1B2A` · Sky `#2E9BE6`
- Surfaces: `#131512`, `#1C1F1A` · Lines: `#2A2E26`, `#3B4034`
- Danger `#FF3B5C`, used only on broken streaks and failures
- Warn `#E0B341`, for advisory states such as the testnet badge

Sky at `#2E9BE6` is mixed for paper. On a dark surface it goes muddy, so the app
icon and any inverted artwork use `#4FB4F5` instead.

Danger sits on the rose side of red on purpose. A warmer red next to an orange
accent reads as a louder version of the brand rather than as a failure, and warn
is a desaturated gold for the same reason: it has to advise without competing
with sky.

Sky fills always carry ink text, never white. Navy on sky is 5.7:1 and white on
sky is 3.0:1, which is the opposite of the intuition.

## Type

- Display: **Schibsted Grotesk** 800, tracked in at `-0.035em`
- Body: Geist Sans · Mono: Geist Mono

Mono is not decorative. Every on-chain identifier renders in it, which is how a
user can tell the difference between a label the app invented and a real thing
they can go and check.

## Rules

- The wordmark is lowercase. `rezulv`, never `Rezulv` or `REZULV`, in the logo.
- The final `v` is always the accent colour, so the wordmark ends on the same
  upstroke the mark ends on. Nothing else in the wordmark is accented.
- The letter body and the leg are one colour. Only the rise is sky.
- Keep clear space of one stem width on all sides of the lockup.
- Do not add a frame, a container or a background shape to the mark. The app
  icon is the only place the squircle appears.

## Regenerating the rasters

The PNGs are pure geometry, so they render from PIL with no font dependency:

```bash
python scripts/render-brand.py
```

Geometry is duplicated in four places: `src/components/logo.tsx`,
`src/app/icon.svg`, `public/brand/*.svg` and `scripts/render-brand.py`. If you
move the leg, move it in all four.
