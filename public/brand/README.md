# Rezulv brand kit

## The mark

A rounded square holding a check in acid. The square is the day cell from the
streak grid; the check is the same shape as the `v` that ends the wordmark. The
emblem and the logotype are the same idea drawn twice: the day you showed up.

| File | Use |
| --- | --- |
| `rezulv-mark-dark.svg` | mark alone, transparent, for dark surfaces |
| `rezulv-mark-light.svg` | mark alone, transparent, for light surfaces |
| `rezulv-lockup-dark.svg` | mark and wordmark, for dark surfaces |
| `rezulv-lockup-light.svg` | mark and wordmark, for light surfaces |
| `rezulv-mark-1024.png` | mark alone, transparent, raster |
| `rezulv-icon-512.png` | app icon, ink squircle, for store and launcher listings |
| `rezulv-icon-1024.png` | same at 1024, for anywhere that wants the larger source |

The live lockup also renders at `/brand` with Archivo loaded, which is the
easiest way to take a clean screenshot at any size.

## Colours

- Ink `#0B0C0A` · Text `#F3F4EF` · Acid `#C8FF00`
- Surfaces: `#131512`, `#1C1F1A` · Lines: `#2A2E26`, `#3B4034`
- Danger `#FF4D3D`, used only on broken streaks and failures

Acid at `#C8FF00` is tuned for ink and goes invisible on white, so the light
variants use `#A4D000` instead. Never place `#C8FF00` on a light surface.

## Type

- Display: **Archivo** 700, tracked in at `-0.03em` for the wordmark
- Body: Geist Sans · Mono: Geist Mono

Mono is not decorative. Every on-chain identifier renders in it, which is how a
user can tell the difference between a label the app invented and a real thing
they can go and check.

## Rules

- The wordmark is lowercase. `rezulv`, never `Rezulv` or `REZULV`, in the logo.
- The final `v` is always the accent colour. Nothing else in the wordmark is.
- Keep clear space of one ring-corner radius on all sides of the lockup.
- Do not recolour the check to anything but acid, and do not fill the square.

## Regenerating the rasters

The PNGs are pure geometry, so they render from PIL with no font dependency:

```bash
python scripts/render-brand.py
```
