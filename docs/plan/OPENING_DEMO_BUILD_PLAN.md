# Motherlands Opening Demo, Build Plan

Dec 23, 2026 · @Joshua Herring

The opening demo gets a reusable story foundation first, then five agents build on it side by side, each in its own files. Joshua approved the plan and all five picks below on 2026-12-23.

## Decisions for Joshua

Answer with “all good”, or change any line.

| Decision | Recommendation |
| --- | --- |
| 1. Faces for Marcus, Lena, Theo and Dana | Give each one their own face, hair and skin tone, saved once as a light model. Joshua approves pictures before they go in. |
| 2. Lena’s look | Joshua already has a Lena in the character builder: black wavy ponytail, dark brown eyes, round face. Use that look for Dr. Lena Ortiz, or rename the doctor if they are different people. Her suit gets purple trim, because Mary’s is teal. |
| 3. Dana’s clothes | The light gray henley set from Mary’s casual outfits. There are no office clothes in the library yet. |
| 4. Temporary voices | Draft ElevenLabs voices for all 70 lines, about 2,500 characters. Joshua picks each voice and sees the credit cost first. Subtitles stay on either way. |
| 5. Updates on the iPhone | Three stops, each with Joshua’s OK: Scene 1, then Scenes 2 and 3, then Scene 4. The phone only gets what is on main, and the Prologue is its own map, so the rest of the game stays as it is. |

## What Draft 2 already has

Fifteen of Draft 2’s twenty beats play today in rough form. Five are new.

| Scene | Plays today | New |
| --- | --- | --- |
| 1. Beneath the Island | Dark opening, the wall and scan, both tremors, the gap | Mary’s message |
| 2. The Chamber | Arrival, three symbols, broken mechanism, warning | Optional talks with the team |
| 3. The Seal | The run, John alone, the ledge and title | Lena falls, the gap closes |
| 4. Mary | Morning, Dana’s talk, the reports | The signal and TRACE |

The beats that play today still need their Draft 2 lines, camera shots, and real characters in place of the simple figures.

## Systems we reuse

| Need | Already in the game | What changes |
| --- | --- | --- |
| Story order | `storyDirector.ts`: waits, lines, objectives, prompts | Kept, and split so chapters are written as data |
| Scanner | SCAN prompt, sweep, glow, results display | Gains the drawn signal: three pulses, a gap, one |
| Puzzle | `comparePanel.ts`, wrong picks never fail | Kept |
| Screen text | `storyOverlay.ts`: subtitles, cards, title, fades | Gains cinematic bars and button fades |
| Way to go | Floor arrows, minimap, distance | Kept |
| Cameras | `cameraRig.ts`: first person, follow, side, shoulder | Kept. Story shots sit on top and hand back to it |
| Places | Passage, chamber, ledge, headquarters, all made in code | Better rock, light, mist and props |
| Flashlight | Held torch with a real grip and beam | Gains a drop and a pick up |
| Belt rack | Mary’s belt and guns on the wall, live in v0.2.214 | Kept |
| Outfits | J2 Cavern Explorer and M1 Research Suit | Used as they are |
| Poses | Pose player and the builder’s pose library | New story poses added |
| Light characters | The exports made for TOTL: one file, own walk and run | The way Marcus, Lena, Theo and Dana are made |
| Sounds | Drips, rumble, radio, hum, slam, coffee machine | Gains voices and ambience layers |
| Saving | Only “start at Mary” is kept | Becomes full checkpoints |

## Shared interfaces

These are written first, in one file, `src/story/contracts.ts`. Every agent builds against them, and later chapters use the same ones.

| Interface | What it does |
| --- | --- |
| Chapter and quest | A chapter as data: who is played, day, outfit, objectives in order, what comes next |
| Dialogue line | Who speaks, the words, radio or in person, how long, and an optional voice file |
| Conversation | A set of lines with camera shots, played once or repeated, optional or required |
| Interaction | A place, a prompt word (TALK, HELP LENA, TRACE), a reach, and what happens |
| Camera shot | Where the camera stands, what it looks at, how long, and how it hands back |
| Event and trigger | “When John passes here”, “when the scan ends”, “after 4 seconds” |
| Checkpoint | Chapter, step, story flags and where the player stands, saved with a version number |
| Player control | Free, walk only, held still, or cinematic. One owner at a time, always handed back |
| Scanner | What can be scanned, its report, and signal patterns |
| Cast member | Walk to, look at, talk, gesture, hold, run, fall. The same calls for any character model |
| Stage | A scene’s place: load, lights, walls, camera limits, map, let go |

