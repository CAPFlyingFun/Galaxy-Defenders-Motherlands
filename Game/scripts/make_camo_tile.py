#!/usr/bin/env python3
# ============================================================================
# make_camo_tile.py -- A HUNTER CAMOUFLAGE picture that repeats without a seam,
# for John's camouflage suit (heroine/looks/johnSuit.ts `johnSuitCamo`): the game
# lays it over his suit's own green (looks/gear.ts `clothShine.prints`), from
# three sides as his knit and Mary's prints are, so it needs no seams on him.
#
# HOW. Four woodland colours in blotches: each blotch layer is a smooth random
# pattern (a sum of waves whose sizes all fit the picture a whole number of
# times, so its right edge runs on into its left and its top into its bottom),
# cut at a level so a share of the picture is that colour. The darker layers are
# laid over the lighter ones, as printed camouflage is.
#
# Run:  python3 scripts/make_camo_tile.py     (writes public/fabrics/hunter-camo-tile.png, 512 x 512)
# ============================================================================
import os

import numpy as np
from PIL import Image

SIZE = 512
SEED = 7
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'fabrics', 'hunter-camo-tile.png')
# (the base under everything, then each layer over it: its colour and how much of the picture it covers)
BASE = (38, 56, 42)          # the suit's own hunter green, #26382a
LAYERS = [
    ((74, 88, 46), 0.42),    # olive
    ((70, 55, 36), 0.30),    # earth brown
    ((20, 24, 18), 0.18),    # near black
]


def blotches(rng: np.random.Generator, lowest: int = 2, highest: int = 9) -> np.ndarray:
    """A smooth random pattern that repeats exactly across the picture (waves of whole numbers of repeats)."""
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE * 2 * np.pi
    out = np.zeros((SIZE, SIZE))
    for fx in range(-highest, highest + 1):
        for fy in range(-highest, highest + 1):
            f = np.hypot(fx, fy)
            if f < lowest or f > highest:
                continue
            # (bigger waves stronger: blotches, not speckle)
            out += rng.normal() / f ** 1.6 * np.cos(fx * x + fy * y + rng.uniform(0, 2 * np.pi))
    return out


def main() -> None:
    rng = np.random.default_rng(SEED)
    picture = np.zeros((SIZE, SIZE, 3), np.float64)
    picture[:] = BASE
    for colour, share in LAYERS:
        field = blotches(rng)
        level = np.quantile(field, 1 - share)
        # (a soft edge one pixel wide, so the blotches are not stepped)
        edge = np.clip((field - level) / (field.std() * 0.02) + 0.5, 0, 1)[..., None]
        picture = picture * (1 - edge) + np.array(colour) * edge
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    Image.fromarray(np.round(picture).astype(np.uint8)).save(OUT, optimize=True)
    print(f'{OUT}: {SIZE} x {SIZE}, {os.path.getsize(OUT) // 1024} KB')


if __name__ == '__main__':
    main()
