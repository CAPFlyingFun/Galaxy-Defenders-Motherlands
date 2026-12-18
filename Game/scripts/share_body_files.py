"""
share_body_files.py -- ONE copy of what every outfit of a body shares (v0.2.212; Joshua, 2026-12-17: "what is eating up
all that file size and can we compress and consolidate when possible?").

WHY. Each outfit's folder (public/heroines/<look>/) carried four things that are really the BODY's, not the outfit's,
so the site held 44 copies of each (measured, 2026-12-17):
  skinHeight  her skin's depth (skinTexture.ts), only ever read on her BARE skin, and her bare skin is the same picture
              in every outfit (95-99 % of the texels bare in two outfits are within 4 of 255 of each other):
              242 MB packed + 28 MB WebP
  normal      her surface relief: the builder's skin relief on bare skin, FLAT under cloth (99.5 % of cloth texels
              within 3 of 255 of flat), and the bare skin's relief the same in every outfit (99.3 % within 3):
              85 MB packed + 15 MB WebP
  shape.bin   where each point of her body is (shapeFile.ts): its texture places and bone weights byte for byte the
              same in every outfit of a body, its points' places a few hundredths of a millimetre apart: 109 MB
So this script writes, for each body (public/bodies/female/ for her, public/bodies/male/ for John):
  skinHeight.webp/.ktx2   her skin's depth, made by the lab's recipe (make_skin_height.py `height_from_rgb`) from her
                          BARE SKIN's colour gathered from every outfit: each texel's colour is the average of the
                          outfits where it is bare skin, and texels never bare are filled in from round them (so no
                          cloth edge is in it: the old per-outfit pictures had a ridge along every hem)
  normal.webp/.ktx2       her SKIN's relief, each texel the average of the outfits where it is bare skin (flat where it
                          never is); the game lays it FLAT under cloth itself, by the outfit's own surface picture
                          (outfitMaterial.ts `flatUnderCloth`), which is what each outfit's own picture had
  shape.bin               one body shape (shapeFile.ts, version 1): each point at the middle (median) of its places
                          in the outfits, the texture places and bone weights they share
and each outfit keeps only `shape-changes.bin` (shapeFile.ts version 2, packed with gzip): how far each of its points
is from the body's (about 20-40 KB, was 2.4 MB), which the game adds back exactly as it loads (to 0.015 mm: the shared
box's step). Its look.json gets `bodyFiles` (where they are) and loses `packed.normal`/`packed.skinHeight`; its own
skinHeight.*, normal.ktx2 and shape.bin are deleted. Its albedo.webp and normal.webp STAY in the folder: they are the
bake's own pictures, which the scripts read (this one, make_tone_mask.py, make_palette_mask.py, the clothing library),
and the BUILD leaves them out of the site (vite.config.ts `pwa`: the game reads the packed albedo.ktx2, and if that
ever fails its albedo-small.webp).

RUN IT after re-baking any outfit (after make_ktx2.py):
    python3 scripts/share_body_files.py --join <outfit> ...   (v0.2.213: just those outfits join the body's files as
                                                              they are; nothing else is rewritten. The usual way)
    python3 scripts/share_body_files.py            (both bodies' files made again from every outfit)
    python3 scripts/share_body_files.py female     (her outfits only)
It is safe to run again: an outfit already sharing is read back through the body's current files first. It checks
every outfit's shape against what it had (to 0.02 mm) and stops before writing anything if one does not match.
"""
import gzip
import json
import os
import struct
import sys
import tempfile
from datetime import datetime, timezone

import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_skin_height import height_from_rgb  # noqa: E402  (the lab's recipe, one place)
from make_ktx2 import pack_one, MIN_PSNR  # noqa: E402

