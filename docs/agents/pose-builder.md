# The pose builder and the pose player (notes for CLAUDE.md)

Joshua, 2026-11-26: "copy and import Beyond Extinction's animation/pose builder in the game so I can save my own poses
and animations and upload to you to save in the game, then you can just do animations between different poses".

Branch `pose-builder-wip`, on `claude-work` at 3342738 (the builder v0.9.79 copy). Not pushed, version not bumped.

## ONE FORMAT, THE BUILDER'S

- The Character Builder (Char_B, v0.9.79) already has Beyond Extinction's editor brought in, with a pose library (its
  agent did it the same day; Char_B/CLAUDE.md "## The pose library and the pose builder"). So the game keeps NO pose
  format of its own and NO copy of Beyond Extinction's editor. It reads the builder's own code through `@charb/`:
  - a POSE is a `PoseSpec` (Char_B `actor/poseLibrary.ts`): its joints' angles in a clinician's degrees by what each
    joint IS (`actor/bodyAngles.ts`: back and neck flex/side/twist; each arm's raise, direction, twist, elbow, forearm
    roll, wrist, fingers, or a `reach` to a place on her own body; each leg's hip, knee, ankle), her body's turn as a
    whole (`body`: yaw, pitch, roll), what holds her (`support`: feet, a seat `seat` metres high, the floor), and the
    same pose at her 200 % belly where it differs (`bump`, mixed in by her belly);
  - a CLIP is a `PoseClip` (`actor/poseClip.ts`): poses (written out or a library id) at times, eased;
  - a FILE is `ccbs-poses.json` (`sarahlab/poseStore.ts`: `{ "format": "ccbs-poses", "version": 1, "poses": [...],
    "clips": [...] }`), read strictly by the builder's own `readPose` / `readClip`.
  - `posePose` turns a pose into ANY body's joint turns, by role, from its own bind (`measureHuman`): the same pose
    fits Mary (the v2 body) and John (the male base, his spine one bone longer: his extra spine bone is carried, the
    bend is shared between the spine and chest roles on both bodies, `BACK_SHARE`).
- So a pose made in CCBS plays in the game, and one made in the game's pose builder opens in CCBS: the same data, the
  same file, and the same device store (`createPoseStore`, key `ccbs-pose-builder-v1`). If CCBS and the game are
  served from the same site (the same github.io address), his saved poses are in both lists at once (local storage is
  per site); NOT CHECKED which addresses they are on.

## WHAT THE GAME ADDS

### 1. The library (`Game/src/heroine/poses/poseLibrary.ts`)
- Every pose and clip the game knows, in this order (a later one with the same id wins): THE BUILDER'S LIBRARY
  (`@charb/data/poses` `POSES`: the core sixteen now, his other sheets as its agent adds them, with every builder
  copy); FILES SHIPPED WITH THE GAME (every `ccbs-poses.json` in `Game/src/heroine/poses/library/`, read at build time
  by the builder's readers; a refused pose is said in the console, never thrown); HIS OWN ON THIS DEVICE (the builder's
  store). `libraryPoses()`, `allPoses()`, `allClips()`, `findPose(id)`, `findClip(id)`, `deviceStore()`.
- TO SHIP A FILE HE SENDS: save it as `Game/src/heroine/poses/library/<name>.json` (untouched), build. Its poses and
  clips are then in the game for everyone.
- `library/gdm-examples.json`: three examples made here, to prove the file path: `gdm-01-wave-hello` (right hand up:
  raise 110, direction 0 = out, twist 90, elbow 70), `gdm-02-stretch-up` (both arms up 168, back -6, neck -18), and the
  clip `gdm-wave` (looping: elbow 70 -> 98 -> 70 over 0.7 s, its first and last key the wave pose by id).

### 2. The pose player (`Game/src/heroine/fast/posePlayer.ts`, `FastHeroine.poses`)
- Plays a library pose or clip on the fast heroine (Mary and John): `posePose` at her belly (`bump` = belly / 100,
  John 0) in her bind's units (`unitsPerMetre` = the bind scale, as the room passes `rig.bindScale`).
- A POSE IS HER WHOLE BODY, as in the room: the pose's joints take its turns, every other bone goes to her bind (her
  fingers straight unless the pose curls them), and her body's turn as a whole is laid on her root bone. Mixed with
  the game's own pose by a WEIGHT, 0 .. 1 (each bone part way round: `BodyMotion.overlay`), and `player.weight` on top.
