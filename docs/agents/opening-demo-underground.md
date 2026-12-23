# The opening demo, part 2: THE UNDERGROUND (the passage, the chamber, the seal, the ledge)

Branch `demo-underground`. Joshua's Draft 2, Scenes 1 to 3: the place, made to look like the draft. Everything is still made
in code: NOTHING IS DOWNLOADED. The story's words, beats and shots are not here (parts 1, 3 and 5).

## What it is now

**The stone has its own small shader** (`stoneMaterial.ts`), instead of three.js's standard material. Two small pictures of rock,
worked out in code as the place is built (`stoneTiles.ts`: bedded wall rock, packed ground), are laid on every shape from three
sides, so nothing needs a picture layout and nothing stretches; they lean the surface, so the torch rakes across it. A pixel of
stone is lit by AT MOST THREE lights (the flashlight and two of its place's own) and a faint light from everywhere:

| | second light | third light (a line, not a point) |
|---|---|---|
| passage | the beam's bounce off the rock | the chamber's blue along the crack |
| chamber | the expedition's work lamp, the column's shadow falling across the room from it | the column, its three fins throwing soft dark rays |
| ledge and drop | the chamber's light out through the arch | the glow along the floor of the deep |

three.js's own five lights stay for John and the team (whose bodies use three.js's materials): all made at the start, none added.

1. **THE PASSAGE** (`tunnel.ts`): level beds of rock broken along their length, each its own tone, damp running down; old worked
   arches, some of their blocks fallen; scree and rubble along the walls (never in his lane); roots in bundles; pools on the floor.
   The markings are pale tablets with the symbols CUT INTO them (`carvings.ts`: depth, worn edges, dirt in the cut). While the
   scanner reads (`setGlow` over 0.5) the symbols light teal behind a bright line that SWEEPS across; then they die away over 1.3 s.
   The crack is a real cleft now (0.64 m half width, pinched at the top), opening out again to the doorway.
2. **THE BEAM** (`flashlight.ts`, `caveLight.ts`, `dust.ts`): a hot middle, a softer ring, an edge, a little stray light past it;
   its bounce off the rock; motes that hang in the air and are seen only where it lights them; a very faint cone from outside it;
   and, from 14 to 34 m off, the torch as one small bright dot.
3. **THE CHAMBER** (`chamberRoom.ts`, `columnStone.ts`, `chamber.ts`): cut and fitted stone, very round: 24 piers, sunk panels of
   laid blocks, a ledge, the frieze on fitted tiles, the piers going on up the dome as ribs to a boss. The column is dark polished
   stone with threads of blue light seen IN it, at three depths, that slide against each other as you walk round it. The floor's
   three rings and twelve spokes are grooves; from energy 0.5 the light runs out along them from the middle. Each frieze symbol
   that lights throws teal on the wall round it. The mechanism: a stone desk, three dials with the three symbols, the middle one
   and the desk under it cracked through, light leaking. The camp: cases, laptop, mug, work lamp on a tripod, cable, battery.
4. **THE SEAL**: the barrier is a slab with a LINE OF LIGHT along its foot, on both faces, so how much room is left is plain from
   anywhere; it slides (it no longer stretches), grit runs down it, dust is thrown into the room as it slams. The great block
   falls from the dome, lands with dust and pieces, and is solid from then on; it never lands on anyone or in the doorway.
5. **THE LEDGE AND THE TUNNEL** (`abyss.ts`): 190 m across, 172 deep, over a kilometre long: a cliff, great ribs up both sides and
   over the vault, galleries, ten bridges on piers, mist glowing in the deep, about a thousand tiny lights in rows. Its haze is by
   the camera's distance, so it holds from anywhere out to 165 m from the cliff.

## What the other parts can use

Everything that was there keeps its name. New, or now real:

