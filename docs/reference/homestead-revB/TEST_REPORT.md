# Homestead Lab (Revision B) in GDM: test report

2026-12-10. The TOTL farmhouse built as an isolated room of Galaxy Defenders: Motherlands, from the Revision B handoff
and ChatGPT's material pack, reusing GDM's home stack. **Not on `main`, not in TOTL**: on its own branch for Joshua to
test and approve.

| | Branch | Version | Commit |
|---|---|---|---|
| Started from | `claude-work` (= `main`) | v0.2.193 | `4e6ea72` |
| Delivered on | `claude/homestead-lab` | v0.2.194 | see the branch's head (this report's commit) |

**How to open it:** Settings -> WORLD -> Map -> **Homestead Lab (TOTL farmhouse, Rev B)**, or add `?map=homestead` to the
game's address. (The game reloads on a map change.) Settings -> WORLD -> **Homestead view from above**: Auto, Roof on,
Cutaway.

All measurements below were made in the BUILT game (`vite build`, served locally) in a **software-rendered** test browser
(SwiftShader, no graphics chip) at the iPhone's landscape size, 932 x 430, with touch. Frame rates there (1-3 FPS) say
nothing about the phone: **draw calls, triangles and memory are real counts; the FPS is not**. Nothing here was run on an
actual iPhone yet.

## What was built

- **Geometry from the Revision B JSON, unchanged:** the 16 x 10 m rounded shell (40-point outline, 0.20 m walls), its 10
  windows at their sills and heads (W10 frosted), the 2.40 m front entry, the partitions (0.15 m), the six sliding doors
  D01-D06, the 2.8 m ceilings and the living room's raised ceiling to 3.6 m along its profile, the raised roof to 3.95 m,
  the porch, the 28 furniture footprints, the spawns. Checked: the walls' boxes against the JSON's own collision outline
  (`collision_wall_polygons_open_doors`), 1 cm grid: 13.84 m² of boxes against 13.87 m² of outline; 0.03 m² of the
  outline is not in the boxes (the outer corner wedges), nothing of the boxes is outside it.
- **Concept B's look, from the material pack:** its 20 materials, one each and shared (pearl panels, champagne and
  graphite metals, stone and bath tile, wood, the three weaves, the rug, porch pavers, glass, neon orange/cyan/green,
  diffusers); each of the 28 pieces dressed in the pack's materials for its parts. Glows are emissive surfaces; there is
  one real lamp (a warm point light under the ring) besides the sun, sky and a fill.
- **Run as a GDM home:** the same minds, walk grid, walls, chairs, home life, prompt, sliding doors, first and third
  person, swap, as the Fishers' home. A 40 x 40 m test plot round it (lawn, path, fence, raised beds, orange trees).
- **Kept separate for TOTL later:** `Game/src/world/homestead/` (its README lists what it reuses and what TOTL would need).

## Results

### Room access and loading
| Check | Result |
|---|---|
| Map choice and `?map=homestead` | PASS: loads and plays in 14-24 s in the test browser (the Fishers' home 17.6 s) |
| Download for the Homestead | 0.72 MB of material pictures (21 files) + 77 KB of code, fetched only on its map, kept offline on first use |
| Portrait | PASS: opened upright, the "turn your phone" cover, nothing built; turned on its side, it loads and plays |
| Other maps still load | PASS: island 19 s, domed town 17 s, prologue 13 s, the Fishers' home 18 s; no errors on any |
| Console errors | none on any page |

### Walls and doors (a body of GDM's 0.3 m radius walked into each)
| Walked into | Stopped at (blueprint m) | Expected |
|---|---|---|
| Partition z 4 from the bedroom | z 3.625 | 4 - 0.075 - 0.3 = 3.625 PASS |
| Partition x 5.2 (bathroom) | x 4.825 | 5.2 - 0.075 - 0.3 = 4.825 PASS |
| West window W04 | x 0.5 | 0.2 + 0.3 PASS |
| East wall behind the counter | x 15.5 | 15.8 - 0.3 PASS |
| The NW chamfer, diagonally | 0.28 m from its face | 0.30: 2 cm in on the turned wall, within GDM's tolerance |
| The curved sectional | stopped at its front | PASS |
| The plot's fence | z 24.64 | 25 - 0.06 - 0.3 PASS |
| Doors | D01 open (1.0) with Mary 0.9 m from it, every door shut (0) 9 s after she left | PASS |

### Both controls, switching, cameras
| Check | Result |
|---|---|
| First person (the start view) | PASS: pictures in the living room, bedroom, office, bathroom, kitchen |
| Third person | PASS (follow) |
| Swap Mary <-> John (🔄) | PASS both ways |
| Camera kept under the ceilings | PASS: 2.8 m, up to 3.6 m under the vault (the lower of the ceiling over her and over the camera) |
| Camera kept off the walls | PASS, the turned chamfer walls too |
| View from above | PASS: AUTO aim's CAM -> TOP rises to 10 m over her, the roof lifts while she is inside, comes back when she is outside |

### AI and interactions
| Check | Result |
|---|---|
| The prompt at each thing | PASS: OPEN FRIDGE, OPEN PANTRY, DRINK (kitchen sink), SIT (dining chair, sectional, desk), SLEEP (both beds), USE TOILET, DRINK / WASH UP (vanity), SHOWER, LOOK OUTSIDE (windows), TAKE OFF BELT (nightstand), EXERCISE (open floor), TALK TO JOHN/MARY |
| Sit by the prompt, get up | PASS: the chair pulled out, sat, GET UP |
| The one standing by | PASS: John exercised, then came over and talked with Mary, on his own |
| Household simulation, 3 days (`SIM_HOME=homestead`) | 38 of 38 PASS: both eat (4-5 meals a day), drink, use the toilet (4-6 a day), sleep 8.4-9.4 h, 9-10 kinds of pastime, never inside the furniture (0 of 66,305 frames), never on top of each other (0.59 m nearest); the pantry run down, a blocked bathroom, one toilet for two, a takeover, John away (Mary eats 26% more stressed), companion, save/load all pass |
| The Fishers' home, same simulation | 39 of 39 PASS (unchanged by the Homestead's additions) |

