# Training that improves by itself (branch `training-wip`, 2026-11-28)

Notes for CLAUDE.md, for whoever merges this branch. Written as CLAUDE.md is written.

## What Joshua asked

Of how fitness is earned (2026-11-28): "thinking like how we have in Beyond Extinction (Godot) with automatic gradual
improvements over time." Beyond Extinction's `characters/progression.gd` (read only, from its `origin/HEAD`) is
usage-based with NO points to spend: each discipline fed by the action that trains it, its bonus
`cap x xp / (xp + halfway)` (fast early, slow mastery, a soft cap), training only helps (nothing fades), a quiet cue at
each level step (every 0.08 of bonus), saved with the character.

## What was built

- TRAINING EARNED BY DOING (`Game/src/vitals/training.ts`, pure TypeScript: no three.js, no page, no saving):
  `Training`, one per character, the four of v0.2.174 fed by what trains each, Beyond Extinction's curve:
  - FITNESS (cardio, shown 0-100): Joshua's starting 20 is the FLOOR, its bonus (cap 0.8) on top, so it climbs toward
    100 and never reaches it. Fed by every second at a real effort, weighted by how hard (`hardness`): nothing at or
    under a relative effort of 0.45 (a walk is 0.3), 0.43 a second at a jog (0.6), 1 at a run (0.8), about 1.6 at a
    sprint, up to 2 (a sprint up a hill, firing on the move); the mind's exercise at home (its 0.5 workload) is 0.14.
    As she gets fitter the same pace is less of an effort (her capacity is her fitness), so it trains her less: to keep
    improving she has to go harder.
  - ENDURANCE (her pool, up to 150 points): every second her pool drains (anything past what she can keep up for
    ever), 1 a second full, up to 2 near empty: long efforts that go deep into her pool. A jog trains it most, a
    sprint (short) least; once a jog no longer drains her (fitness about 60), only runs and hills do.
  - RECOVERY (refill up to 30% faster): every second she refills under 30% of her pool, or, once she has run herself
    empty (under 1%), the whole way back to 50%. Only the part of a long step spent under that line counts (the minute
    steps of Sleep 8 hours).
  - STRENGTH (hills and loads up to 15% easier): the extra work a slope or a load adds (her pregnancy's weight counts):
    1 a second for every 0.2 of extra work (a jog up 8%, a walk up 5.5%); walking at full term is 0.3 a second.
  - XP is REAL SECONDS of effort (her body works in real seconds, CLAUDE.md v0.2.178), not game hours.
  - No fading. A LEVEL STEP every 0.08 of bonus (fitness 28, 36, 44...; each upgrade 8%, 16%...).
  - `setValue` (the curve turned round, for TEST TOOLS: xp = halfway x bonus / (cap - bonus)), `reset`, `save`/`load`
    (a load never shows old level-ups again, as in BE), `takeLevelUps`, `speed` (the training speed). `TrainingCues`:
    the level-ups as "💪 Mary's endurance improved", at most one every 4 s, the same one never twice in the queue.
- HER VITALS TRAIN IT (`heroineVitals.ts`): `HeroineVitals.train(training)` attaches one (her four values taken from it
  at once, her stamina filled to her pool as it now is); every `step` takes her four values from it first, and once her
  stamina has moved, feeds it what she did (effort, stamina before and after, her pool, its rate, the extra work of
  hills and loads before Strength's ease; one object filled in place, nothing made each frame). With none attached
  (null, every physiology simulation) nothing changes: the fields are as set. All the numbers are in
  `VITALS_TUNING.training` (`cap`, `halfway`, `levelStep`, `cueGap`, `feed`), the old four kept.
- KEPT ON THE PHONE, BOTH OF THEM (`Game/src/vitals/trainingKeeper.ts`, the page side): `TrainingKeeper.attach(name,
  vitals)` gives each character their own Training ('gdm.training.mary' for Blaze, 'gdm.training.john'), loaded at
  start; `frame(dt, played)` once a frame turns level-ups into the cue (`onCue` -> hud.showNotice), tells Settings the
  played one's values 4 times a second (`onShow` -> hud.showTraining), and writes a grown training every 15 s and as
  the page is hidden or left (never every frame). Both are trained by their own vitals' steps: the one standing by from
  what their brain or mind makes them do (stepStandingBy already steps their vitals). OLD KEYS KEPT WORKING: the TEST
  TOOLS sliders' own settings ('gdm.trainFitness' and the other three, 0-100) start a character's training once if
  nothing is saved for them (then it is written at the first save and is theirs); a test page's `?fitness=`,
  `?endurance=`, `?recovery=`, `?strength=` set both for that visit, and that visit's training is NOT saved.
- TEST TOOLS (`hud.ts`): the four sliders now SHOW THE PLAYED CHARACTER'S trained values live (a note above them says
  whose; a slider with a finger on it is left alone), and moving one sets that character's training to it (fitness
  from 20, its floor; 100 is held just under the cap). TRAINING SPEED 1x / 10x / 100x (test only, not kept: every
  start is 1x). RESET TRAINING (two taps, as Clear saved files): both back to fitness 20, no upgrades, and saved so.
  HudOptions `onTrainingSpeed`, `onTrainingReset`; Hud `showTraining(who, values)`; `sliderRow` now hands back its
  slider and value.
- THE READOUT: `pool 100 · fit 28 e12 r10 s9` (her pool, fitness, then Endurance, Recovery, Strength in %).
- Test pages: `gdm.training` (the keeper: `valuesOf('Blaze')`, `trainingOf('John')`, `speed`, `set`, `reset`).

