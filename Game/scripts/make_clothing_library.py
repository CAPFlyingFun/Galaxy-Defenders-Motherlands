#!/usr/bin/env python3
# ============================================================================
# make_clothing_library.py -- THE CLOTHING LIBRARY: every finished outfit, ready for any game on the same Character
# Builder bodies (Joshua, 2026-12-15: "establish a reusable clothing library for GDM, TOTL and my other games...
# separated into Male and Female, with individually named outfit folders... Avoid exporting an entire duplicate
# character for every outfit"; then "why are you baking when TOTL can use and render exactly what's already done?").
# Writes the repo's exports/clothing-library/ (its README.md says what is in it and how a game uses it).
#
# NOTHING IS BAKED AGAIN. Every outfit's pictures are already in the one texture layout her max model uses (GDM's,
# TOTL's `mary-hd.glb` / `john-hd.glb`), so an outfit is its pictures, its settings and its 3D pieces on that model.
#
# THE STEPS (each kept in Game/clothing-tmp/, so a run can be started again where it stopped):
#   list   the outfits as GDM's Settings offers them (heroineSettings.ts: Mary's, each catsuit in its three styles, and
#          John's), each look's facts (looks/index.ts, looks/gear.ts, looks/bakedAs.ts): clothing-tmp/outfits.json
#   draw   one look at a time in the heroine lab (heroineLab `exportClothing`, export/clothingExport.ts): her colour and
#          roughness AS GDM'S OWN MATERIAL DRAWS THEM (what GDM adds live flattened in), a second colour with her accent
#          as a key (a palette's mask), and her 3D pieces as gear.glb (the belt read at every belly key with her live body)
#   write  each outfit's folder: a picture the material changed is written (WebP, as GDM's own); one it did not is
#          pointed at where GDM keeps it, not copied (Joshua: no second copy of the outfits' 700 MB); the palette mask,
#          the previews, outfit.json; then manifest.json for the whole library
#
# Run with GDM's preview going (cd Game && npx vite --port 5173 --host 127.0.0.1):
#   python3 scripts/make_clothing_library.py                    every outfit, every step
#   python3 scripts/make_clothing_library.py maryResearchSuit   only these looks (their keys in src/heroine/looks)
#   --step list|draw|write   stop after that step;   --again   do the steps again even where their files are kept
# ============================================================================
import argparse, base64, io, json, os, re, shutil, sys, time

import numpy as np
from PIL import Image

GAME = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.path.dirname(GAME)
TMP = os.path.join(GAME, "clothing-tmp")
LIBRARY = os.path.join(REPO, "exports", "clothing-library")
HEROINES = os.path.join(GAME, "public", "heroines")

# The pictures' sides: her colour as GDM bakes it, her roughness and metal drawn at twice her bake's own (it is drawn
# over her live parts), the palette mask as GDM's own.
COLOUR_SIZE, SURFACE_SIZE, MASK_SIZE = 4096, 2048, 2048
# TOTL's belly keys (its body's morph targets `belly_N`: exports/totl-legacy/mary.json `belly`)
BELLIES = [0, 25, 50, 75, 100, 125, 150, 175, 200]
# A drawn picture counts as GDM's own when this share of its texels is within SAME_LEVELS of the stored one (WebP's own
# loss is about 1-2 levels).
SAME_SHARE, SAME_LEVELS = 0.999, 6
# What GDM draws live that changes her COLOUR (a metal sheen changes only her surface): an outfit with any of these
# always gets its drawn colour, however few texels it is (John's emblem is under a thousandth of the picture).
# (TWO TONES are not in it: they are left off the drawing and go as a rule, outfit.json `twoTone`, so a two-tone catsuit's
# colour is its one-colour bake's own picture.)
COLOUR_LIVE = {"sideBand", "underBellyWaistband", "hemBand", "frontPanels", "knit", "prints", "darkened", "emblem"}
# Two tones' rule, as GDM's shader draws them (src/heroine/fast/outfitMaterial.ts, `TWO TONES`)
TWO_TONE_RULE = ("where the colour picture is within 0.03-0.07 (linear light) of `on`, and the point (her shape now, in the "
                 "bind space of the bone `frame`) is above the `plane` (nx x + ny y + nz z > d) or on an `arms` bone: the "
                 "colour becomes `top` x (its luminance / `on`'s luminance); the line eased over about a pixel; `d` from "
                 "`lineByBelly` at her belly ([belly %, d], straight between): the line rises as her bump fills in under her bust. "
                 "THE EDGES (`edges`, the bake's tone mask, scripts/make_tone_mask.py): where its green (the band along the edges "
                 "where the suit meets her skin or another cloth) is up, the texel is drawn instead as itself plus its red (the "
                 "suit's share of it) x (`top` - `on`); a texel all suit there keeps the rule above (its brightness clamped to "
                 "0.6-1.4); green blends the two")