### Pregnancy OFF / ON (separate from the belly slider)
| State | Loaded as | Sit at the dining table | Lie in the double bed |
|---|---|---|---|
| OFF (belly 10 %) | no week chip | PASS | |
| ON at 0 % | WEEK 12 | PASS | |
| ON at 100 % | WEEK 34 | PASS (the chair stops short of her belly) | PASS |
| ON at 200 % | WEEK 42 | PASS (the chair stops short of her belly) | PASS |

### Cost (real counts; the frame rate is the software browser's, NOT the phone's)
| | The Fishers' home | Homestead Lab |
|---|---|---|
| Draw calls, whole frame, both characters | 88 | 132-136 |
| Triangles, whole frame | 277,000 | 370,000 |
| Graphics memory (the game's own estimate) | 86 MB | 127 MB |
| The house alone | | 66 draws (the house and plot merged by material, 6 doors, 3 chair instancings, the toilet, the sky), 61,400 triangles |
| Its pictures | none | 20 at 512 px (the phone's World textures setting): about 28 MB on the graphics chip with mipmaps; Settings -> World textures 256 makes that a quarter |

## Known limitations and deviations (for Joshua's call)

1. **The double bed is used from its east side only.** The blueprint's nightstand stands at the bed's west side by the
   hips (0.7-1.3 m from the head), where a body sits on the bed's edge to lie down. *Revision C idea:* the nightstand at
   the head of the bed.
2. **John has no nightstand of his own**, so he keeps his belt on at night, and he sleeps in the spare bed (the double
   bed has one usable side).
3. **The sectional's three middle seats can't be reached**: the coffee table is 0.46-0.55 m in front of them and GDM's
   body needs 0.6 m. Its two end seats work (sit, read, watch the screen). Nobody naps on it (GDM's nap lies along a
   straight sofa). *Revision C idea:* the coffee table smaller or further in.
4. **Props, not used:** the three bar stools (a 0.7 m perch needs a new pose) and the two dining chairs by the south
   glazing (0.67 m between the table and the glass leaves no room to pull one out).
5. **The fridge is counter-height**, as the blueprint draws `kitchen_e` (0.9 m); the art's tall fridge would stand in
   front of window W08.
6. **Heights kept where a body meets the furniture** (GDM's, measured on Mary and John): mattress 0.50, duvet 0.555,
   pillows 0.62, nightstand top 0.56, chair seats 0.465, cushions 0.48, table and desk tops 0.76. The headboards are 0.83 m
   (under the bedroom windows' 0.85 m sills; the blueprint's bed is 0.65).
7. **Light:** as in the Fishers' home, the house's walls and roof cast no shadow (GDM's shadow follows the one played, a
   few metres round them), so sunlight reaches every room. Glows are tuned for GDM's renderer (no tone mapping): the
   pack's strength 2.0 turned the orange neon yellow, so they glow at 1.
8. **Decorative, not physical:** the rounded frames, coves, ring light and cushions are drawn only; walking and the
   camera use the layout's boxes (the sectional's are slices along its curve). The potted plants are solid.
9. **Not tested on the iPhone yet**; frame rates in the test browser are not the phone's.
