#!/usr/bin/env python3
# ============================================================================
# make_star_knight_stencil.py -- THE STAR KNIGHT'S FRONT, as a picture of
# SIGNED DISTANCES the game draws live on her (heroine/fast/frontPanels.ts; the
# look: heroine/looks/starKnight.ts), as the green and gold catsuit's
# (make_green_gold_stencil.py, whose helpers these are).
#
# After Joshua's board (docs/reference/outfits/04-four-looks-board.png, look 3,
# "Fantasy Star Knight"): on her black suit, a CRIMSON cup over each breast and
# crimson down each side of her waist, edged in gold; a gold CREST between her
# breasts; a gold V from her collar down to it; two gold lines down the front of
# her belly to her belt; fine gold filigree over the crimson.
#
# THE PICTURE is her front as on a design sheet: across, metres to her left and
# right of her middle (HALF_WIDTH each side); up, her trunk (0 her hip joints, 1
# the base of her neck; BOTTOM to TOP). Every shape is written in those numbers
# below, and is the same on both sides (mirrored).
#   red    the crimson panels (the game draws a gold band just outside them)
#   green  the gold crest, V and lines (in the outline's colour)
#   blue   the gold filigree (only drawn over the crimson)
#
# Run:  python3 scripts/make_star_knight_stencil.py     (writes public/stencils/star-knight-front.png)
# Then the look's numbers (looks/gear.ts `starKnight`) must match HALF_WIDTH, BOTTOM, TOP and MM_PER_STEP.
# ============================================================================
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

HALF_WIDTH = 0.2            # metres each side of her middle the picture reaches
BOTTOM, TOP = -0.1, 1.06    # her trunk heights at the picture's bottom and top edges
TRUNK_METRES = 0.55         # her trunk's length (hip joints to neck), only to keep the distances' scale even up and across
WIDE, TALL = 512, 768       # the picture's size, pixels
SUPER = 4                   # the shapes are drawn this many times finer, and their distances worked out there
MM_PER_STEP = 0.4           # one step of a channel's value (0..255, 128 the edge): +-51 mm reach
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'stencils', 'star-knight-front.png')

# ---------------------------------------------------------------- the shapes (across in metres, up in trunk heights)
# (her bust, as the green and gold's bodice measured it: under it about 0.6 up, its top about 0.81, out to 0.16 across)

# THE CRIMSON CUP over her left breast (her right the same): from beside her middle under her bust, up the inside (a
# black gap down her middle for the crest), over the top, round the outside and back under it.
CUP = [(0.024, 0.595), (0.021, 0.68), (0.04, 0.765), (0.085, 0.80), (0.128, 0.778), (0.156, 0.725), (0.16, 0.655), (0.13, 0.598), (0.075, 0.585)]
# THE CRIMSON DOWN HER SIDE, from under her bust to her belt, outside the gold line down her belly
SIDE = [(0.10, 0.565), (0.158, 0.578), (0.16, 0.42), (0.152, 0.25), (0.135, 0.09), (0.088, 0.08), (0.084, 0.25), (0.088, 0.42)]
# THE GOLD CREST between her breasts: a long kite from under her bust up to just under her collarbones (her left half,
# from its top on her middle round to its bottom on her middle)
CREST = [(0.0, 0.86), (0.007, 0.80), (0.017, 0.735), (0.032, 0.705), (0.017, 0.675), (0.008, 0.63), (0.0, 0.585)]
# THE GOLD V from beside her collar down to the crest's top, and the GOLD LINES down her belly, half their width
V_LINE = [(0.055, 1.0), (0.03, 0.93), (0.008, 0.86)]
BELLY_LINE = [(0.062, 0.585), (0.056, 0.45), (0.058, 0.3), (0.066, 0.16), (0.072, 0.08)]
GOLD_HALF = 0.0048
# THE FILIGREE over each cup and down each side: thin gold curves
FILIGREE = [
    [(0.035, 0.62), (0.07, 0.69), (0.118, 0.735)],
    [(0.085, 0.605), (0.118, 0.655), (0.145, 0.69)],
    [(0.105, 0.52), (0.128, 0.40), (0.124, 0.27)],
]
LINE_HALF = 0.0024