- `tunnel.shed(x, z, seconds, strength)`: threads of grit and fine dust from the roof there. `tunnel.roofAt(x, z)`.
- `Marking.setGlow` / `symbols[k].setGlow`: as before; over 0.5 it sweeps.
- `chamber.setBarrier`, `barrierGap`, `onSealed`: as before. `chamber.dropBlock(x, z, now?)`: resolves as it lands (1.2 s);
  `now` = lying there at once (a step's `skip`). It may come down up to a metre or so from (x, z) if someone stands there.
- `underground.openArch(now?)`: `now` = open at once (a step's `skip`). It still returns a promise.
- `underground.lightsOut(seconds)` (or `abyss.lightsOut`): the tiny lights go out row by row, the furthest first; resolves once the
  last is out. `setLights(level)` still turns everything down together.
- `underground.pullBack: { from, to, look, lookTo }`: the last shot, places checked in pictures. `look` at the start, `lookTo` at
  the end. The abyss is built with the rest (behind the splash) and only drawn once the arch opens: `underground.abyss` is never null.
- `FlashlightProp.rollTo(scene, to, seconds)`: falls, bounces twice, rolls round past its place and back, settles on `to`, its lens
  that way. 1.6 to 2.4 s looks right.
- `flashlight.lendSpill(at, colour, strength)`: the small light by the torch lent to something else (the scanner's amber).
- A SHOT may go anywhere: the air (fog, faint light) and what is drawn follow the camera's real place, a cut changes them at once.

## How it plays

- **The camera behind him** (`underground.ts` `follow`, numbers in `FOLLOW`). It comes DOWN as it comes in, so it is over his
  shoulder at a wall, never over his head looking past him; very near it slides a little to one side of him; it starts to come in
  before its line meets the rock, comes down before a low roof, and comes out of the crack after him bit by bit. In the passage it
  is at most 4.4 m behind him (his light reaches no further). The grey strip at the doorway was the far side of the door's lintel,
  drawn over the camera: there is real rock behind the doorway now, and the camera stays under it.
- **The story's shots**: in the passage a shot is still brought in short of the rock between it and what it looks at; in the chamber
  and over the drop it stays exactly where it is put, as long as that is in the open (so a shot may look past the column).
- **The gap from the chamber's side** (part 1's shot): the crack's own walls are blue from the light, dark behind; at its
  narrowest it is 1.28 m from rock to rock and he is held to within 0.08 m of its middle line: he has to go through it straight.
- **The seal**: how much room is left is the light line's height over the floor, seen from both sides. `setBarrier(0.8)` leaves
  0.66 m: a man lying down can still be pulled through. `setBarrier(1)` throws the dust and shakes grit off the dome by itself.
- **Every step can be come back to**: `openArch(true)`, `dropBlock(x, z, true)`, `setBarrier(1)`, `lightsOut(0)` are all "already so".

## Files

All in `Game/src/world/prologue/` but the last. NEW:

| file | what it is |
|---|---|
| `stoneMaterial.ts` | the stone's shader, six kinds of it (passage, chamber, floor, carved, cliff, loose), and the lights a place gives it |
| `stoneTiles.ts` | the two rock pictures, 512 points across, worked out in about half a second |
| `stoneKit.ts` | `StonePile`: blocks, lumps, sheets, tubes, turned shapes, gathered into one mesh |
| `rockNoise.ts` | the noise all the rock is shaped by, and level beds of rock |
| `caveLight.ts` | what every stone and speck of dust is told each frame: the beam, its bounce, the air |
| `carvings.ts` | the symbols as depth, and where a carving's picture lies |
| `columnStone.ts` | the column and the light moving in it |
| `chamberRoom.ts` | the chamber's shapes: walls, dome, doorway, arch, column's fins, desk, camp |
| `dust.ts` | grit, puffs, the barrier's grinding dust, the motes in the beam |

CHANGED: `tunnel.ts`, `chamber.ts`, `abyss.ts`, `underground.ts`, `flashlight.ts`, `flashlightProp.ts`, and `Game/src/story/glyphs.ts`
(`inscriptionCanvas` and `inscriptionGlowCanvas` became one `drawInscription`; the scanner's own pictures are as they were).
Removed from `tunnel.ts`, used by nobody else: `keepClear`, `rayLength`, `pathRock` (now `underground.ts` and `rockNoise.ts`).

## Measured

In the real game (`renderer.info`, 932 x 430, John and the stand-in expedition in it; the software test browser, so no frame rate).
"The place alone" is what my meshes draw: the same frame less the one with them put out of sight.

| view | before: draws / triangles | now: draws / triangles | the place alone, now |
|---|---|---|---|
| the passage, its start (first person) | 100 / 70,265 | 83 / 74,170 | 4 / 28,634 |
| the passage, the low part | 95 / 70,255 | 84 / 85,798 | 5 / 40,262 |
| before the gap (passage AND chamber seen through it) | 90 / 70,245 | 85 / 90,789 | 7 / 45,255 (17,990 of them the passage's) |
| in the crack | 86 / 67,189 | 81 / 81,217 | 6 / 35,689 |
| the chamber from the doorway, first person | 91 / 67,199 | 85 / 72,803 | 5 / 27,265 |
| the chamber from the doorway, third person (the camera in the crack) | 87 / 32,897 | 85 / 81,225 | 6 / 35,689 |
| the mechanism close up | 99 / 69,881 | 85 / 80,057 | 6 / 34,521 |
| from above head height, the whole room | 31 / 52,685 | 84 / 72,801 (the team in view now) | 5 / 27,265 |
| the seal, the barrier down, stones and the block fallen | 48 / 67,081 | 41 / 79,617 | 9 / 37,007 |
| the arch open, third person | 33 / 58,051 | 32 / 97,343 | 7 / 55,205 (chamber 26,000, cavern 29,100) |
| the ledge, first person | 28 / 47,358 | 28 / 71,264 | 3 / 29,126 |
| the pull-back, all of it | 104 / 75,645 | 87 / 100,759 | 8 / 55,223 |

- The most the passage draws of its own anywhere along it is 40,262 triangles (worked out every 6 m, both views). 16 to 25 m before
  the crack three lengths of passage and the whole chamber beyond are in view together: 55,300, with John about 88,000.
- No light, shader, geometry or texture is made in play: the renderer's counts (29 programs, 54 geometries, 19 textures) are the same at the
  chamber's start and after the barrier, the block, the stones, the torch dropped, the arch, the far camera and the lights out. No errors.
- The follow camera's search costs 0.08 ms a frame here (node, no graphics) and makes nothing new.
- The follow camera, walked headless at 60 frames a second along the whole passage, in and out of the chamber, round its wall and
  out onto the ledge: once he is on his way it never moves more than 0.75 m in a frame (my own first try: 4.4 m, at the doorway), and
  John's head is in the picture all the way, also turning right round beside a wall (my first try: out of it for a third of the turn).
- Holes: none seen by lines cast every 10 degrees round from 28 places along the passage, 2 in the chamber, 2 on the ledge, and
  through every ninth pixel of 8 pictures along the pull-back.

## Known limits

- With his back within about 0.3 m of the rock the follow camera is right at his shoulder: he fills one side of the picture. There is
  nowhere else for it to be; it no longer looks past him from over his head.
- Characters are lit by three.js's own lights, the stone by its shader: a person's shadow does not fall on the rock (none did before).
- The place takes 1.5 to 2 s to work out on the test machine, behind the splash, while the bar stands still.

## For the lead

- Nothing in your files is needed for this part, and I changed none. `play_demo.py` needs nothing different for it.
- `underground.abyss` is there from the start now (it was made as the arch opened): do not test it for null to know whether the arch is
  open; `chamber.archOpen` says that.
- Skips can use the "already so" forms: `openArch(true)`, `dropBlock(x, z, true)`, `lightsOut(0)`.
- A shot in the chamber or over the drop is no longer brought in by the column or a block: if a shot of part 1 or 3 was placed to
  allow for that, look at it once.
- `story/glyphs.ts`: `inscriptionCanvas` and `inscriptionGlowCanvas` are gone (only `tunnel.ts` used them).

