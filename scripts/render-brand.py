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
    ('public/brand/rezulv-icon-400.png', 400, True),
    ('public/brand/rezulv-icon-512.png', 512, True),
    ('public/brand/rezulv-icon-1024.png', 1024, True),
    ('public/brand/rezulv-mark-1024.png', 1024, False),
]


# ---------------------------------------------------------------------------
# The social kit
# ---------------------------------------------------------------------------
#
# Everything above is pure geometry. Everything below sets type, which means a
# real font file, because the lockup SVGs reference Archivo by name and render
# in whatever the viewer happens to have installed. That is fine on our own site
# where the font is loaded, and wrong for an image handed to X.
#
# Archivo is OFL licensed, so it is fetched once into a gitignored cache rather
# than committed. wdth 125 and wght 800 are the same axes `src/app/layout.tsx`
# asks Google Fonts for, so a rendered wordmark matches the running app.

import os
import urllib.request

FONT_URL = 'https://github.com/google/fonts/raw/main/ofl/archivo/Archivo%5Bwdth,wght%5D.ttf'
FONT_PATH = os.path.join(os.path.dirname(__file__), '.fonts', 'Archivo.ttf')

SAGE_FLAT = (168, 198, 134, 255)   # --color-sage, for use on bone
MUTED = (106, 106, 100, 255)       # --color-muted
BONE_DIM = (242, 241, 237, 150)    # bone at reading weight on ink


def archivo(size: int, weight: int = 800, width: int = 125):
    from PIL import ImageFont
    if not os.path.exists(FONT_PATH):
        os.makedirs(os.path.dirname(FONT_PATH), exist_ok=True)
        print('  fetching Archivo (OFL) once into scripts/.fonts')
        urllib.request.urlretrieve(FONT_URL, FONT_PATH)
    font = ImageFont.truetype(FONT_PATH, size)
    # Axis order is the order the font declares: Weight, then Width.
    font.set_variation_by_axes([weight, width])
    return font


def wordmark(draw, xy, size, body, accent):
    """`rezul` in one colour and the final `v` in the accent, as on every screen."""
    font = archivo(size)
    x, y = xy
    draw.text((x, y), 'rezul', font=font, fill=body, anchor='ls')
    x += draw.textlength('rezul', font=font)
    draw.text((x, y), 'v', font=font, fill=accent, anchor='ls')


def wordmark_width(size):
    from PIL import ImageDraw
    probe = ImageDraw.Draw(Image.new('RGB', (1, 1)))
    return probe.textlength('rezulv', font=archivo(size))


def canvas(w, h, fill):
    return Image.new('RGBA', (w, h), fill)


def social(w, h, ground, body, accent, mark_px, type_px, tag_px, tagline, sub=None):
    """One layout, three sizes: mark, wordmark, tagline, stacked and centred."""
    img = canvas(w, h, ground)
    draw = ImageDraw.Draw(img)

    mark = render(mark_px, background=False)
    if ground == BONE:
        # The mark's letter is drawn in cream, which vanishes on a bone ground,
        # so on light layouts it gets the ink squircle instead.
        mark = render(mark_px, background=True)

    tag_font = archivo(tag_px, weight=500, width=100)
    sub_font = archivo(int(tag_px * 0.8), weight=500, width=100)

    gap = int(mark_px * 0.34)
    type_w = wordmark_width(type_px)
    block_h = mark_px + gap + type_px + int(tag_px * 2.4) + (int(tag_px * 1.6) if sub else 0)
    top = (h - block_h) // 2

    img.alpha_composite(mark, ((w - mark_px) // 2, top))

    base = top + mark_px + gap + type_px
    wordmark(draw, ((w - type_w) / 2, base), type_px, body, accent)

    tag_y = base + int(tag_px * 1.9)
    draw.text((w / 2, tag_y), tagline, font=tag_font, fill=body, anchor='ma')

    if sub:
        draw.text((w / 2, tag_y + int(tag_px * 1.7)), sub, font=sub_font,
                  fill=accent, anchor='ma')

    return img


TAGLINE = 'Results, not intentions.'
SUB = 'A Nimiq Pay Mini App'


def build_social():
    out = []

    # X profile picture. Square, and the same squircle as the app icon so the
    # avatar and the launcher icon are recognisably one thing.
    out.append(('public/brand/social/x-avatar-400.png', render(400, True)))

    # X header. The awkward part of this canvas is the bottom left: X lays the
    # profile picture over roughly the first 300px across and the last 180px
    # down, so anything there is hidden behind an avatar on every profile. The
    # lockup is therefore centred rather than set left, which keeps it clear of
    # the avatar and survives the crop X applies on narrow viewports.
    header = canvas(1500, 500, INK)
    d = ImageDraw.Draw(header)
    mark_px, type_px = 132, 104
    type_w = wordmark_width(type_px)
    lockup_w = mark_px + 40 + type_w
    left = (1500 - lockup_w) / 2
    header.alpha_composite(render(mark_px, background=False), (int(left), 150))
    wordmark(d, (left + mark_px + 40, 268), type_px, CREAM, SAGE)
    d.text((750, 320), TAGLINE, font=archivo(38, weight=500, width=100), fill=BONE_DIM, anchor='ma')
    d.text((750, 374), SUB, font=archivo(30, weight=600, width=100), fill=SAGE, anchor='ma')
    out.append(('public/brand/social/x-header-1500x500.png', header))

    # Link preview. This is the one that shows up when the URL is pasted
    # anywhere, so it carries the full pitch.
    out.append(('public/brand/social/og-1200x630.png',
                social(1200, 630, INK, CREAM, SAGE, 150, 104, 34, TAGLINE, SUB)))

    # Square post card, light, for a feed where a black tile reads as an advert.
    out.append(('public/brand/social/post-1080-light.png',
                social(1080, 1080, BONE, INK, SAGE_FLAT, 190, 118, 38, TAGLINE, SUB)))

    # And the same on ink, for a dark feed.
    out.append(('public/brand/social/post-1080-dark.png',
                social(1080, 1080, INK, CREAM, SAGE, 190, 118, 38, TAGLINE, SUB)))

    return out


BONE = CREAM


if __name__ == '__main__':
    for path, size, bg in TARGETS:
        render(size, bg).save(path)
        print(f'  wrote {path}  {size}x{size}')

    os.makedirs('public/brand/social', exist_ok=True)
    for path, img in build_social():
        img.convert('RGB').save(path, quality=95)
        print(f'  wrote {path}  {img.width}x{img.height}')
