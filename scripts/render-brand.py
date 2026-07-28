"""Render the Rezulv mark to PNG at every size the app and the stores need.

Run from the repo root:

    python scripts/render-brand.py

The mark is pure geometry, so PIL is enough and no font has to be installed.
Everything is drawn on a 4x canvas and downsampled, because PIL does not
antialias and the bowl arc shows it badly otherwise.

The letter is built through an 'L' mask rather than drawn directly, because the
counter has to be punched out of the bowl and that has to work on a transparent
background as well as on the ink squircle.

Geometry here must stay in step with src/components/logo.tsx, src/app/icon.svg
and public/brand/*.svg. If you move the leg, move it in all four.
"""
from PIL import Image, ImageDraw

# The app icon is the one place the brand inverts. On a light theme a bone icon
# disappears into a pale launcher, so the squircle stays near-black and the
# upstroke uses the lifted sage that survives a dark ground.
INK = (10, 10, 10, 255)
CREAM = (242, 241, 237, 255)
SAGE = (185, 216, 155, 255)

SS = 4  # supersample factor

# The 0..100 design grid, matching the SVG paths exactly.
OFFSET = (-4.5, 3.5)
STEM_BOWL_RECT = (14, 10, 46, 52)      # top block, stem plus the bowl's flat part
BOWL_ARC = (25, 10, 67, 52)            # ellipse whose right half is the bowl
STEM_RECT = (14, 52, 28, 76)           # stem below the bowl
COUNTER_RECT = (28, 24, 46, 38)        # the hole, flat part
COUNTER_ARC = (39, 24, 53, 38)         # the hole, round part
LEG = ((40, 50), (60, 76))             # the letter's own leg
RISE = ((60, 76), (88, 34))            # where the leg carries on, in sky
STROKE_W = 14


def render(size: int, background: bool) -> Image.Image:
    """background=True draws the ink squircle app icon, False leaves it transparent."""
    w = size * SS
    u = w / 100.0  # one unit of the design grid
    pad = 0.8 if background else 1.0  # the icon needs breathing room inside the squircle

    def pt(x, y):
        """Design-grid point to canvas pixels, with the centring offset and icon padding."""
        x, y = x + OFFSET[0], y + OFFSET[1]
        return ((x - 50) * pad + 50) * u, ((y - 50) * pad + 50) * u

    def box(x0, y0, x1, y1):
        a, b = pt(x0, y0)
        c, d = pt(x1, y1)
        return [a, b, c, d]

    def stroke(draw, seg, fill):
        a, b = pt(*seg[0]), pt(*seg[1])
        width = STROKE_W * u * pad
        draw.line([a, b], fill=fill, width=round(width))
        r = width / 2
        for x, y in (a, b):  # round caps, which PIL's line does not provide
            draw.ellipse([x - r, y - r, x + r, y + r], fill=fill)

    img = Image.new('RGBA', (w, w), (0, 0, 0, 0))
    if background:
        ImageDraw.Draw(img).rounded_rectangle([0, 0, w - 1, w - 1], radius=24 * u, fill=INK)

    # The letter body, as a mask so the counter can be punched on any background.
    mask = Image.new('L', (w, w), 0)
    m = ImageDraw.Draw(mask)
    m.rectangle(box(*STEM_BOWL_RECT), fill=255)
    m.ellipse(box(*BOWL_ARC), fill=255)
    m.rectangle(box(*STEM_RECT), fill=255)
    m.rectangle(box(*COUNTER_RECT), fill=0)
    m.ellipse(box(*COUNTER_ARC), fill=0)
    stroke(m, LEG, 255)
    img.paste(CREAM, (0, 0), mask)

    # The sage upstroke sits on top, so the join at the foot stays clean.
    stroke(ImageDraw.Draw(img), RISE, SAGE)

    return img.resize((size, size), Image.LANCZOS)


TARGETS = [
    ('src/app/apple-icon.png', 180, True),
    ('public/brand/rezulv-icon-512.png', 512, True),
    ('public/brand/rezulv-icon-1024.png', 1024, True),
    ('public/brand/rezulv-mark-1024.png', 1024, False),
]

if __name__ == '__main__':
    for path, size, bg in TARGETS:
        render(size, bg).save(path)
        print(f'  wrote {path}  {size}x{size}')
