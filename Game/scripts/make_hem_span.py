#!/usr/bin/env python3
# ============================================================================
# make_hem_span.py -- write a look's HEM SPAN: how its painted shirt's hem spans the groove of her seat.
#
# (Joshua, 2026-12-17: "Fix the last 3 things you mentioned". liveHem.ts, src/bake/bakeLook.ts `bakeHemSpan`.)
#
# The builder lays a painted shirt's hem band FLAT across a groove of hers, as cloth spans it (Char_B hemBand.ts
# `HEM_SPAN`): at the top of her cleft behind her, the shirt's hem and its stitched band go straight across instead of
# following her skin down into it. The bake page's span mode (bake.html?look=<look>&hem_span=1) opens the builder's room
# as a bake does, lays the band with its span and without, and writes for each of her points the span lifts: its move
# and the facing it is lit with (span.bin). This script runs that page, saves span.bin in Game/public/heroines/<look>/
# and adds to its look.json:
#
#   "hemSpan": { "points": 812, "mostCm": 3.61, "madeAt": "..." }
#   "files": { ..., "hemSpan": "span.bin" }
#
# The game lifts her own points by it while she stands (shapedBody.ts `hemLift`, outfitMaterial.ts `shirtHemSpan`).
# Nothing else of the look is touched: no re-bake, no pictures packed again.
#
#   1. in one terminal:   cd Game && npm run dev
#   2. in another:        python3 scripts/make_hem_span.py maryCasualHenley [more looks...]
#
# RE-RUN IT AFTER RE-BAKING THE LOOK. A look whose shirt the builder does not cut (J2's tank, painted by code) has no
# band in the room and is said so and skipped.
#   --url, --cdp, --chrome   as bake_heroine.py
# ============================================================================
import argparse, base64, datetime, json, os, sys
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("looks", nargs="+")
parser.add_argument("--url", default="http://localhost:5173")
parser.add_argument("--cdp", default="")
parser.add_argument("--chrome", default="/usr/bin/google-chrome")
args = parser.parse_args()

heroines = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "heroines")

with sync_playwright() as p:
    if args.cdp:
        browser = p.chromium.connect_over_cdp(args.cdp)
        context = browser.contexts[0]
    else:
        # (software drawing is allowed, so this also works on a machine with no graphics card; it is only slower)
        browser = p.chromium.launch(executable_path=args.chrome or None, args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for look in args.looks:
        folder = os.path.join(heroines, look)
        manifest_path = os.path.join(folder, "look.json")
        if not os.path.exists(manifest_path):
            print(f"{look}: not baked yet ({manifest_path} is missing): skipped")
            continue
        page = (browser.contexts[0].new_page() if args.cdp else browser.new_page())
        page.set_default_timeout(900000)
        page.goto(f"{args.url}/bake.html?look={look}&hem_span=1")
        page.wait_for_function("window.gdmBake || window.gdmBakeError")
        error = page.evaluate("window.gdmBakeError || ''")
        result = None if error else page.evaluate("window.gdmBake")
        page.close()
        if error:
            print(f"{look}: no hem span ({error})")
            continue
        with open(manifest_path) as f:
            manifest = json.load(f)
        files = result.get("files", {})
        info = result["hemSpan"]
        if not files:
            # (a shirt whose band spans nothing: no file, and any old one dropped)
            manifest.pop("hemSpan", None)
            manifest.get("files", {}).pop("hemSpan", None)
            print(f"{look}: its hem spans no groove ({info})")
        else:
            with open(os.path.join(folder, "span.bin"), "wb") as f:
                f.write(base64.b64decode(files["span.bin"]))
            # (when it was made: the game asks for it with this mark, so a span made again is never an old copy)
            manifest["hemSpan"] = {**info, "madeAt": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")}
            manifest.setdefault("files", {})["hemSpan"] = "span.bin"
            print(f"{look}: wrote span.bin ({os.path.getsize(os.path.join(folder, 'span.bin')) // 1024} KB): "
                  f"{info['points']:,} points lifted, {info['mostCm']} cm at the most ({info['fromShape']} read off her shape)")
        with open(manifest_path, "w") as f:
            json.dump(manifest, f, indent=2)
    if not args.cdp:
        browser.close()
