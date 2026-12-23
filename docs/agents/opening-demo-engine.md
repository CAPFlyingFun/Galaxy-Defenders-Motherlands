# The opening demo, part 1: the story engine and Scene 1

Branch `demo-engine`. Only `story/engine/`, `story/data/scene1.ts`, `story/chapters/johnPrologue.ts` and the new
`scripts/sim_story.ts` were touched.

## Files

- `story/engine/storyDirector.ts` — the `Story` a script talks to: the clock, the prompt, the shake, moments of film
  (`cinematic`), and the parts below joined. (Its last block here, OLDER CALLS, is already gone in the join.)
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

## Measured

- `scripts/sim_story.ts`: 140 checks, all pass. The conversation rules; claims let go in any order; shots, talks, triggers
  and things that break; the scanner; damaged, old and refused saves; every step of both chapters come back to; a step that
  breaks; Scene 1 by nine players (one walks, one jogs and finds all three walls, one runs, one never scans, one turns back
  to the start, one comes back for the wall, one stands still for a minute, one hears slow voices): every line of the draft
  in its order, none twice, none missing, never two at once, and through to Scene 2 every time.
- How long, from the control to Scene 2: 101 s walking, 89 s running with the scan, 72 s running without it. A walker waits
  1 s in the crack; a runner 16 to 23 s, with somebody talking or the rock shaking nearly all of it.
- In the game (932 x 430, W held, nobody placed by hand but for the shots' own tests): Scene 1 from the control to
  Scene 2 in 104 s walking (first person, 1.1 m/s), 95 s at a sprint with the scan (first person, 25 s of it in the crack)
  and 75 s at a sprint without it (third person, 17 s in the crack); every line in order, no errors, `control.owners()`
  empty all the way but for the light coming on, the scan, the crack and the gap.
- Each of Scene 1's saves put back and the game opened again: free, on the passage's middle line, the right objective and
  count, and the beat it was saved at said next; Scene 2's too.
- `play_demo.py`'s Scenes 1 and 2 (Scene 2 still the rough script, on the older calls) played through on this branch. Scenes
  3 and 4 were not tried on this branch: their new scripts replaced them in the join.
- On the join (branch `join-trial`, http://localhost:5186/): `sim_story.ts` 154 of 154. Played there
  in third person at a sprint with the scan as far as the second tremor (the test's own time ran out in the crack): every
  line in order, no errors. The gap from both views: he comes through side on, stops with the blue light on his face, and
  Scene 2's reveal cuts straight in from it, the player never let go in between. The scan in first person: the whole carving
  in the picture, the sweep passing over it, and the view back on the wall. The opening in
  first person: his face lit from below, the swing round to behind him, and into his view without passing through his head.

## Known limits

- A player who waits in the crack sees a sliver of the chamber through it before the shot does (he is kept 6 m short of its
  end; the crack in the join is narrow enough to hide most of it).
- The grit is asked for (`tunnel.shed`, 2.2 m ahead of him); whether it reads in the light was not looked at in the join.
- The wall is 20 m from the start and Mary talks for 27 s, so for most players John and Lena talk about the wall some metres
  past it (other markings are all round him there).
- Not measured on a phone.

## For the lead

Done in the join already: facing one way while walking another (three lines in `stagePlayer.ts` and `main.ts`), `via` to the
subtitles, the older calls deleted. Still open:

1. **A script that calls `face(x)` and then `walkTo`** now keeps facing x as it walks: `face(null)` first to face the way
   they go.
2. **LISTENING** is a decision Joshua may want to feel: 1.7 m/s, or `Infinity` for no limit at all. Without it a player who
   runs to the wall, scans it and runs on waits 49 s in the crack; with it, 23 (`sim_story.ts`; nothing is lost either way).
3. **Broken radio**: the engine never calls `brokenRadio`; it opens and closes the radio (`radioOn` / `radioOff`) round a
   'broken' line as round a 'radio' one. If the voices bring all their own static, `radio` in `conversations.ts` `sayLine`
   is the one place.
4. **Into `contracts.ts`**, if you want them there and not only on the director: `play(conversation, shots?, options?)`,
   `cinematic(...)`, `addScannables(items, reports?)`, `ChapterStep.says`.
5. **The face light**: `johnPrologue.ts` `fromBelow` turns `flashlight.beam` up at his face for two seconds (no light added).
   If the underground part has its own way to do that, use it there.
6. The overlay's own timers (the scanner's display, hints, the chip) ran on the clock on the wall on this branch, so they
   went on while the game was paused: worth a look in the join.
