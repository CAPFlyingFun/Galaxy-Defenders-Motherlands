#!/usr/bin/env python3
# ============================================================================
# make_tone_mask.py -- make a two-tone catsuit's TONE MASK: how much of each texel along her skin's edges is the suit.
#
# (Joshua, 2026-12-15, of the gold & black catsuit's low U at a big belly: "Is the edging for the gold over black rough
# and not a smooth line?"; then "Just fix the edging, collar is fine".)
#
# THE TWO TONES (looks/gear.ts `clothShine.twoTone`, outfitMaterial.ts) draw the top colour wherever her colour picture
# is the suit's own colour (`on`, within 0.03-0.07 of it in linear light). Along an edge where the suit meets her skin
# (a neckline, the oval, her wrists) a texel is PART suit and part skin: that is what makes the edge smooth. Those
# texels are not close enough to the suit's colour, so the old rule left them as they were (a dark mix of black and
# skin, on the gold & black) or, a little closer, drew them in the top colour made as light as the whole texel is (the
# skin in it counted as the suit's brightness: on the black suit up to 5.8 times too light): a DOTTED RIM of dark and
# bright specks, which the one-colour suits do not have.
#
# This script works out, on her colour picture as baked, the SUIT'S SHARE of each texel in a thin band where suit and
# skin meet: the texel as a mix of the suit's colour and her skin's colour there (the skin's own texels nearby
# averaged), and how far along from skin to suit it is. It writes tone.png in her look's folder, the size of her colour
# picture:
#
#   red    the suit's share of the texel (0 skin .. 1 suit), in the band (outside it the old rule's own share)
#   green  the band: 1 where suit and skin meet, fading to 0 three to four texels out (only plain suit or plain skin
#          there, where the old rule and the new give the same)
#
# and adds to its look.json:   "tone": { "on": "#141519", "madeAt": "..." },  "files": { ..., "tone": "tone.png" }
#
# The game (outfitMaterial.ts) draws the band's texels as their skin part plus their share in the top colour, and keeps
# the old rule everywhere else: the collars, the oval's ring and the rest stay as they are.
#
#   python3 scripts/make_tone_mask.py              (every two-tone catsuit's bake)
#   python3 scripts/make_tone_mask.py catsuitBlackLow
#
# RE-RUN IT AFTER RE-BAKING ONE OF THEM (a bake moves her texels). A few seconds each; no browser.
# ============================================================================
import datetime, json, os, sys
import cv2
import numpy as np

# THE BAKES THE TWO TONES ARE DRAWN OVER (looks/bakedAs.ts) and the suit's colour in each (gear.ts `twoTone.on`)
BASES = {f"catsuit{colour}{style}": on for colour, on in (("Gold", "#c8962e"), ("Black", "#141519"), ("Silver", "#a9aeb6")) for style in ("", "Low", "High")}

# GAME TUNING: the old rule's own nearness to the suit's colour (outfitMaterial.ts), the band, how far a texel may lie
# off the line from skin to suit and still be read as a mix of the two
NEAR, FAR = 0.03, 0.07
BAND = 3            # texels from both plain suit and plain skin
SPECK = 64          # a patch of the suit's colour smaller than this (texels) is a speck in another colour's cloth
OFF_FULL, OFF_NONE = 0.035, 0.09

HEROINES = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "heroines")


