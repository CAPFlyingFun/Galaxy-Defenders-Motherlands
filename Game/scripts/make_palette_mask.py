#!/usr/bin/env python3
# ============================================================================
# make_palette_mask.py -- make a look's PALETTE MASK: where its accent colour is.
#
# (Joshua, 2026-12-09: matching colour options for Mary and John, "primarily a recoloring task". looks/palettes.ts.)
#
# A look with a `palette` (heroineLook.ts) has ONE accent colour that a palette changes: Mary's teal, orange or red
# stripes, John's neon. The bake page's palette mode (bake.html?look=<look>&palette_mask=1, src/bake/bakeLook.ts
# `bakePaletteMask`) bakes her colour picture twice, as it is and with that accent swapped for a far-off colour, and
# writes where they differ and by how much: palette.png, one gray, 255 where a texel is all accent, 0 where none, its
# soft edges in between. This script runs that page, saves palette.png in Game/public/heroines/<look>/ and adds to its
# look.json:
#
#   "palette": { "accent": "#18c6c8", "key": "#ff0000", "size": 2048, "covered": 123456 }
#   "files": { ..., "palette": "palette.png" }
#
# The game's shader reads it and moves that share of each texel's colour from the accent to the palette's
# (outfitMaterial.ts `palette`), so the look's baked picture is used as it is, for every colour.
#
#   1. in one terminal:   cd Game && npm run dev
#   2. in another:        python3 scripts/make_palette_mask.py maryResearchSuit
#
# RE-RUN IT AFTER RE-BAKING THE LOOK (a bake changes where her texels are). About as long as one bake, twice over.
#   --url, --cdp, --chrome   as bake_heroine.py
# ============================================================================
import argparse, base64, datetime, json, os, sys
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("look")
parser.add_argument("--url", default="http://localhost:5173")
parser.add_argument("--cdp", default="")
parser.add_argument("--chrome", default="/usr/bin/google-chrome")
args = parser.parse_args()

folder = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "heroines", args.look)
manifest_path = os.path.join(folder, "look.json")
if not os.path.exists(manifest_path):
    sys.exit(f"{args.look} has not been baked yet ({manifest_path} is missing): bake it first with bake_heroine.py")

with sync_playwright() as p:
    if args.cdp:
        browser = p.chromium.connect_over_cdp(args.cdp)
        context = browser.contexts[0]
        page = context.pages[0] if context.pages else context.new_page()
    else:
        # (software drawing is allowed, so this also works on a machine with no graphics card; it is only slower)
        browser = p.chromium.launch(executable_path=args.chrome or None, args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = browser.new_page()
    page.set_default_timeout(900000)
    page.goto(f"{args.url}/bake.html?look={args.look}&palette_mask=1")
    page.wait_for_function("window.gdmBake || window.gdmBakeError")
    error = page.evaluate("window.gdmBakeError || ''")
    if error:
        sys.exit("The palette mask failed: " + error)
    result = page.evaluate("window.gdmBake")
    if not args.cdp:
        browser.close()

with open(os.path.join(folder, "palette.png"), "wb") as f:
    f.write(base64.b64decode(result["files"]["palette.png"]))
with open(manifest_path) as f:
    manifest = json.load(f)
# (when it was made: the game asks for it with this mark, so a mask made again is never an old copy from a cache)
manifest["palette"] = {**result["palette"], "madeAt": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")}
manifest.setdefault("files", {})["palette"] = "palette.png"
with open(manifest_path, "w") as f:
    json.dump(manifest, f, indent=2)
info = result["palette"]
print(f"wrote {os.path.join(folder, 'palette.png')} ({os.path.getsize(os.path.join(folder, 'palette.png')) // 1024} KB): "
      f"{info['covered']:,} of {info['size'] ** 2:,} texels are its accent {info['accent']} (keyed as {info['key']})")

# DOES IT LINE UP WITH THE LOOK'S OWN PICTURE? The mask is made from a bake made now; if the look's stored bake was
# painted differently (an older bake, before a change to how paint is measured: heroineLook.ts `paintWithoutShapes`),
# its accent is in other places. Count the stored picture's texels in the accent's colour that the mask leaves out.
try:
    import numpy as np
    from PIL import Image
    albedo = np.asarray(Image.open(os.path.join(folder, manifest["files"]["albedo"])).convert("RGB")).astype(int)
    mask = np.asarray(Image.open(os.path.join(folder, "palette.png")).convert("L"))
    scale = albedo.shape[0] // mask.shape[0]
    mask = np.kron(mask, np.ones((scale, scale), dtype=np.uint8))
    accent = np.array([int(info["accent"][i:i + 2], 16) for i in (1, 3, 5)])
    near = np.abs(albedo - accent).sum(2) < 60
    missed = int((near & (mask < 128)).sum())
    share = missed / max(1, int(near.sum()))
    print(f"lines up with its own picture: {missed:,} of {int(near.sum()):,} accent texels left out ({share:.2%})")
    if share > 0.02:
        print("  WARNING: over 2% of its accent is not in the mask: its stored bake was painted differently. Re-bake the look "
              "(bake_heroine.py, then make_skin_height.py, make_ktx2.py and make_outfit_thumbs.py) or keep its paint "
              "measured as it was (heroineLook.ts paintWithoutShapes), then run this again.")
except ImportError:
    print("(numpy and Pillow are needed to check the mask against the look's own picture)")
