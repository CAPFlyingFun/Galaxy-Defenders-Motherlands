#!/usr/bin/env python3
# =====================================================================================================================
# make_totl_appearance.py -- THE APPEARANCE KIT FOR TOTL: LEGACY (Joshua, 2026-12-12, TOTL card 02.01: "Prepare the
# necessary reusable assets and settings for TOTL without needing to rebake every outfit... our main married couple will
# be Nathan and Aurora Sterling").
#
# Writes exports/totl-legacy/appearance/:
#   appearance.json       every choice (eye colours, brow colours, skin tones, hair styles and colours, body shapes, the
#                         height and width ranges), Aurora's and Nathan's defaults, and for each exported body which
#                         pictures and colours go with it
#   mary-face.png/.json   her FACE MASK (from Game/public/faces/: red her iris's outer colour, green its inner ring, blue
#   john-face.png/.json   her brows; four patches packed in a 256 atlas; `patches[].rect` in the GLB's texture places)
#   mary-skin.png         where her BARE SKIN is in the GLB's texture layout (white skin, black cloth; 1024, grey). The
#   john-skin.png         GLB's own roughness picture cannot tell: the exporter laid each outfit's cloth shine into it
#                         (Mary's catsuit 0.30, her skin 0.42; John's knit 0.45, his skin 0.42-0.48), so it is made
#                         from the bake's own surface picture, as the game tells it (faceColours.ts SKIN_BARE)
# and every hair colour's RAMP (the builder's hairRamp: four stops, linear) with the ramp baked into the GLB's hair picture
# (bodies.<id>.hairBaked), so totlAppearance.ts can recolour the hair exactly as GDM does
# and the colours baked into the GLB's own colour picture there (its skin, measured from that picture, not the bake's).
#
# RUN IT (from Game/): python3 scripts/make_totl_appearance.py
# Again after a new export of mary.glb or john.glb, or a new face mask (scripts/make_face_mask.py).
# =====================================================================================================================
import io
import json
import os
import shutil
import struct
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

GAME = Path(__file__).resolve().parent.parent
REPO = GAME.parent
OUT = REPO / 'exports' / 'totl-legacy' / 'appearance'

# Which game look each exported body was made from (exports/totl-legacy/<id>.json `from.look`), and its head's mask.
BODIES = {'mary': {'head': 'mary', 'glb': 'mary'}, 'john': {'head': 'john', 'glb': 'john'}}
# Bare skin as the bake's roughness tells it (Game/src/heroine/fast/faceColours.ts SKIN_BARE): whole to 0.62, none past 0.74.
SKIN_BARE = (0.62, 0.74)


def glb_images(path: Path):
    """The pictures inside a .glb, and its JSON (materials name which picture is which)."""
    b = path.read_bytes()
    n = struct.unpack('<I', b[12:16])[0]
    js = json.loads(b[20:20 + n])
    off = 20 + n
    length = struct.unpack('<I', b[off:off + 4])[0]
    chunk = b[off + 8:off + 8 + length]

    def image(i: int) -> Image.Image:
        view = js['bufferViews'][js['images'][i]['bufferView']]
        o = view.get('byteOffset', 0)
        return Image.open(io.BytesIO(chunk[o:o + view['byteLength']]))
    return js, image


def body_colour_picture(glb: Path) -> Image.Image:
    """The colour picture of the GLB's 'body' material (her skin and outfit)."""
    js, image = glb_images(glb)
    body = next(m for m in js['materials'] if m.get('name') == 'body')
    tex = body['pbrMetallicRoughness']['baseColorTexture']['index']
    return image(js['textures'][tex]['source']).convert('RGB')


