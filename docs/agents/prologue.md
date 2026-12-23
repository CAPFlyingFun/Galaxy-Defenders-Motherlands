# The prologue's Scenes 2, 3 and 4 (notes for CLAUDE.md)

Joshua's opening demo, Draft 1 (docs/plan/MOTHERLANDS_PLAN.md section 5), built on from v0.2.153/154/164's Scene 1
(the passage) as the plan's steps 2 and 3: "Scenes 2–3: the chamber, three symbols, the warning, the barrier, the
view, cut to black, the title card" and "Scene 4: headquarters as Mary, her colleague, 'Check the latest expedition
reports', the end of the demo; the chapter saved so a restart comes back to it". A BLOCKOUT, as agreed: plain shapes,
real light, text subtitles for the voices, every objective working; nothing downloaded (all made in code).

Branch `prologue-wip` (on claude-work's v0.2.184 merge, e7bacf8; then the flashlight and Mary's pregnancy on 44faa24).
Not pushed, version not bumped.

## THE STORY AND ITS LINES ARE PROVISIONAL

The draft's own words are kept exactly: "Almost like… instructions.", "They repeat around the room, but they're not
identical." (the glyphs' own note), the scanner's UNKNOWN ENERGY ACTIVITY / Source: central structure / Pattern:
increasing / Classification: unavailable, "back to the entrance!", "…lower passage…", "What is this place?", the
title card GALAXY DEFENDERS: MOTHERLANDS, DAY 10 | 08:16 | A.R.C.H. HEADQUARTERS, "You're here early." / "Couldn't
sleep.", the objectives. EVERY OTHER LINE IS MINE, a blockout's, marked `(mine)` in the scripts: short, in John's dry
voice from Scene 1, for Joshua to replace. The expedition are stand-ins (who they are is not decided): EXPEDITION
LEADER and RESEARCHER (the draft's roles) and a silent SURVEYOR. The island is not named anywhere (it is not decided).

## HOW IT PLAYS, STEP BY STEP

Settings -> WORLD -> Map -> Prologue (`?map=prologue`), as before. One place, walked through WITHOUT A CUT:

1. SCENE 1 as it was, until the passage's end. The passage no longer ends in a rock face: it narrows into a CRACK
   (about 10 m, under 2 m across; his body still fits) and the chamber's blue light and its people are seen through it.
   At its mouth the leader calls him on over the radio (mine: "See the light? Squeeze through."); the objective line
   says "Through the gap". Stepping into the chamber: REJOIN THE EXPEDITION done.
2. SCENE 2, THE CHAMBER: a chip at the top, "07:51 · THE CHAMBER" (over the play: no black, as it follows on). A huge
   round room (30 m across, a 15.5 m dome), the expedition round a central structure: a dark eight-sided column whose
   BLUE VEINS MOVE UP UNDER ITS SURFACE, a crown ring, three leaning fins, a dais; a work lamp on a tripod lighting it,
   crates and a laptop. A band of carved symbols runs all round the top of the wall. They greet him (mine).
   OBJECTIVE: INVESTIGATE THE CENTRAL STRUCTURE.
   - "Scan the symbols on the column · 0 / 3": three symbols inlaid on the column's faces (toward the doorway and 135
     degrees round each way). SCAN as in the passage; each scan wakes the structure a little (the veins quicken, its
     hum rises). The arrows on the floor and the minimap lead to the nearest one not yet scanned.
   - "Examine the damaged control mechanism": a stone lectern on the structure's far side, three symbol dials, the
     middle one cracked in two with light leaking from it, bits on the floor. EXAMINE: the scanner's display.
   - "Compare the symbols with earlier finds": COMPARE at the mechanism opens THE EASY PUZZLE (ui/comparePanel.ts):
     each column symbol beside three from the passage's walls, one EXACTLY the same, one a NEAR-MATCH (same outer shape,
     different marks: the passage's S-209/S-205, S-433/S-418, S-109/S-101, as the second wall's scan said), one other.
     A wrong pick shakes and says "close · not the same" or "no match" (never a fail); a right one ticks the row and
     lights that symbol on the column. ✕ closes it to look round; COMPARE opens it again.
   - Done: the comparison's display, "They repeat around the room, but they're not identical." "Almost like…
     instructions." The scanner's WARNING (amber, beeping). The energy rises; THE SYMBOLS LIGHT ONE BY ONE: the
     column's three, then the band round the room from the doorway both ways (each symbol alone, with soft chimes); the
     floor's carved rings and spokes fill with blue. A deep rumble, dust from the dome.
