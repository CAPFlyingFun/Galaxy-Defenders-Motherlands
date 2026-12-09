// ============================================================================
// starKnight.ts -- THE FANTASY STAR KNIGHT, worn by Mary (look 3 of Joshua's
// four-looks board, docs/reference/outfits/04-four-looks-board.png:
// "Elegant sci-fi fantasy, command-grade style, armor with fabric blend,
// optional cape or sash, strong heroic presence").
//
// (Joshua, 2026-12-08: "Let's go ahead and finish up the last 3": the crop
// jacket, then the Star Knight and the Vanguard.)
//
// HOW IT IS MADE, as the green and gold catsuit is (greenGoldSuit.ts):
//   1. THE CATSUIT, BAKED: the builder's own drawn catsuit (catsuit.ts) in black,
//      its collar a turtleneck up her neck as his board's; the gap the builder
//      leaves under a high neck filled in the same black.
//   2. THE CRIMSON AND GOLD ON HER FRONT, DRAWN LIVE (heroine/fast/frontPanels.ts,
//      the picture made by scripts/make_star_knight_stencil.py): a crimson cup
//      over each breast and crimson down each side of her waist, all edged in gold;
//      a gold crest between her breasts; a gold V from her collar down to it; two
//      gold lines down her belly; gold filigree over the crimson. Drawn live, their
//      edges are clean at any texture size; laid on where her skin was as baked,
//      they ride her skin and stretch over her bump as paint does.
//   3. THE ARMOUR AND THE CAPE, IN 3D (looks/gear.ts `starKnight`, suitGear.ts):
//      gold shoulder plates and long gold bracers, a black collar edged gold,
//      black fingerless gloves, black knee caps edged gold, black knee boots with
//      small heels and gold piping; her belt in dark leather and gold; and the
//      CRIMSON CAPE hanging from her belt round her sides and back (Look 2's hip
//      panels, longer, crimson edged gold, lined a darker crimson).
// Read off his board: every colour and size his to judge.
// ============================================================================
import type { HeroineLook } from '../heroineLook';
import { catsuitLook } from './catsuit';

/** THE COLOURS (GAME TUNING, from his board). The 3D pieces and the front panels take the same (looks/gear.ts). */
export const STAR_KNIGHT_COLOURS = Object.freeze({
  /** the suit: a soft black */
  black: '#151317',
  /** the cups, the side panels and the cape */
  crimson: '#7d1c2b',
  /** the cape's lining */
  lining: '#3e0d16',
  /** the gold: edges, crest, lines, the armour */
  gold: '#c9a24f',
});

/** THE STAR KNIGHT: the builder's drawn catsuit in black, a turtleneck up her neck (the crimson and gold are the game's). */
export const STAR_KNIGHT_LOOK: HeroineLook = catsuitLook({
  colour: STAR_KNIGHT_COLOURS.black,
  neck: { neckFront: 1.06, neckShape: 'crew', neckWide: 1, cutout: null },
});
