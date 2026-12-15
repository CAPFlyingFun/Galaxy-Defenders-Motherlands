# Paint recipes: which outfits a re-bake could change

(Joshua, 2026-12-09: "Please document which older outfit recipes could be affected when they are re-baked. Eventually,
we should consider versioning the paint recipes so improvements for new outfits don't accidentally change previously
approved outfits.")

## What changed, and when

A look's **paint recipe** is the code that paints its stripes, bands, panels and hems onto her skin before the bake
(`looks/*.ts`, `paintMask.ts`). It measures her skin first: how far up her trunk, round her, along her arm or leg each
point is (`measureSkin`).

**Since v0.2.189 (Breezy)** her skin is measured **where the builder's room draws it**: her rest points with her body
shapes laid on at their weights (`paintMask.ts` `drawnPoints`). Before, it read her rest points alone (`position`). The
room draws a few of her body shapes over her rest points (MEASURED: up to 7 mm under her bust, each point its own amount),
so a line worked out on her rest points came out torn by a few mm on her as drawn. The new measure fixed Breezy's hem and
every look made since.

But a recipe written and approved on the **old** measure paints a little differently on the new one. Re-baked on
v0.2.191's code, M1 lost the teal yoke across the top of her chest that Joshua had approved. So the looks that were
approved before v0.2.189 change at their next re-bake (a new CCBS copy re-bakes every outfit: CLAUDE.md, standing rules)
unless they keep the old measure.

`paintWithoutShapes: true` on a look (`heroineLook.ts`) keeps the old measure. M1-M3 and John's suits have it since
v0.2.191: re-baked, M1 matches its stored bake to 58 dB (no texel off by more than 20 of 255).

## How it was measured

The bake page's `?paint_diff=1` (`bakeLook.ts` `paintDiff`) paints each look both ways and counts the skin points whose
painted layer differs between the two measures (and, for a look with a live side band, the band's points that move).
2026-12-09, builder v0.9.79:

| Look | Baked | Points that would change / points painted | Live band points that would change | At its next re-bake |
|---|---|---|---|---|
| `graySuit` (gray and red suit) | 2026-11-29 | 7,645 / 19,075 | - | safe: `paintWithoutShapes` (since v0.2.192) |
| `shadowSuit` (Look 1, Shadow Operative) | 2026-11-29 | 8,460 / 91,787 | - | safe: `paintWithoutShapes` (since v0.2.192) |
| `spaceHeroine` (Look 2, anime space heroine) | 2026-11-29 | 4,772 / 15,377 | - | safe: `paintWithoutShapes` (since v0.2.192) |
| `maryCasualTee` (casual M1) | 2026-11-29 | 1,311 / 4,592 | 643 / 643 | safe: `paintWithoutShapes` (since v0.2.192) |
| `maryCasualTank` (casual M2) | 2026-11-29 | 0 / 608 | 2,328 / 2,814 | safe: `paintWithoutShapes` (since v0.2.192) |
| `maryCasualHenley` (casual M3) | 2026-11-29 | 26 / 7,838 | 2,585 / 2,988 | safe: `paintWithoutShapes` (since v0.2.192) |
| `maryCasualPolo` (casual M4) | 2026-11-29 | 2,317 / 12,814 | 2,622 / 2,962 | safe: `paintWithoutShapes` (since v0.2.192) |
| `maryCasualCrop` (casual M5) | 2026-11-29 | 1,676 / 8,489 | - | safe: `paintWithoutShapes` (since v0.2.192) |
| `maryCasualField` (casual M6) | 2026-11-29 | 2,548 / 7,744 | - | safe: `paintWithoutShapes` (since v0.2.192) |
| `maryResearchSuit`, `maryExplorerSuit`, `maryStealthSuit` (M1-M3) | | 1,852 / 9,039 (M1) | 2,440 / 2,937 (M1) | safe: `paintWithoutShapes` |
| `johnSuit`, `johnSuitCamo`, `johnSuitBlack` | | 0 / 10,697 | - | safe: `paintWithoutShapes` |
| `blazeSuit` (pink and black two-piece) | | 0 / 4,582 | - | safe: nothing moves |
| `john` (his black and neon) | | 0 / 4,034 | - | safe: nothing moves |
| the catsuits, oval (a keyhole until v0.2.208) and Low (gold, black, silver, bronze) | | 0 / 0 | - | safe: nothing painted by code |
| `breezy`, `cropJacket`, `starKnight`, `vanguard`, `greenGoldSuit`, the High catsuits | v0.2.189 on | (2,783 / 28,243 Breezy) | - | safe: made and approved on the new measure |

A point that "changes" moves to the next layer over (a stripe's edge one point further in or out). Most are along
edges, a few mm; where many change (the Shadow Operative's stripes, the gray suit's bands) a shape's whole edge moves,
as M1's yoke did. The live bands (the casual tops' side panels) are measured on the same skin, so they move too.

## Protected (v0.2.192)

Joshua, 2026-12-09: "please protect those nine existing outfits so the next CCBS update or re-bake cannot accidentally
change their approved appearances". The nine are flagged `paintWithoutShapes: true` (graySuit.ts, shadowSuit.ts,
spaceHeroine.ts, and casualSets.ts `casualLook` for the six casual tops). CHECKED by re-baking two of them on builder
v0.9.79 and setting the new picture against the stored one: `shadowSuit` the same to the texel; `maryCasualPolo` 58.4 dB
(no texel off by more than 11 of 255, the picture's own WebP encoding) and its live band 14 bytes of 113,112. The stored
bakes were put back unchanged.

A look moves to the new measure only when Joshua has seen it re-baked and says so: drop its flag, re-bake, picture
before and after at 10 and 150 %.

## Versioning the recipes (later)

`paintWithoutShapes` is in effect **recipe version 1**. A general form:

- each look says which recipe it was approved on: `paintRecipe: 1 | 2 | ...` (1 = her rest points, before v0.2.189;
  2 = her points as the room draws them);
- the bake writes it into the look's `look.json`, and the code keeps every older version's measure (a version is never
  changed once a look is approved on it: a fix is a new version);
- a new look takes the newest; an old one moves to a newer version only when Joshua has seen it and said so;
- the same for the other measures a bake makes (the live side bands, the live waistband, the hem lines), which today
  follow `paintWithoutShapes` too.
