# The outfits: every look re-baked on builder v0.9.79, and three new designs (branch `outfits-wip`, 2026-11-28)

Notes for CLAUDE.md, for whoever merges this branch. Written as CLAUDE.md is written. Not pushed, version not bumped.

## (A) EVERY LOOK RE-BAKED ON BUILDER v0.9.79 (Joshua's standing rule)

Char_B was already v0.9.79 (`0380150`, commit 3342738: "outfits not yet re-baked"). All 29 baked looks in
`Game/public/heroines/` were baked again (`scripts/bake_heroine.py`, the dev server on port 5204), then their skin
heights (`make_skin_height.py`), packed pictures (`make_ktx2.py`) and all their thumbnails (`make_outfit_thumbs.py`).
- THE BAKES: 40-114 s each (the machine shared with two other agents' browsers); two (catsuitBlack, catsuitSilver) had
  their browser closed under them ("Target crashed", the machine's memory) and baked cleanly on a second try.
- WHAT CHANGED, MEASURED against the last commit (each look's colour picture decoded and compared, and its height):
  nothing to see. Colour pictures 54.6-99 dB PSNR alike (two of them, maryCasualTank and shadowSuit, to the last
  pixel), NO pixel changed by more than 8 levels in 27 of the 29 (blazePink and spaceHeroine: 0.01 %), her crown
  0.05-0.29 mm higher. As expected standing: v0.9.77-79 added the pose library and pose builder, a character export for
  games, and her armpits' skin sliding in a HELD LIBRARY POSE (`armpitRelax.ts`): none of it touches her in the
  bake's standing pose. (John's `restSkinSpread` in his look.json's facts went 0.155 -> 0.126: a number the bake
  reports about the builder's rest skin, nothing drawn.)
- PACKED PICTURES: see the numbers at the end (`make_ktx2.py`'s own check, every one over its 45 dB bar).
- THE BEFORE / AFTER SHEETS: every outfit's thumbnail at 10 % and at 150 %, the one before (v0.9.76) beside the one
  after, each pair's mean pixel difference written under it (pictures listed at the end). The same: every pair differs
  by a mean of 0.9-1.5 levels of 255 (her breathing and hair at the moment of the picture), none more; the A.R.C.H.
  emblem now on M1-M3 (B3 below) is about 2 pixels across in a thumbnail.
- `make_outfit_thumbs.py` takes another port (`GDM_PORT=5204`) and its list of looks now has every outfit in Settings
  (Mary's suits and casual sets, the green and gold).

## (B1) THE GREEN AND GOLD ARMOURED CATSUIT (`greenGoldSuit`; CLAUDE.md "next: the green and gold")

After Joshua's reference `docs/reference/outfits/looks5-6-catsuit-styles-green-gold-and-bronze.jpg` (the left one),
worn as Mary. Settings -> Outfit -> "Green & gold armoured catsuit" (with thumbnails); not the default; ONE style (it
is not in the catsuit families: its gold sits over a high neck, so Catsuit style does not change it).
- THE CATSUIT, BAKED (`looks/greenGoldSuit.ts`): the builder's own drawn catsuit (`catsuitLook`, as every catsuit) in a
  deep glossy green `#1f4a35`, his HIGH crew neck (0.94), the gap under it filled in the same green. The high neck on
  purpose: paint cannot see a neckline, and over a low neck a painted bodice would reach her bare skin.
- THE GOLD ON HER FRONT IS DRAWN LIVE, NOT PAINTED (`heroine/fast/frontPanels.ts`, new): the bronze catsuit's painted
  sweetheart and cups were taken off for "rough, wandering edges" (2026-11-20), and baked into her picture a curve steps
  on its pixels at the phone's 1024. So the bodice (sweetheart top), the belly shield (to a point low on her front, its
  copper edge), the copper straps (a V from her waist to the tops of her thighs) and the thin green seam and ribs are a
  PICTURE OF SIGNED DISTANCES seen from her front (`public/stencils/green-gold-front.png`, 512 x 768, 76 KB, made by
  `scripts/make_green_gold_stencil.py`, where every shape is written in her trunk's numbers: metres across, trunk
  heights up). Each channel holds how far inside or outside its shapes a pixel is (128 the edge, 0.4 mm a step), so the
  edge drawn is a clean curve far finer than the picture and drawn over one screen pixel: red the gold (and a copper band
  8 mm outside it), green the copper straps, blue the green lines. Her shader lays it on by WHERE HER SKIN WAS AS BAKED
  (`knitRest`, as her knit and prints), from her hip joints, the base of her neck and her shoulders as bound: it rides her
  skin and STRETCHES OVER HER BUMP AS PAINT DOES (pictured at 150 %: the shield covers her bump, as in the reference).
  Only on her suit's cloth (her roughness picture), only where her skin faced forward AS BAKED (worked out per pixel
  from her baked places: a test on the way it faces now faded the gold out across the sides of a big bump), never on
  the points her arms' bones carry (the two tones' arm flags, now shared: `armUniforms`). Drawn before the prints, so
  Joshua's GOLD GLITTER (4 cm, 0.3 mm deep, as Look 2's gold) lies over the gold; the gold and copper have their own
  shine (roughness 0.28, metal 0.35).
  TRIED AND DROPPED, pictured: a copper band between the bodice and the shield, then a thin green line there: both lay in
  the fold under her bust as baked, whose skin spreads unevenly over a big bump: wavy at 150 %. The bodice runs on into
  the shield as one gold piece.
- THE ARMOUR IN 3D (`looks/gear.ts` `greenGoldSuit`, the existing `suitGear.ts` pieces): gold shoulder plates edged
  copper, gold knee caps, flat knee-high gold boots with a copper band and stripe; a dark leather belt with copper and
  gold fittings, holsters and pouches; dark green guns glowing gold.

## (B2) JOHN'S ONE-PIECE SUIT, DARK HUNTER GREEN WITH NEON (`johnSuit`), AND THE SAME IN CAMOUFLAGE (`johnSuitCamo`)

Joshua: "a one-piece suit for him, dark hunter green or camouflage with neon trim"; the hunter green first (2026-11-28).
Styled after the board's J1 (`docs/reference/outfits/mary-john-catsuits-m1-m3-j1-j3.jpg`) in his colours.
- `looks/johnSuit.ts`: on his body and head (john.ts): THE BUILDER'S DRAWN CATSUIT WORKS ON THE MALE BASE BODY (its Full
  bodysuit: a mock collar 1.08 up his neck, sleeves to his wrists, legs to his ankles) in hunter green `#26382a`, the
  builder's smooth Flat cloth; the gap at his chest filled (as john.ts fills his shirt's); his NEON `#39ff14` painted by
  code as Mary's suits' stripes are (`suitShapes.ts`): shoulder yokes over the tops of his shoulders and down the outside
  of his upper arms, a band down each side (his own side path), a line down each leg sweeping from the outside of his
  thigh round to the front of his shin, thin lines down his forearms, cuffs. Gear (`gear.ts` `johnSuitGear`): his black
  belt and holsters with neon fittings, black guns glowing neon, mid-calf black combat boots with a neon band (his
  sneakers off), the A.R.C.H. emblem on his left chest in neon (B3).
