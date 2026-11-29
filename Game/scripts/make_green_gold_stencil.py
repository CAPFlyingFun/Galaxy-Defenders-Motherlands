#!/usr/bin/env python3
# ============================================================================
# make_green_gold_stencil.py -- THE GREEN AND GOLD CATSUIT'S FRONT PANELS, as a
# picture of SIGNED DISTANCES the game draws live on her (heroine/fast/
# frontPanels.ts; the look: heroine/looks/greenGoldSuit.ts).
#
# After Joshua's reference (docs/reference/outfits/looks5-6-catsuit-styles-
# green-gold-and-bronze.jpg, the green and gold armoured catsuit): a gold BODICE
# over her bust with a sweetheart top, running on into a gold SHIELD down the
# front of her belly that comes to a point low on her front, a copper edge round
# them, copper STRAPS from her waist down to the top of her thighs in a V, and
# thin green lines over the gold: a seam down her middle and ribs across the
# shield, as the reference's segmented plate.
#
# THE PICTURE is her front as on a design sheet: across, metres to her left and
# right of her middle (HALF_WIDTH each side); up, her trunk (0 her hip joints, 1
# the base of her neck; BOTTOM to TOP). Every shape is written in those numbers
# below, and is the same on both sides (mirrored).
#
# EACH CHANNEL IS A DISTANCE, not a colour: how far a pixel is inside (+) or
# outside (-) its shapes' edge, 128 exactly on it, one step MM_PER_STEP mm. The
# game blends between the picture's pixels and draws the edge where the distance
# crosses 0, so the edge is a clean curve far finer than the pixels.
#   red    the gold panels (the game draws a copper band just outside them)
#   green  the copper straps
#   blue   the green lines (only drawn over the gold)
#
# Run:  python3 scripts/make_green_gold_stencil.py     (writes public/stencils/green-gold-front.png)
# Then the look's numbers (looks/gear.ts `greenGoldSuit`) must match HALF_WIDTH, BOTTOM, TOP and MM_PER_STEP.
# ============================================================================
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

HALF_WIDTH = 0.2            # metres each side of her middle the picture reaches
BOTTOM, TOP = -0.18, 0.92   # her trunk heights at the picture's bottom and top edges
TRUNK_METRES = 0.55         # her trunk's length (hip joints to neck), only to keep the distances' scale even up and across
WIDE, TALL = 512, 768       # the picture's size, pixels (about 0.8 mm each way)
SUPER = 4                   # the shapes are drawn this many times finer, and their distances worked out there
MM_PER_STEP = 0.4           # one step of a channel's value (0..255, 128 the edge): +-51 mm reach
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'stencils', 'green-gold-front.png')

# ---------------------------------------------------------------- the shapes (across in metres, up in trunk heights)

# THE BODICE: its sweetheart top over her bust (dipping between her breasts), its side, and its bottom: under her bust
# it runs on into the shield, one gold piece. (A copper band between them, and then a thin green line, lay in the fold
# under her bust as baked, and over a big bump that fold's skin spreads unevenly: both came out wavy, 2026-11-28.)
BODICE_TOP = [(0.0, 0.695), (0.02, 0.73), (0.05, 0.785), (0.085, 0.812), (0.115, 0.80), (0.14, 0.765), (0.158, 0.725)]
BODICE_BOTTOM = [(0.158, 0.60), (0.1, 0.56), (0.0, 0.55)]
# THE SHIELD down the front of her belly: half its width at each height, to a point low on her front
SHIELD = [(0.6, 0.1), (0.5, 0.112), (0.4, 0.124), (0.3, 0.12), (0.2, 0.098), (0.12, 0.062), (0.06, 0.012)]
# THE COPPER STRAPS: each a line (across, up) from beside her waist down to the top of her thigh, and half its width
STRAP = [(0.152, 0.57), (0.156, 0.45), (0.15, 0.33), (0.132, 0.22), (0.1, 0.12), (0.066, 0.04), (0.04, -0.04), (0.026, -0.1)]
STRAP_HALF = 0.0085
# THE GREEN LINES: the seam down her middle over the shield and between the cups, and the shield's ribs (each a line
# from her middle out and up, as a leaf's veins), half their width (metres)
SEAM = [(0.0, 0.075), (0.0, 0.70)]
RIBS = [[(0.0, 0.43), (0.105, 0.50)], [(0.0, 0.32), (0.112, 0.40)], [(0.0, 0.21), (0.09, 0.29)]]
LINE_HALF = 0.0022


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


def bodice(draw: ImageDraw.ImageDraw, s: int) -> None:
    right = smooth(BODICE_TOP) + smooth(BODICE_BOTTOM)         # her left half's outline, from her middle at the top round to her middle at the bottom
    outline = right + mirrored(list(reversed(right)))
    draw.polygon([to_px(x, y, s) for x, y in outline], fill=255)


def shield(draw: ImageDraw.ImageDraw, s: int) -> None:
    left = smooth([(half, y) for y, half in SHIELD])
    tip = (0.0, SHIELD[-1][0] - 0.012)
    outline = left + [tip] + mirrored(list(reversed(left)))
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
    red = channel(lambda d, s: (bodice(d, s), shield(d, s)))
    green = channel(lambda d, s: (line(d, STRAP, STRAP_HALF, s), line(d, mirrored(STRAP), STRAP_HALF, s)))
    def lines(d, s):
        line(d, SEAM, LINE_HALF, s)
        for rib in RIBS:
            line(d, rib, LINE_HALF, s)
            line(d, mirrored(rib), LINE_HALF, s)
    blue = channel(lines)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    Image.fromarray(np.dstack([red, green, blue])).save(OUT, optimize=True)
    print(f'{OUT}: {WIDE} x {TALL}, {os.path.getsize(OUT) // 1024} KB')


if __name__ == '__main__':
    main()
