# The first region, round Wailua (agent notes, 2026-11-28; branch `wailua-region-wip`)

Notes for CLAUDE.md, written as it is written. Nothing here is pushed; `Game/package.json`'s version is not bumped.
The plan this follows: `docs/plan/MOTHERLANDS_PLAN.md` section 9, step 5, "the first region, with the island's own flora
and its glow at night"; the region is the 1 m lidar square round her arrival (v0.2.183, `lidarDetail.ts`).

## What was built

- THE FIRST REGION, ROUND WAILUA (2026-11-28; `world/island/wailuaRegion.ts`, `shoreField.ts`, `shoreWorker.ts`,
  `greyPng.ts`): the 1 m square round her arrival (v0.2.183) made a place. (1) BEACH SAND, a new setting, Settings ->
  WORLD -> Beach sand (`gdm.beachSand`, `?sand=height|shore`, live; hud.ts row under Wailua ground): BY HEIGHT, the
  default, as the whole island always has been (Joshua: "The biomes stay by height, as now"), or BY THE SHORE: inside
  the 1 m square the sand is how far the place is from the OPEN SEA, not how high it is, so the beach is a band along
  the water and the lawns, roads and low ground behind it (1-3 m up, all sand by height: v0.2.183's known issue 1) are
  grass. HOW FAR THE SEA IS: worked out once, IN A WORKER (`shoreWorker.ts`, the sums `shoreField.ts`), from the
  square's own shoreline picture (Mow & Grow's `coast-wailua.png`, 2 m a pixel, the same picture the sea is drawn
  from): every 4 m cell is sea where the ground is under the sea's surface (WATER_Y, -0.4 m); narrow water is taken
  out (shrunk 12 m and grown back: the drains and the canal); only big water joined up (over 4 hectares) is the OPEN
  SEA, and the pockets left (the lagoon behind the beach at the river's mouth, ponds, the canal) are INLAND WATER;
  every cell's distance to each, exact (Felzenszwalb and Huttenlocher's distance transform), kept as bytes, 0.5 m a
  step (127.5 m the furthest). Only when something wants it (the sand by the shore, or the sci-fi flora) and the 1 m
  ground is in: never with the defaults. 0.2-0.8 s of sums in the worker in the test browser, none on the game's own
  thread (it took 0.5 s there at first: a hitch, so it moved). Wanted from the start, it is waited for in the island's
  own loading step, so the first picture has the right sand. THE SAND (`groundPaint.ts` `SHORE_SAND`, `SHORE_GLSL`,
  `setShore`; only in the shader while chosen, its own define `GROUND_SHORE`, so by height the island's shader is as it
  was): fully sand within 40 m of the open sea and none past 70 m, and where the ground is LOW (under 2.2 m, none by
  3 m: the sand spit she arrives on is 1.3 m up, 57 m from the water) out to 90 m, none past 130 m; never over 5.5-8.5 m
  up (a dune's top, not the hills); its edge wandering in and out by up to 12 m by the place's own noise; changing over
  from by-height at the square's edge over its last 150 m. Her arrival stays on the sand. The distances go to the
  graphics chip as one 875 x 875 R8 picture (0.77 MB). The ground's sand weight was made one number (`sandW`) for both
  Ground modes, Solid colours and Textures: by height it is exactly the old mix (pixel-compared with the build before:
  the same but for the sea's moving waves, 0.07-0.4 % of pixels).
  (2) TREES AND FLORA STAND ON THE GROUND AS IT IS DRAWN (v0.2.183's known issue 3, and one more found on the way):
  the 1 m ground is built coarser far from the camera and finer near it (8-16 m a point far off, 1-2 m near), and a
  plant or tree planted on it stood on the ground as it was drawn THEN; walking up to it, or switching Wailua ground in
  Settings, left it floating or buried (MEASURED on the build before: switched on with the flora up, 85 of 164 plants
  drawn floated, up to 6.2 m, 19 buried to 6.2 m; switched off again 291 of 392 floated, up to 9.4 m; the photo trees
  walking onto the hills, 5,070 of 10,043 floated, up to 8.3 m, 188 buried to 9.5 m). Now: (a) every chunk of the 1 m
  ground built again tells the island (`lidarDetail.ts` `onRebuilt`, its square) and every tree and plant there is SEATED
  AGAIN next frame on the ground as drawn now, by the same rule it was planted with (trees.ts and floraPlanting.ts
  `reseat`, `seatAgain`; flora `seatY`: its foot on the lowest ground round it, `drop` into it; a plant whose foot circle
  touches the chunk, a tree whose patch reaches it, as trees stand up to 3.7 m outside their own patch, jittered: the
  first try missed the trees just west of x 21,000, 12-16 cm off); (b) the 1 m ground turned on or off, or the region's
  rules changed (the sand, the flora's region), the patches there are seated again at once and PLANTED AGAIN in the
  background (`replant`; the flora within its 3 ms a frame, the trees two patches a frame), each new one taking its old
  one's place, so nothing pops out (the trees' draws: `Cell.bySpecies`, `slots`; the 3D trees refilled,
  `TreeObjects.invalidate`). MEASURED on the final build: at every step (planted with it off, switched on, +8 s, walked
  onto the hills, Fine, off again) 0 plants and 0 trees floating or buried, every foot within 0.1 mm of its rule.
  (3) THE REGION'S FLORA (Settings -> WORLD -> Landscaping -> Sci-fi flora; landscaping stays OFF by default): inside
  the square the flora grows by the region's own kinds of ground (`wailuaRegion.ts` `kindAt`, `floraPlanting.ts`
  `setRegion`): BEACH where the sand is drawn (by height or by the shore, the same sums as its shader), sparse spore pods
  and siphon coral, nothing tall; BANKS within 22 m of inland water, or wet low ground (under 1.6 m, 60 m or more from
  the sea): the lagoon, the ponds, the river's low edges and the marshy fields of the plain, THICK (0.6 of the places
  tried) with siphon coral reeds, crescent ferns and glowbells, and a lantern cap here and there; LAWNS, the rest of the
  plain under 11 m (jittered as the ground's colours are): tall caps in GROVES about 100 m across with open lawn between
  (`groveAt`, a place's chance x 0.25 to 3.75 by noise), clusters and ferns round them; the hills and forest as the rest
  of the island (the giants on the hills behind the beach). AT NIGHT, by the procedural sky's `night`, each kind glows
  in its own colours (`REGION_HUES`): the sea's cyans and greens on the beach and banks, warm amber, violet and magenta
  on the lawns like the lights of homes. The 25-80 m clear round her arrival is kept. Tuning numbers are all GAME
  TUNING, to be tried on his phone. Pictured at 13:15, 18:15 and 21:30.

## Files

New: `Game/src/world/island/wailuaRegion.ts` (the region: shore field, sand sums on the CPU, kinds of ground),
`shoreField.ts` (the distance sums, no three.js), `shoreWorker.ts` (the worker), `greyPng.ts` (the grey PNG reader,
moved out of trees.ts unchanged so a worker can use it).
Changed in `world/island/`: `groundPaint.ts` (SandMode, SHORE_SAND, the shore part of the shader, `setShore`),
`islandWorld.ts` (the region wired: `setBeachSand`, the shore field when wanted, re-seat/re-plant on the 1 m ground's
changes, `plantCheck` for test pages), `lidarDetail.ts` (`onRebuilt`), `trees.ts` (re-seat, re-plant, `seatCheck`),
`treeObjects.ts` (`invalidate`), `flora/floraPlanting.ts` (region kinds, groves, hues, re-seat, re-plant, `seatCheck`).
SHARED FILES, small edits: `heroine/heroineSettings.ts` (`beachSand`, `BEACH_SAND_CHOICES`, key `gdm.beachSand`,
`?sand=`), `ui/hud.ts` (one row, one import), `main.ts` (the option passed, the live change, `· shore` on the readout's
`1m` line).
Test pages: `gdm.island.plantCheck(x, z, radius)` (trees and plants against the ground drawn now, how many re-seated and
re-planted, the shore field's state and distances there), `gdm.island.setBeachSand('shore')`.

## Measured (the built game, software test browser, 932 x 430, touch, her alone, no live body; FPS is for his phone)

Each line: triangles in the frame · draw calls · graphics est. (the full readout's `GPU est`). Day is 13:15 and night
21:30: the same in every case (the sky is one box either way, and the glow is a number in the flora's shader). Before
is v0.2.184 as on this branch's start (5b6e620); after is this branch.

THE DEFAULTS (Landscaping Off, Beach sand by height): before and after THE SAME, to the triangle:
- Medium: arrival 636,258 · 107 · 95 MB; hills (x -470, z -70) 663,336 · 79 · 88 MB (after 87).
- Fine: arrival 1,132,312 · 107 · 105 MB; hills 1,123,050 · 79 · 98 MB.
- The ground pictured by height, before and after: pixel for pixel the same but for the sea's moving waves (0.07-0.4 %
  of pixels).

SCI-FI FLORA ON (after: Beach sand by the shore; the region's kinds of ground):
- Medium arrival: before 668,198 · 119 · 96 MB, 166 plants drawn; after 672,520 · 119 · 96 MB, 176 drawn.
- Medium hills: before 764,716 · 96 · 88 MB, 392 drawn; after 772,112 · 96 · 89 MB, 432 drawn.
- Fine arrival: before 1,164,252 · 119 · 105 MB; after 1,168,574 · 119 · 106 MB.
- Fine hills: before 1,224,438 · 96 · 98 MB; after 1,232,056 · 96 · 99 MB.
- So: 4-8 K more triangles (the banks and groves), the same draws, +1 MB (the shore's distance picture, 0.77 MB).
- Planted within 600 m (the region's kinds): at the arrival 326 lawn, 52 bank, 37 beach, 52 forest; on the hills 943
  forest, 453 lawn, 17 bank, 10 hill.
- The shore's distances: 0.17-0.81 s of sums in the worker (this machine's 2 CPUs shared with the software renderer),
  none on the game's own thread.

TREES AND PLANTS ON THE GROUND DRAWN (planted with the 1 m ground Off, switched to Medium while they stand, her walked
onto the hills, Fine, Off again; the plants drawn, their feet against the ground at their middles; "floating" over
5 cm above it, "deep" over 1 m under where a plant is planted to stand (photo trees 0.4 m in)):
- Before, the flora: switched on +8 s 85 of 164 floating (up to 6.2 m), 19 deep (to 6.2 m); on the hills 4-8
  floating, 41 deep (to 9.6 m); Off again 291 of 392 floating (up to 9.4 m), 21 deep.
- Before, the photo trees (Hybrid): on the hills 5,070 of 10,043 floating (up to 8.3 m), 188 deep (to 9.5 m); Fine
  5,227 floating; Off again 140 floating, 185 deep.
- After: 0 floating and none deeper than its own planting at every step, flora and trees; against the planting rule
  itself (`plantCheck`) every foot within 0.1 mm; 532-2,438 plants and 5,760-15,059 trees seated again, 2-70 flora
  patches and 14-29 tree patches planted again, as the steps went.

## Left / not done

- Rivers & lakes stay off (their channels are not cut into the 1 m ground), as asked.
- The beach band's numbers (40/70 m, low ground to 90/130 m, dunes to 5.5-8.5 m) and the flora's densities are first
  guesses for his phone. TEST TOOLS has no live sliders for them.
- The river in the 1 m data has no water: the lidar has no returns from it, so Mow & Grow filled it with the island's
  coarse heights (3-6 m, smooth), higher than its own banks (1-2 m). It reads as a grassy valley with low banks; the
  region's 'bank' plants grow along those low edges. A real river there needs the water drawn (Rivers & lakes) and its
  bed cut into the 1 m ground.
- Seen, not ours: a large smooth rise of land east of the square, 1.7-2.3 km offshore (island x over 23,000), is in the
  island's own old heights and the lidar file alike (old 19.8 m / lidar 19.6 m at x 23,400, z -800), so its coast gets
  beach sand by the shore too.
- The trees (Beyond Extinction's photo and 3D trees) follow the real vegetation maps, not the region's kinds; only
  their seating is new.