3. SCENE 3, THE SEAL: "07:58 · THE SEAL". The chamber shakes hard (dust, stones falling round him, the flashlight
   flickering): he is held a moment, off balance. "Everyone — back to the entrance!": the three run out through the
   doorway and up the crack, gone; a stone BARRIER slides down out of the doorway's lintel. OBJECTIVE: REACH THE EXIT.
   HE CANNOT: it comes down slowly (about 9 s) while the others get through, and the moment he is within 5.5 m of it
   (once they are out) it drops the rest at once and slams. Never a fail: either way he is sealed in ("The way out is
   sealed"). His radio: static, and a broken "…lower passage…"; stone grinding somewhere (the passages shifting).
   A NEW ARCHWAY grinds open 130 degrees round from the doorway (its slab sinks into the floor): FIND ANOTHER WAY OUT
   (mine; the draft has no objective here). Out on a LEDGE over an ENORMOUS TUNNEL into the dark: bridges at different
   depths with lights along them, towers rising from far below with lit windows, a far wall, a blue glow far below.
   "What is this place?" The scanner: SIGNAL DETECTED, source unknown, bearing below (mine). THE LIGHTS GO OUT: the
   flashlight flickers and dies, the chamber's light, the crack's, the expedition's lamps and the tiny lights below all
   go (the tiny lights in a wave). CUT TO BLACK. A low mechanical pulse. TITLE: GALAXY DEFENDERS / MOTHERLANDS.
   A card under it: PROLOGUE COMPLETE · Continue / Play again.
4. CONTINUE keeps Mary's chapter on the phone and starts the game again into SCENE 4 (her body is a different body:
   a separate small scene, as the draft's notes say; only Mary is made, no live body, no John).
   DAY 10 | 08:16 | A.R.C.H. HEADQUARTERS on the black; an open-plan office in the morning: tall east windows with the
   low sun coming in (and hills and palms outside), four desks with glowing A.R.C.H. screens, a coffee machine by the
   door, a big wall display (FIELD OPERATIONS: an island outline, "Last check-in: Day 9, 07:58", "Status: awaiting
   contact"), a COLLEAGUE (a stand-in with hair and a tablet). "You're here early." / "Couldn't sleep." (and two lines
   of mine: nothing since yesterday, they check in at noon). The camera moves behind her (third person, follow) and the
   player takes over. OBJECTIVE: CHECK THE LATEST EXPEDITION REPORTS: READ REPORTS at her terminal by the windows (the
   reports of Day 9, ending "07:58 Check-in: partial, broken signal / No further contact"; mine). Optional: COFFEE at
   the machine, TALK to the colleague. Then "Seven fifty-eight… and then nothing." (mine) and the very end: END OF THE
   DEMO · Play again / Keep exploring.
5. A RESTART on the prologue comes back to Scene 4 (kept as 'gdm.prologueScene' = 4). PLAY AGAIN (either card) clears
   it: the demo from the beginning, John in the dark.

The way to each objective is shown as in Scene 1: arrows on the floor (along the passage while he is in it, to the
doorway for a place in the chamber; then STRAIGHT across the open chamber and the office), the minimap (the chamber's
round floor drawn with the passage; the column's symbols as dots; the office's room, her terminal and the coffee) and
the distance on the objective (along the passage, then across).

TEST STARTS (test pages only): `?scene=2` (just inside the doorway, Scene 2), `?scene=3` (the seal: the chamber as
Scene 2 leaves it), `?scene=4` (Mary). "Play again" and "Continue" take `?scene=` off the address.

## FILES

New (all made in code, the prologue's only):
- `Game/src/world/prologue/chamber.ts` — THE CHAMBER: room, dome, openings and frames, the rock round the crack's end,
  the frieze (each symbol lit alone: its own four corners' colours on an added glow layer), the structure (the column's
  moving veins: a picture of lines scrolled under an emissive map), the three symbols (`Scannable`s), the mechanism,
  the camp, the work lamp (one SpotLight) and the structure's light (one PointLight), the barrier and the arch's slab
  (boxes scaled from their fixed edge), dust (Points) and falling stones (one InstancedMesh). Its walls (`resolve`,
  circles for what stands in the room, lanes through open openings), its space for the camera and beam (`insideAt`).
  Story parts: `energy`, `lights`, `lightSymbol`, `lightFrieze`, `startSeal`, `openArch`, `shed`, `dropStones`.
- `Game/src/world/prologue/expedition.ts` — the stand-ins (`Member`, `MemberParts`, exported: the colleague uses them):
  capsule bodies, helmets with headlamps (or hair), jointed arms and legs, names over their heads (within 9 m, not
  within 2.5 m), idle, looking, talking (turned to John, a hand moving), running out; in his way while they stand.
- `Game/src/world/prologue/abyss.ts` — beyond the arch, made only when it opens: the ledge and the cliff (lit rock),
  and the enormous tunnel as unlit silhouettes in hazed colours (bridges, piers, towers: one draw), its far wall, the
  glow below, the tiny lights (one Points draw, going out in a wave).
- `Game/src/world/prologue/underground.ts` — joins the passage and the chamber: the walls (handed over at the doorway;
  no way in from the crack once sealed), `keepClear` and `rayLength` over both, the air by zone (black fog 0.045 in the
  passage, 0.024 in the chamber, 0.006 out over the drop; the faint light 0.07 -> 0.16 in the chamber), the way
  (`distanceTo`, `passageTarget`), `openArch`, `setLights`, `startFor(scene)`, `mapAreas`.
- `Game/src/world/prologue/headquarters.ts` — Scene 4's office: one draw for the room and furniture (vertex colours),
  one for the screens, one for the ceiling's light panels, the wall display, the windows' glass and the morning
  outside; its walls (the room, desks, chairs, counter, the colleague), `keepClear`, `light` (the sun through the east
  windows: the key light, warm, low from the east; the sky light), `talk`, `mapPoints`.
- `Game/src/story/chapters/johnChamber.ts` — Scenes 2 and 3 as a script (`playTheChamber`).
- `Game/src/story/chapters/maryHeadquarters.ts` — Scene 4 as a script (`playHeadquarters`).
- `Game/src/story/prologueSave.ts` — which scene a start begins at (`?scene=`, or the kept 4), keep / clear it.
- `Game/src/ui/comparePanel.ts`, `comparePanel.css` — the puzzle's panel (over her vitals card, in the story's top
  layer, its touches its own).

Changed (prologue files):
- `tunnel.ts` — the CRACK at the passage's end (three more PATH points; `crackFrom`, `endAt`, `endDir`,
  `endHalfWidth`, `endHeight`); the far end OPEN (no end face, no glowing slit: the crack's blue light is kept just
  inside it, `setGlow`); its walls do not stop him at the far end (the chamber's take over); `insideAt` public; `rock`
  and `hash3` exported; and the nearest-ring search looks along the whole passage when the best is at the edge of its
  window (a start inside the chamber left it crawling for frames, and a step then could jump 19 m: measured, fixed).
- `story/chapters/johnPrologue.ts` — `PrologueWorld` grows (`underground`, `startScene`, `john()`, `toHeadquarters`);
  `playJohnPrologue` runs Scenes 1-3; Scene 1's end card replaced by the flow on into the chamber.
- `story/storyDirector.ts` — THINGS (`addThing` / `removeThing`: EXAMINE, COMPARE, READ REPORTS, COFFEE, TALK, each its
  own word on the prompt, near it and looking at it), `panelOpen` (no prompt while the puzzle is open), `onSay` (who
  speaks, for the stand-ins), `now`.
- `ui/storyOverlay.ts` + `.css` — the SCENE CHIP, the TITLE, a WARNING style for the scanner's display (amber, no
  symbols), `closeDisplay`, a card LOW on the screen (under the title).
