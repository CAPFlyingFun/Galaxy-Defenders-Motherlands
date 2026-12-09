#!/usr/bin/env python3
# ============================================================================
# make_vanguard_stencil.py -- THE VANGUARD'S FRONT, as a picture of SIGNED
# DISTANCES the game draws live on her (heroine/fast/frontPanels.ts; the look:
# heroine/looks/vanguard.ts), as the Star Knight's (make_star_knight_stencil.py,
# whose helpers these are).
#
# After Joshua's board (docs/reference/outfits/04-four-looks-board.png, look 4,
# "Superhero Vanguard"): on her navy suit, a gold EMBLEM high on her chest.
# THE EMBLEM IS OUR OWN (his board's is a known hero's star,
# so not that): a winged V, for Vanguard, with a small diamond over its notch.
# No other lines on her front (all tried, all taken out, 2026-12-08): a line under
# each breast was drawn twice seen from her front (on the underside of her
# breast and on her ribs under it, at the same height); a line down her middle
# smeared sideways where her breasts come near her middle, and stretched blotchy
# over a big belly and her navel. The gold lines she has are painted down her
# side panels (vanguard.ts).
#
# THE PICTURE is her front as on a design sheet: across, metres to her left and
# right of her middle (HALF_WIDTH each side); up, her trunk (0 her hip joints, 1
# the base of her neck; BOTTOM to TOP). Every shape below in those numbers, the
# same on both sides (mirrored).
#   red    the emblem (gold; the game draws a thin gold band just outside it)
#   green  (none)
#   blue   (none)
#
# Run:  python3 scripts/make_vanguard_stencil.py     (writes public/stencils/vanguard-front.png)
# Then the look's numbers (looks/gear.ts `vanguard`) must match HALF_WIDTH, BOTTOM, TOP and MM_PER_STEP.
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
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'stencils', 'vanguard-front.png')

# ---------------------------------------------------------------- the shapes (across in metres, up in trunk heights)
# (her bust: its top about 0.81 up, under it about 0.6; the emblem sits above it, on her upper chest)

# THE V's LEFT ARM (her right the same): from its point on her middle, up and out to its top, back in and down
V_ARM = [(0.0, 0.79), (0.062, 0.905), (0.04, 0.905), (0.0, 0.832)]
# ITS WING, swept out and a little down from the top of the arm
WING = [(0.05, 0.9), (0.1, 0.893), (0.126, 0.878), (0.09, 0.879), (0.056, 0.884)]
# THE DIAMOND over the V's notch (its left half, top to bottom on her middle)
DIAMOND = [(0.0, 0.912), (0.012, 0.888), (0.0, 0.862)]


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
    def emblem(d, s):
        shape(d, V_ARM, s)
        shape(d, WING, s)
        middle_shape(d, DIAMOND, s)
    red = channel(emblem)
    green = np.zeros_like(red)           # (no gold lines: 0 is far outside)
    blue = np.zeros_like(red)            # (no lines over the emblem)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    Image.fromarray(np.dstack([red, green, blue])).save(OUT, optimize=True)
    print(f'{OUT}: {WIDE} x {TALL}, {os.path.getsize(OUT) // 1024} KB')


if __name__ == '__main__':
    main()
