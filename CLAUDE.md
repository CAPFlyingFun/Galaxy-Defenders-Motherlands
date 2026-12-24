# Working on Galaxy Defenders: Motherlands

A full 3D remake of Joshua's HTML prototype "Galaxy Defenders: Mother Overlord"
(`docs/reference/galaxy-defenders-mother-overlord.html`: the reference for every system brought over).
TypeScript + Vite + Three.js, hosted on GitHub Pages from `main` through Actions.

## Folders

- `Game/`: everything we build. Pages builds and deploys this.
- `Char_B/`: a copy of the Custom Character Builder System (code AND models, copied together at one commit;
  see `Char_B/COPIED_FROM.md`). NEVER edited by hand. Refreshed by copying the builder's newest approved `main`
  over it. `Char_B/CLAUDE.md` is the builder's own notes: read it for how her body, clothes and cloth work, but
  its git and task rules are the builder repo's, not this one's.
- `docs/reference/`: the original HTML game.

The game reads the builder through the `@charb/` alias (`Game/vite.config.ts`, `Game/tsconfig.json`), and both
use the game's single copy of three.js.

## The game (decided with Joshua, 2026-11-16)

- World: Joshua's `Half_Sphere.obj` dome (12 slices = 12 dome sections, each with its own HP; a section at zero
  shatters and lets enemies through) over a simple grid city; the heroine in a central plaza. The dome is reused
  for later themes (island, countryside).
- Cameras: third person (drag to rotate, pinch to zoom, auto-aim) and first person, THE START VIEW SINCE v0.2.169 (camera at her head
  bone, offset so looking down shows her belly, as in Beyond Extinction; manual aim and fire). No jumping.
  FIRST PERSON IS HER HEAD (Joshua, 2026-11-20: "un-hide the head and always keep it visible and just offset forward at
  touch and keep same eye height like in Beyond Extinction... it can only bend what the head can do"; `fastHeroine.ts`
  `eyeView`, cameraRig.ts): the camera is FIXED TO HER SKULL AT HER EYES (7.5 cm ahead of and 5.1 cm above its base);
  it turns and tips with her head, NOTHING EASED. IT DRAWS FROM 1 CM (cameraRig.ts `FIRST_NEAR`; third person 6 cm,
  `THIRD_NEAR`; the farthest 20 km on the island): at 6 cm her shoulder was cut open turning her head at the bar
  (Joshua: "Is there a way for the camera to not cut through the clothing"); rendered at 6, 2 and 1 cm. So HER HEAD IS
  HIDDEN FROM HER OWN CAMERA, NOT MOVED OR SHRUNK (Joshua: "don't scale the head down or anything, just hide it (shadows
  stay)"; `hideHeadPatch`: a pixel whose point her head's bones carry over half is left out), her hair hidden the
  same way (`hideHairPatch`; on the shadow-only layer it dropped out of her shadow too: three.js draws into a shadow
  only what the MAIN camera's layers see); her shadow keeps both (at 1 cm her own cheek and nose filled the view). (v0.2.103-106 hid it too,
  folded into her skull; then it was shown again, v0.2.107-109.) (First it sat just clear of her face, 3.7 cm further on Blaze: looking down that put it by her chin,
  Joshua: "Camera seems too low".) Where the player looks
  is where her head is asked to look, and her NECK'S REACH IS FROM HER TORSO'S LINE (Joshua: "relative to the torso...
  same for all directions"): 75 degrees down, 55 up (`HEAD_DOWN_MOST`, `HEAD_UP_MOST`; his research: 45-60 up, 70-80
  down), her torso's lean (`torsoLean`, pelvis to neck) added, so bent over 42 winded her head reaches 117 down in the
  world, and on all fours (67) level is past her reach (12 down). Sideways: the five yaw bands (her head 90, then her
  body turns). Her own looks (at a kick, bowed winded) move her head and so the view; turning the view frees her head
  where it is (`freeLook`), firing ends a kick look. Settings -> CAMERA -> 1st person eye forward (`gdm.eyeAhead`,
  `?eye=`, -6..12 cm, along her face) and eye height (`gdm.eyeHigher`, `?eye_up=`, -6..20 cm, along her head's own up:
  straight up in the world showed a bowed head's own face): Joshua tunes them in game and sends the numbers.
  NO BOB OR SWAY IN FIRST PERSON (Joshua, 2026-11-20: "make the camera like v0.2.102 attached to the bone no damping...
  the body naturally has a bob and sway adjustment... in 1st person, make 0% Bob, Sway, but show it in 3rd person";
  bodyMotion.ts `bobSwayShare`, set by `setFirstPerson`): her look's own Bob and Sway are 0 in first person, as they are
  in third. (Tried and dropped, v0.2.102-106: easing the camera, BE-style, which swayed, stuttered dragging the view and
  let her face poke through.) HER HEAD HELD STEADY (Joshua, 2026-11-20: "The camera bob is fixed,
  but the sway is still there"; fastHeroine.ts `steadyHead`): first person, her skull is turned each frame to look
  EXACTLY where it is meant to, level, no roll (her walk's hip and shoulder twist had swung it 6.4 degrees); measured
  walking: 0 degrees of turn, 1.2 cm side to side and 2.6 cm up and down left in her eyes. FIRST PERSON STANDING, HER BODY FOLLOWS HER HEAD (Joshua, 2026-11-20: "after 1s of no camera movements, the body
  catches up to the head since that is what steers the player... remove all the delays, and have the body follow like it
  does in 3rd person and based on our angle system"): the view is her head and her body follows it by the five bands
  (bodyTurn.ts: past 90 body North is pulled round, once the look stops it comes round to match, each band a moment
  behind), so she already faces where she will go. Nothing settles the view back. ALL OF HER AT ONCE, FIRST PERSON ONLY (Joshua, 2026-11-21: "1.3s is still too
  laggy"; then, after a 0.1 s chain head to feet in v0.2.114: "Still feels laggy, only in 1st person remove the delay
  chain and sync them all at once"; bodyTurn.ts): standing, body North IS where she looks and every band is where it is
  to be the same frame, no lag (her feet step round under her). Third person keeps the eased lags and the 1.3 s
  catch-up. (v0.2.108-112 held her body still and
  settled the view back to it after 1 s, over 1.5 s; the stick then put the view back where it was left: all removed.)
  HER HEAD'S YAW AND PITCH ARE FIXED TO HER TORSO'S ANGLE (Joshua, 2026-11-20: "the left and right ended up on the
  twist axis... supposed to be left and right relative to the torso like standing"; "The head's yaw and pitch need to be
  fixed to the torso's angle"; fastHeroine.ts `torsoFrame`, `sideAndTip`, `steadyHead(yaw, tip, side)`): a gimbal on
  her torso, swung left or right about her torso's up, tipped from her torso's line, no roll of its own. Standing that
  is an ordinary turn, level at any tip (rendered: down 60 and turned 60, 0 tilt); crouched or bent over, the turn goes
  with her torso (crouched 14 degrees of tilt, winded 35). (Tried: turning about the world's upright, which spun the
  view leaning over a bar; about the head's own up, which rolled it 49-59 degrees: "it's rolling and not yawing".)
  First person the player's look is that turn and tip; third person a target is turned into them; her head is held
  steady so in both views. Her back's and neck's twists go along her spine (pelvis to neck), not the world's upright. HER HEAD KEPT LEVEL FROM A JOG UP (Joshua, 2026-11-20: "when moving left
  or right the camera banks"; "while anything over a walk, keep the neck and head level and the body and move as
  needed... Winded, Walk, idle, and other things would be normal with natural angle tilts"; fastHeroine.ts
  `HEAD_LEVEL_FROM` 1.6 .. `HEAD_LEVEL_AT` 2.4 m/s, `headFrameLean`): her head's frame leans with her torso at a walk and
  below and is the world's level from a jog up, eased between; measured looking 84 degrees aside: walk 2.9 degrees of
  tilt (her lean), jog and run 0. AT THE TABLE, BARS AND DOOR the up and down
  look is her neck's reach too (was 70 each way of level: leaning on a bar she could not look down far enough), and
  LEFT AND RIGHT TOO (Joshua: "I can only move the camera up and down, not left to right"): her body faces what she holds
  (`busyFace` as bodyTurn's `hold`), her head ALONE follows the player's look, 90 each side, the rest of her square (bodyTurn.ts
  `grip`; Joshua first asked for 30 more from her shoulders, then: "remove that extra 30° from the shoulders"); let go, the view waits 10 s (`BUSY_LOOK_WAIT`; Joshua, 2026-11-21: "from 1s to 10s, with the transition after"; the same wait first person in Auto, following her aim target) then goes back over 1.5 s.
- Movement (Joshua, 2026-11-17): free movement in both views over the whole map, with the MOVE stick (five rings
  set her pace: walk, jog, run, sprint). The ring track round the plaza and the "free walk in third person"
  setting were removed. Buildings are solid and the dome wall stops her.
- Her feet drive her (Joshua, 2026-11-17): her stride is measured from her foot bones and turned by the distance she
  really covers; a planted foot is held to the spot it landed on (`Game/src/heroine/fast/footGround.ts`).
- Which way each part of her faces (Joshua's five bands, 2026-11-17; `Game/src/input/bodyTurn.ts`): from body North
  her head turns up to 90 degrees, her shoulders/arms/hands 80% of that (72), her belly/torso 60% (54), her upper
  legs 40% (36), her lower legs and feet 20% (18). Past 90 body North is pulled round; when the looking stops it
  comes round to match within 4 seconds. HER HEAD LEADS, HER BODY CATCHES UP (Joshua, 2026-11-20: "the joystick moving the
  head which the body will catch up and look more natural in 1st and 3rd person"; bodyTurn.ts `bandLag`, `headLead`):
  each band follows the one above it a moment behind (shoulders 0.1 s, belly 0.18, upper legs 0.26, feet 0.34), so a
  turn runs down her from head to feet; going a new way in third person with nothing to aim at, her head turns there
  first (quicker than body North, `moveTurn` 7). First person the look is the camera; third person it is her auto-aim
  target. Moving, body North turns to the way she goes (so walking sideways she goes shoulder first), SIDE STEPS IN THIRD
  PERSON TAKEN OUT (Joshua, 2026-11-20: "remove the side step... and just rotate head which will turn her": main.ts
  `walkSides` now only backing up, which still keeps her facing the camera's way; SINCE v0.2.171 only while she aims or in
  a SIDE view: otherwise the body is a tank, the camera its turret, pulled back she turns round); they are kept holding a door. As they
  were (Joshua, 2026-11-18), in third
  person MANUAL AT A WALK she kept facing the way the camera looks and the stick snapped to
  FOUR moves only, nothing between: walk ahead, walk back, and the CRAB STEP left or right (`footGround.ts` 8: the lead
  foot steps out a shoulder width, her body catches up, the trailing foot comes in a shoulder width behind it; at most
  1.0 m/s, 0.8 at full term; a metre sideways costs 1.25 times the stamina). Jogging or faster there are no side
  steps: the stick moves her ahead, back, left or right of the camera and her body turns to run that way.
  TURNING ON THE SPOT IS STEPPED (Joshua, 2026-11-20: "she looks like she is marching in place but her body rotates";
  `footGround.ts` 10): standing, a planted foot keeps facing the way it landed while her body turns over it; at 15
  degrees of turn the foot on the side she turns to steps OUT and a little BACK, toes turned out 15 degrees; at 40
  (his number) the other foot comes in under its shoulder, square to her; and again while she turns (L, R, L, R). No
  tidy step on the spot while she turns; a turn that stops is squared up after 1 s still.
  PICKING UP PACE (Joshua, 2026-11-21: "It feels like driving a semi"; input/pace.ts): ring 4 a pace every 0.6 s (walk to
  sprint 1.8 s, was 6), ring 3 every 1.5 s (4.5 s, was 15), ring 1 down a pace every 0.7 s (was 2); her speed follows
  at 6 m/s a second (was 5).
    SQUARED UP BETWEEN MOVES (Joshua, 2026-11-20: "right before it say sidesteps to forward, it resets really quickly
  (maybe 0.3s or variable depending on speed) to both feet side by side then plays the next one... as soon as you
  release the stick or it centers, it also puts the feet in the normal standing state"; main.ts `gait`, `GAIT_*`,
  footGround.ts 11 `squareUp`, bodyMotion.ts `standCap`): her move (stand / ahead / back / left / right with her facing
  held / go) changing from a move to anything else sets both feet side by side at home TOGETHER first,
  her walk faded out with them and restarted from the stride's beginning; INSTANT
  (Joshua: 0.3 "was slightly too long", then 0.1, then "make it 0.0"): her feet snap home in a frame and the next move
  starts at once. The 4-way stick keeps its move until another is 1.4x nearer (`GAIT_KEEP`), so a diagonal does not
  flick. Measured: her ankles never closer than 0.28 m (her stance 0.30). (A shuffle
  and a skip are built in `footGround.ts` but not used.) She stands with her feet her shoulder width apart (measured
  from her own bones). Holding a door, her facing is held too (the same four moves).
- Loading and turning the phone (Joshua, 2026-11-17, "like how Beyond Extinction does it"): a splash with a real
  loading bar, percentage and time left (`Game/index.html`, `Game/src/ui/splash.ts`; the numbers come from
  `Game/src/core/loadMeter.ts`, which counts real bytes and steps and remembers the device's last load), and the
  game waits behind it until everything is in, her live body too. Held upright, a "rotate your device" cover shows
  (plain CSS in `index.html`) and the game pauses; back on its side the pause menu waits with Resume and Settings
  (`Game/src/ui/pauseMenu.ts`). The stage is never turned by code any more; it is re-fitted after every turn
  (`Game/src/core/orientation.ts`). While paused no game time passes.
- Her arms keep clear of her belly and her breasts (Joshua, 2026-11-17; `Game/src/heroine/fast/armClear.ts`): a
  simple collision with about 2 cm of space. Her belly and each breast are measured from her own skin as egg shapes
  (again whenever her shape changes). A hand coming across at belly height stops at her belly; looking up it passes
  over, looking down it stops; an upper arm that would cut her breast is turned out at the shoulder and the elbow
  bends as needed. Her bust turns with her shoulders (her lower spine bone carries it).
- Belt gear (Joshua, 2026-11-18; `Game/src/heroine/fast/beltGear.ts`): a belt pinned to her skin along her leggings'
  grey waistband trim (found in her own picture), thigh straps and a drop strap each side, a holster on each thigh (rigid on
  the thigh bone, gun barrel down, grip back) and six clip pouches, three behind each hip. The belt rises over a small
  belly (fully at 25%, on the trim from 60%). HOLSTER / DRAW (L, R) on the go (`Game/src/world/holsterUse.ts`): her head
  leads 0.7 s, she keeps walking; grabbing a bar holsters her guns instead of the table; the table draws holstered guns
  it needs. RELOAD from the belt on the go (`Game/src/world/beltReload.ts`): one gun at a time, the other holstered; the
  clip hand takes a fresh clip from a pouch on ITS side, holds the empty beside it, clicks the fresh one in, and tucks the
  empty (upright, dark top) into the pouch the fresh one came from; the table's RELOAD swaps empties for full clips.
  Clip grips (table and belt) come from `Game/src/world/clipGrip.ts`.
  The belt is drawn TIGHT round her (Joshua, 2026-11-19: "span across her buttock cheeks vs dipping into them"):
  `bridgeHollows` lays each edge on the outline a stretched band would take round her, seen from above, and runs it
  straight across every hollow (between her cheeks, and across her thighs' tops at the buckle, which had folded into a
  'W'). Checked at 10, 50, 100, 150 and 200% on the catsuit and the pink two-piece; at 200% the front is tucked under
  her belly, not inside it.
- Doors (Joshua, 2026-11-18; `Game/src/world/door.ts`): a lever on the pull side, a knob on the push side. OPEN DOOR
  walks her to the handle; she takes it with the hand OPPOSITE the handle's side (handle on her right: left hand), a
  little side-on so her belly is beside her reach, and twists it. Her grip is chosen as the way round the handle that
  turns her wrist least (her joint limits had left her hand twisted), never palm up. Then walking back pulls it, forward pushes it (her
  elbow's spring: a few cm of play round where her hand closed on it), and LET GO is manual. Opened from the push side
  and let go it swings shut (waiting while she is in the doorway); from the pull side it stays. The door is solid. HER RAIL (Joshua, 2026-11-20, his drawing): holding it she walks an invisible path
  (door.ts `buildRail`, `keepOnRail`), built from where she took hold: from the PUSH side straight up the doorway at
  `railPush` (0.6 m from the hinge, a little past mid-door so her hand reaches the knob across her body; she stands there to
  take it) then round the hinge; from the PULL side straight back, easing out to `railPull` (1.0 m, just outside the free
  edge: inside it the door shut her in against the wall) then round. Only ahead and back move her along it (sideways does
  nothing), she faces along it (still side-on), turning with the door; the handle's pull moves her along it; the panel
  stops her on it, never pushes her off. At the stop she waits for LET GO.
- THE GRAY AND RED SUIT (Joshua's outfit design 2, 2026-11-18; `docs/reference/outfits/`; look `graySuit`, open with
  `?look=graySuit`, NOT the default until he approves): `Game/src/heroine/looks/graySuit.ts` paints the builder's full
  bodysuit in light gray with red edging, red bands painted by code (`paintMask.ts` now measures her trunk and arms as
  well as her legs) and darker gray panels; no strip across her cleavage (his pick); her navel shown wholly through the
  suit (flattening it was baked at 100% and drove it in at other sizes). Baked with `scripts/bake_heroine.py graySuit`.
  Its 3D pieces (`Game/src/heroine/fast/suitGear.ts`, chosen per look in `looks/gear.ts`): tall FLAT combat boots
  (Joshua: no heels), wrist cuffs and shoulder plates, each a shell measured round her own skin on one bone; the belt
  gear takes the look's colours. Still to come: glowing lines along the red bands, a smoother boot.
- OUTFITS SWITCH IN SETTINGS (Joshua, 2026-11-19): Settings -> HEROINE -> Outfit lists every saved look
  (`OUTFIT_CHOICES` in `Game/src/heroine/heroineSettings.ts`, saved as `gdm.outfit`; changing it reloads the game;
  `?look=` still wins). For testing now; later each outfit has its place (Look 1 outdoors/action, the formal ones in the
  command center). Default stays the pink and black two-piece.
- LOOK 2, THE ANIME SPACE HEROINE (Joshua, 2026-11-19/20, IN PROGRESS; `looks/spaceHeroine.ts`, references
  `docs/reference/outfits/look2-anime-space-heroine-*.jpg` and the enhanced board he sent): ON HIS OWN BASE (his export
  "character-blaze-white-leotard": the builder's Long-sleeve leotard template, short sleeves 0.27, neck 0.95/0.97, his
  braided Blaze) in NAVY with GOLD edging bands (the template's trim); WHITE painted by code (`whiteAt`: cups with a navy
  V, side bands down to her hips, her hips, a back yoke) over a slightly bigger GOLD piping. No waist windows: a template
  can only be painted over, never cut. HIS PICTURES laid on in their own colours (`clothShine.prints`,
  outfitMaterial.ts: over the cloth baked in a colour, three-sided, with depth): navy sparkle knit (10 cm, 0.4 mm),
  gold glitter (4 cm, 0.3 mm), white tech pattern (14 cm, its lines drawn out 3x). 3D (`suitGear.ts` design 'anime'):
  navy shoulder plates edged gold, long white bracers with a navy band, navy collar and fingerless gloves, navy knee caps,
  white knee boots with gold piping, navy toes and SMALL HEELS (the sole lifted under her arch); ONE HIP PANEL each side
  (106-178 degrees round her, behind her holster so it never cuts through it; its curve round her smoothed over 24
  degrees, no creases; about a quarter of her round, mid-thigh, white edged gold, lined red), hinged at the belt and swung by her thigh
  (`update`); their gold-hemmed tops hang OVER the belt's lower half, clamped by four gold studs each (`hipPanelTop`,
  Joshua 2026-11-20: "they look like they are floating"). Belt: ONE holster, her right (`holsters`), no pouches (`pouches: false`: table reloads only); a gun put
  away on her left is stowed out of sight. Her arm keeps clear of a holstered gun only where a holster is drawn.
- CATSUIT STYLES ARE THE THEME (Joshua, 2026-11-20: "one piece catsuits like the back one, just different variations of
  looks as styles are better for the theme"; references `docs/reference/outfits/looks5-6-catsuit-styles-*.jpg`, a green
  and gold armoured one and a glossy bronze/brown one): each built on his catsuit export, colours, painted panels,
  his texture pictures and a few 3D pieces. THE BRONZE CATSUIT (`looks/bronzeSuit.ts`), since 2026-11-20 ALL ON THE BUILDER'S
  OWN DRAWN CATSUIT (v0.9.60: smooth edges; `BRONZE_NECKLINES`): `bronzeSuit` a turtleneck (1.06) with a KEYHOLE cutout
  over the top of her cleavage (AN OVAL SINCE v0.2.208, as every catsuit's first style: see below); `bronzeSuitLow` a low wide U (0.7); `bronzeSuitHigh` his high crew (0.94). Nothing
  painted by code any more: the painted keyhole, sweetheart, seams, cups and trim strips had rough, wandering edges (a
  painted shape is only as fine as her skin's points). Very glossy (cloth 0.3, trim 0.16), flat KNEE-HIGH bronze boots
  (`bootTop` 0.03; his ask), his pebble picture's GRAIN only over the bronze (12 cm, 0.3 mm; "looks more muddy then
  bronze"). Under the high neck the builder leaves her cleavage to its cleavage piece, and in the game her skin showed
  through it: the gap is FILLED in the same bronze on paint layer 2 (`FILL_CLEAVAGE`) and the piece left out. Joshua is
  having ChatGPT redraw outfits 2-4 (Look 2's renders: `docs/reference/outfits/look2-anime-space-heroine-chatgpt-*`:
  bare sides at her waist and an open back with a white heart yoke, which the builder cannot cut yet); next: the green
  and gold.
  MORE COLOURS OF THE SAME CATSUIT (Joshua, 2026-11-20: "a shiny gold, black, sliver, etc, maybe even top half above
  belly/at bottom of breasts one tone, and below another"): every catsuit style is made by ONE recipe, `looks/catsuit.ts`
  (`catsuitLook({ colour, neck })`, `NECKLINES` oval/keyhole/lowU/high/diamond, the high-neck gap filled), the bronze ones
  too. EVERY COLOUR IN THE SAME THREE STYLES (Joshua: "Make sure all outfits have the same style per color"): THE OVAL
  (the name as it is; a KEYHOLE until v0.2.208, Joshua, 2026-12-15: "instead of keyholes, can you do oval instead?":
  `NECKLINES.oval`, 7 x 8.5 cm, 12 cm under her neck joint, its rim ending 3 cm higher than the keyhole's ring did:
  MEASURED, her front skin as baked against 200 %, it moves as one from 1.23 m up her, but from 1.22 m down the top of
  her bump pushes it 2-8 cm forward and stretches it two to three times, and the keyhole's ring and a first, lower
  oval ran into a blob of trim there from 100 %; Settings says "Oval & turtleneck", a saved 'keyhole' reads as the
  oval; gold, black, silver and bronze re-baked), `Low`, `High`; Settings -> Outfit picks the colour, Settings -> Catsuit style the style
  (`gdm.catsuitNeck`, `?neck=`; heroineSettings.ts `outfitLook`; changes while playing). `looks/catsuitStyles.ts`:
  GOLD, BLACK, SILVER, each baked in the three; and TWO TONES drawn by the game over one of those bakes (`looks/bakedAs.ts` `BAKED_AS`, gear's `clothShine.twoTone`,
  outfitMaterial.ts): the top colour wherever the suit's own colour is, above `TWO_TONE_LINE` (1.19 m up her as
  baked, the bottom of her bust) and all down her arms (her arms' bones, `setToneArms`), per pixel so the line is
  clean: black & gold, gold & black, black & silver. SINCE v0.2.208 THE LINE IS LEVEL ON HER SHAPE AS IT IS NOW
  (`vKnitPos`, her points after her body shapes; Joshua, 2026-12-15, of them at 200 %: "the top comes into the bottom
  color and not a straight line"): laid on her skin as baked (`vKnitRest`) it rode skin the builder pulls down unevenly
  over a big belly and dripped onto her bump; straight now at any belly, the same at her baked belly. AND IT RISES WITH
  HER BELLY (gear.ts `TWO_TONE_LIFT`, outfitMaterial.ts `liftAt`, told her belly by `setWaistBelly`; Joshua, same day:
  "the bottom trim is bigger... make sure it's the same size"): MEASURED, her front's profile through each breast, the
  band of the top colour from the crease under her bust to 1.19 m is 3.8 cm along her skin at 0-50 %, 7.5-8.7 cm from
  100 % (the top of her bump fills in under her bust and the same height lies along its upper slope); the line comes
  up 0.8 cm at 75 % and 1.6 cm from 100 %, and the band is 3.8 cm again, still a level line. (Tried first: a long-sleeved top cut at her bust over the
  suit; the builder's shirt keeps its own hem and hangs a drape between her legs.) `clothShine.metal` gives gold and
  silver a metal sheen (about a third: the game has no sky reflections for a full metal). Gear by the look ASKED FOR,
  not the folder it was baked in (fastHeroine.ts `lookGear`).
- LOOK 1, THE SHADOW OPERATIVE CATSUIT (Joshua, 2026-11-19; `looks/shadowSuit.ts`, reference
  `docs/reference/outfits/look1-shadow-operative-closeup.jpg`): built ON JOSHUA'S OWN EXPORT (his Blaze in her black
  CCBS catsuit, with her braid, eye/lip colours and face; `EXPORT_BODY`, `EXPORT_SUIT_LAYER`), with red stripes painted
  by code (neon red FF0000) with a GLOSSY BLACK BORDER each side, glossy fingerless gloves and a mock collar up her neck
  (`paintMask.ts` `neckPlace`) in the builder's smooth Flat black; the knit suit glossy but a little under the first shine (cloth 0.49; Joshua: the full
  shine picked out her nipples, half looked too plain; "a sci-fi spacesuit"). `clothShine` in `looks/gear.ts` is `{ cloth, trim }`: the game swaps the knit's and
  the Flat cloth's roughness, her skin keeps its own. Her suit layer is painted by code (`paintSuit`, his fabric) so
  it covers her cleavage (the builder's 3 paint layers are all used); a
  leather belt slung on her hips that sags in front (`beltLine`), and black guns with red (`gun`, per look; the clips
  in her pouches and on the table match). The suit is his athletic knit in its Dark gray, darkened about half way to Black by the game (`clothShine.darken`).
  Its knit is a LIVE KNIT drawn by the game over the bake (`clothShine.knit`, `outfitMaterial.ts`, laid on from three
  sides; `setKnitStitch` sizes it live for test pages): the PERFORATED MESH of his picture ("a multi-layer breathable
  mesh, but where no skin shows through the holes"), drawn by `Game/scripts/make_mesh_tile.py` as
  `public/fabrics/perforated-mesh-tile.png`, at 1.5x (Joshua's pick: the picture's own hole size, 1.2x, blurs at game distance). The athletic swatch
  (`athletic-darkgray-tile.jpg`, `ATHLETIC_KNIT`; Joshua picked 2.2x for it) is kept.
  SUIT FABRIC (Joshua, 2026-11-19): Settings -> HEROINE -> Suit fabric (`gdm.suitKnit`, `?knit=`): his WOVEN MESH PHOTO
  (`public/fabrics/woven-mesh-tile.png`, made to tile by `scripts/make_weave_tile.py`: light flattened, edges cross-faded
  thread on thread, glints softened; at 2.4x, Joshua: 3x read "a bit coarse" in first person) is the default, the drawn
  perforated mesh the other choice (`SUIT_KNITS`). It is laid on by where her skin WAS as baked (`knitRest`, shapedBody.ts),
  so it STRETCHES with her belly: measured per pixel, from 4% to 40% stretch its holes open (darker gaps, flatter threads).
  Its depth fades where a thread is under about two pixels (no shimmer where the cloth curves away).
  Its THREADS HAVE REAL DEPTH, 0.5 mm (Joshua, 2026-11-19): his height map (`woven-mesh-height.png`, made in his
  LOCAL TEXTURE LAB, `docs/tools/Local_Texture_Lab.html`: an offline page that turns any picture into seamless
  base/height/normal/roughness/AO maps, or makes rocky dirt, sand, mud and cliff textures; use it for later textures) is
  read the same three ways as the knit and tilts the light per pixel (a bump, `outfitMaterial.ts`): nothing moves, so it
  costs almost nothing. 1 mm looked grainy close up. The tile is the lab's Base Color so the two line up thread for thread.
  See-through: nipple 0.43, navel 0.81 (Joshua, 2026-11-19: "I can't really see the belly button at 150%"; was halved to 0.225/0.4). His plain catsuit, nothing added, was the look `blazeCatsuit` (to compare; taken out in v0.2.212).
  `trunkPlace` turns round her trunk's MEASURED middle at each height (her back plus half her usual depth); round a
  line straight up from her hips, her upper back read as her side and stripes spilled across it in ragged bands.
  THE "HOLES" ON HER BACK SHOULDERS (Joshua, 2026-11-21) were a lone red speck in its black border on each: the back
  stripe's top ran on past her armpit (where her skin is her ARM's), was cut, and its end came out on the back of her
  shoulder. It now ends under her arm (`STRIPE_TOP.back` 0.88 -> 0.8). Re-baked on builder v0.9.60 (front unchanged)
  and its skin height remade.
- SENSITIVITY (Joshua, 2026-11-21: "lower the camera sensitivity (ahh, make movement and camera sensitivity adjustable in
  settings)... then I can tweak both"): Settings -> CAMERA -> Camera sensitivity (`gdm.lookSensitivity`, 20-200%, starts
  at 60%, 100% the old speed: cameraRig.ts `lookScale` on drags and the camera stick) and Move stick sensitivity
  (`gdm.moveSensitivity`, 20-200%, starts 100%: controls.ts `moveScale`, the stick's push scaled, never past its edge, so
  above 100% each ring comes with less of a push). Both live. (A saved zoom closer than -0.1 was thrown away at start:
  heroineSettings.ts now keeps it down to -0.2.)
- CAMERA STYLES (Joshua, 2026-11-19; `Game/src/camera/cameraRig.ts`): the CAM button also goes to SIDE L and SIDE R,
  square to her left or right side at her middle's height, turning with her (eased), so her whole profile and belly
  show. In them, aimed by hand, dragging up and down TIPS HER HEAD within her neck's reach, as first person does
  (Joshua, 2026-11-20: "For the side views, can we make up and down work for the head?"; main.ts `sideView`,
  cameraRig.ts applyLook); left and right already turned it. ZOOM IN TWICE AS CLOSE, EVERY STYLE (Joshua, 2026-11-21: "double how close you can zoom in with all the cameras";
  cameraRig.ts `ZOOM_MIN`, `styleSpan`): follow/orbit to 0.8 m (was 1.6), shoulder 0.38 m (0.75), side 0.9 m (1.8), top 3 m
  (6), drone 1.25 m up (2.5); zoom 0 to 1 as before. AIMED BY HAND (manual) CAM now shows in third person too and goes round its own few styles (shoulder, follow,
  side L, side R; `gdm.cameraStyleManual`); while FIRE is held and 1.2 s after, the camera is over her shoulder whatever
  is chosen, and away from it she aims level the way she was turned and the crosshair is hidden.
- GUNS AT THE START, AND AT REST IN THIRD PERSON MANUAL (Joshua, 2026-11-20: "Why are the guns always raised and ready
  to shoot at start in 3rd person and missing the crosshairs?"; "Keep guns in holsters at start up"): she starts with
  both guns in their holsters (holsterUse.ts `startHolstered`; DRAW takes them out). Drawn, in third person MANUAL with
  the camera not over her shoulder (follow, side), her guns are DOWN, not aimed; FIRE brings the shoulder camera, the
  crosshair and her aim (main.ts step 4).
- HUD (Joshua's pick "design 4", 2026-11-18; `Game/src/ui/hud.ts`, `hud.css`): vitals card top-left with one FPS/version
  line under it (full readout only with "Show full readout"; dome test buttons in Settings -> TEST TOOLS); a rail of
  square buttons on the right edge that show only when needed (HOLSTER/DRAW, RELOAD at the table or from the belt, CAM,
  AUTO/MANUAL); L/R beside it pick the hand for the next action; one prompt bubble near the table or a bar; FIRE always
  on screen. Every control is in Edit controls (`layoutEditor.ts`); another game using this HUD (Mow & Grow, v0.2.185) adds its own pieces to it with `addControls`, and keeps its own arrangement (`<meta name="gdm-layout-key">`); its controls can sit on their own tabs of Edit controls (`group`, v0.2.186), and Reset puts the arrangement back without restarting the game. Aim/fire/reload start MANUAL (`gdm.autoFire2`).
- Heroine: the builder's full body with its real painted clothing and cloth simulation (one heroine on screen).
  Aiming is procedural. Six heroines: Blaze, Coral, Vela, Nova, Tessa, Aurora. Their outfits are built in `Game/`.
- Outfits are ARMOR FIRST (Joshua, 2026-11-16): real 3D armor built in code (`Game/src/armor/`). Rigid pieces
  locked to a bone (helmet and visor, shoulder pads, forearm guards, knee and shin armor, boots, guns); plates
  that follow the skin, made from her own skin surface pushed outward so they grow with her belly and breath
  (chest, hip and thigh plates, Tessa's and Aurora's belly shells); and only a thin painted under-suit beneath,
  so no bare skin shows where plates meet. A piece that must match an image exactly can later be a Meshy model.
- Enemies come from all around the dome sky; rooftop turrets cover sections of it. Cards, waves, tech tree,
  quests, missions and bosses carry over from the HTML version. Economy starts fresh, saved locally.
- COMMANDER DIRECTION (Joshua, 2026-11-16, after ChatGPT's design review, kept outside the repo): the rooftop
  turrets are the main guns (about 65% of the work), the heroine commands the dome and fights, repairs and
  boosts (about 25% + 10%). A mission is 5 waves + a boss (5-10 min), with an untimed calm build phase between
  waves and a pick-1-of-3 card after each. Duplicate turrets allowed; first four: Flak, Mortar, Laser Lance,
  Shield Projector. MP is earned and spent inside one mission and resets; Shards are permanent. Blaze first,
  then Tessa. A breach is a recoverable crisis (enemies fly in and attack the city core until the section is
  resealed). A HUD minimap opens a full-screen Command Radar (a 2D overlay, never a second 3D scene) and the
  game pauses while it is open. Sector health colours on the radar are Joshua's 11-stop scale (neon green at
  100% down through browns, orange, red, magenta at 10%, charcoal at 0), always with the number shown.
- First step is split: 1a = one playable wave (a couple of enemy types, two turrets, dome damage, Blaze
  fighting, the minimap ring); 1b = the rest of the five-wave mission. Later: six heroines and abilities;
  Power/Repair/Radar buildings, a few residents, short story quests; one small rover; then Kawi.
- Outfits (Joshua, 2026-11-16): the first 3D armor "looks too boxy". Helmet, armor, guns and boots stay 3D
  pieces but must be reshaped to match the attire in his images; NO body paint until the armor matches. Some
  outfits show the bare belly (as his images do).
- THE BUILDER, v0.9.95 (copied 2026-12-16 from its `main` 470622d at Joshua's word, "Grab the latest CCBS update as it
  has the painted hems for shirts which look nice now… may have you update hers later": a painted shirt's HEM BAND of her
  own skin's points, `sarahlab/hemBand.ts`, its hem level to her 50 % belly; since v0.9.94 a piece's FINISH and its
  ACCENTS, `sarahlab/accents.ts`, stripes, rings, panels, piping, two tones and a leg line drawn per pixel and kept with a
  save, which JOHN'S NEW OUTFITS ARE MADE OF (v0.2.211); v0.9.80-89 the game skins and BODY DETAIL through clothes; it
  imports `meshoptimizer` now: Game/vite.config.ts and tsconfig.json point it at the game's copy). ONLY JOHN'S LOOKS
  RE-BAKED ON IT (his word: "may have you update hers later"), and since v0.2.213 HER SIX CASUAL SETS (his: "update all
  the painted shirts for both of them with the bottom hem"); her other looks are as baked on v0.9.79 until he says. Before that
  v0.9.79 (copied 2026-11-28 from its `main` 0380150 at Joshua's word, "Grab the latest CCBS version": THE
  POSE LIBRARY, sixteen fixed poses for any body by role, `actor/poseLibrary.ts`, `bodyAngles.ts`, and THE POSE BUILDER,
  Beyond Extinction's editor brought into the builder, `sarahlab/poseBuilderPanel.ts`, `poseStore.ts`, `ccbs-poses.json`;
  her armpits in held poses; A CHARACTER FOR A GAME, `gameExport.ts`; see v0.2.187; every outfit re-baked on it, no
  change seen). Before that v0.9.76 (copied 2026-11-25 from its `main` 0e66b62 at Joshua's word, "CCBS got updated": a character's
  own LUNGS and HEART, `actor/vitals.ts` `Lungs`, `Heart`, `MALE_LUNGS`, `MALE_HEART`; since v0.9.75 a painted shirt's
  hem PAINTED with a stitched band, no drape; see v0.2.176). Before that v0.9.74 (copied 2026-11-23 from its `main` 00bb88e at Joshua's word, "the other agent is pushing V0.9.74
  of CCBS now so you can use what it did for the leggings": the under-belly leggings' waistband follows the belly slider
  by his five settings, `paintTemplates.ts` `UNDER_BELLY_FOLLOW`; see v0.2.163). Before that v0.9.73
  (copied 2026-11-23 from its `main` 941b8ea at Joshua's word, "go ahead as well on the builder":
  a face's details for every character, made for Mary and John: freckles, a two-tone iris, brow shape, an eyelid crease,
  deep-set eyes, smile lines, a philtrum, a skin picture over the skin; since v0.9.72 his body wears his own skin, so
  builderRoom.ts 5c finds it on him already). Before that v0.9.71 (copied 2026-11-21 from its `main` a2bf91c at Joshua's
  word, "9.71 is being deployed now for CCBS, grab the latest": his face, eyes, facial hair and twelve hairstyles; in SQUAT and RECLINE her bump carried as she stands and her
  thighs giving way to it, `bellyContact.ts`; seated, the side and back of her hips keep her own weights. Before that
  v0.9.68, `main` e2ebcf8, at Joshua's word: her seated fixes, no pinching at her belly
  and pelvis, and the male body's outfits; checked in the BUILT game, her hidden live body running. Before that v0.9.60, 2026-11-20, `main` bae4157: the catsuit DRAWN, smooth edges; its
  neckline from a low U/V to a turtleneck, neck shape and width; a CHEST CUTOUT, oval, diamond or keyhole; its room now
  disposes its head panel, the 350 MB leak; before that v0.9.51, skin depth's hybrid; v0.9.49, the hybrid pregnancy
  curve, kicks, exact belly %; Joshua says when to copy a newer one). EVERY OUTFIT RE-BAKED ON v0.9.71 (v0.2.142, his
  standing rule): all 19 looks and John, skin heights, packed pictures (45-65 dB, all marked packed) and thumbnails; before/after
  pictured. `blaze` (the all-pink two-piece, `?look=blaze`, not in Settings' list) had last been baked on v0.9.40 at a
  100% belly (week 37); it is now baked at its look's 10% (Joshua's export of 2026-11-19), as every other look is. Since v0.9.45 it can UPLOAD AN IMAGE as a
  piece's texture (kept with a saved character) and EXPORT one, several or all characters, as a zip with the pictures
  and the JSON when an image was uploaded. For later (Joshua): reference images painted on her body by its UVs and
  scaled to size, for more exact looks.
- HER LIVE BODY IS COMPLETE (Joshua, 2026-11-19): `models/sarah-skeleton.glb` is shipped (`Game/charb-files.json`), and
  as in the builder it is FITTED INSIDE HER ONLY WHEN WANTED (X-RAY raised, or her sneakers off: `SarahLabScene.ts`,
  "seconds of work on a phone"). So the hidden live body always wears the builder's sneakers (`liveBody.ts` `bareLook`;
  never drawn): with no shoes it was fitted on every load, and the iPhone froze and crash-reloaded ("A problem
  repeatedly occurred"), as the builder's own room did on 2026-11-11. Also: every reload lets go of the graphics first
  (`core/restart.ts`); the hidden live body opens without clothes, fabrics or hair. The dev server reads Char_B
  directly: check the BUILT game.
- THE ISLAND IS THE MAIN MAP (Joshua, 2026-11-19; `Game/src/world/island/`): Beyond Extinction's real Kauai DEM at TRUE
  SCALE (56 km, 8 x 8 tiles of 7 km, copied into `Game/public/island/`, see its `COPIED_FROM.md`; never edited by hand;
  SINCE v0.2.150 read cut into 16 x 16 tiles of 3.5 km, `height16/`: see v0.2.150 below).
  The 3 x 3 tiles round her are loaded (in a worker), the one(s) within 500 m of her at the fine grid (192 phone /
  256 computer) and the rest at half; past them one coarse mesh of the whole island (`overview.png`, made by
  `scripts/make_island_overview.py`). Sea, shore and day sky from Beyond Extinction; the GROUND in the island's own solid
  colours since v0.2.166 (Beyond Extinction's pictures kept as a setting). The game's (0, 0) is her arrival
  point, BE's Wailua beach spawn (island metres 21290, 1288), facing inland; heights are metres above the sea and she
  stands on the drawn ground (`setPosition(x, z, y)`; the camera keeps above the ground). She wades to 0.6 m deep and
  cannot climb slopes over 1.2 m up per metre. The table, bars and door stand on the beach beside her. The domed town
  is kept as a test map (Settings -> WORLD -> Map, `gdm.map`, `?map=town`) until Joshua picks its place on the island.
  Her FEET stand on the ground under each of them (`footGround.ts` 9, `setGround`): she comes down to her lower
  planted foot's ground, the higher knee bends, each foot is tipped along its slope (up to about 28 degrees).
  RIVERS AND LAKES, OFF BY DEFAULT SINCE v0.2.166 (Settings -> WORLD -> Rivers & lakes) (Joshua, 2026-11-19; `carve.ts`, `carveCore.ts`, `hydro.ts`, from BE): the real waterways are cut
  into each tile's heights as it arrives and filled with water levelled on the FINE grid (`fineHeightAtIsland`), built
  per tile once its 4 neighbours are in. In a river or lake deeper than 1.25 m she is held up to her shoulders
  (`standAt`: a stand-in until swimming); the sea still stops her past her knees. `waterLevelAt` takes the NEAREST
  river sample (not the highest) and ignores reaches levelled below the sea.
  THE FOREST, PHASE 1 (Joshua, 2026-11-20: "landscaping next... what Beyond Extinction did which I think was flat
  images... also check TCS"; `world/island/trees.ts`, from BE's `KauaiTrees.ts`): BE's PHOTO TREES, each one camera-facing
  quad swayed by the wind in the shader, one draw per kind per 300 m patch, planted where the REAL island has trees or
  shrubs (BE's USGS/ESA rasters, `public/island/veg/`) and off the rivers and lakes, kind by height above the sea (palm,
  cycad, sago, fern, aspen, conifer, bush under all), streamed within 1050 m of the camera, drawn to 900 m (dithered
  out), let go past 2600 m. Settings -> WORLD -> Trees (`gdm.trees`, `?trees=off`); the full readout's `trees N · D
  draws`. At the arrival: about 1,000-4,800 trees in 47-82 draws, 2 triangles each.
  LANDSCAPING, PHASE 2 (Joshua, 2026-11-20: "Only Image Landscaping / Hybrid - Image + Objects / Only Objects";
  `treeObjects.ts`, `treeModels.ts`): Settings -> WORLD -> Landscaping (`gdm.landscaping`, `?land=`; live): Images only,
  HYBRID (the default until v0.2.166, now OFF: within 60-80 m each photo turns into a 3D model of its kind on the same spot), Objects only (3D to
  280 m, light models past 80 m), Off. The 3D trees are made in code after Thronemound's tree maker (leaning, flared,
  tapering trunks; boughs on a golden spiral; palm/cycad/sago/fern rosettes of drooping fronds; conifer tiers; leaf
  cards from one leaf picture drawn in code), Thronemound's bark photos (`public/island/bark/`), a palm bark drawn in
  code; one instanced draw per kind per piece. Their TRUNKS ARE SOLID (`trunkBlocks`, her body 0.25 m round). Their bark FACES OUT (Joshua, 2026-11-21: a palm's trunk drawn inside out, 'flipped'; treeModels.ts `tube` had its triangles wound inward, 0 of 112 facing out on a palm; now all out). EVERY
  FADE WIPES UP THE TREE (Joshua: "fade top to bottom... you can see the trunk of it first"): the trunk shows first and
  the top last; photo and 3D wipes are exact opposites at the swap. Next: ground cover (grass, small ferns) near her.
  Not yet: swimming.
- HER STRIDE GROWS WITH HER SPEED (Joshua, 2026-11-20: "the faster you run, the longer the stride length"; "let the
  longer stride carry her about 10% faster"; `Game/src/heroine/fast/strideShape.ts`): the game writes her legs itself
  (the builder's writeLeg, with numbers that follow her speed, `STRIDE_ROWS`): stride 1.18 m walking, 1.95 jogging, 2.55
  running, 3.1 sprinting (shorter with her belly), each foot down 56% of a stride walking to 23.5% sprinting (the rest is
  FLIGHT: the stride grows in the air, her hip never reaching further than the builder's own run), knees lifting higher
  and her feet nearer one line the faster she goes. Her feet's planting follows the same share (`plantedAt`,
  footGround.ts). Jog, run and sprint are 10% faster: 2.64, 4.18, 6.05 m/s (full term 1.72, 2.41, 3.44), her stamina
  and effort tables moved with them. The readout's `stride` line: her stride now and the share a foot is down.
- CROUCH, PRONE, ALL FOURS (Joshua, 2026-11-20: "Walk while crouch, crawling on belly (however, once pregnancy is on,
  make her crawl on all four with weapons holstered)"; his answers: separate CROUCH and PRONE buttons, all fours
  "whenever Pregnancy is on", on her belly "aim and fire propped on her elbows while still", on all fours still she
  "can pull out one... (keep 3 contact points to ground), but has to holster it before moving";
  `Game/src/heroine/fast/groundPose.ts`, `STANCE`): the builder has neither, so they are the game's, written as the
  builder writes its walk (turns from her bind pose). CROUCH: her hips drop (0.36 of her leg) with her feet kept planted
  (footGround.ts `crouchDrop`), her back leans 24 degrees, her head kept up; walk pace only, 0.9 m/s; she aims and fires.
  PRONE (not pregnant): her whole body tipped forward about her hips (`fit.rotation.x`) to lie along the ground (and its
  slope), chest propped on her elbows, head up; the ARMY CRAWL, one elbow reaching as the opposite knee is drawn up,
  0.35 m/s; aims and fires only while still. ALL FOURS (pregnant): hands and knees, her back about level, knees wider
  round her belly, the diagonal crawl, 0.55 m/s; her guns holstered going down and before she moves; still, one may be
  drawn (L, R or the main button draws the right). Down and up go through her crouch, STEP BY STEP (Joshua, 2026-11-21:
  "a more realistic transition from standing to crawling without the body sinking underground"; groundPose.ts `KNEEL`,
  `kneelTurns`, `downSteps`; then his marked pictures: "still cuts in a bit, what about going the standing to kneeling (one
  knee to both) then crawl?"): crouch, then ONE KNEE (her right knee down, its toes TUCKED under, heel up; her left foot
  flat in front, that knee at her hips' height, `frontThigh`/`frontKnee` 114), then BOTH KNEES (the front knee comes down
  beside it, its shin folded up under her on the way, `frontFold`, so its foot passes over the floor), then hands forward
  to ALL FOURS, then (prone) down onto her elbows; all fours 1.7 s down / 1.8 up, prone 2.2 / 2.3, still while she does.
  NEVER UNDER THE GROUND (`STANCE.groundPad`): each frame getting down or up her knees, ankles, TOES (the bone past each
  ankle, 4.5 cm: it sits that high in her shoe standing), hands, elbows, head and hips are measured against the ground
  under them and her whole body lifted by any that would be under. Measured in the lab: nothing under at any step; on
  one knee her back knee about 6 cm off the floor, both knees down at 5 cm (their joints' own height). (v0.2.118 went
  from the crouch to both knees with her feet pointed: her toes pointed into the floor while her knees were up.) The camera comes down with her (cameraRig.ts `lower`). Busy at the table, a bar or a door, she stands. Her
  body's yaw bands and her arms' keeping clear of her belly are off while she is down. NOTE: the BUILDER'S ELBOW BEND
  (about Y) only twists this body file's forearm (its arms already hang in the bind): the game bends elbows about X.
  The buttons sit just above FIRE (movable in Edit controls); PRONE reads ALL 4s while Pregnancy is on.
- HER HAND TO HER BELLY WHEN THE BABY KICKS (Joshua, 2026-11-20; `Game/src/heroine/fast/bellyTouch.ts`): on a new
  kick of her hidden live body (the builder's kicks: a spot, a way out, a push), a FREE hand (no gun, no job of the
  game's) goes: the nearer one, or the far one only if the way from its shoulder to just in front of the spot stays out
  of her belly; a spot it cannot reach is left. Its palm rests 2 mm off HER OWN skin there, and every finger
  bone too (Joshua: "re-measure and fix"; `skinPatch.ts`): her trunk's skin points as they lie NOW (skinned, breathing,
  read again every 0.3 s) measured onto a 26 x 26 cm grid of 4 mm cells laid on her skin at the spot, the kick's bump
  added while it lasts; a ball, then a smooth fitted patch, were up to 5 mm in her or 1 cm off at the fingertips. Each
  finger bone in turn is laid 2 mm off it by its own joint (fingerTouch.ts `layFlat`: closing where her skin falls away,
  opening back up to 35% where it rises), HER THUMB RESTS ON ITS OUTSIDE EDGE, SPREAD AWAY FROM HER FINGERS (Joshua: "find the
  outside side of the thumb and that will be placed against the belly"; "needs to rotate away from the fingers"):
  `handPads.ts` measures each thumb bone's flesh on the side away from the index finger (Blaze 14.4 / 7.9 / 9 mm);
  `layThumb` tries its base opened out, its outer joints and a tip at its base together, keeps its skin 8 mm off the
  index finger's (`thumbApart`), and takes the place whose outside edge lies nearest along her skin (its tip still
  lifts about a centimetre over her belly's curve: a straight thumb cannot wrap); 3 s, then back; 1.5 s
  before another. Measured with `handGaps(hand)` (test pages): palm 2 mm, finger bones 2-6 mm off her (mid-bone over a
  hollow), none in her.
  WHEN, AND WHICH HANDS (Joshua, 2026-11-20, bellyTouch.ts `BELLY_TOUCH`): 35% of kicks call a hand, 3-7 s after the
  kick; it rests 3-7 s; on 40% of touches she LOOKS, 2-3 s after her hand lands (1 s down, 0.5 s, 1 s up) and her hands
  let go as her head comes back up. First person the view does the look (the camera is her head); turning the view frees her
  head where it is, firing eases it back; no look while firing, 3 s
  after, or from a run. With both hands free, 1 in 3 touches put the other hand opposite round her belly (180 degrees
  +-25). HOLDING HER BELLY UP (Joshua: "from a run and up", "anything over 30 weeks"): a free hand under its low curve
  toward its own side, fingers forward and in, as far under as her arm reaches (`startSupport` searches the egg),
  until she slows below a jog-and-a-half (main.ts SUPPORT_*); the other hand keeps its gun and fires.
  WINDED (Joshua, 2026-11-20; groundPose.ts `WINDED`): UNTIL HER BREATHING IS 28 A MINUTE OR LOWER (Joshua, 2026-11-21:
  "wait to release her until her breathing is about 28 or lower instead of our 10s so it's more dynamic"; input/pace.ts
  `windedBreathsUp`, at least `windedLeast` 5 s, at most `windedMost` 20 s: fear adds breaths), then she straightens up over
  1.5 s (`windedRiseSeconds`, his "same 1.5s for consistency"). Measured with the game's vitals: a sprint to empty stands
  up at 11 s, a run at 15 s, a jog or a pregnant sprint at the 5 s least. THIRD PERSON SHE LOOKS ROUND (Joshua: "randomly
  looks around like her belly, chest, feet, maybe off to the sides a little up at the horizon... Lerp's between points";
  fastHeroine.ts `lookRound`, `WINDED_LOOK`): resting 1.2-2.5 s on a spot, gliding 0.7-1 s to the next (eased), mostly down
  while her breath is high, more aside and to the horizon as it calms (`windedCalm`); first person keeps her bowed head.
  Bent over 40 degrees
  (lowerBody.ts `bendOver`: most at her hips, leaning in to 50 if her hands fall short, NEVER her hips forward: with
  them forward she tipped over her toes, "over halfway to fall over"), a deeper squat (Joshua: "a
  slight more squat so her hands are closer to her knee"; hips down 0.36 of her leg, knees out round her belly), both
  palms (guns and all) on her thighs 7 cm above her knees, her head bowed as far as it goes ON HER BENT BACK, chin to chest, 65 degrees from her back's line
  (Joshua: "the max downward angle relative to the torso as the head doesn't offset off the torso"; `WINDED.headDown`); eased in 0.6 s, back up over the
  hold's last 1 s; no aiming or firing; FIRST PERSON the view is her bowed head (about 117 degrees down in the world: her chest,
  belly and hands on her knees); turning the view frees her head (no side limit except at the table, bars and door, 90
  each way; up and down her neck's reach). HER THUMB (Joshua: "the thumb is hidden in the belly"): its curl only folds
  it across her palm, so it is laid by trying its curl AND a tip at its base toward her palm's side together
  (`layThumb`, `tipThumb`, once a touch), measured from its second bone out (its first is under the ball of her palm). Not while she is down. Test pages: `pokeBelly(round, up)`.
  HAND PADS (Joshua: "measure out from each finger and thumb bone to the skin... create that finger offset file for all
  future hand related tasks"; `Game/src/heroine/fast/handPads.ts`): each finger and thumb bone's flesh on its touching
  side, and her palm's, MEASURED from her own skin when she is made (fingers straightened, the pad side square to each
  bone in the plane her fingers curl in; her two hands averaged as a pair); fingerTouch.ts uses them for every hand job
  (poles, door, clips, belly) instead of one guess. Blaze: finger bones 7-11 / 6-8 / 5.5-7.5 mm, thumb 16 / 15, palm 15.
  Logged as "[hand pads]" in the console.
- (The heroine lab shows no body at detail under 100 with `live=off`: use `detail=100` for test pictures.)
- THE LAGOON BEHIND THE BEACH (Joshua, 2026-11-20, screenshots: "different splotches... that water is too transparent
  it stopped me before I thought I was in the water"; "the ocean was fine, it was the closest inland water"): the
  Wailua river's mouth is low ground at sea level, drawn by the SEA (ocean.ts), and a river cascade streak lay across it
  where it crosses a tile seam (x = -290). Cascades now only where a river falls 3 m in 100 (hydro.ts
  `CASCADE_MIN_SLOPE`): on flat water the 64 m streak was the pale straight-edged patch. Near the camera the sea is full
  by half a metre deep (was 1.4 m; `hiddenG`/`visibleG`), so the lagoon reads as water where she wades.
- OUTFIT PICTURES IN SETTINGS (Joshua, 2026-11-20: "a little thumbnail... bake the images at 10%, 50%, 80%, 120%, and
  150% and it will pick the closest based on the belly slider"): `public/thumbs/<look>-<belly>.webp` (135, 120 x 200,
  about 4 KB each), made by `Game/scripts/make_outfit_thumbs.py` from the built game; Settings -> Outfit is a grid of
  them (hud.ts), each the picture nearest her belly, a catsuit in the chosen style. Re-run the script for a look after
  re-baking it. Hidden once the story game decides outfits.
- HER PREGNANCY (Joshua, 2026-11-19; `Game/src/heroine/pregnancyPlan.ts`): Settings -> PREGNANCY has Pregnancy on/off
  (`gdm.pregnant`), a Belly slider 10-150% with a lock that opens all of 0-200% (`gdm.belly`, `gdm.bellyUnlocked`), the
  week shown beside it off HER OWN builder chart (Blaze: START 10% = week 12, BIGGEST 150% at week 42, END 30%; the
  builder's hybrid curve), and +1% / −1% buttons: a STORY STEP, what a quest or event does (main.ts `stepBelly`, see
  v0.2.165; the TIME LAPSE that was here is gone). Off: her belly is only her shape (no
  weeks for her vitals, no slowing, the hidden live body's PREGNANT pressed off so no kicks). The story's plan: 10% not pregnant for a while; pregnancy on at 10% (= week 12);
  growing with the weeks over quests to 150% at 42 (+1% a story event); off at the birth; over 3-4 game months settling
  to 30% (−1% a story event). The birth and the settling are for later.
  HER BELLY'S SHAPE comes from the builder itself (Joshua, 2026-11-19: the time lapse gave "a pointy belly"; "update
  every 1%"): the hidden live body's belly follows hers once it has stayed put 0.35 s (or once a second while it keeps
  changing: at every whole percent at once, dragging the slider closed the game on the iPhone), and 0.2 s after a change the WEIGHTS the
  builder gives every body shape, and the points it moves itself, are read off its skin (`liveBody.ts` `takeShape`,
  CPU only) and she takes their change since her baked belly (`shapedBody.ts` `setBuilderWeights`; her four motion
  shapes stay with her motion, which tilts a bigger belly by itself). v0.2.68 read her whole skin back from the graphics
  chip instead: three.js copied her 43 body shapes for it, about 160 MB each time, and an iPhone closes a page for that.
  HER NAVEL comes out with her belly as in the builder (Joshua, 2026-11-19: "In CCBS it does automatically... in real
  time"): the builder's shader pushes it out by her womb's pressure (`navelSoft.ts`), and that push is read on the CPU
  (`navelOffsetOf`) with the points; where the builder moved points, her surface's directions are worked out again from
  her triangles (`shapedBody.ts` `renormal`), or the outie stayed lit like the baked innie and read as a dark hole.
  What stays as baked: the painted pictures (her suit's colour and fine detail), which only stretch with her.
  Without the live body she keeps the few size shapes only.
- HER FACE, BUST AND BELLY STAY SHARP at every detail level (Joshua, 2026-11-19: at 1% "her face and belly looks bad";
  `sharpParts` in `Game/src/heroine/fast/detailLevels.ts`): their points (her head above her neck, and where her belly,
  bust and navel shapes move her) are LOCKED, so the lightening never takes them away; the rest of her is lightened.
  At 1% she is then about 58,000 triangles (8,000 without, 233,000 at 100%). Settings -> HEROINE -> Sharp face, bust &
  belly (`gdm.sharpParts`, `?sharp_parts=off`) turns it off; changing it reloads.
  ONLY WITH THE CAMERA NEAR (Joshua, 2026-11-19: "at 2m out (or body height) and beyond that, it starts fading like
  normal"): two sets of levels (worker meshes 0 sharp, 2 plain; level KEYS in shapedBody.ts `PLAIN_KEY`); within 2.0 m of
  her middle (or first person) the sharp one, past 2.3 m the plain one. At 1%: 58,549 near, 8,163 far.
  12 M NOW (v0.2.140; Joshua, 2026-11-21: "What is the detail for the belly?", then "Try raising the distance to 12
  meters"): fastHeroine.ts `SHARP_WITHIN` 12, `SHARP_LEAVE` 12.5. Within it her belly (with her face, bust, hands and
  arms) is at 100 %; past it, the plain set, at the level with the rest of her ("100% detail on belly below 12 meters,
  can be 1% over 12 meters"; a 50 % belly part far off was tried and taken out before it was pushed). The pointy
  belly he saw during the TIME LAPSE is not detail: her live body's shape reaches her at most once a second while her
  belly keeps changing (liveBody.ts `LIVE_BELLY_EVERY`, kept at 1 s: his call); stopped, it is the builder's shape.
  HER HANDS TOO (Joshua, 2026-11-19: her fingers round a bar "look weird" at 1%): locked as her face (out at her sides,
  below her wrists, as `skinImportance` finds them): at 1% near she is then 92,075 triangles.
  HER ARMS TOO (Joshua, 2026-11-20, Look 2 at 25% near: "her arm is flat like a pancake"): her left upper arm lightened to
  a flat strip; locked (shoulders to wrists, out at her sides) it stays round. More weight in the lightening alone
  (`skinImportance` `arm`, kept for the far levels) was not enough.
  HER SHOULDERS AND NECK AT 30 % NEAR (v0.2.134; Joshua, 2026-11-21, a close-up with John in the game: "Her shoulder
  looks off"): between her sharp head and arms, the band from the top of her chest to her head was lightened with the
  rest, and in the lab at 10, 5 and 1 % each shoulder's top folded into one flat slab with a sharp corner and the
  collar's edge went jagged (round at 30 %). With John in, the frame rate is lower and Auto live took her under 30 %.
  Now that band (detailLevels.ts `shoulderPart`, from `SHOULDERS_FROM` 0.76 of her height to her head) is a PART kept
  at 30 % (fastHeroine.ts `SHOULDERS_DETAIL`) in the sharp set only: about 2,300 triangles more (Shadow Operative at
  1 % near: 103,643 -> 105,991), round at every level. v0.2.135: IN HER FAR (PLAIN) SET TOO (Joshua, his picture from
  about 3 m: "Her shoulders still aren't fixed yet": past SHARP_LEAVE she wears the plain set, which v0.2.134 left
  out); lab at 3 m, 1 %: round, 14,113 triangles in all. Not on a male body.
- HER HAIR AS STRANDS AND LOCKS (Joshua, 2026-11-19: "add lines in it, add depth to look better than a shiny hat";
  `Game/src/heroine/fast/hairStrands.ts`, chained after the builder's own hair patches, game only): locks a few mm wide
  across the strands (the hair picture's U; strands run down its V) with darker grooves, 0.8 mm of bump depth, and hair's
  own BANDED shine (Kajiya-Kay, from the strand's direction worked out per pixel) in fine streaks, the plain round shine
  turned down (roughness 0.9). All of it fades where locks are smaller than a pixel (no sparkle) and on cards seen
  edge-on (the parting faded into the hair, his ask). Settings -> HEROINE -> Hair strands (`gdm.hairStrands`,
  `?strands=off`). To be made permanent in the builder by its own agent if Joshua wants.
- THE BRAID'S FACE LOCKS EASED OFF HER CHEEKS (Joshua, 2026-11-19: "is this one hair strand in the cheek?... Just offset
  that piece, don't remove it"; `fastHair.ts` `easeFaceLocks`, braid only: the ponytail's long side locks hang clear
  already): the small pieces of the hair file lying in front of her ears went INTO her cheek (the tip showed as a dark
  speck); each one's lower part is moved straight out from her head, NOT its top (it stays in her hair: Joshua, "now the
  top part is out of the hair"), growing with the square of the way down to 45% of its length at the tip, so it comes
  out of her cheek and rests on it. (A try at testing each point against her skin on the CPU found them all clear: the
  CPU's skin is not where the drawn one is, so the move is measured by eye.) Settings -> HEROINE -> Locks by her face (`gdm.faceLocks`,
  `?face_locks=on` for the builder's own place).
- HER SKIN'S DEPTH, THE BUILDER'S HYBRID (Joshua, 2026-11-19, relayed from the builder's agent; Char_B/CLAUDE.md "THE
  HYBRID, AS IT IS NOW"; `Game/src/heroine/fast/skinTexture.ts`): two depths on her BARE skin only (where the roughness
  picture reads below cloth), one bump: (1) her own skin picture's depth, 0.5 mm: each look's own baked picture turned
  into a 4096 height map by the lab's Convert recipe, edge blending off (`scripts/make_skin_height.py`, the same maths as
  the builder's `scripts/skinHeight.mjs`; her game body's layout is not the builder's skin file's, so made per look ->
  `public/heroines/<look>/skinHeight.webp`; re-run after re-baking a look), read where her colour is; (2) the builder's
  pore and crease tile, 0.3 mm (`charb/models/skins/skin-detail-1024.png`, in `charb-files.json`), triplanar on where her
  skin was as baked (`knitRest`), 6 cm a tile, pits 18% darker. The builder's numbers; keep them unless Joshua changes
  them. ON by default: Settings -> HEROINE -> Skin depth (`gdm.skinDepth`, `?skin_texture=off`).
- HER SKIN'S SHINE, DRY TO OILY, AND WET FROM THE WATER (Joshua, 2026-11-19: "dry skin a little darker, more oily or wet
  skin could naturally have the shine... stepping in the water would turn her skin more shiny for about 2 minutes and
  then fade over 30s... getting wet would be instant"; `Game/src/heroine/fast/skinShine.ts`, bare skin only): Settings
  -> HEROINE -> Skin shine 0 dry (rougher +0.18, 5% darker) .. 25 NATURAL, the default (Joshua: "I would set 25 as
  normal"; `SKIN_SHINE_NATURAL`) .. 100 oily (smoother -0.25) (`gdm.skinShine`, `?shine=`, live). WET: roughness 0.12 and 12% darker, only below the WATER LINE (the deepest the water came up her this
  time, measured from her feet in her model's own height, plus 5 cm of splash, a 6 cm soft edge); main.ts tells her the
  water's depth at her feet each frame (a river or lake's surface, or the sea's, `island.seaLevel`, above the ground);
  `SkinWetness`: wet at once, fully wet 120 s after leaving the water, then dry over 30 s. Settings -> TEST TOOLS -> Get wet
  soaks her all over (for the town map).
- HER FOOD BAR IS HER STOMACH (Joshua, 2026-11-19: "Full food = max stomach, half food = about normal, below 1/3 to 1/4,
  hungry kicks in"; `Game/src/vitals/heroineVitals.ts` `foodBarOf`, `VITALS_TUNING.foodBar`): the bar is the FOOD in her
  stomach: empty 0, the builder's stomach room (450 mL, where her belly starts to stand out) half, the most a stomach
  holds (1.5 L, her belly at its fullest) full. HUNGER (speed, health) from the bar: none above a third, worst empty
  (thirst stays the builder's gut's). Under half her belly draws in, up to 180 mL of room at empty
  (`bellyShrinkMl` -> `skinBreath.ts`). Water in her stomach still stands her belly out but is not on the food bar.
- HER WATER BAR DRAINS, WATER BEFORE FOOD (Joshua, 2026-11-19: "does the water drain at all?... fluids is what really
  should be draining the fastest... You can only survive a few days without water"; `waterBarOf`, `VITALS_TUNING.waterBar`):
  the bar is her WATER BALANCE (body water over or under what she needs, plus what is still in her stomach): balanced
  half, 500 mL to spare full, 1.2 L short (2% of her weight) empty. It falls from the moment she stops drinking (about
  100 mL an hour at rest, up to 500 more running hard; at the 15x clock about half in 15 real minutes standing, empty in
  about 20 running). THIRST from a third of the bar (400 mL short). Health: parched wears it at the full rate, starving
  at a seventh (`health.hungerShare`, 3 days against 3 weeks); neither alone takes her under 30.
- OUTFITS CHANGE WHILE THE GAME RUNS (Joshua, 2026-11-20: "It should freeze the screen, remove the old clothing, apply
  the new one, then unfreeze"; main.ts `changeOutfit`): Settings -> Outfit (and suit fabric, hair strands, skin depth,
  face locks, sharp parts, and since 2026-11-21 Live body on/off) no longer reload. NOTHING VISUAL RESTARTS THE GAME
  (Joshua, 2026-11-21: "turning the stats on and off are causing a whole app restart which ends up crashing... It's just a
  visual toggle"): Show full readout is shown or hidden at once (hud.ts `setDebug`; the readout is always made), the eye
  sliders are read every frame; only Map, Body (Performance/Visual) and Skin (the Visual body's) still restart, as they
  build a different world or kind of heroine. An outfit swap that throws part-way still falls back to a restart. The game freezes under a "Changing outfit" cover, waits for whatever she is
  doing to end (lets go of a bar or door), LETS GO OF THE OLD BODY FIRST, makes the new one where she stood (facing,
  belly, pregnancy, view, guns in hand/holster/on the table with their rounds, full pouches), then unfreezes. Everything
  holds her through ONE stand-in (`heroine`, a Proxy onto `bodyNow`), so nothing is handed over again. Her hidden live
  body is KEPT when the new look is on the same body (`detachLive`, `readAgain`). Checked with heap snapshots: memory
  settles over six swaps. LEAKS FOUND AND FIXED: a closure made inside the swap kept the old body (keep loader callbacks
  out of scopes that hold old things); the builder's head panel leaves a page 'pointerup' listener that kept every
  closed hidden room (builderRoom.ts PAGE LISTENERS removes it; BUILDER BUG: headPanel is not disposed in its room's
  dispose); prints' and skin-depth pictures were never disposed.
- THE iPHONE AUDIT (ChatGPT, 2026-11-20, `GDM-iPhone-audit.md`, kept outside the repo): fixed in v0.2.89: the detail
  slider no longer costs MORE memory lower down (`LIVE_UP_TO = -1`: no level carries all 43 shapes; same look); a
  detail level no longer wanted is not built; only the last KEEP_LEVELS (3) levels and 100% are kept; the offline cache
  keeps only the game's own 4.5 MB at install (outfits, fabrics, builder, island kept on first use, each in its own
  store); the portrait cover's picture is 480 px wide. TEXTURES STAY AT MAX (Joshua: "if I can run it at max now at
  30-70fps, why lower the quality"): tiers (256-4096, Auto) are the LAST thing to try, only if crashes remain.
- MEMORY (Joshua, 2026-11-19: v0.2.81-83 restarted twice and closed on his iPhone a few seconds in): the LIVE detail
  levels (5% and under, all 43 body shapes each) were all kept once made; with her hands sharp too they were nearly as
  heavy as the high ones. Now any live level she has left is let go (`wear` in fastHeroine.ts); it is made again if she
  comes back to it.
- FOOD & DRINK, TO TEST (Joshua, 2026-11-19; Settings -> FOOD & DRINK, `main.ts` `intake`): snack bar 150 / small meal
  400 / full meal 700 mL of food, sip 100 / bottle 500 / canteen 1000 mL of water, each taken in over a few seconds (her
  bar and belly rise as she eats); Make hungry / Make thirsty (bar to 25%); Bathroom: she squats 5 s (`squatFor`, a point
  just above her floor so lowerBody.ts squats) and her bladder (and rectum) is emptied (`vitals.relieve`), until there is
  a toilet. Body clock (`gdm.bodyClock`): 1x, 6x (Joshua's real-life plan, 1 h = 6 h), 15x (as it was, the default),
  60x, game hours per real hour for her gut (GONE in v0.2.178: her gut runs on the game clock, Settings -> WORLD -> Game
  speed). The full readout's last line: `gut food+water · bladder` in mL. The stomach
  holds at most 1.5 L (the builder's STOMACH.mostMl; more is refused); her belly stands out by all of it past 450 mL.
- THE BATHROOM BAR AND 🚽 (Joshua, 2026-11-19: "add a bathroom stat to watch"; `heroineVitals.ts` `bathroomOf`,
  `vitalsPanel.ts`): a fifth bar on her vitals card, her bladder (of the builder's 600 mL) or rectum (of 300 mL),
  whichever is fuller. Grey; AMBER at the urge (bladder 300 mL, rectum 150), RED and pulsing when strong (bladder 500,
  rectum 240; the builder's `BLADDER.urgeMl`, `RECTUM`). From the urge a 🚽 button shows left of the gear (pulsing red
  when strong; movable in Edit controls): it does the squat, 10 s (Joshua, 2026-11-21: "someone rarely ever goes in
  5s, lol"), still where she is, no aiming. Late in a pregnancy her baby presses on her bladder: it holds up to 30% less
  (`bladderSqueeze`), so every mark comes sooner. THE ETA (Joshua, 2026-11-21: "once it gets to 85% full, will show an
  ETA until you will go regardless of what's going on"): from 85% the 🚽 stat shows the real m:ss until full, from
  how fast it has been filling (`bathroomEta`, smoothed 8 s); at 0:00 she GOES WHATEVER SHE IS DOING (main.ts
  `mustGoNow`): lets go of a bar or door, drops what she was about to do, holsters her guns, stands, squats 10 s.
  To test: FOOD & DRINK -> Need to go (350 mL) / Must go now (520 mL).
- HER VITALS CARD, TWO LAYOUTS (Joshua, 2026-11-21, approved step by step as drawings; `vitals/vitalsPanel.ts`):
  Settings -> HUD -> Vitals style (`gdm.vitalsStyle`, `?vitals=`): LIST, the default (two columns: emoji, number, name;
  heart, breathing, speed, then her stats) or GAUGES (heart, breathing, speed as plain numbers on the left; four ROUND
  gauges over two rows of HEXAGONS, 4 then 3 tucked between, each ring filling like a bar). Settings -> HUD -> Units
  (`gdm.units`, `?units=`): Both (default: mph with km/h, °F with °C), Imperial, Metric. Emoji he picked: ❤️ heart rate,
  ⛑️ health (not ❤️: it read as the heart rate twice), ⚡️ stamina, 💧 water, 🍽️ food, 🔋 energy, 🚽, 👻 fear, 🔥
  adrenaline, mood's face (😄 great, 🙂 okay, 😟 uneasy, 😫 miserable), 🌡️, 💪 effort. THE PRIORITY LIST
  (`VITALS_PRIORITY`): health, water, food, stamina (the big four), energy, bathroom, fear, adrenaline, mood,
  temperature, effort; an URGENT one (bathroom from 85%, energy under 15%, fear over 75%, mood under 15%, temperature
  out of 35.8-38.5 C) SWAPS with the least important big one until it is not; what needs her attention pulses. CHIPS
  under the card only while they apply: 🤰 WEEK, 👶 KICK, 😮‍💨 WINDED, 🤕 PAIN, 🍽️ HUNGRY, 💧 THIRSTY. Checked at 932 x 430.
  UNITS KEPT TOGETHER (Joshua, 2026-11-21: "like 2.6mph(7.6km), or 96.6F(31.6C)"): 13.5 mph (21.8 km/h), 101.4 °F
  (38.6°C), one line in the list (under it on the gauges card, or it is 50 px wider); her pace's name is NOT on the card
  (it is over the MOVE stick; WINDED has its chip). The list's rows are a FIXED width (his screenshots: it grew with
  SPRINT/WINDED and 100.4°F ran into its name). Everything but the beating heart is written 10 times a second.
  THE NEW STATS (`heroineVitals.ts` VITALS_TUNING; ENERGY, ADRENALINE's effect on stamina and the body clock's part CHANGED in v0.2.174, see it): ENERGY, her tiredness over the day on her body clock: drains moving
  (awake 16 h, plus effort squared a bar per 8 h, 30% faster late in a pregnancy), back STANDING STILL (empty to full
  in 3 h; his pick until beds and sleep); under half it caps how far her stamina refills (to 50% at empty) and lowers
  her mood. ADRENALINE: follows her fear and a fight (fired in the last 3 s: 35%) up in 1 s, jumps on a hit, fades
  over 90 s; lifts her heart (+12) and breathing (+2), refills stamina up to 50% faster, dulls pain by up to 60%, and
  CRASHES her energy as it fades (12% for a full fade). MOOD from her needs (Sims style), shown only. TEMPERATURE,
  37 C at rest, to 38.8 working her hardest, cooler wet (0.4) and in water (1 at 1 m), shown only. Effort and fear were
  there already, now shown. TEST: FOOD & DRINK -> Make tired (energy 10%).
- SOUND, AND HER BREATHING HEARD (v0.2.142; Joshua, 2026-11-21: his ElevenLabs breathing loops, "verify the breathing
  rate and maybe between the numbers speed up or slow down fading into the next one… level the sound effects across all
  of them"; he approved the preview: "sounds good to me and can add to the game"). THE GAME'S FIRST SOUND.
  `audio/sound.ts`: one Web Audio context (made as a step of the load, v0.2.144), woken by the first touch (and again whenever an iPhone puts it to sleep),
  suspended while paused or changing outfit; Settings -> SOUND -> Master volume (`gdm.soundVolume`, `?sound=`, 80%) and
  Breathing volume (`gdm.breathVolume`, `?breath=`, 70%), both live. The ring/silent switch mutes it on an iPhone.
  THE FILES: his sources in `docs/reference/audio/breathing/female-<asked>.mp3`; `scripts/make_breathing.py` MEASURES
  each one's real rate (every in- and out-breath is a sound between dips of quiet, round the loop; they alternate in all
  seven), tells in from out (the shorter of a pair, or the brighter), lists every breath ([in, out, end]), turns the loop
  to start at a breath in and smooths its old loop point (a click in the 45 and 40), LEVELS all to -23 LUFS (a quick
  limiter holds the few sharp peaks under -1.5 dBFS), one channel, MP3 80k, and puts a 0.1 s pad with a tick in front so
  the game finds where the breaths start whatever the browser's decoder did (`markerAt`). MEASURED (asked -> real):
  15 -> 16, 20 -> 24, 25 -> 30, 30 -> 28, 35 -> 58, 40 -> 78, 45 -> 116 a minute: ElevenLabs did not keep to the numbers;
  her range is 14 (16 pregnant) to 50 (about 70 with fear, pain, adrenaline), so the 45 is left out (`FASTEST_USED` 90)
  and 30-57 is a gap (he may make 35/40/45/50 files; the prompt given says seconds per breath). Out:
  `public/audio/breathing/female-*.mp3` + `female.json` (about 860 KB; kept on first use like the outfits, sw.js `audio/`).
  HOW IT PLAYS (`audio/breathSound.ts`, `BREATH_SOUND`): NOT a loop. Breath by breath with her chest: her vitals' breath
  cycle (`VitalsReading.breathCycle`, `breathInShare`, added for this) starting again plays a breath IN over her
  in-share of the breath; reaching it, that breath's OUT over the rest. Each breath from the file whose measured rate is
  nearest hers (ratio), kept until another is 12% nearer, each file's breaths in turn; a change of file only ever between
  breaths (never two of her at once). Sped up or slowed to fit (Web Audio playback rate, 0.8-1.25x); too long fades out,
  too short leaves a pause. Loudness by the air she moves (`quietest` 0.3 at rest .. 1 from 80 L a minute: about 9 dB
  between calm and her hardest), then by the camera's distance (full within 1 m, half at 4 m; first person full). Blaze
  only (`BREATH_VOICES` in main.ts; John when Joshua makes the male files), played or standing by. Test pages:
  `gdm.breathing()`. `scripts/preview_breathing.py` plays the same rules over a made-up run into an MP3 (the one he
  approved). Checked in the browser: the game's own BreathSound recorded off its master (21 breaths in 40 s, the files
  switching as in the preview, calm -34 / hard -25 dB RMS); in the game the files load and the tick is found (start 0.1000).
- v0.2.143, AFTER 142 "KEEPS CRASHING ON LOAD" ON HIS iPHONE (Joshua, 2026-11-22; the first start ran, John looked to
  have "no hair/eyes", every start after closed during loading). Not reproduced here: the BUILT game loads John's crew
  hair and his face's eyes (no file missing, rendered at 1 % with his head at 100 %). What was done:
  (1) HOW FAR THE LAST START GOT (`core/startupLog.ts`, first made on wip-131): every step the splash shows, 'Blaze
  made', 'John made', 'playing', frames 1/5/30, '5 s' and '30 s' written to localStorage AS REACHED, with the seconds,
  the MB downloaded and the graphics memory asked for (est., `core/gpuTally.ts` from wip-131, installed on the renderer
  before any upload). A start that never reached '30 s' was closed by the phone: the NEXT splash says, in amber, where
  it stopped (`splash-last`; the full readout's `last:` lines). Checked: a start closed during John's load is told.
  (2) THE SIZE ON THE SPLASH (Joshua: "TRADDOMIUM, BE would show the (Total Size/Current, % download, ETA)"):
  `62.4 / 98.1 MB · 64% · 5.2 MB/s` (loadMeter.ts `bytes`, `bytesExpected` = what the whole load came to last time on
  this device, `bytesPerSecond` over 2 s); a first load shows what has arrived only. Under the time left.
  (3) HIS STEPS SAID AS HIS ("when it's John should say he"): main.ts `forHim` ("unpacking his body", "dressing him").
  (4) ONLY THE OUTFITS WORN ARE KEPT ON THE PHONE (Joshua: "only John and Blaze's last saved outfit... clears the past
  outfit"): the game only ever FETCHED the worn ones (measured: blazeSuit and john), but the offline copy kept every
  outfit tried. main.ts `keepWornOutfits` tells the worker ('gdm-keep-outfits', her folder as baked, BAKED_AS, and
  'john') 8 s into play and after every outfit change; sw.js `keepOnlyOutfits` lets every other heroines/<folder>/ file
  go. Tested on the built game: a third outfit's files dropped, the worn two kept.
  (5) THE SOUND: the Web Audio context is made only when first wanted (`Sound.start`), her breathing files decoded one
  at a time. v0.2.143 held them back until 12 s into play; v0.2.144 LOADS THEM AS A STEP OF THE LOAD (Joshua: "load
  the audio on start… don't wait until after in the game… that doesn't make sense"): 'Loading her breathing…' before
  the first picture, at most 20 s (never a reason not to start), so she is heard from her first breath.
  (6) BLAZE'S LIVE BODY ONLY WHEN SOMEONE IS NEAR HER (Joshua: "only if playing her, or within 12m as another character
  ... It will freeze her live portions until close again"): main.ts `wakeBlazesLiveBody`, LIVE_NEAR 12 m (asleep past
  12.5) between the one played and her; fastHeroine.ts `setLiveAwake`: asleep, her live body is not stepped at all,
  her kicks and shape stay as they were. Readout: `Blaze live: asleep (far)`. Tested: John 30 m off, asleep; back, awake.
  WHAT THE START LOG SHOWED (his iPhone on v0.2.143, 2026-11-22 06:06): "closed after: frame 1 · 12.5 s in · 105.8 MB
  downloaded · ~311 MB graphics (est.)": the phone closed the game RIGHT AFTER ITS FIRST FRAME OF PLAY, at random (the
  next starts ran: "the loading and crashes are random on load"). So, v0.2.144:
  (7) EACH PACKED PICTURE GOES UP AS IT IS UNPACKED, AND THE PAGE'S COPY IS LET GO (packedPictures.ts `packedTexture`:
  `renderer.initTexture` then every level's data emptied; its anisotropy set first, the same min(4, max) the materials
  ask for, as a texture's settings are only read as it goes up). three.js keeps a texture's data in the page after
  sending it to the chip: each packed picture was held twice, about 49 MB a character, all going up together in the
  first frames. (A lost-graphics restore cannot re-send them: glTrouble.ts says so, a restart brings them back.)
  (8) START FRESH (Joshua: "a manual clear local saved data from phone, so when I start again, it loads it all from
  scratch"; `core/freshStart.ts`): this game's stores (gdm-*) and its service worker let go (only this game's: other
  games share the site), the start log cleared, settings kept; then a restart. Settings -> TEST TOOLS -> Clear saved
  files (two taps), and on the splash beside the amber last-start line (`splash-fresh`), for when the game cannot get
  as far as Settings. Tested on the built game: the stores emptied, the game reloaded and downloaded everything.
  WHY THE DOWNLOAD JUMPS ("5mb to 50mb, slowly up to 52mb, jump to 100mb"): files the phone already keeps arrive in a
  moment, new or changed ones at the network's speed.
  (9) TRIED AND TAKEN OUT: A CLOSED START STARTING FRESH BY ITSELF (v0.2.145; Joshua, 2026-11-22: "if it crashes, the
  default will be to redownload everything again and clear the cache... and maybe a 5s cancel button"): a 5 s count
  under the amber line, then the clear. On his phone the load went on behind the count and the clear came part-way
  through ("there was a race between the 5s and it already loading"); a v0.2.146 that held the load for the choice also
  found the clear sat on "Clearing saved files…" (a new version's install waits for 'gdm-up', and the browser queues the
  unregister behind it). Then Joshua: "Remove that automatic feature for now (leave manual as that works)": v0.2.146 is
  v0.2.144's splash and clear (the manual button) with v0.2.145's distance lines in the AI bubble. Kept, not live:
  branch `auto-fresh-start-wip` (v0.2.145) and git stash "v0.2.146 wip" (the held load, sw.js 'gdm-give-up', a 3 s cap
  on the unregister). IF THE MANUAL CLEAR EVER HANGS, that queue is why: the stash has the fix.
- THE MEMORY PLAN, AFTER TRADDOMIUM (v0.2.147; Joshua, 2026-11-22: crashes still random right after the first picture,
  "I'm curious still on what all loads", then "how did we split the GPU/CPU usage... and use something that works as a
  template"). MEASURED on the built game (fresh browser, the island, both of them; /tmp scripts, a GL hook and a heap
  snapshot): WHAT LOADS, 115 MB in 120 files: Blaze's live body 46 (builder files; her 15.4 MB body file a second time,
  under `?r=`: the offline copy keys by path, so the phone stores it once and downloads it twice only with nothing kept),
  Blaze 37, John 33, island 12, code 1.3, breathing 0.8. AT THE FIRST PICTURE: graphics chip 317 MB (his phone's line
  said 311-328), page about 710 (Chrome: buffers 603 + JS 106). After a clean-up the page's buffers are 491 MB: Blaze's
  LIVE BODY 213 (all builder internals: her 43 body shapes as floats, its build fields, fabric and fit data), Blaze's
  fast body 137 (70 of it her 43 shapes, packed Int16, kept to follow the builder's weights: HER SHAPES ARE HELD TWICE),
  John 56, three.js's copies 34 (morph textures' data 15.5), breathing decoded 14.4, island 12. ON THE CHIP: both looks'
  packed pictures 99, the island SKY 59 (three.js turns an equirect background into a 1024 cube and keeps six depth
  buffers), shadow map 32, coast mask 21, ground/river/tree pictures about 45, buffers 30.
  TRADDOMIUM'S SPLIT (its docs/PERFORMANCE.md, sea/OceanView.ts, world/sea/swell.ts, assets/textureQuality.ts,
  detailQuality.ts): ONE formula (the swell) that the graphics chip evaluates per vertex every frame and the processor
  only at the few points gameplay asks; and TWO separate ladders, TEXTURES (memory: a cliff, the tab is killed) and
  DETAIL (vertices a frame: a slope), each texture rung a quarter of the one above, Ultra never offered on a phone.
  STEP 1, SAME LOOK, LESS MEMORY (this version): the sky drawn straight from its picture (`world/island/skyPicture.ts`,
  a camera-turned box reading the picture per pixel, seam-free mip steps; PIXEL-IDENTICAL to the cube, compared),
  the coast mask sent as one channel (ocean.ts `RedFormat`: the shader reads .r), John keeps only the level he wears
  (fastHeroine.ts `oneLevel`: his 100 % was built as he was made and kept for nothing). Graphics est. 317 -> 252 MB;
  page buffers after clean-up 491 -> 467 MB. NEXT (his call): step 2 a TEXTURES setting separate from Detail with phone
  rungs (her skin-depth picture to 2048 first); step 3 HER LIVE BODY (TRADDOMIUM: keep the formula, not the whole body;
  Joshua's idea from Anthill Airways: Live / Frozen / Auto, frozen between changes of her belly).
- v0.2.148: TURN FIRST, THEN LOAD, AND THE TEXTURE SETTINGS (Joshua, 2026-11-22: "when I start almost always in
  portrait... when I rotate to landscape, that's when the errors usually occur... it's almost always switching
  orientation... force the turn, once turned in landscape, then it starts everything"; then the TRADDOMIUM-style
  texture ladder, his numbers). TURNING: (1) a phone opened upright downloads and builds NOTHING until it is on its
  side and its size has held 0.5 s (orientation.ts `whenOnItsSide`; the cover says "Turn your phone on its side to
  start"; the wait is not loading time: loadMeter.ts `startLoadMeter(kind, heldSeconds)`); (2) turned upright while
  loading, downloading goes on but the picture is got ready and drawn only once it is on its side again (meter
  `hold`/`release`, the step "Turn your phone on its side to carry on"); (3) upright mid-play nothing is drawn but the
  pause's still (pauseMenu `wantsPicture` already said no upright); (4) ONE RE-FIT A TURN: a new size is passed on
  only once it has held 300 ms (orientation.ts `SETTLE_MS`; it was up to five), and fit() rebuilds the drawing surface
  only if its size or sharpness really changed, ONCE (three.js's setPixelRatio sets the size itself: every re-fit had
  rebuilt it twice; now `setDrawingBufferSize`). Measured: upright and back to the same size rebuilds nothing;
  (5) the start log writes 'turned upright' / 'turned on its side', and its trimming never drops the 30 s mark.
  TEXTURES (`core/textureSizes.ts`): Settings -> HEROINE -> Character textures and WORLD -> World textures, the largest
  side on the graphics chip, 256 / 512 / 1024 / 2048 (+ 4096 on a computer only); PHONE 1024 characters (first or third
  person alike, his call) and 512 world; a computer 4096 and 2048 (as before). CHARACTER: her and John's packed pictures
  (packedPictures.ts `loadPackedSized`: the .ktx2's larger levels simply not sent), the WebP fallback and piece pictures
  (bakedLook.ts), her SKIN DEPTH AT THE SAME SIZE (his: "Keep skin depth the same as the texture"), hair (fastHair.ts
  `sizeHairPicture`, his "1024 to match"). WORLD: the island's ground, riverbed, tree photo and bark pictures, her suit's
  fabric tiles and the skin's pore tile (`sizedPicture`: decoded straight to size with createImageBitmap's resize,
  straight alpha). FIXED (his confirmation): the sky 2048 x 1024, the coast mask 2048 R8, the water's ripple 512; the
  SHADOW MAP follows world, 1024 at 512 and under, 2048 above (main.ts `shadowSizeFor`). Both CHANGE WHILE PLAYING:
  every picture of that kind made again from its file, one at a time, into the same texture (`keepSized`,
  `setTextureCaps`; tested: 7 of hers in 42 s in the software test browser, no errors). Full readout:
  `textures 1024 / 512`. MEASURED (built game, phone settings, island, both): graphics est. 252 -> 110 MB; a computer
  202 MB. Pictured at 4096/2048 against 1024/512: the same from her usual view, a touch softer close up.
- v0.2.149 (2026-11-22; pushed once her shoulder was fixed, Joshua: "Can you fix the shoulder then push?"). (1) THE ALL-FOURS CAMERA (Joshua: "on all 4 looking
  down the camera was switching between two views and was flashing a lot like it was fighting with something"): first
  person, past straight down (on all fours her reach is 142 degrees down, crouched 91), the camera swapped between two
  mirror views every frame. Her AIM was the cause: first person she is always given the crosshair's point
  (main.ts step 4, guns drawn or not) and her upper body turns up to 30 degrees toward it (aimArms.ts `apply`); past
  straight down that point is just behind her chest, so it fell left, she turned left, her head and the camera with her,
  the point fell right, she turned right. Now her upper body does not turn toward the aim while she is down
  (`ArmAim.torsoShare`, fastHeroine.ts: `upright`; her arms still aim), and a point BEHIND her turns her less and less,
  none straight behind. Measured on all fours at 80-142 degrees down and crouched to its limit: the same view every
  frame. (2) THE MAP IN THE START LOG, AND A COUNT OF STARTS (startupLog.ts `startCountText`, splash.ts
  `showStartCount`): each start writes down its map, and the splash shows, for this version, how many starts on each
  map reached 30 s ("Starts on v0.2.149 that reached 30 s: town 3 of 3 · island 1 of 4"); the amber line names the
  map. (Briefly the town was made the starting map for the test; Joshua: "Keep the island", he switches in Settings.)
  WHY: on v0.2.148 the island kept closing at "Drawing the first picture…" (~11 MB graphics est.) and "frame 1", while
  the TOWN started three times in a row with both characters. Measured: 11 MB on the graphics chip before the first
  picture, 97 MB after it; the island's 9 tiles all start loading at once (tileStreamer.ts, no limit), its ground and
  tree pictures each with Promise.all. THE PLAN, and the story (provisional), are in `docs/plan/MOTHERLANDS_PLAN.md`
  (Joshua's handoff of 2026-11-22, kept up to date): next, v0.2.150, the island started gently (a warm-up sending
  everything up before the first picture, her tile first, the rest one at a time after play begins, a Rivers & lakes
  switch). (3) HER SHOULDERS AT 60 % NEAR THE CAMERA (Joshua, John's view of her at 0.9 m, 30 %: "her shoulder is
  missing that detail again"; "we had to adjust her details before on her shoulder"): rendered in the lab at 0.9 m
  (Shadow Operative, 30 %), her shoulder band at 30 % still made the top of each shoulder one flat slab with a hard
  corner and the collar's edge jagged, with her pictures at 1024 and at 4096 alike (her shape, not her pictures). 60 %
  and 100 % were both round, smooth at the collar, her collarbones showing, and looked the same; 60 % is 8,600
  triangles more than 30 % (100 % 17,000). So in her SHARP set (within SHARP_WITHIN) the band is kept at 60 %
  (fastHeroine.ts `SHOULDERS_NEAR_DETAIL`); far off, her plain set, 30 % as before (`SHOULDERS_DETAIL`). Round at 1 %
  near too (112,247 triangles in all). The lab's `?shoulders=` sets it to compare.
- v0.2.150: THE ISLAND IN 16 x 16 TILES, HER TILE FIRST, THE REST IN PLAY (Joshua, 2026-11-22: "instead of a 8x8 grid,
  we turn it into a 16x16 grid with still the closest 9 smaller grids with the players grid always in the middle";
  "make the current location island tile load first and the rest actually in the game not before"; the camera's far
  distance left at 20 km, his "skip the camera"). (1) THE TILES: `scripts/make_island_tiles16.py` cuts each of Beyond
  Extinction's 513 x 513 tiles (7 km; never edited) into its four 257 x 257 quarters (3.5 km; the middle row and column
  shared, as neighbouring tiles share their edges): `public/island/kauai/height16/A1..P16.png` and `manifest16.json`,
  256 files, 24.8 MB, every pixel checked against its source (no new detail: the same heights, ChatGPT's point too).
  The 3 x 3 round her is now 10.5 x 10.5 km, a quarter of the 21 km. The grid's size is read from the manifest
  everywhere it was 8 or 7000: tileStreamer.ts (`across`, `tileSize`, `mid`), carve.ts (`col * S - HALF_WORLD`), the
  far island's cut-out (groundPaint.ts `uTiles`, `uTileM`; farIsland.ts takes a `FarCutout`), hydro.ts. Fine grid on
  her own tile and any within 500 m (`FINE_WITHIN`, was 1.5 km): 192 squares of 18 m on a phone, the rest 96 of 36 m
  (the old fine grid's squares). (2) HER TILE FIRST: before play `ready` waits for the tile under her only; main.ts
  `beginPlaying` calls `island.startStreaming()`, and the other 8 come one at a time, nearest first, each started
  `TILE_GAP` 400 ms after the last was built (tileStreamer.ts `queue`, `pump`); the ground pictures load one at a time
  (groundPaint.ts), the forest only once all 9 are in (trees.ts `begin`; its six photos one at a time), the water from
  play on. (3) THE WATER BY THE NEW TILES (hydro.ts): every river run split where it passes into another tile
  (`splitByTile`: a piece keeps the segment that crosses the seam and ends at the first point past it, where the next
  begins, as Beyond Extinction's runs join at its 7 km seams, so the joins and the white water over steep seams work
  at the new seams too); a chunk's water is built once every tile its rivers (and the points borrowed across each join)
  reach is in (`needs`; the 4-neighbours rule would have left water only on the tile she stood on), AT MOST ONE CHUNK A
  FRAME; chunks reject by their own bounds. MEASURED on the built game: before play only O9 (hers) fetched; after,
  N9 (where she faces, 290 m off), O8, N8, O10... one at a time; her tile's river built once N9 was in; all 9, then
  the trees (about 1,000 in 47 draws); no errors. Seams: two fine tiles meet within 2 mm; a fine and a coarse one differ
  by up to 18 cm on steep ground (the coarse edge is straighter), hidden by every tile's hanging skirt, and a neighbour
  is fine before she is within 500 m of it. Graphics est. at the first picture 11 MB, after it 89 (was 97): the
  characters still go up in that one frame (the plan's warm-up, not yet built).
- v0.2.151: ONE HEAVY STEP AT A TIME, A PAUSE BEFORE EACH (Joshua, 2026-11-22, after v0.2.150's TOWN also failed 5
  starts in a row, then ran on the island: "keep both characters together, don't split and will leave live alone since
  it does work… the issue is probably maybe an overlap of reading the files it is bottlenecking the system… split up
  the loading process like (Light>Heavy>Light>Heavy, etc…) with maybe a 1s break between loading"). His start log: 3
  of the 5 town starts closed at "Loading John: unpacking his body…" (9-10 s in, 87 MB downloaded, ~17 MB graphics),
  one at frame 1, one 5 s into play: the phone's memory, as the downloads were done (35-40 MB/s: its own offline
  copy). `core/loadPace.ts` `loadBreak` (LOAD_BREAK_MS 1000, then two frames); main.ts `pauseBefore(what)`, a step of
  its own on the splash and in the start log ("A short pause before John…"): before Blaze, her live body, John,
  getting the picture ready and the first picture. NOTHING OVERLAPS: each character's body file, then a pause, then
  her pictures (fastHeroine.ts; they were fetched and unpacked TOGETHER with the body file), each picture one at a
  time (bakedLook.ts; were Promise.all), the hair's two files one after the other; the island's own pictures in its
  step (ocean.ts `ready`: coast mask then ripples; the sky waited for), the water's pictures only once she plays, one
  at a time (hydro.ts `loadPictures`). Measured (built game, island and town): every file in order, no errors; about
  6 s more to the first picture (36 s against 30 in the software test browser); the splash's time left learns the
  pauses after the first start that gets all the way through. Not done: a picture warm-up before the first frame
  (measured: the pictures are already up by then; the first frame adds about 33 MB of mesh data and three 4 MB shape
  tables). Her live body's own loading is the builder's (Char_B, not edited): its four pictures still come together.
- v0.2.152: A START LEFT ON PURPOSE IS NOT A CRASH (Joshua, 2026-11-22: v0.2.151 ran with no crash on his iPhone,
  island -> town -> swap -> island, but the splash said "island 0 of 1 · town 0 of 1" and showed his own map changes in
  amber, "closed after: 5 s · 23.2 s in": a start counted as good only at 30 s of play, and he changed map sooner).
  startupLog.ts `leftOnPurpose`, on the page's "pagehide" (the game's own restart: a map change, Settings, start fresh;
  or the player closing it): the log is marked `left`; a start that had reached play counts as one WITHOUT A CRASH, one
  left while still loading is not counted at all; neither is shown in amber. An iPhone closing a page for its memory
  sends no pagehide, so that is still told. The splash: "Starts on v0.2.152 without a crash: town 1 of 1". Tested on
  the built game: left 3 s into play, then while loading Blaze: "town 1 of 1", no amber line.
- v0.2.153: THE PROLOGUE, SCENE 1, "BENEATH THE ISLAND" (Joshua, 2026-11-22: v0.2.151/152 ran with no crashes, "I
  think we finally found our issues"; then his opening demo, Draft 1, `Motherlands_Opening_Demo_Draft_1.docx`, kept
  outside the repo and written into `docs/plan/MOTHERLANDS_PLAN.md` section 5, "The opening demo"; "Yeah!" to building
  it as a BLOCKOUT first: plain shapes, real light, text subtitles, every objective working; art later). Settings ->
  WORLD -> Map -> Prologue (`?map=prologue`; the island stays the default). ITS OWN SMALL SCENE: only John is made (the
  first and only body, his fixed detail; no Blaze, no live body, no island, town, table, bars or door, no breathing
  files): the lightest start yet, playing at 10 s in the test browser (36 s on the island). THE PASSAGE
  (`world/prologue/tunnel.ts`, all in code, nothing downloaded): about 100 m winding (PATH), arches of rough faceted
  stone in strata (pushed only OUTWARD by noise, so the smooth arch is what stops him: `walls`), roots from the roof,
  the dead-end rock behind him, and at the far end a narrow gap glowing the chamber's moving blue; three panels of
  carved symbols to SCAN (`markingA` needed, B and C to find) and six only seen, the symbols drawn from numbers
  (`story/glyphs.ts`: the same seed, the same symbol, on the wall and on the scanner; a seed's hundreds its outer
  shape, so symbols "repeat but not identical"). The camera never goes into the rock (cameraRig.ts `keepClear`, the
  passage's `keepClear`). HIS FLASHLIGHT (`world/prologue/flashlight.ts`), done AS BEYOND EXTINCTION'S TypeScript
  version does Sarah's in the lab's power outage (Joshua: "Check Beyond Extinction... the flashing beam during the
  power outage"; "Look at the TypeScript version"; its `PrologueCafeteriaScene.ts`): one spot light made at the start
  and never hidden (strength 0 when off: no shader rebuild), NO SHADOWS from it (mine first started at his eyes with
  shadows, and his own head left the passage black), from the CAMERA in first person and from his HEAD in third, along
  where the camera looks (since v0.2.164 from the LENS of the lamp in his hand, at the spot his eyes look at); BE's colour, cone (pi/7), soft edge (0.35) and fall-off (decay 1), and BE's tone mapping
  (ACES filmic, exposure 1.15), the prologue only. It DIMS NEAR ROCK (`rayLength`: full from 25 m, in step nearer),
  or a wall two metres off was a white disc. 🔦 LIGHT on the rail (hud.ts `setLight`, where HOLSTER is; Edit controls).
  THE STORY (`story/storyDirector.ts`): a chapter is a SCRIPT of awaits that reads like the draft
  (`story/chapters/johnPrologue.ts`, the draft's own lines), run on the game's clock (paused, it waits); the scanner
  (the prompt bubble says SCAN near a scannable marking he looks at; 2.4 s reading, the panel glowing teal; then the
  A.R.C.H. display: the symbols, known in teal with numbers, unknown "?", and what it found), the camera's shake.
  On screen (`ui/storyOverlay.ts`): the black, the typed time card (DAY 9 | 07:42 | A.R.C.H. EXPEDITION SITE),
  subtitles low right of the CAMERA stick (RADIO lines in teal italics), the objective right of the vitals card with
  its line, hints, the scanner, and the END CARD (Play again / Keep exploring): Scene 2 is the next version. Its sounds
  are made in code (`world/prologue/caveSounds.ts`: drips with an echo, radio crackle and hiss, the rumble and grit,
  the scanner's chirps, the switch). The HUD in story mode (hud.ts `setStoryMode`): no FIRE, gun buttons or rounds.
  Tested on the built game (scripted, the story's clock sped up for the test only, `story.timeScale`): the opening, first
  person, the wall's lines, SCAN, the display, the vibration, the end card, no errors; the town and island unchanged.
- v0.2.154: THE WAY TO THE OBJECTIVE, AND THE STORY'S SCREEN OUT OF THE WAY (Joshua, 2026-11-22, after playing
  v0.2.153 on his iPhone: 60 FPS, no crash; "the UI does kind of get in the way… and also a big one is ground arrows or
  something to tell you which way towards your objective like maybe a little compass 🧭 or mini map… can look at how
  TypeScript Beyond Extinction did it"). Beyond Extinction (`CAPFlyingFun/Beyond-Extinction`, artifacts/beyond-extinction)
  guides with a chip over the objective that pins to the screen's edge as an arrow (engine/HudMarker.ts), a ring and
  icon on the objective (ObjectiveHighlight.ts) and a blueprint minimap (Minimap.ts). In a winding passage a straight
  arrow points into rock, so: (1) ARROWS ON THE FLOOR (`world/prologue/groundArrows.ts`): four faint teal chevrons
  2.2-7.3 m ahead along the passage toward the objective (back the way he came if it is behind), a ripple running
  ahead; gone within 3 m of it and while the story holds him. (2) THE MINIMAP AND COMPASS (`ui/miniMap.ts`, after BE's
  Minimap.ts): small and round, top right beside the rail, around John and TURNED WITH THE VIEW, an N on its rim, the
  passage, the markings (teal, grey once scanned), the objective a pulsing gold dot or a gold ARROW ON THE RIM; tapped,
  the whole passage north up (BE's letterbox fit), tapped again small. (3) THE DISTANCE on the objective ("OBJECTIVE ·
  76 m", metres along the passage). The story sets the place (`StoryDirector.setWaypoint`: the gap; the first wall
  while it is to be scanned). THE SCREEN: the objective smaller; the scanner's display now OVER HER VITALS CARD, top
  left (in the middle it covered the view and CROUCH and PRONE were drawn over it), closing by itself after 9 s; it,
  the end card and the minimap are in the story's TOP layer, put after the controls (`StoryOverlay.top`, `liftAbove`),
  so no button is drawn over them; the subtitles stay under the controls. The passage gives `sOf`, `pointAt` and
  `outline` for them. Tested on the built game at 932 x 430: the arrows, the map small and big, the distance, the
  display top left, first person, no errors.
- v0.2.155: THE BASICS ON THE VITALS CARD, BATHROOM TIMES, AND THE POP-UP TOILET (Joshua, 2026-11-22: "keep the
  basics, and hide the rest or have the rest optional information to display"; "food ... (make it 12s), and the water
  💧 quicker at 5s"; heart rate "not really needed" under basics; "12s for both"; then "a procedural toilet 🚽 that pops
  up just behind where either one are standing, and then can test the sitting pose... Don't need any animations right
  now except getting up and down"; both in one push). (1) Settings -> HUD -> VITALS SHOWN (`gdm.vitalsShown`,
  `?vitals_shown=`, live; vitalsPanel.ts `setShown`): BASICS, the default, only ⛑️ health, 💧 water, 🍽️ food, ⚡️ stamina
  (an urgent one still swaps into the four while urgent: the 🚽 from 85% takes stamina's place); in either layout (the
  gauges' four round ones); no heart rate, breathing or speed; the chips as before. ALL: the card as it was.
  (2) A VISIT (heroineVitals.ts `bathroomVisit`, `BATHROOM_VISIT`): 12 s once her rectum is at its urge (the builder's
  RECTUM.urgeMl 150 mL), bowels and bladder both emptied (one 12 s visit, not 12 + 5); 5 s for her bladder only, her
  rectum left (`relieve(bowels)`). Both characters, the brain's own visits and "must go now". Test: FOOD & DRINK -> Need
  to go #2 (rectum 200 mL). (3) THE POP-UP TOILET (`world/toilet.ts` `PopUpToilet`, one in each character's kit): white,
  made in code (a lathe bowl with water, the deck, the tank with its lid and a chrome lever on its side, a rounded seat
  ring and the lid up against the tank); the 🚽 GROWS IT IN (0.3 s) behind whoever goes, its seat's middle under where
  their hips come to rest, its top at THEIR seat height; it SHRINKS AWAY once they are up. No room there (in water; the
  ground 10 cm higher or lower; a wall, a building, the dome, a tree trunk or the tunnel's rock in the way, tested with the
  walls that stop walking, main.ts `toiletFits`; the other character there) and they squat as before.
  (4) SITTING DOWN AND GETTING UP (`heroine/fast/sitPose.ts`), AFTER HIS REFERENCE DIAGRAM (Joshua: a sit-to-stand
  figure, "works the same in reverse"; "make the first part 1s long... increase it to 3s total"; "make sure the feet are
  0.6m apart"; the feet drawn back "add now"; "fix his hands as well"): THE BUILDER'S OWN SIT (humanSeated.ts
  `poseSeated` 'sit', the PREGNANT posture SETTLED, as her room sits her v2 body: knees parting round a bigger belly,
  hands resting on her thighs; JOHN the same sit with no belly: the builder's plain sit held his hands out in front of
  him as at a desk) laid over her by how far down her hips are. SITTING DOWN, 3 s (`SIT`, `sitPhase`): 0-0.6 s her feet
  STEP APART, left then right, to 0.6 m middle to middle (`SIT.feetApart`); 0.2-2 s her hips go down and back onto the
  seat, her body LEANING FORWARD AT HER HIPS as they go (most, 40 degrees, as they reach the seat; `atHips` 0.7 of it
  her pelvis tipped about her hip joints with her thighs turned back so her legs stay, a little in her lower back and
  chest, her head turned back up by 0.6 of it), her feet DRAWN BACK under her knees (`SIT.tuck` 0.12 m); 2-3 s she sits
  back upright and her feet slide forward to rest. GETTING UP is the same backwards: 1 s leaning forward with her feet
  drawn back, 2 s rising, her feet stepping back together at the end. Her FEET SYSTEM does the moving (footGround.ts
  `seat`, `seatSpread`, `seatLift`, `seatTuck`, `seatAhead`): she is lowered as far as the pose lifts her ankles and
  moved BACK as far as it swings them forward less the tuck (`fit.position.z`); her feet are held from the spots they
  stood on (stepped out, slid forward), no steps of their own while she sits. WHERE THE SEAT GOES (`seatFor`,
  `seatShape`): the same sit worked out on her bind (`posedJoints`), her standing ankle height, less `SIT.pad` 0.1 m of
  flesh under her hips, the tuck nearer. Seated, she faces the toilet and her head alone looks round (as at the table:
  bodyTurn `hold` + `grip`). A visit takes 3 + 5 or 12 + 3 s. MEASURED and pictured from the side at each stage, as
  his diagram, and from the front: see the commit. Her clothes stay on (only the pose for now).
  LATER (Joshua): real toilets in the world that the brain and the player go to (routines.ts already has a bathroom
  place).
- v0.2.156: HER LOOKS AND HANDS WHILE SHE SITS (Joshua, 2026-11-22, planned with him step by step, Blaze looking right
  as his example: "toilet 🚽 pops up, she looks down and to the right looking at the toilet while feet stay locked
  looking until seated completely... before she gets up, she looks down all the way, holds and then her head lifts up as
  she gets up"; "2.5s prior"; "make the hand stabilizing the direction she is looking"; "Getting up, she should randomly
  place any hand on the seat next to her hip"; the hand on her thigh and the idle glances were my ideas, his "I like
  all"; sounds held off). `heroine/fast/sitPose.ts` `SIT_LOOK`, `SIT_HANDS`; fastHeroine.ts `sitHands`, the sit looks
  beside the kick look. SITTING DOWN she glances over one shoulder, LEFT OR RIGHT AT RANDOM, and down at the seat (95
  degrees round from her body's way, her chest twisting 15 of it, over the first 0.5 s; tipped at the seat's top, so her
  head follows it down), her body and feet square; held until her hips land (2 s), back to ahead as she sits back
  upright. THE HAND ON THAT SIDE goes to the seat's edge beside her hip from 0.8 s to 2.3 s (`seatOut` 0.215 m: the seat
  is narrower than her hips and thighs, so its outer edge beside her thigh). SEATED she looks ahead, hands on her thighs
  (the settled sit); on a visit with 5 s or more before her bow (the 12 s one) ONE OR TWO IDLE GLANCES (`spots`: aside,
  further aside and down, her belly, a little up), each gliding 0.8 s, held 1.2-2 s. 2.5 S BEFORE SHE GETS UP her head
  BOWS all the way down (her neck's 75 degrees from her torso, over 0.6 s), held while she leans forward and lifted with
  her hips as she rises. GETTING UP a RANDOM HAND goes to the seat beside its hip (until 1.5 s of the 3 are left: her
  hips a few cm up) and the other presses on the top of its thigh (until halfway, 1 s left). A hand with a gun in it is
  left alone; and the 🚽 now goes as "must go now" does (main.ts `onBathroom` sets `mustGoNow`: her guns holstered
  first, a bar or the door let go). A hand going to the seat or her thigh never makes her lean in for it (`stillShort`).
  FIRST PERSON the view is her head, so it does all of this; turning the view frees her head until she is up
  (`freeLook`, `sitLook`), the view going on from her head's way left and right too (main.ts sets `rig.yaw`). John the
  same.
- v0.2.157: A LOST FINGER NO LONGER TURNS DRAGS INTO ZOOM (Joshua, 2026-11-22, his screenshot in SIDE L: "instead of
  the half of the screen panning the camera around like normal, the different directions suddenly were zoom in and
  out... I am not sure how it happened"). `input/controls.ts` keeps the fingers on the view (`pointers`); a finger
  whose lifting never reached it (a touch cut off: an overlay opened mid-drag, the phone took the gesture) stayed in the
  list for good, so every later one-finger drag was the second finger of a pinch, and moving toward or away from where
  the lost one was zoomed (only a reload cleared it). Now: the first finger of a new touch (`isPrimary`: no other finger
  anywhere on the screen, sticks and buttons too) lets any finger still in the list go; a finger that loses its hold on
  the view (`lostpointercapture`) or is lifted anywhere on the page (window `pointerup`/`pointercancel`) is let go.
  Tested on the built game: a lost finger, then a new drag turns the view (no zoom), nothing left in the list; a real
  two-finger pinch still zooms.
- v0.2.158: MARY "BLAZE" FISHER AND JOHN "SPARKS" FISHER (SPARKS, with the s: Joshua, 2026-11-28), THEIR FACES (Joshua, 2026-11-22, with ChatGPT's reference
  portraits and sheet, kept OUT of the repo: Mary 30, auburn hair loosely tied back, hazel-green eyes, freckles; John
  32, bald, blue-gray eyes, strong brows, light stubble). BLAZE IS MARY: `looks/maryHead.ts` `MARY_HEAD` (the builder's
  WAVY LOW PONYTAIL in auburn #4e2716 at 0.6 length, her own hazel eyes, auburn-brown brows, her lips' own tint) and
  `asMary`, which looks/index.ts puts EVERY look on her body through (`SAVED_LOOKS` keep each export's head as saved;
  `LOOKS` are Mary). JOHN: `looks/johnHead.ts` (no hair, the builder's STUBBLE at 0.45, blue-gray eyes, near-black
  brows). THE FACE SLIDERS WERE MEASURED, not guessed: the references and the game's heads, same lens, with OpenCV's 68
  face landmarks (lengths as shares of the distance between the eyes' middles), the profiles and ears by hand on
  gridded near-flat renders; four bakes, measured each time (the numbers and why: the two head files). PAST THE
  SLIDERS' ENDS: the builder holds a face slider to -1..+1 (headLook.ts `normaliseHead`), but each is a straight line
  through 0, so `bake/faceBeyond.ts` lays the rest on the captured shape with the builder's own `faceFieldOn` (held to
  ±2). Joshua: "the eyes looked a little warped and skewed": eye size and tilt past -1 bent her lids (now inside -1),
  and the room's eyes WANDER, so a bake caught them looking two ways. NOW EVERY BAKE holds the eyes straight ahead and
  the mouth shut, and a look's `bakedFace.upperLids` lowers the builder's own upper lid over the eyes (Mary 0.15, John
  0.2: the relaxed eyes of the references), the bake's copy of the material getting its own face uniforms
  (skinnedUvBake.ts; the room is untouched). Brows past -1 are kept (Mary -1.6, John -1.4; John's -2 went wavy).
  FRECKLES AND ROSY CHEEKS: the builder has none, so `bake/skinMarks.ts` paints them into the baked skin picture
  (`look.skinMarks`, Mary's `MARY_SKIN_MARKS`): placed by the face layer's own sculpt coordinates (`vFaceF`), so they
  ride her skin and keep off her eyes, brows and lips; thickest over her nose and upper cheeks; 0.8-1.8 mm; a seed, the
  same freckles every bake; nothing in play. RE-BAKED SO FAR (Joshua: "just do two... later we can redo the rest
  correctly", waiting on the builder's next features): JOHN, the PINK AND BLACK TWO-PIECE and the SHADOW OPERATIVE; her
  other outfits keep their old heads (braid, blue eyes) until they are baked again, and pick up Mary's head then. Her
  hair file is shipped (`models/hair/wavy-ponytail.glb`, light too, `charb-files.json`): 29,764 triangles (the ponytail
  28,020, the braid 24,654), 1.36 MB once; John bald is 27,886 fewer. Still not matched (told Joshua; his builder
  prompt): freckles, two-tone irises, brow shapes, deeper face realism and a per-character skin overlay in the builder;
  her ears stand out less than the reference's (no slider turns an ear out); both mouths 15-20% narrow, her chin short,
  both jaws narrow (left as they were).
- v0.2.159: MARY'S THREE CATSUITS, M1-M3 (Joshua, 2026-11-22, ChatGPT's board of Mary's and John's suits,
  `docs/reference/outfits/mary-john-catsuits-m1-m3-j1-j3.jpg`, compressed, with the casual board
  `mary-john-casual-options-m1-m6-j1-j6.jpg` and his plain catsuit's screenshot, saved at his word: "can save to your
  work Branch for later"; "starting with the 3 images in the first image, once I approve those, can move to the
  other's"). `looks/marySuits.ts`: ALL PAINT, nothing new in 3D. Layer 1 HIS PLAIN CATSUIT EXACTLY AS SAVED (his
  export of 2026-11-23, `docs/reference/characters/character-blaze-plain-catsuit-2026-11-23.json`: the builder's Full
  bodysuit, mock collar 1.1, black athletic knit; the catsuits' `EXPORT_BODY`), layer 2 the gap under its collar
  filled (`fillCleavage(1.1, 0.55)`: from the usual 0.7 a slit of skin showed under her cleavage), layers 3-4 painted
  by code in the smooth Flat cloth: SHOULDER CAPS (her shoulder tops on her trunk, measured in DEGREES: near her neck
  her trunk is narrow, a width in lengths ran right across her chest), a SIDE BAND curving in at her waist
  (`band`, a stripe whose width changes), stripes down her arms and legs, wrist CUFFS, a RING round each knee
  (`kneeRing`). M1 A.R.C.H. RESEARCH SUIT `maryResearchSuit` teal with white stripes beside it; M2 SUBTERRANEAN EXPLORER
  `maryExplorerSuit` orange, broad bands, bold knee rings; M3 STEALTH OPERATIVE `maryStealthSuit` thin red lines. Gear
  (`looks/gear.ts` `marySuitGear`): a near-black belt with the suit's colour on its fittings, holsters and pouches, guns
  glowing it, LOW boots (`bootTop` 0.7) with it round their tops; the cloth satin-glossy (0.46; 0.34 read as latex).
  Settings -> Outfit, with thumbnails; worn as Mary (her head and freckles). Checked: front, three-quarter, side and
  back against the board; a 0% and a 200% belly (the paint stretches with her: at 200% M2's waist band is a broad patch
  on the side of her belly, as baked paint is); the built game in M1 (packed BC7, no errors). Left for later: the
  A.R.C.H. emblem on the chest (a small painted shape comes out ragged), the board's slimmer ankle boots. MARY'S
  CASUAL SET came next, as Joshua's own six (v0.2.161).
- v0.2.160: THE SIDE BANDS DRAWN LIVE, BUILDER v0.9.73, THE NEW FACES, EVERY OUTFIT RE-BAKED, KICKS IN THREE STATES
  (Joshua, 2026-11-23). (1) THE SIDE BANDS (his: "the stripes on the side changed with the larger belly. Can we keep it
  consistent?", "I don't mind if it goes with the belly, just need to make sure the width is the same regardless of belly
  size"; then his screenshot at a big belly, the band's edge ragged on the phone's 1024 picture). `heroine/liveBand.ts`:
  a look's LIVE BAND (HeroineLook `liveBand`; Mary's three suits' side bands) is LEFT OUT OF HER PICTURE by the bake
  (builderRoom.ts `leaveOutLiveBand`) and drawn by her skin's shader (outfitMaterial.ts `BAND_GLSL`): the bake writes,
  for each point near it, how far from its middle line it is and half its width there (`band.bin`, about 110 KB,
  look.json `files.band`, `band.colour`: the Flat cloth's tint, which a Flat cloth bakes as exactly); the game smooths
  that distance over her skin as she loads (`smoothBand`, 48 passes, about 2 cm: her skin is measured point by point and
  it wobbled), and works out on the CPU, as her shape changes, how much her skin round her has STRETCHED at each point
  since the bake (shapedBody.ts `measureBandStretch`, the level direction on each triangle as baked against now, 24
  passes of smoothing); the shader draws the band where |distance| x stretch is under half its width, its edge over one
  pixel. So the band stays on the same skin (it moves with her belly) but keeps its WIDTH at any belly, 0 to 200%, and
  its edge is sharp at any texture size. Points on a SEAM of her texture layout are two points in one place: anything
  smoothed over her triangles treats them as one (`samePlace`), or the band cracked along every seam. TRIED AND DROPPED,
  each pictured: the stretch worked out in the shader per triangle (from the slope of the band's distance: it turns 5
  degrees from one triangle to the next, 25 at the 90th of a hundred: orange flecks; from the level direction: smooth but
  it jumps at every triangle edge: a notched edge). A thin line down the front of her belly where the written points
  meet the far ones (the distance jumps from -0.15 to +0.25 through 0): points over 6 cm outside the band's edge get a
  width of 0 (`BAND_EDGE_ROOM`). On the builder's own body (Body: Visual) the band is still paint in its layer
  (`paintedBand`). MEASURED, M2 three-quarter and side at 50, 100, 150, 200%: the same width throughout, the edges smooth
  but for a wobble of about 2 mm close up at 100%. Before, at 200% the band was twice as wide with stepped edges.
  (2) BUILDER v0.9.73 (see THE BUILDER above). (3) THE NEW FACES with its features, the numbers its agent pictured them
  with (looks/maryHead.ts, johnHead.ts): MARY green-hazel eyes #6c7a42 with a gold ring #bf8f45, brows arched +0.4, the
  BUILDER'S freckles (85 %, size 0.3, nose, cheeks and shoulders, never over her paint; the game's own painted freckles
  dropped, its rosy cheeks kept), crease 0.6, smile lines 0.3, philtrum 0.5; JOHN a grey ring #8c9092 at 0.4 in his
  blue-gray, brows straight 0.8, thick +0.5, arch -0.2, DEEP-SET EYES 0.6 (a face slider), crease 0.5, smile lines 0.45,
  philtrum 0.4. Their measured face sliders are kept, and his stubble at 0.45 (its agent pictured 0.7; at 0.75 it drew a
  hard shadow in the game). (4) EVERY OUTFIT RE-BAKED on v0.9.73 (his standing rule), skin heights, packed pictures,
  thumbnails. (5) KICKS IN THREE STATES (Joshua: "Balanced... 50% kicks = reaction, 50% of reactions = look. Relaxed
  not doing anything: 100%, 75%. Busy doing something: 30%, 50%"): bellyTouch.ts `KICK_REACTION`, BellyTouch `mood`
  (FastHeroine `setKickMood`), told each frame by main.ts: BUSY firing or within 3 s of it, at the table, a bar or the
  door, holstering, drawing or reloading, or past a walk (pace over 1.5); RELAXED otherwise when still (under 0.1 m/s);
  BALANCED otherwise (a walk). The one standing by: busy as their kit is busy or their brain fires, relaxed with nowhere
  to walk, balanced walking. (The 35 % / 40 % before are gone.)
- v0.2.161: MARY'S SIX CASUAL OUTFITS, M1-M6, JOSHUA'S OWN (Joshua, 2026-11-23, after ChatGPT's casual board,
  `docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg`; my first three, the builder's tops tucked into
  low-rise leggings with the board's piping and stripes painted on, were stopped: "mine I believe are better then your
  when it comes to the shirt… Here are the 6 close outfits (M1-M6) based on what's in CCBS without any extra trim and
  stuff"; "It all works up to 200% belly, I tested in CCBS"). His export, saved as sent:
  `docs/reference/characters/character-mary-casual-m1-m6-2026-11-23.json`. `looks/casualSets.ts` `CASUAL_EXPORTS` is
  each save's clothes EXACTLY (the builder's leggings or shorts and top, his fabrics, colours and dials), on his plain
  catsuit export's body (`EXPORT_BODY`), worn as Mary: M1 `maryCasualTee` (a dark tee, blue bands, over-belly
  leggings), M2 `maryCasualTank` (burgundy tank), M3 `maryCasualHenley` (light gray henley, purple bands and ankle
  bands), M4 `maryCasualPolo` (dark polo, orange bands, over-belly shorts), M5 `maryCasualCrop` (dark 3/4-sleeve crop
  tee, white bands, her belly bare over under-belly leggings), M6 `maryCasualField` (olive crop tee). In Settings ->
  Outfit with thumbnails, after the catsuits. Gear `maryCasualGear(accent)`: the suits' near-black belt, holsters and
  guns in each outfit's trim colour, no boots (his sneakers). The shape helpers of Mary's suits moved, unchanged, to
  `looks/suitShapes.ts` (marySuits.ts imports them). WHAT THE GAME ADDS so they look as in the builder:
  (1) THE HIGH-NECKED TOPS (M1, M4, M5, M6): the gap under the neck at her cleavage FILLED in the top's own fabric
  (`fillCleavage`, layer 3) and the builder's cleavage strip left out (`noCleavageBridge`): baked, the strip drew a hole
  in the tee at her chest. The tank and henley are low enough that the builder lays none.
  (2) THE SHIRTS' HEM BAND (M1-M4): the builder hangs a painted shirt's level hem band round her hips (its DRAPE,
  tunicDrape.ts, `PAINTED_SHIRT_DRAPE = 'band'`: a sheet whose other parts are cut, `drapeCut` under 0.5, or faded,
  its colour's alpha, and laid under her skin). The bake keeps only its cut-kept, shown triangles (capturePieces.ts) and
  colours them from her shirt's own paint 3-8 cm above each point (`shirtColourFrom`, her baked picture, on her UNPOSED
  shape: on her posed skin in the room the nearest skin above the hem at her sides was her FINGERS, hanging there, and
  the band came out skin-coloured); the game draws it a hair over her skin (extraPieces.ts, polygonOffset -1/-4,
  merged with its like). (3) THE BAKE KEEPS ONLY WHAT THE ROOM DRAWS (capturePieces.ts, a piece's `drawRange`): the
  builder makes the drape with rows enough for its longest hem and draws only the rows it built; the bake kept them all,
  and the unbuilt rows, with no place and no bones, fell to her feet: a BLACK WEDGE from her hips to the floor between
  her legs. Now about 550 points, every one with bones. TRIED AND DROPPED (my own versions): raising a drawn top's
  `hemFront`/`hemBack` (only cuts its coverage: a ragged white strip), `neckFront` 1.04 on the tee for a collar (it
  widened the neck), `capOnTrunk` at 1.5 (stepped corners), a 7 mm painted zip (dashes); `noTunicDrape` is kept in
  HeroineLook, unused. CHECKED against his CCBS pictures (front, three-quarter, side, back), at 0 and 200% (the shirts'
  paint stretches over her belly, the crop tees leave it bare, nothing floats), and in the built game at 932 x 430.
- v0.2.162: THE CASUAL SIX'S TRIMS, AND M5/M6'S LEGGINGS FOLLOWING HER BELLY (Joshua, 2026-11-23). (1) TRIMS (his: "add
  the trimmings and stripes so that don't look boring and match the reference color styles"): `looks/casualSets.ts`,
  PAINTED BY CODE over his saves (nothing of his changed), each outfit's stripes in ITS OWN TRIM'S COLOUR with the
  board's grey and charcoal panels (`CASUAL_TRIMS`): M1 blue piping over the shoulders (`raglanSeams`), down each side
  (live) and each leg, a ring round each knee (blue, not the board's teal: his bands are blue); M2 charcoal side panels
  on the tank (live, under its armholes), grey curves down the front of each thigh and shin, a burgundy line down the
  outside; M3 violet shoulders and sleeves, charcoal side panels (live), a broad violet stripe down each leg to his
  ankle bands, grey curves; its raglan's FRONT SEAM IS MEASURED SIDEWAYS (`raglanClear`, how far out from her middle,
  14 cm at her armpit to 11 cm at her neck; Joshua: "remove that purple part along that neckline... the reference image
  doesn't have that stripe"): near the base of her neck her trunk is shallow, so its points are all far round from her
  front and a seam in degrees (56, then 72) left violet bars against his henley's low V's violet edging; now grey runs
  all round the V (a catsuit cap was tried: a ragged yoke line); M4 orange shoulders and sleeves, a broad side panel (live) carried down the
  shorts, a zip line down her front, her spine and shoulder blades piped; M5 white shoulders and sleeve stripes, cyan
  slashes on her thighs and shins; M6 grey side panels and sleeve stripes, charcoal knee pads and cargo pockets. A
  painted layer cannot see where a garment ends, so EVERY SHAPE IS KEPT INSIDE ITS GARMENT by his numbers on the
  builder's own measures (paintTemplates.ts: hems -0.1, crop hems 0.29, the tank's armhole 0.8, sleeves 0.32 / 0.3 /
  0.62, shorts 0.23). THE SHIRTS' HEM BAND takes a live side panel's colour where the panel reaches it
  (capturePieces.ts `shirtColourFrom` `liveBand`). (2) THE LIVE WAISTBAND (his: "adjust the start stats at 0% look and
  blend it with 200% so as the belly grows it leggings go below the belly like the belt", then his numbers set by hand
  in the builder at every 50%): `heroine/liveWaist.ts`, HeroineLook `liveWaist`, `UNDER_BELLY_WAIST` in casualSets.ts:
  WAISTBAND (FRONT) / HIPS & BACK RISE 0.13/0.37 at 0%, -0.03/0.33 at 50%, -0.06/0.30 at 100%, -0.04/0.27 at 150%,
  -0.05/0.24 at 200% (the side moves with the back, 0.175 under it, as the builder's dial does; bowl 0.7). A baked
  picture cannot move a waistband, so the bake draws the leggings 0.04 UNDER THE LEAST of his heights
  (`bakedWaist`), her skin above that line baked as skin, and writes for each point of the strip how far under each
  of his five lines and the baked one it is (`waist.bin`, 16-bit, about 11,000 points); her skin's shader blends the two
  lines either side of her belly (`waistWeights`, outfitMaterial.ts `WAIST_GLSL`, attributes `waistKeys`/`waistMore`)
  and draws the leggings' own colour and roughness as baked (look.json `waist`) under the blended line, down to 1.5 cm
  under the baked one; her skin depth and shine are off there (skinTexture.ts, skinShine.ts: `GDM_WAIST`). The lines are
  the BUILDER'S OWN (bottomCut.ts `waistLine`) on its own measures (bodyRegions.ts `mapBody`: round her on her body
  file's rest points, her joints as bound by its `readBindJoints`/`measureHuman`), EXCEPT the heights up her trunk,
  which are her shape's AS BAKED. TRIED AND DROPPED, each pictured: the stripes' own measure (5 cm under the builder's
  line at her front); the rest heights (an edge torn at the size of her triangles: her baked shape does not keep them
  evenly point to point); those smoothed (clean at 0%, wavy at 100%); her heights at each line's own belly (at 150 and
  200% the leggings rode up over her belly: Joshua, "too high and following the wrong line"). Points not written read
  as far over every line as the file holds, and the drawn edge is softened over no more than 1 cm (`WAIST_SOFTEST`): at
  first a triangle jumping to them drew a zig-zag line over the strip. A thin line over the edge at 50 and 100% was her
  stale SKIN HEIGHT picture (the old leggings' edge as a ridge): ALWAYS re-run make_skin_height.py after a re-bake.
  THE LEGGINGS ARE DRAWN ONLY OVER HER BARE SKIN AS BAKED (roughness under 0.7, `WAIST_BARE_BELOW`, the soft edges of
  cloth counted in): her top is a layer over them, and where his line is higher than her top's hem (M6's back at 0%,
  0.37 against the crop's 0.29) they were drawn over the bottom of her shirt (Joshua: "the bottom of the shirt was
  ragged"). From 1 cm over the baked line down they are drawn over cloth too (their own edging: the builder bakes a
  faint light line along it). NOT MATCHED YET (MATCHED in v0.2.163: the game's lines are the builder's hoop now): at 50
  and 100% the builder draws an under-belly waistband as a HOOP
  (bottomCut.ts `stayAt`, `swingOf`; fabricMaterial.ts: a band hinged at her back, swung down by how her front stands
  now, bridging under her belly in a U), the game its line along her skin (a point under her belly: Joshua, "too
  low/pointed"). Also seen, not ours: light specks along the crop tees' hem on bare skin (with skin depth off too).
  On the builder's own body (Body: Visual) the leggings are at the baked numbers. Joshua had the BUILDER'S agent
  make the under-belly leggings follow the belly slider by his settings (v0.9.74): `UNDER_BELLY_WAIST` is read from the
  builder since v0.2.163. LEFT FOR LATER: the crop tees' own hem is baked paint, and stretched over a
  belly of 100% and more its edge steps on the picture's pixels.
- v0.2.163: BUILDER v0.9.74, THE UNDER-BELLY WAISTBAND AS THE BUILDER'S HOOP, M3'S NECKLINE, AND A PAINTED SHIRT'S HEM AS A
  BAND (Joshua, 2026-11-23). (1) BUILDER v0.9.74 (see THE BUILDER above); EVERY OUTFIT RE-BAKED on it (his standing
  rule: all 29 looks, skin heights, packed pictures and all 180 thumbnails; the thumbnails before and after pictured, the
  same but for M1-M6). (2) M5/M6'S WAISTBAND IS THE BUILDER'S OWN:
  casualSets.ts `UNDER_BELLY_WAIST` is its `UNDER_BELLY_FOLLOW` (his settings at 0 to 200% by 25s), and under her belly
  each line is THE BUILDER'S HOOP as it lies on her at that belly (bakeLook.ts `builderHoops`: for each key belly with a
  hinge the room is set to it and her skin read, `bottomCut.hoopInside` on it, in trunk lengths; liveWaist.ts
  `measureWaist(lines, told, ...)` takes those where given, the old line elsewhere): the U under her belly the builder
  draws, not a point. (3) M3'S NECKLINE (his: "remove that purple part along that neckline... the reference image doesn't
  have that stripe"; then "M3 looks good now"): see `raglanClear` in the v0.2.162 entry. (4) A PAINTED SHIRT'S HEM, M1-M4
  (his: "why does the bottom of the shirt look weird compared to mine JSON I shared? It looks all ragged"; "Make it exactly
  like CCBS and have it run live"; "Your band is not clean like CCBS… it's slightly high and fades at the end…. The way
  bottom should be a flat line"; "would the simple way it create like another belt that follows her bottom edging with
  matching color"; "Go live with it"; then, of the builder's own band in CCBS at a big belly: "make sure the edging is
  touching the belly/shirt all around the body as it's actually offset in CCBS"; "Do your belt edging until the other
  agent fixes it, plus it would save possible fps"; "make sure it follows around the belly and everything with the
  offset around the buttock and front at smaller belly sizes"). The builder hangs a painted shirt's hem from a DRAPE (a
  sheet round her hips, built again on her as she changes); baked once and moved on her bones in the game's own stance,
  it and her skin a few mm under it took turns in front and its bottom edge came out a saw-tooth (tried: cut and faded
  per pixel as the builder does, led 2 mm toward the eye, its bones smoothed along it, kept only where it hangs clear of
  her); left out, the shirt's paint followed her skin into the creases at her pelvis.
  NOW, THE BAND (casualSets.ts `hem: 'band'`, HeroineLook `hemBand` + `noTunicDrape`): the drape is not baked; the bake
  levels her shirt's paint at the drape's own bottom row (bakeLook.ts `levelShirtHem`: her skin's hang value laid
  straight across that height) and writes look.json `hem`: its height over her hip joints, its colour and THE SHIRT'S
  KNIT (shirtHem.ts `HemKnit`: swatch, tint, one repeat in metres as the room lays it on her, 4.5 cm for his athletic at
  stitch 1, and how matte the shirt is BAKED, its surface picture's median there, 0.922: at the fabric's own 0.72 the band
  read lighter than M1's dark tee and M2's tank). The game draws a BAND made as her belt is (beltGear.ts `HEM`):
  - 3 cm tall, FIVE LEVEL LINES from its top to its bottom (`HEM.lines`), so it bends with her skin (two edges alone
    made a flat strip, which went into her under a 100% belly: torn bits of it showed);
  - its BOTTOM EDGE one level line all round her, 3 mm under where the paint ends;
  - RIDING THE PAINT'S OWN SKIN: its lines' spots are chosen ONCE on her shape as baked (`bakedPoints`, `hemBase`, with
    each one's fix to exactly level, `hemLevelFix`), then go where those skin points go as her belly grows, as the paint
    does (laid level again each time, it rode high at 150 and 200%: his "It needs to follow the paint edge");
  - PULLED ACROSS HER HOLLOWS AS SHE IS NOW (`bridgeHem`, the belt's `bridgeHollows` all the way round, each time her
    shape changes): small bellies have it spanning her front and her seat; a big one, whose front stands out, has it on
    her bump;
  - standing off her along her skin's own facing as the band lies now (`pushHem`; under a bump her skin faces down),
    plus how far inside her skin each spot lies (`hemInset`: a spot is a mix of skin points, and a mix on a curve is
    inside it; without it her skin came through its top in a scallop, M1 at 0%);
  - in the SHIRT'S OWN KNIT (shirtHem.ts `dressInKnit`: the builder's swatch cut and dyed as its fabric panel does, laid
    by the builder's fabric shader; its points' own colour switched off, or the knit came out 0.43 as bright);
  - ITS TOP TUCKED ONTO HER (his: "can you place the belt as a layer between the leggings and shirt so it blends"; a
    painted shirt has no thickness to go under): its top line 0.6 mm off her skin over the painted shirt, sloping out to
    2.7 mm at the bottom: no ledge where the shirt runs into it.
  Its cost: laid again only when her belly changes (a few ms), one more draw. Only a top with a LENGTH has one (the crop
  tees, M5 and M6, have their own hem). Her side panels and M4's zip and spine piping stop at its top (the band is the
  shirt's colour all round). PICTURED: M1-M4 close at 0, 100 and 200% from her front, three-quarter, side and back, M3
  at 50, 125 and 150% too.
  THE LIVE HEM, PARKED (casualSets.ts `hem: 'live'`, HeroineLook `liveDrape`; liveDrape.ts, shapedBody.ts `setHemHang`,
  outfitMaterial.ts HEM_GLSL: in the tree, used by no look; the M3 snapshot on branch `live-hem-drape-v2-wip`): the
  builder's own TunicDrape fitted on her in the game (about 0.27 s a fitting, again whenever her belly changes or she
  settles into another stance), her shirt's paint left whole by the bake (`unhang`) and cut live by the drape's `hang`
  (drape.bin, look.json `drape`: the shirt's cover and what is under it). It matches the builder, and so it stands off a
  big belly as the builder's does (its fall rule, `DRAPE_SLOPE`, and its smoothing hold it out at her bump's outline).
  Joshua is having the builder's agent fix that; when its copy comes, set M1-M4 to 'live' and check it against the band.
  (A first live try that baked the cut once, at her baked belly: branch `live-hem-drape-wip`.)
- v0.2.164: THE FLASHLIGHT IN HIS HAND, THE TOP PACE, AND HER BREATHING CATCHING UP (Joshua's handoff, 2026-11-23,
  `GDM_Flashlight_Stamina_Breathing_Joystick_Handoff.docx`, kept outside the repo: "Here are a few things I saw that
  needs addressing"). (1) THE FLASHLIGHT (the prologue): a lamp in John's RIGHT HAND (`world/prologue/flashlightProp.ts`):
  a PISTOL-GRIP lamp, as expedition and rescue lights often are, because his closed hand is the game's one measured hold,
  a gun's (`seatGunInHand`): a plain tube in that fist would run out of his thumb's side, sideways or up. Its grip where
  a gun's is, an expedition-yellow body (a dark one was lost against the rock, pictured), a black rubber grip, a steel
  bezel and a lens that glows the beam's warm white while it is lit (four draws, no shadow). FastHeroine `holdLight`
  (asked every frame, so a body made again takes it up) and `lightAt`: with no gun in that hand his RIGHT ARM points it,
  as an arm points a gun (aimArms.ts), its elbow bent more (`LIGHT_ELBOW_EXTRA` 50 degrees on top of a gun's 22: at 35,
  from the side, it still read as a gun held out; `ArmAim.elbowExtra`); with no gun in either hand his upper body does
  not turn for it (`torsoShare` 0); not while he is down (his arms are on the ground). THE BEAM (flashlight.ts) STARTS AT
  THE LENS and points at THE SPOT HIS EYES LOOK AT (`aimAt`: where the line from his eyes, his head's own way, `eyeView`,
  meets the rock, 1.5 to 16 m on): first person his eyes are the camera, so the crosshair's spot is lit as before;
  third person it is where he looks (from the side views the camera looks across him). A LENS IN THE ROCK (his hand can
  reach into a wall) starts the beam 5 cm short of the rock on the line from his eyes, or the passage went dark. Kept:
  its colour, cone, soft edge, fall-off, flicker, dimming near rock, the spill over him, the LIGHT button. Pictured at
  932 x 430: third person (shoulder, follow, side L and R), first person level, 34 down and 29 up, facing a wall.
  (2) THE TOP PACE (his doc: "Keep the existing five-ring dynamic joystick; add a tappable maximum-pace selector"):
  WALK / JOG / RUN / SPRINT in a row just over the MOVE stick (hud.ts `paceCapRow`, hud.css `.gd-pace-cap`, 200 x 26
  px), the one chosen lit GOLD and the pace she is at RINGED TEAL (it says what the word over the stick said, now hidden;
  dimmed while she is winded). Its own control in Edit controls ("Top pace"), so a MOVE stick made smaller there does
  not shrink it; until it is placed there itself it FOLLOWS THE STICK wherever the stick is (`followStick`, looked at
  four times a second). (First over the word: with all her vitals shown it landed on the WEEK chip and the FPS line;
  pictured at 932 x 430 on the default layout and on his, the stick at 75% and lower.) input/pace.ts `ceiling`: the stick at its edge builds up to it and no further, the rings as ever below
  it; lowered while she runs she eases down a pace a second (13.5 -> 2.5 mph over 3 s, at most 1.9 m/s each second).
  Settings key `gdm.paceCap` (remembered; `?pace_cap=1..4`), read every frame, the one played either character.
  A LIMIT ON HER PACE CREPT (found measuring the top pace; then Joshua, 2026-11-24, his screenshot of v0.2.163, Mary at 0%
  stamina running 8.8 mph: "if the stamina doesn't get to max each time, when it gets to 0% stamina, you still keep
  moving"): on the outer ring she built up a pace each 0.6 s and came down a pace a second, so she went past any limit.
  After her winded hold she is to WALK until her breath is back, but with the stick at its edge she was soon sprinting
  again, still marked winded; the hold starts only as she BECOMES winded, so at 0% again she ran on at her tired 65%
  speed (8.8 mph). Letting her stamina refill first cleared the mark, which is why it only came when it was not back
  to full. Now over a limit she only comes down from where she was. MEASURED (`sim_sprint.ts` part 4, and in the built
  game): the stick held at its edge through the hold and after it: as pushed, 13.5 mph while winded and 5.2 s faster than
  a walk at 0%; now a walk (2.5 mph) until her breath is back, and at 0% she is bent over again.
  (3) HER BREATHING CATCHES UP WHILE SHE RUNS (his doc: "a roughly 20-second sprint feels fast, but breathing catches up
  after movement stops... at exhaustion... around 35 breaths/min instead of the desired 40-50"): her EFFORT, the
  builder's lag behind her work that her breathing and heart read (Char_B/src/actor/vitals.ts `STAMINA.riseS` 30 s),
  climbs on the GAME'S OWN TIME CONSTANT, `VITALS_TUNING.effort.riseSeconds` 4 (heroineVitals.ts `leadEffort`: before
  the builder's step moves it by its own 30 s, it is put where that step lands it on the game's curve; the builder is
  not edited), and a SPRINT counts as 0.9 of her hardest (`speedToIntensity`; at 1 she sat at the builder's ceiling of
  50 from 20 s on). Falling kept at the builder's 90 s (his doc: "Keep 90 initially... Do not accelerate recovery just
  to accelerate exertion"). MEASURED with the game's own pace and vitals (`Game/scripts/sim_sprint.ts`, which says how to
  run it; `before` for the old curve), a full sprint from rest to empty, breaths a minute (heart):
    before   5 s 15.5 (85) · 10 s 16.6 (100) · 15 s 18.5 (112) · 20 s 21.3 (123) · empty 36.8 (151) · stop+10 28.7 · +30 19.1
    now      5 s 23.9 (136) · 10 s 37.9 (160) · 15 s 44.1 (167) · 20 s 47.6 (170) · empty 50 (173)  · stop+10 41.5 · +30 24.9
    his      5 s 23-28 · 10 s 32-38 · 15 s 38-44 · 20 s 42-48 · empty 40-50
  The same in the BUILT game, John in the prologue, timed by the game's own clock: 23.9 / 37.8 / 44.0 / 47.5 / 50 at
  empty (42 s), 41.5 and 24.9 at stop+10 and +30, 13 mph at 1.8 s.
  Unchanged: her speeds, her stamina (empty at 42 s: from 35% left she slows, 13.5 -> 8.8 mph at empty), 13 mph 1.7 s
  from standing (his doc's target is 3.5-5 s; not changed, he asked for it quicker on 2026-11-21, "driving a semi").
  CHANGED BY IT: coming down from 50 on the same 90 s, she stands WINDED to its 20 s most (was about 12 s) and walks only
  until 30 s after empty (was 16). Her breath sounds play breath by breath from her chest's own cycle, so they keep to
  the rate. Test pages: `gdm.vitalsTuning` (live), `gdm.elapsed` (the game's own clock).
- v0.2.165: THE TIME LAPSE TAKEN OUT, HER BELLY MOVED BY STORY STEPS (Joshua, 2026-11-24: the time lapse kept closing the
  game on his iPhone in M1, `maryResearchSuit`; the Shadow Operative played; moving the slider at random never crashed.
  "let's remove the playback but keep the slider and pregnancy on/off... each 1% will grow based off the
  storyline/events, so it won't be running all the time using memory. Just have event/quest triggers that will add
  +1%"; "Also add an -1% after birth so it is set up as well for later"). WHY IT CLOSED: late in the lapse her belly
  went up a percent about every second, and each time her hidden live body took the new size, the builder's own
  breathing code (Char_B `SarahLabScene.ts` `layBreath` -> `levelLine.ts` `standingShape`, `breathSkin.ts`
  `breathVolumes`) made about 1.4 MB arrays five times over, and her drawn body was reshaped TWICE (once for the number,
  once for the builder's shape): MEASURED, 178 MB of big arrays thrown away in 5 s of the lapse on M1 (a page's memory
  peaked at 747 MB, Shadow 662). A step now and then costs that once. (1) THE TIME LAPSE IS GONE: its button and the week
  chip at the top (hud.ts, hud.css), `PregnancyPlan.lapseWeek`/`startLapse`/`stepLapse` and its frame step (main.ts).
  The slider and Pregnancy on/off are as they were. (2) A STORY STEP: main.ts `stepBelly(by)` (+1 as she grows, −1 as
  she settles after the birth; `PregnancyPlan.stepBelly`, `BELLY_STEP`), kept to the slider's range, saved as her
  setting, her body, live body and vitals told at once. THE ONE WAY a quest, an event or a chapter moves her belly: give
  it to the chapter's world as the prologue's hooks are given (story/chapters/*). Settings -> PREGNANCY: "−1% (after the
  birth)" and "+1% (story event)" do the same; test pages `gdm.stepBelly(1)`. (3) ONE RESHAPE A STEP: shapedBody.ts
  `setBelly` returns whether her points moved; once the builder's shape has come from her live body they do not (her
  shape is the builder's from then on), so fastHeroine.ts measures nothing again until the live body's next reading;
  only her waistband's shader takes the new percent at once.
- v0.2.166: THE ISLAND'S OWN GROUND, THE GRID AS A SETTING, RIVERS OFF, LANDSCAPING OFF (Joshua, 2026-11-24, after going
  over his and ChatGPT's Master Island Implementation Handoff, kept outside the repo; the agreed plan is
  `docs/plan/MOTHERLANDS_PLAN.md` section 9). (1) GROUND (Settings -> WORLD -> Ground, `gdm.ground`, `?ground=`, live;
  `world/island/groundPaint.ts` `GroundPaint`): SOLID COLOURS, THE DEFAULT ("Keep the textures in settings, but add a new
  default option which is just solid colors"), no pictures: his approved palette (`GROUND_COLOURS`: reef, sand, grass,
  forest floor, soil on bare hillsides 31-37 degrees, rock, basalt, crystal peaks with light flecks: NO SNOW, his "I think
  so yes"), each kind a base and an accent mixed by noise made from the place (blotches, rock's layers, cracks, grass
  strokes, 5 cm grain), laid from above on flat ground and from the side on steep faces; the patterns within about 35 m
  of the camera, the grain within 8 m, past that each kind's plain blend (detail too small to see only shimmers). The
  noise's cells repeat every 1,024 (`gnoise`): the plain hash went blocky far from the island's middle (a float's
  digits). TEXTURES: the seven pictures exactly as before, fetched only when chosen and let go when not. One GroundPaint
  for every tile and the far island: the same uniform objects, so a change reaches every tile; switching remakes the
  shader once. TEST TOOLS -> Ground colours: the phone's own colour picker for every base and accent, live, kept on the
  phone (`gdm.groundColours`, only the changed kinds), Reset to the approved palette; he sends the codes. Today the
  textures cost 14 picture reads for EVERY ground pixel (each kind sampled twice, rock and mountain three ways, all of
  them whatever the height). THE DAYLIGHT'S WHITE BALANCE (`DAYLIGHT_BALANCE` 1.938 / 1.7 / 1.379): in the game the
  approved colours came out pale and grey-blue, the beach nearly white (the island's blue sky light x 1.7: MEASURED, the
  sand painted #808080 showed (94, 100, 110), flat ground lit at 52 / 59 / 73% per channel; Beyond Extinction's pictures
  were made warm to make up for it); the solid colours are multiplied by its inverse, so flat ground in daylight shows
  the swatches (pictured: the beach now warm cream, within the ground's own +-10% patches). Measure again if the
  island's lights change. (2) ISLAND GRID (Settings -> WORLD -> Island grid, `gdm.islandGrid`, `?grid=`, restarts):
  8 x 8 (Beyond Extinction's own), 16 x 16 (the default), 32 x 32 (1.75 km) or 64 x 64 (875 m), cut by
  `scripts/make_island_tiles_n.py 32|64` from the same 7 km tiles (`height32/`, `height64/`, `manifest32/64.json`;
  every piece read back and checked; edges shared). TILE NAMES go on past Z as a spreadsheet's columns (AA ... BL:
  terrainSampling.ts `tileIdOf`; the old one letter ran into symbols). A tile's grid is never finer than its own heights
  (tileStreamer.ts `fineSeg`/`halfSeg`: a 64 x 64 tile has 64 squares of data). THE OFFLINE COPY fingerprints each
  height folder AS ONE (vite.config.ts `tileFolder`, sw.js `fingerprintFor`): 5,600 tiles a line each would have made
  sw.js about 360 KB, fetched on every open; it went from 59 to 44 KB. (3) RIVERS & LAKES (`gdm.rivers`, `?rivers=`,
  restarts): OFF by default ("Don't draw for now as the island waterways are still messed up"): no water, no channels
  cut in, nothing of theirs fetched; the trees take no water as none. (4) LANDSCAPING defaults to OFF ("set the default
  landscaping to off"; a saved choice still wins). The readout's `isle 16x16 · colours · rivers off`.
  MEASURED (the built game in the software test browser, 466 x 215, touch, both characters, her arrival; FPS is for his
  phone): today's island (v0.2.165, textures, rivers on) 9 tiles, island 369,648 triangles, graphics est. 83 -> 120 MB;
  now at 16 x 16, colours: 369,312 triangles, 74 -> 110 MB (the ground pictures, about 9 MB), 7 ground and 4 riverbed
  pictures fewer to fetch; textures 83 -> 119 MB. Island triangles by grid: 8 x 8 311,712 (6 tiles: she is near its
  east edge), 16 x 16 369,312, 32 x 32 300,960, 64 x 64 162,720 (less than half); the start and the tiles' streaming
  about the same in this browser for all four (play at 31-33 s; the 9 tiles in 22-24 s after). An early 10 s later
  start at 16 x 16 was noise (run again: 32.6 s). His phone decides.
  THE SCI-FI FLORA, FIRST BATCH (Joshua: "assign other agents to help work on creating custom Sci-fi landscaping like
  giant mushrooms, plants, etc"): made by a helper agent in its own worktree (/home/claude/gdm-flora), branch
  `flora-wip` (aca70fd), NOT merged: `src/world/island/flora/` (floraKit, floraModels, floraMaterial, floraSpecies),
  `flora-lab.html` + `src/floraLab.ts` (MERGED and planted in v0.2.168). 11 kinds in code, one InstancedMesh geometry each with near and far models
  within budget, vertex colours, two shared materials (lit, glow), glow per instance in six colours, `uniforms.night`:
  Lantern Cap and Umber Parasol (8-15 m), Sky Parasol and Rust Crown (giants, 20-40 m), Glowbell and Button clusters
  (0.1-5 m), Shelf Fungus Boulder and Shelf Tiers, Siphon Coral, Crescent Fern, Spore Pods. Its own notes: clusters at
  5 m look faceted, plain giants' gills go dark by day (the sky light from below is navy), the fern's glow spreads, the
  shelf tiers need something behind them, the Sky Parasol's threads look like blades up close. Before merging: add
  'flora-lab.html' to vite.config.ts LAB_PAGES. Waiting for his review.
- v0.2.167: THE PROCEDURAL SKY, WITH A TIME OF DAY (Joshua, 2026-11-24: "let's create a procedural sky as it gives up
  more options and saves textures/memory. It can be as a separate option in settings"; his and ChatGPT's "Procedural
  Sky & Ocean" handoff and his two concept sheets, kept outside the repo: day, sunrise, sunset, tropical storm, starry
  night with a moon, cyan aurora, violet alien bands, night storm). `world/island/proceduralSky.ts`: (1) `environmentAt`
  makes the WHOLE MOMENT from the hour and the event: sun and moon directions, the sky's zenith and horizon, the
  sunrise/sunset glow, clouds' colours, the key light (the SUN by day, the MOON by night, never from under the horizon,
  both faint where they hand over so shadows never jump), the sky light from above and below, the haze (colour and
  distances: a storm brings it in to 500-6000 m), the sea's reflected sky, and `night` 0..1 (stars, moon, and the flora's
  glow next). Five STOPS by the sun's height (night, twilight, sunset, golden, day) blended smoothly; the DAY stop is the
  island's light exactly as it has always been, and THE SUN'S PATH (rises east, 59 degrees up at noon in the south, sets
  west) puts the sun within a fifth of a degree of the old fixed light at 13:15 (`SKY_TODAY_HOUR`, the default hour), so
  the ground's calibrated colours (DAYLIGHT_BALANCE) hold. (2) `createProceduralSky`: one box round the camera, as the
  sky picture is, its shader working out each pixel: the gradient, the sun's disc and glow, seeded twinkling stars, the
  moon (a disc with darker seas and a glow), clouds (4 octaves of noise on a ceiling, drifting, lit toward the sun),
  the storm's dimming and LIGHTNING (main.ts: every 4-14 s, a flash fading over a third of a second, lighting the sky
  and the sky light), the AURORA (curtains low over the horizon, rippling; only as it gets dark), the ALIEN BANDS (four
  glowing arcs, faint by day). No pictures: the old sky picture was 2048 x 1024, about 11 MB on the graphics chip and
  0.5 MB to fetch. SETTINGS -> WORLD (all live): Sky (Procedural, the default, or Picture: the old one, fetched only
  when chosen and let go when not, the lights back to the old daylight), Time of day (a slider, 0-24, that follows a
  running clock), Day cycle (Stopped, the default, or a whole day in 12, 24, 48 or 96 real minutes; REPLACED in
  v0.2.178 by Game speed, the one game clock), Sky event (Clear,
  Tropical storm, Aurora, Alien bands), Clouds (on/off). main.ts `stepSky` each frame lights the world from it
  (skyLight, keyLight, `keyDirNow`); islandWorld.ts `setSkyMode`, `setEnvironment` (the sky, haze, background, sea);
  ocean.ts `setSky` (its reflected sky: it was a fixed day colour, so the night sea glowed). Readout: `sky 13:15 ·
  clear`. Test pages: `gdm.sky({ hour, event, cycle, clouds })`. PICTURED at 932 x 430: midday with clouds, sunrise
  over the sea, sunset inland, the moon rising in the east with its path on the sea, stars, the aurora, the bands, the
  storm. Not yet: rain, the ocean handoff's other ideas (depth colours, foam).
- v0.2.168: THE SCI-FI FLORA PLANTED ON THE ISLAND, ITS GLOW BY THE SKY'S NIGHT, AND THE DARK STREAK ON THE HILLS
  (Joshua, 2026-11-24: "Good to push so I can test the landscaping in the game... they will load if I turn landscaping
  on"; then, of his screenshot, "this dark streak I see in the mountains ⛰️ is that a river or a gap?"; 16 x 16 his pick
  of the grids, "a good compromise"). (1) THE FLORA: the helper agent's branch `flora-wip` (worktree
  /home/claude/gdm-flora) merged: the 11 kinds of v0.2.166's first batch, and their PLANTING
  (`world/island/flora/floraPlanting.ts` `IslandFlora`): Settings -> WORLD -> Landscaping -> SCI-FI FLORA (the trees are
  off with it; `LandscapingChoice` 'flora', live). Three layers of patches planted as the camera nears, nearest first, let
  go far off: SMALL ground cover a place tried every 8 m, drawn to about 205 m; MEDIUM the tall caps (to 470 m) and shelf
  boulders (310) every 20 m; GIANTS one place a 400 m square, to 1.5 km. Each place by a steady number made from where it
  is (the same island grows the same plants), kept to the ground that suits it by height and slope as the ground is
  coloured (beach pods and coral, grass clusters and ferns, the forest's caps and giants, rock's boulders, cliffs' shelf
  tiers), nothing in the sea, 25-80 m kept clear round her arrival. ONE InstancedMesh per kind and detail (at most 22
  draws), refilled with what is in front of the camera; near and far models swapped by the 3D trees' dithered wipe; the
  tall stems are SOLID (`trunkBlocks`). Glow colours in patches of about 190 m. THE GLOW FOLLOWS THE SKY (islandWorld.ts
  `setEnvironment`: `flora.setNight(env.night)`; the Picture sky keeps it at its daytime glow). The flora lab:
  `flora-lab.html` (in LAB_PAGES). MEASURED (built game, the forest at (-800, 0), 13:15): 448 plants in 18 draws, about
  116,000 triangles; the frame 79 draws, about 638,000; pictured at 13:15, 17:48, 21:30 and with the aurora. The fades in
  motion are for his phone (the software test browser runs at 1-2 FPS). (2) THE AURORA'S SEAM (proceduralSky.ts): its
  noise was read along the compass angle, which jumps from -180 to +180 degrees due west: a hard edge in the curtains
  there. Now read round a circle (`flatD`), seamless. (3) THE DARK STREAK (his screenshot: a dark dashed line across the
  green hills inland, in mine too): NOT A RIVER (rivers are off) NOR A GAP: the hanging edge walls of the tiles (their
  "skirts", tileStreamer.ts `skirtGeometry`), which hide the cracks where a fine tile meets a coarser one. They were drawn
  from both sides, and three.js turns a face's light round when its BACK is seen, as if that ground faced down: where a
  fine tile's edge sits a little under its neighbour's, that strip of wall showed nearly black. Now each wall is two
  copies, one wound each way, drawn with the ground's own one-sided material (the copy facing the camera is drawn, lit
  with the facing of the ground above it): pictured the same view with the skirts and without, the same hills, no
  streak, no crack. One shader fewer (the skirts' two-sided copy of the ground's material is gone).
- v0.2.169: FIRST PERSON AT THE START, FOLLOW IN THIRD, THE TOP PACE AS A CURVE ON THE STICK, HER HEAD LEVEL WALKING
  SIDEWAYS (Joshua, 2026-11-24, his screenshots of v0.2.168; planned with him first, his mockup pick, "Looks good to me").
  (1) THE VIEWS ("The starting default view is 1st person, and starting 3rd person view is following"): every start is
  in first person (main.ts, `?view=third` for test pages); third person opens on FOLLOW, aimed by hand or not
  (`cameraStyle`, `manualStyle`); the CAM button's choice lasts until the game is closed (no longer kept on the phone:
  'gdm.cameraStyle' and 'gdm.cameraStyleManual' are not read). Firing still brings the shoulder camera for 1.2 s.
  (2) THE TOP PACE, A CURVE JOINED TO THE MOVE STICK ("layout the speed selectors as a curve that matches the size or
  link it to the joystick so it's all together in one"; his first screenshot: the old row, 200 px wide over a 150 px
  stick, hung past its left side and WALK was under the phone's camera cutout): hud.ts `makePaceArc`, `PACE_ARC`: four
  ring sections over the stick's top, from 112 to 28 degrees round it (math angles), 105-131 px from its middle at the
  stick's own 200 px, sized by each word (6:5:5:8), the word along the ring's middle (`textPath`), gold the top pace
  chosen, a teal edge the pace she is at, dimmed winded. It is a picture INSIDE the stick, sized as a share of it, so it
  moves and scales with the stick in Edit controls; "Top pace" left the Edit controls list (a saved place for it is not
  read). A tap on a section picks it and does not reach the stick (stopPropagation). Nothing of it is left of the
  stick's left side; it ends short of the CAMERA stick beside it. PICTURED at 932 x 430: the default layout with BASICS
  and with ALL her vitals (its top just under the FPS line), and his own layout (MOVE 150 px at the left, CAMERA 94 px
  beside it: clear of both). A tap on JOG: JOG gold, 'gdm.paceCap' 2, the stick untouched.
  (3) HER HEAD LEVEL WALKING SIDEWAYS ("keep the head level like in real life so it doesn't bank left/right like how we
  did running+... but the head still faces the camera's direction while the rest of the body can offset a different
  direction"): her head's frame leans with her torso at a walk; looking ahead that lean tips her head down, but with her
  head turned from her torso (walking sideways, looking ahead) it became a bank, and in first person the view also rose
  by it. fastHeroine.ts `headNoRoll` (HEAD_NO_ROLL_FROM 0.15 .. HEAD_NO_ROLL_AT 0.6 m/s, standing up only: not crouched,
  down or winded): `steadyHead` keeps her head's way and turns its up into the upright plane through it (no bank); first
  person the player's look is taken as a way in the world while she moves (`sideAndTip`, as third person takes a
  target), so the view keeps its pitch. Standing, sitting, crouched, winded, at the table or a bar: as before.
  MEASURED in the built game, first person, Blaze walking (1.1 m/s), the camera's worst bank and its pitch off from the
  one asked for, v0.2.168 -> v0.2.169: sideways right 7.6 / 7.5 -> 0.3 / 0.2 degrees; sideways left 7.8 / 7.7 -> 0.5 /
  0.3; diagonal 2.8 / 1.2 -> 0.0 / 0.0; ahead 0 / 0 -> 0 / 0.
- v0.2.170: THE TOP PACE CURVE TURNED ROUND THE STICK'S SIDE AND BIGGER, AND THE LOCK (Joshua, 2026-11-24: "the buttons
  are a touch too small"; planned with him, every style drawn: speed A one cycling button (TCS's PACE plate, which cycled
  CRAWL/WALK/RUN by a fixed stick), B the curve bigger, C a button that also swipes; lock 1 TRADDOMIUM's lane, 2 a lock
  button, 3 a double tap; his pick "B, but rotated it all clockwise about 60°" and "#1"; "Stop like normal when out of
  stamina"; "If speed is locked, camera turns the head which also changes her direction... if not locked, will be exactly
  like now"). (1) THE CURVE (hud.ts `PACE_ARC`): from 77 degrees (just right of straight up, where the lock's lane rises)
  round the stick's RIGHT side to -45 (below its middle), 106-146 px from its middle at its own 200 px (40 deep, was 26),
  words 14 px (were 11). The default CAMERA stick is set 56 px off the MOVE stick (hud.css `--gap`, was 16) so the curve
  clears it; a CAMERA stick placed in Edit controls keeps its own place (Joshua's sat 16 px off: to be moved over by him).
  (2) THE LOCK, AFTER TRADDOMIUM'S FIRST VERSION (`legacy/v0-main` src/input/autoRun.ts, MoveStick.ts; it had a lane, not
  TCS): push the MOVE stick up PAST ITS RIM and a lane rises from its top (hud.ts `LOCK_LANE`, `makeLockLane`, `laneAt`;
  hud.css `.gd-lock-lane`): chevrons from 1.1 of its radius, the 🔒 at 1.55 (155 px at its own size; TRADDOMIUM's 1.9 of
  a 64 px stick), only for a push within 35 degrees of straight up; reaching the lock only makes it READY (gold), lifting
  the thumb THERE locks (sliding back out is a change of mind); unseen until a thumb goes past the rim. LOCKED
  (input/controls.ts `autoRun`): the stick reads full ahead, so she builds up to the top pace chosen and the pace curve
  changes her speed while locked; where she goes is where the camera looks (first person her head; third person ahead of
  the camera); the 🔒 stays just over the stick, gold, the knob near its top. IT LETS GO: a clear push ahead or back on
  the stick (`AUTO_RUN_CANCEL` 0.45, and more than to the side: a sideways push does not), W or S; and in main.ts step 1
  when she is WINDED, busy (table, bar, door), going to the toilet, down (prone or all fours) or BLOCKED (under 0.3 m/s
  over the ground for 0.8 s once she has had 1.5 s to get going: `LOCK_*`); a swap of characters. (3) A STICK MADE
  SMALLER OR BIGGER IN EDIT CONTROLS (hud.ts `wireStick`): the finger is measured in the stick's own size (its drawn
  scale), so the knob stays under it and the drawn rim is a full push. Before, on his 75 % stick, a full push took a
  third more than the rim, past the drawn rings. TESTED in the built game at 932 x 430: the lane arming and ready, locked
  she ran at 6.05 m/s (the sprint, his top pace) where the camera looked, turned with it (the view turned 90: she went
  the new way); a push to the side kept it, a pull back ended it, PRONE ended it, run into the sea she stopped at 0.6 m
  deep and it let go; on a stick at his 150 px the drawn rim read a full push and the lane locked; no errors.
- v0.2.171: HER WALK MEASURED AND FIXED, THE BODY A TANK AND THE CAMERA ITS TURRET, HER HAND ON A KICK HIGH ON HER SIDE
  (Joshua, 2026-11-24, his screenshot of v0.2.170, planned with him first: "the walking + animation somehow is off and
  their hands are passing through their body and the Bob when walking looks exaggerated and the legs do a little
  wobble"; his answers: "It happens to both the same", "Yes, like they both do now, head first, then rest of the body
  following behind", "Yes, A"). Her walk/arm/feet files had not changed since v0.2.155: all three were there already.
  MEASURED in the heroine lab (scripts in /tmp, not kept: her hips' height a frame at a time; each hand's wrist, palm,
  knuckles and fingertips against her own skinned skin, the hand's own flesh counted; her knees sideways; a kick's arm
  bones tested inside her by a ray's crossings of her skin).
  (1) HANDS THROUGH HER HIPS (strideShape.ts `writeArms`): the builder's run bends the elbows 72 degrees (and 18 more as
  an arm comes forward) about Y, which on this body file (arms hanging in the bind) only TWISTED the forearm: her arms
  swung straight and her fingertips went 5-7 cm into her hips and thighs a fifth of the time, jogging and sprinting. The
  game writes her walk's and run's arms with the builder's numbers, the elbow bent about X as groundPose.ts does (an arm
  bound in a T, droop under 45 degrees, keeps the builder's Y). Now: a runner's elbows up and pumping (pictured, Mary and
  John, side and front); her hands 1.4-5.5 cm clear of her at every pace, guns in hand or holstered, at 10, 150 and 200 % (none in her).
  (2) THE BOB (footGround.ts 2, `bobLead`, `bobAtLanding`, `walkBobShows`): she was set down on the foot behind until it
  left the ground, then on the foot in front IN ONE FRAME (the front foot lands far out): her hips dropped 6.5 cm in a
  frame every step (Mary, 200 %); John's (100 %) a sharp V. Now she starts down onto the coming foot from about the middle
  of the step she stands on (0.22 of a stride before it lands, the knee behind bending to let her down), 80 % of the way
  as it lands, the rest while both feet are down (aimed at where she stood on that foot last step, `carryLift`); and a
  walk shows 0.55 of her look's Bob (her 200 % was all of her straight legs' rise and fall, 7.2 cm). Mary 7.2 cm with a
  cliff -> 4.3 cm smooth (the most in one 1/60 s frame 0.7 cm), John 2.3 -> 1.5 cm. Running unchanged (1.3-2.1 cm).
  (3) THE LEG WOBBLE (armClear.ts `fitBellyBump`, `bumpLeast` 0.06, `kneeInSeconds` 0.3 -> 0.8): her thighs were kept off
  her belly's egg, which reaches back to her spine (and at a small belly is measured 70 cm tall, down her thighs): her
  knees were swung out up to 13 cm and back every stride at a 10 % belly (4-7 reversals a stride, 10-26 mm of jitter).
  Now only off the BUMP in front of her thighs (the egg's back moved to her thighs' front, hanging below her hip joints no
  further than it stands out), none under 6 cm (a flat stomach stands 4.5 cm out): 1.4-6.6 mm of jitter and no knee swing
  walking or running at 10, 150 and 200 %; John's 1-3 mm.
  (4) THE BODY A TANK, THE CAMERA ITS TURRET (main.ts `walkSides`): third person, the stick pulled back no longer backs
  her up: she turns round and goes toward the camera, the stick read against the camera every frame (held back and the
  camera panned a quarter turn, she goes the other quarter); let go, her head turns to where the camera looks (0.2 s of
  game time) and her body follows (1.3 s, shoulders, belly, feet in turn), as before. She still backs up while she
  aims (FIRE, and the shoulder camera's 1.2 s after) and in the SIDE views (they turn with her). Tested in the town and
  the built game on the island: no errors.
  (5) A KICK HIGH ON HER SIDE (bellyTouch.ts `reachable`, `roundMost` 1.3, `upLeast` -0.45, `sideFrom`/`sideFull`;
  armClear.ts `fitRibs`, `ribsHand`): her fingers ran down her side from the line of her arm and her hand sank into her
  side. MAPPED (36 spots on her left side at 100, 150, 200 %): clean to 75 degrees round from her front at any height;
  past it her palm stood 1.5-6 cm off with her wrist inside her hip low down. Now (his "A") a kick further round, under the
  very bottom of her belly, or out of both hands' reach is touched at the NEAREST clean spot (before: out of reach was
  not touched at all); on her side her fingers point forward round her belly, elbow back; and a hand on her belly keeps
  its elbow out of her ribs and sides (an egg from her belly's middle to under her arms; bars, clips and the door left
  as they were).
  ONLY WHERE HER ARM REALLY REACHES (Joshua, same evening: "fix the remaining hands in the skin then push once good";
  bellyTouch.ts `poseFor`, `reachSpare` 1.5 cm, the body's `armReach`): a spot counted as in reach if her shoulder was no
  further from it than her arm and 10 cm; low on her front her arm then fell 2.5-4.7 cm short of her hand's pose, and as
  the line from her shoulder to there runs through her belly, her palm stopped 1-2 cm INSIDE it (it had done so before
  too). Now the pose her hand would be given there is worked out and her hand bone must be within her arm's reach of her
  shoulder (straight as handReach.ts lets it go, REACH.most), else the nearest spot that is. THE 25 TEST SPOTS at 100,
  150 and 200 %: all 75 touched and clean (palm 2.5 mm into to 7.5 mm off her skin, 1-4 mm at 150 and 200 %; no arm bone
  in her); the only touch left is the heel of her hand by her skin and, her right hand across to her front, her upper
  arm against the side of her breast (pictured: it lies along her side).
- v0.2.172: HER ARMS BY HER SPEED, AND NEVER QUITE THE SAME TWICE (Joshua, 2026-11-24: "the hands should look random and
  not so forward all the time when walking to sprinting. You can research how positioning for walking to sprinting").
  WHY: v0.2.171's arms kept the builder's swing, the same size forward as back, with the elbow held bent: every running
  pace was the same arm (front +23 cm, back -10 cm from her hips, the hand ahead of her hips 62-64 % of the time, as high
  as +34 cm), and each stride a copy of the last (its front reach the same to 0.3 mm). THE RESEARCH: walking, the arm hangs
  nearly straight and swings as a pendulum, more the faster she goes, and the two arms keep loose time (left and right
  match only 0.39-0.63 at a slow walk, 0.94-0.97 fast); running, the elbow near 90 degrees, DRIVEN BACK, the hands low by
  the waist, toward her middle but never across it, the elbow opening as the arm goes back; sprinting, "hip to cheek", the
  front elbow 60-90 degrees inside, the back one 90-120, the hand passing her hip. NOW (strideShape.ts `ARM_ROWS`, by her
  speed, blended): stand 0 .. walk 1.1 .. 1.9 .. jog 2.64 .. run 4.18 .. sprint 6.05 m/s; for each the swing forward and
  back about her shoulder (a walk 10 / 20 degrees, a sprint 40 / 56), the elbow at the front and the back of the swing
  (a walk 24 / 8, a jog 86 / 66, a sprint 110 / 64), how far out from her side in front and behind, and how much each arm
  wanders. EACH ARM WANDERS ITS OWN WAY (`ArmVariety`, stepped in bodyMotion.ts): its swing's size (+-22 %), the swing's
  middle (+-5 degrees), its elbow (+-10) and how far out it hangs (0 to 4 MORE, never in: an arm wandering in put her hand
  1 mm into her hip at a 200 % belly with a gun), each gliding to a new aim every 0.6-1.3 s; one arm (chosen per body)
  swings 6 % more for good, as people do. All of it at a walk, 0.9 jogging, down to 0.6 sprinting (fast arms keep better
  time). The swing is a smooth middle + size x sin, not two halves. MEASURED (the lab, Mary, hand from her hips):
  walk front +20 / back -15, ahead 45 % -> +12 / -27, ahead 22-26 %; jog +23 / -10, 62 %, top +33 -> +20 / -14, 51 %,
  top +20; run +23 / -10, 64 % -> +19 / -22, about 52 %; sprint +23 / -10, 63 %, top +34 -> +19 / -32, about 52 %,
  top +37 (her hand up toward her chin, as a sprinter's); a stride's front reach now differs stride to stride by 1.3-2.4
  cm walking and 0.3-0.9 cm running (was 0-0.3 mm). FIRST PERSON (the start view): jogging, her hands barely come into
  view any more (they rose to the middle of it each stride); sprinting they come up at the front of each pump, as they
  would. HANDS CLEAR OF HER at every pace, empty or guns in hand, at 10, 150 and 200 % and on John: 1-10 cm, none in her.
  Pictured: side strips at a jog and a sprint, before and after; first person the same.
- v0.2.174: THE PHYSIOLOGY REBUILT, WORKLOAD -> EFFORT -> STAMINA (Joshua, 2026-11-25; v0.2.173, breathing by pace and
  stamina by breathing, was never pushed and is replaced). He compared main with it ("Only thing changed should have been
  the stamina drain and recovery"), had ChatGPT review both (main's quick breathing more realistic, a 84 s jog far too
  short, breathing a poor measure of fatigue), sent his "Interconnected Physiology" brief, and the design was worked out
  in a doc, "GDM Physiology Design Review" (claude.ai artifact 2hzuzfVJ9AdnbX5eXg9tAb: current vs his vs ChatGPT's vs
  recommended, every number simulated, a prototype in /tmp). HIS NINE DECISIONS: (1) the stamina pool = base x energy,
  a straight line, NO floor; (2) at starting fitness a jog lasts 8 min, a run 2, a sprint 40 s; (3) John: equal starting
  endurance, his own physiology; (4) energy in real minutes; (5) after empty, jog back at 20% of her pool, run 30%,
  sprint 40%; (6) fear no longer drains stamina, adrenaline +10% capacity instead of +50% refill; (7) per-character
  LUNGS go in the builder (a prompt for its agent); (8) fitness 20 for both; (9) four upgrades.
  THE CHAIN (vitals/heroineVitals.ts, VITALS_TUNING's first entries; nothing reads back up it):
  WORKLOAD from her speed (`workBySpeed`: walk 0.3, jog 0.6, run 0.8, sprint 1), firing (+0.1), the SLOPE (`hill`, the
  ACSM metabolic equations: walking up x(1 + 12 grade), running up x(1 + 4.2 grade), downhill x(1 + 2 grade) >= 0.75;
  the slope measured from the ground's height as she moves, main.ts passes `ground`, the town is level) and a LOAD
  (her pregnancy's +12 kg at term, a pack later) / CAPACITY ((0.95 + 0.25 fitness) x thirst 12% x pain 25% x pregnancy
  20% x adrenaline +10% x heat over 38.5 C) = RELATIVE EFFORT -> STAMINA (`staminaByEffort`, points a second of a
  100-point pool: rest +2.2, walk +1.1, 0 at 0.55, jog -0.21, run -0.83, sprint -2.5, -5 at 1.3) / EXERTION, two copies
  chasing the effort (breathing 95% in 1 s per mph, his rule; heart 2 s per mph; down 63% in 37 s and 135 s at starting
  fitness, fitter quicker; held up by 0.6 x the pool spent, the builder's winded rule) -> BREATHING (CHANGED in v0.2.175,
  plan B, see it): the builder's own vitalsFor (her LUNGS) asked at the effort that breathes `breathFresh` for its
  default lungs (walk 19, jog 26, run 33, sprint 43), and the builder's tiredness at 0.48 of full by half the pool spent
  (`tiredBreath`: sprint 43 -> 50, run 33 -> 38, jog 26 -> 30) / HEART: her heart-rate
  reserve share (`heartReserve`: walk 103, jog 145, run 163, sprint 173 for Mary) + drift up to 8 near empty; her own
  rest and peak (`body`: a woman 70 and the builder's 206 - 0.88 x age; a man 65 and Tanaka's 208 - 0.7 x age). Each
  condition counts ONCE (before, thirst, pain, fear and pregnancy multiplied the drain: 2.15x). The builder's
  stepVitals is no longer called: the game moves her breath and heartbeat cycles itself (`breathe`).
  ENERGY in real minutes (SPLIT in v0.2.178: this is now her FATIGUE; her SLEEPINESS runs on the game clock):
  moving -(0.1 + 2.2 x workload^2) % a minute (walk 0.3, jog 0.9, run 1.5, sprint 2.3);
  still for 60 s, +1 a minute (seated +2: no seats yet; half hungry or thirsty). Her pool is her base x her energy: at 0
  only a walk (input/pace.ts, no winded bend). SPEED: stamina takes nothing off her speed any more ("not like a spinning
  top"); hunger and thirst still do. PACE (input/pace.ts `resumeAt`, `regained`): at empty she is bent over as before
  (until her breathing is 28, 5-20 s), then her paces come back at 20/30/40% of her pool, and a pace once back STAYS
  back until she empties again (first tried without: a jog unlocked at 20% drained her straight under it and flicked
  back to a walk). After a sprint the bend's 20 s already refills her past 40%: the thresholds matter after a jog.
  TRAINING (HeroineVitals `fitness`, `endurance`, `recovery`, `strength`, VITALS_TUNING.training): Settings -> TEST TOOLS,
  four sliders for both until they are earned (`gdm.trainFitness` 20, the others 0; `?fitness=` etc.): Endurance pool
  100 -> 150, Recovery refill +30%, Strength hills and loads -15%. How fitness is earned and lost: not decided yet.
  THE CARD: stamina in three parts (a 3 px bar under its row in the list, a faint second ring on the gauges; TAKEN
  OUT in v0.2.175, Joshua: "I didn't ask for it"). 💪 Effort now shows her relative effort (over 100% uphill or hurt;
  Joshua, v0.2.175: "effort is good"). Readout: `work W/C = R · slope%`, `pool · fit`.
  MEASURED (scripts/sim_physiology.ts, new; sim_sprint.ts updated; sim_stamina_breath.ts gone), Mary, starting fitness,
  full energy, flat: sprint empty 41 s, breathing 30 / 40 / 49 at 5 / 10 / 20 s, 50 from 21 s (half the pool), heart
  123 / 152 / 168, 176 at empty, 150 a minute after, 118 after two, full again in 45 s; run 2:01, breathing top 38 at
  1:02 (51%), heart 135 a minute after; jog 8:19 (her water and food falling slow her a little), top 30, bent over
  6.5 s, jog back 8.5 s after empty, run 12.8, sprint 17. Energy 75/50/30/10%: sprint 31/21/13/5 s, run 1:31/1:01/37 s/
  13 s; 0%: a walk only. John: the same times, his heart 147 jogging, 173 sprinting. Full term (week 40, her slower
  paces): jog 5:26, run 1:31, sprint 35 s (was 1:32, 0:58, 0:27). Hills: walking up 10% empties in 4:15, jogging up 5%
  2:47, down 5% never, a 10 kg pack 3:13. Fitness 0/20/40/60/100: sprint 35/41/49/59/89 s, run 1:25/2:01/2:21/2:46/
  4:01, a jog never empties from 40. A whole sprint costs 1.5% energy, a jog to empty 7.4%. In the BUILT game (town,
  sprint by the stick): 30 / 42 / 48 / 50 breaths at 5 / 10 / 15 / 20 s, heart 126 / 155 / 167 / 171; on the island
  her slope read (-2.6% walking inland) and her effort followed; no errors.
  NOT YET: John's own LUNGS (the builder's agent is asked for per-character lung and heart settings in its vitals;
  until then every body breathes with the default lungs, and John's breathing equals Mary's: DONE in v0.2.176, builder
  v0.9.76); earning fitness.
- v0.2.175: HER BREATHING CLIMBS WITH THE STAMINA SHE SPENDS (PLAN B), AND THE STAMINA BAR TAKEN OUT (Joshua,
  2026-11-25, of v0.2.174: "remove the bar from the text fields… I didn't ask for it", "the gauge style already had a
  circular gauge so no need for two of them"; "How about a reverse BrPM based on stamina remaining?... when you get to
  50% stamina, you are 50% of the way to 50 BrPM, at 10% stamina remaining, you are 90% to max BrPM, and at 0% stamina,
  you will be at 50"; shown A (from rest) and B (from a quick jump) against v0.2.174, "I'd go with B"; "effort is
  good"). (1) THE CARD (vitals/vitalsPanel.ts): v0.2.172's again, the three-part bar and the second ring gone; kept:
  stamina pulses under 15% of her pool, 💪 effort as her relative effort (over 100% sprinting uphill or firing, thirsty,
  hurt or pregnant: on purpose). (2) HER BREATHING (heroineVitals.ts VITALS_TUNING `breathStart`, `breathTop`,
  `breathTopTired`; `feltForBreaths`, `exertTop`, `breathe`): a START her exertion reaches in the first seconds of a
  pace (one second per mph, as before): walk 19, jog 25, run 28, sprint 30; a TOP at an EMPTY pool: jog 30, run 38,
  sprint 50; between them a STRAIGHT LINE by the share of her pool spent (half left, half way; 10% left, 90%; empty,
  the top). A walk refills her, so it stays 19. Stopping, she comes back down the line as stamina refills, and her top
  lets go of the pace she ran at her exertion's pace down (`exertTop`), so a sprint to half then a jog ends on the
  jog's line. Both ends are the builder's vitalsFor (her lungs) at the effort that breathes them for its default lungs,
  her start fresh, her top at 0.48 of its tiredness (without it its lungs top out at 47): a body with other lungs will
  breathe its own way. Her heart, stamina, paces and energy are unchanged.
  MEASURED (sim_physiology.ts, sim_sprint.ts), Mary, starting fitness, full energy, flat, breaths a minute, v0.2.174 ->
  now: SPRINT 5 s 30 -> 27, 10 s 40 -> 32, 20 s 49 -> 39, 30 s 50 -> 44, 50 at empty (41 s) in both (was from 21 s);
  by her bar 75% 42 -> 33, 50% 50 -> 40, 25% 50 -> 45, 10% 50 -> 48. RUN 10 s 33 -> 28, at half (1:00) 38 -> 33, 38 at
  empty (2:01). JOG 30 s 26 -> 25, at half (4 min) 30 -> 27, 30 at empty (8:19). Standing after a sprint to empty:
  +10 s 37 -> 44, +30 s 25 -> 28, +60 s 17 -> 17. Bent over (until her breathing is 28): after a jog 6.5 -> 9.5 s, a run
  16.6 -> 21.5 s, a sprint 21.5 (its most) in both; her paces come back at the same times.
- v0.2.176: BUILDER v0.9.76, JOHN'S OWN LUNGS AND HEART, THE CASUAL SHIRTS' PAINTED HEMS, EVERY OUTFIT RE-BAKED (Joshua,
  2026-11-25: "CCBS got updated", with its agent's report; "Go ahead and push when done… share screenshots"). (1) THE
  BUILDER v0.9.76 (Char_B/COPIED_FROM.md: 66 files; see THE BUILDER above). Two calls changed with it: bakeLook.ts
  `followedAt(template.id, …)` (a follow is read by template now) and VitalsNow's `airLPerMin` (the air a minute,
  heroineVitals.ts `breathe`). (2) LUNGS AND HEART (heroineVitals.ts `withOwnLungs`, `lungsOfSave`, `peakHeartOf`;
  VITALS_TUNING.body keeps only the weights): every body breathes by the builder's `vitalsFor` with ITS OWN LUNGS and
  beats by ITS OWN HEART (`VitalsBody.lungs`, `.heart`): a saved character's own (an export of v0.9.76 keeps them; read
  through the builder's `readLungs`/`readHeart`, held to its ranges), else its sex's defaults (`lungsDefault`,
  `heartDefault`). JOHN (main.ts `johnBody`): his look's saved body, so today the male base body's (6.0 L, 0.5 L a breath
  at rest, 120 L a minute at his hardest; 65 at rest, 208 - 0.7 x his age); Joshua can type his own in CCBS's Body tab
  and export him. Her start and top tables (plan B) are still worked out for the DEFAULT lungs, so other lungs breathe
  their own way at the same exertion. HIS SKIN BREATHES ON HIS OWN LANDMARKS (skinBreath.ts `MALE_BREATH_MARKS`, the
  builder's numbers, which it does not export; fastHeroine.ts gives them to a male body's SkinBreath). MEASURED
  (sim_physiology.ts and a scratch run): Mary to the last decimal as v0.2.175; John at rest 14 a minute and 65 beats,
  breathing 5 s / half his pool / empty: jog 23.1 / 26.4 / 28.6, run 24.9 / 32.0 / 37.1, sprint 26.0 / 39.4 / 50 (Mary
  24.1 / 27.4 / 29.7, 25.9 / 32.9 / 38, 27 / 39.9 / 50), his bigger breaths moving 69 / 89 / 121 L a minute at empty
  (hers 47 / 60 / 80); his heart as before (154, 173, 181). His stamina and times as hers.
  (3) THE CASUAL SHIRTS' HEMS, M1-M4 (casualSets.ts `hem` 'baked'): since v0.9.75 the builder hangs NO DRAPE on a painted
  shirt (paintTemplates.ts PAINTED_SHIRT_DRAPE 'off'): its hem is painted, the higher of a level line and its line on her
  skin, a 20 mm stitched band inside it in the shirt's own shade (Joshua had its agent do it, 2026-11-24: "can we instead,
  add painted edges instead like we did with leggings and shirts sleeves?"; to the game's band: "Do your belt edging
  until the other agent fixes it"). The game's band (v0.2.163) needs the drape's level line (bakeLook.ts `levelShirtHem`),
  so with no drape it cannot be laid: M1-M4 now wear the builder's painted hem, baked as paint (it rides her skin as her
  belly grows, as the builder's skin line does). The band's code is kept for 'band'. PICTURED (heroine lab, gear hidden,
  10 / 100 / 200 %, three-quarter, side, back): a clean level hem at 10 %, under her bump from 100 %; its edge is only
  as sharp as her picture (a slight step at 100 % on M3's light grey).
  KEPT (Joshua, 2026-11-26: "leave the painted hems for now… the other agent was having a hard time with it so I
  stopped it and just did painted"): the builder's painted hem stays on M1-M4; the game's band and the live drape stay
  parked.
  (4) EVERY OUTFIT RE-BAKED on v0.9.76 (his standing rule): all 29 looks (35-60 s each), skin heights, packed pictures
  (41 min; the lowest 48.6 dB), all 180 thumbnails (36 looks); before and after pictured as two sheets (10 and 150 %):
  the same but for M1-M4's hems. IN THE BUILT GAME (town, Mary in M3 and John, 932 x 430): at rest Mary 14.1 a minute
  and 71 (week 12), John 14 and 65, his breaths 0.5 L; John sprinting 26.2 / 31.4 a minute at 5 / 10 s, 2.47 L a
  breath; no errors.
- v0.2.177: THE WINDED BOW IN FIRST PERSON, AND THE VIEW NO LONGER FIGHTS A DRAG WHILE SHE IS BENT OVER (Joshua,
  2026-11-26: "Winded didn't make the camera look down like it was supposed to and when I manually tried, it was like
  the camera was fighting something"; "camera still keeps looking up and almost max down, it gets jittery"). NOT the head
  kept level while she moves (v0.2.169's `headNoRoll`, his guess: it is off while she is winded). Two faults in main.ts's
  "HER OWN LOOKS GIVE WAY TO THE PLAYER": (1) a look freed her bowed head and took the view from it EVERY frame the
  player turned the view, the whole time she was bent over (`windedWeight > 0`), so every drag or camera-stick turn was
  thrown away for where her head was the frame before: the fight. Now the view is taken from her head ONCE, as her kick
  and sitting looks always were: fastHeroine.ts `windedLook` (0 once freed), contracts.ts. (2) A look ALREADY GOING ON as
  she ran out (steering with the camera stick or a finger while sprinting) freed her head the moment it bowed, so she
  never looked down: `windedCarry` carries that look, which does nothing (the view is not turned) until it stops (the
  stick back at its middle, the finger lifted); a look after that frees her head as before. The first frame she bends
  over is carried too (her bend is worked out after the look is read). MEASURED in the built game (town, Mary, first
  person, the camera stick held at 0.4 into winded): v0.2.176 the view stayed level (0 degrees) all through the hold, her
  bow freed on its first frame; now it bows to 117 degrees down (her belly, hands on her knees, pictured) and, the stick
  let go, a drag up moves the view up evenly (-117 -> -97 over 14 steps, the view exactly the drag), nothing thrown back.
  (3) AFTER 8 S BOWED SHE GLANCES ROUND (Joshua, same morning: "after 8s, the head randomly starts looking around like
  how we have using the toilet for #2"; fastHeroine.ts `WINDED_FIRST_LOOK`, `bowGlance`, `windedSpot`): first person,
  bowed right down for 8 s, then glances as her long toilet visit's idle glances do (0.8 s there, held 1.2-2 s, 0.8 s
  back to her bow, 0.6-1.4 s before the next), at her third-person look round's spots (WINDED_LOOK: belly, chest, feet,
  a hand, aside, the horizon, picked by how far her breath has calmed); none starts once she begins to straighten up.
  A fresh look by the player still frees her head and the view is his. MEASURED in the built game (town, Mary, a sprint
  to empty, no input): bowed at -117 from 0.5 to 8 s; then -81 (the horizon) 8.5-11 s, back to -117, -106 and 14
  aside 13-15.5 s, back, -73 and 46 aside 17.5-19 s, back, and up at 20 s; no errors.
- v0.2.178: THE GAME CLOCK, ENERGY SPLIT INTO SLEEPINESS AND FATIGUE, AND THE AI MIND RUN HEADLESS (Joshua, 2026-11-26,
  his brief "Autonomous Character AI and Daily Living", kept outside the repo, and the plan doc made from it, "GDM AI
  Brain & Home: Audit and Plan", claude.ai artifact 3Up9ujYtT9wvpxibyRymKg; his decisions: "1a – Separate Home map
  initially... 2c – Adjustable game clock. Keep 6× (4 real hours per game day) as the normal gameplay default, but
  support 1×, 6×, 15×, 30×, 60×, 120× and faster debug simulation. Allow sleep fast-forward when appropriate. 3a –
  Energy should account for waking game hours so sleep becomes necessary. However, preserve our recently approved
  stamina and physiology system... 4a – Use the existing CCBS doze pose temporarily... 5a – Automatic futuristic
  sliding doors"; "Start with the game clock and headless AI mind simulation... Once those are working reliably,
  proceed with the procedural house, navigation and autonomous interactions"). NOTHING OF THE MIND IS IN THE GAME YET:
  this version is the clock, the energy split and the headless simulation that tests the mind.
  (1) THE GAME CLOCK (`core/gameClock.ts` `GameClock`: day, second of the day, `speed`, `fastForward`, `paused`;
  `advance(realSeconds)`, `skip`, `rate`, `hoursPerRealSecond`, `text` "Day N · HH:MM", save/load; `CLOCK_SPEEDS` 0, 1,
  6, 15, 30, 60, 120, 600; `NORMAL_SPEED` 6; `SLEEP_FAST_SPEED` 120 for the sleep fast-forward). ONE clock for the
  world: the sky's hour is the clock's (main.ts `clock.hour`), Settings -> WORLD -> GAME SPEED (`gdm.gameSpeed`,
  `?speed=`, live; "6x (normal: a day in 4 h)", "Stopped" ... "600x (test)") replaces Day cycle, and Time of day sets
  the clock. Her BODY'S SLOW CLOCKS run on it (`HeroineVitals.gameHoursPerSecond`, set each frame from the clock for
  both characters; was `gutHoursPerSecond` 1/240, the 15x Body clock, GONE): her stomach, bladder, bowels, water and
  her sleepiness. Her walk, stamina, heart, breathing and effort stay in real seconds. Readout: `Day 1 · 13:15 · 6x`.
  Test pages: `gdm.clock` (`speed`, `setHour`, `text`), `gdm.sky({ hour, speed })`.
  (2) ENERGY = 1 - SLEEPINESS - FATIGUE (heroineVitals.ts VITALS_TUNING.energy, `dayEnergy`): SLEEPINESS on the game
  clock, +4.5% a game hour awake (16 h awake: 72%), -12.5% a game hour asleep x her sleep's quality (8 h: rested);
  FATIGUE in real minutes, v0.2.174's energy rules exactly (moving 0.1 + 2.2 x workload^2 % a minute; after 60 s still
  +1 a minute standing, +2 seated, +4 asleep, half if hungry or thirsty; adrenaline's crash). Her stamina pool is her
  base x her energy, unchanged. A new game starts rested (sleepiness 0), so the start of play is as before. VitalsInput
  `asleep`, `sleepQuality`; VitalsReading `sleepiness`, `fatigue`, `asleep`; asleep her heart -7 and breathing -2
  (`sleep`). `setEnergy` (all of it sleepiness), `setSleepiness`, `passTime(gameHours, asleep)`. Asleep, an empty
  stomach does not wear her health (a night's fast: the stomach empties a meal in a few game hours, and by real
  seconds a night at 6x would otherwise wear it toward its floor). Readout: `sleepy 38 · tired 4 · zz`. Settings ->
  FOOD & DRINK -> SLEEP 8 HOURS (until there are beds): both pass 8 game hours asleep where they stand, the clock jumps
  8 hours. MEASURED (sim_physiology.ts): every stamina and breathing figure of v0.2.176 the same but the JOG TO EMPTY,
  8:19 -> 7:56 (the 8 game minutes of the day's sleepiness, 3.6%, taken off her pool as she jogs; the sprint 41 s and
  the run 2:01 unchanged); 16 game hours awake: energy 28%; 8 asleep after: 100%. In the BUILT game (town, both): the
  clock 6.2 game seconds a second of play, 62 at 60x (saved), the Time of day slider following it, Sleep 8 hours
  13:17 -> 21:18 with her stomach empty and her bladder full after it; no errors.
  (3) THE MIND (`src/mind/`, PURE TYPESCRIPT: no three.js, no DOM, no body geometry, so it can run many NPCs and be
  taken to CCBS and his other games; one `index.ts`): `types.ts` (needs, activities, smart objects and their slots),
  `profile.ts` (CharacterProfile: needs' levels from his brief -- eat below 30% to 60-75%, drink below 40% to 80-95%,
  the bathroom from 50% handy and 75% go, rest below 40%, sleep -- habits: waking, bedtime and meal times, MARY_PROFILE
  and JOHN_PROFILE, their traits FIRST GUESSES for him to set; Mary's STRESS EATING his table exactly: eat below 45-55%,
  to 75-90%, snacks x2, restless x1.5, sleep quality 0.8; John none), `traits.ts` (his ten), `emotions.ts` (his eight
  feelings, and WORRY: stress less what is from her body's needs, what a stress eater eats over), `memory.ts` (what
  they did, things to avoid after a failure: 10 game minutes, 45 after two; each day's counts; the DECISION LOG, 600
  lines), `activities.ts` (18: toilet, waitTurn, eatMeal, snack, drink, sleep, nap, rest, washUp, watchScreen, read,
  lookOutside, wander, exercise, tidy, idle, talk, follow; each scores itself 0..100 from the needs, levels, traits,
  variety and the walk, and plans its steps: reserve, go, pose, work, do, release), `society.ts` (who is at home, who
  is played, talk invitations), `mind.ts` (Mind: decides once a second, staggered; COMMITMENT: a need under way is
  seen through, a pastime gives way only to a need from 55 that beats it by 1.3x + 8, an EMERGENCY -- the bathroom from
  90%, water under 8%, energy under 10% -- is weighed FIRST whatever its score; control modes manual / autonomous /
  companion (its pastimes kept within 5 m of the one played, `COMPANION_REACH`) / scripted; save/load).
  (4) THE HOME, AS DATA (`src/world/home/`): `homeLayout.ts` `generateHome(FISHER_HOME)`: 3 bedrooms, 2 bathrooms (an
  ensuite and a hall bath), the living room, the entry and the kitchen with dining, a hall; 33 things with their slots
  (the main bed's west side Mary's and east John's: a guess), sliding doors, a front and a back door to outside; meals
  60, drinks 40, snacks 30 in stock. `homeRoutes.ts` (the shortest way through the doorways, every two doorways' way
  worked out once, again when one is blocked: the minds' cost went from 115 to 15 µs a frame), `homeWorld.ts` (the
  MindWorld: reservations one holder a slot, stock), `mindBridge.ts` (the vitals' reading into the mind's needs).
  (5) THE HEADLESS SIMULATION (`scripts/sim_household.ts`, how to run it at its top; logs and timelines in
  /tmp/household/): the real HeroineVitals stepped every 0.25 s, a stand-in body walking the routes at 1.1 m/s, the
  clock at 6x, 120x while everyone at home sleeps. EIGHT SCENARIOS, 33 CHECKS, ALL PASS: three normal days for both;
  the pantry run down (3 meals: no more eaten, no walking to an empty fridge, they keep drinking); a bathroom's door
  blocked (11 trips, all to the other); one toilet and both bursting (John waits, then goes); the player taking Mary
  (what she held let go at once, she carries on after); John away with worrying news (Mary eats 21% more and snacks
  9 against 6 over two days, loneliness 100%); John as a companion (within 4 m of her 92% of the time); a mind saved and
  loaded back the same (20 KB). A NORMAL DAY (Mary): up at 06:15 (once in the night to the toilet, back to bed), 5-6
  meals and 3-4 snacks, 2-3 drinks, 5-6 toilet visits, 9 kinds of pastime (none over 30% of them), a nap or two in the
  evening, bed at 22:00, 8.7-9.2 h asleep; John up at 05:45, bed 22:30, 7.6-8.2 h. FOOD: with his eat-below-30% and
  the builder's MEASURED stomach (half a meal leaves it in 1.5 h) they eat every 3 hours, about 3.8 L of food a day
  (asked of him). Its COST: 15 µs a mind a frame (0.25 s frames) on the build machine, 62 µs of work a real second; a
  frame over 1 ms about once in 4,500 (the JavaScript engine's own pauses).
- v0.2.179: THE FISHERS' HOME AS A MAP, AND THEIR MINDS LIVING IN IT (Joshua, 2026-11-26: "1a – Separate Home map
  initially"; "5a – Automatic futuristic sliding doors"; "Once those are working reliably, proceed with the procedural
  house, navigation and autonomous interactions. Let's prioritize making John and Mary feel alive"; then "I want you to
  do the poses and animations as it's game specific and don't need it in the main CCBS repo"). Settings -> WORLD -> Map
  -> The Fishers' home (AI brain test) (`?map=home`; the island stays the default).
  (1) THE HOUSE IN 3D (`world/home/homeScene.ts`, from the layout `generateHome(FISHER_HOME)`, all in code, nothing
  downloaded): floors and ceilings per room (the ceiling one-sided, seen only from below, faintly lit so it never reads
  black), walls 2.7 m with window cuts and glass, skirting and a cyan accent strip; SLIDING POCKET DOORS that slide open
  as anyone comes within 1.8 m (0.45 s) and shut 1 s after (solid until 55 % open), each into the side with more wall;
  a simple model of each of its 33 things (beds with pillows and duvets, the pop-up toilet's toilet fully grown, a
  shower, sinks with mirrors, the fridge, stove, counters, the dining table and chairs, a desk, wardrobes, the screen,
  sofa and armchairs, a mat), every one but the open floor and the windows solid; outside a lawn, the front path and a
  back patio. The procedural sky and its time of day; an ambient house light that rises as it gets dark. Each
  material's pieces merged into one: about 85-93 draws and 240-315 K triangles with both of them. The camera kept
  inside the walls (`keepClear`: every wall treated as reaching the sky) and the follow camera's pivot under the
  ceiling (cameraRig.ts `pivotCeiling`, the wall's height less 0.5 m).
  (2) WALKING THE HOUSE (`world/home/homeNav.ts` `HomeNav`): a 0.15 m grid of where a body (0.3 m round) can stand,
  the shortest way on it (A*, eight ways, no corner cut), pulled straight where it can see ahead, the doors left open
  in it; the thing walked to is let through (a chair, a bed: the last steps go into it). Each walker has their own walls
  (`walkerWalls`, `HomeWalls`: the solid things and walls as boxes, a body pushed out of them; the thing they use let
  through), so the walls stop the one played too.
  (3) THEIR MINDS, LIVE (main.ts, `Character.mind`, `.mindBody`): on the home map each has a `Mind` (src/mind/, Mary's
  and John's profiles) in a `HomeWorld` (who holds what, the larder) with a `Society`, and a `HomeMindBody`
  (`world/home/homeMindBody.ts`) that turns its asks into the game's body: walk there (the nav grid, stuck asks the way
  again, three tries and it is blocked), face this way, sit (the toilet's sit, `sitFor` held each frame), lie on a bed,
  how hard they work, asleep. The one STANDING BY is 'autonomous' (its mind instead of the old brain, src/npc/, which
  is not run at home); the one PLAYED is 'manual' (its mind ticks, so its feelings and day go on, but plans nothing).
  🔄 swaps them: the one taken over lets go of whatever they held and gets up. Their vitals are told when they sit,
  sleep and how hard they work. The thought bubble at home shows their mind: who and the clock, what they are doing and
  why, the walk, the three best choices with their scores, their food, water, toilet and energy (💤 asleep).
  (4) LYING DOWN, THE GAME'S OWN POSE (fastHeroine.ts `lieOn`, `lieInfo`, sitPose.ts `LIE`): from beside the bed,
  back to it, she sits on its edge (the sit), then over 2.5 s swings round to lie along it, feet to its foot end,
  tipped onto her back, her hip joints carried to their spot (0.6 m from her pillow); up again the same backwards, then
  the bow and up off the edge. HER LYING POSE (groundPose.ts `LIE_POSE`, `lieTurns`; Joshua, of the first try, her sit
  tipped back 12 degrees short of flat: "Fix the head lying on the bed (it's twisted at a weird angle… just needs to roll
  (tilt left and right some) and the body cutting in the bed"): her own, laid over the sit as she lies back: legs a
  little apart and rolled out, knees 3 degrees bent, feet not pointed (pointed, her shoes' heels went into the bed),
  arms by her sides, her head lifted onto the pillow by her neck (Mary 19 degrees, John 4). Her hip joints lie her own
  flesh over the duvet's top (`hipsOver`: Mary 0.14 m, John 0.165). MEASURED, every point of their skin and gear
  against the duvet and pillow (/tmp bedtune/bedmeasure scripts; test pages tune `gdm.liePose.female/male` live):
  first try, his upper back 6 cm and his feet 17 cm into the bed; now back, seat, calves and heels on it within 2 cm,
  heads on the pillow, no skin in (John's heels 1.4 cm into the soft duvet), belt pouches 2.4 (John) and 3.9 cm (Mary)
  into it. FOUND ON THE WAY: (a) her head turned to the side of the bed she sat on: her looks and her steady head
  (`steadyHead`) are for a body standing up, aimed along the way her root faces; lying, her neck and skull go back to
  her pose's own (face up) and ROLL to one side about her spine, 6-22 degrees left or right at random, now and then
  near straight up, easing to another every 15-40 s over 2.5 s (sitPose.ts LIE `roll*`); (b) her FEET stayed held to
  the floor spots she sat on (footGround.ts), pulling them down off the bed and crossing her ankles: lying, her legs go
  back to her pose's own by how far she lies, the spots kept for sitting up. The duvet now reaches from the bed's foot
  to the pillows (homeScene.ts `DUVET_FROM_HEAD` 0.5 m; it covered 62 %, a 5.5 cm step under her back); `DUVET_TOP`
  0.555, `PILLOW_TOP` 0.62. Mary's side of the main bed the west, John's the east (a guess). Her arms' aim and her
  head's looks are off while she lies; first person is not for lying yet. Pictured: sitting down, on the edge, lying
  back, lying, getting up; both lying from the side, above and by the pillow.
  SLEEPING ON THEIR SIDES (Joshua, 2026-11-26: "Are they both sleeping on their sides yet or just back?", "Go ahead and
  add first"): the lie spot carries a SIDE (+1 her LEFT side down, -1 her right, 0 her back); her whole body is ROLLED a
  quarter turn about her own length before she is tipped back (fastHeroine.ts `lieSide`, `lieRollQ`), and her SIDE POSE
  (groundPose.ts `SIDE_POSE`, `sideTurns`, written for her left side and mirrored) laid over her back pose by how far
  over she is: back a little rounded and BENT UP toward her top side (`lift`: her shoulders are wider than her hips, and
  laid straight her lower shoulder went 6-11 cm into the bed), her head bent back down onto the pillow (`neckDown`), the
  arm she lies on forward and IN (`bottomOut`: her standing arm's 17 degrees out was down into the bed, its hand 16 cm
  into the pillow), its hand by her face, the top arm in front of her (over her belly when it is big), knees bent, the
  lower leg out onto the bed (Mary). Hips over the duvet by half their width (Mary 0.185, John 0.205), and moved 0.16 m
  toward her BACK (`backShift`: curled up she reaches about half a metre in front of her hips; laid at the middle of
  her half of the bed and facing its edge, Mary's knees and hands went over it; now nothing over either side, either
  way round). MEASURED as the back pose (before the legs below): John on his left side head -0.4 / back 0.7 / hips 0.5 / thighs -0.2 / shins
  -2.5 / feet 2.4 cm into the bed, on his right 0.3 / 1.6 / 1.6 / 1.0 / -0.9 / 4.6; Mary (10 and 150 %) 3.2 / 1.6 / 1.2 /
  -1.0 / -3.0 / -1.3 (heads sink 0-4 cm into the pillow); the holster under the lower thigh 5-7 cm into the duvet;
  turning over, the skin never more than 1.5 cm in. TURNING OVER (LIE `turnSeconds` 3): asleep, every 30-90 GAME minutes
  (homeMindBody.ts `SLEEP_SIDES`; people turn 10-20 times a night), to another of back / left / right at random (30 /
  35 / 35 %); from 28 weeks pregnant mostly her side, her left the most (5 / 70 / 25 %: off her back, the left best for
  the baby's blood flow); from one side to the other she rolls through her back. The thought bubble says "on the back",
  "on the left side", "turning over". Test pages: `gdm.sidePose.female/male` live, a body's `mindBody.sleepSide` and
  `turnOverIn` (game minutes).
  HER LEGS TOGETHER, OR A PILLOW BETWEEN HER KNEES (Joshua, 2026-11-26: "add a pillow between the legs but also the
  option for no pillow and the legs touching for both of them"): Settings -> TEST TOOLS -> Knee pillow (`gdm.kneePillow`,
  `?knee_pillow=`, live): MIXED (the default: chosen each time they settle on a side, 45 % of the time, from 28 weeks
  80 %; homeMindBody.ts `SLEEP_SIDES.pillow`, `pillowLate`), ALWAYS or NEVER. Taken up only on her back or as she lies
  down (`lieSide.pillow`), so her legs never jump on a side. NO PILLOW: the top leg a little further forward and more
  bent than the lower (38 / 48 degrees against 35 / 45), across onto it (`topOut` John -18, Mary -17) and TURNED IN
  (`topTurnOut` John -6, Mary -14: its bent knee swings its foot up off the lower one; without it her top shoe went
  3 cm into the lower). MEASURED skin to skin (a script that finds each leg's skin by its bones and how far each point
  of the top leg is outside the lower): John's knees 0.5 cm apart, the top knee 1.3 cm into the soft of his lower thigh,
  his shoes 0.6 cm apart; Mary at 10 and 150 % her top knee 1.4 cm into the leg under it, shoes touching (0.8 cm in).
  THE PILLOW (groundPose.ts `KNEE_PILLOW`; fastHeroine.ts, `knee-pillow`): a soft rounded white cushion made in code,
  32 x 30 cm, set each frame between her knees along her thighs, as thick as the gap between her knee joints less 14 cm
  of knee (so it squashes a little), grown in over 0.3 s once she is on her side, gone as she turns off it; the top leg
  held up on it (`pillowOut` John -4, Mary 0) and NOT turned in (turned in, her top foot rose 6-9 cm off the lower).
  MEASURED: John's knees' skin 8.4-9.3 cm apart, the pillow 9.2 cm, 1.2 / 1.7 cm into his legs either side (a square
  pillow against round legs); Mary 8.8 cm apart, the pillow 8.1, 1.0 / 1.6 cm. A bug found on the way: a new side asked
  for while she lay on her back never started its turn (the pillow's check swallowed it); fixed. Test pages:
  `gdm.kneePillowSize` live, a body's `mindBody.kneePillow`.
  (Not yet, Joshua's "later": their belt and guns taken off before bed, onto a table or rack, and put back on after;
  both of them in the bed at once, as one is always played.) THE CAMERA UNDER THE CEILING (cameraRig.ts `cameraCeiling`, 2.58 m at home): looking down at her in a room
  the third-person camera rose over the ceiling (one-sided, unseen from above) and showed the house over its walls; now
  it is brought in along its line of sight to stay under it.
  (5) AN OPEN SIT (fastHeroine.ts `sitFor(seconds, open)`, SIT_LOOK `openGapLeast`/`openGapMost`): the mind's sits
  last as long as it wants (held 2.9 s ahead each frame, `SIT_AHEAD`: just over the bow, so asked to stand she bows and
  is up at once), and while held she glances round every 5-14 s.
  (6) TEST PAGES: `?step_max=0.25` lets a frame count for up to a quarter of a second (MAX_STEP; 1/20 otherwise), so a
  software test browser at 1 FPS walks the house in a minute, not ten; `gdm.homeWorld`, `gdm.society`.
  TESTED in the built game at 932 x 430: John on his own exercised, then (his bladder set to 560 mL) walked from the
  living room through the hall to the hall bath, sat, went, bowed and got up; at 22:24 and sleepy he walked to the main
  bed, sat on its edge, lay down and slept, and at 06:00 sat up and got up; swapped, Mary did the same toilet trip on
  her own and John, played, did nothing he was not told; swapped back, John went to talk to her. The household
  simulation still passes 33 of 33 (day 1, 07:00-24:00 with their water topped up, now needs one drink, not two).
  NOT YET (the pose builder comes next, his idea, 2026-11-26: "copy and import Beyond Extinction's animation/pose
  builder in the game so I can save my own poses and animations and upload to you to save in the game, then you can
  just do animations between different poses"): exercise is standing still, eating and drinking have no hands, dozing
  on the sofa is a sit, no shower; they lie on top of the duvet, not under it.
- v0.2.180: THEY REALLY EAT AND DRINK, THE BUBBLE FITS, THE PROMPT AT HOME, AND OVERALL / STEP ON THE SPLASH (Joshua,
  2026-11-26, his six screenshots of v0.2.179: "1) The loading screen has two different % 2) They didn't fill up with food
  or water and it kept saying they were 3) Some of the text is outside of the thought bubble… an interaction button when
  close to each other or like the sink, toilet, bed, etc, and manually do stuff (will still play programmed animations)";
  for 1: "I want #1 exactly like it is and keep the % on there… We can do a overall% and per loading %"; planned with him,
  then "go ahead and do all 4"). (1) WHY THEY NEVER ATE (reproduced in the built game): every dining chair's spot was
  12 cm from the table's edge and a walker is kept 30 cm off anything solid (BODY_RADIUS), so "no way to the dining
  chair" failed 9 times in a row, each try taking a meal out of the fridge, and the meal (score 99) kept beating the
  drink (60). The headless simulation missed it: its stand-in walked the doorways' routes straight through the furniture.
  FIXED: KIN (mind/types.ts `partOf`): a chair belongs with its table (the desk chair with the desk), and using one lets
  a walker through the other's box too (homeBlocks.ts `HomeWalls`, homeNav.ts `path`), as a chair is pulled out; the
  chairs set 0.6 m out from the table (homeLayout.ts `CHAIR_OUT`, `seat`, `tableSeat`; a seat's spot is its hips' point
  + SEAT_BACK 0.37 along its facing); the table's side slot at its east end, the kitchen window's spot 0.9 m out, the
  desk's spot and chair moved, the bedrooms' windows to x0 + 1.6 (the gap between the chair and the bed was 0.65 m: a
  body needs about 0.75 on the 0.15 m grid). A MEAL TAKEN AND NOT BEGUN GOES BACK in the fridge (`meal.from`,
  world.ts `putBack`); once a dining chair has let them down, the sofa, an armchair or the counter (`tableLetDown`); a
  thing that failed them twice in 30 game minutes appeals 0.6 as much (mind.ts FRUSTRATION_*). THE PURE BOXES
  (world/home/homeBlocks.ts, new: no three.js) are what the game's walls and the simulation both use.
  (2) THE SIMULATION ON THE GAME'S OWN WALLS (scripts/sim_household.ts): its body is the game's `HomeMindBody` on the
  game's walk grid and walls; a new scenario, SPOTS, checks every spot of every thing can be stood on and walked to
  (36 of 33 things). Found on the way: TALKS failed 2-4 times a day ("no way to there"): the meeting spot, a metre from
  the other toward her, could be inside the sofa they sat on or through a wall; now she walks up to THEM and stops a
  metre off the walking way (world.ts `goTo(to, facing, within)`, a go step's `within`; following the one played the
  same at 1.6 m), and a walk to no thing ends on the free square nearest its end (homeNav.ts). And a stress eater now
  GRAZES (Joshua's table: snacks x2): stressed, her wish for something different hardly damps a snack, and at its
  fullest (28 x 2 = 56) it can break off a quiet pastime (activities.ts `SNACK_APPEAL`): measured, she had snacked no
  more stressed than not (7 -> 6); now 8 -> 10. 34 of 34 checks pass; 0 failures a day in the normal days.
  (3) THE THOUGHT BUBBLE (ui/thoughtBubble.css): as wide as its longest line up to 40 % of the screen (400 px), lines
  wrapped inside it; the scores line in short words (activities.ts `ACTIVITY_SHORT`), the reason without the doing
  repeated, and `✗ <what failed> (when)` for 10 game minutes after a failure.
  (4) THE PROMPT AT HOME (mind/interact.ts, new; main.ts `useHome`, `homeChoices`): the one played, standing at a thing
  they face (in their room: within 0.9 m of its edge or 1 m of its spot, within 80 degrees of their facing, or right at
  it) or near the other person (2.2 m, same room, awake), gets the prompt with what can be done there, by its type
  (`INTERACTIONS`): toilet USE TOILET; sink DRINK (and WASH UP in a bathroom); fridge EAT; snack cabinet SNACK; dining
  chair SIT, EAT; sofa SIT, WATCH TV, NAP, READ; armchair SIT, READ, WATCH TV; desk chair SIT, READ; bed SLEEP; the mat
  EXERCISE; a window LOOK OUTSIDE; the other TALK TO JOHN / MARY. A ⇄ at the prompt's end goes round them (hud.ts
  `onPromptMore`, `1/3`). Tapped, THEIR OWN MIND DOES IT as the AI does (mind.ts `doNow`: the same activity and plan,
  the game's walk round the furniture, sit, lie, eat, drink; `askedChoice`: a meal from the fridge is eaten at the
  table, from a chair the nearest fridge with food; asked, a drink is a glass at least and a meal its portion, hungry or
  not, `Choice.asked`); they stay 'manual' (nothing more is planned once it is done). While it runs the prompt says STOP
  (GET UP seated or lying); the stick pushed lets go of it too, and they get up (held still until they are: main.ts
  HER STANCE). Guns go into their holsters; SLEEP turns first person to third (lying is not for first person yet). AT
  HOME THE 🚽 goes to the nearest real toilet the same way (`nearestInteraction`), not the pop-up one.
  (5) THE CHAIRS AND CUSHIONS WHERE SHE SITS (homeScene.ts CHAIR_TOP 0.465, CUSHION_TOP 0.48): measured, her skin over
  each seat every 5 cm with her sat by the prompt: at 0.49 and 0.505 her seat went 1.3-2.2 cm and her thighs up to 4.1
  cm in; now Mary (10 %) 0.1-2.1 cm into a top, at 150 % up to 2.9 cm over the back of a dining chair, John 1.7 cm in
  at most. The toilets stay at SEAT_TOP 0.505 (an open ring).
  (6) THE SPLASH, OVERALL AND THE STEP'S OWN (index.html, splash.ts, loadMeter.ts `stepProgress`): every number kept,
  labelled: OVERALL and the whole load's % over the bar; under it what is loading now with ITS OWN % (a step that
  downloads: "4.2 / 15.4 MB · 27%", by its bytes against last time's; any other: its seconds so far against last
  time's) and a thin bar of its own (hidden on a first load, when it cannot be told); the time left; and the download
  as TRADDOMIUM writes it, "Download: 38.4 / 71.4 MB (53.7% @ 9.1 MB/s)" (its % is of the bytes, not the bar's). The
  same on the rotate cover. TESTED in the built game at 932 x 430: the splash on a first and a second load; John,
  hungry at 60x, ate at the table (food 11 % -> 55 %); Mary by the prompt drank at the kitchen sink (85 % -> 100 %),
  sat at a dining chair (SIT ⇄ EAT), GET UP, watched TV on the sofa, talked with John (he turned and talked); the
  stick let go of her sit; no errors.
- v0.2.181: THE FRIDGE AND PANTRY AS AN INVENTORY, THEIR HEADS AND BODIES WHILE THEY DO WHAT THEY ARE ASKED, SOLID
  FURNITURE AND EACH OTHER (Joshua, 2026-11-27, of v0.2.180: "The head when you manually press something like eat doesn't
  look around and move... I was walking backwards to sit down"; "I saw them walk through the couch 🛋️ and we should set
  collisions with each other and objects"; "When a user gets to the refrigerator, it should be like sims... it shows you
  the food list you can choose yourself like a large meal, snack, etc... little icons or images like an inventory and not
  all food needs to be cook"; his answers: "the head and body should act like using the bathroom 🚽 or winded with
  automatic head/body moments until action is done", the panel "Keep running", heating "Leave alone for now", "if over a
  medium meal 🍽️ will sit at the table, anything else right there standing").
  (1) THE FOOD (`mind/food.ts`, pure): FOOD ITEMS, each a kind (snack, small meal, full meal, drink), an emoji, its food
  and its own water: the FRIDGE apple 🍎, cheese stick 🧀 (snacks, 150 mL), sandwich 🥪, salad 🥗 (small meals, 400), pasta 🍝,
  ready meal 🍱 (full meals, 700), water bottle 💧, juice 🧃, milk 🥛, sports drink 🥤; the PANTRY (the cabinet, renamed)
  granola bar 🍫, banana 🍌, trail mix 🥜, cookies 🍪 (`START_STOCK`). HomeWorld keeps them by item (`items`, `takeItem`,
  `putBackItem`, `restock`; `stock(kind)` is their sum; saved by item). FULL MEALS AT THE TABLE (a dining chair; the sofa
  or an armchair if the table is taken or has let them down), EVERYTHING ELSE STANDING RIGHT THERE (`atTheTable`,
  activities.ts `itemPlan`, the one plan for the AI's meals and snacks and the player's pick: to the fridge, take it,
  20 game seconds getting it out, the AI now and then cooking a full meal first, sat at the table for a full meal, eaten
  at 45 mL a game minute (a snack in 3, a drink at 250 a minute), its own water and a meal's glass of water (8 mL a
  minute) with it). The AI's MEAL SIZE: wanting more than 420 mL of food a full meal, less a small one (`FULL_MEAL_FROM`;
  the kinds tried IN ORDER, `pickItem`: in one draw a full meal wanted came out a sandwich two times in three), stopped
  at its target; a snack from the pantry or the fridge's fruit and cheese. Taken and not begun, it goes back where it came
  from (mind.ts `stop`). Restock: Settings -> FOOD & DRINK -> Restock fridge.
  (2) THE PANEL (`ui/foodPanel.ts` + .css): at the fridge the prompt says OPEN FRIDGE, at the pantry OPEN PANTRY (the dining
  chair now only SIT); tapped, a panel at the top middle, three tiles across (at four, names were cut short): the emoji,
  the name, "Small meal · 400 mL", how many are left ("none left" greyed) and a full meal's "at the table"; the fridge has
  Food and Drinks tabs. THE GAME KEEPS RUNNING; it closes on a pick, ✕, the prompt (CLOSE while it is open) or walking
  more than 1.2 m away. A pick is the player's own `eatItem` (their mind runs it, as the prompt's actions: interact.ts
  `askedChoice`, had whole). Their guns go into their holsters.
  (3) THEIR HEADS AND BODIES WHILE THEIR MIND RUNS THEM (main.ts `thingLook`, `THING_LOOK_HEIGHT`, `SEATS`), the one played
  doing what they asked and the one standing by alike: walking, they face the way they walk (before, her body kept the
  last way the player had turned her: her walking backwards to the chair) and within 1.8 m of the walk's end their head turns
  to the thing (`ASKED_LOOK_NEAR`); there, they square up to it and look at it, tipped to a height on it (the fridge 1.15 m,
  a sink 0.85, the toilet 0.42...), but a seat or a bed ahead; their head alone turns (`grip`). FIRST PERSON the view eases
  to her head's look (`ASKED_VIEW_SECONDS` 0.35 s) until the player drags it, which frees it until the action is done
  (`askedFreed`). Her own looks (the sit's glances, the bow) go on as before. MEASURED in the built game: walking from the
  fridge to a dining chair with a pasta, never more than 59 degrees off the way she walked (none backwards); her head 0
  degrees off the fridge eating a sandwich; first person, turned 80 degrees away, the view on the sink 43, 11, 4, 1, 0
  degrees off it at 0.4 s steps, tipped 50 degrees down into it.
  (4) SOLID FURNITURE (homeBlocks.ts `LET_IN` 0.7, homeNav.ts `path(start, end, using, letInAt, avoid)`): the thing used
  (and its kin, a chair's table) let through ONLY within 0.7 m of its own spot, by the walls and the way alike: before, it
  was let through all over, so a way to the sofa cut across the sofa (Joshua's "walk through the couch"). A bed's way in is
  its edge. MEASURED (the household simulation, its walker the game's): 0 of 62,000-72,000 frames on their feet more than
  3 cm inside anything.
  (5) EACH OTHER (homeBlocks.ts `Person`, `PEOPLE_APART` 0.6, `PLAYER_APART` 0.45; main.ts each walker's `walls.people`;
  playerMotion.ts `nudge`): each is kept off the other while standing (not sitting or lying): the AI 0.6 m off the one
  played, the one played only 0.45, so the AI is SHOULDERED ASIDE (nudged every frame, standing still too). The AI's way
  goes round anyone standing (tried with them, then without), is asked again if someone stands on its next leg
  (`PERSON_ON_WAY` 0.9 m, twice a second), waits up to 12 s pressed against someone before it counts as stuck, GIVES WAY
  (stops, up to 3 s) to the one played just ahead of it (`GIVE_WAY_*`), and WAITS ITS TURN short of a spot someone stands
  on (`SPOT_*`: within 1.3 m of it, up to 15 game minutes, the mind told 'waiting', its walk timer not run: "waiting their
  turn" in the bubble). Choosing, a slot someone stands on is not free (activities.ts `SPOT_TAKEN` 0.5 m: the kitchen
  window's spot is the sink's). MEASURED: in the simulation never closer than 0.55-0.6 m; in the built game John, hungry,
  came to the fridge while she stood at it, waited 0.76 m off her, and took his pasta once she stepped away.
  (6) THE SIMULATION (scripts/sim_household.ts): its people kept apart as the game's; NEW CHECKS: never inside the
  furniture, never on top of each other; water WITH FOOD counted (memory.ts `waterWithFoodMl`: a meal's glass and an
  apple's own water; the drinks check counts it: with it they drink less from the tap, 0.4-1.6 L a day). 36 of 36 pass,
  three runs; no "no way to the fridge" any more (Mary pressed 12 s against John at it and gave up).
  NOT YET: heating food (his "later"), favourites, a shopping trip to restock.
- v0.2.182: THE CHAIRS PULL OUT, HER BELLY KEPT OFF THE TABLE AND THE COUNTERS, AND THE HOUSE SHARED WITHOUT DEADLOCKS
  (Joshua, 2026-11-27, of v0.2.181: "we need to be able for the characters to pull the chair out, or twist them sit
  down, and back at the table. Now that we have collisions, it's failing to sit I guess because it walks through the
  chair from behind it"; I chose pulling out; then "make sure with Mary's large belly, her belly doesn't clip the table
  or even like standing at the sink"). (1) THE CHAIRS (`world/home/homeChairs.ts`, PURE, game and simulation alike):
  the dining chairs and the desk chair stand TUCKED IN (middle `CHAIR.tuck` 0.15 m from the table's edge), each
  pulled out from its FREE SIDE (the table's end, not the next chair: SmartObject `pullsOut.side`, homeLayout.ts
  `tableSeat`). Sitting (homeMindBody.ts `goToChair`, `SeatPhase`): walk beside its back (`grabSpot`), face the table,
  her hand on its backrest rail (main.ts `grip` hook: reach, then hold), walk BACK with it at 0.5 m/s facing the table
  (`faceWalking`, `walkSpeed`), let go, step round into the gap (`standSpot`), sit, then SCOOT IN with it (her root and
  her planted feet carried: FastHeroine `carry`, footGround.ts `carry`) until HER BELLY is 4 cm off the edge
  (`scootFor`, the egg's front from armClear.ts `bellyFurthest`), the chair's middle no nearer than `nearestSeated`
  0.32 (at 0.22 John's hands on his thighs went 2 cm into the desk's top, measured). How far she pulls it is for her
  belly too (`pullFor`, 0.45-0.85 m). GETTING UP is the same backwards (scoot out, up, step out, take it, push it in),
  finished even after the mind lets go (`stepLeaving`: GET UP, the stick, a new plan); the mind waits on it (motion
  'sit'). Each chair's BOX is one object that moves (`MovableBlock`, shared with the walls), the walk grid lays the
  chairs in their own layer (homeNav.ts `movable`, `version`); drawn as two instanced meshes (homeScene.ts 5b).
  (2) HER BELLY: a spot at the FRONT of a thing (sink, counter, fridge...) moves back by as much as her belly needs
  (homeMindBody.ts `clearOfBelly`), her hips kept back there (`keepFace`), and standing, a belly circle in the walls
  (homeBlocks.ts `BELLY_RADIUS`). MEASURED in the built game, every point of her skin and gear: seated at the table,
  nothing in its top, her nearest skin at its height 4.4 cm off its edge at 150 %, 8.6 at 200 %, 5.7 at 10 %; pulling
  the chair at 200 % 6.3 cm off; at the kitchen sink at 200 % 0.5 cm off the edge of its top above it, 4.9 below it;
  John at the desk 0 (his thighs under it). (3) FOUND IN THE SIMULATION (ten sets of dice, `SIM_SEED`) and fixed:
  pushed off her line beside the chair by someone (Mary come to talk), John went into the chair's own lane: she steps
  back onto it (`LINE_OFF` 5 cm), and a push that hardly moves for 1.2 s is finished from where she stands, arm out
  (`REACH_AFTER`, `REACH_MOST` 0.75 m); a chair left out with her still in the gap: it and the table let her walk out
  first (walls `escape`); A CHAIR LEFT OUT, nobody using it, walked into from behind is BUMPED BACK IN (homeChairs.ts
  `bump`, walls `chairs`; the walk grid plans as if tucked in, `navBlock`; never while only asking, `spotPush`); two
  passing in a narrow way may squeeze to 0.47 m apart (`SQUEEZE_LEAST`; held at 0.6 they stood pressed together in the
  hall until both gave up); a walk up to someone is done once within its metre with no wall between (homeNav.ts
  `noWallBetween`: their way could end on their far side and she circled them); no way only because of a chair in use:
  they wait for it, 20 s at most (`chairsAside`); nobody waits their turn for someone only PASSING a spot (`Person.
  passing`, `HomeMindBody.going`); seated, someone right at them: they stay down until there is room (`someoneAtUs`);
  a pose may take 30 s before it counts as failed (mind.ts `POSE_GIVE_UP`, was 15: getting up from a chair is 10-20 s
  with someone in the way). THE LAYOUT: the desk is 1 m nearer the door, its chair beside the foot of the bed (between
  them was 1 m, too narrow for two, and the only way to the window), and tidied from its north end (its south end was
  the chair's own grab spot). (4) THE SIMULATION: its walls bump chairs and keep bellies as the game's; the SPOTS check
  pulls every chair out and sits at it for a flat front and a big belly; a full day's drinks: one drink at least and a
  litre of water in all (a meal brings its glass of water: two drinks a day was asked before meals did; John had 1.3 L
  in one drink and seven meals). `SIM_SEED`, `SIM_DEBUG`, `SIM_TRACE=<hour> SIM_DAY= SIM_WHO=` (its header). RESULTS on
  ten sets of dice: the normal days pass every check on all ten, no failure at all on nine (one invitation to talk
  refused); "she eats more when stressed" flips with the dice: 10-26 %, about 15 % more on average (v0.2.181 17 % on
  eight), under the check's bar of 15 % on seven of the ten; on v0.2.181 it failed three times in eight.
- v0.2.183: THE 1 M GROUND ROUND WAILUA, FROM MOW & GROW (Joshua, 2026-11-27: "I am having another agent start a new
  game and it actually got better quality terrain data, so can you replace it in ours as well... at least just do this
  GDM game with the updated terrain data which looks great"; then "Then start the updated higher resolution terrain").
  Mow & Grow (CAPFlyingFun/mow-grow-family-lawn-co, f681fa2) baked NOAA's 2013 USACE topobathy lidar, 1 m, for a 3.5 km
  square round Wailua (island metres x 20125..23625, z -1750..1750; in the game x -1165..2335, z -3038..462: her
  arrival beach, the river mouth, the homes and hills behind) into 16 Terrarium tiles of 875 m (876 px, edges shared),
  filled with OUR island's heights where the lidar has none (65.1 % is lidar; none right at her arrival) and blended
  into them over 40 m, at the square's edge too. `scripts/make_wailua_lidar.py` copies them and the shoreline picture
  (2 m a pixel) into `public/island/kauai/wailua-1m/` and writes `wailua-1m.json` (9.2 MB; COPIED_FROM.md says where
  from; never edit by hand). (Beyond Extinction and TRADDOMIUM: the Mow & Grow agent's job, Joshua's call.)
  HOW IT IS DRAWN (`world/island/lidarDetail.ts` `LidarDetail`, after Mow & Grow's terrainView.ts): 16 x 16 CHUNKS of
  218.75 m, each built with more points the nearer the camera (`LIDAR_LODS`; distance to the chunk's nearest edge, the
  camera's height counted): FINE, Mow & Grow's own table, a point every metre within 170 m, then 2 m to 420, 4 to 950, 8
  to 2.1 km, 16 past; MEDIUM every 2 m within 120 m, then 4, 8, 16, 31 m (from 300, 700, 1600 m). A chunk whose detail
  should change is built again in play, NEAREST FIRST, up to 2 ms a frame (`LIDAR_BUDGET_MS`; always one). Each hangs a
  3 m SKIRT facing out from its edges (no cracks between details). Drawn with the tiles' own ground material
  (groundPaint.ts: the same colours by height and slope), only where the island tile under it is drawn. Heights kept as
  16-bit numbers (a 256th of a metre from -140 m: 24.6 MB). THE TILES LEAVE A HOLE under the square (tileStreamer.ts
  `setDetail`: its squares inside it left out of their index; the square's edges fall on every grid's corners, 8 to 64
  across) and hang a wall down from their ground ALL ALONG THE HOLE'S EDGE (`skirtGeometry`'s `removed`; their own outer
  walls inside the hole left out: they stood up out of the 1 m ground where it is lower). PICTURED both ways across the
  west edge: no crack, no wall. HEIGHTS: `heightAt` and `fineHeightAtIsland` give the 1 m ground's height wherever it is
  drawn, read off the very triangle drawn there (`heightAtIsland`, three.js's split of each square): her feet, John, the
  walls (wading, slopes), the camera's floor, the trees and the flora stand on it. THE SEA (ocean.ts `setDetailCoast`,
  `uCoastD`): inside the square the sea meets the 1 m ground's own shoreline (Mow & Grow's coast picture), not the
  island's 27 m one. LOADING (islandWorld.ts `ready`): after her tile, all 16 of its tiles, one at a time in the tiles'
  worker (`readTile`, now exported), "The island: the 1 m ground round Wailua, 3 of 16…" on the splash, then every chunk
  built for the camera (the coarsest where its tile is not in yet), then it is the ground there. Off: nothing fetched.
  SETTINGS -> WORLD -> WAILUA GROUND (`gdm.lidar`, `?lidar=fine|medium|off`, live): Fine (a computer's default), Medium
  (a phone's: a touch screen), Off (the old ~14 m ground, to compare). Readout: `1m medium · 227K · 2 ms` (its triangles
  drawn, chunks left to build, the slowest chunk built last).
  MEASURED (the built game, software test browser, 932 x 430, the island, her alone): playing 15 s in (16 tiles in);
  on the bumpiest ground near the beach (x -470, z -70: the lidar has hills of 12-24 m, the old ground there is level at
  12.6 m) the frame drew 584 K triangles with it Off, 663 K Medium (its own 227 K), 1.12 M Fine (1.34 M); a chunk built
  in 1.8 ms Medium (110 squares a side), 9-11 ms Fine (220); a live switch builds all 256 chunks at once (about a second
  here, once). HEIGHTS, 1 m / old: her arrival 1.31 / 1.31 (no lidar there), 320-400 m inland 8.9-12.2 / 6.0-7.6, 700 m
  north and 40-400 m inland 1.3-4.7 / 4.0-5.7 (the river's low ground). No errors.
  KNOWN: (1) the ground's colours are by height, and its SAND band is under 3 m: the lawns, roads and low ground behind
  the beach (1-3 m) read as sand (his palette: his call); (2) with RIVERS & LAKES on (off by default) the channels are cut
  only into the tiles' heights, not the 1 m ground; (3) trees and flora are planted on the ground as it is when they
  stream in: switching Wailua ground while they are up leaves them at the old heights until they stream again.
- v0.2.184: THE COMPACT THOUGHT BUBBLE (Joshua, 2026-11-28: "can we also have the option for a smaller/compressed
  chat/thought bubble? 💭"). Settings -> TEST TOOLS -> AI thoughts: SHOW (as before), COMPACT, HIDE (`gdm.npcThoughts`
  'on' | 'compact' | 'off', `?thoughts=compact`, live). COMPACT: two short lines in smaller letters (9 px), a tighter
  card and a smaller tail (thoughtBubble.css `.is-compact`, ThoughtBubble `setCompact`): who and what they are doing
  now, then their needs: the brain's (npc/thoughts.ts `compactThoughtLines`) "John · 🔫 Firing at target 3" / "🚽45
  💧60 🍽️70 🔋80 ⚠️30"; at home the mind's (main.ts) "John · Exercising" / "🍽️57 💧100 🚽10 🔋100", a 💤 asleep and a
  ✗ when something has just failed. MEASURED in the built game at 932 x 430: the town's bubble 185 x 100 px as Show,
  129 x 30 as Compact; at home 209 x 74 and 129 x 30; no errors.
- v0.2.187: THE OVERNIGHT BATCH, SIX HELPER AGENTS (built as v0.2.185 on claude-work; renumbered when main's v0.2.185-186,
  Edit controls for Mow & Grow, were merged in) (Joshua, 2026-11-28: "What's next to build for the game?"; "Can you use
  multiple agents to maybe work on all of the things you mentioned?"; then "save to your branch and in the morning you can
  push to main once I see the screenshots"). Each was built in its own worktree and merged into claude-work by the lead;
  each agent's full notes, files and measurements are in `docs/agents/<name>.md` (read them before changing that part).
  (1) THE BUILDER v0.9.79 (see THE BUILDER above). (2) TRAINING EARNED BY DOING, AS BEYOND EXTINCTION'S (`vitals/training.ts`,
  `trainingKeeper.ts`, `scripts/sim_training.ts`; Joshua: "like how we have in Beyond Extinction (Godot) with automatic
  gradual improvements over time"): fitness (floor 20), endurance, recovery and strength each `cap x xp / (xp + halfway)`,
  fed by real seconds of the matching effort, nothing fades; each character their own, kept as 'gdm.training.mary' /
  '.john'; the quiet cue "💪 Mary's endurance improved" for THE ONE PLAYED ONLY (Joshua: "yes", as Beyond Extinction);
  TEST TOOLS' four sliders show and set the played one's, Training speed 1x/10x/100x, Reset training. About 28 fitness
  after an hour of play, 44 after four (a sprint to empty 41 s -> 51 s); at the starting training every figure as before.
  (3) THE POSE BUILDER AND PLAYER (docs/agents/pose-builder.md): the BUILDER'S OWN pose builder, poses and file format
  through @charb (no second format): `pose-lab.html` (Settings -> TEST TOOLS -> Pose builder; Mary or John, a belly slider,
  EXPORT ALL to the share sheet), `heroine/fast/posePlayer.ts` (`heroine.poses`: `to`, `play`, `sequence`, `stop`, eased,
  weight 0..1), `heroine/poses/library/` for his `ccbs-poses.json` files. Nothing in play asks for a pose yet.
  (4) THE WAILUA REGION (docs/agents/wailua-region.md): Settings -> WORLD -> Beach sand (`gdm.beachSand`, `?sand=`): BY
  HEIGHT, the default (his rule), or BY THE SHORE (sand from the distance to the sea inside the 1 m square, worked out in a
  worker from Mow & Grow's coast picture); trees and flora re-seated whenever the 1 m ground's detail changes (before,
  half the hill trees floated up to 8 m); the region's own flora (beach, banks, lawns, hills) with its night glow.
  (5) THE PROLOGUE, SCENES 2-4 (docs/agents/prologue.md; blockout): the chamber (scan three symbols, examine the mechanism,
  the easy compare puzzle, the warning, the symbols lit), the seal (the barrier, the escape that cannot be won, the
  archway over the huge tunnel, the title card), Mary at A.R.C.H. headquarters (Day 10, READ REPORTS ends the demo; Continue
  saves `gdm.prologueScene`; `?scene=2|3|4`). HIS FLASHLIGHT IS A REAL TORCH IN HIS FIST (Joshua: "that's not how you hold a
  flashlight... we already have holding a railing and pole"): a 21.5 cm tube held with the bar grip's fingers, the thumb
  along the top (fingerTouch.ts `thumbWraps`, `wrapThumb`), its place in his fist searched once, his arm a torch-holder's.
  THE STORY'S PREGNANCY RULE (`story/chapters/chapterData.ts`; Joshua: "keep belly size at 10%, pregnancy off..., on day 13
  ... pregnancy is on and then it starts"): before Day 13 10% and not pregnant, from Day 13 on at 10%; laid on Scene 4
  without touching his Settings.
  (6) THE OUTFITS (docs/agents/outfits.md): every look re-baked on v0.9.79 (no visible change, all packed, lowest 48.6
  dB); THE GREEN AND GOLD CATSUIT (`greenGoldSuit`, its gold pieces drawn live from a stencil); JOHN'S OUTFIT, a setting
  (Settings -> HEROINE -> John's outfit, `gdm.johnOutfit`, `?john_look=`; his black and neon the default): `johnSuit`, dark
  hunter green with neon, and `johnSuitCamo`; THE A.R.C.H. EMBLEM drawn live on M1-M3 and John's suits (sharp at 1024).
  Known: a small notch at the top of the shoulder where a yoke's edge meets the sleeve.
  (7) STEP 1a, ONE PLAYABLE DOME WAVE (docs/agents/dome-wave.md; `src/mission/`, the town map only): START WAVE, 56 wisps
  and tanks from all round the sky, section damage and breaches, the city core, the Flak and Laser Lance turrets on the
  roofs, REPAIR at a section's foot, the HUD ring and the full-screen Command Radar (paused), object pools, sounds in code.
  `scripts/sim_wave.ts`: turrets alone win 2 of 40, with Blaze 37, Blaze and John 40 (turrets 55-70% of the kills). The
  11-stop colours are a reading of his words: his codes wanted.
  (8) HOME LIFE (docs/agents/home-life.md; `world/home/homeLife.ts`, `homeProps.ts`, `homeCover.ts`,
  `heroine/fast/exercisePose.ts`): eating and drinking WITH THEIR HANDS (props made in code, a full meal on a plate eaten
  with a fork at the table, a glass filled at the tap, bites and sips at her lips), EXERCISE that moves (six routines,
  gentler from 28 weeks), UNDER THE DUVET (turned back, drawn up, follows a turn), DOZING lying along the sofa, A SHOWER
  (water, washing, her skin wet), THE BELT AND GUNS OFF AT THE NIGHTSTAND for the night and, Joshua's addition ("Yes, add
  it…"), ON OR OFF ANY TIME AT HOME (TAKE OFF BELT / PUT ON BELT at their own nightstand; the AI leaves it off some
  evenings; DRAW or FIRE with it off fetches it first; always on on every other map). The household simulation: 39 of 39.
  The two thumb grips were merged side by side: home life's thumb closing as a finger does is `thumbCloses` (the body's
  `wrapThumb(hand, on)`), the torch's search is `thumbWraps` / `wrapThumb()`.
  CHECKED BY THE LEAD in the built game at 932 x 430: the island, the town, the prologue (Scene 2) and the home load with
  no errors; at home Mary took a pasta from the fridge, sat at the table and ate (food 57% -> 70%), then lay along the
  sofa; John exercised in the living room. Not seen in the check: the follow camera can go through the other person's
  head (it keeps clear of walls only).
- v0.2.189: BREEZY, JOSHUA'S OUTFIT DESIGN 3 (2026-12-08; `looks/breezy.ts`, Settings -> Outfit "Breezy harness & boots",
  `?look=breezy`; reference `docs/reference/outfits/03-harness-thigh-boots.png`). Handed over from the builder's agent
  (Joshua: "build them here (B)... this is more game specific"); started from HIS OWN EXPORT (builder v0.9.93,
  `docs/reference/characters/character-breezy-2026-12-04.json`: bikini, crop tee at its shortest sleeve, thigh-high
  stockings), worn as Mary, baked at 10 % on builder v0.9.79 (his templates are all in it). His asks: "the side
  belt/strap connector, adjust the leggings slanted shape, and colors/textures"; "fix the edges around the arms and make
  sure straight down and straight out (90°) looks good"; the hem "curves around the belly upwards towards the middle of
  the breasts". WHAT IS DONE:
  (1) THE CROP TOP PAINTED BY CODE (`paintCrop`): the builder's crop at its least sleeve was ragged over her shoulders
  and drew a hole at her cleavage. Its HEM 0.6 up her trunk in front, 0.59 behind, rising to a round BELL under the middle
  of her bust (`CROP.archTop` 0.66, `archHalf` 30 degrees, a cosine); its ARMHOLE where her arm carries half of her skin
  (paintMask.ts `armShare`: her skin weights' share on her arm's bones, smoothed over her triangles near her arms' roots,
  `ARM_SHARE_SMOOTHING` 30; away from them plainly 0 or 1, as a raw share under her bust bent the hem); a collar up her
  neck. Clean with her arms down and straight out (a gentle wave of about 1 cm at the front of the armhole).
  (2) A FIX FOR EVERY PAINTED EDGE: measureSkin now reads her points AS THE ROOM DRAWS THEM (paintMask.ts `drawnPoints`:
  `position` plus her body shapes at their weights). The room still draws a few of her body shapes over `position`,
  MEASURED up to 7 mm under her bust, each point its own amount: a level hem worked out on `position` alone came out
  torn on her (a few mm of teeth); now the drawn points match the room's own capture to 0.4 mm and the hem is clean.
  Every code-painted look (and the live bands and waist) is measured this way at its next re-bake.
  (3) THE STOCKINGS' SLANTED TOPS (`paintStockingTops`): the builder's agent's numbers (its LEG_SLANT, 2026-12-08): from
  his LEG TOP 0.21, 0.1 of her leg higher outside, 0.04 lower in front, 0.12 lower inside, 0.06 higher behind
  (`stockingTop`, a fit through the four); painted down past her knee over his stockings, now started at 0.5 under it,
  their top band off.
  (4) THE SIDE STRAPS IN 3D (beltGear.ts `SIDE_STRAP`, `BeltGearSource.sideStraps`, looks/gear.ts `breezy.sideStraps`):
  first drawn as a live band (paint the game draws): clean at 10 %, but at 100 % and up torn with its width wandering,
  as the builder's belly shape slides her skin's points over her bump's flank each by its own amount. Now a strap pinned
  to her skin as the belt is: its spots chosen once on her shape as baked and riding it; each time it is laid its middle
  line is SMOOTHED along its length (40 passes, ends kept), any move into her taken back (so it is TAUT: straight across
  a hollow, resting on a rise), its width laid out square to it in metres. From 33.5 cm over her hip joints (the
  crop's hem at her sides) to 2.2 cm (on her bikini's band, the belt), 64 degrees round her at the top to 78 at the
  bottom (now 90 at both, below); navy, its edges pale blue. THEN, HIS FIRST LOOK (Joshua, 2026-12-08: "it's missing the belt buckle look...
  since our bottom is a little thinner then the reference, maybe modify the bottom thinner going thicker higher up";
  "You also have the side straps latching to the front edge of the breast cups which look weird"): it WIDENS evenly from
  1.2 cm at the bottom to 3.2 cm at the top (`halfTop`, `halfBottom`); its top moved round from 50 to 64 degrees, off her
  cups onto the navy band under them; a SILVER BUCKLE at each end (`SIDE_STRAP.topBuckle`, `bottomBuckle`: a rectangular
  frame over the strap's end, square to it, laid on its frame each time, the bottom one with a prong bar across, set on
  the top edge of her belt). Pictured at 10, 100 and 200 %: on her sides behind her bump, never under it.
  THEN, HIS SECOND LOOK (his circled picture: "the top and bottom are flush with the top and bottom so it looks off and
  like it doesn't belong"): the top buckle had filled the navy band from her top's hem to her cup's edge, and the strap
  ended on her bare skin 2 cm over her belt. Now each end OVERLAPS what it latches to: the strap runs up from 35.2 cm,
  in under her cup, and its top buckle hangs ACROSS her top's hem (its middle at 31.8 cm, `topBuckleAboveHips`: about
  half a centimetre over the hem, the rest under it); at the bottom it runs down OVER her belt (`bottomOnBelt`: to the
  belt's middle height there, lifted onto its face, `SIDE_STRAP.overBelt`), its buckle hooked over the belt's top edge.
  Two fixes on the way: its bottom rows may be pinned to her hips' skin, which her thigh bones carry much of (it took
  only trunk skin, so its end was held 2 cm up); and a buckle is laid on the ROW NEAREST ITS HEIGHT (laid on the end row
  and moved 2 cm along its way down, the top one went into her: that row lies on the underside of her bust).
  THEN (his: "Shift the strap so the top and bottom are directly on each side of her… it's too far forward still";
  "if her hands are to her side, you won't really see them… halfway between front and back"): STRAIGHT DOWN HER SIDE,
  90 degrees round her at both ends (`turnTop`, `turnBottom`); the hem is a little lower there, so its top buckle's
  middle is at 30.6 cm. Pictured at 10, 150 and 200 %: on her side behind her bump, hidden by her arm from the front.
  (5) HER COLOURS, read off his reference (`BREEZY_COLOURS`): a slate navy #363b4f in the builder's smooth Flat cloth (a
  leather's sheen, `clothShine.trim` 0.32), SILVER #c3c1c9 cups (a round patch about each breast's tip, measured from
  her skin: `paintSilver`, `CUPS`, a navy V between and a navy band under them) and knee panels, a pale blue #8fc4ff
  line down each boot (`BOOT_LINE`). Gear (looks/gear.ts `breezy`): her belt is her bikini's waistband, slung low,
  navy with a silver buckle; one holster (right), no pouches; Look 2's fitted set (`design: 'anime'`) in her colours:
  MAROON #7a2632 shoulder plates edged silver, navy bracers banded maroon, LOW navy boots with small heels (`bootTop`
  0.72, so her painted boot legs show; their toes take the maroon too). Her sneakers off (`shoes: 'none'`).
  ALSO: PaintSurface `legLength` and `position(v)`; `trunkPlace(v, out, evenArm)`. Thumbnails, skin height and packed
  pictures made (lowest 48.6 dB). KNOWN: at 100 % and up the crop's painted hem under her bust is wavy (the same slide;
  as Mary's crop tees); the reference's stiletto heels, glowing lines and buckles not done; all colours his to judge.
- v0.2.190: THE LAST THREE OUTFITS, THE CRIMSON CROP JACKET, THE FANTASY STAR KNIGHT AND THE SUPERHERO VANGUARD (Joshua,
  2026-12-08: "Let's go ahead and finish up the last 3"; worn as Mary, baked at 10 % on builder v0.9.79; in Settings ->
  Outfit with thumbnails, after Breezy; each `?look=`). Their colours are read off his references: all his to judge.
  (1) THE CRIMSON CROP JACKET (`looks/cropJacket.ts`, `?look=cropJacket`; `docs/reference/outfits/01-crop-jacket-red-
  black.png`): his M5 under-belly leggings in charcoal, their top drawn live under her belly as M5's (`liveWaist`), and
  a cropped jacket PAINTED BY CODE: crimson #5c1723, its hem just under her bust rising in a bell under its middle
  (`JACKET`, `jacketHem`), a stand-up collar, a charcoal #2d2c32 hem band and side panels under her arms, pale glowing
  #d6eeff lines along the panels' seams and over the hem band, the sleeves crimson outside and charcoal under, a silver
  zip, collar edge and strap on each upper arm; crimson stripes down the leggings' outsides with silver piping and a
  glowing stretch on each thigh. THIN SHAPES AS EDGES OF WHOLE LAYERS: a line a few mm wide painted as a stripe tore
  across her back (her skin's points about 1 cm apart there), so every band and line on her trunk is where one layer's
  single edge shows past the next's (crimson / charcoal / glow / crimson again / silver, the comment in the file); her
  arms and legs, more finely pointed, keep plain lines. Her NECK's measure reaches a hand's width down her chest, so it
  is used only from just under her neck's base (`onNeck`: it had torn the hem). Gear (`cropJacket`): Look 2's fitted set
  in her colours, its shoulder plates and wrist guards in SILVER METAL edged charcoal (suitGear.ts `metal`, `cuffFrom`
  0.72, new), charcoal gloves, crimson boots with silver piping to under her knee (`bootTop` 0.4); a crimson belt with a
  silver buckle, one holster, no pouches.
  ITS HEM BAND UNDER HER BUST, DRAWN LIVE (Joshua, his circled pictures: "check under the breasts on these images… it
  gets off with a larger belly"): from 100 % the band's bottom edge broke into teeth of charcoal and skin. MEASURED (the
  lab, her skin's points round the hem as baked and as they lie now): the builder's belly shape moves that skin
  unevenly, each point up to about a centimetre off its neighbours at 200 %, and the skin just under the hem pushed out
  over it (2-3.4 cm further forward than the skin above). Paint and front panels both ride her skin, so both came out in
  teeth there (a panel laid as the Star Knight's was tried, in test colours: the same teeth). NOW the band, its glowing
  line and the zip through it are a picture (`scripts/make_crop_jacket_stencil.py`, `public/stencils/crop-jacket-front.png`,
  its lines MEASURED on the band as painted at 10 %) laid on her SHAPE AS IT IS NOW in front (a level cut across her,
  clean at any belly) and RIDING HER SKIN round her side (frontPanels.ts `nowWithin` 8.5-12.5 cm out from her middle,
  `nowMoving`: on her shape now as she moves too, her belly's tilt and sway; see THE FRONT PANELS' PLACE below); drawn over her bare skin too (`onSkin`: her skin's pores, shine and normal left off under it,
  `GDM_PANELS_SKIN` in skinTexture.ts and skinShine.ts); and the jacket's own painted edge RAISED three quarters of the
  way up the band (cropJacket.ts `FRONT_LIFT`, full to 70 degrees round her, eased out by 84 where the picture fades
  with her side), so as her skin moves under the band its teeth stay under it. At 10 % it lies where the painted band
  did. Pictured close at 10, 100, 150 and 200 % from her front, three-quarter and side, and whole.
  THE GLOWING LINES UP HER SHOULDERS (the same day, "fix the remaining little issues first"): painted as stripes a
  centimetre wide they came out in dashes over her shoulders (her points about a centimetre apart there). Now her side
  panels are carried on up over her shoulders as CRIMSON (cropJacket.ts `shoulder`: the charcoal and the glow left off
  it), so the panels' glowing seams run on up its edges, each line's two edges two layers' own (the glow's, the crimson
  over it), to 0.96 of her trunk in front and 0.94 behind (`lineTop`). And the top crimson layer (5) now covers her
  collar and the tops of her sleeves as the crimson under it does: where her trunk's measure hands over to her neck's
  or arm's, the charcoal and glow under it faded out with it and the glow showed as a faint light line across her upper
  chest and back. KNOWN: the boots a little bulky (left as they are).
  (2) THE FANTASY STAR KNIGHT (`looks/starKnight.ts`, `?look=starKnight`; look 3 of `04-four-looks-board.png`): the
  builder's drawn catsuit in black #151317, a turtleneck; DRAWN LIVE on her front (frontPanels.ts, the picture from
  `scripts/make_star_knight_stencil.py`, `public/stencils/star-knight-front.png`): a crimson #7d1c2b cup over each breast
  and crimson down each side of her waist, edged gold #c9a24f, a gold crest between her breasts, a gold V from her collar
  to it, two gold lines down her belly, gold filigree over the crimson, his gold glitter on the gold. Gear (`starKnight`):
  gold METAL shoulder plates and long bracers, a black collar edged gold, black gloves, knee plates in a darker gold edged
  bright (suitGear.ts `kneePlate`, new), black knee boots with small heels and gold piping, a dark leather belt with gold,
  one holster, no pouches; and THE CAPE: Look 2's hip panels made a crimson cape lined darker #3e0d16, from her belt round
  her sides to her back's middle (98-180 degrees, where the two meet), 0.68 m below her hip joints (mid-calf), each
  swinging with its own thigh (suitGear.ts `hipPanelColour`, `hipPanelDown`, `hipPanelArc`, new). Pictured at 10, 100
  and 200 %: the panels stretch over her bump as paint does. HER CUPS ON HER SHAPE NOW (frontPanels.ts `nowAbove`
  0.48-0.6 of her trunk; see THE FRONT PANELS' PLACE below): riding her skin, the cups' lower edges were pulled down
  onto her belly in drips at 150 and 200 %; her side panels and belly lines still ride her belly. HER LOWER LEGS PUSH
  THE CAPE OUT (suitGear.ts `legRoom`, `legMost`, `pushEase`, `legPush`): running, her heels came up behind her through
  it; each panel now also swings out far enough to clear her knee, the middle of her shin and her ankle on both sides
  (7, 7 and 9 cm of room for her calf and boot) wherever they come up under it, quickly (pushEase 80), back down at its
  own ease. MEASURED (120 frames at each pace, how far short of clearing them with that room): walk 0.4 degrees at most,
  jog 0, run 0.8, sprint 1.5, sprint at 150 % 1.9; standing 0 (it hangs as before). Look 2's short panels as before.
  (3) THE SUPERHERO VANGUARD (`looks/vanguard.ts`, `?look=vanguard`; look 4 of the same board): the builder's drawn
  catsuit in navy #1d2848, a turtleneck; PAINTED BY CODE: a red #a51d2b panel down each side of her trunk from over her
  shoulder to her hip, in at her waist, a gold line down its front edge (the gold layer is the panel grown by the line's
  width, the red over it the panel: two clean edges, `VANGUARD`), her upper arms red but their inner side, the front of
  each leg red from mid-thigh to under her knee with a gold line along its top, a gold line down the front of each thigh.
  HER EMBLEM IS OUR OWN, DRAWN LIVE (`scripts/make_vanguard_stencil.py`, `public/stencils/vanguard-front.png`): his
  board's emblem is a known hero's star, so a WINGED V (for Vanguard) with a diamond over its notch, gold, high on her
  chest. Gold lines on her front were tried and taken out (seen from her front, a line under each breast fell on her
  breast's underside and her ribs alike; one down her middle smeared where her breasts come near her middle and went
  blotchy over a big belly). Gear (`vanguard`): SILVER metal shoulder plates and wrist guards edged red, red gloves, a red
  collar edged gold, silver knee guards edged gold, navy knee boots with small heels, gold piping and SILVER TOES
  (suitGear.ts `bootToe`, new: her gloves' red there read loud), a dark leather belt with silver fittings and its
  pouches, one holster.
  THE HIGH-NECKED CATSUITS' FILL FROM 0.55 (catsuit.ts `catsuitLook`, the same day): a thin line of her skin showed across
  under her breasts at every belly, the bottom of the builder's gap under the high neck, which the fill from 0.7 left;
  from 0.55, as Mary's suits' fill, it is gone. Baked again: the Vanguard, the Star Knight, the green and gold, and the
  bronze, gold, black and silver High.
  THE FRONT PANELS' PLACE (shapedBody.ts `panelAt`, `setPanelRegion`, `measurePanelShift`; the attribute `panelRest`,
  four numbers a point): panels that ride her skin are no longer laid on where each point was as baked (`knitRest`),
  but on its place now LESS HER SKIN'S MOTION SINCE THE BAKE, SMOOTHED over about 2 cm: each point's motion spread onto
  a grid of 1.5 cm cubes round her trunk, the grid blurred, read back (`PANEL_SHIFT_CELL`, `PANEL_SHIFT_BLUR`; about
  10 ms each time her shape changes; over her own triangles, 48 passes, it was 140 ms and more). They still ride her
  belly, but an edge drawn is moved only by the smoothed motion: over a big belly the builder moves neighbouring points
  unevenly (up to a centimetre apart), and riding each one exactly put teeth in every edge under her bust. At her baked
  belly it is exactly as before. A look may lay them ON HER SHAPE AS IT IS NOW from a height up (`nowAbove`) and within
  so far of her middle (`nowWithin`), blended into the ride, on the CPU (still riding her breathing and her bust's
  bounce), or as she moves too (`nowMoving`: the fourth number, how much of her motion shapes, added by the graphics
  chip each frame, are not ridden there). `onShapeNow` (all on her shape now, in the shader) is kept, used by no look.
  The green and gold suit and the Vanguard's emblem ride the same way (pictured at 200 %: clean).
  Skin heights, packed pictures and thumbnails made for all three, and for the four High catsuits and the green and gold.
- v0.2.191: MATCHING OUTFIT COLOURS FOR MARY AND JOHN, ONE BAKE EVERY COLOUR (Joshua, 2026-12-09: "Please create the
  following shared color variants for both Mary and John: Electric Blue, Bright Orange, Red, Neon Green, Hunter Green.
  Optional additional colors: Purple, Gold, White/Silver, Black/Stealth... primarily a recoloring task... separate the
  outfit style from its color palette... reuse textures, materials and geometry"; his order: the colours first, then
  checked at 0-200 %, then pictures of both in all five, and only then the lightweight export (for TOTL: Legacy, Team
  Orange = Bright Orange, Team Lettuce = Neon Green) and the weapon grips, which are NOT started). `looks/palettes.ts`.
  (1) A LOOK'S ACCENT (heroineLook.ts `palette: { accent }`): the one colour of its stripes, bands and trim that a palette
  changes. Mary's catsuits M1 teal, M2 orange, M3 red (marySuits.ts), and JOHN'S BLACK SUIT (johnSuit.ts
  `johnSuitBlack`, `johnSuitLook(suit, neon, palette)`): the board's J1 as drawn there, in Mary's catsuits' black #121316
  with his neon, so he matches her suits (his hunter green suit keeps its own colours: a hunter green trim would be lost
  on it). Baked once in its own colours, as before.
  (2) ITS PALETTE MASK (`scripts/make_palette_mask.py <look>`; the bake page's `?palette_mask=1`, bakeLook.ts
  `bakePaletteMask`): her colour picture baked TWICE in one run, as it is and with the accent swapped for the farthest
  corner of the colour cube (`keyedLook`, `farCorner`); where they differ, in linear light, is the share of each texel that
  is the accent, its soft edges included: `palette.png`, 2048, one gray, about 160-230 KB; look.json `palette` and
  `files.palette`. The script checks it against the look's STORED picture and warns if over 2 % of its accent is left
  out (a stored bake painted differently): M1 0.06 %, M2 0.09 %, M3 0.14 %, John 0.02 %. RE-RUN IT AFTER RE-BAKING A LOOK.
  (3) IN THE GAME (outfitMaterial.ts `PaletteShift`, the `palette` uniforms; bakedLook.ts `loadPaletteMask`: a one-channel
  texture at the Character textures size, a quarter of a colour one): right after her colour is read,
  `colour += mask x (new - accent)`, in linear light: a texel that is part accent and part its neighbour comes out exactly
  part new colour and part neighbour, its edges and mipmaps right, any shading baked in kept. Her LIVE SIDE BAND takes the
  new colour when it is the accent (Mary's three), and the GEAR is made again in it (gear.ts `paletteGear`: the belt's
  fittings, holsters and pouches, the guns' glow, the boots' band, John's soles a dark shade of it, the A.R.C.H. emblem).
  One texture read and two lines of shader; nothing per colour downloaded or kept.
  (4) THE PALETTES (GAME TUNING, first readings of their names, his to judge): Electric Blue #1a6dff, Bright Orange #ff7a00,
  Red #e0141c, Neon Green #39ff14, Hunter Green #3a6b42 (a touch lighter than the named #355e3b, which was lost on the
  black), Purple #8b3dff, Gold #e0a92a, White / Silver #dde2ea, Black / Stealth #3b3e46.
  (5) SETTINGS -> HEROINE: OUTFIT COLOUR (`gdm.palette`, `?palette=`; 'original' her own) as a row of round swatches under
  the outfit pictures; JOHN'S OUTFIT gains "Black suit (any colour)"; JOHN'S OUTFIT COLOUR (`gdm.johnPalette`,
  `?john_palette=`): MATCH MARY, the default, or his own. Live: a change remakes her (or him) as an outfit change does
  (main.ts `paletteOf`, `johnPaletteNow`), only when the outfit worn takes a palette. The heroine lab: `?palette=red` or
  `?palette=%23ff00aa`.
  (6) HER PAINT MEASURED AS IT WAS APPROVED (heroineLook.ts `paintWithoutShapes`; paintMask.ts `measureSkin(skin,
  withShapes)`): re-baked on today's code, M1 LOST the teal yoke across the top of her chest that Joshua approved (since
  v0.2.189 every code-painted look is measured where the room draws her, her body shapes laid on, and her paint came out
  a little higher). Mary's three suits and John's suits now keep the old measure: re-baked so, M1 is the stored bake to
  58 dB (no texel off by more than 20 of 255). Their stored bakes are untouched; only the masks and John's black suit are
  new. OTHER LOOKS PAINTED BY CODE BEFORE v0.2.189 WILL CHANGE THE SAME WAY AT THEIR NEXT RE-BAKE: picture them first.
  CHECKED in the heroine lab: every look in all nine colours (front, three-quarter, back), and M1, M2, M3 at bellies 0, 30,
  60, 100, 150 and 200 % (front, three-quarter, side, back): the recolour rides the paint as it stretches, her side band
  keeps its width, no new clipping; close up at 150 % the edges clean, no teal left at them. In the BUILT game at 932 x 430
  (town, Mary in M1, John in his black suit matching her): the swatches in Settings, Electric Blue picked, both changed in
  about 8 s, no errors. NEXT (his order, not started): the lightweight character export for TOTL: Legacy, then reusable
  weapon grips and holding poses.
- v0.2.192: MARY AND JOHN EXPORTED FOR TOTL: LEGACY, AND THE OLDER PAINT RECIPES WRITTEN DOWN (Joshua, 2026-12-09: "let's
  focus on preparing lightweight character exports for TOTL: Legacy... male and female character models, existing
  skeletons and finger bones, one compatible athletic suit for each, shared color masks and palette definitions, existing
  movement animations, female belly morph support from 0-200%, materials, textures and required metadata... Prefer
  reusable GLB/glTF assets rather than requiring TOTL to import the entire CCBS builder or GDM engine. Please preserve the
  A.R.C.H. emblem... Agricultural Research and Competitive Harvesting"; "document which older outfit recipes could be
  affected when they are re-baked"). (1) THE EXPORT: `exports/totl-legacy/` (its README.md has everything TOTL needs):
  `mary.glb` 1.74 MB (M1, 63,938 triangles, 12 draws, 68 bones, belly 0-200 % as 8 morph targets `belly_25`..`belly_200`,
  15 clips: idle/walk/jog/run/sprint at bellies 0, 100, 200 as `walk`, `walk@100`, `walk@200`), `john.glb` 1.05 MB (his
  black J1, 47,980 triangles, 69 bones, 5 clips), a palette mask beside each, `palettes.json`, `totlCharacters.ts` (three.js
  only: `loadTotlCharacter`, `instance(palette)`, `setPalette`, `setBelly`, `play`, `bone`). MADE BY `scripts/export_totl.py`
  (with `npm run dev`), which drives `src/export/totlExport.ts` in the heroine lab (`heroineLab.ts` `exportTotl`) on the
  fast heroine made in a far-off KEY colour, then packs each GLB with gltfpack 1.3 (meshopt; `npx`), the plain GLB kept in
  `exports/totl-legacy/unpacked/` (git-ignored). WHAT IT DOES: her skeleton in its bind pose, every bone named
  (`hips`, `spine2`, `shoulder_R`, `hand_R` the wrist, `palm_R` the hand the fingers hang from, `index1_R`..`indexTip_R`,
  `toes_R`...; fastHeroine.ts `exportSource`); her body lightened by GDM's own DetailMaker (12 %, bust/belly 35, head 40,
  hands 30); her shape read at each belly key as GDM shapes her (the live body's weights); her pictures drawn by GDM's OWN
  MATERIAL into her texture layout (`renderUv`: the vertex shader puts each point at its map place), at 2048 then shrunk to
  1024: colour (JPEG), roughness/metal (PNG), normal (her baked one); her hair (GDM's light hair, its colour baked into its
  picture by the builder's ramp, 512, each card twice, wound both ways with the same normals: one-sided it lights as GDM's
  hair patch does); the A.R.C.H. emblem as a sticker (`emblem-mark` in her accent, `emblem-letters`); the boots
  (suitGear) on their bones, CUT at their edges' middles into the boot's colours and `accent` (and `accent-sole`, a 0.3
  shade, John's soles); her clips sampled at 1/60 s over one stride, kept at 30 a second, in place. FOUND AND FIXED ON THE
  WAY, each pictured in the plain test page (`Game/totl-test.html`, DEV ONLY: vite.config.ts `DEV_ONLY`, so its 3 MB of
  GLBs never ship): (a) a THIN RED LINE ALONG EVERY STRIPE in Bright Orange: JPEG keeps colour at half size, and the mask
  measured on the render said "all accent" where the JPEG had darkened the texel, so the shift took its green and blue
  away. The mask is now measured again on the colour picture AS STORED (the exporter's own JPEG, quality 0.92) within 8
  texels of the accent (`paletteMask`, `asJpeg`); (b) red and magenta fringes on the boots (corners left in the key
  colour); (c) dark hair cards over her cheek from her side (a double-sided glTF material turns a card's normal round);
  (d) the clips were taken after her last belly key, at 200 % (her stride 0.77 m, not 1.17); (e) a dark boot read as a
  dark sole in linear light (compared in sRGB now). TESTED (plain three.js, packed files): both in 0.2-0.3 s, no errors;
  every palette clean to the stripes' edges; bellies 0-200; every clip; TOTL's top-down and angled views at 430 x 932.
  (2) THE OLDER PAINT RECIPES: `docs/PAINT_RECIPES.md`, measured with the bake page's `?paint_diff=1`: graySuit,
  shadowSuit, spaceHeroine and the six casual tops (their live bands too) changed at a re-bake, so ALL NINE ARE FLAGGED
  `paintWithoutShapes` now (Joshua: "please protect those nine existing outfits"; CHECKED: shadowSuit re-baked the same
  to the texel, maryCasualPolo 58.4 dB, its live band 14 bytes of 113,112; stored bakes put back unchanged); and the
  versioning plan (`paintRecipe: 1 | 2`, later). NEXT (his order): the reusable weapon
  grip and arm positioning system.
- v0.2.193 (the TOTL export only; the game is unchanged): PREGNANCY ON AND OFF IN THE TOTL EXPORT (Joshua,
  2026-12-09: "preserve the separate Pregnancy ON/OFF setting from CCBS/GDM, not just the 0–200% belly morph slider").
  The export now shapes Mary with her LIVE BODY attached (totlExport.ts `live`, the lab opens it: before, the lab had none
  and her belly targets were the bake's few size shapes), reads every belly key with pregnancy off and on, and writes
  `pregnant_N` targets (the difference) beside `belly_N`. MEASURED: the only difference is her navel pressed out, 0 mm
  at 0 %, 0.9 / 6.3 / 11.6 / 15.0 at 25-100 %, 16.1 from 125 %. FOUND ON THE WAY: (1) the builder smooths the fold under
  her breasts in a WORKER (bodyCrease.ts), which answers in real time, so a live shape read 0.2 s after a change (as
  liveBody.ts reads it) may or may not have it: two readings of one shape differed by up to 18 mm on one side of her
  waist. The export now waits for it (`settle`) and checks its base read twice (0.45 mm). In the GAME her live shape is
  still read 0.2 s after a change: on a phone the worker may land after it (her fold unsmoothed until the next change):
  NOT CHANGED, his call. (2) The runtime read its belly keys from the last mesh (the emblem's 8): from every mesh now.
  Far versions `mary-far.glb` (0.20 MB) and `john-far.glb` (0.09 MB) for TOTL's zoomed-out camera (totlExport.ts `far`);
  every GLB packed with `-vtf` (its texture layout as plain numbers: quantized, gltfpack moved it with a texture
  transform on each material, which the far version, wearing the full one's materials, cannot share; and `-kv` on the
  far ones, which have no pictures of their own, so their layout is not dropped). In TOTL: v0.3.30 on its branch
  `claude/characters` (docs/CHARACTERS.md there), a PR into its `claude/typescript`.
- [THE HOMESTEAD LAB AND ITS FARM WERE TAKEN OUT IN v0.2.212: kept here as history] v0.2.194 (on main since 2026-12-10, Joshua: "Looks awesome!! Good to push"; not in TOTL yet): THE HOMESTEAD LAB, TOTL'S
  REVISION B FARMHOUSE AS A ROOM OF GDM (Joshua, 2026-12-09, with ChatGPT's handoff and material pack: "reuse our existing
  GDM house functions, character brains, interactions, first-person and third-person controls to create an isolated
  Homestead Lab... Use the Revision B JSON and blueprints for the actual geometry, and the approved Concept B images for
  the visual appearance"; "Do not integrate it into TOTL yet"). Settings -> WORLD -> Map -> Homestead Lab (`?map=homestead`).
  `src/world/homestead/` (its README.md: what it reuses, what TOTL would need): `homesteadLayout.ts` the blueprint as a
  GDM HomeLayout (pure data: rooms, the shell's and partitions' walls, D01-D06, the 28 pieces as smart objects with slots,
  props, the sectional's collision slices `shapes`, potted plants, the 40 x 40 m plot, spawn/entry/return anchors);
  `homesteadMaterials.ts` the pack's 20 materials, one each, shared (pictures at the World textures size; the metals reflect
  one small RoomEnvironment; GLOW WITHOUT TONE MAPPING: the pack's emissive 2.0 burned the orange neon yellow in GDM's
  untone-mapped renderer, so glows are at 1 with their lit colour at a tenth); `homesteadScene.ts` the drawn house (a
  HomeScene: main.ts runs it as the Fishers' home, same minds, walls, walk grid, chairs, home life, prompt, doors), plus
  `ceilingAt` (2.8 m, the living room's vault to 3.6 m, none outside: the camera kept under it) and `view` (THE ROOF
  LIFTED for a view from above: Settings -> WORLD -> Homestead view from above, Auto / Roof on / Cutaway, `gdm.homesteadView`,
  `?hs_view=`; in Auto and Cutaway the TOP and DRONE cameras (AUTO aim's CAM) are let up over the walls and roof). The
  data as it came: `data/homestead-revB.json`, `data/materials-revB.json`; pictures `public/homestead/textures/` (0.7 MB,
  kept offline on first use); blueprints, art and notes `docs/reference/homestead-revB/` (its TEST_REPORT.md).
  CHANGED IN THE HOME STACK (the Fishers' home unchanged: its 39 household checks pass): turned wall pieces
  (homeBlocks.ts `wallBlock`), `HomeLayout.shapes`/`props` (`floorBlock`, `layoutBlocks`), room kinds office/utility, a body
  let out of a multi-box seat it got up from (homeMindBody.ts, `shapes` only), a bed's own duvet colour (`duvet:#rrggbb`,
  homeLife.ts), `HomeScene.ceilingAt?`/`view?`. The household simulation runs it: `SIM_HOME=homestead` (38 of 38; its
  pantry check now finds any home's fridge and pantry; the belt check only for someone with a nightstand).
  LIMITS (in the report): the double bed is used from its east side only, John has no nightstand (belt kept on at night,
  sleeps in the spare bed); the sectional's three middle seats (USED SINCE v0.2.195) and the stools and two south dining
  chairs are not used; the fridge is counter-height (the blueprint's); its walls and roof cast no shadow (as the Fishers').
- [THE HOMESTEAD LAB AND ITS FARM WERE TAKEN OUT IN v0.2.212: kept here as history] v0.2.195: THE HOMESTEAD POLISHED: NO FLICKER AT THE DOORS, EVERY THING REACHED, ALL FIVE SOFA SEATS, THE SHOWER'S MIDDLE
  (Joshua, 2026-12-10, after playing v0.2.194: smooth, but "a few issues around the couch getting in and out... the
  animation sitting down in the chair and couch, and Z fighting at all the doors and stuff. Need to make sure everywhere
  is reachable and the AI [can] walk around and do all the different tasks like sit on the couch, actually stand in the
  middle of the shower vs right in front of the door... run all the commands, take screenshots as it does each one, look
  for errors, check routes and walking paths and no obstacles or furniture in the way"). FOUND AND FIXED:
  (1) THE FLICKER (homesteadScene.ts): two faces in one plane facing the same way. Found by a test that gathers every
  triangle of the house and lists overlapping faces of different meshes in one plane (/tmp script, `coplanar.mjs`): the
  door frames' inside edges lay exactly on the walls' ends and the lintels' undersides (now they LINE the opening, 1 cm
  inside: `doorFrame`, `LINING`); the blueprint's partition centre lines run to the shell's OUTER face, so each
  partition's end (a 15 cm strip the wall's height) and its coves' ends lay on the outside of the house (now 1 cm inside the
  shell: `inShell`); the gable's and header's tops on the raised roof's top (the roof now stops at their inside faces and
  a cap covers each: champagne at the front, graphite at the back); the vault and the ceilings beside it in the header's
  underside; the plinth 2 mm under the porch (now 1 cm); the cyan and orange coves where they cross; the pots' rims; the
  green light in the bath tiles; the first path stone in the porch. Left: only faces inside the walls, never seen.
  (2) THE KITCHEN HAD ONE WAY IN, ONE BODY WIDE: 0.74 m between the stools and the dining table (the island stands 0.2 m
  from the counter's corner, the south chairs against the glazing); two meeting in it stood face to face and gave up ("no
  way to the fridge", "no way to the sectional sofa", the one in his screenshot; the household simulation found the same
  on SIM_SEED=1). FURNITURE NUDGED (homesteadLayout.ts `NUDGED`; the blueprint's own note: "Furniture footprints are
  proposed; check navigation with actual GDM colliders"): the stools 0.22 m north, tucked under the island's overhanging
  top; the dining set 0.12 m south: 1.08 m, two can pass. The table tidied from its EAST end (from the middle of that way
  the one tidying blocked it); the dining window's look spot moved east to 14.75 (at 14.3 it stood where dining chair 2
  is pulled out to, and whoever went to sit there gave up).
  (3) ALL FIVE SOFA SEATS: LOW FURNITURE (homeLayout.ts `FloorBox.low`, homeBlocks.ts `LOW_CLEAR` 0.12, `clearOf`;
  homeNav.ts): a coffee table, a sofa's seat or arm in front of its back keeps a body's middle only 0.12 m off it (its
  legs clear it, its body and belly may be over it), not 0.3. The sectional's slices are each a low front and a tall back
  (`SECTIONAL_BACK`, a back under 5 cm left out: one stood 3 cm into the only way out of the office door), the coffee
  table three low boxes (its rounded ends) and NUDGED 0.15 m north. So a body walks the 0.46-0.55 m between the sofa and
  the table, from EITHER end (with its arms tall the west end was closed: two in front of the sofa had no way past each
  other), to any of the five seats (seats 2-4 come at from just in front of their own spot). The squares beside low
  furniture are walked at FOUR TIMES the cost (homeNav.ts `tight`, `TIGHT_COST`; and its straightened lines keep off them
  unless the way went through them), so only a way to a seat goes between the sofa and the table.
  (4) HER BELLY AT THE SHOWER'S DOOR, and short of a dining chair (homeBlocks.ts `move`): her belly's circle (v0.2.182) was
  let in only where her body was let in, so at 200 % it met the shower's front 0.93 m from its middle and she stood at its
  door (both homes); now the thing she uses lets her belly in near its spot too. And it may meet the chair she is taking
  hold of (`WalkerWalls.bellyPast`, set by homeMindBody.ts): it stopped her 12 cm short of beside a chair's back.
  (5) Her belly no longer moves her off the open floor's exercise spot or a window (homeMindBody.ts `bellyKeptOff`: a ray
  from the mat's middle to "its front" started inside it: 1.3 m off the mat).
  THE SIMULATION (scripts/sim_household.ts): a new scenario, TASKS (`node /tmp/sim_household.mjs tasks`, only when named;
  `SIM_TASK=<thing id>`, `SIM_TASK_TRACE=<room>`, `SIM_TASK_BELLY=0.45`): every button of every thing's prompt (and a snack
  and a full meal from the fridge and pantry), asked as the prompt asks it (`doNow`), from the middle of every room, with
  a flat front and the biggest belly; the walk timed, where she stands as she begins, let go of after 20 s
  (`stopNow` and the body's `release`, as main.ts `stopAsked`) and up again within 30 s. Its body now has a belly as the
  game's walls do (`walls.belly`): without it the simulation never saw the shower's door. RESULTS: Homestead 576 asks from
  8 rooms, Fishers' home 864 from 9, all done; Homestead 38 of 38, Fishers' 39 of 39; on 12 SIM_SEEDs of the Homestead's
  days no "no way", nobody inside the furniture or on top of each other (before: on 8 seeds, 10 kinds of "no way", one
  of each). "She eats more when stressed" still flips with the dice (4 of 12), as it does in the Fishers' home.
  IN THE BUILT GAME (each thing asked of the one played, and of John, pictures at each stage; see the test report): all
  five sofa seats, the shower (in its middle at 0 and 200 %), the toilet, the vanity, both dining chairs (at 200 % too),
  the desk chair, the kitchen sink, the fridge and pantry, a pasta eaten at the table, the open floor, the windows, the
  bed and nightstand; no errors.
- v0.2.196: HAIRSTYLES AND HAIR COLOURS ON ANY OUTFIT, NO RE-BAKE (Joshua, 2026-12-10: "can I have multiple/random hair
  styles, colors, and facial features without rebaking 30+ times since it's separate from outfits?"; then "hair style
  and color first… if I did one male and female character per team, they would look exactly the same except for the
  outfit color… Let's use all colors, but only these styles… Female: All hairstyles - no bald… Male: Crew cut, Buzz cut,
  Side part, Slicked back, Curly top, Man bun"). Hair was never part of a bake: an outfit only names its hair (look.json
  `hair`) and the game loads that style's own file and colours it (fast/fastHair.ts). `heroine/looks/hairChoices.ts`
  (pure): MARY_HAIR_STYLES her six (ponytail, wavy low ponytail, long loose, braid, high bun, bob), JOHN_HAIR_STYLES
  his six, HAIR_COLOUR_CHOICES the builder's sixteen swatches (hairColours.ts), `hairWorn` (Settings' keys -> the style,
  folder, colour and length worn; a style chosen keeps the outfit's own length, else 1; his hair with no colour chosen is
  his saved dark brown `JOHN_OWN_HAIR_COLOUR`, not the builder's copper), `randomHair`. Settings -> HEROINE -> Mary's
  hair (a list), Mary's hair colour (swatches), 🎲 Random, the same for John (`gdm.maryHair`, `gdm.maryHairColour`,
  `gdm.johnHair`, `gdm.johnHairColour`; `?hair=`, `?hair_colour=`, `?john_hair=`, `?john_hair_colour=`; 'own' each: the
  outfit's own, her wavy ponytail in auburn, him bald). LIVE (fastHeroine.ts `setHair`, main.ts `hairPending`: both
  keys of one change make one new hair): only the hair is made again, the new one hung before the old is let go; a
  colour alone recolours the same hair at once (nothing loaded). Kept across outfit changes (createFastHeroine
  `hair`). Shipped: every offered style and its light file (charb-files.json; about 0.7-1.2 MB each, only the one
  worn is downloaded). TRIED AND LEFT OUT (his "you can confirm it"): the builder's files of HER six as laid on HIS
  head (models/hair/male/), on her (`HairChoice.his`, kept): bound to his skeleton and shaped round his head, on her the
  cap was missing (her scalp bare) and the rest hung at her neck; they need making for her head in the builder.
  KNOWN: her and his BROWS stay as baked (the builder would colour them from the hair: `browFromHair`), part of the
  face packs planned next. Pictured: every style on each, front, side and back; every colour on each; in the built
  game (town) the address's choice at the start and 🎲 in Settings, live, no errors.
- v0.2.197: THE PAGES DEPLOY GIVEN 30 MINUTES (Joshua, 2026-12-10: "Yes, push the fix"): v0.2.196 built, but GitHub's
  copy of the site to Pages ran past the deploy step's 10 minutes three times ("Timeout reached" while "syncing_files");
  the site is about 840 MB (outfit pictures about 700, the island about 135), near Pages' 1 GB cap.
  `.github/workflows/deploy.yml` `deploy-pages` `timeout: 1800000`. LATER (offered, not asked for): slim the site (each
  outfit ships its WebP pictures and its packed KTX2 ones; the island ships heights for all four grids).
- v0.2.198: THE FIRST PICTURE DRAWN IN STAGES, A SECOND BETWEEN EACH (Joshua, 2026-12-10, after the Homestead Lab on
  v0.2.197 was closed once by his iPhone at "Drawing the first picture…", 24.7 s in, ~44 MB graphics est., and ran after:
  "maybe the fix is also a slight pause when loading each item like a house, texture, furniture, etc…. Just add maybe a
  1s pause between each item but don't have to show the pause visually each time… just have it hold on that one until
  next item starts to load"). `core/stagedPicture.ts` `drawInStages`, called in main.ts after the pause before the first
  picture: everything loaded is only sent to the graphics chip when first drawn, so the game's first frame sent it ALL at
  once (on the Homestead: the house's 66 meshes, 174,000 points, 23 pictures, and both characters). Now the scene's
  things are hidden and shown back one STAGE at a time behind the splash, drawn after each (out-of-view things too: their
  view test off for these pictures, then put back), with `loadBreak` (1 s) after each: each CHARACTER a stage of its own,
  the world in parts of about 60,000 points (`STAGE_POINTS`; a big group with no character split one level down into
  its own meshes: on the homes each is one material, so its pictures go up with it). The splash and start log show one
  line, "Drawing the first picture (2 of 6)…", no pause message. Things hidden at the start (the pop-up toilets) go up
  when first shown, as before. The pictures are NOT paused one by one: they already load one at a time (the Homestead's
  20 in about 0.7 MB), and a second each would add about 20 s. MEASURED (built game): stages and load time, Homestead 6
  (19.9 s), Fishers' home 3 (19.8), island 7 (23.7), town 4 (18.8), prologue 2 (10.4), no errors; the Homestead's
  graphics est. through the stages 20 -> 40 -> 49 -> 57 -> 60 -> 89 -> 94 MB (before, 20 -> 94 in its first frame).
- v0.2.199: KEEP EVERYTHING ON THIS DEVICE (Joshua, 2026-12-10: "adding in settings to download all the resources if not
  added already like PocketForge and then it can read locally and only update the files/models that changed"; "setup
  the download option and save to device and it loads from local first if no changes. If there is a change to any of
  the already downloaded files, it will automatically clear those files and redownload only the new ones").
  `core/keepOnDevice.ts`, after the builder's "save ahead" (Char_B/src/pwa/onDevice.ts). ALREADY THERE: big files kept
  in `gdm-files` on first use, each under its path and contents' fingerprint, read from the phone first; a new worker
  lets go of every kept file whose fingerprint changed (v0.2.139). NEW: Settings -> ON THIS DEVICE -> KEEP EVERYTHING
  ON THIS PHONE (`gdm.keepOnDevice` 'on'; off by default): (1) the build writes `device-files.json` (vite.config.ts
  `pwa()`, after the app files are listed, so never kept at install): every big file, its fingerprint (the worker's)
  and size, outfit WebP pictures used only when a packed one fails MARKED (77 MB a phone never reads), the island's
  height tiles by folder with each tile's size; (2) once the game is up (main.ts `tellGameIsUp` -> `keepGameIsUp`, never
  while it loads), the page reads it past the worker (`?gdm_keep`, which sw.js now lets straight through), keeps the
  grid chosen only, and fetches each file not in `gdm-files`, ONE AT A TIME, smallest first, 150 ms apart, putting it
  under the worker's own key (`?h=`): a big one poured straight into the store (its size checked), one under 2 MB read
  and its fingerprint checked first (an old copy on the way is never kept as new); (3) the page asks the running worker
  first ('gdm-keep-ping': one older than v0.2.199 does not answer and would serve its stored copy) and waits for one
  that does (`controllerchange`); (4) no signal: waits, tries every 30 s (the last list kept in `gdm-keep`, so what is
  kept is still counted offline); phone full: stops and says so; Pause / Resume; asks the phone to keep the store
  (`navigator.storage.persist`). With it on, outfits not worn are NOT let go (`keepWornOutfits` skipped); FREE UP SPACE
  (two taps) turns it off and lets them go again, as before. AFTER AN UPDATE the new worker lets the changed files go
  and the next fill fetches just those. The section shows "Downloading: 312 MB of 741 MB (42%) · 5.2 MB/s · 412 of 893
  files", a thin bar, "✓ Everything is on this phone: 741 MB". A PHONE'S ALL (16 x 16 grid): 893 files, 741 MB
  (outfits 624, builder 68, island 46, the rest 3). MEASURED (built game, software test browser): from nothing kept
  to done in 12 min (the small files slowest there: about 0.8 s each at the browser's 1-8 FPS; big ones at 5-14 MB/s),
  893 kept, no errors; started again with nothing changed: 0 fetched, "✓" in 20 s; with NO SIGNAL the Homestead and an
  outfit never worn (vanguard) played at 24 s, every big file from the phone; one file changed and rebuilt: exactly
  that one fetched again; Free up space: 893 -> 617 files kept, 153 of 741 MB. (One no-signal start in the test stalled
  before play; not seen again in two more runs, the difference was the test's own listener.)
- v0.2.200: WHAT TO KEEP ON THIS DEVICE: NONE, THIS MAP, CHOSEN MAPS, EVERYTHING, AND WHICH OUTFITS (Joshua, 2026-12-10:
  "could we also have an option to download room specific content vs all or none?"; "Go ahead and add now").
  core/keepOnDevice.ts rewritten round the choices; Settings -> ON THIS DEVICE: DOWNLOAD AHEAD (`gdm.keepOnDevice`
  'none' | 'map' | 'maps' | 'all'; v0.2.199's 'on' reads as 'all'): None (the default, only what is used, as before),
  This map (the map played, main.ts `keepOnMap`), Chosen maps (tick boxes, `gdm.keepMaps`: only the ISLAND, 46 MB, and the
  HOMESTEAD, 0.7 MB, have files; the town, the Fishers' home and the prologue are made in code), Everything (741 MB).
  With a map choice the CHARACTERS' files come too (charb/, fabrics/, thumbs/, audio/: 71 MB) and OUTFITS KEPT
  (`gdm.keepOutfits` 'worn' | 'chosen' | 'all', `gdm.keepOutfitList`): Worn now, Chosen (a chip for every outfit in
  Settings, hers then John's, ✓ when kept, its size beside it; a catsuit keeps its three styles, BAKED_AS looks share
  their bake's folder: `outfitFolders`) or All. The sizes in the labels come from the list (`KeepSizes`). The worker is
  told which outfit folders to keep (main.ts `keepWornOutfits` -> `noteWornOutfits`, `outfitFoldersToKeep`: worn ∪ chosen,
  or none let go for All/Everything), again on every change of choice (`whenKeepChanges`), so choosing less lets go of
  outfits no longer wanted; map files stay, as files used always have. The Free up space button is gone: None does it.
  The outfit chips are held to 540 px (wide, they widened the whole panel over the controls). MEASURED (built game,
  the v0.2.199 test profile after Free up space, 617 files): This map on the prologue 107 MB, all kept, 0 fetched;
  Chosen maps (both) + Gold catsuit 193 MB, 21 files fetched (its three styles); back to Worn now 617 files, 153 MB.
- v0.2.201: OUTFIT PICTURES, MAX QUALITY OR COMPRESSED (Joshua, 2026-12-10: "What about compressing the outfits and
  characters like you did for TOTL?", then "Let's keep two options for saving, max quality (bigger size) or compressed
  (smaller memory size)"). Settings -> ON THIS DEVICE -> OUTFIT PICTURES (`gdm.outfitPictures`, `?pictures=max|compressed`;
  core/outfitPictures.ts): MAX QUALITY, each outfit's big pictures as baked (colour and skin depth 4096, normal 2048;
  all outfits 624 MB; a computer's default) or COMPRESSED, the same pictures no bigger than 1024 (all 181 MB, about 5 MB
  an outfit; a PHONE'S DEFAULT: it already drew them at 1024, so nothing on screen changes there; less to download, less
  room and less memory while she loads). NO NEW FILES ON THE SITE (dist is 916 MB, Pages stops at 1 GB): a .ktx2 keeps its
  levels SMALLEST FIRST, so its 1024-and-down is the START of the same file (core/ktx2Trim.ts `trimKtx2`, `ktx2PartFor`:
  the header and index rewritten, every kept level byte for byte; checked on all 108 big outfit pictures). The game asks
  with `gdm_cap=1024` (packedPictures.ts `loadPackedSized` -> `outfitPictureUrl`, asked again at each read); the worker
  (sw.js `smallPicture`) cuts it from the whole file if that is kept, else fetches ONLY that start (a Range request:
  Blaze's colour 0.9 of 7.3 MB) and keeps it under `?h=<hash>&cap=1024`, only if it comes out the size the build worked
  out (sw.js `SMALL`, device-files.json's 5th field). trimKtx2 is ONE function: the build copies its source into sw.js
  (`trimKtx2.toString()`, so no inner helpers in it). A server that sends the whole file anyway only costs the download;
  with no worker the whole file comes and the loader leaves out the larger levels as before. The worker keeps ONE form
  ('gdm-outfit-pictures', sent at game up, on a change and when a new worker takes over: `keepPictureForm`); the ping
  answers `small: 1`, and Download ahead waits for such a worker and keeps the chosen form (keepOnDevice.ts `compressed`,
  through the worker; sizes in Settings per form, `allOutfits`). CHARACTER TEXTURES: Compressed holds the characters'
  pictures to 1024 (textureSizes.ts `setCharacterLimit`, `textureCap` the lesser); 2048/4096 are shown "(Max quality)"
  and not offered; a change remakes pictures only if the size drawn changes. Readout: `textures 1024 / 512 · compr.`.
  MEASURED (built game, town, Blaze and John): compressed 6 pictures 4.2 MB kept against 28.5 MB, BC7, no fallbacks;
  computer Max -> Compressed remade 12 pictures in 7.7 s (cut from the kept whole files), back to Max 12 in 20.6 s, the
  other form let go each time; a phone's switch remakes nothing.
  THE TOTL EXPORT'S LIVE VERSION, the same version (Joshua, 2026-12-10: TOTL runs "the real live model" for a woman with
  pregnancy on, the light one with it off, as PocketForge runs the builder's room; "add all the points"): totlExport.ts
  `bodyShapes` (Mary only) writes `exports/totl-legacy/mary-live.glb`, mary.glb plus 40 of her body file's 43 body shapes
  as targets `body:<name>` at 0 (three move none of her kept points) and each point's number in the body file as
  TEXCOORD_1.x (packed `-kv -vpf`: kept, and in metres); mary.json `live`: baseWeights, keyWeights (every belly key, off
  and on), motion, toExport, and THE CHECK (`checkMm`): a key from the shapes and weights alone is 27-37 mm off her
  shape as read (the builder's own point moves, her hips and thighs), 0 mm with them added. HeroineExportSource
  `bodyShapes` (fastHeroine.ts; ShapedBody `builderPointMoves`). totlCharacters.ts `takeBodyShapes`: every target off
  her body before she is drawn, the shapes kept sparse in the page (7.8 MB, not ~30 MB on the graphics chip), `apply`
  1.6 ms. 3.03 MB against mary.glb's 1.91. README "The live version".
- [THE HOMESTEAD LAB AND ITS FARM WERE TAKEN OUT IN v0.2.212: kept here as history] v0.2.202: THE HOMESTEAD SHOWER, THREE GLASS SIDES AND A CURVED SLIDING DOOR (Joshua, 2026-12-11: "I can't walk into the
  shower as something is still preventing me from walking in the middle of it. Is there a collision box or is it the bottom
  of the shower"; then "Yes… pressing shower and trying to walk into it doesn't work… maybe we could add a curved or flat
  door in the front so it's 3 solid sides with a door that can open and close?"). WHY: the shower was ONE solid box, its
  whole footprint (homeBlocks.ts `isSolid`, as a bed or a wardrobe), its glass only DRAWN open at the front; only the one
  USING it (the SHOWER button or their mind) was let into it near its middle (LET_IN), so walked up to with the stick it
  stopped her 30 cm short of its front (the 6 cm tray is not a step: nothing checks steps). The SHOWER button WORKED in the
  built game (from the front, third and first person: in, 2-8 cm off its middle); pushing the stick after it lets go of
  it, and then the box stopped her. NOW (`world/homestead/showerGlass.ts`, pure numbers, the one outline for the glass,
  its boxes and the door): its rounded outline (corners 0.35 m round, 3 cm in from the footprint), walked round by `s`
  from its front's middle (`Outline`); the GLASS all round but a 0.80 m WAY IN across its front and onto its front corners
  (`wayIn` 0.40 each side: a body kept 0.30 m off has 0.10 m to spare each side; at the 0.68 m it was drawn with, 0.04),
  a slim post at each side of it; its BOXES (homesteadLayout.ts `shapes.shower`: a 4 cm box along each stretch of glass,
  corners in chords) are WALLS (homeLayout.ts FloorBox `wall`, homeBlocks.ts `layoutBlocks`: no thing of their own, so
  NOBODY is let through them, not even the one showering, and the walk grid takes them in by the way in: let through near
  its middle as its one box was, a way from the toilet cut its corner and the household simulation found John 3.8 cm into
  the glass). THE DOOR (homesteadScene.ts 7b, `showerDoor`): a curved glass door 2 cm outside the glass that SLIDES ALONG
  THE SHOWER'S OWN OUTLINE (a flat one cannot: the corners curve back), shut over the way in and 3 cm of glass each side,
  open slid round the east corner onto the east side; one bent sheet of 36 columns moved only while it moves, champagne
  rails at its foot and top, its west end a champagne edge with a cyan light and a pull outside. Its boxes across the way
  in are solid while it is more than half shut (DOOR_BLOCKS_UNDER), the shower's own (its user let through near its middle)
  and a door to the walk grid (always open there, as the house's). IT OPENS BY ITSELF (`SHOWER_DOOR`, GAME TUNING): for
  anyone WALKING (over 0.25 m/s) within 0.6 m of its middle sideways, from inside out to 0.85 m in front of its way in, or
  STANDING from 0.36 m behind its line to 0.5 m in front of it; 0.5 s to open or shut, shut 0.6 s once nobody wants it. So
  it opens as she walks up, stays open while she stands in the doorway, SHUTS BEHIND HER while she stands under the water
  (her middle 0.5 m behind its line) and opens as she walks out. `doorStates().shower` for tests. TESTED: the household
  simulation (SIM_HOME=homestead) 38 of 38, its TASKS 576 asks from 8 rooms (the shower 16 of 16, flat and big belly, 3 cm
  off its middle), its SPOTS all 35; the Fishers' home 39 of 39; on 16 SIM_SEEDs nobody in the shower's glass (one frame,
  seed 8, 6 cm into the office chair pulled out with John beside it: not the shower, the dice ran differently); in the
  BUILT game (pictures): walked in by hand in third and first person (the door opening as she came, stopped by the back
  glass 0.32 m off it, 0.37 at a 200 % belly), the door shut while she stood, open as she walked out; the SHOWER button in,
  the door shut while she showered, open as another ask (the toilet) took her out. The Fishers' home's showers are as they
  were (one box each). TEST PAGES: in a slow software browser keep `?step_max=` at 0.1 or under for walking into thin glass
  (at 0.25 a sprinting step is 1.5 m and goes through any wall).
- v0.2.203 (the TOTL export only; the game is unchanged): PREGNANT MARY'S NAVEL IN TOTL, THE LIVE VERSION'S POINT NUMBERS
  MADE EXACT (Joshua, 2026-12-11, from TOTL v0.3.78: pregnant Mary's navel came out flat; TOTL links each of her points
  to the nearest live triangle because "the newer builder numbers its points differently", and its live base stands
  15 cm in front of her; "Make pregnant Mary's navel (and belly) in TOTL follow the live body exactly, like GDM does").
  FOUND: (1) THE NUMBERING IS THE SAME: `sarah-v2-body-slim.glb` (and its light skin and data files) is byte for byte the
  same in GDM's builder v0.9.79 and TOTL's v0.9.93 (115,710 points). (2) THE 15 CM: the live body's `position`
  attribute is the builder's PREGNANT sculpt (its belly z 0.277 in body-file units); her base comes from the builder's
  GPU morphs (v0.9.79) or CPU shape fields (v0.9.93) on it, so following by PLACE there finds other skin. (3) MY BUG:
  v0.2.201 wrote each point's number as one float in TEXCOORD_1.x, and gltfpack 1.3, even with `-vtf`, keeps a texture
  layout's floats to about 12 bits: every number over 4096 came back rounded to a step (up to 115,712), 86 % of her
  points (27,597 of 31,959) the wrong builder point; its check ran before the packing ("whole, up to 115,712" in the
  README was the sign). FIXED (export/totlExport.ts `SOURCE_SPLIT`, `addBodyShapes`): the number SPLIT IN TWO, TEXCOORD_1
  = (number % 1024, floor(number / 1024)), exact after the usual packing (`-noq` is exact too, but 6.2 MB); mary.json
  `live.sourceSplit` 1024; exports/totl-legacy/totlCharacters.ts reads x + 1024 y (a file without sourceSplit as
  before). `scripts/check_totl_live.mjs` (new; export_totl.py runs it after packing the live GLB and stops on a failure):
  every packed point's number must name a point of the plain file where it is (gltfpack moves points 0.063 mm at most;
  matched by place it mistook two builder points 0.06 mm apart on her hand). (4) HER NAVEL KEPT WHOLE (TotlSpec
  `lod.navel`, `navelPoints`, `NAVEL_RING` 0.5): at her belly's 35 % the export kept a quarter of the navel's points
  and the outie came out a few facets; now the points her body file's `navelFlat` moves and a ring of half their reach
  more are a part at 100 % (Mary 64,742 triangles, was 63,938; mary.glb 1.94 MB, mary-live.glb 3.15 MB). CHECKED in a
  TOTL test page (TOTL's main, its builder copy v0.9.93, scratch files not kept): how far her navel stands out of her
  skin about 2 / 3 cm round it, body-file thousandths (x 0.9 = mm), at 100 and 200 % pregnant: the builder's live skin
  11.3 / 13.5 and 12.4 / 15.5; this file followed BY NUMBER the same to 0.1; TOTL v0.3.78 (old file, by place) 9.3 / 11.4
  and 11.3 / 14.1, faceted. Her belly as a whole stands 5.8 thousandths (about 5 mm) in front of v0.9.93's at the navel:
  she is baked on v0.9.79, whose base belly is that much rounder there; the CHANGE from her base is the builder's
  exactly. Pictured side by side (CCBS, GDM's lab with her live body, the new file, TOTL today; front and side, 100 and
  200 %). TOTL'S SIDE (its own agent; told to Joshua): follow by `sourceIndex` (x + 1024 y), drop `link` and the
  smoothing and v0.3.77's navel patch (liveBody.ts, liveSkin.ts), read the split in its copy of totlCharacters.ts, take
  the new mary-live.glb, mary.glb and mary.json.
- v0.2.204 (the TOTL export's notes only; the game is unchanged): PREGNANT MARY'S NAVEL IN TOTL, HER NORMALS (Joshua,
  2026-12-11: TOTL v0.3.79 followed her by point number as v0.2.203 said, and still "TOTL at 100: close, but a wider,
  flatter disc. TOTL at 200: sticks out clearly less and softer; from the front it reads like a shallow dent"). MEASURED in
  a TOTL page (scratch, not kept): every surface drawn with a probe projection in the builder's body-file units round her
  navel, each pixel writing its point, final normal and colour into a float picture read back: the builder's live skin
  WITH ITS OWN SHADER (morphs, navel push, womb push, soft belly, breath; checked: its CPU mirror `jiggleAt` gives it to
  0.00), TOTL's Mary with TOTL's own material, and rebuilt copies. HER SHAPE WAS RIGHT: her navel stands out of her skin
  as the builder's does to a fraction of a millimetre at 100 and 200 % (her belly as a whole about 5 mm forward, v0.2.203's
  base). HER NORMALS WERE NOT: 20 degrees off her own shape over her belly at 100 % (0.9 at 0 %), 30 at her navel, 55 at
  200 %, so the cone was lit as a disc (pictured). Why: `apply` adds each body shape's turn times its weight change to her
  normal, but the turns are made for the builder's own normal, which its shader keeps unnormalized and laid at its own
  base; hers is unit and laid at GDM's base. Adding the builder's normal-attribute change on top did not help (18.6
  degrees); working her normals out from her triangles did (1.8) but loses the builder's own. THE CURE: her normal = the
  normal the builder draws at her point's number (its normal attribute + its morph normals x their weights + its navel's
  normal push `uNavelNrm` x out, unit), through mary.json's `normalToExport`: 2.3-5.3 degrees off her shape, the builder's
  own 1.5-4.4. And her SOFT BELLY AT REST (softBody.ts `softAt`, on the point after its morphs and navel push): at 200 %
  the front of her belly about 8 mm down, under 1 mm at 100 %. Both written as TOTL's change and tried through TOTL's own
  LiveSkin in that page (patch `totl-v0.3.80-navel-normals.patch` sent to Joshua: liveBody.ts readShape gives `normals`
  and the soft move, liveSkin.ts applyLive takes the normals by number and drops relight, shapeCache.ts shape-v4,
  TotlLiveMeta `normalToExport`). Here: exports/totl-legacy/totlCharacters.ts types `normalToExport`; its README "Her
  normals" and "Her soft belly at rest". No new export (mary.json already had `normalToExport`).
- [ITS FARM AND STRATEGY VIEW WERE TAKEN OUT IN v0.2.212, WITH THE HOMESTEAD LAB; THE APPEARANCE STAYS] v0.2.205: APPEARANCE FOR BOTH (EYES, BROWS, SKIN, HAIR, HEIGHT, WIDTH, BUILD) WITH NOTHING BAKED AGAIN, AND THE
  STERLING HOMESTEAD'S 1 KM² FARM ROUND THE HOMESTEAD LAB, TEAM ORANGE OR TEAM LETTUCE, WITH A STRATEGY VIEW (Joshua,
  2026-12-12, the shared TOTL Trello board https://trello.com/b/bTfjbrEe, his and ChatGPT's: card 02.01 "Simple character
  customization", card 02.02 "Expand the existing Homestead Lab", Layout A approved, its JSON and blueprints in
  `docs/reference/farm-layout-A/`; "keep Mary and John's existing GDM identities and defaults separate"; "For TOTL, our
  main married couple will be Nathan and Aurora Sterling, both with medium-to-dark brown hair. Nathan should have hair by
  default"; "Please expand the land around our existing farmhouse rather than rebuilding the house... 1,000 × 1,000
  meters... 10 × 10 grid... Fully explorable using our existing character and camera systems... a high-altitude strategy
  camera, similar to RCT3... Team Orange: orange orchards and orange/cyan architectural accents. Team Lettuce: lettuce
  fields and green/cyan accents, with the entire layout rotated 180°... no farm economy, tractor gameplay or full
  farming mechanics"). Coordinate on Trello; nothing in TOTL's repo touched.
  (1) APPEARANCE (`heroine/looks/appearance.ts`, pure: the choices; `heroine/fast/faceColours.ts`, `bodyBuild.ts`):
  Settings -> APPEARANCE: MARY and APPEARANCE: JOHN (after HEROINE's outfit rows): hair style and colour (v0.2.196's),
  EYES (8: outer colour and inner ring), BROWS (Own, Follow hair ≈ the builder's `browFromHair`, 7), SKIN (8 tones),
  HEIGHT ±12 cm, WIDTH ±10 steps (shoulders 0.3 cm, waist 1.2 %, hips 1.0 % a step), BODY SHAPE (the builder's five
  BUILD_PROFILES), 🎲 Random appearance, ↺ As made, ⭐ Aurora / Nathan Sterling (TOTL; `TOTL_DEFAULTS`). Saved per
  character as JSON (`gdm.maryAppearance`, `gdm.johnAppearance`; `?eyes= ?brows= ?skin= ?shape= ?height= ?width=`, `john_`
  before each for him). Colours LIVE; a height, width or shape makes them again as an outfit change does (main.ts
  `madeWithBuild`, `buildKeyOf`). EYES AND BROWS: one FACE MASK per head (`public/faces/mary.png/.json`, `john`), made by
  `scripts/make_face_mask.py <head> <look>` (the bake page's `?face_mask=1`, bakeLook.ts `bakeFaceMask`: her picture
  baked plain and with the outer iris, inner ring and brows each keyed to a far colour, the share of each texel worked
  out in linear light, the four patches cut out and packed into a 256 atlas): every Mary look wears MARY_HEAD and every
  John look JOHN_HEAD on one texture layout each, so one mask serves every outfit. SKIN: where the roughness picture
  says bare skin (0.62-0.74), less the irises and brows and the nearly grey eye whites (saturation 0.12-0.25), scaled
  channel by channel from her skin as baked (the mask json's `skin`) to the tone; brows are see-through, so the skin
  under them is toned with their share taken off and put back. BUILD (`bodyBuild.ts` `layBuild`): the builder's own
  build (Char_B actor/bodyBuild.ts `buildAmounts`, view/bodyBuild.ts) laid on her shape AND HER SKELETON once as she is
  made, the skeleton then bound again, so everything after (her measures, gear, contact, sitting) sees the new body; the
  fit scale times the height ratio, so she really is taller (Mary +12 cm 1.82 m, -12 cm 1.58 m, John +10 cm 1.80 m).
  FOUND: the body file's positions are QUANTIZED: read them with getX/Y/Z, never the raw array (the first try's hips
  burst into spikes). PICTURED: blue, brown and green eyes, tan and deep skin (no halo under black brows), the five
  shapes; in the game (Homestead) the Settings rows, a live change of eyes and skin, sitting on the sectional 1.80 m tall
  and wider. FOR TOTL: `exports/totl-legacy/appearance/` (`scripts/make_totl_appearance.py`: appearance.json with every
  choice, the defaults and each body's colours as baked into its GLB; each body's face mask and a SKIN MASK, as the GLB's
  own roughness picture holds each outfit's cloth shine) and `exports/totl-legacy/totlAppearance.ts` (the same recipe,
  three.js only); tried on mary.glb in `totl-test.html?appearance=aurora`. Not in the kit yet (its README): hair style
  files bound to the export's skeleton, and the build as morph targets.
  (2) THE FARM (`world/farm/farmLayout.ts`, pure: Layout A as world metres, house middle at (0, 0), the JSON's metres less
  500; `world/farm/farmScene.ts`; `data/layout-A.json` his JSON): the 100 sections A1-J10 by its rows (O primary and L
  secondary orchards / fields, G greenhouses, H homestead, M service, W scenic and water, E expansion); its 8 m roads
  and 4 m paths; three arched glass GREENHOUSES (12 x 40 m; saplings or lettuce trays inside by team), the WORKSHOP
  (wrench emblem) and the TRACTOR GARAGE (24 x 36 m, solar roofs, roll-up doors), two SILOS, a SOLAR ARRAY, the MAIN GATE
  with its STERLING HOMESTEAD sign, the north service gate, the boundary FENCE with lit posts, the RESERVOIR (her wade 6 %
  in), scenic hills and trees, rocks, woods and hills beyond the fence to 1.5 km. In the Homestead's own materials (no
  new pictures; the panels' blue cells drawn in code). THE GROUND: one shader from where each pixel is (zones picture 10
  x 10 with each section's lettuce growth, roads and paths 1024 at 1 m, noise; mulch strips under the tree rows or the
  lettuce rows, flowers, a sandy shore; smoothed to their average far off). THE ORCHARD IN RINGS ROUND THE CAMERA
  (Joshua, same day, of the first pictures: "keep mobile performance in mind, especially when viewing the full property
  from the strategy camera. Distant crops don't need detailed individual geometry"; farmScene.ts `NEAR`, `MID_RING`,
  `FAR_RING`, `RING_FADE`, `chooseRings`): 8,232 trees, within 70 m of the camera's ground point a round lumpy crown and
  a trunk, to 200 m a simple crown (20 triangles), to 420 m a plainer one (8), FLATTENING into the ground over its last
  70 m (its height, then its width, by its distance, in the crown's vertex shader), and past 420 m NO TREES IN 3D: the
  ground's shader draws each crown on the orchard's lattice from a small picture of which places have a tree
  (`treesPicture`, 167 x 143, a texel a place, with its size), and far off their average, the more the flatter the view
  (the crowns' sides hide the ground between them); the mulch strips fade with distance (they only joined the drawn
  crowns into stripes). Only trees in or near the camera's view (its corner-to-corner angle and 17 degrees more, or
  within 14 m) are chosen, again when the camera has moved 12 m or turned 10 degrees: every tree's matrix is worked out
  once, a choice copies them. Oranges are dots in the crown's shader. Their trunks are solid, and the camera is kept out
  of the crowns (`keepClear`). SCENERY the same way: in full within 350 m, a plain shape further off (an octahedron, a
  five-sided spire; `sceneryTree(kind, plain)`). LETTUCE: rows in the ground; heads in 3D within 16 m. DEVIATIONS from the JSON (farmLayout.ts's header; for card 01.03): the plot's south gate open (the JSON's
  access path runs through it); trees and rows 6 m off every road's middle and 4 m inside the fence (the JSON gives
  zones, not planting); two silos, a solar array, a north service gate and the scenic land's gentle hills are ours. TEAM (Settings -> WORLD -> Homestead farm team,
  `gdm.farmTeam`, `?team=`, live): ORANGE orchards with the Homestead's orange neon; LETTUCE fields, its neon turned
  green (the house's too), and the compass turned half round (the sun, the strategy view's north and the section names:
  A1 the other corner); the same world, nothing moved. THE HOMESTEAD: its meadow and backdrop hills gone (the farm is
  round it), its plot's SOUTH GATE OPEN (`PLOT.gate`, 4 m), the farm's ground 6 cm under the plot; walkers at the house
  may go past the lawn (`HomeWalls.walkOut`, Infinity there) and the farm keeps them in its fence (`constrain`); their
  feet on its hills (`standOn`). Fog 180-2600 m, camera far 6 km.
  (3) THE STRATEGY VIEW (`camera/strategyCamera.ts`; 🗺️ left of the 🚽's place, the Homestead only, in Edit controls): a
  high camera over the farm, the one played left where they are: a drag pans, a pinch zooms (30-900 m), the MOVE stick
  pans, the CAMERA stick turns and tilts (25-89 degrees); opens 180 m up at 55 degrees, north up (Lettuce: south);
  first person goes to third while it is open and back after; the buttons that act on the character are put away. The
  sections' names (100, ONE draw: an atlas, instanced cards the same size on screen, smaller from very high and faded
  toward the horizon) and a faint 100 m grid show in it and from 45 m up.
  MEASURED (dev server, software browser, 932 x 430, the farm's own draws and triangles at each view, the first
  version with every tree always drawn -> the rings): Team Orange, at the house 26 / 358 K -> 26 / 131 K, in an orchard
  row 26 / 358 K -> 28 / 171 K (145 trees in full, 907 simple, 2,941 plain), the strategy view at 180 m 26 / 358 K ->
  26 / 113 K, at 420 m -> 23 / 102 K, from 900 m (all of it) -> 23 / 106 K; Team Lettuce 20 / 217 K -> 21-23 / 125-161 K.
  What is left from high up is the ground (23 K), the buildings' brushed metal (18 K), the land beyond (10 K) and the
  fence's posts and lights (16 K). The household simulation on the Homestead: 38 of 38.
  (4) CHECKED BEFORE PUSHING (Joshua, of the first pictures: "the hair appears to remain brown. Please verify that actual
  hair color changes are working on both characters... check customized height and body shape with sitting, lying down,
  walking, first-person camera positioning, outfit switching, and belly sizes of 0%, 100%, 150% and 200%"; his pictures
  had shown Aurora and Nathan, both brown as he asked): HAIR, in the built game, Mary and John in eight colours each set
  live through Settings' own handler (black to teal), and given at the start (`?hair_colour=`, `?john_hair_colour=`):
  every one their colour; the TOTL kit recolours `mary.glb`'s baked hair too (`addHairColour`). BUILDS (the Fishers'
  home, pregnancy on, Mary as made 1.70 m, tall 1.82 m pear width +8, short 1.58 m inverted triangle width -8; scripts in
  /tmp, not kept): standing, her lowest point (shoes) -5 to +7 mm off the floor at 0, 100, 150 and 200 % for all three;
  walking, -4 to +1 cm (as made the same, her toes); FIRST PERSON the camera exactly at her eyes, 11.8 cm under the top
  of her head looking level and 16.3 cm looking down 34 degrees, in all three; an OUTFIT CHANGE keeps her build (1.82 m
  before and after); SITTING at a dining chair and LYING on the main bed at 0 and 200 % pictured, as made's look in all
  three; her skin's seat against the chair's top (0.465 m), once she had settled: as made 4.4 / 8.2 cm into it at 0 /
  200 %, tall 3.9 cm over / 1.2 in, short 3.4 in / 3.4 over (the sit's flesh under her hips is the builder's fixed 0.1 m,
  `SIT.pad`, not her build's: a wide, tall build sits a few cm higher; not seen from the usual views). John's builds
  change with Mary's tests (1.80 m, 1.60 m).
  (5) SITTING AND LYING AT A 200 % BELLY (Joshua, of that sheet, its sit and lie 200 % columns circled: "He isn't
  sitting on it but in it, haha, and sleeping, her leg is in the bed"). Both were there before v0.2.205, in every build.
  SITTING: seated, her walk's weight lingers a hair over 0 as it fades (0.001 at 200 %, exactly 0 at 0 %), and the
  walk's own step-down read her ankles' lift, which her SEATED pose makes about 27 cm: she was set 11.7 cm down into
  the chair (footGround.ts `walking`: never while she sits; `seatDrop` readout for the tests). Now her hips sit 3 cm
  higher at 200 % than at 0 % (her own seated pose with the bump), on the chair, all three builds. LYING DOWN (all of
  it during the lie, LIE.seconds; lying itself was nearly right): (a) half way her shins hung bent from her knees and
  her hips sat 17 cm low (her body's place was eased while it turned about a point under her feet), so her legs swept
  through the side of the mattress, 20-35 cm in, to under the bed; (b) her belly lift (homeLife.ts `stepLieLift`)
  measured those legs from lie 0.5 and asked for up to 59 cm, past its 25 cm cap, so once she lay she floated 20 cm
  over the bed for a few seconds. NOW: her hip joints go STRAIGHT from where she sat to the spot, her body placed
  round them (fastHeroine.ts `lieSatHips`); her knees, ankles and toes leave the sit by `LIE.legsBy` 0.4 of the way
  (her hip joints with her body), and let go of the floor at that pace; a thigh or shin pointing below level is turned
  up about its own joint to 6 degrees above it (`LIE.legsUp`, `legsUpFrom` 0.25 .. `legsUpTill` 0.8, `liftLimb`: a
  turn in the world, P⁻¹·Q·P); the belly lift is measured only from lie 0.85 (`LIE_LIFT.fromLying`) and held to its
  cap (`LIE_LIFT.most`). So her legs come up off the floor and swing round over the bed, and getting up is the same
  backwards. MEASURED (dev server and built game; her body's skin against the duvet's top, 0.555 m, at lie 0.3, 0.5,
  0.7, 0.85, 1, and once the duvet is drawn up): at 200 % her deepest 0.5-3 cm into the soft duvet at every stage
  (was 20-74 cm), at 0 % 0.7-3.6 cm, John 2 cm (5 cm at the bed's edge as he swings round), the tall and short builds
  3-6 cm; her hip joints 0.63-0.74 m all the way down and up.
  (6) THE DUVET OVER A 200 % BELLY (Joshua: "fix that issues first then push"; homeCover.ts): measured with its own
  `measureAll` (every point of her skin against the sheet, now saying where the worst is: `at`) and every mesh of hers:
  her bump came 3.4-6 cm through it on her right side, her knee 1.3 cm on her left, her sneakers' toes stood up through
  its foot on her back, its open side hung only 24 cm below the sheet beside it (a hem floating 20 cm over the bed, a
  box), and its white band stood up her back beside her shoulder. FOUND: the cover read every 5th point of her skin by
  NUMBER, which left gaps (at the knee the nearest point read was 2.9 cm under her skin). NOW: (a) her skin SPREAD
  EVENLY (fastHeroine.ts `skinSample`, one point in each 1.5 cm cube of her rest shape: 5,919 points, 9 ms a read on
  the build machine against 15 for the old 12,000); (b) DRAPED (`drape`, COVER.drape 2: each cell of its height field at
  least any cell near it less 2 m a metre, two chamfer sweeps), so it falls off her at a slope instead of down her
  back; (c) its open side hangs down the bed's side, to COVER.sideDrop under the duvet's top whatever the sheet beside
  it; (d) her SHOES a chain of lumps along each foot, heel to just past her toes (homeLife.ts `COVER_SHOE`); (e) its
  FOOT falls past the end of the bed (`footPush`) where her feet stand near it. MEASURED (dev and built game, settled):
  Mary at 200 % on her left, right and back and at 0 %, John on his side and back: nothing through, its nearest 1.8-2.0 cm
  over her skin (its COVER.clear), none of her meshes within 5 mm of it. (Its white band still hung down the open side:
  v0.2.206.)
- v0.2.206: THE DUVET'S TURNED-DOWN BAND ROLLS ONLY OVER THE EDGE (Joshua, 2026-12-12, of v0.2.205's last note, "the
  white turned-down band still hangs a little way down the open side at her shoulder": "Can you fix and push once
  totally fixed?"). homeCover.ts: the band hung half way down the bed's side with the sheet, so where she lies near the
  open edge (on her side at 200 %, her shoulder 0.95 m up) it stood beside her shoulder as a white board 22 cm wide and
  about 30 cm tall. Now it lies on the sheet across the top and ROLLS ONLY COVER.bandRoll (4 cm) down the sheet's side,
  hugging it 6 mm out (`downSide`: down the sheet's own side, from the bed's edge through its hanging points), and its
  rows (BAND_ROWS 8, were 4) read the sheet's height between the sheet's own rows as its triangles lie (with 4 rows 7 cm
  apart, the nearest sheet row's height, the sheet could bulge up between them). The sheet's hanging side now falls from
  the sheet AT THE BED'S EDGE beside it (`edgeCol`; the hanging point nearer the bed read the column one further in, and on
  a single bed's low side its own height, so it started at the duvet's top whatever was beside it). PICTURED (dev server,
  from her open side, close and wide, and from above her head): Mary at 200 % on her left side and on her back and at
  0 %, John on his side: the band a fold over the top, a 4 cm lip over the edge; nothing through (her nearest 1.8-1.9 cm
  under it, his 2 cm). On her back at 200 % the band lies on the duvet where it rises from her chest over her bump (it is
  on the cover, as a turned-down duvet would be).
- [THE HOMESTEAD LAB AND ITS FARM WERE TAKEN OUT IN v0.2.212: kept here as history] v0.2.207: THE HOMESTEAD SEEN THROUGH, THE CAMERA NO LONGER FIGHTS THE ROOF (Joshua, 2026-12-13, four screenshots of the
  follow camera in the living room and kitchen: "Only issue before I'd say need to be fixed before we add in TOTL is the
  camera… it was fighting with the roof, so, we can even limit the height/angle of the camera, or use what TOTL has for
  their objects and roof and make them transparent but still see-though so there is no issues and acts like the roof
  doesn't exist"). WHY IT FOUGHT (measured, scripts in /tmp, not kept): the third-person camera was kept under the ceiling
  over her AND the ceiling over itself, and the living room's vault (3.6 m) meets the 2.8 m ceilings there: crossing that
  line the camera was pulled down along its line of sight, back under the vault, and out again; the walls pulled it in on
  top of that. Walking through the living room it jumped up to 2.66 m more than she moved between polls, and tilted down
  as in his pictures it was pressed against the ceiling 0.8 m from her (she was out of the picture). NOW, AS TOTL DOES
  (its src/render/seeThrough.ts and battlefield.ts `fadeRoofs`; `world/homestead/seeThrough.ts`, homesteadScene.ts
  `view(camera, focus, look)`, main.ts `homeSeen`): in third person with Settings -> WORLD -> Homestead view from above on
  Auto or Cutaway, the camera goes where it would on open ground (no ceilings, no house walls: `pivotCeiling` and
  `cameraCeiling` null, `keepClear` only the orange trees' crowns, `farmOnlyKeepClear`); (1) whatever stands between it
  and the one played is drawn at TOTL's 22 % (SEE.keep), in a CONE from the camera (0.4 m round) to their middle (halfway
  from feet to eyes, 1.05 m round), stopping 0.45 m short of them, soft-edged: PER PIXEL in the shader (`SEE_TEST`, every
  Homestead material but the floors', which keep the iPhone's quickest way of drawing), as a fixed 4 x 4 DITHER (the house
  merges every piece of one material into one mesh, so TOTL's whole-mesh fade would fade every wall of a colour; a dither
  needs no sorting and does not crawl); (2) the ROOF fades whole to 22 % (eased, TOTL's 8 a second) while they are inside
  and the camera is above the ceiling over the camera itself (under the vault at 3.2 m it is still in the room): its slab,
  the raised roof, the solar panels, and now the GABLE, the HEADER, the gable's orange line and the heart (moved into the
  roof group: above the ceilings, seen from above at a slant they hid most of the living room), in its own copies of its
  materials, always see-through-capable so fading never builds a new shader. The top and drone cameras still lift it
  (Auto). ROOF ON keeps the old way (the camera under the ceilings and off the walls) to compare. First person unchanged.
  The Fishers' home unchanged. MEASURED (dev and built game, 932 x 430, Mary in the living room, kitchen, office, hall;
  level and tilted 26 degrees down as his): the camera still while she stands (moved 0.000 m), walking never more than
  0.33 m past her own step (was 2.66), the roof at 0.22 from above, no errors. Pictured before and after. Known: in a
  desktop test picture (one pixel a point) the dither's edge shows as dots; his phone draws at two (Settings' sharpness).
  ALSO IN v0.2.207, THOUGHTS SHOWN OR HIDDEN BY A TAP OR T (Joshua, 2026-12-13: "if you tap on the other character on
  mobile or a key on PC like ('T' + mouse over / 'T' with no mouse over would do all) that will toggle on/off the other
  person's thoughts 💭 and if playing neither character (will come later even for GDM), you can still tap on each one").
  EACH PERSON HAS THEIR OWN BUBBLE (main.ts `thoughtBubbles`, `bubbleOf`), drawn over EVERYONE NOT BEING PLAYED (today the
  one standing by; with nobody played, both). A TAP (input/controls.ts `takeTaps`: a finger or pen alone on the view,
  moved under 12 px, lifted within 0.35 s; a drag or pinch never is) ON SOMEONE shows or hides theirs; a tap on nobody
  does nothing. ON A COMPUTER, T with the mouse over someone (controls.ts `hover`) does the same, and T anywhere else does
  EVERYONE: all hidden if any bubble is showing, else all shown, the one played included, so a 🔄 swap keeps them so.
  WHO IS UNDER A POINT (main.ts `characterAt`): each body a line from their feet to their eyes, projected (a part behind
  the camera cut at it), within 0.3 m of it at their distance and never under 28 px (`TAP_BODY_HALF`, `TAP_REACH_PX`);
  two under it, the nearer. A notice says what happened ("💭 John's thoughts hidden", "💭 Thoughts shown for everyone").
  Flips are kept by name for this game only (`thoughtFlips`); choosing in Settings -> AI thoughts puts everyone back to
  it; on Hide a tap shows the full bubble. TESTED (dev server, 932 x 430, touch): the Homestead in third person, the town
  in first person, Settings on Hide, and a swap: every tap, T and drag as described, no errors; the built game compiles.
  AND ALWAYS OVER THEM, HIDDEN OUT OF VIEW (Joshua, same day: "do that always float over the character and if out of
  camera view, not show?"; ui/thoughtBubble.ts): while their head is on the screen the bubble sits over it, kept just
  inside the screen's sides and top so it can be read; off the screen, behind the camera or past 80 m it is HIDDEN (no
  more docking at the top middle with ◀ ▶, and no longer held above 55 % of the screen: near the bottom the sticks and
  buttons are drawn over it). PICTURED (Homestead, 932 x 430): over John, tapped off, following a turned camera, none
  with John behind the camera.
- v0.2.208 (the clothing library; the game is unchanged): EVERY OUTFIT AS A REUSABLE CLOTHING LIBRARY, NOTHING BAKED
  AGAIN (Joshua, 2026-12-15: "establish a reusable clothing library for GDM, TOTL and my other games... separated into Male
  and Female, with individually named outfit folders... Avoid exporting an entire duplicate character for every outfit";
  "Yeah, good to build it"; then, of my first try, which baked each outfit's clothes apart from her skin in the builder:
  "why are you baking when TOTL can use and render exactly what's already done?... The same max model"). `exports/
  clothing-library/` (its README.md is the import guide): all 45 outfits GDM's Settings offers (41 hers, each catsuit in
  its three necklines; 4 his), one folder each under Female/ and Male/, named as Settings names them; manifest.json;
  bodies/female.json, male.json (bone names, layout, belly keys, face mask); clothingLibrary.ts (plain three.js:
  `loadOutfit`, `wearOutfit`, `kitForOutfit`); copy_outfit.py (an outfit into another game with every file it needs).
  AN OUTFIT IS NOT A CHARACTER: every export of a body keeps its one texture layout and skeleton (TOTL's `mary-hd.glb`
  uses GDM's to 0.7 of a texel at 4096, its 68 bones by the same names), so an outfit is the body material's COLOUR,
  SURFACE and NORMAL pictures, a PALETTE MASK (M1-M3, John's black suit), a SKIN MASK (where her skin is bare in it, for
  the appearance's tone, from its bake's roughness: the drawn roughness carries the cloth shine and cannot tell) and its
  3D pieces in gear.glb. MADE BY `Game/scripts/make_clothing_library.py` (list, draw, write; about an hour; kept in
  Game/clothing-tmp/, ignored): each look drawn in the heroine lab by GDM'S OWN MATERIAL (export/clothingExport.ts,
  heroineLab `exportClothing`, totlExport.ts `renderUv`), so what GDM draws live (side bands, the under-belly waistband,
  front panels, the emblem, prints, knit tints) is flattened into the colour as at her baked belly; drawn again
  with her accent as a far key for the palette mask (GDM's rule, linear light); the drawn islands GROWN into their gaps
  (gaps taken from the stored picture left a light line along every seam, pictured). A colour or surface GDM's material
  does not change is NOT COPIED: outfit.json points at it in the repo (`"gdm": "Game/public/heroines/..."`): 24 colours
  and every normal; the library is about 87 MB. Any live part that changes her colour always gets the drawn picture (John's
  badge, under a thousandth of his picture, first came out red with no letters on the stored one: Joshua caught it).
  THE PIECES (gear.glb, on the TOTL export's skeleton, `buildSkeleton`): rigid pieces on the bone they hang from (boots,
  gloves, collars, shoulder plates, bracers, knee guards, hip panels and capes, holsters, pouches; hair, guns and clips
  left out), pieces on her skin skinned to her bones (the belt and its straps, sneakers); THE BELT READ AT EVERY BELLY KEY
  (0-200 by 25) with her live body and written as morph targets `belly_N`, the body's own names (it moves up to 14 cm and
  rides under her bump as in GDM); with a palette each piece's points carry `accent`/`accentSole` marks (the lab made her
  gear with the key; colours moved back to her accent). CHECKED in `Game/clothing-test.html` (development server only,
  vite.config.ts DEV_ONLY): every outfit worn by the TOTL exports' Mary and John through clothingLibrary.ts alone, front,
  back and at 200 %, beside GDM's own thumbnails (the same), palettes on M1 and John's suit. KNOWN (README): the side bands
  stretch with her belly (GDM keeps their width); the under-belly waistband stays as at 10 % (GDM moves it under her bump);
  knit and print depth not carried; capes hang at rest. NOT MADE (his call first): his J2, J3 and casual J1-J6. The one
  model with runtime detail for TOTL is the TOTL agent's task (Trello 02.05-B).
  THE TWO TONES, LEVEL AT ANY BELLY (Joshua, 2026-12-15, of the 200 % sheet: "double check these at max belly as the two
  color where they meet, it appears the top comes into the bottom color and not a straight line"; then "Yeah, fix that
  two tone… it appears some aren't straight lines"): GDM had it too (the line rode her skin as baked). FIXED IN GDM
  (outfitMaterial.ts, see the catsuits' TWO TONES above) and NOT FLATTENED in the library: the nine two-tone catsuits'
  colour is their one-colour bake's own (drawn with the tones off: SkinMaterials `setToneShown`, `toneNow`), and
  outfit.json `twoTone` carries the rule: `on`, `top`, the line as a plane in her HIPS' BIND SPACE (a point's place there
  is the bone's inverse bind matrix times the mesh's bind matrix times the point, the same in every copy of her body:
  TOTL's mary.glb keeps its points quantized by gltfpack), and her arms' bones by name; clothingLibrary.ts draws it in
  the body's shader as GDM does. Pictured at 10 and 200 % pregnant, GDM and the library: straight.
  THEN THE BAND UNDER HER BUST, THE OVAL, THE TRIMS (Joshua, same day, of the library's 200 % close-ups: "for the gold and
  black at larger belly, it looks like the bottom trim is bigger… can you make sure it's the same size and check the
  edges for smoothing?"; "also, instead of keyholes, can you do oval instead?"): (1) the two tones' line RISES with her
  belly so the band under her bust keeps its width along her skin (see the catsuits' TWO TONES above), and outfit.json
  `twoTone.lineByBelly` carries the plane's `d` at every belly key, read by clothingLibrary.ts `setBelly`; (2) THE OVAL in
  place of the keyhole, every catsuit's first style (see above): gold, black, silver and bronze re-baked, skin heights,
  packed pictures (49-65 dB) and their thumbnails, the two-tone ones' thumbnails too; the keyhole's own rim and slit had
  the roughest edges, and the keyhole's and a first oval's ring bottom had run into a blob of trim from 100 %. In the
  library the seven keyhole folders became `...-Oval-And-Turtleneck`; the 13 oval and two-tone catsuits drawn again.
  THEN THE TWO TONES' EDGES (Joshua, same evening, of the gold & black low U: "Is the edging for the gold over black rough
  and not a smooth line?"; "Just fix the edging, collar is fine"): along an edge where the suit meets her skin a texel is
  part suit, part skin. The two-tone rule only redraws a texel near the suit's colour: the ones further off stayed a dark
  mix of black and skin, the nearer ones came out in the top colour as light as the whole texel (her skin's light counted
  as the suit's: up to 5.8 times too light on the black suit), a DOTTED RIM of dark and bright specks the one-colour
  suits do not have (pictured against the plain gold). Also about 900-1,900 specks per gold or silver bake, texels of
  the darker trim that happen to be near the suit's colour, drawn in the top colour: black flecks on the black & gold U's
  gold trim. NOW each two-tone bake has a TONE MASK (`scripts/make_tone_mask.py`, no browser, a few seconds each:
  `public/heroines/catsuit{Gold,Black,Silver}{,Low,High}/tone.png`, 4096, look.json `tone`, `files.tone`; bakedLook.ts
  `loadToneMask`, red-green at the Character textures size): red the suit's share of each texel along her skin's edges
  (the texel as her skin's colour there plus a share of the suit's, her skin found by its COLOUR: by the surface
  picture, a quarter the size and soft across an edge, the band broke up), green that band; the specks kept as baked.
  outfitMaterial.ts draws a texel in the band as itself plus its share in the top colour; the rule as before everywhere
  else, so the COLLARS, the oval's ring and the rest are unchanged (pictured before and after). Tried and dropped: the
  same for any colour next to the suit (a trim, a collar): a trim only a shade off the suit gave a noisy share and the
  black & gold oval's ring and the collars' edges went ragged. The library's two-tone outfits point at the same masks
  (`twoTone.edges`; clothingLibrary.ts the same lines). RE-RUN make_tone_mask.py AFTER RE-BAKING ONE OF THE NINE BAKES.
- v0.2.209: AN OUTFIT'S COLOUR, ANY COLOUR, CHANGED AT ONCE (Joshua, 2026-12-15, of Mary's M1 and John's black suit in
  orange, green, blue: "can those be customized later and not baked maybe using like a color swap in-game?"; offered any
  colour and an instant change: "Yeah, can do for GDM and if it works well, and add to TOTL"). (1) ANY COLOUR: Settings ->
  HEROINE -> Outfit colour and John's outfit colour end with a RAINBOW swatch, the phone's own colour picker laid unseen
  over it (hud.ts `paletteRow`, hud.css `.gd-palette-custom`); a colour of his own is saved as '#rrggbb' in `gdm.palette` /
  `gdm.johnPalette` (looks/palettes.ts `CustomColour`, `isCustomColour`; `?palette=%23ff3399` too), the swatch then in it,
  "Your colour #FF3399" under the row; Match Mary follows hers. (2) AT ONCE, IN PLACE (fast/outfitColour.ts, FastHeroine
  `setOutfitColour`, contracts.ts): her skin's part was live already (outfitMaterial.ts `setPaletteNow`: the mask's shift,
  her side band, the emblem); her 3D GEAR was made in the colour, so a change made her again (about 8 s under the cover).
  Now a look that takes a palette ALWAYS loads its mask (about 1 MB at a phone's 1024) and has its gear made in a far-off
  KEY colour (`OUTFIT_KEY` #fe02fc); `findAccentParts` walks her gear once and writes down every place the key landed (a
  material's colour or glow: guns, clips; each point of a piece painted point by point: belt, buckle, holster and pouch
  trim, boots), and `set` paints them in any colour, as often as asked. John's SOLES are a dark shade of his trim: made
  with the key they are its shade, written down apart and painted by the gear's own rule (his own neon keeps its own
  soles: `soleFor`). Found: Mary in M1 6 materials and 710 points, John 6 materials, 764 points (238 of soles). main.ts:
  a colour change is no longer a reason to make either of them again (`changeJohnOutfit`); her colour changes while John
  is played too; a body made while a colour was being picked takes the colour as it is now. The weapon table's clips keep
  the first outfit's colours (as before). MEASURED in the built game (town, 932 x 430, touch): a change 0.3-1.3 ms, the
  same bodies before and after, no cover, no errors; pictured: their own colours, Electric Blue, Bright Orange, Neon
  Green, his #FF3399, Mary Purple with John #FFD200. TOTL's kit (exports/totl-legacy/totlCharacters.ts `setPalette`) and
  the clothing library (`worn.setPalette`) took any colour in place already: for TOTL only its picker is to add (his "if
  it works well").
- v0.2.210: JOHN'S OWN BLACK & NEON TAKES THE OUTFIT COLOUR TOO (Joshua, 2026-12-16, of v0.2.209 on his phone in the
  Homestead, Mary played: "her trim and badge color changed... but his didn't"; "They should both update regardless who
  is playing what character"; "settings control it... you don't need to be playing a character for it to take effect").
  It was already per character, whoever is played; his DEFAULT outfit, "Black & neon (his own)" (`john`), had no palette,
  so only "Black suit (any colour)" changed. Now `john.ts` `palette: { accent: '#39ff14' }` (his collar's and cuffs'
  builder trim), its mask made (`scripts/make_palette_mask.py john`: 56,296 texels, 0.03 % of the stored picture's accent
  left out; the stored bake untouched), and his gear follows it (gear.ts `johnGear`: belt fittings and buckle, guns'
  glow, clips; in PALETTE_GEAR). John's colour row says which of his outfits take it. MEASURED in the built game (town,
  Mary played, John in his own): his collar, cuffs, buckle and guns' glow follow Mary's Electric Blue and #FF3399, and his
  own #FFD200 with Mary in Purple, at once. Still without a colour: his hunter green and camo suits and Mary's outfits but
  M1-M3. The clothing library's John "Black & neon" folder has no palette mask yet (re-run its write step to add it).
- v0.2.211: BUILDER v0.9.95 AND JOHN'S EIGHT NEW OUTFITS, MADE OF THE BUILDER'S ACCENTS (Joshua, 2026-12-16: "Can you
  next, start on the remaining outfits for John? Grab the latest CCBS update as it has the painted hems for shirts which
  look nice now… may have you update hers later. You can use multiple agents as needed"). (1) THE BUILDER v0.9.95 (see THE
  BUILDER above; `meshoptimizer` pointed at the game's copy). JOHN'S OWN THREE LOOKS RE-BAKED on it (john, johnSuit,
  johnSuitBlack: 61 / 46 / 44 dB against their v0.9.79 bakes, the differences thin lines along a few edges); HERS NOT.
  (2) A PAINTED SHIRT'S HEM (bakeLook.ts): the builder's new HEM BAND (`hemBand.ts`, the mesh 'hemBand') is laid live from
  her shape and pose; written down as a piece it came out a white, ragged sheet. The bake keeps the PAINTED hem under it
  (its level line and stitched band, the same edges), her skin's "bare under the span" values cleared, and leaves the
  band out (`isExtraPiece`). Front and sides the same; not kept: its span across the top of the seat's groove and its fold.
  (3) HIS OUTFITS ARE THE BUILDER'S ACCENTS (v0.9.94, Char_B accents.ts: stripes, rings, panels, piping, each drawn for
  each pixel inside its piece's cloth, then baked): kept on the layers as a CCBS save keeps them, so a save of them opens
  in the builder to be tweaked. `johnCatsuits.ts` (`accent()`, `accentLayer()`): THE BOARD'S J2 CAVERN EXPLORER
  (`johnCave`, navy, sky blue) and J3 FIELD OPERATIVE (`johnField`, black, olive and a grey V yoke), on his J1 suits' gear.
  `johnCasual/` (shared.ts says how; one file a look, `jN.ts`, and its gear's numbers apart, `jN-gear.ts`, which gear.ts
  reads without the builder): the casual board's J1 TECH TEE & UTILITY PANTS (`johnTechTee`, lime), J2 TRAINING TANK SET
  (`johnTrainingTank`, blue; the builder's tank, its neck raised), J3 ZIP TOP & CARGO PANTS (`johnZipTop`, grey and
  charcoal raglan, blue), J4 UTILITY ROMPER (`johnRomper`, the catsuit cut at short sleeves and 0.34 of his leg, athletic
  shorts over it for the waistband and hems, burnt orange), J5 CASUAL JACKET SET (`johnJacket`, a navy long-sleeve shirt
  over a grey tee, its open front an accent panel in the tee's grey edged blue), J6 FIELD CASUAL (`johnFieldCasual`, an
  olive henley, grey cuffs and panels, no palette). Pants are his compression tights (the builder has no trousers for him):
  pockets and knee pads are accent panels. The chest's gap under a drawn top is filled UNDER it (layer 2), so the top's
  accents are never covered (`johnCasualLook`). Every one but J6 takes the outfit colour (palette masks made; `keyedLook`
  now keys the accents' colours and borders too). Settings -> John's outfit lists all eight. THEIR GEAR (gear.ts
  `johnCasualGear`): his belt with a silver buckle, guns glowing the trim, the emblem, PLAIN black boots as the board's
  (`bootAccent`). Made by two helper agents (J1-J3, J4-J6) and the lead (the suits); their notes: docs/agents/
  john-casual-a.md, john-casual-b.md. WHAT THEY FOUND: a leg's `around` is measured round the hip-to-knee line, so high on
  the thigh a shape sits 20-25 degrees further OUT than its number; a drawn top needs a `length` (else it is painted point
  by point, ragged), and for a hem at the waist `top: 'cropTee'` with `length: null` and `hemFront`/`hemBack`; a wide trunk
  stripe ending near his neck colours the whole collar; the chest's fill has no accents, so a line down the front middle
  breaks there (J4 copies its zip onto the fill, `withZipOverGap`); the builder's tank is shaped for her (a small step where
  strap meets armhole on him, a few specks under his arm). A dev server with GDM_NO_HMR=1 never reloads its pages (several
  bakes at once). THE SITE IS NOW 1.1 GB (Pages warns over 1 GB, "deployment might fail"; the outfits' WebP fallbacks are
  99 MB of it). TESTED in the built game (town): John in the romper, his colour changed live, no errors.
  THEN, HIS FIRST LOOK (Joshua, same day, the J2 row circled: "Yeah, fix the remaining issues, otherwise, the tank top is
  the biggest issue I see"): (1) J2's TANK IS PAINTED BY CODE (johnCasual/j2.ts `TANK`, `tankPainter`): the builder's tank
  is laid out in metres for HER body (thin straps on him, a step where strap met armhole, specks under his arms), and its
  tee with NO SLEEVE (sleeve -1, `armOpening`) does not lay its rounded armhole on his body (the dial changed nothing):
  the edge fell on the row where his arm's skin meets his side's, torn over his shoulders. Now two code-painted layers
  (shared.ts `Piece.template` may be null; a code-painted layer still takes the builder's ACCENTS: its side panels and
  seams), the blue BINDING the whole tank and the black over it a binding's width (0.011 leg lengths) smaller at the neck
  and armholes, every edge by where a point IS (paintMask `position`), measured on him: a CREW NECK about the middle of
  the base of his neck (found from the ring of his neck's skin there), a ball in front, squashed flat behind (a round one
  cut a notch down his spine's groove, a tube straight up a hole down his back where it curves in), above the base by
  distance out alone; ARMHOLES as the builder's sleeveless tee's are, a U seen from his side about his SHOULDER JOINT
  (found from the ring of his arm's skin at it) past a gate 0.085 inside the joint at its height and 0.06 at its foot
  (0.19 under it); his arm's own skin where it carries over 0.65 of it (`ARM_SKIN`: 0.5 tore his armpit, 0.75 left blue
  fins on his inner arm); his neck's skin looked at only to 0.07 over its base (his head is wider than his neck).
  `trunkPlace(v, place, true)` counts ALL his arm's skin as trunk: an edge by `armShare` alone is needed to keep a painted
  shape off his arms. (2) J5's STAND-UP COLLAR (fast/suitGear.ts `collarColour`, `collarEdge`, `collarOpen`, `collarTo`;
  gear.ts `JohnCasualGear.collar`): Look 2's collar made a jacket's, matte cloth in the jacket's navy, edged in its blue
  (the outfit colour changes it), open 70 degrees at his front, 0.42 up his neck, 8 mm off it. THEN (Joshua, of the
  first: "J5's collar isn't connected to the jacket… it looks weird": a band of his skin between it and the jacket's wide
  V neck): the jacket's neck is a CREW at the base of his neck (j5.ts `JACKET_NECK` 0.985 / 0.99) and the collar starts
  down on it (`collarFrom` -0.2 of his neck bone; -0.3 dipped a dark notch into his spine's groove behind); with a crew
  the jacket's chest gap showed the grey tee either side of its open front, so a SECOND FILL under the jacket, over the
  tee, in its navy and carrying the open front's grey and blue (layers [pants, tee's fill, tee, jacket's fill, jacket]).
  (3) THE TEES' ARMPITS (J1,
  J3; shared.ts `armpitFill`, `Fill.armpits`): the skin round his arm's root (his arm carrying 0.04-0.85 of it, no further
  down his arm than 0.2 of the way to his wrist) painted under the top in its fabric, so the gaps along the sleeve's foot
  show the shirt (taken down his arm, it hung torn patches under J1's sleeves). J3's dark streaks at his armpit are its
  raglan's own edges, left. Re-baked: J2, J1, J3 (skin heights, packed pictures 50-59 dB, palette masks 0.04-0.5 %).
- v0.2.212: THE SITE SLIMMED FROM 1.1 GB TO 0.49 GB, NOTHING BAKED AGAIN (Joshua, 2026-12-17: "what is eating up all that
  file size and can we compress and consolidate when possible?"; then the plain looks, the farm and the Homestead Lab out:
  "The plain outfits like plain pink, black catsuit.."; "Yeah, share before and after screenshots and if any images or
  stuff got visually lower quality"). MEASURED FIRST: 878 MB of it was the 44 outfit folders, and most of each was the
  BODY's, not the outfit's, copied 44 times. (1) ONE COPY OF WHAT EVERY OUTFIT OF A BODY SHARES (`scripts/
  share_body_files.py`, `public/bodies/female/`, `public/bodies/male/`; look.json `bodyFiles`): HER SKIN'S DEPTH (was
  242 MB packed + 28 MB WebP: it is only read on bare skin, and her bare skin is the same in every outfit, 95-99 % of
  texels bare in two outfits within 4 of 255), made by the lab's recipe from her BARE skin's colour gathered from every
  outfit, the rest filled in round it (so no cloth edge in it: the old ones had a ridge along every hem); HER SKIN'S
  RELIEF (normal, 85 + 15 MB: each outfit's own was the same skin relief on bare skin, 99.3 % within 3 of 255, and FLAT
  under cloth, 99.5 % within 3), the average of the outfits' relief where each is bare, laid flat under cloth by the
  shader from the outfit's own surface picture (outfitMaterial.ts `flatUnderCloth`), which gives back each outfit's own;
  HER SHAPE (109 MB: texture places and bone weights byte for byte the same in every outfit of a body), one body shape
  (each point at the median of its places) and each outfit a `shape-changes.bin` (shapeFile.ts VERSION 2: its points'
  steps and normals less the body's, wrapping round, gzip: about 32 KB, was 2.4 MB) that the game adds back exactly
  (bakedLook.ts; to 0.015 mm, the shared box's step; checked for every outfit as it is written). Body files: her 14 MB
  (shape 2.4, relief 3.1 packed 53.7 dB, skin depth 7.5 packed 63.8 dB), his 10.5 MB. (2) THE BAKE'S OWN PICTURES OFF THE
  SITE (vite.config.ts `pwa`, 60 MB): each outfit's albedo.webp (4096) and normal.webp STAY IN ITS FOLDER (the scripts read
  them: share_body_files, make_tone_mask, make_palette_mask, the clothing library, the TOTL export) and the build leaves
  them out; if a packed colour picture ever fails the game uses its albedo-small.webp (1024). (3) THE ISLAND'S HEIGHTS ONCE
  (91 MB): height/ (Beyond Extinction's 8 x 8), height32/ and height64/ were the same heights as height16/; all 5,184 of
  their tiles were checked to be, pixel for pixel, parts of the 16 x 16 tiles, and are deleted; the game cuts the grid
  chosen from height16/ as it loads (tileStreamer.ts `readGridTile`; Settings -> Island grid still offers all four). (4)
  THE THREE PLAIN LOOKS OUT (74 MB): `blazePink`, `blazeCatsuit` and the hidden `blaze` (looks/blaze.ts stays: its export
  is what the other looks are built on); a saved or asked-for one loads the default (heroineSettings.ts `REMOVED_OUTFITS`).
  (5) THE FARM AND THE HOMESTEAD LAB OUT (about 1 MB: world/farm/, world/homestead/, camera/strategyCamera.ts,
  public/homestead/, its Settings rows, 🗺️; a saved `gdm.map` of 'homestead' opens the island; the home stack they used is
  the Fishers' home's and stays: the household simulation 39 of 39). WHAT THE SITE IS NOW (dist): 487 MB, of it
  heroines 339 (each outfit about 8 MB, nearly all its own colour picture), builder files 68, island 47, bodies 25.
  AFTER A RE-BAKE: bake_heroine.py -> make_ktx2.py (an outfit's own albedo and surface only now) -> share_body_files.py
  (for its body) -> make_tone_mask.py / make_palette_mask.py if it has them -> make_outfit_thumbs.py.
- v0.2.213: EVERY PAINTED SHIRT'S HEM DRAWN LIVE, THE BUILDER'S WAY, ON BOTH OF THEM (Joshua, 2026-12-17: "did you grab
  the latest CCBS? If so, can you update all the painted shirts for both of them with the bottom hem?"). The builder is
  v0.9.95, the newest (its `main` 470622d). ITS HEM (Char_B sarahlab/hemBand.ts, fabricMaterial.ts) is drawn PER PIXEL
  from how far each point is over the hem: a stitched band of the shirt's own colour 0.1 darker (`SHIRT_HEM_BAND` 2 cm),
  a seam line at its top kept at least a pixel wide (`CUT_SEAM`), and a fold at its bottom edge (`HEM_BAND.roll`, the
  surface turned under). A bake keeps only paint, so baked, that band came out as soft paint with no seam: on John's
  black tee over black tights nothing showed at all, and Mary's six were still v0.9.79's hem (a crest at her front).
  NOW: (1) THE BAKE (bakeLook.ts 3a'', bake/shirtHemBake.ts): the shirt's painted band is left out of her picture
  (`withoutPaintedHemBand`: its template's band.hem 0) and the bake writes `hem.bin`, every point's height over the hem
  in metres (Int16 at 0.01 mm; her arms, and anything over 30 cm away, HEM_FAR), read off the builder's own room
  (its probe `paintCutState()`: the hem's height in her rest units; `hemHeights`: the point's `fabricRest.y` +
  `fabricSlip.y` less it, the builder's own sum), with look.json `shirtHem` (band, shade, seam, roll); the bake page
  sets `&bakeroom` in its address so the room puts that probe up. A shirt the builder does not cut (J2's code-painted
  tank) gives its own (`HeroineLook.hemOf`: j2.ts `tankHemOver`). (2) THE GAME (heroine/liveHem.ts, bakedLook.ts,
  shapedBody.ts attribute `hemOver` on every detail level, outfitMaterial.ts `SHIRT_HEM_COLOUR`, `SHIRT_HEM_FOLD`):
  the band, the seam and the fold drawn per pixel as the builder draws them, the fold's up along her skinned hips
  (`vHemUp`). It rides her skin as her belly grows, as the paint does. (3) WHICH: `HeroineLook.liveHem`: Mary's six casual
  sets (casualSets.ts `hem: 'drawn'`, now the default; the crop tees M5 and M6 given the band too), John's own black and
  neon (john.ts), J1, J2, J3, J5 (its jacket, the top layer, its own 4 cm band) and J6 (its henley given the band); not
  his suits or J4 (one-pieces). RE-BAKED on v0.9.95, those twelve (her six had last been baked on v0.9.79: their shape
  moved up to 3.5 mm, the builder's own changes); her other looks NOT. (4) share_body_files.py `--join <outfit> ...`: a
  re-baked outfit joins its body's shared files as they are (its shape written as changes from the body's; checked to
  come back exactly), so a re-bake rewrites only itself; a point under `HELD_IN` 0.5 thousandths outside the body's box
  is held onto its edge (J2: one point, 0.13: a re-bake moves John's points up to 0.6 thousandths, his breath and the
  builder's crease worker never caught at quite the same moment); further out it says to run `share` for the body.
  THEN, THE LAST THREE (Joshua, same day: "Fix the last 3 things you mentioned and then push if good"):
  (5) THE SPAN ACROSS THE GROOVE OF HER SEAT (liveHem.ts, `span.bin`): the builder lays its band FLAT across a groove of
  hers (Char_B hemBand.ts `HEM_SPAN`), so behind her the hem goes straight across the top of her cleft; the game drew it on
  her skin, which went down into it (a dark line down through the band). Nothing baked again: the bake page's span mode
  (`?hem_span=1`, bakeLook.ts `bakeHemSpan`; `scripts/make_hem_span.py <looks>`) opens the room as a bake does, lays the
  builder's band with its span and without (its lift 0, so the span is the only difference: the probe's `hemBand({ span,
  points: true })`), and writes for each point it moves the MOVE and the facing the band is lit with (a count, then a
  Uint32 and six Float32s a point, her model's own units; the band's points without the span measured 0 off her own
  shaped points, look.json `hemSpan.frameGapCm`). EVERY TWIN OF A MOVED POINT IS MOVED WITH IT (her texture layout's seam
  runs down the groove: one place is two points, the band took one, and a hole tore open at the top of her cleft). The
  game (shapedBody.ts `hemLift`, `hemFace` on every level; outfitMaterial.ts `shirtHemSpan`) moves her own points by it
  before her bones carry them, turning their facing to the band's (all of it from 4 mm moved), AS FAR AS SHE STANDS ON
  HER FEET (FastHeroine `setHemSpan(1 - sitS)`; the builder's `stand`: seated, none), and ONLY THE SHIRT: a point more
  than 6 mm under the hem is moved less and less, none from 16 mm (`SPAN_UNDER`: the builder's band reaches under the
  hem and is cut there per pixel, her skin going on down into the groove). Written for M1-M4 (1,020 points, 4.3 cm at the
  most), John's own tee, J1 and J3 (682, 3.1 cm); the builder lays no span on the crop tees, J5's jacket, J6's henley or
  J2's code-painted tank (J2 keeps a small dip at the top of his cleft). Pictured from behind at 10, 100 and 200 %,
  walking and running, beside the builder's room: straight across.
  (6) THE CROP TEES' EDGE (M5, M6: look.json `shirtHem.slip`, written by the bake for a top with no length): the builder
  draws a painted top's hem at each pixel from where the point would be HAD HER SKIN MOVED SMOOTHLY (fabricMaterial.ts
  `fabricCutAt`, her rest place plus her slip; skinSlip.ts), and the baked picture's edge rides each point as baked: over
  a big belly, which the builder shapes unevenly point to point, it came out in teeth. Now each point near the hem (10 cm)
  is told how far it has slipped up or down since the bake that her skin round it has not (shapedBody.ts `hemSlipAt`,
  `measureHemSlip`: its motion's height less that motion smoothed on the front panels' grid, `blurredMotion`, now shared;
  measured at 100 / 200 %: 2 mm at the 90th percentile, 1.2 cm at the most), its height over the hem moved by it
  (`hemSlip`), and her picture read across the baked edge to the line's side (outfitMaterial.ts `shirtHemSlip`: 3 mm past
  the baked edge, found by how its height and the picture's place change from one pixel to the next, no further than
  4 cm; `#define vMapUv`, `vRoughnessMapUv`, `vMetalnessMapUv`, so everything read by her picture's place after it reads
  there). Pictured at 10, 100 and 200 % with her live body, beside the builder's room: a clean line where it was torn.
  A shirt with a length (M1-M4, his) still rides her skin as baked. LESSON: a dev server started before a code change
  can serve the old code to a page it had served before: restart it after editing (`pkill -f "vite --port 5173"`).
  (7) THE CLOTHING LIBRARY: Mary's M1-M6 and John's own drawn again (`make_clothing_library.py <looks>`: their new hems;
  John's own now with his palette mask); the plain pink and plain black catsuit, which GDM no longer offers, taken out of
  it (the script now drops any outfit Settings no longer offers). The span and the slip are not in it (TOTL's body has
  neither: its README says so). The TOTL EXPORTS are unchanged: Mary wears M1 (the research catsuit) and John his black
  suit, one-pieces with no shirt hem.
- v0.2.214: MARY DRESSED FOR WORK AT HEADQUARTERS (Joshua, 2026-12-23, of the prologue's Scene 4, where she stood in the
  office in the pink two-piece: "go ahead and fix the outfit since it's not at the gym, lol"). A CHAPTER MAY SAY WHAT SHE
  WEARS: story/chapters/chapterData.ts `ChapterData.outfit` (a look's name), as it says her pregnancy; `maryHeadquarters`
  the A.R.C.H. research suit (M1, `maryResearchSuit`). main.ts `storyOutfitNow`: for that chapter only, over the outfit in
  Settings, which is neither changed nor saved over (`?look=` still wins); an outfit he picks in Settings meanwhile is put
  on and kept as ever, and the chapter's own is back at its next start. A later chapter gives its own the same way.
  HER BELT AND GUNS OFF, ON A RACK BY HER DESK (Joshua, the same day: "Let's remove the guns and belt and could add like on
  a hanging rack similar to the house, then push"): in Scene 4 she wears neither; they hang on the north wall
  (world/prologue/beltRack.ts, `Headquarters.rack`; world/hungBelt.ts `hangBelt`): HER OWN gear laid out another way,
  nothing modelled: the belt's points (beltGear.ts `layout`: where on the belt each is) moved from round her to a line
  over two pegs, each holster and its gun one solid piece hanging barrel down, the thigh straps pressed flat behind it, the
  pouches and clips in their places; the copies share her gear's colours, so an outfit colour changes both. At the rack
  the prompt says PUT ON BELT / TAKE OFF BELT, as at the house's nightstand: both hands go up to it, it changes places.
  Not saved: each start of the scene finds it on the rack. Hiding the gear on her is one shared class now
  (world/gearShown.ts, taken out of homeLife.ts). LESSON: a body just made or moved must have its whole skeleton's
  matrices brought up to date before anything is measured off it (an outfit changed there hung with no gun or straps).
  THE OPENING, DRAFT 2 (the same day; approved the next step in v0.2.215 below): `docs/plan/OPENING_DEMO_DRAFT_2.md`.
- v0.2.215: THE OPENING DEMO, DRAFT 2, BUILT (Joshua, 2026-12-23: his implementation brief, "I approve the plan:)", the
  build plan's five picks, then the four faces and the seven voices). About eight minutes, four scenes, played start to end;
  Settings -> WORLD -> Map -> Prologue (`?map=prologue`, `&scene=1..4`, `&step=<id>`). READ FIRST for any story work:
  `docs/agents/opening-demo.md` (who owns what, the rules) and the five parts' own notes beside it (`opening-demo-engine`,
  `-underground`, `-expedition`, `-headquarters`, `-cinematics`): each says what a chapter writer can count on.
  (1) THE STORY FOUNDATION, for every chapter to come: `story/contracts.ts` (every shared interface) -> `story/engine/`
  (the director, who speaks, the scanner, the prompt's things, quests, flags, control by CLAIMS, checkpoints) ->
  `story/stage.ts` + `stages/` (a place joined to the game loop; main.ts knows only `tale`) -> `story/chapters/` (a chapter as
  STEPS with `run` and `skip`; every step is a checkpoint, `gdm.story`) -> `story/data/` (every line, by id). `story/cast/`
  (people from light models), `story/cinema/` (shots, voices, sounds, the title).
  THE RULES IT KEEPS: one conversation at a time; the player and the picture always come back, whatever a script does; a step
  that breaks is skipped; the subtitle never waits for a voice; nothing can be failed (Lena's rescue follows the distance left,
  not a clock; stalled or going the wrong way, John goes on by himself).
  (2) THE TEAM (Joshua, of their faces: "1) Looks good."): Marcus, Dr. Lena Ortiz (his CCBS Lena), Theo, Dana:
  `heroine/looks/cast.ts` (looks only for exporting), `scripts/make_cast.py` (bake -> the TOTL exporter -> gltfpack) ->
  `public/cast/<id>.glb` (about 1 MB, 24,000 triangles, idle/walk/jog/run). Their bakes (`public/heroines/cast*`) are not
  kept: delete them before a build. (3) THE VOICES (his: "2) All the voices sounds great."): ElevenLabs v4, John = Vance, Mary =
  Annika, Marcus = Austin, Lena = Lucia, Theo = Eddy, Dana = Emily, the scanner = Vector; 75 lines, DRY and mono in
  `public/audio/voices/<line id>.mp3` with `voices.json` (seconds, in spoken order); the radio, the recording and the
  scanner's ring are added in the game. Settings -> SOUND -> Story voices (`gdm.voiceVolume`). A line with no file is a
  subtitle alone. (The workspace cannot reach ElevenLabs: a one-off GitHub action fetched the file, from his own idea.)
  (4) WHAT THE STORY PUTS IN A HAND (`story/storyHold.ts`, `player.hold('scanner' | 'tablet' | 'mug', side)`): held as the
  house holds a glass; `reach(side, point)` then says where the THING goes. `player.face(x)` holds while they walk (he edges
  sideways through the crack): `face(null)` first to face the way they go. (5) THE TORCH EASES OFF FOR A FACE as for a wall
  (flashlight.ts `people`): at a wall's strength Theo and Lena burnt flat white.
  FIXED ON THE WAY: with a HEIGHT or build set in Appearance the A.R.C.H. EMBLEM lay on her thigh (emblem.ts `jointAtBind`
  read the mesh's inverse place, not the skeleton's); John's own place for it kept (gear.ts `JOHN_EMBLEM`).
  TESTS: `scripts/sim_story.ts` (the engine and Scene 1 with no browser: 154 checks), `scripts/play_demo.py` (A PLAYER THAT
  ONLY FOLLOWS THE SCREEN plays all of it, writes down every line, objective and hand-back, and times the frames),
  `scripts/story_test.py` (one browser at a time: it waits its turn). RESULTS, in the software browser, no errors, every line with its voice: on the development
  server the whole demo from Scene 1 in first person with every talk, and Scenes 2-4 in third person, both to the end card; on
  the built game John's half by a player who talks to nobody, and Scene 4 twice to the end card (third person with the talk,
  first person without); about 6.5 minutes of story time for John and 1.4 for Mary, walking included.
  The most in a frame: John's scenes 50 draws and 136,000 triangles (the place itself 55,000 at most), Mary's 65 draws and
  345,000 (she alone is 111,000: over the brief's 130,000). The island, the town and the Fishers' home load and draw as before.
  Late fix: EXAMINE at the broken mechanism now leans in over its dials while John says what it is, and gives the view back on
  them (tapped from the side, he had described something the player was not looking at).
  KNOWN LIMITS: not yet seen or HEARD on a phone (the test browser is silent and draws 1-4 frames a second); nobody's mouth or
  eyes move; no footsteps; the follow camera can pass through a member of the team; Mary's front locks hang over one eye from
  some sides; people's shadows do not fall on the rock; while somebody is talking to John he goes no faster than 1.7 m/s
  (LISTENING, ours to tune); the edges of Dana's white collar are a little ragged close up.
- v0.2.216: THE DEMO ON HIS iPHONE, FIRST ROUND: HIS HAND ON THE TORCH, AND THE SOUND (Joshua, 2026-12-23, 58 FPS in the
  passage: "Looks amazing so far, but when I move the camera down in first person view his wrists rotated making the hand
  look weird… I thought we set up the audio to play even if in silent mode on iOS but it didn't play. Look at TOTL's method
  for it as it also automatically detected external speakers… the audio was slightly slow to play and it never downloaded
  until it was streaming live").
  (1) HIS WRIST (fastHeroine.ts `TORCH_HOLD`, the torch block): his forearm rather pointed 25 degrees down whatever the beam
  did, on the side of the beam nearest that; with the beam lower than that it was the side OVER the beam, and his hand
  rolled half round it (his palm 0.95 inward looking level, 0.94 OUTWARD at 50 down). Now the side is worked out from under
  the beam however low it points, and as it comes down his hand turns from thumb up to palm down (`over` 70 degrees, all of
  it with the beam `overAt` 45 down), his elbow bent at his side; the torch itself points no lower than `lowest` 72, its
  light still goes where he looks. MEASURED level to 75 down and 60 aside: his wrist 25-28 degrees off his forearm, the
  torch within 1.3 degrees of the spot. (Tried: his arm hung straight down, thumb up: his fist in front of his lap and out of
  his sight.) handReach.ts `elbowToward`: a job may say where its elbow goes. Test pages: `gdm.heroine.torchHold`, live.
  (2) HIS FINGERS' SKIN (fingerSkin.ts, a male body only, as he is made): BUILDER BUG in `male-base.glb`: most of every
  finger's skin hangs partly on its NEIGHBOURS' bones (7,200 of his right hand's 7,400 finger points over 5 %, up to half).
  Closed round a torch his fingers dragged pieces of his thumb along: a flat strip with a spike. Now each point is the
  finger's whose sure points are nearest ALONG THE SKIN, and what it has of another finger's bones is taken off (kept
  between two fingers' bases). Every grip of his is better for it. His hands at 60 % IN THE STORY (they are in front of the
  player's eyes; 18,500 triangles more; 15 % elsewhere, as he asked beside Blaze; 30 % left his little finger faceted).
  (3) THE SOUND IS TOTL'S WAY (audio/sound.ts, its top says how): `navigator.audioSession.type = 'playback'` (older iPhones:
  a silent <audio> going round), so the SILENT SWITCH no longer mutes the game, on every map; it had never been in this game,
  only in TOTL and Anthill Airways. `heal`: stopped by the phone (earbuds, a Bluetooth speaker, a call) it is started again,
  looked at every 2 s, a new context made if it will not wake (breathSound.ts, ambience.ts, waveSounds.ts notice and carry on
  in it). Stopped with the page hidden. As media playback it stops music from another app, as a video does.
  (4) EVERY VOICE BEFORE PLAY (voices.ts `prepare`, a step of the load: "Loading the voices, 30 of 75…"; all 75 are 1.6 MB):
  each was fetched as its conversation began, its words on the screen first. The next 8 lines are always unpacked ahead.
  MEASURED: each voice starts in the same frame as its words; nothing fetched in play. (5) TAP TO BEGIN (splash.ts `askTap`;
  the story only, and only if sound may not start yet): a phone lets a page make sound only once it has been touched and
  LIFTED, so opened and turned on its side, the first lines were silent until the first thumb came off the stick. A touch at
  any time while loading does as well. TEST PAGES: a script that emulates an iPhone's sound must not go by
  `navigator.userActivation` (Playwright's `evaluate` counts as a gesture): go by a real `touchend`.
- JOHN, BLAZE'S HUSBAND (Joshua, 2026-11-21: "Both in game for now... with maybe a 🔄 swap character... like how Beyond
  Extinction does it"; 🔄 next to Settings; his stats exactly as the builder's, no breasts or pregnancy). His export
  `docs/reference/characters/character-john.json` -> `looks/john.ts` (the builder's MALE BASE MODEL, `male-base.glb`:
  123,023 points, 69 bones, his spine one bone longer, only 2 body shapes: his belly is drawn by the builder's
  `maleBelly.ts`, baked at his 50%), baked as `public/heroines/john/` (5 MB). PHASE 1 IN PROGRESS: he loads and walks as
  the fast heroine (`bodyFileFor`, `LOOKS[look].body.model`; bones by role, `measureHuman`). Found on the way:
  (1) BUILDER BUG: a save card on another body loads it at once, and the room's held-back first load loaded him AGAIN:
  two of him, one bare, and his outfit dropped. builderRoom.ts lets that load go only for her body. (2) Her pieces the
  room leaves on him (`cleavageBridge`, `tunicDrape`) are not baked on the male body (bakeLook.ts `herPieceOnHim`); the
  gap the builder's tops leave at the chest is filled in his shirt's navy (`fillCleavage(0.966, 0.5, 70)`). (3) No hair
  on the male body (the manifest's `hair` null; `body: 'male-base'`).
  IN THE GAME (v0.2.126; Joshua: "modify his colors to be Black and Neon Green, had his own stats that link up to his
  organs, and then the swap button"): BLACK AND NEON GREEN (tights #141416, tee #16171a with a neon #39ff14 trim, the
  chest gap filled black; belt and guns black with neon, gear.ts `john`), re-baked. He stands 1.4 m to her right and
  0.6 m behind at the start (her left is the weapons table), made only as a fast body (`createHeroine(..., 'john',
  true)`; Body: Performance only; `?john=off` leaves him out); he has no hidden live body of his own. main.ts
  `Character` { name, body, vitals, ownTurn, x, z, yaw }: `blaze`, `john`, `playing`; the one not played stands where
  left, drawn and updated, his or her OWN vitals stepped (standing still) and fed to the body. His vitals are his own
  `HeroineVitals` (age 30, never pregnant); the belly slider, pregnancy and story steps are always Blaze's.
  🔄 SWAP (hud.ts `.gd-swap`, right of the gear; Edit controls "Swap character"): waits until the one played has
  finished what they are in the middle of (the table, a bar, a door, a holster/draw, a reload, winded, the toilet),
  then hands the controls, vitals card and turn to the other where they stand; a "Now playing: X" notice. EACH HOLDS
  THEIR OWN (Joshua, 2026-11-21: "save the last known heading... each one should save independently"; "hold poses and
  last actions"; main.ts `Character` `cam`, `stance`, `holstered`): their CAMERA (heading and tip, back at once; the
  first time, the way they face), their STANCE (crouched or down they stay so) and their GUNS (in hand or holstered).
  John's guns start holstered, as hers do. (EACH HOLDS THEIR OWN is v0.2.129: NOT LIVE since the step back to v0.2.128,
  kept on `backup-v129`; THEIR OWN CAMERA alone came back in v0.2.134, Joshua: "they need to save and resume their last
  camera position per character": `Character.cam`, saved and restored in `swapCharacter`, cameraRig.ts
  `faceAtOnce(yaw, pitch)`. Their held stance, guns and everything else they were doing came back in v0.2.137, each
  character's own kit: see EACH ONE THEIR OWN below.) An outfit
  change while John is played waits for Blaze ("Blaze changes when you swap back to her"). Test pages:
  `gdm.cast()`. SETTINGS FOR BOTH (Joshua: "link up him to the same detail %"): Target FPS and Skin shine go to both bodies,
  played or standing by (main.ts onGraphicsChange). DETAIL IS THE PLAYER'S (Joshua: "anyone within 5m is the same as
  the player's quality... a smooth transition so it's not a snap"; then "raise it to 20m for mobile, unlimited for PC";
  heroine/fast/otherDetail.ts): the one played keeps the Detail setting (Auto live by default); the one standing by
  is drawn at the player's level NOW within 20 m on a phone (a touch screen), then stepped down one offered level at a
  time to 1 % over the next 10 m (no flicker: a step changes only three quarters into the next); on a computer always
  the player's level. `?other_near=<m>` sets the 20 m for a test. Measured on the phone setting: 21 m 30 %, 24 m 10 %,
  27 m 3 %, 35 m 1 %; back beside her 30 % again (once rebuilt). SHIPPED BODY FILE (v0.2.127): `models/male-base.glb` (17 MB) is in `Game/charb-files.json`; v0.2.126 left it out, so
  the BUILT game had no John (the dev server reads Char_B directly). If he cannot be made, a notice says why. v0.2.128: JOHN ALWAYS FROM HIS SHARP SET (fastHeroine.ts `want`): on the
  iPhone his plain set did not draw (only near the camera, or in first person, was he seen); his levels do not lighten
  anyway (about 88 K triangles each). GRAPHICS TROUBLE ON SCREEN (core/glTrouble.ts): a shader the phone will not
  build, or lost graphics, shows as a notice. THE PAGE NEVER FROM THE BROWSER'S CACHE (sw.js navigate `no-store`): his
  iPhone showed 127's loading screen and then 126's game. COST: about 120-300 K more triangles (his detail follows the frame rate like hers) and 34 draw calls.
  NOT YET: the one not played does not act on needs (bladder held) until the NPC brain; his belly fixed at 50%; his
  breathing uses her thorax data. LATER (Joshua): a one-piece suit for him, dark hunter green or camouflage with neon
  trim. ChatGPT's NPC brain template is kept in `docs/npc-brain/`: next, once John is stable on his iPhone.
  EACH ONE THEIR OWN, AND THE ONE STANDING BY RUNS ON (v0.2.137; Joshua, 2026-11-21: "Each character should store the
  complete state on swap whether crouching, holding on to something, auto shooting"; "Each one should work auto
  independently"; "when you select that character, you can take control back"; "import and set up the AI brain"):
  STEP 1, A KIT EACH (main.ts `Kit`, `makeKit`, `KitState`): every character has their OWN motion, body turn, table /
  bar / door use, holster, belt reload, pace, burst fire, eating, aim and state (stance, bathroom, after-queues, gait,
  winded, wet, limits...). The game's own names (`motion`, `turn`, `tableUse`...) point at the PLAYED one's kit
  (`pointAt`); a few plain values of the played frame are copied in and out (`saveState`, `loadState`). So a swap is
  INSTANT, mid-anything: crouched or down they stay so, a bar or the door held stays held, a reload or a draw finishes
  on its own, their AUTO/MANUAL is their own (`Character.autoFire`; John starts MANUAL). Swapping refuses only while
  frozen or changing outfit. The world's things are ONE AT A TIME (`tableTaken`, `barTaken`, `doorTaken`): no button for
  what the other one has. STEP 2, THE BRAIN (`Game/src/npc/`, ChatGPT's template fitted): `brain.ts` his `NpcBrain` (a
  queue by priority; modes ai / player / scripted), `types.ts` (+ draw, reload), `gdmPort.ts` `GdmActorPort` (its orders
  become `ActorWants`: walk to, look, aim at, fire; it allows fireAt only in AUTO, 1-20 shots, a target it can find),
  `routines.ts` `NeedsRoutine` (the bathroom at 83%, where they stand; food, water and rest only once there are places),
  `autoCombat.ts` `AutoCombat` (in AUTO, every 0.25 s: draw if holstered, reload if empty, else 6 shots at the nearest
  target; nothing over a higher task). The played one's brain is 'player' (does nothing); swapped away it is 'ai'.
  `stepStandingBy` runs the one standing by each frame with the same systems in the same order (no camera, HUD or
  stick). Checked in the town map: John standing by in AUTO drew and fired on his own; swapped to, his brain stood
  down ("Player takeover"); swapped back, he fought on. Test pages: `gdm.swap()`, `gdm.brain('john')`, `gdm.kitOf(name)`.
  NOT YET: they do not walk anywhere on their own (no places for food, water or rest), no cover or dodging.
  THE THOUGHT BUBBLE (v0.2.137; Joshua, 2026-11-21: "draw over John his state of mind 🧠 that way I can know what it's
  'Thinking' and if it's working"; Blaze runs the same brain while John is played): `ui/thoughtBubble.ts` (+ .css), its
  words from `npc/thoughts.ts` `thoughtLines`: who, AUTO/MANUAL and rounds; what the brain does NOW (its active order,
  shots fired / seconds left); WHY (🎯 `AutoCombat.thought`, 🩺 `NeedsRoutine.thought`: the last decision of each, for
  show only); the next order; how the last ended (✓ / ⏸ / ✗ and the reason); needs and danger as the brain sees them. A
  page element over the one STANDING BY's head (their eye + 0.3 m, projected each frame; words 10 a second), never
  below 55% of the screen, under every control, no touch. OUT OF VIEW (aside, behind, past 80 m) it DOCKS at the top
  middle with ◀ or ▶ their way (pushed to the edge it hid under the vitals card or 🔄/⚙️ at 932 x 430). Settings ->
  TEST TOOLS -> AI thoughts (`gdm.npcThoughts`, `?thoughts=off`; on by default while the brain is tested; live: until
  v0.2.179 a change to it fell through to a restart).
  HOW FAR, AND HOW THEY ARE DRAWN (v0.2.145; Joshua, 2026-11-22: "distance to other character so I can get where I
  want the better quality to be so I can test pregnant and not"): two more lines, `📏 8.4 m to John · 📷 9.1 m` (from
  the one played, and from the camera to their middle, worked out in main.ts every frame) and `🔍 30% · sharp · live ✓`
  (their detail now; their sharp set, face/bust/belly/hands at 100 % within SHARP_WITHIN 12 m of the camera, or plain;
  Blaze's live body awake within LIVE_NEAR 12 m of the one played, or 💤). The distances he tunes from it: OtherDetail
  20 m on a phone (the one standing by at the player's level, then down to 1 % over 10 m), SHARP_WITHIN 12, LIVE_NEAR 12.
  John's detail is fixed (1 %), so his line shows no sharp or plain.
  HIS HEAD AND HAIR (v0.2.141; Joshua, 2026-11-21: "Here is the updated look for John with hair and face details now",
  "Look at head details only, not clothing"; his export `docs/reference/characters/character-john-2026-11-22.json`):
  `looks/john.ts` `body.head` is that export's head (a CREW cut, length 0, #1c1b1d; green eyes #4c7a46; his face
  settings); his clothes stay the game's black and neon green. Re-baked on builder v0.9.71 (his face is the builder's,
  fitted to his head, maleFace.ts). HIS HAIR: the bake now keeps a male look's hair (bakeLook.ts: none only for a male
  look with no head of its own, whose default would read as HER ponytail), and fastHair.ts `loadFastHair(..., male)`
  takes HIS file of the style (`hairStyle(id, true)`: `models/hair/male/<id>.glb`, made on his head, bound to his 69
  bones; crew.glb and crew-light.glb in `charb-files.json`). Its hairline is a per-point mask in the file's colours,
  cut at 0.42, which the game keeps. PICTURED against the builder's own room from his front, three-quarter and back: the
  same cut (it comes down to his nape), eyes, brows and face; a little more shine on it in the game (hairStrands.ts).
  HIS HEAD AT 100 % (same version; Joshua: "Can you put John's head at 100% detail"): main.ts `JOHN_HEAD_DETAIL` 100 (a
  part at 100 % is kept whole, detailWorker.ts skips its second pass), and his HAIR GOES WITH HIS HEAD (fastHeroine.ts
  `showHair`: the full haircut, not the light one his 1 % would pick). Lab: John at 1 % 64,241 triangles, his hair 27,886.
  HIS OWN SKIN (v0.2.142; Joshua, 2026-11-21: "Why does his face look like that and spotty?"): he was wearing HER skin
  picture. The builder's room puts the FACE tab's skin (all hers; EVEN = `sarah-v2-skin-even-2048.webp`) on any body it
  loads (`applySkin` in `loadSarah`) while it fetches his own (`MALE_EVEN_SKIN`); the last to land is worn, and hers did
  (MEASURED: still hers 8 s after loading). Read through HIS texture layout her picture scattered pieces of her skin
  over him: a brown speck under his left eye, a strip down his forehead, patches on his jaw and neck (not detail: with
  his normal map and skin depth off they stayed). builderRoom.ts 5c now waits for that skin to land and puts his own on
  (`HIS_SKIN`, in `charb-files.json`); re-baked, his face is clean. BUILDER BUG: `applySkin` should give a male body his
  own skin (sent to its agent through Joshua).
- BACK TO v0.2.129 (Joshua, 2026-11-21, 15:11): after crashes on his iPhone the game went back to v0.2.126 (14:51),
  which then ran again ("It's working now... on v126"), so the crashes look like the phone's state (memory, stored
  files) more than the code; then "revert to v129... that will be easier". Kept on other branches, not live:
  `after-126-fixes` (v0.2.130: John held at one detail level, his crash guard, TEST TOOLS John on/off; builder v0.9.70
  and the builder's squat) and `wip-131` (v0.2.130 + core/startupLog.ts, core/gpuTally.ts (estimated GPU memory),
  skin height stored as one channel (about 64 MB less per character), `?fresh=1`, the live body run only for the
  one played and the one standing by worked out 15 times a second). Measured on a desktop with gpuTally: the first
  frame uploads every picture, about 480 MB est. with Blaze alone, 770 with John; the biggest are 4096 x 4096
  pictures (each look's albedo and skin height).
- BACK TO v0.2.128 (Joshua, 2026-11-21, 15:52): v0.2.129 kept crashing on his iPhone ("Let's not change the textures
  yet... as it was working before... there must be another issue"); then "Revert back to v128 but save your work as a
  backup". v0.2.128 is the last version he played with both characters drawn (he swapped between them and asked for
  the saved camera headings). Game/ is v0.2.128's exactly; this file is kept current. Kept, not live: `backup-v129`
  (v0.2.129: each character keeps its own camera, stance and guns; John's guns holstered at the start),
  `texture-memory` (v0.2.132 candidate on v0.2.129: skin height as one channel, each big picture's unpacked copy let go
  of once it is on the graphics chip (`freeAfterUpload`, bakedLook.ts), `navigator.storage.persist()`; built, not tested
  on a phone), and `after-126-fixes`, `wip-131` as above. Proposed, not yet asked for: a build of 128 with switches,
  `?john_sharp=off` (127's detail sets), `?nosw=1` (no offline copy), `?john=off`; each opened twice (the first open
  after an update, then a second).
- JOHN FIXED AT 1 % (v0.2.133, on v0.2.128; Joshua, 2026-11-21: 128 froze about 10 s in; "Put him at 1% detail. If that
  works, then we can do the face and hands only and try again… and slowly add more"; "if no crashes, then we can make
  certain parts maybe at 10% or 15% details where it looks good but not heavy either since she should be the main
  one"): main.ts `JOHN_DETAIL` (1; null = he follows the player's level as before) and `JOHN_SHARP_PARTS` (false: none
  of him kept sharp). Played or standing by, whatever Detail or the frame rate says, he is made once at 1 % and never
  rebuilt; Blaze standing by keeps her own Detail choice (not his 1 %); OtherDetail is not used while his is fixed.
  fastHeroine.ts `want`: a male body always takes the SHARP set's keys (the way that draws on the iPhone), even with
  nothing locked. Measured in the lab before: his levels were 100 % 256 K triangles (skin 222 K + belt, guns, gear
  34 K), 30 % 98 K, 10 % to 1 % about 92 K (his face, chest, belly, hands and arms locked held about 57 K of skin);
  now about 2 K of skin at 1 %, about 36 K with his gear. NEXT (his plan): certain parts of him (face, hands) at
  10-15 %, a lock that lightens them less rather than keeping them at 100 %.
  v0.2.133 RAN ON HIS iPHONE ("Yay, I am in!", 46-48 FPS), his face a blank blob at 1 %. PARTS AT THEIR OWN DETAIL
  (v0.2.134; Joshua: "Let's try raising only his face details to 30%"): detailWorker.ts `parts` ({ points, detail }),
  `lighten` in passes (every part held while the rest goes to the level, then each part alone, everything else held, to
  its own percent: the simplifier itself knows only locked or free); detailLevels.ts `headPart` (above `HEAD_FROM`,
  0.875 of the height, the line `sharpParts` uses), fastHeroine.ts option `headDetail`, main.ts `JOHN_HEAD_DETAIL` 30.
  Measured in the lab (`heroine-lab.html?heroine=fast&look=john&detail=1&sharp_parts=off&head=30`, the lab now takes
  `sharp_parts` and `head`): John at 1 % 5,849 triangles in all, with his head at 30 % 13,063: a real face again (a
  few colour patches where his skin picture's pieces meet). Next the same way: hands, and so on.
  v0.2.136 (Joshua, after 134: "His face is better, but not 100%"; "Do face at 70%, hands at 15%"): main.ts
  `JOHN_HEAD_DETAIL` 70, `JOHN_HANDS_DETAIL` 15 (fastHeroine.ts option `handsDetail`, detailLevels.ts `handPart`, the
  same points `sharpParts` calls her hands; with the sharp set, as on Blaze near, they leave its 100 % lock for their
  percent, but Blaze does not ask for it: her hands stay 100 % near). createHeroine's last argument is now
  `{ headDetail, handsDetail }`. Lab (`&head=70&hands=15`): 28,821 triangles at 1 % (head 30 % alone 13,063).
- OUTFIT FILES ARE NEVER AN OLD COPY (Joshua, 2026-11-21: the Shadow Operative suit re-baked in v0.2.123 still showed its
  specks on his iPhone in v0.2.124): bakedLook.ts asks for look.json with `?v=<game version>` and every other file with
  `?bake=<its bake time>`, skinTexture.ts the skin height with the version, so a re-baked look's files have new
  addresses and no cache (Safari's or one on the way) can hand back the old picture.
- CHATGPT'S LOADING REVIEW, DONE IN PART (v0.2.138; Joshua, 2026-11-21, after 137 crashed three times in a row near
  the end of loading, then ran; he skipped "load the island's tiles progressively" and "start before her live body is
  ready": the game is up in under a minute, and her live body stays ready at the start). Nothing looks different:
  (1) A NEW VERSION'S INSTALL WAITS FOR THE GAME AND KEEPS WHAT DID NOT CHANGE (vite.config.ts `pwa()` sw.js; main.ts
  `tellGameIsUp`): Safari checks for a new sw.js as the app opens, so the install always ran DURING loading, fetching
  all 4.4 MB of the game's own files again. Now it waits for 'gdm-up' (sent 8 s into play) or 90 s; a file under
  assets/ with the same name is copied from the old store (the name carries its content's fingerprint), only new
  names and the few unfingerprinted files (page, icons, manifest, dome model) are fetched, past the browser's cache.
  Tested on the built game: nothing fetched before 'gdm-up'; on a new version 36 code files copied, 7 fetched. (The
  stores are on the phone's storage, not in its memory.) (2) THE TOWN ONLY ON THE TOWN MAP (main.ts; dome.ts
  `Dome.sectionsOnly`): its sky (a 512-pixel cube drawn on the graphics chip), ground, city, walls and dome glass were
  made on the island too and never shown; on the island the dome is its 12 sections as numbers (danger, TEST TOOLS).
  (3) LANDSCAPING OFF LOADS NO TREES (trees.ts `started`): the forest's maps and six photos load the first time it is
  on. (4) ONE PORE TILE FOR BOTH (skinTexture.ts `takePoreTile`, `SkinPictures.release`): counted, let go when the
  last body gives it back. Not done (his call): texture compression (KTX2), the big memory saver (about 480 MB est. on
  the graphics chip with Blaze, 770 with John, mostly the 4096 pictures), as he asked to keep the textures for now.
- HER PICTURES PACKED FOR THE GRAPHICS CHIP (v0.2.139; Joshua, 2026-11-21: "Do the compression of the textures first, as
  long as it looks the same"): each look's four big pictures (albedo 4096, skinHeight 4096, normal 2048, surface 1024:
  about 206 MB a character on the chip as unpacked RGBA, plus about 150 MB of decoded copies the page kept) are ALSO
  kept as KTX2, Basis UASTC with their mipmaps and Zstandard (`scripts/make_ktx2.py`, which calls
  `scripts/ktx2_encode.mjs`, ktx2-encoder PINNED at 0.5.4: 0.6's encoder refuses over 12 megapixels). The game turns
  them, in one short-lived worker, into the chip's own packed form (`heroine/fast/packedPictures.ts`; three's
  KTX2Loader, its transcoder in assets/): ASTC 4x4 on an iPhone, BC7 on most computers. About 51 MB a character on the
  chip, a quarter. CHECKED: make_ktx2.py decodes every packed picture back with the game's own transcoder
  (`scripts/ktx2_decode.cjs`) and compares it with the original; a look under 45 dB PSNR is not marked packed. Blaze:
  albedo 53.7, skin height 62.1, normal 66.0, surface 48.9 dB (about 40 is where a difference starts to be seen);
  rendered in the lab the two are the same pixel for pixel but for edge shimmer from her breathing. No RDO (9% smaller
  files, 3x the time, less quality). look.json `packed` names the files (+ `albedoSmall`, `packedAt`); bakedLook.ts
  loads them when it is there (`loadBakedLook(look, renderer)`), skinTexture.ts the skin height (`loadSkinPictures`,
  now async). The ONE CPU read of her colour (beltGear.ts, her waistband trim) uses `albedo-small.webp` (1024;
  `BakedLook.cpuPicture`). The full readout's `her` line ends with how her pictures are kept (ASTC, BC7, ETC2, RGBA,
  or WebP). `?packed=off` loads the WebP pictures as before (to compare). NEVER STUCK (v0.2.141): a packed picture that fails or takes
  over 45 s (`PACKED_WAIT_S`) falls back to its WebP picture; on the development server three's loader lost its way to
  the transcoder and waited for ever, so there it is told the folder (node_modules/three/.../libs/basis/). RE-RUN `python3 scripts/make_ktx2.py <look>`
  AFTER RE-BAKING A LOOK OR REMAKING ITS SKIN HEIGHT (a 4096 picture takes about a minute; two at a time). COST: bigger
  downloads (Blaze 12.8 MB, John 12.4, Shadow Operative 24.5, against 1.5-4.5 MB of WebP), kept on the phone after.
  THE OFFLINE COPY KEEPS EACH BIG FILE BY ITS OWN FINGERPRINT (vite.config.ts `pwa()`, same version): outfits, fabrics,
  thumbs, the builder's files and the island are one store, `gdm-files`, an entry per file and its contents' SHA-256
  (`HASHES` in sw.js); a push re-downloads only the files whose contents changed (before, any changed outfit file threw
  away every outfit file). The first install of it checks the files older versions kept (their gdm-looks-/charb-/
  island- stores) against their fingerprints once, after the game is up, and keeps the same ones. Tested on the built
  game: a changed file is dropped and fetched, the rest kept.
- Later: Duo mode, an idle/offline income mode, more dome themes.
- Later (Joshua's idea, 2026-11-16): the domed town placed on the large island of Kawi (Beyond Extinction,
  TRADDOMIUM), each location its own section that loads separately, joined into one big map the way Call of
  Duty's large map is its small maps put together. So each location is built as a self-contained section.
- Lessons from the games that inspired it: no paywalls, free 2x speed, a smooth difficulty curve checked by
  simulation, new turret cards useful at once, bosses beatable in a few tries; reuse bullets and enemies
  (object pools) so long sessions never get choppy.

## Standing rules (Joshua's)

- Work on `claude-work`. `main` moves only when Joshua approves a batch.
- TWO BRANCHES ON GITHUB, `main` AND `claude-work` (Joshua, 2026-12-23: "from now on, only work on your branch and can push as
  often as you need to back it up… only need two branches, a main and work branch from you… if I had ChatGPT, it would also
  have its own branch, or Replit"). Claude pushes nothing else: no wip, backup, trial or helper branches. A helper agent's own
  branch and worktree stay on the build machine, are merged into `claude-work`, and it is `claude-work` that is pushed, as
  often as wanted. Something to keep for later goes in `claude-work` switched off, or in `docs/`. Never touch another tool's
  branch. (Branches named in the notes above, `backup-v129`, `wip-131` and the like, are from before this and may be gone.)
- Before a push, ask "good to push or wait?" as a normal chat message (never a popup).
- After a push, wait for its build/deploy to succeed AND 5 minutes before pushing again.
- Previews: keep one local preview running and reuse the same browser page for all screenshots; screenshot only
  what changed; shut the preview down when done.
- Ask before changing anything major in a clothing design.
- ON EVERY NEW BUILDER (CCBS) COPY, RE-BAKE EVERY OUTFIT (Joshua, 2026-11-21: "Yes, rebake on new CCBS updates"): each
  look in `Game/public/heroines/` with `scripts/bake_heroine.py`, then `scripts/make_ktx2.py`,
  `scripts/share_body_files.py` (since v0.2.212: her skin depth, relief and shape are her BODY's, one copy in
  `public/bodies/`), `scripts/make_tone_mask.py` (the two-tone catsuits' nine bakes), `scripts/make_palette_mask.py` (the
  looks with a palette) and `scripts/make_outfit_thumbs.py`, so every outfit is the builder's newest (a bake is a
  snapshot: the game never runs the outfits live, the iPhone cannot carry that). Show him before/after pictures.
- Phone first (iPhone 15 Plus, held on its side: the game is played in landscape only): at least 30 FPS; nothing
  outside the camera's view is drawn; the bottom corners stay free for the player's controls.
- The debug readout is only READ (Joshua could not open Settings when it grew over the gear, 2026-11-17): it never
  takes a touch (only its three dome buttons do), it is made first so every control is drawn over it, its lines
  stay short (about 30 letters), and it keeps to the top-left corner beside her vitals card. Check any change to it
  at his phone's size (932 x 430) before asking to push.
- Code is commented so Joshua can learn from it; full files, not fragments.
- His reference images of the heroines stay out of the repo unless he says otherwise.
- Units: metres, Y up, plaza centre at the origin (`Game/src/core/contracts.ts`).
