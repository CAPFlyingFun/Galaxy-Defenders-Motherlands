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

## Measured

Software browser (no graphics chip, two processors, other tests beside it), 932 x 430. Frame rates are for Joshua's phone.

- THE ROOM: 41,000 triangles, 14 draws (the room, what glows, the floor, her screen, six for the air, the unseen shade, the
  mug and its steam, and the rack's few beside). Before: about 16,000 in the room, all of it blockout.
- MAKING IT: 0.65 s when the machine is quiet, 0.9-1.1 s when it is busy; about a third is the soft light at every point, a
  fifth the floor's light, a quarter the picture outside.
- DRAWING THE ROOM (alone, one picture, wide view): 276 ms in this browser; the same shapes in three.js's MeshStandardMaterial
  240 ms, in its plain Lambert 188 ms. So the sun, the soft light and the shine together cost about what the ordinary material
  does. Of a whole frame of the game here (354 ms), the room is about 250 and Mary about 70.
- THE WHOLE SCENE as the readout counts it (Mary is counted twice: once in the sun's shadow picture): 278,000-299,000
  triangles in 45-71 draws, from 239,000 in 63-66 before. Mary alone is 111,000 in her sharp set, not the 60,000 the budget
  was written with; the room and Dana are 62,000 of it. THE 130,000 TARGET IS NOT MET with Mary as she is; what is this part's
  own is 41,000.
- Graphics memory (the readout's estimate): 95-96 MB, from 85.

## Tested

With `scripts/story_test.py`, 932 x 430, from each step's own checkpoint, every picture looked at (`/tmp/story/headquarters/`).
- morning (this branch, a stand-in for Dana): from black through both faces to the mug put down.
- reports, signal and trace on the joined copy (`join-trial`, Dana's own model, the drawn signal): the prompt, the panel, ✕
  (control, buttons and camera back, the prompt again), opened again, the notice, the signal on the monitor, both lines, ✕ and
  TRACE offered again, PUT ON and TAKE OFF BELT at the rack, third person, TRACE, the card, Keep exploring. No errors.
- FOUND THERE AND FIXED: in the last shot the word TRACING fell under the picture's lower edge. It is high on the monitor now
  and the shot is framed so her face and the word stay in it to the cut. Dana was late behind Mary if the player was quick: she
  is there when her line comes (`danaIsThere`). TALK could be tapped while Dana was still walking to her desk, and she walked off
  talking: it is offered only while she stands (`danaWalks`). As control came after the morning Mary was UNDER THE BOTTOM OF
  THE PICTURE in third person: the room is 3.5 m high, and the game's camera, told so, looked level from 2.9 m up with a wall
  close behind it. It is told 2.72 m now (`Headquarters.ceiling`: a room at home), and she walks a metre further in
  (`walkedOff`), so all of her down to her calves shows.
- after those, on this branch (a stand-in for Dana): the last shot at three moments, the morning's end as control comes, no TALK
  beside Dana while she walks, TALK at her desk and both its lines. No errors.
- the whole demo, played by the lead's `play_demo.py` on the joined copy (before those fixes), ran Scene 4 from black to
  the end card with no errors; its pictures of the morning, the put-down and the talk were looked at too.

## Known limits

- THE 130,000 TRIANGLES are not kept while Mary stands near in her sharp set (see Measured).
- NOT SEEN ON A PHONE: every time here is a software browser's. The first thing to look at there is the frame rate with the
  camera low over the floor toward the windows (the most sun followed at once).
- NOT HEARD: the test browser is mute. The beeps, the room's tone and the pulse under the card were only checked to be asked for.
- The camera is kept inside the walls, not out of the furniture: third person can look through a chair's back.
- A figure's own shadow on the floor is the game's shadow picture; the furniture's is worked out once, so a chair does not move.
- From the side Mary's front locks hang over her eye, as her hair does everywhere in the game.

## For the lead

1. WHICH MUG: MINE. `hq.mug` (`CounterMug`, `world/prologue/hqMug.ts`, its prop from `makeMug()`) rides Mary's hand itself; the
   chapter calls no `player.hold('mug')` (your two lines out, the same here). `CounterMug.steady(dt, body)` is called through
   `BeltRack.alsoStep`, inside the rack's own step: after the story's hands, before she is posed. If `hold('mug')` ever takes it
   over: bring the palm to the STANDING mug first (`PALM_ROUND` 0.55, the hand already shaped), attach it once
   `hands.reached` is over 0.97, then drop `steady`, `asked`, `facing` and `alsoStep`.
2. TONE MAPPING: the room carries its own gentle white (`hqRoll`, hqMaterial.ts). If this scene is ever given a renderer tone
   mapping, take that one out, or it is done twice.
3. TESTS: `gdm.renderer.setPixelRatio(0.35)` between pictures and back to 1 for each makes a run three to four times quicker, and
   `gdm.story.timeScale = 0.02` while a picture is taken holds the shot still for it. `StoryTest` takes the browser's turn by
   itself: a script that uses it must not be started through `flock` as well (it then waits for itself).
4. `ui/terminal.ts` is ready for any later chapter: `fill`, `setNotice`, `open`; nothing in it is Scene 4's.
