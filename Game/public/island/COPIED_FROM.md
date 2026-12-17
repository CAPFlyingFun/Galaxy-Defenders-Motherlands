# The island's files: copied from Beyond Extinction

Copied 2026-11-19 from Beyond Extinction's web version
(`capflyingfun/beyond-extinction`, `artifacts/beyond-extinction/public/assets/`, main at 70f3f97).
Not edited by hand. To refresh, copy the same files over these again and run
`python3 scripts/make_island_overview.py` (from `Game/`).

| here | from Beyond Extinction |
| --- | --- |
| `manifest.json`, `coast_mask.png`, `hydro.json`, `README.md` (and its height tiles `height/A..H/*.png`: see below) | `terrain/kauai/` |
| `textures/{sand,grass,jungle,cliff,mountain,snow,reef}.jpg`, `riverbed_{sand,cobble,silt,algae}.jpg`, `water_normal.png` | `textures/` |
| `sky/daysky_bg.jpg` | `hdri/daysky_bg.jpg` |
| `veg/{canopy,landcover,water,river}.png`, `veg.json`, `README.md` (the real vegetation rasters) | `terrain/kauai/veg/` |
| `trees/{palm,cycad,sago,fern,aspen,conifer}.png` (photo trees) | `trees/` |
| `billboards/billboard_bush_01.png` | `billboards/` |

Made here (not copied): `kauai/overview.png`, the whole island at 513 x 513 for the coarse far island
(`scripts/make_island_overview.py`).

THE HEIGHTS ARE KEPT ONCE, AS 16 x 16 TILES (v0.2.212, 2026-12-17; Joshua: "compress and consolidate when possible"):
`kauai/height16/` (made from Beyond Extinction's 8 x 8 tiles by `scripts/make_island_tiles16.py`) is the only copy on the
site. Beyond Extinction's own 7 km tiles (`height/`) and the 32 x 32 and 64 x 64 cuts (`height32/`, `height64/`,
`scripts/make_island_tiles_n.py`) were the same heights again (91 MB); every one of their 5,184 tiles was checked to
be, pixel for pixel, a part of the 16 x 16 tiles (or four of them side by side), and the game now cuts them from those
as it loads them (`src/world/island/tileStreamer.ts` `readGridTile`). Their manifests stay (Settings -> WORLD -> Island
grid still offers all four grids); their `file` names are no longer read. To run the scripts that read Beyond
Extinction's 7 km tiles again (make_island_tiles16.py, make_island_overview.py), copy `terrain/kauai/height/` back
from it first; they are in this repo's history too (before v0.2.212).

The code that uses them is `Game/src/world/island/`, brought over from Beyond Extinction's
`KauaiTileStreamer.ts`, `terrainSampling.ts`, `kauaiTile.worker.ts`, `KauaiCarve.ts`, `kauaiCarveCore.ts`, `KauaiHydro.ts`,
the ocean in `KauaiStreamScene.ts`, and (2026-11-20) the forest in `KauaiTrees.ts` -> `trees.ts` (each file says what
changed).

## The 1 m ground round Wailua: copied from Mow & Grow (v0.2.183)

Copied 2026-11-27 from Joshua's Mow & Grow: Family Lawn Co. (`CAPFlyingFun/Mow-Grow-Family-Lawn-Co`, `public/terrain/`,
main at f681fa2) by `python3 scripts/make_wailua_lidar.py <its checkout>` (from `Game/`), which also writes
`kauai/wailua-1m.json`. Not edited by hand; to refresh (a bigger or another square), run the script again.

| here | from Mow & Grow |
| --- | --- |
| `kauai/wailua-1m/c55_r30.png` ... `c58_r33.png` (16 tiles of 875 m, 876 x 876, Terrarium RGB) | `public/terrain/wailua-1m/` |
| `kauai/wailua-1m/coast-wailua.png` (the sea's shoreline there at 2 m, -8..+2 m as 0..255) | `public/terrain/coast-wailua.png` |

What they are: NOAA's 2013 USACE NCMP topobathy lidar DEM of Kaua'i (dataset 9335: 1 m, bare earth, metres above
local mean sea level, public data), fetched by Mow & Grow's lidar workflow for the square island x 20125..23625,
z -1750..1750 (65% of it has lidar: the coast and the homes behind it), and baked there (its
`tools/terrain/bake_layers.py`) with OUR island's own heights (`kauai/height/`) where the lidar has none, blended into
them over 40 m, so its edges meet this island's ground with no step. The islet off Wailua keeps the island's old
heights (the lidar sees open sea there). The code that draws it: `Game/src/world/island/lidarDetail.ts`.