- `world/prologue/caveSounds.ts` — made in code: the structure's HUM (rising with its energy), CHIME, BUZZ, WARNING
  beeps, stone GRIND, SLAM, a BROKEN RADIO, the PULSE in the black, headquarters' ROOM TONE and the COFFEE machine;
  `drips` off at headquarters.
- `world/prologue/groundArrows.ts` — `updateToward`: arrows in a straight line across an open room.
- `ui/miniMap.ts` — AREAS: rooms as their own floor shapes (the chamber's circle, the office).

SHARED FILE: `Game/src/main.ts` (the prologue's own spots only): `prologueScene` / `prologueJohn` / `prologueMary`
after `prologue`; the passage block makes an `Underground` (its `tunnel` kept as before); a headquarters block for
Scene 4; `prologue ?` -> `prologueJohn ?` where John is made and named; the table, bars and door left out and the
shadow floor hidden for the whole prologue (`prologue` instead of `tunnel`); START, walls, `toiletFits`' walls and
`keepClear` from the underground or headquarters; `hud.setLight` hidden for Mary; the story started by
`playJohnPrologue` or `playHeadquarters` with Play again / Continue; the frame block: `underground.update`, the beam's
rock from the underground, the way (along the passage or straight), the minimap's points (the column's symbols
too), and headquarters' own frame block; `gdm.underground`, `gdm.hq` for test pages. No other shared file changed.

## MEASURED (software Chrome, swiftshader, 932 x 430, touch; the BUILT game, `npm run build` + preview)

- The whole flow by script (the story's clock sped up for the test, `story.timeScale`; positions set directly): Scene 1
  -> the crack -> the chamber (REJOIN done, Scene 2 starts); the three SCANs, EXAMINE, COMPARE (a wrong pick shakes,
  then the three right ones), the comparison, the warning, the symbols lit round the room; Scene 3: the run, the
  barrier (expedition all out, then it drops on him at 4.8 m), sealed, the radio, the arch, the ledge, the signal, the
  lights out, the title, the card; Continue's save -> a restart into Scene 4 (Mary only: no John, no underground);
  READ REPORTS; END OF THE DEMO; Play again -> nothing kept, John's passage again (`?scene=` taken off). No errors, no
  missing files, in every run.
- THE WALLS, a walker stepping 0.12 m at a time through the game's own walls: along the crack's middle line to its end
  (17.00, 100.00 exactly), into the room, along the wall past the doorway both ways (kept on the 14.45 m free circle:
  not drawn into the doorway), out through the doorway and 6 m up the crack, back in; the biggest single step 0.12 m.
  Sealed: no way in from the crack.
- THE CAMERA (third person): by the wall, kept at 14.77 m from the middle (the rock at 15, room 0.22); between him and
  the column, at 1.48 m (the column 1.25 + 0.22).
- THE FRAME (the full readout; FPS is for his phone): the chamber from the doorway 85-94 draws, 64-68 K triangles (John
  36 K of them), graphics est. 18-26 MB; on the ledge 27-41 draws, 45-70 K; headquarters 60 draws, about 236-347 K
  triangles (Mary 115-170 K at Auto detail), graphics est. 56-80 MB (her pictures). Lights in the prologue: the sky
  light, the key light (0 underground), the flashlight's spot and spill, the crack's glow, the structure's light and
  the work lamp: all made at the start (none added later: no shader rebuilds). The abyss is made only when the arch
  opens.

Screenshots (932 x 430): /tmp/prologue/*.png on the build machine (not kept in the repo).

## THE FLASHLIGHT IN HIS FIST (Joshua, 2026-11-28: "that's not how you hold a flashlight 🔦 haha… I thought in BE, it actually holds it in the hands 🙌 with grip… we already have holding a railing and pole, so holding a flashlight is no problem")

v0.2.164's pistol-grip lamp sat in a gun's seat and his arm aimed it like a gun. Now:
- THE TORCH (`world/prologue/flashlightProp.ts`): a real hand torch, 21.5 cm tail to lens, a 3.7 cm tube with knurled
  rubber bands where his fingers go, a rubber tail cap with its button, a 5.6 cm head flaring out to a steel bezel and the
  lens (the same yellow, the lens glowing the beam's white while lit; four draws, no shadow). `TORCH` its sizes; its
  `grip` (the part his fist closes round) and `grip.outline` (the WHOLE torch as [z, radius] pairs) are on
  `object.userData.grip` for the heroine.
- HELD AS A BAR IS HELD (`heroine/fast/fastHeroine.ts` `holdLight`, `torchSeat`; `fingerTouch.ts`): the tube lies in his
  palm and his fingers close round it joint by joint until each touches, with his measured finger and palm pads
  (handPads.ts), exactly as round a rail or a pole. His fingers and thumb feel the WHOLE torch, not just the grip
  (`torchSurface`, given to FingerTouch as the hand's `surface`): his thumb along the top used to run into the head's
  flare. WHERE it lies in his fist is SEARCHED once, as it goes into his hand (`TORCH_SEAT`: the tube's diagonal across
  his palm 30-45 degrees, a little toward his wrist or fingertips, a little off his palm; 40 tries): at each place his
  fingers and thumb are closed round it as they will be (`FingerTouch.gripFit`, new) and the place where NO bone goes
  into the torch and they lie snuggest is kept, the more diagonal the better (for his arm, below). Laid at one
  worked-out place, the tube went 8-24 mm into the finger it crossed at its base.
- HIS THUMB WRAPS (`FingerTouch.thumbWraps`, `wrapThumb`, new): instead of the bar's thumbs-up, his thumb's base is
  tipped (as her thumb is on her belly, `tipThumb`) and it closes until it touches, the place kept where it lies snug and
  most ALONG the tube toward the lens: his thumb along the top, as a torch is held. Searched once a hold.
- HIS ARM, built from the shoulder out each frame (`TORCH_HOLD`): his upper arm hanging at his side, the elbow a little
  ahead and out; his FOREARM as near the beam as his wrist allows (a fist's tube runs across the palm, so a forearm can
  never lie along the beam: his hand bent 25 degrees toward his little finger, `ulnar`), turned round the beam to point
  as near as it can to down-ahead and a little in; the torch where his hand then is, its lens at the spot his eyes look
  at (`lightAt`, as before). His arm reaches it as it reaches a bar (handReach.ts), and the torch's reach never makes
  him lean in (lower.stillShort: leaning bowed his head, his eyes looked lower, the fist went lower: bent double).
  (First placed from his shoulder at a fixed spot with the beam level, his hand was bent 83 degrees off his forearm.)
- THE BEAM still starts at the lens and points where his eyes look (flashlight.ts unchanged).
- MEASURED (`gdm.heroine.torchNow()`, test pages: every finger bone's middle and end against the whole torch, less its
  pad; the place searched and every place tried), John in the chamber, the built game: chosen 35 degrees, 16 mm toward
  his wrist, 4 mm off his palm; the search took 159 ms, once, as he takes the torch (the software test browser on a
  busy machine; a phone's JavaScript is quicker). NO BONE IN THE TORCH: fingertips 1.5 mm off it, his thumb 0.1-17 mm (its tip lifts a
  little), his palm 7.8 mm; the first bones of three fingers stand 14-25 mm off (his fingers close as round a bar: the
  tips touch first, the bases stay loose). His arm, first person level / 49 down / 20 up, third person: elbow bent 48 /
  65 / 66 / 49 degrees, his hand 21-27 degrees off his forearm's line, the torch 30-36 degrees off it, his fist 0.27-0.39
  m below his shoulder (in front of his belt looking ahead), the torch's line 0.7-5.4 degrees off the spot.
- PICTURED (932 x 430; close-ups with the soft lights 5x for the picture only): /tmp/prologue/torch_close_side.png,
  _front, _above, _inside, _arm, _armfront; first person torch_fp_level.png (looking ahead the fist is below the view),
  torch_fp_down.png (49 down: his fist and the torch), torch_fp_up.png; third person torch_tp_follow.png,
  torch_tp_shoulder.png, torch_tp_sideLeft.png, torch_tp_sideRight.png.
- FILES: world/prologue/flashlightProp.ts; heroine/fast/fastHeroine.ts (`TORCH_HOLD`, `TORCH_SEAT`, `torchSeat`,
  `torchSurface`, the frame's torch block, `torchNow`); heroine/fast/fingerTouch.ts (`gripFit`, `thumbWraps`,
  `wrapThumb`, `TOUCH_WRAP`, `thumbTipOf`; nothing else in it changed: bars, poles, the door, clips and her belly as
  before).

## MARY IS NOT PREGNANT YET (Joshua, 2026-11-28: "keep belly size at 10%, pregnancy off…, on day 13, belly size is still 10%, but pregnancy is on and then it starts…")

- THE STORY'S RULE, for every chapter (`story/chapters/chapterData.ts`): `storyPregnancy(day)`: before Day 13
  (`PREGNANCY_FROM_DAY`) her belly is 10% and her pregnancy OFF; from Day 13 her belly is still 10%
  (`PREGNANCY_START_BELLY`) and it is ON, and grows from there by story steps (main.ts `stepBelly`). Each chapter is
  in `CHAPTERS` with whose it is and its day (`johnPrologue` Day 9, `maryHeadquarters` Day 10); a chapter may give its
  own `pregnancy` instead; `chapterPregnancy(chapter)` says which. A later chapter adds itself to `CHAPTERS` (Day 13 and
  on are pregnant by the rule) and main.ts asks `chapterPregnancy` for it the same way.
- IN THE GAME (main.ts, small): `storyPregnancyNow` is the chapter's when the prologue makes Mary (Scene 4), else null;
  `herPregnant()` and `applyPregnancy()` take it first, and Settings -> PREGNANCY shows its numbers (`hud.showBelly`).
  NOTHING IS SAVED: his own Settings (`gdm.pregnant`, `gdm.belly`) are neither changed nor written over, and are hers
  again on every other map. Changed there during the chapter, his change is saved but the chapter's numbers stay on her.
- MEASURED (the built game, Scene 4, his Settings set to pregnant at 120% before the start): her belly 10, Settings ->
  Pregnancy Off, the belly slider "10% · not pregnant", no WEEK chip, her hidden live body told not pregnant (so no
  kicks), and his saved 'on' / '120' still there after. Pictured: /tmp/prologue/s4_not_pregnant.png.

## NOT DONE / LEFT

- Everything is a BLOCKOUT: the chamber's stone, the column, the expedition stand-ins, the office and the abyss are for
  the art pass. Voices are subtitles (and the radio's crackle); recorded voices later if Joshua wants (ElevenLabs).
- My lines (marked `(mine)`) are placeholders for his; the expedition's names and roles, and what sealed the chamber,
  are undecided and nothing implies a reveal.
- Mary wears her A.R.C.H. research suit in Scene 4 since v0.2.214 (Joshua, 2026-12-23; `ChapterData.outfit`), her belt and guns
  off and hanging on a rack by her desk (`beltRack.ts`: PUT ON BELT / TAKE OFF BELT there). Her pregnancy is the story's (above): not pregnant, 10%, on Day 10.
- The torch: the first bones of his fingers stand off the tube (the bar grip's way of closing: tips first); looking
  straight ahead in first person his fist is below the view (it shows looking down). His left hand is free.
- The scanner's display draws a single symbol small (its picture is laid out for rows of symbols).
- The follow camera close to a wall looks over his head (as it did in the passage): a player looks down; the home map's
  pivot rule (`pivotCeiling`) is used at headquarters, not in the chamber (its dome is high).
- Scene 4's colleague does not walk; nobody sits (the pose player could do both later).
- NOT MEASURED on a phone: the frame rate, the sound levels (all made in code: worth a listen), the share of the screen
  the compare panel takes on his own layout.
