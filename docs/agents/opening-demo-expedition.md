# The opening demo: the expedition (agent 3, branch `demo-expedition`, 2026-12-23)

The team as real characters, Scene 2 (The Chamber) and Scene 3 (The Seal) as Draft 2 plays them, and the compare puzzle.
Built against `story/contracts.ts`; every line is in `story/data/scene2.ts` and `scene3.ts`, none was changed or added.

## What was built

The cast (`Game/src/story/cast/`):

- `castList.ts` — WHO WEARS WHICH MODEL, one line a character `{ model, height, accent, props }`. A newer CCBS export goes into
  `Game/public/cast/` in the old one's place and nothing else changes. A model that cannot be loaded leaves a stand-in.
- `castModel.ts` — a file to the fewest draws: its pieces merged into body, kit, hair and badge on one skeleton (4 draws). Each
  piece is laid on the skeleton through a bone it shares with the body, and each character's own build (limb lengths, size) is
  read from their clips, so any export binds exactly, whatever pose its bones lie in; floor and height are measured on the
  standing skin; the hair cards' second side is left out (drawn from both sides
  instead: half the triangles). Their brightest light is eased down (`BRIGHT`): his torch at one metre does not burn a face white.
- `castLight.ts` — a light body (30 % of its triangles) and every other card of hair past 6.5 m from the camera.
- `castClips.ts` — idle, walk, jog, run read once into rows of numbers and mixed by the speed they REALLY go, all at the same
  place in the stride, turned by the ground covered: feet do not slide.
- `castRig.ts` — the skeleton as numbers in the character's own space: turns, arms and legs bent to a goal, a palm aimed, fingers.
- `castManners.ts` — WHAT MAKES EACH ONE THEMSELF: Marcus square and calm, his eyes (and, further round, his body) going from one
  of his people to the next; Lena leaning in on one leg, scanner up, never looking at one thing for two seconds; Theo still, hands
  down, his head slowly along the rock; Dana easy. How each talks with their hands. One entry a person, for any model.
