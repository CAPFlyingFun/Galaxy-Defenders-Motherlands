#!/usr/bin/env python3
# ============================================================================
# make_cast.py -- MAKE THE OPENING DEMO'S OTHER PEOPLE: Marcus, Lena, Theo, Dana.
#
# (Joshua, 2026-12-23: "own faces for all four". Who they are and what they wear:
# src/heroine/looks/cast.ts.) Each one is made in three steps:
#
#   1. BAKED as any look is (bake_heroine.py) into public/heroines/<look>/;
#   2. EXPORTED light by the same exporter as TOTL's Mary and John
#      (src/export/totlExport.ts, in the heroine lab), with the skin tone, height
#      and build below (the Appearance settings' own words: looks/appearance.ts),
#      one body, one skeleton with the same bone names, the clips idle, walk, jog
#      and run;
#   3. PACKED by gltfpack into public/cast/<id>.glb, with <id>.json (what is in it).
#
# The bake's own folder (about 6 MB each) is TAKEN AWAY after: nobody wears these
# looks in the game, and the site has no room for them. --keep leaves it.
#
#   1. in one terminal:   cd Game && npm run dev
#   2. in another:        python3 scripts/make_cast.py            (all four)
#                         python3 scripts/make_cast.py lena dana
#
#   --keep       leave the baked folders (to try the export again without baking)
#   --no-bake    export from a folder kept before
#   --url, --chrome   as bake_heroine.py
#
# TO CHANGE A FACE: edit cast.ts, run this for that person, look, commit public/cast/.
# TO USE A NEW CCBS MODEL INSTEAD: put its GLB here under the same name, with the same
# bone and clip names (docs/agents/opening-demo-expedition.md says what is read from it).
# ============================================================================
import argparse, base64, json, os, shutil, subprocess, sys
from playwright.sync_api import sync_playwright

PACES = [{"name": "idle", "speed": 0}, {"name": "walk", "speed": 1.1}, {"name": "jog", "speed": 2.64}, {"name": "run", "speed": 4.18}]
# (GAME TUNING: three of them stand in one room with John on a phone, seen from 1.5 m in a talk: a face finer than TOTL's,
#  the rest coarser. `appearance`: looks/appearance.ts: a skin tone, centimetres taller, -10..10 broader)
LOD = {"body": 3, "sharp": 5, "head": 24, "hands": 7}
BOOTS = 0.3   # (their share of the boots' triangles)
CAST = {
    "marcus": {"look": "castMarcus", "appearance": {"skin": "brown", "height": 7, "width": 4}},
    "lena": {"look": "castLena", "appearance": {"skin": "light", "height": -6, "width": 1}},
    "theo": {"look": "castTheo", "appearance": {"skin": "light", "height": 2, "width": -4}},
    "dana": {"look": "castDana", "appearance": {"height": -1, "width": 3}},
}

parser = argparse.ArgumentParser()
parser.add_argument("who", nargs="*", default=list(CAST))
parser.add_argument("--keep", action="store_true")
parser.add_argument("--no-bake", action="store_true")
parser.add_argument("--url", default="http://localhost:5173")
parser.add_argument("--chrome", default="/usr/bin/google-chrome")
args = parser.parse_args()

here = os.path.dirname(os.path.abspath(__file__))
public = os.path.join(os.path.dirname(here), "public")
out = os.path.join(public, "cast")
os.makedirs(out, exist_ok=True)
GLTFPACK = ["npx", "--yes", "gltfpack@1.3.0", "-cc", "-kn", "-km", "-ke", "-vtf"]   # (as export_totl.py)

with sync_playwright() as p:
    for who in args.who:
        c = CAST[who]
        baked = os.path.join(public, "heroines", c["look"])
        if not args.no_bake:
            print(f"{who}: baking")
            subprocess.run([sys.executable, os.path.join(here, "bake_heroine.py"), c["look"], "--url", args.url, "--chrome", args.chrome], check=True, stdout=subprocess.DEVNULL)
        browser = p.chromium.launch(executable_path=args.chrome or None, args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = browser.new_page(viewport={"width": 400, "height": 400})
        page.set_default_timeout(1800000)
        page.on("console", lambda m: print("  page:", m.text[:200]) if m.type == "error" else None)
        look = "&".join(f"{k}={v}" for k, v in c["appearance"].items())
        page.goto(f"{args.url}/heroine-lab.html?heroine=fast&look={c['look']}&detail=100&live=off&skin_texture=off&strands=off&hold&{look}")
        page.wait_for_function("window.heroineLab || window.heroineLabError")
        error = page.evaluate("window.heroineLabError || ''")
        if error:
            sys.exit("The lab failed: " + error)
        spec = {"id": who, "lod": LOD, "bellies": [], "textureSize": 1024, "fineSize": 512, "renderSize": 2048, "paces": PACES, "hair": "light", "gear": BOOTS}
        result = page.evaluate("(spec) => window.heroineLab.exportTotl(spec)", spec)
        browser.close()
        plain = os.path.join("/tmp", f"cast-{who}.glb")
        with open(plain, "wb") as f:
            f.write(base64.b64decode(result["files"][f"{who}.glb"]))
        packed = os.path.join(out, f"{who}.glb")
        subprocess.run(GLTFPACK + ["-i", plain, "-o", packed], check=True, capture_output=True)
        meta = result["meta"]
        meta["appearance"] = c["appearance"]
        meta["files"] = {f"{who}.glb": os.path.getsize(packed)}
        with open(os.path.join(out, f"{who}.json"), "w") as f:
            json.dump(meta, f, indent=1)
        print(f"{who}: {os.path.getsize(packed) / 1048576:.2f} MB, {meta['triangles']} triangles, {meta['heightMetres']} m (others: {[n for n in result['files'] if not n.endswith('.glb')]})")
        if not args.keep and not args.no_bake:
            shutil.rmtree(baked)
