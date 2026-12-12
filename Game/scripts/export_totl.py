#!/usr/bin/env python3
# ============================================================================
# export_totl.py -- make Mary and John as light glTF characters for TOTL: Legacy.
#
# (Joshua, 2026-12-09: "lightweight character exports for TOTL: Legacy". src/export/totlExport.ts does the work in the
# heroine lab; exports/totl-legacy/README.md says what comes out and how TOTL uses it.)
#
#   1. in one terminal:   cd Game && npm run dev
#   2. in another:        python3 scripts/export_totl.py            (both)   or   python3 scripts/export_totl.py mary
#
# Writes exports/totl-legacy/<id>.glb, <id>-palette-mask.png and <id>.json (what is in it: sizes, bones, clips, belly).
# Mary also <id>-live.glb (v0.2.201): the same with every one of her body file's body shapes, for a game that runs the
# builder's live body beside her (totlExport.ts `bodyShapes`; README "The live version").
# Each GLB is packed by gltfpack (meshopt compression, positions and normals quantized: three.js reads it with its own
# MeshoptDecoder, as totlCharacters.ts sets up); the plain GLB three.js writes is kept beside it, git-ignored, in
# exports/totl-legacy/unpacked/ (for a tool that cannot read meshopt, Blender's importer among them).
#   --quick   fewer belly keys and two clips (to try a change)
#   --url, --chrome   as bake_heroine.py
# ============================================================================
import argparse, base64, json, os, subprocess, sys
from playwright.sync_api import sync_playwright

# THE TWO CHARACTERS (GAME TUNING for TOTL's phones: TOTL looks down on them from above, several on screen at once)
PACES = [{"name": "idle", "speed": 0}, {"name": "walk", "speed": 1.1}, {"name": "jog", "speed": 2.64}, {"name": "run", "speed": 4.18}, {"name": "sprint", "speed": 6.05}]
# THE FAR VERSIONS (TOTL's zoomed-out camera: a character there is 30-150 px tall): geometry only, drawn with the full
# version's materials and skeleton (totlExport.ts `far`). GAME TUNING: about a tenth of the full body's triangles.
FAR_LOD = {"body": 1.2, "sharp": 2.5, "head": 4, "hands": 2}
CHARACTERS = {
    # Mary in M1, the A.R.C.H. Research suit (its teal the palette's accent; the key the far-off colour it is swapped for)
    "mary": {"look": "maryResearchSuit", "key": "#ff0000",
             # (her NAVEL kept whole, v0.2.203: TOTL's pregnant Mary pushes it out as the builder does, and at her belly's
             # 35 % the outie kept a quarter of its points: a few flat facets. About 630 points, 1,200 triangles more.)
             "spec": {"id": "mary", "lod": {"body": 12, "sharp": 35, "head": 40, "hands": 30, "navel": 100},
                      "bellies": [0, 25, 50, 75, 100, 125, 150, 175, 200], "clipBellies": [0, 100, 200], "live": True, "pregnancy": True, "bodyShapes": True, "textureSize": 1024, "renderSize": 2048, "paces": PACES, "hair": "light"}},
    # John in his black J1, the A.R.C.H. Engineer suit (his neon the accent)
    "john": {"look": "johnSuitBlack", "key": "#ff00ff",
             "spec": {"id": "john", "lod": {"body": 12, "sharp": 35, "head": 40, "hands": 30},
                      "bellies": [], "textureSize": 1024, "renderSize": 2048, "paces": PACES, "hair": "light"}},
}

parser = argparse.ArgumentParser()
parser.add_argument("who", nargs="*", default=["mary", "john"])
parser.add_argument("--quick", action="store_true")
parser.add_argument("--far", action="store_true", help="only the far versions (<id>-far.glb)")
parser.add_argument("--near", action="store_true", help="only the full versions")
parser.add_argument("--url", default="http://localhost:5173")
parser.add_argument("--chrome", default="/usr/bin/google-chrome")
args = parser.parse_args()

here = os.path.dirname(os.path.abspath(__file__))   # (this folder: check_totl_live.mjs is beside it)
out = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "exports", "totl-legacy")
os.makedirs(out, exist_ok=True)
unpacked = os.path.join(out, "unpacked")
os.makedirs(unpacked, exist_ok=True)