- EASED IN AND OUT, BETWEEN POSES: `to(pose | id | null, seconds = 0.6)` eases (smoothstep) from whatever she shows
  now (the game's pose, another pose, a clip mid-way) to the new one; `null` gives her back to the game. From one pose
  to another her ANGLES go on a straight line (the builder's `mixAngles`, as its clips do), not her bones: an arm
  swings from one place to the other the way a person's would. `play(clip | id, { blend, from, loop, speed, mirror })`,
  `sequence([{ to, blend, hold, mirror, loop, speed }, ...])` (resolves true when the last step is reached and held:
  "go to pose X over 0.6 s, hold, then pose Y"), `stop(seconds)`, `show(pose)` / `showClipAt(clip, t)` (at once, the
  builder's), `pause()`, `clipNow()`, `shownPose()`, `active`, `mirror` (the builder's `mirrorAngles`; `mirrorPose`).
- SET ON WHAT HOLDS HER: across the floor her hips stay where the game had them (a pose's turn as a whole turns her
  about them); up and down onto her FEET (her ankles and toes at their own standing heights, read as she is made, shoes
  and all), a SEAT (her hip joints `SIT.pad` 0.1 m over its top) or the FLOOR (her lowest knee, foot, hand, elbow, head
  or hips, each with the flesh round it: groundPose.ts `STANCE.groundPad`). The builder's room reads her SKIN for this;
  the game reads her JOINTS, so a few cm out at most (pictured: on all fours and cross-legged on the floor, sitting on a
  stool). Set by moving her root bone, put back at the start of each frame (`begin`), so her feet system never reads
  the move.
- WHERE IT SITS IN HER FRAME (fastHeroine.ts, 14 lines): made once her bones are known (`new PosePlayer(root, skin,
  motion)`); `poses.begin()` beside `lower.restore()` as her frame starts; `poses.bump = ...; poses.apply(dt)` right
  after her fingers close on what she holds (`touch.apply`), so it lies over EVERYTHING that poses her (walk, feet, aim,
  hands' jobs, fingers), before her shirt's live hem and the knee pillow; the interface gets `readonly poses`.
  Nothing in the game asks for a pose yet: with nothing asked, `apply` returns at once.
- WHAT LATER CODE SHOULD KNOW: (1) a pose moves her hands with whatever they hold: holster her guns first (the lab
  does, `HolsterUse.startHolstered`); (2) a pose holds her legs too (the builder writes all 18 joints), so a pose over
  a walk stops her legs walking: play poses while she stands, or turn `weight` down; (3) the room's ARMPIT relax
  (`armpitRelax.ts`) and its cloth are the room's, not in the game.
- `currentAngles()` (her pose now as the builder's angles: a shown pose with its reaches worked out, else her bones read
  back as turns and those as angles, the builder's `anglesOfTurns`), `plainAngles(angles)` (`resolveReach` on her
  body), `turnsNow()`.

### 3. The pose builder page (`Game/pose-lab.html`, `Game/src/poseLab.ts`)
- THE PANEL IS THE BUILDER'S OWN (`@charb/sarahlab/poseBuilderPanel.ts`), unchanged, on the game's hooks: START FROM
  (CURRENT POSE / NEUTRAL), PART (BODY, BACK, NECK, L/R ARM, L/R LEG), each part's sliders in degrees with -5 / +5 / ↺,
  COPY TO OTHER SIDE, SWAP SIDES, SUPPORT and seat height, NAME, SAVE POSE, MY POSES, keys (+ KEY, ✕ KEY, KEY TIME, a
  library pose as a key), scrub, PLAY, LOOP, SAVE CLIP, MY CLIPS, EXPORT ALL, IMPORT. Its hooks here: `startFrom` the
  player's `currentAngles`; `show` / `play` / `playing` / `scrub` the game's player; `store` the builder's store
  (wrapped only to refill the TRY list); `library` the builder's library + the game's files + his own; `plain` the
  player's `plainAngles`; `download`.
- WHAT THE PAGE ADDS: held on its side (932 x 430): her body left, the panel in a scrolling drawer right (`min(340px,
  40vw)`, its ⟩ tab hides it), the view slid so she is in the middle of what is left; ◀ GAME; MARY / JOHN (one body at a
  time, the old let go first; what was shown carries over to the other body); her belly 0-200 % (Mary); TRY (a pose or
  clip of the library played the way the GAME plays it: eased in over 0.6 s from her idle); GAME'S POSE (eased back);
  DEMO (`sequence`: hands on hips, the wave clip, thinking, back); a TAP ON HER BODY picks that part in the panel (the
  nearest joint dot within 34 px; the picked part's dots gold); orbit with a finger, pinch to zoom; a stool drawn under
  a seated pose. EXPORT ALL on a phone opens the SHARE SHEET (AirDrop, Messages, Files: `navigator.share` with the
  file), else a download. Her outfit and texture sizes are the game's settings; detail 30 on a phone (sharp face,
  bust, belly, hands and arms near), 100 on a computer (`?detail=`). Her guns are holstered.
  `?who=mary|john`, `?drawer=off`, `?hold`; `window.poseLab` for scripts (`player`, `heroine`, `advance`, `picture`...).
- REACHED FROM THE GAME: Settings -> TEST TOOLS -> Pose builder (hud.ts). The game lets go of everything first, as a
  restart does: `core/restart.ts` `leaveGameFor('pose-lab.html')` changes the address in place (`history.replaceState`,
  loads nothing) and calls the restart, whose own reload then opens the page (main.ts unchanged). ◀ GAME lets the page's
  body and renderer go and goes back to the game's address as it was (sessionStorage `gdm.poseLab.back`).
- `vite.config.ts` LAB_PAGES has `pose-lab.html` (not kept at install, as the other labs; online it opens).

## MEASURED / PICTURED (software Chrome, 932 x 430, touch)
- The page by REAL TOUCHES (dev server): a tap on her right wrist picked R ARM; START FROM CURRENT POSE (RAISE 18 from
  her standing); +5 four times (38); the elbow slider to 95; SAVE POSE (`mine-raised-arm-test`); + KEY, six +5 and BACK
  +5 three times, + KEY; PLAY (the clip played, the status "clip my clip 0.30 s ▶"); SAVE CLIP (`clip-arm-up-test`);
  EXPORT ALL (`ccbs-poses.json`, format ccbs-poses v1, 1 pose, 1 clip); IMPORT of it with the pose renamed (in MY
  POSES and in TRY). No errors.
- The player: on MARY at 10 % the core poses hands on hips, thinking, all fours, cross-legged, the stool; at 150 % (the
  builder's bump variants mixed in) hands on hips, arms crossed, and a sequence (hands on hips -> wave clip -> thinking
  -> back); on JOHN the wave clip, the stretch, hands on hips, all fours, the stool from the side. START FROM CURRENT
  POSE on John in the wave read back RAISE 110, DIRECTION 0, TWIST 90 (as written).
- The BUILT game (`npm run build` passes; preview): Settings -> TEST TOOLS -> Pose builder by touch: the lab opened
  (6 s), ◀ GAME back to `/?map=town&john=off`; in the town (`?debug=1`) `gdm.cast().blaze.body.poses.to(...)` and
  John's: Blaze in hands on hips and John stretching, both in the running game; a `sequence` there resolved true and
  left her `active` false. No errors.
- `npm run typecheck` and `npm run build` pass.

## NOT DONE / LEFT
- Nothing in the game plays poses yet (the home's eating, exercise and shower are being made by another agent; they can
  call `heroine.poses.to / play / sequence`).
- A pose is her whole body (the builder's): no "arms only" pose over a walk. If wanted: a per-part weight in the player.
- Placement by her joints, not her skin (a few cm); her hips kept across the floor where the game had them; John's
  contacts not measured (the builder's note too).
- The builder's panel is laid out for a phone held upright (one column); in the drawer it scrolls. Its look is the
  builder's (the game's colours set through its `--sl-*` variables).
- The share sheet and a phone's own frame rate are NOT MEASURED (software browser only).
- Props named on a pose (phone, tablet, stool) are not drawn, but for the lab's stool.
