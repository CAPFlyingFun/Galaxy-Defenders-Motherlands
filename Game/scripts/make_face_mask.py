#!/usr/bin/env python3
# ============================================================================
# make_face_mask.py -- make a head's FACE MASK: where its irises and brows are, on every outfit.
#
# (Joshua, 2026-12-12, TOTL card 02.01: "Expand our existing in-game character customization... Eye colors. Eyebrow and
# skin colors... without needing to rebake every outfit". looks/appearance.ts, fast/faceColours.ts.)
#
# Every look of Mary's wears one head (maryHead.ts `MARY_HEAD`, put on by `asMary`) and every look of John's another
# (johnHead.ts `JOHN_HEAD`), and the baked pictures' layout comes from the body file alone (bake/repackUv.ts): so her
# irises and brows are in the same texels of EVERY outfit's colour picture. The bake page's face mode
# (bake.html?look=<look>&face_mask=1, src/bake/bakeLook.ts `bakeFaceMask`) bakes one look's colour picture four times --
# as it is, then with the iris colour, the iris's inner ring and the brows each swapped for a far-off colour -- and
# writes where each differs and by how much: one small picture (red the iris, green its inner ring, blue the brows), the
# box round her face only, and its place in the layout. This script runs it and saves:
#
#   Game/public/faces/<head>.png     the mask (a few tens of KB)
#   Game/public/faces/<head>.json    { body, baked: {outer, inner, brows}, patches: [{rect, atlas}], skin: '#rrggbb', ... }
#
# `skin` is her bare skin's colour as baked (the middle of her texels the surface picture reads as bare skin and her
# face mask leaves out): the colour a chosen skin tone is measured against (faceColours.ts).
#
#   1. in one terminal:   cd Game && npm run dev
#   2. in another:        python3 scripts/make_face_mask.py mary maryResearchSuit
#                         python3 scripts/make_face_mask.py john john
#
# RE-RUN IT WHEN THE HEAD CHANGES (maryHead.ts, johnHead.ts) or on a new builder copy (the face layer may draw
# differently). Four bakes: about four minutes on this machine.
#   --url, --cdp, --chrome   as bake_heroine.py
# ============================================================================
import argparse, base64, datetime, io, json, os, sys
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("head", help="the name the mask is saved under: mary or john")
parser.add_argument("look", help="a baked look that wears that head (maryResearchSuit, john)")
parser.add_argument("--url", default="http://localhost:5173")
parser.add_argument("--cdp", default="")
parser.add_argument("--chrome", default="/usr/bin/google-chrome")
args = parser.parse_args()

game = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
look_folder = os.path.join(game, "public", "heroines", args.look)
if not os.path.exists(os.path.join(look_folder, "look.json")):
    sys.exit(f"{args.look} has not been baked yet: bake it first with bake_heroine.py")
out = os.path.join(game, "public", "faces")
os.makedirs(out, exist_ok=True)

