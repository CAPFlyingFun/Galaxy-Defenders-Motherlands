# The opening demo, part 1: the story engine and Scene 1

Branch `demo-engine`. Only `story/engine/`, `story/data/scene1.ts`, `story/chapters/johnPrologue.ts` and the new
`scripts/sim_story.ts` were touched.

## Files

- `story/engine/storyDirector.ts` — the `Story` a script talks to: the clock, the prompt, the shake, moments of film
  (`cinematic`), and the parts below joined. Its last block is OLDER CALLS, to delete once Scenes 2 to 4 have moved.
- `story/engine/conversations.ts` — who is speaking; its six rules are at the top of the file.
- `story/engine/scanner.ts` — SCAN; what was scanned is a flag (`scanned.<id>`), so checkpoints keep it.
- `story/engine/interactions.ts` — words on the prompt; `offerTalk(story, conversation)`, the optional talk had once.
- `story/engine/chapterRunner.ts` — steps in order, checkpoints, coming back, a step that breaks. `StoryStep`: a step that
  gets the whole director and may name what is said in it (`says`), fetched while the step before plays.
- `story/engine/checkpoints.ts` — kept, read back and checked part by part; this tab's storage if the phone refuses.
- `story/engine/playerControl.ts`, `questLog.ts`, `flags.ts`, `triggers.ts`, `waits.ts`, `screen.ts` — small, one job each.
- `story/chapters/johnPrologue.ts` — Scene 1 as six steps: `dark`, `message`, `wall`, `tremor1`, `tremor2`, `gap`.
- `scripts/sim_story.ts` — the engine and Scene 1 with no browser, half a second (how to run it: its top).

## What a script can count on

- **One conversation at a time.** Asked for together, they are said in that order. One that has the player (a talk, a
  cinematic, anything said while the story holds him) takes the floor from one said as he goes; the line it cut is said
  again after it, unless 60% of it had been heard. `play(talk, shots, { while })`: left out if no longer worth saying when
  its turn comes. `{ cutIn: true }`: what is being said stops and what waits is dropped ("Everyone, back to the entrance!").
  The script that asked always goes on.
- **The player and the picture always come back.** `story.cinematic(owner, act, { back, keepPicture, view })` takes both and
  returns both however `act` ends. `keepPicture` leaves the last shot up for the next step to cut from; if that step does
  not take it, the runner gives it back. A shot left up with the player free goes away by itself after 3 s.
- **Coming back to a step:** flags back, the player at the step's `start`, the steps before it skipped with nothing shown,
  the objective they leave put on the screen, up out of the black, `run`. So `skip` does to the quest what `run` does, or
  a step's `run` begins the objective it needs: either works.
- **A step that breaks** is skipped and the next one begins. Two in a row: the story stops, the player free.
- **Test starts:** `?scene=N`; `?step=ID` (John's chapter; with `&scene=4`, Mary's). Neither reads nor writes what is kept.

## How Scene 1 plays

Everything said in it takes about 80 seconds; the passage takes 20 at a sprint. So the beats wait for each other, in the
draft's order, and never for the player:

- Mary's message starts 2 m in and never holds him. The wall is his objective as soon as it is in the beam, Mary talking or
  not; scanned early, the talk about it comes after her. The wall is asked for, not required: 14 m past it the story goes on
  (and if he comes back and scans it before the gap, Lena still answers).
- LISTENING (`johnPrologue.ts`, 1.7 m/s): while somebody talks to him he goes at a brisk walk at most. It holds nobody
  (`control.owners()` stays empty; a 'free' claim only says how fast).
- The crack is a squeeze, slower the deeper, until everything before it has been said. Then the story takes him through.
- Both tremors last exactly as long ("Same length, both times"); the flashlight flickers in the second.

THE SHOTS: his face lit from below as the light comes on, the camera round his left side to behind him, into the player's
view; the scan close over his right shoulder, the carving filling the picture whatever he scans it from; the gap from inside
the chamber, in to his face as the crack's blue light comes onto it. He is put just inside the doorway (`chamber.entry`) as
that shot ends, and the picture stays up for Scene 2 to cut from.

## For the lead

1. **Edging sideways** (one way faced while another is walked). Tried here and it works: he comes through the crack side on
   and turns to the chamber as he stops. `johnPrologue.ts` already asks for it (`player.face(across)` before `walkTo`); until
   this is in, he walks through face on. Three lines:
   - `story/stagePlayer.ts` `faceYaw()`: `if (f === null) return null;` (without `this.walking ||`)
   - `main.ts`, the story's walk: `heroine.setSideSteps?.(tale.faceYaw() !== null ? 1 : null);`
   - `main.ts`: `turnInput.hold = storyYaw ?? (storyWalk ? null : doorUse.faceYaw() ?? seatedYaw ?? busyFace ?? askedHold ?? (walkSides() ? rig.yaw : null));`
   So a script that called `face(x)` and then `walkTo` keeps facing x: `face(null)` first to face the way they go.
2. **`via` to the subtitles**: `engine/conversations.ts` `sayLine`: `screen.say(speakerName(line.who), line.text, radio)` ->
   `..., line.text, via)` once the overlay takes it (a boolean only, on this branch). Until then a recording or the scanner
   shows as a plain speaker.
3. **Broken radio**: the engine never calls `brokenRadio`; it opens and closes the radio (`radioOn` / `radioOff`) round a
   'broken' line as round a 'radio' one. If the voices bring all their own static, `radio` in `sayLine` is the one place.
4. **Voices** are fetched as a conversation is asked for, and a step's `says` while the step before it plays.
5. **Into `contracts.ts`**, if you want them there and not only on the director: `play(conversation, shots?, options?)`,
   `cinematic(...)`, `addScannables(items, reports?)`, `ChapterStep.says`.
6. **The older calls** to delete at the join: the last block of `storyDirector.ts`, `StoryThing`, and `reportFor` / `onScanned`
   in `scanner.ts`.
7. **The face light**: `johnPrologue.ts` `fromBelow` turns `flashlight.beam` up at his face for two seconds (no light added).
   If the underground part has its own way to do that, use it there.
8. **LISTENING** is a decision Joshua may want to feel: 1.7 m/s, or `Infinity` for no limit at all. Without it a player who
   runs to the wall, scans it and runs on waits 49 s in the crack; with it, 23 (sim_story.ts; nothing is lost either way).
9. The overlay's own timers (the scanner's display, hints, the chip) run on the clock on the wall, so they go on while the
   game is paused.