- THE CAMOUFLAGE (`johnSuitCamo`): NO BAKE OF ITS OWN: `looks/bakedAs.ts` draws it from johnSuit's bake, and the game
  lays a hunter camouflage picture over the suit's own green wherever it is (a `clothShine.prints`, half a metre a
  repeat), the neon left as it is. The picture: `public/fabrics/hunter-camo-tile.png` (512 x 512, 27 KB, repeats with no
  seam), made by `scripts/make_camo_tile.py` (four woodland colours in blotches, each a sum of waves that fit the
  picture a whole number of times).
- JOHN'S OUTFIT IN SETTINGS: Settings -> HEROINE -> John's outfit (`gdm.johnOutfit`, `?john_look=`; heroineSettings.ts
  `JOHN_OUTFIT_CHOICES`): "Black & neon (his own)" (the default, as before), "Hunter green suit", "Hunter camouflage
  suit". IT CHANGES WHILE THE GAME RUNS, as hers does (main.ts `changeJohnOutfit`, `swapJohnBody`): he lets go of a bar
  or the door and gets up from a seat or a bed, whatever he is in the middle of finishes, the picture freezes under
  "Changing John's outfit…", his old body is let go of FIRST, the new one made where he stood (his facing, guns, view if
  played), unfrozen. One change at a time (hers waits for his and his for hers; no 🔄 while either runs). The prologue's
  John wears it too. Only the outfits worn are kept on the phone: his folder is his look's bake (`BAKED_AS`).
  Tested in the game (town, 932 x 430, touch): changed from the hunter suit to camouflage in about 11 s on the dev
  server and 19 s in the BUILT game (software test browser, John played), no errors, no missing files.
- TRIED AND DROPPED: his side bands drawn live, as Mary's are (liveBand.ts): on his body their edges came out torn and
  thin neon lines ran along his arms (pictured); his belly never grows, so they stay painted.
- LEFT: close up, the yoke's edge on top of his shoulders is notched (where his skin stops being measured as trunk and
  starts as arm; Mary's shoulder caps have the same). Tried: kept to his shoulder tops, then overlapped across that seam:
  a little better, not gone. A live yoke (as the side band) would fix it.

## (B3) THE A.R.C.H. EMBLEM ON M1-M3 (and John's suit), DRAWN LIVE