- `castPoses.ts` — fallen, helped (arm over John's shoulder, one foot off the floor), crouch (and moving in it), reachThrough, sit.
- `castProps.ts` — tablet, scanner, mug, in the palm, trimmed in their accent, their screens' light with the chamber's.
- `modelMember.ts` — `CastMember` over all that: walk, run, `follow`, turning on the spot in steps, `lookAt`, `talk`, gestures,
  poses, props. `standInMember.ts` — the same interface over simple shapes (`world/prologue/expedition.ts`, now only the figure).
- `nameTag.ts` — a small name over them, near and standing only; `Cast.setNames(false)` puts them away.

The scenes (`Game/src/story/chapters/johnChamber.ts`), each step with its `skip`:

| Step | What happens |
|---|---|
| `reveal` | Shot: at John's shoulder as he walks in, then up over his head to the whole round room. They turn; Marcus waves. The greeting, playing. |
| `symbols` | Three SCANs, a line after each, the light in the column faster each time; TALK to each of the three, once. |
| `mechanism` | Lena, then Marcus, come round to see. EXAMINE. |
| `compare` | COMPARE: `ui/comparePanel.ts`. |
| `warning` | Shot: the scanner's amber on John's face; then the light goes round the wall and the camera with it, past Theo, Lena, Marcus, John. |
| `run` | Stones; Theo out, then Marcus; Lena behind John; the barrier starts down. |
| `fall` | A block falls; the quick look back sees it land behind Lena; HELP LENA. |
| `carry` | Her arm over his shoulder: the player walks them both, slowly. |
| `through` | Shot: "Give me your hand!"; she is through; "John, come on!"; the slam; black, dust, the torch; on his hands and knees, his hand takes it. |
| `alone`, `arch` | The broken radio; the slab sinks (if the player has not turned to it, John does); FIND ANOTHER WAY OUT. |
| `ledge` | Shot: behind him to the edge, then back and back until he is one small light. The signal on his scanner. |
| `lightsOut` | The tiny lights go out toward him; "One more day, Blaze."; the torch dies; the pulse; the title; the card. |

`Game/src/ui/comparePanel.ts/.css` — one dial at a time, three big picks (88 x 96 px), low and right of the middle where a thumb
is, clear of both sticks. A wrong pick only shakes and buzzes. The next dial comes 0.7 s after a right one.

THE ONE SMALL LIGHT (`Flashlight.lendSpill`, `LIGHTS` in the chapter) goes to whoever the picture is on: his torch's light come
back on both faces of a talk, the scanner's amber, the column's blue, the symbols' green as the camera passes each face.

## It cannot be failed: how

- THE GAP IS NOT ON A CLOCK. How far the barrier is down is worked out from HOW FAR THEY STILL HAVE TO GO (`carry`): as high as
  they left it where they start, room for one as they get there. It never comes down on them and never waits for them.
- ON BY HIMSELF (`onByHimself`, tuning `HIMSELF`): with no headway for 1.6 s, or 0.7 m the wrong way, John goes on by himself for
  2.4 m (the view is still the player's) and the stick is theirs again; the third time he goes all the way. The run to the doorway
  has the same rule. If the player runs on from Lena he stops himself and turns (1.5 m further off than he has been, or 6 s).
- Lena is held to John's side (`follow`), whichever way he turns, and is never in his way.

## Measured

- THE PICTURE (the joined game, 932 x 430, all three of the team in the chamber with John): the reveal 99,000-108,000 triangles
  in 41-44 draws; scans and talks 90,000-118,000 in 35-50; the run and the rescue 71,000-121,000 in 33-49; the ledge 97,000-98,700
  in 33-41. (John alone is 33,000 in 5.) Before `castLight.ts`: up to 140,000. The budget was 130,000 and about 130.
- A MEMBER: 19,400-20,700 triangles in full, 9,700-10,200 light; 3 or 4 draws, and one for each thing held and name shown.
  0.03-0.09 ms a frame each to work out (this machine). Loading one: 0.16-0.35 s (this machine), behind the splash.
- STANDING, by the real files' own points: soles at 0 to 4 mm; walking, jogging and running never under the floor; heights
  1.838 / 1.645 / 1.786 / 1.694 m (Marcus, Lena, Theo, Dana) before the last few mm of scale. A planted foot slides 6-7 cm/s
  at a walk, 0.2-0.5 m/s in the few frames a run has it down.
- THE RESCUE, simulated with the real room, engine and chapter (30 frames a second), then each played in the game. All end
  with Lena out and the control given back:

  | Player | Block falls to slam | In the game |
  |---|---|---|
  | walks well | 24 s, 9.4 s of it walking her | third person |
  | stands still | 36 s, led by John for all of it but 3.4 s | first person |
  | runs away from the door and from her | 33 s | third person |
  | turns back with her | 29 s | first person |

  The gap, walking well: 2.8 m high 10 m from the door, 2.3 at 8, 1.7 at 5, 1.2 at 2.4; 0.98 where they stop.
- SCENE 2 simulated with the talks first, between the scans (over a line still being said), after them, and never: 94-137 s, about
  half of it free; every talk had once, every line said, the one cut into said again. In the game: the talks in first person
  first, over a line, and between scans; EXAMINE, COMPARE with a wrong pick and then the right ones, by touch.


## Known limits

- NO MOUTHS AND NO EYES THAT MOVE: the files have no jaw or eye bones. A line is carried by the head, hands and body.
- JOHN DOES NOT KNEEL to help Lena up: he stands beside her and she rises to his shoulder.
- The torch does not travel to his hand: his hand comes down on it, then the picture cuts to him holding it.
- Lying on the floor, Lena's front is up to 2.5 cm in it (her suit's soft points), not seen in any picture taken.
- In first person the player does not see Lena beside him while he walks her, unless he looks left: her head is at his shoulder.
- The follow camera can go through a member of the team (it keeps clear of walls only). The story's own shots do not.
- Tested in a software browser at 1-4 pictures a second: nothing here has been seen moving at full speed. Joshua's phone decides.


## For the lead

1. `Game/scripts/play_demo.py`: the steps are now `reveal, symbols, mechanism, compare, warning, run, fall, carry, through, alone,
   arch, ledge, lightsOut` (`?step=chamber` and `?step=seal` are gone). The compare panel shows ONE row at a time: press only in
   the visible `.st-compare-row`, and wait about 0.8 s after each right one. Objective lines to wait for: "Examine the damaged
   control mechanism", "Compare the symbols with earlier finds", "Help Lena" (prompt HELP LENA), "Get her to the door".
2. `Game/scripts/story_test.py`, STATE: a subtitle that has gone keeps its words now, so `line` never empties. In `q`,
   `n && !n.hidden` should be `n && n.checkVisibility()`.
3. A newer model: put `<id>.glb` in `Game/public/cast/`; if its height changed, change it in `castList.ts`. Its boots and trims
   may be any plain-coloured materials; it needs clips `idle`, `walk`, `jog`, `run` and the bone names of exports/totl-legacy.
4. Agent 1: `johnChamber.ts` uses none of the director's older calls. And in third person SCAN wins over TALK when a symbol is
   seen past somebody (the camera is behind him, so it counts as looked at): nothing is lost, TALK comes once it is scanned.
   `FieldScanner.find` could also ask that the symbol is in front of HIM. (Marcus was moved back so it does not come up.)