GAME = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEROINES = os.path.join(GAME, 'public', 'heroines')
BODIES = os.path.join(GAME, 'public', 'bodies')
# which builder body each folder of shared files is for (look.json `body`; a look with none is on hers)
BODY_OF = {'v2-body': 'female', 'male-base': 'male'}
# BARE SKIN: where the outfit's surface picture's green (its roughness) is under this. The game reads skin under 0.58
# and cloth from 0.62 (skinTexture.ts SKIN_BELOW, outfitMaterial.ts CLOTH_FROM); a little under, so a soft cloth edge
# is never taken for skin.
BARE_BELOW = 0.52
# (texels at the very edge of the bare skin are left to the others: the colour picture's edge mixes skin and cloth)
ERODE_COLOUR, ERODE_NORMAL = 3, 1
SHAPE_SIZES = {'position': 6, 'normal': 3, 'uv': 4, 'skinIndex': 4, 'skinWeight': 4}
# the most a point may be off its own place once its changes are added back (the body file's units: about metres)
SHAPE_TOLERANCE = 2e-5
# `--join`: the furthest a re-baked outfit's point may lie outside the body's box and still be held onto its edge
HELD_IN = 5e-4


# ---- the shape files (the same format as Game/src/heroine/fast/shapeFile.ts) -------------------------------------
def read_gdms(data: bytes) -> tuple[dict, int]:
    """A shape file's header and where its arrays start (after gzip is taken off, if it has it)."""
    if data[:4] != b'GDMS':
        raise ValueError('not a shape file')
    n = struct.unpack('<I', data[4:8])[0]
    return json.loads(data[8:8 + n]), 8 + n


def unpack_full(data: bytes) -> dict:
    """A version 1 shape file's arrays, as stored (position steps, normal bytes, uv steps, bones, weights)."""
    header, start = read_gdms(data)
    if header['version'] != 1:
        raise ValueError('expected a full (version 1) shape file')
    n = header['count']
    out = {'count': n, 'box': (header['sections']['position']['min'], header['sections']['position']['size'])}
    for name, section in header['sections'].items():
        at = start + section['offset']
        kind = {'u16': np.uint16, 'i8': np.int8, 'u8': np.uint8}[section['type']]
        out[name] = np.frombuffer(data, kind, n * section['itemSize'], at).copy()
    return out


def pack_full(shape: dict) -> bytes:
    """A version 1 shape file from arrays as stored (shapeFile.ts packShape's layout exactly)."""
    parts, sections, offset = [], {}, 0
    for name, kind, item in (('position', 'u16', 3), ('normal', 'i8', 3), ('uv', 'u16', 2), ('skinIndex', 'u8', 4), ('skinWeight', 'u8', 4)):
        raw = shape[name].tobytes()
        section = {'type': kind, 'itemSize': item, 'offset': offset}
        if name == 'position':
            section = {'type': kind, 'itemSize': item, 'min': list(shape['box'][0]), 'size': list(shape['box'][1]), 'offset': offset}
        sections[name] = section
        parts.append(raw + b'\0' * ((-len(raw)) % 4))
        offset += len(parts[-1])
    return with_header({'version': 1, 'count': shape['count'], 'sections': sections}, parts)


def with_header(header: dict, parts: list[bytes]) -> bytes:
    text = json.dumps(header, separators=(',', ':'))
    text += ' ' * ((-len(text)) % 4)
    head = text.encode()
    return b'GDMS' + struct.pack('<I', len(head)) + head + b''.join(parts)


def positions_of(shape: dict) -> np.ndarray:
    """A shape's points in the body file's units (float64, n x 3)."""
    lo, size = np.array(shape['box'][0]), np.array(shape['box'][1])
    return lo + shape['position'].reshape(-1, 3).astype(np.float64) / 65535 * size


def pack_changes(look: dict, base: dict) -> bytes:
    """A version 2 shape file: the look's points' steps less the body's, and its normals' bytes less the body's, packed
    with gzip. Both wrap round (16 and 8 bits): added back the same way, they are exactly the look's again."""
    pos_delta = (look['position'].astype(np.int32) - base['position'].astype(np.int32)).astype(np.int16)
    nrm_delta = (look['normal'].astype(np.int16) - base['normal'].astype(np.int16)).astype(np.int8)
    raw_p, raw_n = pos_delta.tobytes(), nrm_delta.tobytes()
    raw_n += b'\0' * ((-len(raw_n)) % 4)
    header = {'version': 2, 'count': look['count'], 'base': 'shape.bin',
              'sections': {'position': {'type': 'i16', 'itemSize': 3, 'offset': 0},
                           'normal': {'type': 'i8', 'itemSize': 3, 'offset': len(raw_p)}}}
    return gzip.compress(with_header(header, [raw_p, raw_n]), compresslevel=9, mtime=0)


