# Rezulv brand kit

## The mark

An **R whose leg does not stop**. It descends the way any R's leg does, reaches
the floor, and then goes up anyway, changing colour at the turn. That is the
product in one gesture: everything in Rezulv is about the difference between
stopping and carrying on.

The letter is complete in a single colour before the accent does anything, so
the mark stays readable as an R at sixteen pixels and the sage upstroke reads as
a continuation rather than as a second mark laid on top.

## Files

### Logo

| File | Use |
| --- | --- |
| `rezulv-mark-dark.svg` | mark alone, transparent, for dark surfaces |
| `rezulv-mark-light.svg` | mark alone, transparent, for light surfaces |
| `rezulv-lockup-dark.svg` | mark and wordmark, for dark surfaces |
| `rezulv-lockup-light.svg` | mark and wordmark, for light surfaces |
| `rezulv-mark-1024.png` | mark alone, transparent, raster |
| `rezulv-icon-400.png` | app icon at the smallest size X and most stores accept |
| `rezulv-icon-512.png` | app icon, ink squircle |
| `rezulv-icon-1024.png` | same at 1024, for anywhere wanting a larger source |

The two lockup SVGs set live text in Archivo, so they render in a fallback face
on a machine without it. For anything leaving this repo, prefer the PNGs below,
which have the type rendered in.

### Social and developer portal

| File | Size | Use |
| --- | --- | --- |
| `social/x-avatar-400.png` | 400×400 | X profile picture, and the X developer app icon |
| `social/x-header-1500x500.png` | 1500×500 | X profile header |
| `social/og-1200x630.png` | 1200×630 | link preview, wired into the site's `openGraph` and `twitter` metadata |
| `social/post-1080-light.png` | 1080×1080 | square post, for a light feed |
| `social/post-1080-dark.png` | 1080×1080 | square post, for a dark feed |

**Uploading to the X developer portal.** The app icon field wants a square image
of at least 400×400; `social/x-avatar-400.png` is cut to exactly that, and
`rezulv-icon-512.png` or `-1024.png` work if the uploader prefers more pixels.
Use the same file for the app icon and the profile picture, so the avatar and
the OAuth consent screen are recognisably one thing.

**The header's dead zone.** X lays the profile picture over roughly the first
300px across and the last 180px down of a header, and crops the edges on narrow
viewports. The lockup is centred rather than set left for exactly that reason.
Keep anything you add away from the bottom left.

## Colours

Non-flipping pair, used for contrast in both themes:

- Ink `#0A0A0A` · Bone `#F2F1ED`

Themed surfaces, light values shown:

- Page `#F2F1ED` · Surface `#FFFFFF` · Surface 2 `#E9E7E1`
- Lines `#DFDCD4`, `#C8C4B8`
- Text `#0A0A0A` · Muted `#6A6A64` · Faint `#9A9A93`

Accents:

- Sage `#A8C686`, dim `#8CAE66`
- Danger `#C0392F`, on broken streaks and failures only
- Warn `#C9922B`, for advisory states such as the testnet badge

The app icon is the one place the brand lifts its accent. On a near-black
squircle `#A8C686` goes slightly dull, so the icon and any inverted artwork use
`#B9D89B` instead.

Text on a sage fill is always ink, never bone. Sage is a light colour: ink on it
clears 10:1, bone on it does not clear 2:1.

Card grounds, walked from full sage to warm neutral, assigned by position in the
feed rather than by category so two cards of the same kind never repeat:

`#A8C686` · `#C3D9A5` · `#D6E5C0` · `#E7E4DA` · `#DED7C7` · `#D4D6CC`

## Type

- Display: **Archivo**, weight 800, width axis at **125**, tracked `-0.015em`
- Body: **Figtree** · Mono: **Geist Mono**

Archivo is a variable font and the width axis is the point. At 125 it is wide
and grounded rather than merely bold, which is what keeps a headline from
reading as a generic system stack.

Mono is not decorative. Every on-chain identifier renders in it, which is how
someone tells the difference between a label the app invented and a real thing
they can go and check.

## Rules

- The wordmark is lowercase. `rezulv`, never `Rezulv` or `REZULV`, in the logo.
- The final `v` is always the accent colour, so the wordmark ends on the same
  upstroke the mark ends on. Nothing else in the wordmark is accented.
- The letter body and the leg are one colour. Only the rise is sage.
- Keep clear space of one stem width on all sides of the lockup.
- Do not add a frame, a container or a background shape to the mark. The app
  icon is the only place the squircle appears.

## Regenerating

```bash
python scripts/render-brand.py
```

The logo rasters are pure geometry and need no font. The social images set type,
so the script fetches Archivo once into `scripts/.fonts/` (gitignored, OFL
licensed) and pins the same axes the app requests, so a rendered wordmark
matches the running site.

Geometry is duplicated in four places: `src/components/logo.tsx`,
`src/app/icon.svg`, `public/brand/*.svg` and `scripts/render-brand.py`. If you
move the leg, move it in all four.