with sync_playwright() as p:
    if args.cdp:
        browser = p.chromium.connect_over_cdp(args.cdp)
        context = browser.contexts[0]
        page = context.pages[0] if context.pages else context.new_page()
    else:
        browser = p.chromium.launch(executable_path=args.chrome or None, args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = browser.new_page()
    page.set_default_timeout(1800000)
    page.on("console", lambda m: print("  ", m.text) if m.text.startswith("[bake]") else None)
    page.goto(f"{args.url}/bake.html?look={args.look}&face_mask=1")
    page.wait_for_function("window.gdmBake || window.gdmBakeError")
    error = page.evaluate("window.gdmBakeError || ''")
    if error:
        sys.exit("The face mask failed: " + error)
    result = page.evaluate("window.gdmBake")
    if not args.cdp:
        browser.close()

png = base64.b64decode(result["files"]["face.png"])
info = dict(result["face"])

# HER BARE SKIN'S COLOUR AS BAKED: the middle of the look's colour picture over the texels its surface picture reads as
# bare skin (green, its roughness, under the cloth's 0.7: as the game tells skin from cloth, skinShine.ts) that the face
# mask leaves out (her irises and brows), and not her darkest or brightest tenth (lips, nipples, eye whites).
import numpy as np
from PIL import Image
manifest = json.load(open(os.path.join(look_folder, "look.json")))
albedo = np.asarray(Image.open(os.path.join(look_folder, manifest["files"]["albedo"])).convert("RGB")).astype(np.float64)
surface = np.asarray(Image.open(os.path.join(look_folder, manifest["files"]["surface"])).convert("RGB").resize((albedo.shape[1], albedo.shape[0]), Image.NEAREST))
bare = surface[:, :, 1] < int(0.54 * 255)   # (skinShine.ts SKIN_BELOW 0.58, its soft edge left out)
N = albedo.shape[0]
mask = np.asarray(Image.open(io.BytesIO(png)).convert("RGB"))
u, v, w, h = info["rect"]
x0, y0 = round(u * N), round(v * N)
face = np.zeros((N, N), bool)
face[y0:y0 + mask.shape[0], x0:x0 + mask.shape[1]] = mask.max(2) > 0
bare &= ~face
pixels = albedo[bare]
luma = pixels @ np.array([0.2126, 0.7152, 0.0722])
lo, hi = np.percentile(luma, [10, 90])
kept = pixels[(luma > lo) & (luma < hi)]
skin = np.median(kept, axis=0)
info["skin"] = "#" + "".join(f"{int(round(c)):02x}" for c in skin)

# PACKED SMALL: her irises and brows lie on separate islands of her layout (Mary's: two eyes about 50 texels across and
# two brows, one turned, spread over most of her picture), so the one box round them all is thousands of texels a side
# and nearly empty (27 MB on the graphics chip as it is). Each patch (texels within 6 of each other) is cut out with a
# margin of 3 and packed into one small picture, shelf by shelf; the game is told each patch's box in her layout and in
# the small picture (`patches`), and reads the one it is in (faceColours.ts).
from scipy import ndimage
nonzero = mask.max(2) > 0
labels, _ = ndimage.label(ndimage.binary_dilation(nonzero, iterations=6))
boxes = []
for sl in ndimage.find_objects(labels):
    ys, xs = sl
    y0b, y1b = max(0, ys.start - 3), min(mask.shape[0], ys.stop + 3)
    x0b, x1b = max(0, xs.start - 3), min(mask.shape[1], xs.stop + 3)
    boxes.append((y0b, y1b, x0b, x1b))
ATLAS_W, GAP = 256, 2
boxes.sort(key=lambda b: -(b[1] - b[0]))
placed, cx, cy, shelf = [], GAP, GAP, 0
for (y0b, y1b, x0b, x1b) in boxes:
    bw, bh = x1b - x0b, y1b - y0b
    if cx + bw + GAP > ATLAS_W:
        cx, cy, shelf = GAP, cy + shelf + GAP, 0
    placed.append(((y0b, y1b, x0b, x1b), (cx, cy)))
    cx += bw + GAP
    shelf = max(shelf, bh)
atlas_h = 1
while atlas_h < cy + shelf + GAP:
    atlas_h *= 2
atlas = np.zeros((atlas_h, ATLAS_W, 4), np.uint8)
atlas[:, :, 3] = 255
patches = []
for (y0b, y1b, x0b, x1b), (ax, ay) in placed:
    atlas[ay:ay + (y1b - y0b), ax:ax + (x1b - x0b), :3] = mask[y0b:y1b, x0b:x1b]
    patches.append({
        "rect": [(x0 + x0b) / N, (y0 + y0b) / N, (x1b - x0b) / N, (y1b - y0b) / N],
        "atlas": [ax / ATLAS_W, ay / atlas_h, (x1b - x0b) / ATLAS_W, (y1b - y0b) / atlas_h],
    })
buffer = io.BytesIO()
Image.fromarray(atlas, "RGBA").save(buffer, "PNG")
png = buffer.getvalue()
with open(os.path.join(out, f"{args.head}.png"), "wb") as f:
    f.write(png)
info["patches"] = patches
info["size"] = [ATLAS_W, atlas_h]
info.pop("rect", None)
info["skinTexels"] = int(len(kept))
info["madeAt"] = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")
info["fromLook"] = args.look
with open(os.path.join(out, f"{args.head}.json"), "w") as f:
    json.dump(info, f, indent=2)
print(f"wrote {args.head}.png ({len(png) // 1024} KB, {len(patches)} patches in {info['size'][0]} x {info['size'][1]}) and {args.head}.json: "
      f"iris {info['counts']['outer']:,}, inner ring {info['counts']['inner']:,}, brows {info['counts']['brows']:,} texels; "
      f"bare skin as baked {info['skin']} ({info['skinTexels']:,} texels)")
