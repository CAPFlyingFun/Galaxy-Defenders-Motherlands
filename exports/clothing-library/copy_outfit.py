#!/usr/bin/env python3
# ============================================================================
# copy_outfit.py -- COPY OUTFITS INTO ANOTHER GAME, every file they need in their own folder.
#
# In the library a picture GDM already keeps (her normal map, and her colour or surface where GDM's material changes
# nothing) is not copied: its outfit.json points at it in the GDM repo ("gdm": "Game/public/heroines/..."). This copies
# each outfit's folder and brings those pictures into it, so outfit.json names only its own files ("file": ...) and
# the game needs nothing else of GDM. Run from anywhere in the GDM repo:
#
#   python3 exports/clothing-library/copy_outfit.py <destination folder> [outfit ...]
#       outfit: its folder in the library (Female/ARCH-Research-Suit-M1), its id (maryResearchSuit), or none for all
#   --with-skin-height   also bring GDM's skin depth picture (GDM's own shader reads it; most games will not)
# ============================================================================
import argparse, json, os, shutil, sys

LIBRARY = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(LIBRARY))

parser = argparse.ArgumentParser()
parser.add_argument("destination")
parser.add_argument("outfits", nargs="*")
parser.add_argument("--with-skin-height", action="store_true")
args = parser.parse_args()

manifest = json.load(open(os.path.join(LIBRARY, "manifest.json")))
chosen = [o for o in manifest["outfits"] if not args.outfits or o["folder"] in args.outfits or o["id"] in args.outfits]
if args.outfits and len(chosen) != len(args.outfits):
    sys.exit(f"not in the library: {sorted(set(args.outfits) - {o['folder'] for o in chosen} - {o['id'] for o in chosen})}")

for entry in chosen:
    source = os.path.join(LIBRARY, entry["folder"])
    target = os.path.join(args.destination, entry["folder"])
    if os.path.exists(target):
        shutil.rmtree(target)
    shutil.copytree(source, target)
    info = json.load(open(os.path.join(target, "outfit.json")))
    pictures = info["pictures"]
    if not args.with_skin_height:
        pictures.pop("skinHeight", None)
    for name, ref in pictures.items():
        if "gdm" not in ref:
            continue
        # (named for what it is, with the GDM file's own ending: normal.webp, colour.webp...)
        own = name + os.path.splitext(ref["gdm"])[1]
        shutil.copyfile(os.path.join(REPO, ref["gdm"]), os.path.join(target, own))
        pictures[name] = {k: v for k, v in ref.items() if k != "gdm"} | {"file": own, "fromGdm": ref["gdm"]}
    # (a two-tone catsuit's tone mask, the edges where the suit meets her skin: GDM's own file too)
    edges = (info.get("twoTone") or {}).get("edges")
    if edges and "gdm" in edges:
        shutil.copyfile(os.path.join(REPO, edges["gdm"]), os.path.join(target, "tone-edges.png"))
        info["twoTone"]["edges"] = {k: v for k, v in edges.items() if k != "gdm"} | {"file": "tone-edges.png", "fromGdm": edges["gdm"]}
    # (the face mask is the body's, not the outfit's: one copy beside the outfits, for every outfit of that body)
    face = info.get("appearance") or {}
    for key in ("faceMask", "faceMaskJson"):
        if face.get(key):
            shared = os.path.join(args.destination, "faces", os.path.basename(face[key]))
            os.makedirs(os.path.dirname(shared), exist_ok=True)
            shutil.copyfile(os.path.join(REPO, face[key]), shared)
            face[key] = os.path.relpath(shared, target).replace(os.sep, "/")
    with open(os.path.join(target, "outfit.json"), "w") as f:
        json.dump(info, f, indent=1)
    size = sum(os.path.getsize(os.path.join(dp, fn)) for dp, _, fns in os.walk(target) for fn in fns)
    print(f"{entry['folder']}: {size / 1e6:.1f} MB")

# the library's own description of each body, and the helper
os.makedirs(os.path.join(args.destination, "bodies"), exist_ok=True)
for body in ("female", "male"):
    path = os.path.join(LIBRARY, "bodies", f"{body}.json")
    if os.path.exists(path):
        shutil.copyfile(path, os.path.join(args.destination, "bodies", f"{body}.json"))
shutil.copyfile(os.path.join(LIBRARY, "clothingLibrary.ts"), os.path.join(args.destination, "clothingLibrary.ts"))
print(f"{len(chosen)} outfits copied to {args.destination}")
