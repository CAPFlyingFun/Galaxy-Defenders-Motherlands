// ============================================================================
// vanguard.ts -- THE SUPERHERO VANGUARD, worn by Mary (look 4 of Joshua's
// four-looks board, docs/reference/outfits/04-four-looks-board.png: "Modern
// superhero style, bold athletic design, reinforced for combat, sleek one-piece
// suit, works for adventure and major battles").
//
// (Joshua, 2026-12-08: "Let's go ahead and finish up the last 3": the crop
// jacket, the Star Knight, then this.)
//
// HOW IT IS MADE:
//   1. THE CATSUIT, BAKED: the builder's own drawn catsuit (catsuit.ts) in navy,
//      its collar a turtleneck up her neck; the gap the builder leaves under a
//      high neck filled in the same navy.
//   2. THE RED AND GOLD ON HER SIDES, ARMS AND LEGS, PAINTED BY CODE (below):
//      a red panel down each side of her trunk, from over her shoulder to her
//      hip, narrowing in at her waist, a gold line down its front edge; her upper
//      arms red; the front of each leg red from mid-thigh to under her knee, a gold
//      line along its top and a gold line down the front of her thigh to it.
//   3. HER EMBLEM, DRAWN LIVE (frontPanels.ts, the picture from
//      scripts/make_vanguard_stencil.py): OUR OWN EMBLEM, a winged V with a
//      diamond over its notch (his board's is a known hero's star, so not that).
//      (Gold lines on her front were tried and taken out: see the script.)
//   4. IN 3D (looks/gear.ts `vanguard`, suitGear.ts): silver shoulder plates and
//      silver wrist guards edged red, red fingerless gloves, a red collar edged
//      gold, silver knee guards edged gold, navy knee boots with small heels and
//      gold piping; a dark leather belt, one holster.
// Read off his board: every colour and size his to judge.
//
// THIN SHAPES AS EDGES OF WHOLE LAYERS (as the crop jacket learned, cropJacket.ts):
// a line a few millimetres wide painted as a stripe tears where her skin's points
// are sparse, so each gold line on her trunk and at her knees is where the GOLD
// layer (a panel grown by the line's width) shows past the RED layer over it
// (the same panel): two single edges, each drawn cleanly.
// ============================================================================
import type { HeroineLook } from '../heroineLook';
import { turnBetween, type LegPlace, type MaskPainter, type PaintSurface } from '../paintMask';
import { catsuitLook } from './catsuit';
import { RADIANS, any, through } from './suitShapes';

/** THE COLOURS (GAME TUNING, from his board). The 3D pieces and the front panels take the same (looks/gear.ts). */
export const VANGUARD_COLOURS = Object.freeze({
  /** the suit: a deep navy */
  navy: '#1d2848',
  /** the side panels, upper arms, knees, gloves */
  red: '#a51d2b',
  /** the lines and the emblem */
  gold: '#c9a24f',
  /** the armour */
  silver: '#bfc3cb',
});
const C = VANGUARD_COLOURS;

/** A colour in the builder's smooth Flat cloth (its White dyed), as the builder saves one. The game gives it its sheen. */
const flat = (tint: string) => ({ family: 'flat', colour: 0, tint }) as const;
/** A layer's cloth in one Flat colour. */
const clothIn = (tint: string) => ({ fabric: flat(tint), match: true, trim: flat(tint), stitch: 1, opacity: 1 });
/** How much of her shows through (his own layers' setting). */
const DETAIL = { mode: 'auto', material: null, override: { nipple: 0.45, navel: 0.8 } } as const;
/** A layer painted by code, in one colour. */
const coded = (tint: string) => ({ choice: clothIn(tint), detail: DETAIL, template: null, mask: '' });

// ============================================================================
// THE SHAPES (GAME TUNING). Up her trunk 0 her hip joints, 1 the base of her
// neck; down an arm 0 her shoulder, 1 her wrist; down a leg 0 her hip, about
// 0.47 her knee, 1 her ankle; round her in degrees (0 her front, 90 her side,
// 180 her back, both sides mirrored).
// ============================================================================
export const VANGUARD = Object.freeze({
  /** The side panel's front edge round her, up her trunk: beside her bust, in at her waist, out over her hip. */
  sideFront: through([[1.04, 64], [0.9, 72], [0.72, 70], [0.5, 61], [0.3, 63], [0.1, 69], [-0.12, 74]]),
  /** Its back edge: over the back of her shoulder, down behind her side. */
  sideBack: through([[1.04, 150], [0.9, 136], [0.6, 124], [0.2, 123], [-0.12, 121]]),
  /** The gold line down its front edge: how wide (leg lengths: 0.009 is about 7 mm), and from where to where up her. */
  goldLine: 0.009, goldFrom: 0.02, goldTo: 0.86,
  /** Her upper arm red from her shoulder to just above her elbow, all round but its inner side (degrees). */
  armTo: 0.46, armInnerFrom: -20, armInnerTo: -150,
  /** The red over the front of each leg: from mid-thigh to under her knee, this far round each side of her front. */
  kneeFrom: 0.31, kneeTo: 0.53, kneeHalf: 105,
  /** The gold line down the front of her thigh to the red (degrees round her leg, + her outer side), and its half-width (leg lengths). */
  thighLine: through([[0.03, 70], [0.15, 52], [0.31, 34]]), thighFrom: 0.03, thighHalf: 0.0045,
});
const V = VANGUARD;

