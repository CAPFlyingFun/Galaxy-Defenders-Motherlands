# Char_B: a copy of the Custom Character Builder System

Copied from `CAPFlyingFun/Custom-Character-Builder-System`, branch `main`, commit `470622d`
(2026-12-16, v0.9.95, at Joshua's word: "Grab the latest CCBS update as it has the painted hems for shirts which look
nice now": since v0.9.95 A PAINTED SHIRT'S HEM BAND made of her own skin's points (`sarahlab/hemBand.ts`), its hem level
to her 50% belly (`fabricMaterial.ts` `SKIN_HEM_BELLY`), spanning the groove of her seat standing, her skin under the
span bare of the shirt's paint; v0.9.94 a piece's FINISH (gloss, metal, shimmer) and its ACCENTS (up to 8 trims,
stripes, panels and a leg line per piece, drawn per pixel, kept with a save), a set-in sleeve at her armhole, his space
outfits; v0.9.93 the pencil skirt's waist cord; v0.9.92 a room opened and closed in code let go; v0.9.91 screen
sharpness to 3x; v0.9.90 the bake room's PERFORMANCE check; v0.9.80-89 the GAME SKINS (8K and 20K bodies,
`public/models/game/`, not shipped by the game), NIPPLES 0-200%, his game skins and clothes on them, EXPORT DRESSED,
BODY DETAIL through clothes (the trunk smoothed under what is worn, AUTO by fabric, v0.9.84), his true briefs and his
drawn bottoms' waistband). Since v0.9.80 the builder imports `meshoptimizer` (`lighterSkin.ts`, the room's export):
the game points it at its own copy, as it does three.js and fflate. Before that: `0380150`
(2026-11-28, v0.9.79 WIP, at Joshua's word: "Grab the latest CCBS version": since v0.9.77 THE POSE LIBRARY, sixteen
fixed poses any game can read at any bump, `actor/bodyAngles.ts` (a pose's angles in a clinician's degrees, by role,
on any body `measureHuman` reads), `actor/poseLibrary.ts` (`PoseSpec`, `posePose`), `data/poses/core.ts`, and THE POSE
BUILDER, Beyond Extinction's Animation Editor brought in with the library's numbers (`sarahlab/poseBuilderPanel.ts`,
`poseStore.ts`, `actor/poseClip.ts`: his poses and clips kept on the device, EXPORT ALL `ccbs-poses.json` and IMPORT);
`actor/selfContact.ts` (parts through one another); since v0.9.78 her armpits' skin slides along her in a held library
pose (`sarahlab/armpitRelax.ts`, `actor/skinRelax.ts`); sprites for PocketForge (`spriteExport.ts`); and v0.9.79's A
CHARACTER FOR A GAME, an export a game reads without the builder's code (`sarahlab/gameExport.ts`, format
`ccbs-character` v1, EXPORT › FOR GAMES) and the room's load report (`characterReport.ts`, `ccbs:character-loaded`)).
Before that: `0e66b62`
(2026-11-25, v0.9.76: a character's own lungs and heart, `actor/vitals.ts` `Lungs`, `Heart`, `MALE_LUNGS`,
`MALE_HEART`, passed through `VitalsBody.lungs` / `.heart`; the male base body never carrying; his skin breathing on
his own landmarks; and since v0.9.75 a painted shirt's hem PAINTED with a stitched band, no drape, the bandeau a tube,
her bare feet fitted a slice at a time). Before that: `00bb88e`
(2026-11-23, v0.9.74: the under-belly leggings' waistband follows the belly slider by Joshua's five settings,
`paintTemplates.ts` `UNDER_BELLY_FOLLOW`, `followedAt`). Before that: `941b8ea`
(2026-11-23, v0.9.73: a face's details for every character, made for GDM's Mary and John: freckles, a two-tone iris,
brow shape, an eyelid crease, deep-set eyes, smile lines, a philtrum, and a skin picture laid over the skin; and since
v0.9.72 his body wears his own skin, never hers). Before that: `a2bf91c`
(2026-11-21, v0.9.71: his face, eyes, facial hair and twelve hairstyles; in SQUAT and RECLINE her bump carried as she
stands and her thighs giving way to it, `bellyContact.ts`; seated, the side and back of her hips keep her own weights).
Before that: `e2ebcf8` (2026-11-21, v0.9.68: her body's fixes seated, her bump keeps its standing shape and her hips stay closed, no pinching
at her belly and pelvis; and HIS outfit pictures, the male body's clothes). Before that: `bae4157`
(2026-11-20, v0.9.60: a chest cutout, oval, diamond or keyhole, on the catsuit, leotard and swimsuit; the room lets its
head panel go on dispose; since v0.9.59 the catsuit's drawn edges and an adjustable neckline, low V/U up to a
turtleneck). Before that: `74ff232` (2026-11-19, v0.9.51: skin depth, a hybrid of each body's own skin
picture's depth and a pore and crease tile), `1344d7a` (2026-11-19, v0.9.49: "EXACT belly %, typed or picked from a list"; since v0.9.45 also the
hybrid pregnancy curve and baby kicks), `e1c226a` (2026-11-19, v0.9.45), `764f7c7` (2026-11-16, v0.9.40).

Since v0.9.40 the builder needs one more library, `fflate` (its export zip), and since v0.9.80 `meshoptimizer`: the game installs them and points the
builder's imports of them at its own copies, as it does three.js (`Game/vite.config.ts`, `Game/tsconfig.json`).

What was copied, unchanged: `src/`, `public/`, `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`,
`vite.config.ts`, `README.md`, `CLAUDE.md`. Not copied: `assets-archive/` (335 MB of source models the room never
loads), `docs/`, `scripts/`, `tests/`.

Rules:

- The builder repo is the source of truth. Nothing in this folder is edited by hand.
- The code and the models are copied TOGETHER, at the same commit, so they always match.
- To update: copy the same paths again from the builder's newest approved `main`, and change the commit, date and
  version on this page. Then run the game and check the heroine before anything goes to `main`.
- The game (`../Game`) reads this folder through its `@charb` alias (code) and serves its models from here.
