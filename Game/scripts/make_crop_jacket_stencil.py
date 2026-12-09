#!/usr/bin/env python3
# ============================================================================
# make_crop_jacket_stencil.py -- THE CRIMSON CROP JACKET'S HEM UNDER HER BUST,
# as a picture of SIGNED DISTANCES the game draws live on her
# (heroine/fast/frontPanels.ts; the look: heroine/looks/cropJacket.ts), as the
# Star Knight's panels are (make_star_knight_stencil.py, whose helpers these are).
#
# WHY (Joshua, 2026-12-08, his circled pictures: "check under the breasts on
# these images... it gets off with a larger belly"): the jacket's hem band was
# paint, and a painted edge is only as fine as her skin's points. Over a big
# belly her skin there is stretched, its points far apart, and the hem's bottom
# edge broke into teeth of charcoal and skin. Drawn live from this picture, the
# band's edges are clean at any belly: in front it is laid on her shape as it is
# NOW (frontPanels.ts `nowWithin`), a level cut across her, not on her skin, which
# the builder's belly shape moves unevenly there (measured: each point up to a
# centimetre off its neighbours at 200 %, and the skin just under the hem pushed
# out over it). The bake (cropJacket.ts `FRONT_LIFT`) raises the jacket's own
# edge three quarters of the way up this band in front, so its teeth stay under it.
#
# THE PICTURE is her front as on a design sheet: across, metres to her left and
# right of her middle (HALF_WIDTH each side); up, her trunk (0 her hip joints, 1
# the base of her neck; BOTTOM to TOP). The band's lines below were MEASURED on
# the jacket as baked at 10 % (its painted band, read off her skin in that frame:
# 2026-12-08), so at a small belly it lies where the painted one did.
#   red    the charcoal hem band (no outline round it)
#   green  the pale glowing line along its top (in the outline's colour), in
#          front, between the side panels, with a gap for the zip
#   blue   the silver zip down the middle of the band (over the red)
#
# Run:  python3 scripts/make_crop_jacket_stencil.py     (writes public/stencils/crop-jacket-front.png)
# Then the look's numbers (looks/gear.ts `cropJacket`) must match HALF_WIDTH, BOTTOM, TOP and MM_PER_STEP.
# ============================================================================
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

HALF_WIDTH = 0.2            # metres each side of her middle the picture reaches
BOTTOM, TOP = 0.5, 0.8      # her trunk heights at the picture's bottom and top edges (only round the hem)
TRUNK_METRES = 0.5          # her trunk's length (hip joints to neck), only to keep the distances' scale even up and across
WIDE, TALL = 512, 384       # the picture's size, pixels
SUPER = 4                   # the shapes are drawn this many times finer, and their distances worked out there
MM_PER_STEP = 0.2           # one step of a channel's value (0..255, 128 the edge): +-25 mm reach (finer: a thin band)
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'stencils', 'crop-jacket-front.png')

# ---------------------------------------------------------------- the lines (across in metres, up in trunk heights)
# Each a level line with a round BELL under the middle of her bust, as the painted hem has (cropJacket.ts `jacketHem`:
# half a cosine, flat on top): (its height away from the bell, how much higher in her middle, how wide the bell is
# each side). Fitted to the band MEASURED as baked at 10 % (within about 3 mm everywhere).
BAND_BOTTOM = (0.597, 0.039, 0.0433)      # the hem
BAND_TOP = (0.635, 0.036, 0.048)          # the band's top (the glowing line's bottom)
GLOW_TOP = (0.646, 0.041, 0.048)          # the glowing line's top
BAND_TO = 0.19                            # the band reaches round to her sides (where her side turns away it fades out)
GLOW_TO = 0.072                           # the glowing line stops where the side panel's glowing seam goes up from it
# THE ZIP: half its width, metres (the painted one's: cropJacket.ts JACKET.zip, about 3.5 mm)
ZIP_HALF = 0.0036


def curve(line, x):
    """A line's height at `across` x: level, with its bell under the middle of her bust."""
    level, rise, half = line
    t = min(1.0, abs(x) / half)
    return level + rise * (0.5 + 0.5 * np.cos(np.pi * t))


def strip(draw, s, lower, upper, x_to, x_from=0.0):
    """The shape between two lines, from x_from to x_to across her left half, and the same on her right."""
    xs = np.linspace(x_from, x_to, 80)
    for sign in (1, -1):
        outline = [(sign * x, curve(lower, x)) for x in xs] + [(sign * x, curve(upper, x)) for x in xs[::-1]]
        draw.polygon([to_px(x, y, s) for x, y in outline], fill=255)


def to_px(x: float, y: float, s: int) -> tuple[float, float]:
    """A place on her front (metres across, trunk height up) as a pixel of the big picture (its top row first)."""
    return ((x + HALF_WIDTH) / (2 * HALF_WIDTH) * WIDE * s, (TOP - y) / (TOP - BOTTOM) * TALL * s)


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
    red = channel(lambda d, s: strip(d, s, BAND_BOTTOM, BAND_TOP, BAND_TO))
    # the glowing line over the band's top, with a gap for the zip
    green = channel(lambda d, s: strip(d, s, BAND_TOP, GLOW_TOP, GLOW_TO, ZIP_HALF))
    # the zip down the middle of the band
    def zip_line(d, s):
        d.polygon([to_px(-ZIP_HALF, BOTTOM, s), to_px(ZIP_HALF, BOTTOM, s), to_px(ZIP_HALF, TOP, s), to_px(-ZIP_HALF, TOP, s)], fill=255)
    blue = channel(zip_line)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    Image.fromarray(np.dstack([red, green, blue])).save(OUT, optimize=True)
    print(f'{OUT}: {WIDE} x {TALL}, {os.path.getsize(OUT) // 1024} KB')


if __name__ == '__main__':
    main()