def apply_changes(changes: bytes, base: dict) -> dict:
    """The look's full shape from the body's and its changes (as the game does: shapeFile.ts applyShapeChanges)."""
    data = gzip.decompress(changes) if changes[:2] == b'\x1f\x8b' else changes
    header, start = read_gdms(data)
    n = header['count']
    p, q = header['sections']['position'], header['sections']['normal']
    dp = np.frombuffer(data, np.int16, n * 3, start + p['offset'])
    dn = np.frombuffer(data, np.int8, n * 3, start + q['offset'])
    out = dict(base)
    out['position'] = ((base['position'].astype(np.int32) + dp.astype(np.int32)) & 0xFFFF).astype(np.uint16)
    out['normal'] = ((base['normal'].astype(np.int16) + dn.astype(np.int16) + 128) % 256 - 128).astype(np.int8)
    return out


# ---- pictures ----------------------------------------------------------------------------------------------------
def load_rgb(path: str, size: int) -> np.ndarray:
    picture = Image.open(path).convert('RGB')
    if picture.size != (size, size):
        picture = picture.resize((size, size), Image.LANCZOS)
    return np.asarray(picture)


def bare_mask(folder: str, size: int, erode: int) -> np.ndarray:
    """Where the outfit is bare skin, at `size` (its surface picture is 1024: scaled up smoothly, then thresholded)."""
    surface = Image.open(os.path.join(folder, 'surface.webp')).convert('RGB').getchannel('G')
    if surface.size != (size, size):
        surface = surface.resize((size, size), Image.BILINEAR)
    bare = (np.asarray(surface) < BARE_BELOW * 255).astype(np.uint8)
    if erode:
        bare = cv2.erode(bare, np.ones((2 * erode + 1, 2 * erode + 1), np.uint8))
    return bare.astype(bool)


def push_pull(values: np.ndarray, known: np.ndarray) -> np.ndarray:
    """Fill the texels not `known` from the known ones round them (a picture pyramid: averaged down where known, then
    each gap takes the smooth value from the level above). values: h x w x c float32; known: h x w bool."""
    levels = []
    v = values * known[..., None]
    w = known.astype(np.float32)
    while v.shape[0] > 1:
        levels.append((v, w))
        h = v.shape[0] // 2
        v = v.reshape(h, 2, h, 2, -1).sum(axis=(1, 3))
        w = w.reshape(h, 2, h, 2).sum(axis=(1, 3))
    result = v / np.maximum(w, 1e-6)[..., None]
    for v, w in reversed(levels):
        here = v / np.maximum(w, 1e-6)[..., None]
        size = v.shape[0]
        above = cv2.resize(result, (size, size), interpolation=cv2.INTER_LINEAR)
        if above.ndim == 2:
            above = above[..., None]
        a = np.minimum(w, 1.0)[..., None]
        result = a * here + (1 - a) * above
    return result


def save_webp(array: np.ndarray, path: str, quality: int) -> None:
    Image.fromarray(array).save(path, quality=quality, method=6)