Character models are listed in one cast file by name. A newer CCBS export replaces the model file named there, and the story, animations and gameplay stay untouched.

## Five agents and what each one owns

Each agent works on its own temporary branch and changes only its own files. The lead owns `main.ts`, the contracts, the character bodies and every file not listed here.

| Agent | Owns | Builds |
| --- | --- | --- |
| Lead | `main.ts`, `story/contracts.ts`, `story/stage.ts`, `heroine/` | The foundation, reviews, merging, full tests |
| 1. Story engine | `story/engine/`, `story/data/`, `chapters/johnPrologue.ts` | Conversations, objectives, flags, checkpoints, scene changes, Scene 1’s script with Mary’s message |
| 2. Underground | `tunnel.ts`, `chamber.ts`, `abyss.ts`, `underground.ts`, `flashlight.ts` | Rock, light, inscriptions, the gap, the column, the mechanism, the cavern and its bridges |
| 3. Expedition | `cast/`, `chapters/johnChamber.ts`, `comparePanel.ts` | Light character models, the team’s behavior, puzzle, tremors, Lena’s rescue, the sealed door |
| 4. Mary and headquarters | `headquarters.ts`, `beltRack.ts`, `ui/terminal.ts`, `chapters/maryHeadquarters.ts` | The office, Dana’s talk, the coffee moment, reports, the signal, TRACE, the Chapter 1 card |
| 5. Cinematics | `cinema/`, `storyOverlay.ts`, `caveSounds.ts` | Camera shots, conversation cameras, button fades, voices, ambience, title and chapter cards |

`main.ts` is one 4,044-line file, and the prologue’s parts are spread through it. The lead moves them into `story/stage.ts` first, so no agent has to touch it.

## The characters

Only John and Mary run as full characters, one at a time. The other four are light exported models with their own walk, run, talk and idle.

| Character | Body | Outfit |
| --- | --- | --- |
| John | Full | J2 Cavern Explorer, navy and sky blue |
| Mary | Full | M1 Research Suit, belt and guns on the rack |
| Marcus | Light, on John’s body type | J3 Field Operative, black and olive |
| Theo | Light, on John’s body type | J1 A.R.C.H. suit, black with orange trim |
| Lena | Light, on Mary’s body type | M1 Research Suit, black with purple trim |
| Dana | Light, on Mary’s body type | Light gray henley set |

The target for each light character is about 12,000 triangles, 512-pixel pictures and a 1 MB file. The light Mary made for TOTL has 64,742 triangles, so these are roughly a fifth of that.

## Build order and size

1. **Foundation, lead alone.** Contracts, the stage moved out of `main.ts`, and simple working versions of each interface. The rough demo must still play from start to end on it.
2. **Five agents side by side.** Each uses the simple versions until the real ones arrive, so nobody waits.
3. **Joining, in this order:** story engine, cinematics, underground, expedition, headquarters. Each one is reviewed and the whole demo played before the next goes in.
4. **Polish and full tests.** Timing, camera hand-backs, checkpoints, sound levels, then screenshots and results for Joshua.

| Part | Rough size |
| --- | --- |
| Foundation | 1,500 lines, part of it moved from `main.ts` |
| Story engine | 1,500 lines |
| Underground | 1,500 lines, mostly changes to what is there |
| Expedition | 2,500 lines and four character models |
| Headquarters | 1,200 lines |
| Cinematics | 1,800 lines |

This is about four hours of Claude’s working time. More than half is browser testing, because the build machine has two processors and the agents’ tests must take turns. Five agents together also use Joshua’s Claude limits faster than one.

## Testing

Claude tests in a desktop browser at the phone’s screen size. That proves the demo works, but not how fast it runs on an iPhone, so the frame rate comes from Joshua’s phone at each stop.

| Check | Target |
| --- | --- |
| Frame rate on the iPhone 15 Plus | 30 FPS or better in every scene |
| Chamber with the whole team | Under 130,000 triangles. It draws 64,000 to 68,000 today |
| Loading | Only the scene being played is loaded. John’s and Mary’s scenes never load together |
| Checkpoints | Closing the game at every checkpoint and coming back to the same step |
| Lena’s rescue | Standing still, running away and going the wrong way all still end with her out |
| Camera hand-back | First and third person, after every shot, with the player facing the right way |
| Rest of the game | Island, town and home still load and play with no errors |

Each stop comes with screenshots, test results and known limits before Claude asks to push.