def smooth(points: list[tuple[float, float]], steps: int = 16) -> list[tuple[float, float]]:
    """A smooth curve through the points (Catmull-Rom: through every point, its ends kept), so no corner shows between them."""
    p = [points[0]] + points + [points[-1]]
    out = []
    for i in range(1, len(p) - 2):
        (x0, y0), (x1, y1), (x2, y2), (x3, y3) = p[i - 1], p[i], p[i + 1], p[i + 2]
        for k in range(steps):
            t = k / steps
            t2, t3 = t * t, t * t * t
            out.append((0.5 * (2 * x1 + (-x0 + x2) * t + (2 * x0 - 5 * x1 + 4 * x2 - x3) * t2 + (-x0 + 3 * x1 - 3 * x2 + x3) * t3),
                        0.5 * (2 * y1 + (-y0 + y2) * t + (2 * y0 - 5 * y1 + 4 * y2 - y3) * t2 + (-y0 + 3 * y1 - 3 * y2 + y3) * t3)))
    out.append(points[-1])
    return out


def to_px(x: float, y: float, s: int) -> tuple[float, float]:
    """A place on her front (metres across, trunk height up) as a pixel of the big picture (its top row first)."""
    return ((x + HALF_WIDTH) / (2 * HALF_WIDTH) * WIDE * s, (TOP - y) / (TOP - BOTTOM) * TALL * s)


def mirrored(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """The same line on her other side (across turned the other way)."""
    return [(-x, y) for x, y in points]


def shape(draw: ImageDraw.ImageDraw, points: list[tuple[float, float]], s: int, both: bool = True) -> None:
    """A closed smooth shape through the points (her left side), and the same on her right when `both`."""
    outline = smooth(points + [points[0]])
    draw.polygon([to_px(x, y, s) for x, y in outline], fill=255)
    if both:
        draw.polygon([to_px(x, y, s) for x, y in mirrored(outline)], fill=255)


def middle_shape(draw: ImageDraw.ImageDraw, half: list[tuple[float, float]], s: int) -> None:
    """A shape across her middle: `half` its left half from its top (on her middle) round to its bottom (on her middle)."""
    left = smooth(half)
    outline = left + mirrored(list(reversed(left)))
    draw.polygon([to_px(x, y, s) for x, y in outline], fill=255)


def line(draw: ImageDraw.ImageDraw, points: list[tuple[float, float]], half: float, s: int) -> None:
    """A line of round-ended strokes through the points, `half` metres either side of it."""
    px = [to_px(x, y, s) for x, y in (smooth(points) if len(points) > 2 else points)]
    r = half / (2 * HALF_WIDTH) * WIDE * s
    draw.line(px, fill=255, width=max(1, round(2 * r)), joint='curve')
    for x, y in (px[0], px[-1]):
        draw.ellipse([x - r, y - r, x + r, y + r], fill=255)


def distances(mask: np.ndarray, s: int) -> np.ndarray:
    """Signed distance in mm (+ inside), worked out on the big picture and shrunk to the picture's size."""
    inside = mask > 127
    # (each big pixel's size in metres, across and up: about the same, so the distances are even both ways)
    sx = 2 * HALF_WIDTH / (WIDE * s)
    sy = (TOP - BOTTOM) * TRUNK_METRES / (TALL * s)
    d = distance_transform_edt(inside, sampling=(sy, sx)) - distance_transform_edt(~inside, sampling=(sy, sx))
    d = d.reshape(TALL, s, WIDE, s).mean(axis=(1, 3))
    return d * 1000


def channel(painter, s: int = SUPER) -> np.ndarray:
    big = Image.new('L', (WIDE * s, TALL * s), 0)
    painter(ImageDraw.Draw(big), s)
    mm = distances(np.asarray(big), s)
    return np.clip(np.round(128 + mm / MM_PER_STEP), 0, 255).astype(np.uint8)


def main() -> None:
    red = channel(lambda d, s: (shape(d, CUP, s), shape(d, SIDE, s)))
    def gold(d, s):
        middle_shape(d, CREST, s)
        for path in (V_LINE, BELLY_LINE):
            line(d, path, GOLD_HALF, s)
            line(d, mirrored(path), GOLD_HALF, s)
    green = channel(gold)
    def lines(d, s):
        for path in FILIGREE:
            line(d, path, LINE_HALF, s)
            line(d, mirrored(path), LINE_HALF, s)
    blue = channel(lines)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    Image.fromarray(np.dstack([red, green, blue])).save(OUT, optimize=True)
    print(f'{OUT}: {WIDE} x {TALL}, {os.path.getsize(OUT) // 1024} KB')


if __name__ == '__main__':
    main()