# ---- one body ----------------------------------------------------------------------------------------------------
def share(body: str) -> None:
    looks = []
    for name in sorted(os.listdir(HEROINES)):
        path = os.path.join(HEROINES, name, 'look.json')
        if not os.path.exists(path):
            continue
        manifest = json.load(open(path))
        if BODY_OF.get(manifest.get('body', 'v2-body')) == body:
            looks.append((name, manifest))
    if not looks:
        print(f'{body}: no outfits')
        return
    out = os.path.join(BODIES, body)
    os.makedirs(out, exist_ok=True)
    print(f'{body}: {len(looks)} outfits: {", ".join(n for n, _ in looks)}')

    # 1. THE SHAPES, as each outfit has them now (an outfit already sharing: through the body's current shape)
    old_base_path = os.path.join(out, 'shape.bin')
    old_base = unpack_full(open(old_base_path, 'rb').read()) if os.path.exists(old_base_path) else None
    shapes = {}
    for name, manifest in looks:
        folder = os.path.join(HEROINES, name)
        file = manifest['files']['shape']
        data = open(os.path.join(folder, file), 'rb').read()
        if data[:2] == b'\x1f\x8b' or read_gdms(data)[0]['version'] == 2:
            if old_base is None:
                sys.exit(f'{name}: its shape is changes from a body shape that is not there ({old_base_path})')
            shapes[name] = apply_changes(data, old_base)
        else:
            shapes[name] = unpack_full(data)
    first = shapes[looks[0][0]]
    for name, shape in shapes.items():
        for part in ('uv', 'skinIndex', 'skinWeight'):
            if shape['count'] != first['count'] or not np.array_equal(shape[part], first[part]):
                sys.exit(f'{name}: its {part} is not the same as {looks[0][0]}\'s, so it cannot share a body shape')
    # the body's shape: every point at the middle of its places in the outfits, in one box round all of them
    places = np.stack([positions_of(s) for s in shapes.values()])
    lo, hi = places.min(axis=(0, 1)), places.max(axis=(0, 1))
    size = np.maximum(hi - lo, 1e-9)
    step = lambda p: np.clip(np.round((p - lo) / size * 65535), 0, 65535).astype(np.uint16)  # noqa: E731
    base = dict(first)
    base['box'] = (lo.tolist(), size.tolist())
    base['position'] = step(np.median(places, axis=0)).reshape(-1)
    base['normal'] = np.clip(np.round(np.median(np.stack([s['normal'] for s in shapes.values()]).astype(np.float32), axis=0)), -127, 127).astype(np.int8)
    changes, worst = {}, 0.0
    for name, shape in shapes.items():
        mine = dict(shape)
        mine['position'] = step(positions_of(shape)).reshape(-1)   # (its points in the shared box)
        changes[name] = pack_changes(mine, base)
        back = apply_changes(changes[name], base)
        off = np.abs(positions_of({**back, 'box': base['box']}) - positions_of(shape)).max()
        if off > SHAPE_TOLERANCE or not np.array_equal(back['normal'], shape['normal']):
            sys.exit(f'{name}: its shape did not come back the same ({off:.6f} off): nothing written')
        worst = max(worst, off)
    base_bytes = pack_full(base)
    print(f'  shape: one body {len(base_bytes) / 1e6:.2f} MB; changes {sum(map(len, changes.values())) / 1e6:.2f} MB in all '
          f'(was {sum(os.path.getsize(os.path.join(HEROINES, n, m["files"]["shape"])) for n, m in looks) / 1e6:.1f} MB); '
          f'every point back within {worst * 1000:.3f} thousandths of a unit')

    # 2. HER SKIN'S RELIEF (2048): the average of the outfits' relief where each is bare skin; flat where none is
    total = np.zeros((2048, 2048, 3), np.float32)
    count = np.zeros((2048, 2048), np.uint16)
    for name, _ in looks:
        folder = os.path.join(HEROINES, name)
        bare = bare_mask(folder, 2048, ERODE_NORMAL)
        n = load_rgb(os.path.join(folder, 'normal.webp'), 2048).astype(np.float32) / 127.5 - 1
        total[bare] += n[bare]
        count += bare
    flat = np.array([0.0, 0.0, 1.0], np.float32)
    total[count == 0] = flat
    total /= np.maximum(np.linalg.norm(total, axis=2, keepdims=True), 1e-6)
    normal = np.clip(np.round((total + 1) * 127.5), 0, 255).astype(np.uint8)
    save_webp(normal, os.path.join(out, 'normal.webp'), 95)
    print(f'  normal: bare skin in some outfit on {(count > 0).mean() * 100:.1f} % of the picture')

    # 3. HER SKIN'S DEPTH (4096): her bare skin's colour from every outfit, the rest filled in, then the lab's recipe
    total = np.zeros((4096, 4096, 3), np.float32)
    count = np.zeros((4096, 4096), np.uint16)
    for name, _ in looks:
        folder = os.path.join(HEROINES, name)
        bare = bare_mask(folder, 4096, ERODE_COLOUR)
        colour = load_rgb(os.path.join(folder, 'albedo.webp'), 4096)
        total[bare] += colour[bare]
        count += bare
    known = count > 0
    skin = push_pull(total / np.maximum(count, 1)[..., None] / 255, known)
    height = height_from_rgb(skin.astype(np.float64))
    grey = (height * 255).round().astype(np.uint8)
    save_webp(np.dstack([grey, grey, grey]), os.path.join(out, 'skinHeight.webp'), 90)
    print(f'  skin depth: bare skin in some outfit on {known.mean() * 100:.1f} % of the picture, middle {height.mean():.3f}')

    # 4. PACKED for the graphics chip (make_ktx2.py's own way, checked the same)
    with tempfile.TemporaryDirectory() as work:
        for name, colour, normal_map in (('normal', False, True), ('skinHeight', False, False)):
            _, mb, quality = pack_one(out, name, colour, normal_map, work)
            print(f'  {name}.ktx2: {mb:.2f} MB, {quality:.1f} dB')
            if quality < MIN_PSNR:
                sys.exit(f'  {name}.ktx2 is under {MIN_PSNR} dB: nothing else written')
    with open(old_base_path, 'wb') as f:
        f.write(base_bytes)

    # 5. EACH OUTFIT: its changes, its look.json, and its own copies of the body's files let go
    made = datetime.now(timezone.utc).isoformat(timespec='seconds')
    for name, manifest in looks:
        folder = os.path.join(HEROINES, name)
        with open(os.path.join(folder, 'shape-changes.bin'), 'wb') as f:
            f.write(changes[name])
        manifest['files']['shape'] = 'shape-changes.bin'
        packed = manifest.get('packed')
        if packed:
            packed.pop('normal', None)
            packed.pop('skinHeight', None)
        manifest['bodyFiles'] = {'folder': body, 'normal': 'normal.ktx2', 'normalWebp': 'normal.webp',
                                 'skinHeight': 'skinHeight.ktx2', 'skinHeightWebp': 'skinHeight.webp',
                                 'shape': 'shape.bin', 'madeAt': made}
        with open(os.path.join(folder, 'look.json'), 'w') as f:
            json.dump(manifest, f, indent=2)
            f.write('\n')
        for gone in ('shape.bin', 'skinHeight.webp', 'skinHeight.ktx2', 'normal.ktx2'):
            path = os.path.join(folder, gone)
            if os.path.exists(path):
                os.remove(path)
    print(f'  {len(looks)} outfits now share public/bodies/{body}/')


