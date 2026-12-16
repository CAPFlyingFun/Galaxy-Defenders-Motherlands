# John's casual outfits J4-J6 (helper B, 2026-12-16)

The board: `docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg`, John's row (bottom half) and the back views
of J4 and J5 in the small panel at its bottom right. How his casual outfits are made: `Game/src/heroine/looks/johnCasual/shared.ts`.
Files: `johnCasual/j4.ts`, `j5.ts`, `j6.ts` and their `-gear.ts`; bakes in `Game/public/heroines/johnRomper/`,
`johnJacket/`, `johnFieldCasual/`. All three baked on builder v0.9.95, with skin height, packed pictures (KTX2) and, for
J4 and J5, a palette mask. Thumbnails not made (`scripts/make_outfit_thumbs.py`, from the built game).

## J4, Utility Romper (`johnRomper`), palette `#e8741f`

- MADE OF: the builder's drawn catsuit (`bodysuitFull`, mock collar 1.05, sleeves 0.3, `legEnd` 0.34) and, OVER it in the
  same black athletic cloth, the builder's athletic shorts (`shortsMale`, `legEnd` 0.36). The catsuit's `legEnd` does cut
  its legs where asked on him (a catsuit's legs end in a drawn ring, as a drawn bottom's: `topCut.isCatsuit`), so the
  one-piece really is one; the shorts on top give it the board's waistband and leg hems, and carry the shorts part's
  lines (a piece takes at most eight accents and the top half needs all eight of the catsuit's).
- MATCHES: orange shoulders and sleeve fronts (sleeve backs black, as the board's back view), a 3 cm black cuff, orange
  side panels, the zip from crotch to collar, a thin line down each side of the chest, the spine line with a yoke out
  over the shoulder blades, a line down each side of the back, lines down the front and back-outside of each leg, a
  pocket curve over each hip, a line across the top of the seat; bare legs, the game's boots.
- NOT EXACT: the board's raglan seam runs straight from the collar to the armpit; ours curves round (the orange's top
  stops short of his neck: see "found" 2), so a black yoke runs round his collar. The waistband is mostly under the
  game's belt.

## J5, Casual Jacket Set (`johnJacket`), palette `#22a4e6`

- MADE OF: tights in charcoal (`tights()`, waistband raised to 0.16/0.18/0.2 so nothing shows under the jacket's hem),
  the grey tee (`teeShort`) and, over it, the jacket: the builder's long-sleeve shirt (`teeLong`) in navy with a V neck
  (0.82, `neckWide` 1.25), sleeves pushed up to his forearms (0.76) in a 5 cm cuff, a 4 cm hem band at his belt. Its
  OPEN FRONT is a panel in the tee's grey down his middle (±11 degrees) edged blue; the V is wider than the panel above
  it, so there the real tee (its own crew neck) shows, and the edges run straight down from the V to the hem as an open
  jacket's do. Blue piping round the V and the back of the neck (drawn BEFORE the panel, so the panel covers the V's
  tip), a blue line over each shoulder and down the outside of each sleeve, a blue ring on each cuff, a slanted zip
  pocket low on each front, a V yoke across the back and a line down each side of the back. Pants: cargo pockets and
  glossier knee pads with lighter stitched edges, a blue line down each pocket's front and down the back of each leg.
- NOT MATCHED: the board's stand-up collar (a V reads as the open jacket instead), the small chest pocket on his right
  chest (the jacket's eight accents are used), the blue band at the back of the waistband (under the game's belt).

## J6, Field Casual (`johnFieldCasual`), no palette

- MADE OF: tights in charcoal with a slanted front pocket opening over each hip, a flapped cargo pocket on each thigh and
  glossier knee pads, all stitched in a lighter grey; the builder's henley (placket and buttons) in olive, sleeves
  pushed up to 0.76 over a 5 cm grey turned-back cuff, grey piping along the raglan seams front and back, a grey stripe
  over each shoulder and down each sleeve, a grey panel down each side. Gear: emblem in the board's steel blue
  (`emblem: '#4f7fb8'`), the rest the grey accent.
- NOT EXACT: the board's quarter-zip stand collar is the henley's crew and placket (the builder has no zip collar).
- If J6 should take a palette later: its grey (`#8a8d91`) is the natural accent; gear.ts would need its line in
  `PALETTE_GEAR` (the lead's file).

## Found in the tools (for the lead)

1. A DRAWN TOP NEEDS A `length`. `topCut.isCutTop` asks for `length !== null`; a shirt given `length: null` to use its
   `hemFront` is NOT drawn but painted point by point (ragged neck and edges: J5's first V came out as a torn square). A
   shirt's LENGTH reaches no higher than just over the crotch (`shirtHem`, 0 = crotch + 0.09). For a hem at the waist use
   `top: 'cropTee'` with `length: null` and `hemFront`/`hemBack` (the crop tees' kind): drawn, its neck style, sleeves,
   bands and `detail` (the henley's placket) all kept. J5's tee and jacket and J6's henley use it; the band at its hem is
   only there if asked (`band.hem`).
2. A TRUNK STRIPE'S ROUND END NEAR THE NECK spreads right round the collar: `around` distances are angle x radius, and
   the trunk is narrow there, so a wide stripe ending at 0.98 turned the whole front of J4's collar orange. End wide
   stripes by about 0.9.
3. THE CHEST GAP UNDER A HIGH NECK interrupts any accent down the front middle: the fill (`johnCasualLook`'s layer 2) is
   under the top and has no accents, so J4's zip had a hand-length gap between his pecs. j4.ts `withZipOverGap` gives
   the fill layer the same zip accent (the builder draws a hand-painted layer's accents inside its paint), and the two
   meet exactly. It relies on the fill being layer index 1. A `fillAccents` option in shared.ts would be cleaner (J1's
   and J3's centre-front details may have the same gap).
4. A trunk accent drawn on a LOWER piece works (J4's shorts carry the zip, the chest lines and the seat line through the
   waistband). A horizontal line is a panel a centimetre tall (`from`/`to` 0.01 apart): a stripe with `from` = `to` is
   a dot.
5. The game's belt sits lower in front (-0.04) than behind (0.1); hems meant to sit on or under it use different
   `hemFront`/`hemBack`.
6. The boots' top band takes the outfit's accent (`johnCasualGear` gives `pieces.accent` the accent); the board's boots
   are plain black. Left as the lead made it.

## Pictures (lab, detail 100, no live body)

`/tmp/johnB/j4-final.jpg`, `j4-final-close.jpg`; `j5-final.jpg`, `j5-final-close.jpg`; `j6-final.jpg`,
`j6-final-close.jpg` (front, three-quarter, side, back; close: neck, back, legs). Scratch: `/tmp/johnB/`.
