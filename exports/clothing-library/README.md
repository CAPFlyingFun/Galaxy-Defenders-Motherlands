# The clothing library

The outfits made for Galaxy Defenders: Motherlands (GDM), ready for TOTL: Legacy and any other game that runs the
Character Builder's (CCBS) bodies. Joshua, 2026-12-15: *"establish a reusable clothing library for GDM, TOTL and my
other games... make clothing easy to reuse and port between projects without rebuilding the characters."*

## The idea: an outfit is not a character

Every CCBS body of one kind has **one texture layout and one skeleton**: hers (the builder's v2 body, Mary) and his
(its male base, John). Every export of that body keeps them, whatever its detail: GDM's own fast body, TOTL's
`mary-hd.glb`, the light `mary.glb`. So the library never holds a copy of the character. An outfit is:

| Part | What it is |
|---|---|
| **colour** | The body's colour picture in this outfit: the clothes, and her skin and face as designed (4096). |
| **surface** | Roughness (green) and metal (blue), glTF's order; red is 1. The outfit's own shine is in it (2048). |
| **normal** | GDM's baked normal map for the outfit (2048; read with `scale` [1, -1]). |
| **palette mask** | Outfits whose accent colour can change only (M1-M3, John's black suit): how much of each texel is the accent. |
| **skin mask** | Where her skin is bare in this outfit (white). A game's skin tone is laid there. |
| **two tones** | The two-tone catsuits only: a rule in `outfit.json`, drawn live (the top colour above a level line). |
| **gear.glb** | Its 3D pieces on the same skeleton: boots, gloves, collars, plates, capes, sneakers, the belt and what hangs on it. |
| **outfit.json** | All of the above by name, and the facts below. |

Wearing an outfit puts its three pictures on the body's own material, hangs its pieces on the character's own bones
(matched by name), and hides the pieces of whatever outfit the character was exported in. The character's appearance,
skeleton, body adjustments, breathing, belly and pregnancy are untouched: they are the body's, and the outfit follows
them (see "What follows the body" below).

## Nothing was baked again

Every outfit's pictures were already baked by GDM in that one layout (`Game/public/heroines/<look>/`). The library is
made from them by `Game/scripts/make_clothing_library.py`, which only **draws each outfit with GDM's own material** in
the heroine lab and reads the pieces off it:

- What GDM draws **live** over the baked picture is flattened into the library's colour, as it looks at her belly as
  baked (10 %): her side bands, the under-belly waistband, front panels, the A.R.C.H. emblem, printed textures (glitter,
  camouflage), knit tints. So another game shows the outfit as GDM does without GDM's shader.
- **Except the two tones** of the black & gold, gold & black and black & silver catsuits: flattened into a picture, their
  line rode her skin, which the builder pulls down unevenly over a big belly, and the top colour dripped onto her bump
  (Joshua, 2026-12-15: *"the top comes into the bottom color and not a straight line"*). They go as a rule
  (`outfit.json` `twoTone`), drawn live by `clothingLibrary.ts` as GDM draws them: level on her shape as it is now,
  straight at any belly, and RISING a little with her belly (`lineByBelly`: 1.6 cm from 100 %), so the band of the top
  colour under her bust keeps its width (3.8 cm along her skin) as her bump fills in under it (Joshua: *"it looks like
  the bottom trim is bigger… can you make sure it's the same size"*). Their colour picture is their one-colour bake's
  own (gold, black, silver). Their EDGES where the suit meets her skin come with them (`twoTone.edges`, GDM's tone mask:
  the suit's share of each texel there), so the necklines, the oval and the wrists are as smooth as the one-colour
  suits' (by the rule alone they had a dotted rim of dark and bright specks; Joshua: *"Is the edging for the gold over
  black rough and not a smooth line?"*).
- A picture GDM's material does not change is **not copied**: its `outfit.json` points at it in the GDM repo
  (`"gdm": "Game/public/heroines/.../normal.webp"`). No second copy of the outfits' 700 MB. `copy_outfit.py` brings
  them in when an outfit is copied into a game.

## What is in it

**43 outfits: 39 hers, 4 his** (every one of hers GDM's Settings offers, each catsuit in its three necklines; his first
four). The library is about 84 MB: 21 outfits carry their own drawn colour picture, 22 point at GDM's.

| Folder | Name | Palette | Live parts flattened | 3D pieces |
|---|---|---|---|---|
| `Female/ARCH-Research-Suit-M1` | A.R.C.H. Research Suit (M1) | yes | sideBand, emblem | pouches, holsters, boots, belt |
| `Female/Anime-Space-Heroine` | Anime Space Heroine |  | prints | hip panels, collar, shoulder plates, bracers, gloves, holsters, boots, knee guards, belt |
| `Female/Black-And-Gold-Catsuit-High-Neck` | Black & gold catsuit (high neck) |  | twoTone, metalSheen | pouches, holsters, boots, belt |
| `Female/Black-And-Gold-Catsuit-Low-Neck` | Black & gold catsuit (low neck) |  | twoTone, metalSheen | pouches, holsters, boots, belt |
| `Female/Black-And-Gold-Catsuit-Oval-And-Turtleneck` | Black & gold catsuit (oval & turtleneck) |  | twoTone, metalSheen | pouches, holsters, boots, belt |
| `Female/Black-And-Silver-Catsuit-High-Neck` | Black & silver catsuit (high neck) |  | twoTone, metalSheen | pouches, holsters, boots, belt |
| `Female/Black-And-Silver-Catsuit-Low-Neck` | Black & silver catsuit (low neck) |  | twoTone, metalSheen | pouches, holsters, boots, belt |
| `Female/Black-And-Silver-Catsuit-Oval-And-Turtleneck` | Black & silver catsuit (oval & turtleneck) |  | twoTone, metalSheen | pouches, holsters, boots, belt |
| `Female/Black-Catsuit-High-Neck` | Black catsuit (high neck) |  |  | pouches, holsters, boots, belt |
| `Female/Black-Catsuit-Low-Neck` | Black catsuit (low neck) |  |  | pouches, holsters, boots, belt |
| `Female/Black-Catsuit-Oval-And-Turtleneck` | Black catsuit (oval & turtleneck) |  |  | pouches, holsters, boots, belt |
| `Female/Breezy-Harness-And-Boots` | Breezy harness & boots |  |  | shoulder plates, bracers, holsters, boots, belt |
| `Female/Bronze-Catsuit-High-Neck` | Bronze catsuit (high neck) |  | prints | pouches, holsters, boots, belt |
| `Female/Bronze-Catsuit-Low-Neck` | Bronze catsuit (low neck) |  | prints | pouches, holsters, boots, belt |
| `Female/Bronze-Catsuit-Oval-And-Turtleneck` | Bronze catsuit (oval & turtleneck) |  | prints | pouches, holsters, boots, belt |
| `Female/Casual-Jacket-Set-Casual-M5` | Casual Jacket Set (casual M5) |  | underBellyWaistband | pouches, holsters, sneakers, belt |
| `Female/Crimson-Crop-Jacket` | Crimson crop jacket |  | underBellyWaistband, frontPanels | shoulder plates, bracers, gloves, holsters, boots, belt |
| `Female/Explorer-Tank-Set-Casual-M2` | Explorer Tank Set (casual M2) |  | sideBand | pouches, holsters, sneakers, belt |
| `Female/Fantasy-Star-Knight` | Fantasy Star Knight |  | frontPanels, prints | hip panels, collar, shoulder plates, bracers, gloves, holsters, boots, knee guards, belt |
| `Female/Field-Casual-Casual-M6` | Field Casual (casual M6) |  | underBellyWaistband | pouches, holsters, sneakers, belt |
| `Female/Gold-And-Black-Catsuit-High-Neck` | Gold & black catsuit (high neck) |  | twoTone, metalSheen | pouches, holsters, boots, belt |
| `Female/Gold-And-Black-Catsuit-Low-Neck` | Gold & black catsuit (low neck) |  | twoTone, metalSheen | pouches, holsters, boots, belt |
| `Female/Gold-And-Black-Catsuit-Oval-And-Turtleneck` | Gold & black catsuit (oval & turtleneck) |  | twoTone, metalSheen | pouches, holsters, boots, belt |
| `Female/Gold-Catsuit-High-Neck` | Gold catsuit (high neck) |  | metalSheen | pouches, holsters, boots, belt |
| `Female/Gold-Catsuit-Low-Neck` | Gold catsuit (low neck) |  | metalSheen | pouches, holsters, boots, belt |
| `Female/Gold-Catsuit-Oval-And-Turtleneck` | Gold catsuit (oval & turtleneck) |  | metalSheen | pouches, holsters, boots, belt |
| `Female/Gray-And-Red-Suit` | Gray & red suit |  |  | pouches, shoulder plates, bracers, holsters, boots, belt |
| `Female/Green-And-Gold-Armoured-Catsuit` | Green & gold armoured catsuit |  | frontPanels, prints | pouches, shoulder plates, holsters, boots, knee guards, belt |
| `Female/Pink-And-Black-Twopiece` | Pink & black two-piece |  |  | pouches, holsters, sneakers, belt |
| `Female/Shadow-Operative-Catsuit` | Shadow Operative catsuit |  | knit, darkened | pouches, bracers, holsters, boots, belt |
| `Female/Silver-Catsuit-High-Neck` | Silver catsuit (high neck) |  | metalSheen | pouches, holsters, boots, belt |
| `Female/Silver-Catsuit-Low-Neck` | Silver catsuit (low neck) |  | metalSheen | pouches, holsters, boots, belt |
| `Female/Silver-Catsuit-Oval-And-Turtleneck` | Silver catsuit (oval & turtleneck) |  | metalSheen | pouches, holsters, boots, belt |
| `Female/Stealth-Operative-M3` | Stealth Operative (M3) | yes | sideBand, emblem | pouches, holsters, boots, belt |
| `Female/Subterranean-Explorer-M2` | Subterranean Explorer (M2) | yes | sideBand, emblem | pouches, holsters, boots, belt |
| `Female/Superhero-Vanguard` | Superhero Vanguard |  | frontPanels | pouches, collar, shoulder plates, bracers, gloves, holsters, boots, knee guards, belt |
| `Female/Tech-Tee-And-Leggings-Casual-M1` | Tech Tee & Leggings (casual M1) |  | sideBand | pouches, holsters, sneakers, belt |
| `Female/Utility-Romper-Casual-M4` | Utility Romper (casual M4) |  | sideBand | pouches, holsters, sneakers, belt |
| `Female/Zip-Top-And-Leggings-Casual-M3` | Zip Top & Leggings (casual M3) |  | sideBand | pouches, holsters, sneakers, belt |
| `Male/Black-And-Neon-His-Own` | Black & neon (his own) |  |  | pouches, holsters, sneakers, belt |
| `Male/Black-Suit-Any-Colour` | Black suit (any colour) | yes | emblem | pouches, holsters, boots, belt |
| `Male/Hunter-Camouflage-Suit` | Hunter camouflage suit |  | prints, emblem | pouches, holsters, boots, belt |
| `Male/Hunter-Green-Suit` | Hunter green suit |  | emblem | pouches, holsters, boots, belt |

**Not made yet (his):** from Joshua's boards (`docs/reference/outfits/mary-john-catsuits-m1-m3-j1-j3.jpg`,
`mary-john-casual-options-m1-m6-j1-j6.jpg`), the catsuits J2 Cavern Explorer and J3 Field Operative, and the six casual
sets J1 Tech Tee & Utility Pants, J2 Training Tank Set, J3 Zip Top & Cargo Pants, J4 Utility Romper, J5 Casual Jacket
Set, J6 Field Casual. (J1, the A.R.C.H. Engineer Suit, is his `Black-Suit-Any-Colour`.)

Not in the library: `blaze` (the old all-pink two-piece), and since GDM v0.2.212 its plain pink and plain black
catsuit (Joshua's exports), which GDM no longer offers: `make_clothing_library.py` takes out any outfit Settings no
longer offers.

## The folder

```
exports/clothing-library/
  README.md            this
  manifest.json        every outfit: name, id (its GDM look), body, folder, family and neck (catsuits), palette, size
  bodies/female.json   what her outfits fit: the skeleton's bone names, the texture layout, belly keys, her face mask
  bodies/male.json     the same for his
  clothingLibrary.ts   wear an outfit in plain three.js (loadOutfit, wearOutfit, kitForOutfit)
  copy_outfit.py       copy outfits into another game, every file they need in their own folder
  Female/<Outfit-Name>/   one folder an outfit (named as Settings names it)
  Male/<Outfit-Name>/
     outfit.json   colour.webp   surface.webp   skin-mask.png   gear.glb   [palette-mask.png]   previews/
```

## outfit.json

| Field | Meaning |
|---|---|
| `name`, `id` | Its name in GDM's Settings, and its GDM look (`src/heroine/looks`). |
| `body` | `female` or `male`. |
| `family`, `neck` | A catsuit: its colour family and neckline style (`oval`, `low`, `high`; the oval was a keyhole until 2026-12-15). |
| `pictures.colour` / `.surface` / `.normal` | `file` (in this folder) or `gdm` (a path in the GDM repo), its `size`; the normal's `scale`. `drawnLikeStored`: the share of texels the same as GDM's stored picture. |
| `pictures.skinHeight` | GDM's skin depth picture (optional: GDM's own shader reads it). |
| `palette` | `accent` (its own accent), `mask`, `choices` (the shared palettes: Electric Blue, Bright Orange, Red, Neon Green, Hunter Green, Purple, Gold, White / Silver, Black / Stealth) and the `rule`. Null: fixed colours. |
| `appearance` | `skinMask`, `skinAsBaked` (her skin's colour in this picture), and the body's face mask (`faceMask`, `faceMaskJson`: eyes and brows). |
| `gear.parts` | Each 3D piece: `name`, `kind` (`outfit`, `belt`, `holster`, `pouches`), `bone` (a rigid piece) or null (on her skin), `bellyTargets`, `accent`. |
| `twoTone` | The two-tone catsuits (null for the rest): `on` (the suit's own colour), `top` (the top colour), `frame` (a bone: `hips`), `plane` [nx, ny, nz, d] (the line, in that bone's bind space: above it, nx x + ny y + nz z > d), `arms` (her arms' bones by name: the top colour all down them), `lineByBelly` ([belly %, d] at every belly key: the plane's `d` as her belly grows, read straight between them; `setBelly` does it), `edges` (a picture GDM keeps, laid out as the colour picture: red the suit's share of each texel along the edges where it meets her skin, green that band; `clothingLibrary.ts` draws a texel in the band as itself plus red x (`top` - `on`)) and the `rule`. |
| `drawnLive` | What GDM draws live (all but `twoTone` flattened into the colour). |
| `gdm` | Its GDM look, the look whose bake it is drawn from, the builder version and date of the bake, her belly as baked. |
| `hairAsDesigned` | The hair GDM shows it with (hair is the character's, not the outfit's). |
| `previews` | GDM's own outfit pictures at bellies 10, 50, 80, 120 and 150 % (hers: GDM has none of his), and `worn-front.jpg`, `worn-back.jpg`: the outfit worn by the TOTL exports' Mary or John through `clothingLibrary.ts`. |

## Wearing one (three.js)

```ts
import { loadOutfit, wearOutfit, kitForOutfit } from './clothingLibrary';

// the character: any export of the body (TOTL's mary-hd.glb, the light mary.glb...) loaded as usual
const outfit = await loadOutfit('clothing/Female/ARCH-Research-Suit-M1/', { gdm: 'gdm/' });
const worn = wearOutfit(her.root, outfit);   // before the appearance; hides the export's own boots and emblem
worn.setPalette('#ff7a00');                  // Bright Orange (null: its own colours); only outfits with a palette
worn.setBelly(120);                          // with the body's own setBelly: the belt rides her belly

// the appearance kit (exports/totl-legacy/totlAppearance.ts), with this outfit's bare skin
addAppearance(worn.bodyMaterial, kitForOutfit(kit, outfit));

worn.remove();                               // the character's own outfit back
outfit.dispose();
```

`wearOutfit` finds the body by its material's name (`body` in the TOTL exports) and hides the character's own outfit
pieces by material name (`gear`, `accent`, `accent-sole`, `emblem-mark`, `emblem-letters`): both can be given.
In another engine the steps are the same: the three pictures on the body's material (no flip: glTF's layout), the
palette rule in its shader, each rigid piece on the bone of its node's name, each skinned piece bound to the bones of
its skin's joint names with its own inverse bind matrices.

**Palette.** `colour += mask × (newAccent − accent)` in linear light, right after the colour picture is read (GDM's own
rule). Pieces carry `_accent` (and `_accentsole`, John's soles) a point: their colours move the same way, and a
material marked `accentColour` / `accentGlow` in its extras takes the new accent.

**Two tones.** Where the colour picture is the suit's own colour (`on`, within 0.03-0.07 in linear light), above the line
or on an arm bone, it becomes `top` times its own brightness over `on`'s, the line eased over about a pixel (GDM's own
lines). The line is level on her shape AS IT IS NOW: the point after the belly's morph targets and before skinning, in
the `frame` bone's bind space, which is the bone's inverse bind matrix times the mesh's bind matrix times the point:
the same in every copy of her body, whatever space its points are kept in (gltfpack's quantized ones too). An arm's share
is its skin weights on the `arms` bones (x 1.6 − 0.3, clamped). `clothingLibrary.ts` does it in the body's shader.

**Belly.** A piece on her skin (the belt and its straps) has morph targets `belly_25` ... `belly_200`, the body's own
names and keys: set the two either side of her belly, as the body's (each target is the whole change at its key). The
belt was read at every key with her live body, as TOTL's body's targets were, so it rides her bump as it does in GDM.

**Skin and face.** The skin mask says where the appearance's skin tone goes in this outfit; `skinAsBaked` is her skin
in this colour picture (what the tone is measured from). Eyes and brows are the body's face mask: every outfit of a
body wears the same head (Mary's, John's).

## What follows the body

- **Skeleton, height, width, build.** Rigid pieces hang on bones, the belt is skinned to them: they move with any
  body adjustment the skeleton carries. The pictures are in the texture layout, so they stretch with her shape.
- **Belly and pregnancy.** The pictures stretch with her belly as paint does; the belt has belly targets; her navel
  (pregnancy) is the body's own target; the two tones' line stays level at any belly.
- **Breathing.** The body's: nothing of the outfit is in the way (the belt is skinned to her bones).

## One model, its detail lowered at runtime

The library assumes one character model a body, the max one, with lighter levels made in the game from its own points
(index-only levels: every morph, live shape, skin weight, palette, appearance and outfit picture follows them), as GDM
does. TOTL's change to that is Trello card 02.05-B.

## Known differences from GDM

- **Flattened live parts.** GDM draws the side bands (M1-M3, casual M1-M4) the same width at any belly; flattened,
  they stretch with her belly as paint does. The under-belly waistband (casual M5, M6, the Crimson crop jacket) is drawn
  where it is at her baked belly (10 %): GDM moves it under her bump as she grows; here it stays as at 10 %.
- **Knit and print depth.** GDM tilts the light by the knit's and prints' height pictures; their colour is in the
  library's picture, their depth is not.
- **Painted shirts' hems** (casual M1-M6, John's own): their stitched band, seam and fold are in the library's picture
  as GDM draws them at her baked belly. GDM also lays the shirt's hem FLAT across the groove of her seat behind her as
  the builder does (`span.bin`: her points moved while she stands), and keeps the crop tees' (M5, M6) edge a clean line
  over a big belly (her skin's slip); neither is in the library: on another game's body the hem follows her skin.
- **Capes and hip panels** hang as at rest: GDM swings them with her thighs.
- **Her guns and clips** are the game's, not the outfit's: left out. Holsters and pouches are in (kinds `holster`,
  `pouches`): a game that does not want them hides them by kind.

## Making it again

With GDM's preview running (`cd Game && npx vite --port 5173 --host 127.0.0.1`):

```
python3 Game/scripts/make_clothing_library.py                    every outfit in GDM's Settings (about an hour)
python3 Game/scripts/make_clothing_library.py maryResearchSuit   only these looks
```

Re-run it for an outfit after re-baking it (and after a new builder copy, when every outfit is re-baked).
`Game/clothing-test.html` (development server only) shows outfits on the TOTL exports in plain three.js:
`?mary=Female/ARCH-Research-Suit-M1&palette=brightOrange&belly=100&view=three`.

## Copying into a game

```
python3 exports/clothing-library/copy_outfit.py <game>/public/clothing                     every outfit
python3 exports/clothing-library/copy_outfit.py <game>/public/clothing maryResearchSuit    only these
```

Each outfit's folder then holds every picture it needs (`outfit.json` names only its own files), with the bodies'
face masks in `faces/`, `bodies/` and `clothingLibrary.ts` beside them.
