# Landing photographs

Drop files here, then list them in `PHOTOS` in
[`src/components/photo-rail.tsx`](../../src/components/photo-rail.tsx):

```ts
export const PHOTOS = [
  { src: '/photos/run.jpg', alt: 'Running at first light' },
  { src: '/photos/court.jpg', alt: 'A tennis court in low sun' },
]
```

Nothing else needs changing. The cross-fade timing is derived from the length
of that list, so adding or removing a photo re-times the whole loop.

## What works

- **Landscape crops.** The tile is wider than tall on a desktop and roughly
  square on a phone, and the image is cropped to fill either way.
- **About 1200px on the long edge.** The tile never renders larger than roughly
  600px, so anything bigger is bytes a phone pays for and never sees.
- **Real photographs of people moving.** The palette is bone, near-black and
  sage, and green tones sit inside it naturally: courts, parks, early light.
- **Alt text on the first one only.** The rest are decorative duplicates of the
  same idea and are marked `aria-hidden`, so a screen reader hears one
  description rather than four.

Each photo holds for 1.5 seconds with a 0.45 second cross-fade. Both live as
constants at the top of `photo-rail.tsx`.

Under `prefers-reduced-motion` the rail stops and shows the first photo only.