/** One layer from a rule for each part of her: arm (to her wrist), trunk (arm skin by it measured as trunk), leg. */
function layer(parts: {
  arm?: (p: LegPlace) => number;
  trunk?: (p: LegPlace) => number;
  leg?: (p: LegPlace) => number;
}): MaskPainter {
  return (surface: PaintSurface): Float32Array => {
    const inside = new Float32Array(surface.count).fill(-1);
    const place: LegPlace = { along: 0, turn: 0, radius: 0 };
    for (let v = 0; v < surface.count; v++) {
      let best = -1;
      // (her arm first: its skin up by her shoulder is her sleeve's, whatever her trunk would say of it)
      if (surface.armPlace(v, place)) best = parts.arm && place.along < 1 ? parts.arm(place) : -1;
      else {
        if (parts.trunk && surface.trunkPlace(v, place, true)) best = Math.max(best, parts.trunk(place));
        if (parts.leg && surface.legPlace(v, place)) best = Math.max(best, parts.leg(place));
      }
      inside[v] = best;
    }
    return inside;
  };
}

/** How far a place is round from a turn to another (degrees) as a length on her (leg lengths). */
const round = (p: LegPlace, degrees: number): number => degrees * RADIANS * p.radius;
/** Between `from` and `to` along. */
const between = (p: LegPlace, from: number, to: number, scale = 0.7): number => Math.min(p.along - from, to - p.along) * scale;

/** The side panel, its front edge moved forward by `grow` (leg lengths): how far inside it a place is. */
const sidePanel = (p: LegPlace, grow: number): number => Math.min(
  round(p, turnBetween(p.turn, V.sideFront(p.along))) + grow,
  round(p, turnBetween(V.sideBack(p.along), p.turn)),
);
/** The red over the front of a leg, its top moved up by `grow`. */
const kneeRed = (p: LegPlace, grow: number): number => Math.min(
  round(p, V.kneeHalf - Math.abs(p.turn)),
  (p.along - V.kneeFrom + grow) * 0.6,
  (V.kneeTo - p.along) * 0.6,
);
/** Her upper arm's red: down to its end, and all round but its inner side. */
const upperArm = (p: LegPlace): number => Math.min(
  (V.armTo - p.along) * 0.6,
  // (outside the inner side: from `armInnerFrom` round the back to `armInnerTo`, a place is not red)
  -Math.min(round(p, turnBetween(V.armInnerFrom, p.turn)), round(p, turnBetween(p.turn, V.armInnerTo))),
);

/** 2. GOLD: the side panels grown by a line's width at their front (from its line's foot to its top), the front of each
 *  leg grown up by a line's width, and the line down the front of each thigh. */
export const paintGold = layer({
  trunk: (p) => Math.min(sidePanel(p, V.goldLine), between(p, V.goldFrom, V.goldTo)),
  leg: (p) => any(
    kneeRed(p, V.goldLine),
    Math.min(V.thighHalf - round(p, Math.abs(turnBetween(p.turn, V.thighLine(p.along)))), between(p, V.thighFrom, V.kneeFrom, 0.6)),
  ),
});

/** 4. RED: the side panels, her upper arms, the front of each leg (over the gold, all but its lines). */
export const paintRed = layer({
  trunk: (p) => sidePanel(p, 0),
  arm: upperArm,
  leg: (p) => kneeRed(p, 0),
});

const BASE = catsuitLook({
  colour: C.navy,
  neck: { neckFront: 1.06, neckShape: 'crew', neckWide: 1, cutout: null },
});
const BASE_LAYERS = (BASE.clothes as { layers: readonly unknown[] }).layers;

/** THE VANGUARD: the builder's drawn catsuit in navy, the red and gold painted over it (her emblem is the game's). */
export const VANGUARD_LOOK: HeroineLook = {
  ...BASE,
  clothes: {
    ...(BASE.clothes as object),
    // 1 the catsuit, 2 gold, 3 the gap under the high neck filled, 4 red
    layers: [BASE_LAYERS[0], coded(C.gold), BASE_LAYERS[2], coded(C.red)],
  },
  maskPainters: [null, paintGold, BASE.maskPainters![2], paintRed],
};