## Files

New: `Game/src/vitals/training.ts`, `Game/src/vitals/trainingKeeper.ts`, `Game/scripts/sim_training.ts`, this file.
Changed: `Game/src/vitals/heroineVitals.ts` (VITALS_TUNING.training, `train`, the step's feed), and the SHARED files,
kept small: `Game/src/main.ts` (the keeper made and attached to both characters' vitals, the slider handler, two HUD
callbacks, the cue/show hooks, one `training.frame` in the loop, the readout line, `gdm.training`), `Game/src/ui/hud.ts`
(the TEST TOOLS training rows). `heroineSettings.ts` is NOT changed.

## The numbers, and why

`VITALS_TUNING.training`: `cap` fitness 0.8 (over its floor of 0.2), the upgrades 1; `halfway` fitness 10500,
endurance 18000, recovery 900, strength 5000 (XP); `levelStep` 0.08; `cueGap` 4 s; `feed` hardFrom 0.45, hardAt 0.8,
hardMost 2, enduranceDeep 1, emptyBelow 0.01, recoveryUnder 0.3, recoveryAfterEmpty 0.5, strengthUnit 0.2.

Joshua's guide was fitness about 20 -> 30 after an hour of hard play and -> 40 after about 4 hours, approaching but
never reaching 100. Beyond Extinction's curve cannot give both points AND climb toward 100 (30 at 1 h and 40 at 4 h
needs a cap at 50), so the fitness halfway sits between: about 28 at an hour, 44 at four, 60 at ten, 75 at 25, still
climbing. The upgrades were set to grow at a like pace: about a tenth of the way after an hour, a third after four,
half after ten.

## The simulation (`scripts/sim_training.ts`, how to run it at its top; about 15 s)

A TYPICAL ROUND OF PLAY, 10:20, again and again, in sessions of an hour (each a fresh, rested body; her training
carried over, as a save does), her slow clocks stopped (kept fed and awake: the curve is the training alone): stand 40 s,
walk 90, jog 120, jog up 5% 60, walk up 8% 40, run 30, sprint 12, a fight standing and firing 45, walk 25, jog 60, run
20, sprint 8, stand 30, walk down 5% 20, jog down 4% 20. At starting fitness she runs herself empty about once a round.
XP from its first hour: fitness 1148, endurance 2587, recovery 129, strength 560.

Mary (John is the same: the same stamina and effort rules, his own lungs and heart), and her times to empty from
full, rested:

| played | fitness | endurance | recovery | strength | cues | sprint | run | jog |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| start | 20.0 | 0% | 0% | 0% | 0 | 41 s | 2:01 | 7:56 |
| 15 min | 22.1 | 3.3% | 2.7% | 2.2% | 0 | 42 s | 2:04 | 8:30 |
| 1 h | 27.7 | 12.1% | 10.4% | 9.1% | 3 | 44 s | 2:09 | 10:19 |
| 2 h | 34.1 | 21.8% | 20.1% | 17.7% | 7 | 47 s | 2:15 | 13:29 |
| 4 h | 43.6 | 34.8% | 29.3% | 30.8% | 12 | 51 s | 2:26 | 24:04 |
| 10 h | 59.6 | 52.0% | 36.5% | 53.2% | 20 | 59 s | 2:46 | over an hour |
| 25 h | 74.8 | 64.4% | 37.9% | 74.1% | 27 | 1:08 | 3:10 | over an hour |

RECOVERY SLOWS in that mix once she seldom runs low (37% at ten hours): to train it she must run herself out ("sprints
to empty, then rest" for an hour gives 38%). An hour of one thing from the start: standing or walking train nothing;
jogging on and on fitness 29, endurance 25%, recovery 21%; running then walking it off 31 / 12% / 20%; sprints of 15 s
with 45 s standing 29 / 6% / 0; sprints to empty then rest 31 / 8% / 38%; walking up 8% and down 25 / 9% / 0 /
strength 34%; jogging up 5% and walking down 29 / 12% / 0 / 18%; walking at full term strength 18%.

THE CHECKS: at the starting training (fitness 20, no upgrades) her times are sim_physiology.ts's own (sprint 41 s, run
2:01, jog 7:56); `sim_physiology.ts` and `sim_sprint.ts` print exactly what they printed before (diffed: no simulation
attaches a training, so nothing in them moves); a set value reads back, a save and load gives the same values and no
old cues; the cues come 4 s apart; the keeper with a stand-in for the phone's storage keeps Mary's and John's apart,
writes both at its first save (started from an old slider's 35), and loads her grown training back.

`npm run typecheck` and `npm run build` pass. NOT CHECKED IN A BROWSER (none was to be opened on the shared machine):
the in-game check is the merger's: the sliders following live as she runs (Settings open, TEST TOOLS), the cue at a
level step (100x training speed and a sprint shows one within seconds), Reset training, the readout line at 932 x 430,
and that `gdm.training.mary` / `.john` are written (15 s in, and on leaving).

## Left for later

- A SOUND with the cue (Beyond Extinction plays one; here only the notice).
- Strength from exercise and lifting at home (the mind's exercise counts as its workload, so it trains a little
  fitness now, 0.14 a second); a pack's weight once there are packs (`loadKg` is already read).
- Cues show for both characters, by name; Beyond Extinction shows only the active player's. Joshua may want only the
  played one's.
- Fitness below 20 can no longer be set in the game (20 is the floor of training); the simulations still set any value
  directly.
- If Joshua ever moved the old TEST TOOLS sliders, those values start both characters' training once (then they are
  theirs); Reset training puts them back to the start.
