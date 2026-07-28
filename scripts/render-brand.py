"""Render the Rezulv mark to PNG at every size the app and the stores need.

Run from the repo root:

    python scripts/render-brand.py

The mark is pure geometry, so PIL is enough and no font has to be installed.
Everything is drawn on a 4x canvas and downsampled, because PIL does not
antialias and the ring edge shows it badly otherwise.

Geometry here must stay in step with src/components/logo.tsx, src/app/icon.svg
and public/brand/*.svg. If you move the check, move it in all four.
"""
from PIL import Image, ImageDraw

INK = (11, 12, 10, 255)
CREAM = (243, 244, 239, 255)
ACID = (200, 255, 0, 255)

SS = 4  # supersample factor

CHECK = [(31.5, 51), (44, 63.5), (68.5, 35)]
CHECK_W = 11


def render(size: int, background: bool) -> Image.Image:
    """background=True draws the ink squircle app icon, False leaves it transparent."""
    w = size * SS
    u = w / 100.0  # one unit of the 0..100 design grid
    img = Image.new('RGBA', (w, w), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    if background:
        d.rounded_rectangle([0, 0, w - 1, w - 1], radius=24 * u, fill=INK)
        inset, radius, stroke = 11, 21, 5.5
    else:
        inset, radius, stroke = 7, 25, 6.5

    d.rounded_rectangle(
        [inset * u, inset * u, (100 - inset) * u, (100 - inset) * u],
        radius=radius * u,
        outline=CREAM,
        width=round(stroke * u),
    )

    # The check, with round caps and joins faked by discs at every vertex,
    # because PIL only offers flat caps.
    pts = [(x * u, y * u) for x, y in CHECK]
    d.line(pts, fill=ACID, width=round(CHECK_W * u), joint='curve')
    r = CHECK_W * u / 2
    for x, y in pts:
        d.ellipse([x - r, y - r, x + r, y + r], fill=ACID)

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
