# Home life: Mary and John living in their home (agent notes)

Branch `home-life-wip` (worktree /home/claude/gdm-homelife). Built 2026-11-26..28 by a helper agent, for the lead to
merge. Nothing here is pushed. The map is the Fishers' home (`?map=home`).

Their MINDS already chose what to do and walked, sat and lay them there (v0.2.178-182). This work plays what their HANDS
and BODIES do while they are at it. One `HomeLife` for each character (`Game/src/world/home/homeLife.ts`), stepped each
frame just before their body is posed (main.ts). It reads their mind (the activity, the step of its plan, the item
taken out of the fridge, how much is eaten) and drives their body's hands (handReach.ts through `hands`, fingers closed
by fingerTouch.ts) with props made in code.

## What was built

1. EATING AND DRINKING WITH THEIR HANDS (`homeProps.ts`, `homeLife.ts` "EATING AND DRINKING").
   - Every fridge and pantry item is a prop made in code: a glass of water or milk, a juice box with a straw, a water
     or sports-drink bottle, a sandwich, an apple, a banana, a granola bar, a cheese stick, cookies, trail mix, and the
     full meals and the salad on a plate or in a bowl, with a fork.
   - FETCHED: a hand goes into the fridge or onto the pantry and comes back holding it (as the mind takes it out).
   - A FULL MEAL is carried flat on one palm (the hand that will not pull the chair out), laid on the table in front of
     her once she sits, and eaten with the FORK in the other hand: scooped from the plate, turned the long way over
     (tines up out of the food), up to her lips, back. Everything else is eaten standing where she took it.
   - A GLASS AT A SINK is held under the tap while a stream of water fills it (the level rises), then drunk.
   - In CYCLES at a natural pace: up to her lips 0.9 s, a bite 0.6 s, a sip 2.2 s (tipped back more as it empties),
     through a straw 2 s, back down 0.8 s, chewing 2.5-4.5 s between. The last of the way in comes straight at her lips
     from 7 cm in front (from below it went into her nose). How much is gone shows (a glass's level, a bar shorter).
   - HER LIPS are found on her own face (fastHeroine.ts `mouth`: down the middle of her face, past her nose's tip, to
     where her lips meet): Mary's 4.6 cm under her eyes and 2 cm ahead of them.
   - HELD from the far side, palm toward her, fingers across, the thumb round it too (fingerTouch.ts `wrapThumb`; it
     stood up off a glass as a thumbs-up). The fork, an apple, a cookie: palm up under it, as a spoon is held.
   - Her head looks at the food between bites and ahead as it comes up (main.ts `thingLook` asks `lookPoint`).
   - DONE: the fork laid on the plate, a glass or what is left put down; the plate stays on the table until she gets up.
2. EXERCISE THAT MOVES on the mat (`Game/src/heroine/fast/exercisePose.ts`, `homeLife.ts` `stepExercise`): routines
   in turn, 24 s each, eased from one to the next: marching, arm circles, squats (her feet planted, her knees bent by
   footGround.ts), side bends, jumping jacks (a real hop), twists. Written with the builder's pose library's clinician
   degrees (`@charb/actor/bodyAngles` `poseAngles`, Char_B v0.9.79). FROM 28 WEEKS PREGNANT gentler: step jacks instead
   of jumping (no hop), shallower squats with her knees round her bump, lower knees marching. Each routine's own work
   goes to her vitals (the mind's body `workload`: 0.25-0.65, 0.2-0.4 late).
3. UNDER THE DUVET (`homeCover.ts`, `homeLife.ts` `stepCover`): a cover over their half of the bed (all of a single
   one, 0.35 m past the middle of the double), lifted over them as they lie: its height at each place is the highest of
   their skin under it there (and their SHOES: pieces of the outfit, not skin; their toes came through the foot of it),
   smoothed as cloth falls and never under them. TURNED BACK to their thighs as they sit on the edge, DRAWN UP to their
   shoulders once they lie (1.6 s), with its lining turned down at the top; it follows them as they turn over (their skin
   sampled every 0.1 s while they move, every 2 s lying still; it rises at once and settles slowly), and is THROWN BACK
   as they get up. Its open side hangs down the bed's side, its foot down the end (over feet that reach past the end).
4. DOZING ON THE SOFA LYING DOWN (`homeMindBody.ts` `sofaPlan`, the 'doze' motion; fastHeroine.ts lie `incline`): the
   nap sits on a seat, then lies back along the sofa on her back or her side facing the room, her head toward an arm,
   her upper body raised a little by it (`SOFA.incline`). A nap holds ALL the sofa's seats (nobody sits on her legs) and
   is only chosen on a sofa nobody else sits on. From 28 weeks mostly on her side (back 1 in 10, else 4 in 10).
   A BIG BELLY LYING ON ITS SIDE (bed and sofa: `homeLife.ts` `stepLieLift`, fastHeroine.ts `setLieLift`): her body is
   lifted until the lowest of her skin over what she lies on is no more than 2.5 cm into it, measured from her own skin
   every 0.4 s (only for a belly that stands out more than 20 cm). Her belly's egg (armClear.ts) was tried first: on her
   side its lowest point is well under her skin and she floated 20 cm over the sofa.
5. A SHOWER (`mind/activities.ts` `shower`, `homeLife.ts` `stepShower`; SHOWER at a shower in the prompt): once a day, in
   the morning after waking, before bed, or after exercise. In under the head (its arm is longer now: `SHOWER_HEAD_OUT`
   0.44), 6-10 game minutes: WATER as falling streaks from the head, each stopping where it meets her head or shoulders
   or the tray, kept spread along the fall at any frame rate; her SKIN SOAKED (skinShine.ts: wet two minutes after, dry
   over 30 s); WASHING a few seconds each, never the same twice running: both hands in her hair, over her face, circling
   on her belly (higher up it as it grows: a 200 % front at her navel is past her arms' reach), and round the back of
   her neck; now and then she looks up into the water. Her palms lie FLAT on her skin there: the place is measured on
   her skin (the furthest of her skin points out along the way from a middle inside her, her hands' own skin left out,
   so a flat palm never goes into her) and her fingers close onto a thin slab along it (so they stay straight; holding
   it also keeps the hand on its job: her elbow keeps clear of her belly instead). Clothes stay on, and so does the belt.
   (Each arm washed by the other hand was tried: reaching across her chest the arm was kept off her breasts and stood
   up in the air, 19 cm short.)
6. BELT AND GUNS OFF FOR THE NIGHT (`homeLife.ts` "BELT AND GUNS", `homeLayout.ts` NIGHTSTAND, activities.ts
   `gearSteps`, `gear`): two NIGHTSTANDS beside the main bed's head, one each. In her own bed's sleep plan she goes to
   hers first: both hands to the buckle (measured off the belt itself), the gear off her and a COILED BELT with her
   holstered guns laid on it in her right hand, carried down onto the nightstand and let go (only then is the mind told,
   `wearing`). After the night she takes it up from the nightstand, brings it to her belt, it is on her again and both
   hands stay at the buckle a moment.
7. THE BELT WORN OR NOT, ANY TIME AT HOME (Joshua, 2026-11-28: "Yes, add it…"):
   - THE PLAYER: at their own nightstand the prompt says TAKE OFF BELT while it is worn and PUT ON BELT at the
     nightstand it lies on (main.ts `beltChoices`; not at the other one's), the same take-off / put-on motion as bedtime,
     guns holstered first (the buckle waits for them: homeLife.ts).
   - THE AI: off at bedtime and on again after waking (step 6); EVERY OTHER EVENING (Mary's and John's on different
     days), in its last 3 game hours before bed, it takes the belt off at its nightstand (`gear`, a low score, 24, so it
     comes when nothing much else is wanted) and leaves it off until the morning; left off by a night cut short, it goes
     back for it in its day (score 42).
   - GUNS WHILE IT IS OFF: DRAW (the HOLSTER button) or FIRE sends the one played to the nightstand it lies on, it goes on,
     then the guns are drawn (main.ts `beltFirst`, `drawAfterBelt`); a notice says "Mary gets the belt from the nightstand
     first". The old NPC brain's AutoCombat is not run at home, so it never meets a belt that is off. On every other
     map there is no HomeLife: the belt is always on, as before.
   - Kept per character while the game runs (each one's HomeLife, through a swap).

## Files

New: `Game/src/world/home/homeLife.ts`, `homeProps.ts`, `homeCover.ts`, `Game/src/heroine/fast/exercisePose.ts`,
`docs/agents/home-life.md`.

Changed, SHARED (small, self-contained):
- `Game/src/main.ts`: `Character.life`; the belt's prompt words and DRAW/FIRE going for the belt first (`beltChoices`,
  `beltFirst`, `drawAfterBelt`); HomeLife made with the home's mind body; `life.step(dt)` before each body's
  update (the one played and the one standing by); `thingLook` asks `life.lookPoint`; the mind body's `wearing` hook;
  `gdm.life(name)`, `gdm.THREE` for test pages; the nightstand's look height.
- `Game/src/heroine/fast/fastHeroine.ts`: `mouth`, `faceGap`, `bellyGap`, `skinPoints(out, every, noHands)`, `neck`,
  `hipsAt`, `setExercise` (the routines laid over her pose; legs kept for the hop and the step jacks), `setLieLift`,
  the lie spot's `incline`, hands `wrapThumb` and `flatPose`.
- `Game/src/core/contracts.ts`: HeroineHands `wrapThumb?`, `flatPose?`; the lie spot's `incline?`.
Changed, home and mind: `fingerTouch.ts` (`wrapThumb`), `armClear.ts` (`bellyGap`), `mind/mind.ts` (`step`,
`stepSeconds`, `mealItem`, `mealShare`), `mind/types.ts` ('shower', 'gear', 'nightstand'), `mind/world.ts` (`wearing`),
`mind/activities.ts` (shower, gear, the sleep plan's gear steps, the nap holding the whole sofa), `mind/interact.ts`
(SHOWER, BELT), `homeLayout.ts` (nightstands; the bedroom window 0.4 m further from the bed's head, its spot was against
Mary's nightstand), `homeScene.ts` (the sink's spout, the nightstands, the shower open at its front, its head further
out), `homeMindBody.ts` (the sofa doze, `bedNow`, `lyingOn`, `chairHand`, `wearing`), `scripts/sim_household.ts` (the
pantry run's log written).

## Measured

Built and typechecked; tested in the dev server's page at 932 x 430 with touch, `?map=home&step_max=0.25` (a software
browser at 1-2 frames a second), third person for pictures. Pictures: `/tmp/homelife/shots/` (`m_` Mary at 10 %, `b_`
Mary at 200 %, `j_` John).
- EATING: the bite point 3 mm from her lips (sandwich); the nearest point of the food in front of her face, never in it:
  sandwich 3.4-10.9 mm, apple 7.5, juice box 14, water bottle 3, banana 4.9; the fork 0.8-3.7 mm at her lips (one frame
  25 mm into her lip when the test browser stepped 0.25 s); her hands 126-130 mm off her belly's egg holding them; a
  glass at the sink at 200 %, 6.3 mm in front of her face.
- EXERCISE: John on the mat, the routines in turn, his work 0.3-0.65 fed to his vitals.
- DUVET, lying (all of her skin's points under it against its triangles): Mary 10 %, 6 of 24,371 through it (worst
  5.3 cm, a hand at its top edge; measured before the last fixes); Mary 200 % on her back 0 of 35,066 through, on her
  side 3-9 of 7,000-24,000 (worst 8 cm: a knee); John on his side 5 of 3,486 (his skin is drawn at 1 %: fewer points),
  worst 2.2 cm. TURNING OVER at 200 % 45 of 35,457 mid-turn, 12 of 25,810 after (before the fixes 30 % mid-turn: it lagged
  and was thrown back half way each turn; now kept drawn up and sampled every 0.1 s while she moves). The test browser
  steps 0.25 s a frame and the cover is laid from the frame before, so a turn there is lumpier than at 30-60 FPS.
- SOFA on her side: at 200 %, 321 of 38,487 skin points under the cushions' top, 16 cm at worst; at 10 %, 297, 16 cm
  (her lower leg: lying raised on the arm, SOFA.incline 0.24, tipped her whole body about her hips and her feet down
  into the cushions). Now the incline is 0.12 and the lift measured from her skin works on the sofa at any belly; at
  200 % with the old incline it lifted her 11.4 cm, 49 of 38,487 under, 3.4 cm at worst. NOT re-measured with the new
  incline (the session ran out): Joshua should look at the doze at 10 % and 200 %.
- BED at 200 % on her left side: her skin's lowest point 2.5 cm into the duvet after a 6 mm lift.
- JOHN: the shower (hair and neck washed right; his belly with closed hands: his skin at 1 % is too sparse to lay a flat
  palm on), the doze on his side on the sofa, belt and guns off and on at his own nightstand, the duvet.
- SHOWER: palms on her skin 1-14 mm (neck, belly at 10 %), hair 2-4 cm (over her hair), the hands where asked to within
  the circle they wash in (25-37 mm). At 200 % the belly is washed on its upper part (8-13 mm).
- BELT: off onto the nightstand and on again, Mary at 10 % and 200 % (the AI John did the same at his own). By the
  PROMPT (Mary at 10 %, played): facing her nightstand it read TAKE OFF BELT; tapped, the belt went onto it and the prompt
  read PUT ON BELT; DRAW then: the notice, the belt on, both guns drawn. The SIMULATION now plays the belt (3 s to take
  off or put on) and checks it: both off at 03:00 and on at 10:00 every day; off at 21:00 on alternate evenings (Mary
  day 2, John days 1 and 3).
- HOUSEHOLD SIMULATION (`scripts/sim_household.ts`): 39 of 39 checks pass (default dice; two belt checks are new); on dice 1-8 the normal days,
  spots and pantry pass, and only the stress-eating checks flip (known: v0.2.182 notes). Found on the way and fixed: the
  shower spot moved under the head was unreachable ("no way to the shower", 6 failures), so the head's arm is longer
  instead; the bedroom window's spot pressed against Mary's nightstand; a squeeze to 0.40 m on dice 4 (Mary going to
  nap, John leaving the sofa) is gone since the nap holds the whole sofa. Showers: once a day (twice a day pushed John
  over the 'few switches' check).
- `npm run typecheck` and `npm run build` pass.

## Not done / left

- The duvet is a height field over the bed: from close up it reads as a smooth tent, not cloth with folds; its turned-
  down band can stand up as a fold over a shoulder while it is drawn up; a lifted, curled 200 % body can still show a
  knee or a shoe through it here and there (a shoe's sole at the foot end, below the hanging edge).
- John's washing hands on his belly stay closed (his skin at 1 % detail is too coarse to measure a palm onto).
- On her side at 200 % she is lifted whole (her legs too); tipping her back onto her hips would rest her better.
- The shower keeps her clothes and belt on (the belt could go to the nightstand first: the same steps as bed).
- Washing her arms (one hand reaching across her chest) is left out.
- Both of them in the bed at once share the middle: each cover reaches 0.35 m into the other half (6 mm apart).
- First person while lying is still not done.
