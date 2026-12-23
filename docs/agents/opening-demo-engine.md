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
