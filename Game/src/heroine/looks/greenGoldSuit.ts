// ============================================================================
// greenGoldSuit.ts -- THE GREEN AND GOLD ARMOURED CATSUIT, worn by Mary.
//
// Joshua's reference: docs/reference/outfits/looks5-6-catsuit-styles-green-gold-
// and-bronze.jpg (the left one: a glossy deep-green catsuit with a gold bodice
// over her bust, a gold shield down the front of her bump, copper straps, gold
// shoulder pieces, gold at her knees and shins). CLAUDE.md, CATSUIT STYLES ARE
// THE THEME: "next: the green and gold".
//
// HOW IT IS MADE, in three parts:
//   1. THE CATSUIT, BAKED: the builder's own drawn catsuit (catsuit.ts, as every
//      catsuit style), in a deep glossy green, with his HIGH crew neck: the gold
//      bodice sits on the green, never on her skin (a low neck would leave her
//      skin where a painted bodice can reach it: paint cannot see the neckline).
//      The gap the builder leaves under a high neck is filled in the same green.
//   2. THE GOLD AND COPPER ON HER FRONT, DRAWN LIVE (heroine/fast/frontPanels.ts,
//      the picture made by scripts/make_green_gold_stencil.py): the bodice with
//      its sweetheart top, the belly shield to a point, their copper edge, the
//      copper straps in a V to the top of her thighs, the green seam and ribs.
//      NOT PAINTED, because a painted sweetheart and cups came out with rough,
//      wandering edges on the bronze catsuit (Joshua, 2026-11-20) and baked into
//      her picture a curve steps on its pixels at the phone's 1024: drawn live
//      they are a clean curve at any size. Laid on where her skin was as baked,
//      so they ride her skin and stretch over her bump as paint does (the
//      reference's shield covers her bump).
//   3. THE ARMOUR, IN 3D (looks/gear.ts `greenGoldSuit`, heroine/fast/suitGear.ts):
//      gold shoulder plates edged copper, gold knee caps, flat knee-high gold
//      boots with a copper band; her belt and holster in dark leather and copper.
// Its gold has Joshua's gold glitter laid over it (his picture, as Look 2's gold).
// ============================================================================
import type { HeroineLook } from '../heroineLook';
import { NECKLINES, catsuitLook } from './catsuit';

/** THE COLOURS (GAME TUNING, from his reference). The gold and copper are also the 3D pieces' (looks/gear.ts). */
export const GREEN_GOLD_COLOURS = Object.freeze({
  /** the catsuit: a deep glossy emerald green */
  green: '#1f4a35',
  /** the bodice, the shield, the shoulder plates, knee caps and boots */
  gold: '#c9a13b',
  /** their edges and the straps */
  copper: '#a8602a',
});

/** THE GREEN AND GOLD CATSUIT: the builder's drawn catsuit in green, his high crew neck (the gold is drawn by the game). */
export const GREEN_GOLD_SUIT_LOOK: HeroineLook = catsuitLook({ colour: GREEN_GOLD_COLOURS.green, neck: NECKLINES.high });