def smoothstep(e0: float, e1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def choices_json(baked_hair: list) -> dict:
    """Every choice and the TOTL defaults, read from the game's own code (looks/appearance.ts, looks/hairChoices.ts)."""
    entry = """
import { EYE_COLOURS, BROW_COLOURS, BROWS_FROM_HAIR, SKIN_TONES, BODY_SHAPES, HEIGHT_RANGE, WIDTH_RANGE, WIDTH_PER_STEP, TOTL_DEFAULTS, OWN } from './src/heroine/looks/appearance';
import { MARY_HAIR_STYLES, JOHN_HAIR_STYLES, HAIR_COLOUR_CHOICES } from './src/heroine/looks/hairChoices';
import { browFromHair, hairRamp } from '@charb/sarahlab/hairColours';
console.log(JSON.stringify({ OWN, EYE_COLOURS, BROW_COLOURS, BROWS_FROM_HAIR, SKIN_TONES, BODY_SHAPES, HEIGHT_RANGE, WIDTH_RANGE, WIDTH_PER_STEP, TOTL_DEFAULTS,
  HAIR: { women: MARY_HAIR_STYLES.map((s) => ({ key: s.key, name: s.name })), men: JOHN_HAIR_STYLES.map((s) => ({ key: s.key, name: s.name })), colours: HAIR_COLOUR_CHOICES.map((c) => ({ ...c, brows: browFromHair(c.colour), ramp: hairRamp(c.colour) })) },
  RAMP_OF: Object.fromEntries((process.env.BAKED_HAIR ?? '').split(',').filter(Boolean).map((h) => [h, hairRamp(h)])) }));
"""
    with tempfile.TemporaryDirectory() as tmp:
        src = GAME / '.totl-appearance-entry.ts'
        src.write_text(entry)
        try:
            out = Path(tmp) / 'entry.mjs'
            subprocess.run([str(GAME / 'node_modules/.bin/esbuild'), str(src), '--bundle', '--platform=node', '--format=esm',
                            f'--alias:@charb={REPO / "Char_B" / "src"}', f'--outfile={out}', '--log-level=warning'], check=True, cwd=GAME)
            env = dict(os.environ, BAKED_HAIR=','.join(baked_hair))
            text = subprocess.run(['node', str(out)], check=True, capture_output=True, text=True, env=env).stdout
        finally:
            src.unlink(missing_ok=True)
    return json.loads(text)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    # (each exported body's hair colour as baked into its GLB's hair picture: the export's look's own, look.json `hair`)
    baked_hair = {}
    for name, b in BODIES.items():
        look = json.loads((REPO / 'exports' / 'totl-legacy' / f"{b['glb']}.json").read_text())['from']['look']
        hair = json.loads((GAME / 'public' / 'heroines' / look / 'look.json').read_text()).get('hair')
        if hair and hair.get('colour'):
            baked_hair[name] = hair['colour']
    choices = choices_json(sorted(set(baked_hair.values())))
    bodies = {}
    for name, b in BODIES.items():
        meta = json.loads((REPO / 'exports' / 'totl-legacy' / f"{b['glb']}.json").read_text())
        look = meta['from']['look']
        # 1. the skin mask, from the bake's surface picture, in the same texture layout as the GLB
        surface = np.asarray(Image.open(GAME / 'public' / 'heroines' / look / 'surface.webp').convert('RGB')).astype(np.float32) / 255
        skin = 1 - smoothstep(SKIN_BARE[0], SKIN_BARE[1], surface[..., 1])
        size = meta['textures']['size']
        mask = Image.fromarray((skin * 255 + 0.5).astype(np.uint8), 'L').resize((size, size), Image.BILINEAR)
        mask.save(OUT / f'{name}-skin.png')
        # 2. the face mask, as the game has it
        face = json.loads((GAME / 'public' / 'faces' / f"{b['head']}.json").read_text())
        shutil.copyfile(GAME / 'public' / 'faces' / f"{b['head']}.png", OUT / f'{name}-face.png')
        # 3. her skin AS THE GLB'S OWN COLOUR PICTURE HAS IT: the median of the plainly bare texels (not her face's
        #    patches, nor the darkest and lightest tenth: creases, shine), in linear light, back to sRGB
        colour = np.asarray(body_colour_picture(REPO / 'exports' / 'totl-legacy' / 'unpacked' / f"{b['glb']}.glb")).astype(np.float32) / 255
        bare = np.asarray(mask.resize(colour.shape[1::-1], Image.BILINEAR)).astype(np.float32) / 255 > 0.98
        h, w = bare.shape
        for p in face['patches']:
            x, y, pw, ph = p['rect']
            bare[int(y * h) - 4:int((y + ph) * h) + 4, int(x * w) - 4:int((x + pw) * w) + 4] = False
        lin = np.where(colour <= 0.04045, colour / 12.92, ((colour + 0.055) / 1.055) ** 2.4)
        luma = lin @ np.array([0.2126, 0.7152, 0.0722])
        lo, hi = np.percentile(luma[bare], [10, 90])
        keep = bare & (luma > lo) & (luma < hi)
        med = np.median(lin[keep], axis=0)
        srgb = np.where(med <= 0.0031308, med * 12.92, 1.055 * med ** (1 / 2.4) - 0.055)
        skin_hex = '#' + ''.join(f'{int(round(c * 255)):02x}' for c in srgb)
        face_out = {k: face[k] for k in ('baked', 'size', 'patches', 'counts', 'fromLook', 'madeAt')}
        face_out['skinInGlb'] = skin_hex
        (OUT / f'{name}-face.json').write_text(json.dumps(face_out, indent=2) + '\n')
        bodies[name] = {
            'glb': f"{b['glb']}.glb", 'fromLook': look,
            'faceMask': f'appearance/{name}-face.png', 'faceMaskJson': f'appearance/{name}-face.json', 'skinMask': f'appearance/{name}-skin.png',
            'baked': {'eyesOuter': face['baked']['outer'], 'eyesInner': face['baked']['inner'], 'brows': face['baked']['brows'], 'skin': skin_hex},
            'skinTexels': int(keep.sum()),
        }
        # (its hair, if it has any: the colour baked into its picture and that colour's ramp, LINEAR, so a shader can
        #  read each texel's place on the ramp back from its red and draw it in another colour's ramp)
        if name in baked_hair:
            bodies[name]['hairBaked'] = {'colour': baked_hair[name], 'ramp': choices['RAMP_OF'][baked_hair[name]]}
        print(f'{name}: {look}, skin {skin_hex} from {int(keep.sum())} texels, skin mask {skin.mean() * 100:.1f}% of the layout')
    doc = {
        'what': 'The appearance kit for TOTL: Legacy, from Galaxy Defenders: Motherlands (README.md, "Appearance").',
        'version': json.loads((GAME / 'package.json').read_text())['version'],
        'own': choices['OWN'],
        'eyes': choices['EYE_COLOURS'], 'brows': choices['BROW_COLOURS'], 'browsFromHair': choices['BROWS_FROM_HAIR'],
        'skin': choices['SKIN_TONES'], 'hair': choices['HAIR'],
        'build': {'shapes': choices['BODY_SHAPES'], 'heightCm': choices['HEIGHT_RANGE'], 'width': choices['WIDTH_RANGE'], 'widthPerStep': choices['WIDTH_PER_STEP']},
        'defaults': choices['TOTL_DEFAULTS'],
        'bodies': bodies,
    }
    (OUT / 'appearance.json').write_text(json.dumps(doc, indent=2) + '\n')
    print('wrote', OUT)


if __name__ == '__main__':
    main()