def linear(c):
    """sRGB 0..1 -> linear light (what the game's shader sees)."""
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make(look: str, on_hex: str) -> None:
    folder = os.path.join(HEROINES, look)
    manifest_path = os.path.join(folder, "look.json")
    manifest = json.load(open(manifest_path))
    colour = cv2.imread(os.path.join(folder, manifest["files"]["albedo"]), cv2.IMREAD_COLOR)[:, :, ::-1]
    size = colour.shape[0]
    A = linear(colour.astype(np.float32) / 255.0).astype(np.float32)
    on = linear(np.array([int(on_hex[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255.0).astype(np.float32)

    # 1. the old rule's share (outfitMaterial.ts `toneHere`)
    h = (1.0 - smoothstep(NEAR, FAR, np.linalg.norm(A - on, axis=2))).astype(np.float32)

    # 1b. SPECKS: a few texels of another cloth that happen to be near the suit's colour (the gold and silver bakes'
    #     trims, a darker shade, have about 900-1900 of them, 1-60 texels each; the suit itself is a few big patches).
    #     The old rule drew them in the top colour: black flecks along the gold trim of the black & gold low U. Kept as
    #     baked (share 0, in the band).
    count, labels, stats, _ = cv2.connectedComponentsWithStats((h > 0.02).astype(np.uint8), connectivity=8)
    small = stats[:, cv2.CC_STAT_AREA] < SPECK
    small[0] = False
    speck = small[labels]

    # 2. PLAIN SKIN, found by its COLOUR (her surface picture is a quarter the size and soft across an edge: by it, the
    #    skin next to the suit read as cloth for several texels and the band below broke up): her skin's usual colour
    #    (the middle of all the bare skin, well away from the suit), then every texel within 8 % of it along the way to
    #    the suit's colour and near that line, and not shiny cloth; one texel in from any edge. (Tried: any colour away
    #    from the suit's, a trim or collar too: its share came out noisy against a trim only a shade off the suit, and
    #    the edges of the black & gold oval's ring and the collars went ragged. Only her skin's edges, then.)
    rough = cv2.imread(os.path.join(folder, manifest["files"]["surface"]), cv2.IMREAD_COLOR)[:, :, 1]
    rough = cv2.resize(rough, (size, size), interpolation=cv2.INTER_LINEAR).astype(np.float32) / 255.0
    bare = (rough < 0.5) & (h < 0.01)
    usual = np.median(A[bare][:: max(1, int(bare.sum()) // 200000)], axis=0)
    toward = on - usual
    t0 = np.clip(((A - usual) @ toward) / max(float(toward @ toward), 1e-6), 0.0, 1.0)
    off0 = np.linalg.norm(A - (usual + t0[:, :, None] * toward), axis=2)
    disc = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    skin_core = cv2.erode(((t0 < 0.08) & (off0 < 0.15) & (rough < 0.7) & (h < 0.01)).astype(np.uint8), disc(1))
    suit = ((h > 0.5) & ~speck).astype(np.uint8)

    # 3. the band: texels within BAND + 2 of plain skin (one in from its edge) and BAND of the suit
    band = (cv2.dilate(skin_core, disc(BAND + 2)) & cv2.dilate(suit, disc(BAND))).astype(np.float32)
    # (faded out over a texel or two, where only plain suit or skin lies: the two rules agree there)
    band_soft = np.clip(cv2.GaussianBlur(band, (0, 0), 0.8) * 1.6, 0.0, 1.0) * cv2.dilate(band, disc(1))

    # 4. her skin's colour about each texel: the plain skin within about 6 texels, averaged
    weight = cv2.GaussianBlur(skin_core.astype(np.float32), (0, 0), 3.0)
    S = np.stack([cv2.GaussianBlur(A[:, :, c] * skin_core, (0, 0), 3.0) for c in range(3)], axis=2) / np.maximum(weight, 1e-6)[:, :, None]

    # 5. in the band: the texel as skin + t (suit - skin); t its suit share, if it lies near that line
    d = on[None, None, :] - S
    t = np.clip(np.sum((A - S) * d, axis=2) / np.maximum(np.sum(d * d, axis=2), 1e-6), 0.0, 1.0)
    off = np.linalg.norm(A - (S + t[:, :, None] * d), axis=2)
    trust = (1.0 - smoothstep(OFF_FULL, OFF_NONE, off)) * (weight > 0.02)
    share = np.where(band > 0, np.maximum(h, trust * t + (1.0 - trust) * h), h)
    share = np.where(speck, 0.0, share)
    band_soft = np.maximum(band_soft, cv2.dilate(speck.astype(np.uint8), disc(1)).astype(np.float32))

    out = np.zeros((size, size, 3), np.uint8)
    out[:, :, 0] = np.round(np.clip(share, 0, 1) * 255)
    out[:, :, 1] = np.round(np.clip(band_soft, 0, 1) * 255)
    cv2.imwrite(os.path.join(folder, "tone.png"), out[:, :, ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 9])

    manifest["tone"] = {"on": on_hex, "madeAt": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")}
    manifest["files"]["tone"] = "tone.png"
    open(manifest_path, "w").write(json.dumps(manifest, indent=2) + "\n")
    fixed = int(((band > 0) & (share - h > 0.05)).sum())
    print(f"{look}: band {int(band.sum())} texels, {fixed} given more of the top colour than before, "
          f"{int(small.sum())} specks ({int(speck.sum())} texels) kept as baked, "
          f"tone.png {os.path.getsize(os.path.join(folder, 'tone.png')) // 1024} KB")


if __name__ == "__main__":
    looks = sys.argv[1:] or list(BASES)
    for look in looks:
        if look not in BASES:
            sys.exit(f"{look} is not a two-tone catsuit's bake ({', '.join(BASES)})")
        make(look, BASES[look])