# WebP qualities, as the bake writes them (bakeLook.ts ALBEDO_QUALITY, SURFACE_QUALITY)
COLOUR_QUALITY, SURFACE_QUALITY = 95, 90
# Bare skin as the bake's roughness tells it (src/heroine/fast/faceColours.ts SKIN_BARE): whole to 0.62, none past 0.74.
# The drawn roughness cannot tell (GDM's material lays each outfit's cloth shine into it), so each outfit carries its
# own SKIN MASK, made from its bake's own surface picture, as the TOTL appearance kit's are (make_totl_appearance.py).
SKIN_BARE, SKIN_MASK_SIZE = (0.62, 0.74), 1024
# Each body's head (every look of hers wears Mary's head, every look of his John's: looks/index.ts `asMary`), whose
# face mask (public/faces/<head>.png, make_face_mask.py) serves every outfit on that body.
HEADS = {"female": "mary", "male": "john"}

parser = argparse.ArgumentParser()
parser.add_argument("looks", nargs="*")
parser.add_argument("--step", choices=["list", "draw", "write"], default="write")
parser.add_argument("--again", action="store_true")
parser.add_argument("--url", default="http://127.0.0.1:5173")
parser.add_argument("--chrome", default="/usr/bin/google-chrome")
args = parser.parse_args()


def launch(p):
    """A browser on the software renderer, as the other bake scripts run it."""
    return p.chromium.launch(executable_path=args.chrome or None, args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])


# ------------------------------------------------------------------ list

LIST_JS = """async () => {
  const S = await import('/src/heroine/heroineSettings.ts');
  const L = await import('/src/heroine/looks/index.ts');
  const G = await import('/src/heroine/looks/gear.ts');
  const B = await import('/src/heroine/looks/bakedAs.ts');
  const P = await import('/src/heroine/looks/palettes.ts');
  const facts = (key) => {
    const look = L.LOOKS[key], gear = G.LOOK_GEAR[key] ?? null, shine = gear?.clothShine ?? {};
    return {
      look: key, bakedAs: B.BAKED_AS[key] ?? key,
      palette: look?.palette?.accent ?? null,
      // what GDM draws live over the baked picture (flattened into the library's colour)
      live: Object.entries({
        sideBand: !!look?.liveBand, underBellyWaistband: !!look?.liveWaist, hemBand: !!look?.hemBand,
        frontPanels: !!shine.frontPanels, twoTone: !!shine.twoTone, knit: !!shine.knit, prints: !!shine.prints,
        darkened: !!shine.darken, emblem: !!shine.emblem, metalSheen: shine.metal !== undefined,
      }).filter(([, on]) => on).map(([name]) => name),
      gear: gear ? { pieces: gear.pieces?.design ?? (gear.pieces ? 'fitted' : null), holsters: gear.holsters ?? ['left', 'right'], pouches: gear.pouches ?? true, sideStraps: !!gear.sideStraps } : null,
    };
  };
  const out = [];
  for (const [label, key] of S.OUTFIT_CHOICES) {
    if (S.CATSUIT_FAMILIES.includes(key)) {
      for (const [style, neck] of S.CATSUIT_NECKS) out.push({ ...facts(S.outfitLook(key, neck)), body: 'female', label: `${label} (${style.toLowerCase()})`, family: key, neck });
    } else out.push({ ...facts(key), body: 'female', label });
  }
  for (const [label, key] of S.JOHN_OUTFIT_CHOICES) out.push({ ...facts(key), body: 'male', label });
  const palettes = Object.fromEntries(Object.entries(P.PALETTES).map(([k, p]) => [k, { name: p.name, accent: p.accent }]));
  return { outfits: out, palettes };
}"""


