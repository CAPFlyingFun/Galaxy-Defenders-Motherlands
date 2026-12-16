# John's casual outfits J1-J3 (helper A, 2026-12-16)

The board: `docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg`, its bottom row (J1-J3) and the small back
panel at its bottom right (J2's back). How the outfits are made: `Game/src/heroine/looks/johnCasual/shared.ts`. Every
stripe, panel, pocket and pad is one of the builder's accents (Char_B `sarahlab/accents.ts`), baked into his picture.

Files: `johnCasual/j1.ts`, `j2.ts`, `j3.ts` (the recipes) and `j1-gear.ts`, `j2-gear.ts`, `j3-gear.ts` (only the accent
colour; the boots, belt, guns and emblem are `looks/gear.ts` `johnCasualGear`). Baked into
`Game/public/heroines/johnTechTee`, `johnTrainingTank`, `johnZipTop`, each with skin height, KTX2 (packed) and a palette
mask. Outfit thumbnails (`make_outfit_thumbs.py`) were NOT made.

## J1, Tech Tee & Utility Pants (`johnTechTee`, palette lime `#86cc2e`)

- Tee (`teeShort`, sleeve 0.3, jersey, black `#151619`): green piping round the neck; a green line from the collar back
  and out over the top of each shoulder (a trunk stripe at around 92 -> 70, along 0.92 -> 1.1) joined to a line down the
  outer front of the sleeve (arm stripe at 72); a green panel down each side under the arm; a thin green line in front of
  it from the armpit to the hem; a charcoal band round each sleeve end.
- Pants (`tights`, charcoal `#222327`): the green line in three runs (hip -> front-outer of the thigh -> top of the knee
  pad; then from under the pad's outer side down the outside of the shin); black cargo pocket and darker flap on the
  front-outer of each thigh (in front of the holster); near-black glossy knee pads drawn last so they cover the line's ends.
- Matches the board: the shoulder-and-sleeve line, the neck piping, the side panel and its front line, the dark cuffs,
  the leg line's path, the pockets and pads. Palette mask: 0.51 % of the accent left out.

## J2, Training Tank Set (`johnTrainingTank`, palette blue `#2389e6`)

- Tank (the builder's drawn `tank`, neck raised to 0.93, athletic knit, navy-black `#171b26`): blue binding over the
  outline's own bound edge (neck, straps and armholes are one edge); a blue panel down each side; a thin blue seam in front
  of it; a thin blue line down each side of his back and the panel widening low on his back (from the board's back view).
  The chest gap is filled (`fill: { neckFront: 0.93, from: 0.5, half: 30 }`): without it a hole showed between his pecs;
  kept within 30 degrees of the front so it never fills the armholes.
- Pants (`tights`, `#282b31`): pockets and flaps, knee pads; from the back view a blue band across the back of the waist
  just under the belt (trunk panel at 0.015-0.05) and a blue line down the back of each thigh.
- Palette mask: 0.12 % left out.

## J3, Zip Top & Cargo Pants (`johnZipTop`, palette blue `#2a8cff`)

- Top (`teeRaglan`, sleeve 0.3, mid grey `#5f6268`, edging charcoal `#2c3039` for the raglan shoulders, sleeves and
  collar): neckline 1.09, so the builder draws a stand-up collar (about 4.5 cm; its most is 5 cm at 1.1); the zip down the
  front (a dark stripe at around 0, 0.77 -> 1.2); the same blue shoulder-and-sleeve line as J1; blue piping round each
  sleeve end; a charcoal panel down each side from the hem up into the armpit, a blue panel in it, a thin blue line along
  its front edge. Fill only to the base of his neck (`neckFront: 1.0`), so nothing is painted above the collar.
- Pants (`tights`, charcoal `#2a2b30`): a black panel over the front of each thigh down into the knee pad, black pockets
  and flaps, knee pads.
- Palette mask: 0.04 % left out.

## What could not be matched, and why

- BOOTS: the board's are plain black combat boots; `johnCasualGear` always paints a band at the boot top, a stripe down
  the shin and the heel in the palette accent (suitGear.ts boots). `JohnCasualGear` has no option to turn that off, and
  gear.ts is not mine to edit: a `bootAccent` option (or the boot's own `trim` for those places) would be needed.
- PANTS: the builder has only compression tights for him, so the board's loose cargo pants are tights with painted pockets
  and pads; nothing stands off his legs, and the pockets are flat.
- J2's TANK: the builder's tank outline is laid out in metres for HER body (`topCut.TOP_OUTLINES.tank`). On John the strap
  meets the armhole in a small STEP at the front of each armhole (the blue binding shows it), and the armhole's foot under
  his arm runs along his skin's arm/trunk row (a few ragged skin specks close up). Its armholes are also cut deeper and
  its straps narrower than the board's. The builder's `sleeveless` shirt was tried instead and dropped: it is a cap sleeve
  over the shoulder, ragged under the arm, with a light hairline across the shoulder. The builder's sleeveless-tee armhole
  (`TEE_ARMHOLE`) is preview-only (`BREEZY_WIP`), so it is not available. A fix belongs in the builder (outline scaled to
  the body, or the tee armhole switched on).
- Close up, the drawn tees show a few specks at the foot of the armpit (J1 light, J3 dark; on J3 the charcoal side panel
  now covers most of them: accents are drawn over a piece's own details).
- J3's emblem on the board is a dark navy logo; it follows the palette accent (blue) here so it swaps with the colour.
- No back reference for J1 and J3: their backs are plain (J1 black with the neck piping; J3 grey with the raglan
  shoulders and the side panels).

## Tool notes (for whoever does more of these)

- THE LEG'S "AROUND" IS NOT WHAT IT LOOKS: it is measured round the line from the hip joint to the knee, so high on the
  thigh what is drawn sits about 20-25 degrees further OUT than its number (46 is the front-outer of the thigh, 64 its
  outside), less toward the knee. The first numbers put the pockets and lines on the outside of the thigh, under the
  holster.
- A trunk stripe at one `around` is the plane through his middle at that angle: high up (along 0.92-1.1) it crosses the
  top of the shoulder, which is how the shoulder line is drawn. An arm stripe starts at the armhole, so the two meet only
  roughly: shoulder 92 -> 70 with the arm at 72 joins up.
- A stripe's `from` must be below its `to`; a level line is a thin panel (from/to a few thousandths apart).
- Renders: `/tmp/johnA/shots.py` is the lead's script plus close views (chest, chest3, sidechest, backchest, legs, legs3,
  legsback, shoulder, shoulderback, armfront, threeclose) and `NOGEAR=1` (hides every mesh but his skin, to see the pants
  under the holsters).
- Running `make_ktx2.py` while a bake ran, with other workers' browsers up, got a process killed for lack of memory
  (the 7 GB limit is shared): run ktx2 on its own.