# gltfpack, pinned (fetched by npx the first time). -cc meshopt compression; -kn -km -ke keep the bones', meshes' and
# materials' names and their extras (TOTL finds the materials `body`, `accent`, `accent-sole`, `emblem-mark` by name, and the
# body's own accent is in its extras); textures are left as they are (the palette mask was measured on the JPEG as written).
# -vtf keeps the texture layout as plain numbers: quantized, gltfpack moves it with a texture transform on each
# material, which the far version (its geometry, the full version's materials) cannot share.
GLTFPACK = ["npx", "--yes", "gltfpack@1.3.0", "-cc", "-kn", "-km", "-ke", "-vtf"]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chrome or None, args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    jobs = [(who, far) for who in args.who for far in ([False] if args.near else [True] if args.far else [False, True])]
    for who, far in jobs:
        c = CHARACTERS[who]
        spec = dict(c["spec"])
        if far:
            # (a far version keeps her belly but not pregnancy's few millimetres at her navel: too small to see far off)
            spec.update({"far": True, "lod": FAR_LOD, "paces": [], "pregnancy": False, "bodyShapes": False})
        if args.quick:
            spec["bellies"] = spec["bellies"][::4] if spec["bellies"] else []
            spec["paces"] = PACES[:2]
            spec["clipBellies"] = spec.get("clipBellies", [])[:1]
        page = browser.new_page(viewport={"width": 400, "height": 400})
        page.set_default_timeout(1800000)
        page.on("console", lambda m: print("  page:", m.text) if m.text.startswith("[totl]") or m.type == "error" else None)
        key = c["key"].replace("#", "%23")
        page.goto(f"{args.url}/heroine-lab.html?heroine=fast&look={c['look']}&detail=100&palette={key}&skin_texture=off&strands=off&hold")
        page.wait_for_function("window.heroineLab || window.heroineLabError")
        error = page.evaluate("window.heroineLabError || ''")
        if error:
            sys.exit("The lab failed: " + error)
        result = page.evaluate("(spec) => window.heroineLab.exportTotl(spec)", spec)
        for name, data in result["files"].items():
            path = os.path.join(unpacked if name.endswith(".glb") else out, name)
            with open(path, "wb") as f:
                f.write(base64.b64decode(data))
            print(f"wrote {path} ({os.path.getsize(path) / 1048576:.2f} MB)")
            if name.endswith(".glb"):
                packed = os.path.join(out, name)
                report = os.path.join(unpacked, name + ".report.json")
                # (a far version has no pictures of its own, so gltfpack would drop its texture layout as unused: -kv
                # keeps it, as it wears the full version's pictures)
                # (and the LIVE version, <id>-live.glb: -kv keeps its TEXCOORD_1, each point's number in the builder's body
                # file, which no material uses; -vpf keeps its points in metres, so the live body's own point moves, in
                # metres, add to them as they are: quantized, they would be in the packed file's own units)
                subprocess.run(GLTFPACK + (["-kv"] if far else []) + (["-kv", "-vpf"] if name.endswith("-live.glb") else []) + ["-i", path, "-o", packed, "-r", report], check=True, capture_output=True)
                print(f"packed {packed} ({os.path.getsize(packed) / 1048576:.2f} MB)")
                if name.endswith("-live.glb"):
                    # (v0.2.203: read the PACKED file as a game does and check every point is still tied to its own
                    # builder point; v0.2.201's check ran before the packing and missed that 86 % were not)
                    split = str(result["meta"]["live"]["sourceSplit"])
                    check = subprocess.run(["node", os.path.join(here, "check_totl_live.mjs"), path, packed, split], capture_output=True, text=True)
                    print("  " + (check.stdout.strip() or check.stderr.strip()))
                    if check.returncode != 0:
                        sys.exit(f"{packed}: its points' builder numbers did not survive the packing")
        meta = result["meta"]
        name = who + ("-far" if far else "")
        meta["files"] = {n: os.path.getsize(os.path.join(out, n)) for n in result["files"]}
        meta["unpackedGlbBytes"] = os.path.getsize(os.path.join(unpacked, f"{name}.glb"))
        with open(os.path.join(out, f"{name}.json"), "w") as f:
            json.dump(meta, f, indent=1)
        print(json.dumps({k: meta[k] for k in ("triangles", "points", "heightMetres", "seconds")}))
        page.close()
    browser.close()