# ---- one or a few outfits joining the body's files as they are -------------------------------------------------------
def join(names: list[str]) -> None:
    """
    RE-BAKED OUTFITS JOIN THE BODY'S FILES AS THEY ARE (v0.2.213): each named outfit's own shape is written as changes
    from the body's shape already there, and it is pointed at the body's skin relief and depth, which are not made again.
    So re-baking a few outfits rewrites those few and nothing else (`share` remakes the body's files from every outfit,
    and so every outfit's changes and every phone's copy of them). Stops, writing nothing for that outfit, if its texture
    places or bones differ from the body's, or a point of it lies outside the body's box (then run `share` for the body).
    Says how well its bare skin's relief matches the body's (the body's is drawn on its bare skin in the game).
    """
    for name in names:
        folder = os.path.join(HEROINES, name)
        manifest = json.load(open(os.path.join(folder, 'look.json')))
        body = BODY_OF.get(manifest.get('body', 'v2-body'))
        out = os.path.join(BODIES, body)
        base = unpack_full(open(os.path.join(out, 'shape.bin'), 'rb').read())
        # the body's files as its other outfits name them (the same `madeAt`, so a phone's copy of them stays good)
        shared = None
        for other in sorted(os.listdir(HEROINES)):
            path = os.path.join(HEROINES, other, 'look.json')
            if other != name and os.path.exists(path):
                m = json.load(open(path))
                if m.get('bodyFiles', {}).get('folder') == body:
                    shared = m['bodyFiles']
                    break
        if shared is None:
            sys.exit(f'{name}: no other outfit of the {body} body shares its files yet: run `share` for it')
        data = open(os.path.join(folder, manifest['files']['shape']), 'rb').read()
        shape = apply_changes(data, base) if data[:2] == b'\x1f\x8b' or read_gdms(data)[0]['version'] == 2 else unpack_full(data)
        for part in ('uv', 'skinIndex', 'skinWeight'):
            if shape['count'] != base['count'] or not np.array_equal(shape[part], base[part]):
                sys.exit(f'{name}: its {part} is not the body\'s, so it cannot share its shape: nothing written for it')
        lo, size = np.array(base['box'][0]), np.array(base['box'][1])
        places = positions_of(shape)
        # A re-bake moves her points a little from bake to bake (up to about 0.6 thousandths on John: the breath and
        # the builder's crease worker are never caught at quite the same moment). A point just past the body's box
        # (under HELD_IN outside it) is held onto its edge: far less than can be seen, and it saves remaking the body's
        # files and every one of its outfits' changes for it. Further out, the body's files must be made again.
        outside = np.maximum(lo - places, places - (lo + size)).max(axis=1)
        if outside.max() > HELD_IN:
            sys.exit(f'{name}: a point of it lies {outside.max() * 1000:.2f} thousandths outside the body\'s box: '
                     f'run `share` for {body}: nothing written for it')
        held = int((outside > 0).sum())
        places = np.clip(places, lo, lo + size)
        steps = np.round((places - lo) / size * 65535)
        mine = dict(shape)
        mine['box'] = base['box']
        mine['position'] = steps.astype(np.uint16).reshape(-1)
        changes = pack_changes(mine, base)
        back = apply_changes(changes, base)
        off = np.abs(positions_of({**back, 'box': base['box']}) - places).max()
        if off > SHAPE_TOLERANCE or not np.array_equal(back['normal'], shape['normal']):
            sys.exit(f'{name}: its shape did not come back the same ({off:.6f} off): nothing written for it')
        # its bare skin's relief against the body's (the game draws the body's there)
        bare = bare_mask(folder, 2048, ERODE_NORMAL)
        own = load_rgb(os.path.join(folder, 'normal.webp'), 2048).astype(np.int16)
        body_normal = load_rgb(os.path.join(out, 'normal.webp'), 2048).astype(np.int16)
        within = (np.abs(own - body_normal).max(axis=2)[bare] <= 3).mean() * 100 if bare.any() else 100.0
        with open(os.path.join(folder, 'shape-changes.bin'), 'wb') as f:
            f.write(changes)
        manifest['files']['shape'] = 'shape-changes.bin'
        packed = manifest.get('packed')
        if packed:
            packed.pop('normal', None)
            packed.pop('skinHeight', None)
        manifest['bodyFiles'] = dict(shared)
        with open(os.path.join(folder, 'look.json'), 'w') as f:
            json.dump(manifest, f, indent=2)
            f.write('\n')
        for gone in ('shape.bin', 'skinHeight.webp', 'skinHeight.ktx2', 'normal.ktx2'):
            path = os.path.join(folder, gone)
            if os.path.exists(path):
                os.remove(path)
        held_text = (f'; {held} point{"s" if held != 1 else ""} {outside.max() * 1000:.2f} thousandths at most outside the body\'s box held onto '
                     f'its edge' if held else '')
        print(f'{name}: joins public/bodies/{body}/ (changes {len(changes) / 1e3:.0f} KB, every point back within '
              f'{off * 1000:.3f} thousandths; its bare skin\'s relief within 3 of 255 of the body\'s on {within:.1f} %'
              f'{held_text})')


if __name__ == '__main__':
    # (`--join <outfit> ...`: those outfits join the body's files as they are; otherwise the bodies named, or both)
    if sys.argv[1:2] == ['--join']:
        join(sys.argv[2:])
    else:
        for which in (sys.argv[1:] or ['female', 'male']):
            share(which)
