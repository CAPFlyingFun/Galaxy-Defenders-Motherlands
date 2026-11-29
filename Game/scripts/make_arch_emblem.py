#!/usr/bin/env python3
# ============================================================================
# make_arch_emblem.py -- THE A.R.C.H. EMBLEM as a small picture the game lays on
# a suit's chest LIVE (heroine/fast/emblem.ts), so it is sharp at any texture
# size (Joshua's phone draws her outfit at 1024: a 6 cm emblem baked into that
# picture would be about 20 pixels across, a smudge).
#
# What it draws (after ChatGPT's board of Mary's and John's suits,
# docs/reference/outfits/mary-john-catsuits-m1-m3-j1-j3.jpg): a triangle drawn
# as a thick outline, a crossbar and a small peak inside it (an "A" that is also
# a mountain), and the letters A.R.C.H. under it.
#
# THE PICTURE IS TWO MASKS, NOT COLOURS, so one picture serves every suit:
#   red channel    the mark (the game paints it in the suit's accent: teal, orange, red, neon green)
#   green channel  the letters (the game paints them in the suit's light colour)
#   alpha          either of them (so the picture can be looked at)
# Each is drawn 4 times larger and shrunk (smooth edges), with an empty border so a
# shape never touches the picture's edge (the game reads past its edge as nothing).
#
# Run:  python3 scripts/make_arch_emblem.py     (writes public/emblems/arch-emblem.png, 512 x 512)
# ============================================================================
import math
import os

from PIL import Image, ImageChops, ImageDraw, ImageFont

SIZE = 512          # the picture's side, pixels
SUPER = 4           # drawn this many times larger, then shrunk: smooth edges
FONT = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'emblems', 'arch-emblem.png')


def mark(draw: ImageDraw.ImageDraw, s: int) -> None:
    """The triangle 'A': an outline, a crossbar, and a small peak rising from its base (all in the big picture's pixels)."""
    cx = s / 2
    top, base, half = 0.08 * s, 0.62 * s, 0.30 * s          # its apex, its base line, half its base
    stroke = 0.052 * s
    outer = [(cx, top), (cx + half, base), (cx - half, base)]
    draw.polygon(outer, fill=255)
    # the hole inside the outline: the same triangle with every side moved in by the stroke. That is the triangle
    # shrunk about its INCENTRE (the point the same distance from all three sides, `r` from each) to (r - stroke) / r.
    (ax, ay), (bx, by), (qx, qy) = outer
    a, b, c = math.dist((bx, by), (qx, qy)), math.dist((ax, ay), (qx, qy)), math.dist((ax, ay), (bx, by))
    ix, iy = (a * ax + b * bx + c * qx) / (a + b + c), (a * ay + b * by + c * qy) / (a + b + c)
    r = abs((bx - ax) * (qy - ay) - (qx - ax) * (by - ay)) / (a + b + c)   # (twice the area over the perimeter)
    k = (r - stroke) / r
    inner = [(ix + (x - ix) * k, iy + (y - iy) * k) for x, y in outer]
    draw.polygon(inner, fill=0)
    # the crossbar, a little under half way up the inside
    bar_y = top + (base - top) * 0.58
    bar_half = half * (bar_y - top) / (base - top) - stroke * 0.6
    draw.rectangle([cx - bar_half, bar_y - stroke * 0.32, cx + bar_half, bar_y + stroke * 0.32], fill=255)
    # the peak: a small filled triangle standing on the base inside the outline, its tip under the crossbar
    ph, pw = (base - top) * 0.2, half * 0.42
    inner_base = inner[1][1]
    draw.polygon([(cx, inner_base - ph), (cx + pw, inner_base), (cx - pw, inner_base)], fill=255)


def letters(draw: ImageDraw.ImageDraw, s: int) -> None:
    """A.R.C.H., centred under the mark, as wide as the mark's base."""
    text = 'A.R.C.H.'
    size = int(0.2 * s)
    font = ImageFont.truetype(FONT, size)
    left, top, right, bottom = draw.textbbox((0, 0), text, font=font)
    # (scaled so the letters are as wide as the triangle's base)
    want = 0.62 * s
    font = ImageFont.truetype(FONT, int(size * want / (right - left)))
    left, top, right, bottom = draw.textbbox((0, 0), text, font=font)
    x = (s - (right - left)) / 2 - left
    y = 0.70 * s - top
    draw.text((x, y), text, fill=255, font=font)


def main() -> None:
    s = SIZE * SUPER
    red = Image.new('L', (s, s), 0)
    green = Image.new('L', (s, s), 0)
    mark(ImageDraw.Draw(red), s)
    letters(ImageDraw.Draw(green), s)
    red = red.resize((SIZE, SIZE), Image.LANCZOS)
    green = green.resize((SIZE, SIZE), Image.LANCZOS)
    alpha = ImageChops.lighter(red, green)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    Image.merge('RGBA', (red, green, Image.new('L', (SIZE, SIZE), 0), alpha)).save(OUT, optimize=True)
    print(f'{OUT}: {SIZE} x {SIZE}, {os.path.getsize(OUT) // 1024} KB')


if __name__ == '__main__':
    main()