def step_list(p):
    path = os.path.join(TMP, "outfits.json")
    if not args.again and os.path.exists(path):
        return json.load(open(path))
    os.makedirs(TMP, exist_ok=True)
    browser = launch(p)
    page = browser.new_page()
    page.set_default_timeout(300000)
    # (any page of the preview: its modules are imported from it, as the game imports them)
    page.goto(f"{args.url}/charb-files.json")
    found = page.evaluate(LIST_JS)
    browser.close()
    with open(path, "w") as f:
        json.dump(found, f, indent=1)
    print(f"list: {len(found['outfits'])} outfits ({sum(o['body'] == 'female' for o in found['outfits'])} hers, {sum(o['body'] == 'male' for o in found['outfits'])} his)")
    return found


# ------------------------------------------------------------------ draw

def far_corner(hexcolour):
    """The colour cube's corner farthest from a colour (bakeLook.ts `farCorner`): the key her accent is swapped for."""
    c = [int(hexcolour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    best, most = "#000000", -1
    for k in range(8):
        corner = [(k >> b) & 1 for b in range(3)]
        d = sum((corner[i] - c[i]) ** 2 for i in range(3))
        if d > most:
            most, best = d, "#" + "".join("ff" if x else "00" for x in corner)
    return best


def step_draw(p, outfit):
    look = outfit["look"]
    out = os.path.join(TMP, look)
    if not args.again and os.path.exists(os.path.join(out, "draw.json")):
        print("  draw: kept")
        return out
    os.makedirs(out, exist_ok=True)
    started = time.time()
    key = far_corner(outfit["palette"]) if outfit["palette"] else ""
    female = outfit["body"] == "female"
    browser = launch(p)
    page = browser.new_page(viewport={"width": 400, "height": 400})
    page.set_default_timeout(3600000)
    page.on("console", lambda m: print("  page:", m.text) if m.type == "error" else None)
    page.goto(f"{args.url}/heroine-lab.html?heroine=fast&look={look}&detail=100&packed=off&skin_texture=off&strands=off&hold" + (f"&palette={key.replace('#', '%23')}" if key else ""))
    page.wait_for_function("window.heroineLab || window.heroineLabError", polling=1000)
    error = page.evaluate("window.heroineLabError || ''")
    if error:
        browser.close()
        sys.exit(f"The lab failed for {look}: {error}")
    spec = {"size": COLOUR_SIZE, "surfaceSize": SURFACE_SIZE, "bellies": BELLIES if female else [], "live": female}
    result = page.evaluate("(spec) => window.heroineLab.exportClothing(spec)", spec)
    browser.close()
    for name, data in result["files"].items():
        with open(os.path.join(out, name), "wb") as f:
            f.write(base64.b64decode(data))
    with open(os.path.join(out, "draw.json"), "w") as f:
        json.dump({"parts": result["parts"], "bones": result["bones"], "belly": result["belly"], "accent": result["accent"], "key": key, "tone": result.get("tone"), "seconds": round(time.time() - started)}, f, indent=1)
    pieces = ", ".join(f"{g['name']}{' (belly)' if g['bellyTargets'] else ''}" for g in result["parts"]) or "none"
    print(f"  draw: {pieces} ({time.time() - started:.0f} s)")
    return out


# ------------------------------------------------------------------ write

def linear(srgb8):
    """sRGB bytes -> linear light (0-1)."""
    c = srgb8.astype(np.float32) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def hex_linear(hexcolour):
    return linear(np.array([int(hexcolour[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.uint8))


def folder_name(outfit):
    """The outfit's folder: its name in Settings, as plain words joined by hyphens ("A.R.C.H. Research Suit (M1)" ->
    "ARCH-Research-Suit-M1")."""
    words = re.sub(r"[^A-Za-z0-9 &]", "", outfit["label"].replace("&", " and ")).split()
    return "-".join(w[:1].upper() + w[1:] for w in words)


def same_as(drawn_rgba, stored_path, size):
    """Whether a drawn picture is the stored one (where the drawing covers): the share within SAME_LEVELS."""
    stored = np.asarray(Image.open(stored_path).convert("RGB").resize((size, size), Image.BILINEAR)).astype(np.int16)
    drawn = drawn_rgba[..., :3].astype(np.int16)
    covered = drawn_rgba[..., 3] > 0
    close = (np.abs(drawn - stored).max(2) <= SAME_LEVELS) & covered
    return close.sum() / max(1, covered.sum())


def grow(values, have, passes=24):
    """Every island's edge GROWN OUT into the gaps round it (`passes` texels: the gap between islands is 10 texels at
    4096, bakeLook.ts ISLAND_GAP_TEXELS), each empty texel the average of the drawn ones beside it, so the picture's
    smaller copies (and filtering across an edge) never mix in anything but the island's own. `values` H x W x C floats,
    `have` H x W (1 drawn, 0 empty); returns both, grown."""
    import cv2
    values, have = values.copy(), have.astype(np.float32).copy()
    for _ in range(passes):
        if have.min() > 0:
            break
        weight = cv2.blur(have, (3, 3))
        summed = cv2.blur(values * have[..., None], (3, 3)).reshape(values.shape)
        add = (have == 0) & (weight > 0)
        values[add] = summed[add] / weight[add][:, None]
        have[add] = 1
    return values, have


def filled(drawn_rgba, stored_path):
    """The drawn picture with its islands grown into the gaps (taking the gaps from the stored picture left a light line
    along every seam where the drawing differs from it: pictured, the roughness glossier drawn than stored). Texels
    farther from any island (never read) come from the stored picture."""
    size = drawn_rgba.shape[0]
    colour, have = grow(drawn_rgba[..., :3].astype(np.float32), drawn_rgba[..., 3] > 0)
    stored = np.asarray(Image.open(stored_path).convert("RGB").resize((size, size), Image.BILINEAR)).astype(np.float32)
    colour = np.where(have[..., None] > 0, colour, stored)
    return np.clip(colour + 0.5, 0, 255).astype(np.uint8)


def palette_mask(colour_rgba, keyed_rgba, accent, key):
    """How much of each texel is her accent: the drawn colour moves from `accent` toward `key` by exactly that share
    (GDM's own rule: colour += mask x (new - accent), in linear light), measured along the move, grown into the gaps as
    the colour picture is (or the islands' edges kept some of the old accent: pictured, thin lines along John's
    stripes), and averaged to MASK_SIZE."""
    a, k = hex_linear(accent), hex_linear(key)
    move = k - a
    d = linear(keyed_rgba[..., :3]) - linear(colour_rgba[..., :3])
    share = np.clip((d * move).sum(2) / float((move * move).sum()), 0, 1).astype(np.float32)
    share, _ = grow(share[..., None], colour_rgba[..., 3] > 0)
    share = share[..., 0]
    n = share.shape[0] // MASK_SIZE
    share = share.reshape(MASK_SIZE, n, MASK_SIZE, n).mean((1, 3))
    return Image.fromarray(np.round(share * 255).astype(np.uint8), "L")


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def skin_of(stored_surface, colour_rgb, head):
    """THE SKIN MASK (bare skin white, cloth black; from the bake's own roughness) and HER SKIN'S COLOUR as this outfit's
    colour picture has it: the median of the plainly bare texels, not her face's patches nor the darkest and lightest
    tenth (creases, shine), in linear light (as make_totl_appearance.py measures a body's)."""
    surface = np.asarray(Image.open(stored_surface).convert("RGB")).astype(np.float32) / 255
    skin = 1 - smoothstep(SKIN_BARE[0], SKIN_BARE[1], surface[..., 1])
    mask = Image.fromarray((skin * 255 + 0.5).astype(np.uint8), "L").resize((SKIN_MASK_SIZE, SKIN_MASK_SIZE), Image.BILINEAR)
    size = 1024
    colour = np.asarray(Image.fromarray(colour_rgb).resize((size, size), Image.BILINEAR)).astype(np.float32) / 255
    bare = np.asarray(mask.resize((size, size), Image.BILINEAR)).astype(np.float32) / 255 > 0.98
    face = json.load(open(os.path.join(GAME, "public", "faces", f"{head}.json")))
    for p in face["patches"]:
        x, y, pw, ph = p["rect"]
        bare[int(y * size) - 4:int((y + ph) * size) + 4, int(x * size) - 4:int((x + pw) * size) + 4] = False
    lin = linear((colour * 255).astype(np.uint8))
    luma = lin @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    if bare.sum() < 100:
        return mask, None, int(bare.sum())
    lo, hi = np.percentile(luma[bare], [10, 90])
    keep = bare & (luma > lo) & (luma < hi)
    med = np.median(lin[keep], axis=0)
    srgb = np.where(med <= 0.0031308, med * 12.92, 1.055 * med ** (1 / 2.4) - 0.055)
    return mask, "#" + "".join(f"{int(round(c * 255)):02x}" for c in srgb), int(keep.sum())


def rel(path, start):
    return os.path.relpath(path, start).replace(os.sep, "/")


def step_write(outfit, drawn, palettes):
    look = outfit["look"]
    folder = os.path.join(LIBRARY, "Female" if outfit["body"] == "female" else "Male", folder_name(outfit))
    if os.path.exists(folder):
        shutil.rmtree(folder)
    os.makedirs(os.path.join(folder, "previews"))
    baked = os.path.join(HEROINES, outfit["bakedAs"])
    manifest = json.load(open(os.path.join(baked, "look.json")))
    files = manifest["files"]
    info = json.load(open(os.path.join(drawn, "draw.json")))
    pictures = {}

    # HER COLOUR: GDM's own picture where the material changed nothing, else the drawn one (its gaps from the stored one)
    colour = np.asarray(Image.open(os.path.join(drawn, "colour.png")).convert("RGBA"))
    stored_colour = os.path.join(baked, files["albedo"])
    share = same_as(colour, stored_colour, COLOUR_SIZE)
    # (a two-tone catsuit is drawn as the look it is baked as, its tones left off: the same picture)
    if share >= SAME_SHARE and (outfit["bakedAs"] == look or info.get("tone")) and not COLOUR_LIVE & set(outfit["live"]):
        pictures["colour"] = {"gdm": rel(stored_colour, REPO), "size": COLOUR_SIZE, "drawnLikeStored": round(share, 5)}
    else:
        Image.fromarray(filled(colour, stored_colour)).save(os.path.join(folder, "colour.webp"), quality=COLOUR_QUALITY, method=4)
        pictures["colour"] = {"file": "colour.webp", "size": COLOUR_SIZE, "drawnLikeStored": round(share, 5)}

    # HER BARE SKIN: where it is, and its colour as baked (a game's skin tone is laid over it there)
    head = HEADS[outfit["body"]]
    colour_rgb = filled(colour, stored_colour)
    mask, skin_hex, skin_texels = skin_of(os.path.join(baked, files["surface"]), colour_rgb, head)
    mask.save(os.path.join(folder, "skin-mask.png"))
    appearance = {"skinMask": "skin-mask.png", "skinAsBaked": skin_hex, "skinTexels": skin_texels, "head": head,
                  "faceMask": rel(os.path.join(GAME, "public", "faces", f"{head}.png"), REPO), "faceMaskJson": rel(os.path.join(GAME, "public", "faces", f"{head}.json"), REPO)}

    # HER ROUGHNESS AND METAL (glTF's own order: R occlusion 1, G roughness, B metal)
    surface = np.asarray(Image.open(os.path.join(drawn, "surface.png")).convert("RGBA"))
    stored_surface = os.path.join(baked, files["surface"])
    share = same_as(surface, stored_surface, SURFACE_SIZE)
    if share >= SAME_SHARE and outfit["bakedAs"] == look:
        pictures["surface"] = {"gdm": rel(stored_surface, REPO), "size": 1024, "drawnLikeStored": round(share, 5)}
    else:
        Image.fromarray(filled(surface, stored_surface)).save(os.path.join(folder, "surface.webp"), quality=SURFACE_QUALITY, method=4)
        pictures["surface"] = {"file": "surface.webp", "size": SURFACE_SIZE, "drawnLikeStored": round(share, 5)}

    # HER NORMAL MAP (and GDM's own skin depth): the material never changes them: always GDM's own
    pictures["normal"] = {"gdm": rel(os.path.join(baked, files["normal"]), REPO), "size": 2048, "scale": manifest.get("normalScale", [1, -1])}
    if files.get("skinHeight"):
        pictures["skinHeight"] = {"gdm": rel(os.path.join(baked, files["skinHeight"]), REPO), "size": 4096, "note": "GDM's skin depth (optional)"}

    # THE PALETTE MASK, from the two drawings
    palette = None
    if outfit["palette"]:
        keyed = np.asarray(Image.open(os.path.join(drawn, "keyed.png")).convert("RGBA"))
        palette_mask(colour, keyed, outfit["palette"], info["key"]).save(os.path.join(folder, "palette-mask.png"))
        palette = {"accent": outfit["palette"], "mask": "palette-mask.png", "choices": palettes,
                   "rule": "colour += mask x (newAccent - accent), in linear light, after reading the colour picture"}

    # TWO TONES: GDM draws the top colour live over her shape as it is now (the line straight at any belly), so they go
    # as a rule, never flattened into the picture (flattened, the line rode her skin and dripped onto a big belly)
    two_tone = None
    if info.get("tone"):
        t = info["tone"]
        two_tone = {"on": t["on"], "top": t["top"], "frame": t["frame"], "plane": t["plane"], "lineByBelly": t["lineByBelly"],
                    "arms": t["arms"], "rule": TWO_TONE_RULE}
        # (its bake's tone mask, the edges where the suit meets her skin made smooth: GDM's own file, pointed at)
        if files.get("tone"):
            two_tone["edges"] = {"gdm": rel(os.path.join(baked, files["tone"]), REPO), "size": 4096}

    # HER 3D PIECES
    gear = None
    if os.path.exists(os.path.join(drawn, "gear.glb")):
        shutil.copyfile(os.path.join(drawn, "gear.glb"), os.path.join(folder, "gear.glb"))
        gear = {"file": "gear.glb", "parts": info["parts"]}

    # THE PREVIEWS: GDM's own outfit pictures (Settings), at five bellies (a catsuit's own style's)
    previews = []
    for name in sorted(os.listdir(os.path.join(GAME, "public", "thumbs"))):
        m = re.fullmatch(re.escape(look) + r"-(\d+)\.webp", name)
        if m:
            shutil.copyfile(os.path.join(GAME, "public", "thumbs", name), os.path.join(folder, "previews", f"belly-{m.group(1)}.webp"))
            previews.append(f"previews/belly-{m.group(1)}.webp")

    data = {
        "name": outfit["label"], "id": look, "body": outfit["body"],
        "family": outfit.get("family"), "neck": outfit.get("neck"),
        "gdm": {"look": look, "bakedAs": outfit["bakedAs"], "builderVersion": manifest.get("builderVersion"), "bakedAt": manifest.get("bakedAt"), "bellyAsBaked": info["belly"]},
        "pictures": pictures, "palette": palette, "twoTone": two_tone, "appearance": appearance, "gear": gear,
        "drawnLive": outfit["live"],
        "hairAsDesigned": manifest.get("hair"),
        "previews": sorted(previews, key=lambda s: int(re.search(r"(\d+)", s).group(1))),
    }
    with open(os.path.join(folder, "outfit.json"), "w") as f:
        json.dump(data, f, indent=1)
    written = sum(os.path.getsize(os.path.join(dp, fn)) for dp, _, fns in os.walk(folder) for fn in fns)
    print(f"  write: {rel(folder, REPO)} ({written / 1e6:.1f} MB; colour {'drawn' if 'file' in pictures['colour'] else 'GDM'}'s, surface {'drawn' if 'file' in pictures['surface'] else 'GDM'}'s)")
    return {"name": data["name"], "id": look, "body": outfit["body"], "folder": rel(folder, LIBRARY), "family": data["family"], "neck": data["neck"], "palette": bool(palette), "bytes": written}


if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        found = step_list(p)
        outfits = [o for o in found["outfits"] if not args.looks or o["look"] in args.looks]
        if args.looks and len(outfits) != len(args.looks):
            sys.exit(f"not offered in Settings: {sorted(set(args.looks) - {o['look'] for o in outfits})}")
        if args.step == "list":
            sys.exit(0)
        for outfit in outfits:
            print(f"{outfit['look']}: {outfit['label']}")
            step_draw(p, outfit)
    if args.step == "draw":
        sys.exit(0)
    entries = [step_write(o, os.path.join(TMP, o["look"]), found["palettes"]) for o in outfits]
    # THE MANIFEST: every outfit in the library (kept from earlier runs where only some looks were written), but an outfit
    # GDM no longer offers (v0.2.212 took the plain pink and the plain black catsuit out) is taken out, its folder too
    path = os.path.join(LIBRARY, "manifest.json")
    offered = {o["look"] for o in found["outfits"]}
    kept = json.load(open(path))["outfits"] if os.path.exists(path) else []
    for gone in [e for e in kept if e["id"] not in offered]:
        shutil.rmtree(os.path.join(LIBRARY, gone["folder"]), ignore_errors=True)
        print(f"  gone: {gone['folder']} ({gone['id']} is no longer offered in GDM's Settings)")
    kept = [e for e in kept if e["id"] in offered]
    done = {e["id"] for e in entries}
    every = sorted([e for e in kept if e["id"] not in done] + entries, key=lambda e: (e["body"] != "female", e["folder"]))
    with open(path, "w") as f:
        json.dump({"library": "GDM clothing library", "made": time.strftime("%Y-%m-%d"), "bodies": {"female": "bodies/female.json", "male": "bodies/male.json"}, "outfits": every}, f, indent=1)
    print(f"manifest: {len(every)} outfits")
    # THE BODIES: what every outfit of each kind fits (its skeleton's bone names, as the outfits' gear hangs from them,
    # read off a drawn outfit of that body; its texture layout; its belly keys; its head's face mask)
    os.makedirs(os.path.join(LIBRARY, "bodies"), exist_ok=True)
    for body, head, builder in (("female", "mary", "v2-body (models/sarah-v2-body-slim.glb)"), ("male", "john", "male-base (models/male-base.glb)")):
        drawn = next((json.load(open(os.path.join(TMP, o["look"], "draw.json"))) for o in found["outfits"] if o["body"] == body and os.path.exists(os.path.join(TMP, o["look"], "draw.json"))), None)
        if not drawn:
            continue
        info = {
            "body": body, "builderBody": builder,
            "textureLayout": "the Character Builder body's own, as GDM bakes it (every look of this body: bodies/<body>/shape.bin's uv); every export of the body, at any detail, keeps it",
            "units": "metres, Y up, facing +Z",
            "bones": drawn["bones"],
            "belly": {"base": 0, "keys": BELLIES, "targets": [f"belly_{b}" for b in BELLIES[1:]], "rule": "piecewise linear between the two keys either side"} if body == "female" else None,
            "head": head, "faceMask": f"Game/public/faces/{head}.png", "faceMaskJson": f"Game/public/faces/{head}.json",
            "appearanceKit": "exports/totl-legacy/appearance/appearance.json",
            "models": {
                "gdm": f"Game/public/bodies/{body}/shape.bin (the game's own fast body, shared by every look of it since v0.2.212: each look's folder has its shape-changes.bin; every detail made at runtime)",
                "totl": f"TOTL repo public/assets/characters/{head}-hd.glb (and {head}.glb, {head}-far.glb until it keeps one model: Trello 02.05-B)",
                "exportsHere": f"exports/totl-legacy/{head}.glb",
            },
        }
        with open(os.path.join(LIBRARY, "bodies", f"{body}.json"), "w") as f:
            json.dump(info, f, indent=1)