v0.2.159 left it out: "a small painted shape comes out ragged". Now it is clean at any texture size:
- `heroine/fast/emblem.ts`: its OWN picture, `public/emblems/arch-emblem.png` (512 x 512, 12 KB, made by
  `scripts/make_arch_emblem.py`: a triangle "A" with a crossbar and a small peak inside it, and A.R.C.H. under it, after
  the board), as TWO MASKS (the mark in its red channel, the letters in its green), so one picture serves every suit: the
  game paints the mark in the suit's accent (M1 teal, M2 orange, M3 red, John neon) and the letters light gray.
- Laid on by where her skin was as baked (`knitRest`) through a FRAME found once as she is made (`emblemFrame`): the
  front of her skin on the line out of her chest at a spot under the base of her neck and to her left (her joints as
  bound, `jointAtBind`), the way her skin faces there (her baked directions averaged over 2 cm), her left and up along it.
  Only skin facing that way and within 3 cm of it, front to back. Printed: a little glossier (roughness 0.32).
- Where (GAME TUNING, gear.ts `archEmblem`): Mary 6 cm across, its middle 8 cm under the base of her neck and 7 cm to her
  left (above the top of her left breast; at 10 cm down it sat on her breast); John 7 cm, 6.5 cm down, 8 cm left (his left
  pectoral, as J1).
- Pictured at the phone's 1024 (touch emulated) and at 4096: sharp letters both ways; at 150 % it rides her chest.

## THE CODE (shared files called out)
- New: `heroine/fast/emblem.ts`, `heroine/fast/frontPanels.ts`, `heroine/looks/greenGoldSuit.ts`,
  `heroine/looks/johnSuit.ts`, `scripts/make_arch_emblem.py`, `scripts/make_green_gold_stencil.py`,
  `scripts/make_camo_tile.py`, `public/emblems/`, `public/stencils/`, `public/fabrics/hunter-camo-tile.png`,
  `public/heroines/greenGoldSuit/`, `public/heroines/johnSuit/`.
- `heroine/fast/outfitMaterial.ts`: ClothShine `emblem` and `frontPanels` (their uniforms, shader lines, `setEmblem`,
  `setFrontPanels`); her arms' bone flags made for two tones OR front panels (`armUniforms`, was inside the two tones).
- `heroine/fast/fastHeroine.ts`: the two frames found once her skeleton is measured (beside `setToneArms`).
- `heroine/looks/gear.ts`: `archEmblem` on Mary's three suits, `GREEN_GOLD_GEAR`, `johnSuitGear`.
- `heroine/looks/index.ts`, `bakedAs.ts`: the three new looks.
- `heroine/heroineSettings.ts`: `johnOutfit`, `JOHN_OUTFIT_CHOICES`, `asJohnOutfit`; the green and gold in OUTFIT_CHOICES.
- `ui/hud.ts`: the John's outfit row. `main.ts`: John made in `johnOutfitNow`; `changeJohnOutfit`; the offline copy
  keeps his worn folder; Blaze's and John's changes one at a time.
- COST: the emblem one more picture read for each pixel of her skin (where it can be: her chest), the front panels one
  read and a few derivatives; three small pictures (115 KB in all).
- `scripts/make_outfit_thumbs.py`: `GDM_PORT` (default 5199 as before) and the full list of looks.

## PACKED PICTURES (make_ktx2.py, every look, 124 pictures)
All 31 looks marked packed; the lowest 48.6 dB (a surface picture), every albedo over 50 dB. The new looks:
greenGoldSuit albedo 4.76 MB 54.4 dB, skin height 4.07 MB 59.1, normal 1.59 MB 54.0, surface 0.29 MB 49.0 (15 MB with its
WebP); johnSuit 4.74 MB 52.3, 4.03 MB 57.9, 1.74 MB 54.0, 0.37 MB 49.5 (16 MB). About 3 hours for all of them on the
shared machine.

## IN THE BUILT GAME (vite preview, 932 x 430, touch, the town)
Mary in the green and gold at 10 % and 150 % with John in the hunter suit beside her (follow, side L, side R); John
played in the hunter suit, then changed live to the camouflage through Settings. No errors, no failed files, nothing
missing from the offline list. (A full front view is not possible in the built game: in third person she turns to
where the camera looks; the fronts are the lab's.)

## PICTURES (outside the repo, /tmp/outfits/final/)
- `before-after-10.jpg`, `before-after-150.jpg`: every outfit's thumbnail, v0.9.76 beside v0.9.79.
- `lab-<look>-<belly>.jpg` (front, three-quarter, side, back) and `-close.jpg` (chest and front close), at the phone's
  1024 pictures: greenGoldSuit 10 / 150, maryResearchSuit, maryExplorerSuit, maryStealthSuit 10 / 150 (the emblem),
  johnSuit, johnSuitCamo and john (his own, to compare) 50.
- `game-greenGoldSuit-10.jpg`, `game-greenGoldSuit-150.jpg`, `game-johnSuit.jpg` (the last two rows after the change
  to camouflage).
