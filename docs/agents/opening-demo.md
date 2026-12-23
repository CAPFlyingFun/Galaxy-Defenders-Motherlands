# The opening demo (Draft 2): how five agents build it at once

Joshua approved the plan on 2026-12-23. Read, in this order: this file; `docs/plan/OPENING_DEMO_DRAFT_2.md` (the story: every
line, shot and beat); `docs/plan/OPENING_DEMO_BUILD_PLAN.md` (the plan and his five picks); `Game/src/story/contracts.ts`
(what everyone builds against). `docs/agents/prologue.md` says how the rough version was made and measured.

## The foundation (made by the lead, on `claude-work`)

- `story/contracts.ts` — every shared interface. Change it only through the lead (say what you need; see "Asking").
- `story/engine/` — `storyDirector.ts` is the `Story` a script talks to; `playerControl.ts`, `questLog.ts`, `flags.ts`,
  `triggers.ts`, `checkpoints.ts`, `chapterRunner.ts`. `story/data/` — every line, conversation, objective and report.
- `story/stage.ts` + `story/stages/` — the place joined to the game loop; `story/stagePlayer.ts` — the played one moved by the
  story. `main.ts` knows only `tale` (a `StoryStage`).
- `story/cinema/` — `storyCamera.ts` (shots over the game's camera), `voices.ts` (silent for now).
- `story/cast/` — `castList.ts` (who wears which model), `standInMember.ts` (the simple figures behind the shared interface).
- `story/chapters/` — the scripts, as `ChapterStep`s with `run` and `skip`. Today they still hold the rough demo's flow.

- SIMPLE VERSIONS OF WHAT PASSES BETWEEN PARTS, each to be made right by its owner behind the same call:
  `CastMember.follow` (3), `chamber.setBarrier` / `barrierGap` / `dropBlock`, `tunnel.shed`, `FlashlightProp.rollTo` (2; used
  through `UndergroundStage.dropLamp` / `pickUpLamp`), `CaveSounds.signal`, `SignalPicture`, `StoryOverlay.showReport`,
  `ShotCamera` (5), `StoryPlayer.hold` / `reach` / `mouth` / `pose` (the lead).

## Who owns what (change ONLY your own files; new files go in your own folders)

| | Owns (under `Game/src/`) |
|---|---|
| Lead | `main.ts`, `story/contracts.ts`, `story/stage.ts`, `story/stagePlayer.ts`, `story/stages/`, `heroine/`, `export/`, `bake/`, `camera/`, `ui/hud.*`, scripts, versions, anything not listed |
| 1 Story engine | `story/engine/`, `story/data/`, `story/chapters/johnPrologue.ts`, `story/chapters/chapterData.ts` |
| 2 Underground | `world/prologue/tunnel.ts`, `chamber.ts`, `abyss.ts`, `underground.ts`, `flashlight.ts`, `flashlightProp.ts`, `story/glyphs.ts` |
| 3 Expedition | `story/cast/`, `world/prologue/expedition.ts`, `story/chapters/johnChamber.ts`, `ui/comparePanel.*` |
| 4 Headquarters | `world/prologue/headquarters.ts`, `beltRack.ts`, `ui/terminal.*` (new), `story/chapters/maryHeadquarters.ts` |
| 5 Cinematics | `story/cinema/`, `ui/storyOverlay.*`, `world/prologue/caveSounds.ts`, `ui/miniMap.*`, `world/prologue/groundArrows.ts` |

## Rules

1. **The story is Joshua's.** Lines marked (D1) are his words: never changed. Draft 2's other lines are used as written. No new
   dialogue, names, dates or lore. Left open on purpose, so nothing said or shown may answer them: what sealed the chamber,
   what the signal is and who sends it, what built the place below, whether the team got out, who Mother Overlord is.
2. **It is a game, not a film.** The player keeps control unless the draft says "Shot". Every claim on the control is given
   back (`story.withControl`). Nothing can be failed. First and third person both work in every step.
3. **Reusable, not hardcoded.** What a later chapter would need goes behind the contracts; what is only this scene's goes in
   its chapter file or its data.
4. **Every step can be come back to.** A `ChapterStep` has a `skip` that leaves the world as its `run` does.
5. **Phone first** (iPhone 15 Plus, on its side, 932 x 430): one draw per material, geometry merged, no light added while
   playing (a new light rebuilds every shader), nothing made each frame, nothing downloaded that the scene does not need. The
   chamber with the whole team stays under 130,000 triangles and about 130 draws. Bottom corners stay the controls'.
6. **Code like the rest of the repo**: a header saying what the file is and why, comments that teach (Joshua reads them),
   plain English, metres and seconds of play, tuning numbers named at the top. No stubs, no TODOs left behind, no dead code.
7. **Nothing of the builder** (`Char_B/`) is edited, nothing under `Game/public/` but what your part adds.

## Working

- Your own worktree and branch (below), your own dev server port. Commit small and often on your branch; never push, never
  touch another branch, never change the version. `npx tsc --noEmit -p .` clean before every commit.
- TESTS TAKE TURNS: two processors, no graphics chip. `scripts/story_test.py` waits for its turn by itself; anything else
  that opens a browser: `flock /tmp/gdm-browser.lock <command>`. Turns under about five minutes. Look at your pictures (Read).
  `scripts/play_demo.py <scene>` plays a scene; say in your notes what it must do differently for your part.
- Test your own part from its own start (`?scene=N`, `?step=ID`), then write what you measured. Do not test other parts.
- Stop only what you started (by its process id).
- **Asking**: something you need in a file you do not own: do not edit it. Work round it on your side if you can, and list it
  under "For the lead" in your notes with the exact change. If it blocks you, SendMessage to `main` and go on with the rest.
- At the end: `docs/agents/opening-demo-<your part>.md` — what you built (files, one line each), how it plays, what you
  measured, known limits, "For the lead". Then your final message: 15 lines at most.
