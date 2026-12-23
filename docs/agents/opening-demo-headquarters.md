# The opening demo: Mary and headquarters (agent 4)

Scene 4 of Draft 2, on the lead's foundation (51ebee1), branch `demo-headquarters`: the office as a place, the scene as four
steps, and a terminal the player uses. Everything in the office is made in code; nothing is downloaded for it but the A.R.C.H.
emblem Mary already wears.

## How it plays

`?map=prologue&scene=4`, or one step of it with `&step=morning | reports | signal | trace`.

1. **morning** (cinematic). Black: the title's pulse once more, the time card, and the coffee machine beeps the same pattern
   (its little light with it). Up on low sun over the counter: a hand comes in and takes the mug from the machine, the camera
   lifts with it to Mary. Dana over Mary's shoulder, Mary over Dana's. She raises the mug, stops, looks at it, "Does this smell
   strange to you?"; "It smells like coffee."; she puts it back on the counter (the first shot's own place again) and asks after
   the expedition. She walks off toward her desk, the camera comes round behind her, and the player has her.
2. **reports**. Objective, arrows, distance. Dana walks to her own desk, which is on the way: TALK, once. PUT ON BELT / TAKE OFF
   BELT at the rack as in v0.2.214. At her terminal READ REPORTS: she steps up, the camera goes over her shoulder, the panel
   opens. After 4.5 s (or once closed) "Seven fifty-eight... and then nothing.", the 07:58 line lit; then the notice blinks under
   the list, and Dana comes over. The step ends when the player taps the notice.
3. **signal**. The panel gives way to the shot over her shoulder: the pattern draws itself on the monitor in the room, heard
   with it. Dana behind her: "Probably static..."; Mary: "Static doesn't keep time."; the panel is back with TRACE pulsing.
4. **trace**. Her face in the screen's light, the word TRACING on the screen beside her, the room gone dim; a cut to black, the
   pulse, CHAPTER 1: MARY with Play again and Keep exploring (the room again, hers to walk; the terminal still says TRACING).

The panel can be closed with ✕ any time before TRACE (control, buttons and camera back) and opens again as it was: the prompt
then says READ REPORTS, and TRACE once the signal has been seen. The coffee is played straight and never remarked on again.

## Files

New:
- `Game/src/ui/terminal.ts`, `terminal.css` — A TERMINAL ANY CHAPTER CAN FILL: `fill(title, reports)`, `setNotice(notice)`,
  `mark(row)`, `show('reports' | 'signal' | 'working')`, `open()`, `close()`, `step(dt)`; it tells `onNotice`, `onAction`,
  `onClose`, `onRound` (the signal begins again: play its sound), `onScreen`. It draws itself twice, always the same: the panel
  for a thumb, and `screen`, a small canvas for a monitor in the room. It knows nothing of the story. The signal's drawing is
  `SignalPicture` (agent 5's; only `canvas` and `draw(t)` are used).
- `Game/src/world/prologue/hqRoom.ts` — the room's measures, the windows and the sun, in one place, and the one function that
  says how much light gets out of the windows along a way (in TypeScript and in the shader).
- `hqLight.ts` — the soft light worked out once (windows, the sun's patches sending light back, corners), the floor's light as
  a small picture, and the sun's shadows of the furniture on the floor, the desks, the counter and the south wall.
- `hqBuild.ts` — the builder: every shape into one geometry, edges cut so they catch the light, leaves, cables.
- `hqMaterial.ts` — the room's shader (three.js's Lambert with the sun through the windows, the soft light, shine, a gentle white).
- `hqPictures.ts` — the one sheet of pictures (wall display, screens, papers, wood...), the oak boards, the morning outside.
- `hqFurniture.ts` — desks, chairs, screens, Mary's desk, the coffee counter, shelves, plants, coats, lockers.
- `hqAir.ts` — outdoors, the glare on the glass, the sun's bloom, bars of light, dust, steam, and what glows.
- `hqMug.ts` — the mug (a homeProps `Prop`: `makeMug`), where it stands, and Mary's hand round it.

Changed: `headquarters.ts` (the room put together, its walls, spots, lights), `beltRack.ts` (one hook, `alsoStep`; the rack
itself as it was), `story/chapters/maryHeadquarters.ts` (four steps on the new contract calls only).

## How the room is lit, and why a phone can draw it

- ONE DRAW for everything that stands still, 41,000 triangles. Each point carries its colour, its shine and the soft light
  that reaches it. The light is worked out as the room is made (see "Measured").
- THE SUN is followed from each pixel to the window wall: is there glass there? So the bars of light on the floor are sharp by
  the windows and soft far off, at no picture's size, over the whole room (the game's shadow picture reaches 3 m round her).
  Where it is turned away from the sun nothing is worked out.
- NO LIGHT IS ADDED, ever. The scene's own two light Mary and Dana. The last shot's screen light is those two moved and dimmed
  (`faceInScreenLight`) while the room's shader is taken down (`hqLit`).
- WHAT KEEPS THE SUN OFF PEOPLE is `hq shade`: the window wall in 13 plain boxes, cast and never seen.
- Nothing is made in a frame. The monitor's picture is sent up only while something on it moves, 14 times a second.

## The rules kept

Nothing on a wall, a screen or a paper names an island or a place; the only day is DAY 10 (and the reports' own Day 9 and
07:58); the team is "Four in the field". Papers are lines. The contour map is of nowhere. Mary's own things on her desk: a
photograph of the two of them from behind, a card of ten boxes with nine crossed off, a note on her screen's edge.

