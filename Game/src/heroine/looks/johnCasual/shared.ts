// ============================================================================
// johnCasual/shared.ts -- WHAT JOHN'S SIX CASUAL OUTFITS (J1-J6) ARE MADE OF.
//
// Joshua, 2026-12-16: "Can you next, start on the remaining outfits for John?
// Grab the latest CCBS update as it has the painted hems for shirts". The board:
// ChatGPT's "JOHN - CASUAL OPTIONS", docs/reference/outfits/mary-john-casual-
// options-m1-m6-j1-j6.jpg (its bottom row):
//   J1  TECH TEE & UTILITY PANTS  j1.ts
//   J2  TRAINING TANK SET         j2.ts
//   J3  ZIP TOP & CARGO PANTS     j3.ts
//   J4  UTILITY ROMPER            j4.ts
//   J5  CASUAL JACKET SET         j5.ts
//   J6  FIELD CASUAL              j6.ts
//
// EACH IS A CCBS SAVE'S CLOTHES, made here: his body and head (john.ts), the
// builder's own painted pieces (its templates: his compression tights, its
// tees, tank, henley, polo, catsuit...), their fabrics, and every stripe,
// panel, ring and pocket one of THE BUILDER'S ACCENTS (builder v0.9.94, Char_B
// sarahlab/accents.ts), drawn by the builder for each pixel inside the piece's
// own cloth and baked. A save of them opens in the builder as they are. A
// painted shirt's hem is the builder's (v0.9.95: level, with its stitched
// band; bakeLook.ts keeps it, its live 3D band left out).
//
// THE LAYERS, from the skin out (`johnCasualLook`):
//   1  the BOTTOM: his pants or shorts
//   2  the gap the builder's drawn tops leave at his chest, FILLED in the top's
//      own fabric (catsuit.ts `fillCleavage`, painted by code), UNDER the top,
//      so the top's accents are never covered (his own shirt, john.ts, fills
//      it over the shirt: it has no accents)
//   3  the TOP
//   4-6 more pieces, if an outfit wants them (a jacket over the tee: J5)
// His belt, holsters, guns, boots and the A.R.C.H. emblem are the game's
// (looks/gear.ts, from each outfit's jN-gear.ts, kept apart so the fast heroine
// never loads the builder's code to read them).
//
// The measures (accents.ts's header): `along` up his TRUNK (0 his hip joints, 1
// the base of his neck), down his LEG (0 the hip joint, about 0.47 the knee, 1
// the ankle) or ARM (0 the shoulder joint, 1 the wrist); `around` in degrees
// round the part (0 its front, 90 its outer side, 180 its back), the same on
// both sides; widths in centimetres. A template's own lines (hems, necks,
// sleeves) are shares of his trunk, legs and arms as the builder counts them.
// All of it GAME TUNING, judged against the board.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import type { Accent, Finish } from '@charb/sarahlab/accents';
import type { MaskPainter } from '../../paintMask';
import { fillCleavage, template } from '../catsuit';
import { accent } from '../johnCatsuits';
import { JOHN_LOOK } from '../john';

export { accent, template };
export type { Accent, Finish };

/** A fabric as the builder saves one: a family dyed a colour ('athletic' his tights' knit, 'jersey' a tee's, 'flat' a smooth Flat cloth...). */
export interface Fabric { readonly family: string; readonly colour: number; readonly tint: string }
export const fabric = (family: string, tint: string): Fabric => ({ family, colour: 0, tint });

/** How much shows through (his own numbers: john.ts). */
const DETAIL = { mode: 'auto', material: null, override: { nipple: 0.45, navel: 0.8 } } as const;

/** One painted piece: its fabric, its edging (null: the fabric's own), the builder's template, its accents and finish. */
export interface Piece {
  readonly fabric: Fabric;
  readonly trim?: Fabric | null;
  /** The builder's template; null: a layer PAINTED BY CODE, its shape a mask painter's (the look's `maskPainters`). */
  readonly template: ReturnType<typeof template> | null;
  readonly accents?: readonly Accent[];
  readonly finish?: Finish;
}

/** A piece as a save's paint layer. */
export const layerOf = (p: Piece) => ({
  choice: {
    fabric: p.fabric, match: !p.trim, trim: p.trim ?? null, stitch: 1, opacity: null,
    ...(p.finish ? { finish: p.finish } : {}), ...(p.accents?.length ? { accents: p.accents } : {}),
  },
  detail: DETAIL, template: p.template, mask: '',
});

/**
 * HIS PANTS: the builder's compression tights at his own low rise (its MALE_RISE, as his own tights are, john.ts), to his
 * ankles. (The builder has no loose trousers: the board's cargo pants are these, with pockets and knee pads as accents.)
 */
export const tights = (change: Record<string, unknown> = {}) =>
  template('tightsMale', { riseFront: 0.1, riseSide: 0.14, riseBack: 0.18, legEnd: 1, lowBand: { waist: 0.035, leg: 0.01 }, ...change });

/** A tee's own lines on him (his own shirt's, john.ts): its hem a little under his hip joints, a crew neck, a painted shirt's length. */
export const SHIRT = Object.freeze({ hemFront: -0.1, hemBack: -0.1, neckFront: 0.966, neckBack: 0.97, length: 0 });

/**
 * The chest's gap filled under a top: up to its neckline in front, from `from` up his trunk, `half` degrees either side of
 * his front. `armpits`: his armpits filled too (`armpitFill`).
 */
export interface Fill { readonly neckFront: number; readonly from?: number; readonly half?: number; readonly armpits?: boolean }

/**
 * HIS ARMPITS FILLED UNDER A TOP (2026-12-16; the specks under his arms in his drawn tees, J1 and J3): a drawn top's sleeve
 * ends on his arm's skin and its body on his trunk's, and in the fold of his armpit, where his triangles hold some of
 * each, a few gaps of his skin showed along the sleeve's foot. Under the top, the skin round his arm's root -- where his
 * arm carries some of it but not most (paintMask.ts `armShare`, smooth through his armpit) -- is painted in the top's
 * fabric, so a gap there shows the shirt. Elsewhere the top covers it: it never shows past the top's own edges.
 */
export const armpitFill: MaskPainter = (surface) => {
  const inside = new Float32Array(surface.count).fill(-1);
  const place = { along: 0, turn: 0, radius: 0 };
  for (let v = 0; v < surface.count; v++) {
    // (never down his arm past the top of its sleeve: his arm's own skin only near its joint)
    if (surface.armPlace(v, place) && place.along > ARMPIT_FILL.down) continue;
    if (!surface.trunkPlace(v, place, true)) continue;
    const share = surface.armShare(v);
    // (a share's worth about 0.08 leg lengths of his skin round his arm's root, as Breezy's armhole)
    inside[v] = Math.min(ARMPIT_FILL.most - share, share - ARMPIT_FILL.least) * 0.08;
  }
  return inside;
};
/**
 * The armpit fill's reach: from where his arm carries this little of his skin to where it carries this much, and no
 * further down his arm than `down` (shoulder to wrist 1; a short sleeve ends about a third of the way).
 */
export const ARMPIT_FILL = Object.freeze({ least: 0.04, most: 0.85, down: 0.2 });

/** Two painters' shapes together: inside either. */
const either = (a: MaskPainter, b: MaskPainter): MaskPainter => (surface) => {
  const x = a(surface), y = b(surface);
  for (let v = 0; v < x.length; v++) x[v] = Math.max(x[v], y[v]);
  return x;
};

/**
 * JOHN IN A CASUAL OUTFIT: his body and head, `bottom` on layer 1 (none under a one-piece), the chest's gap filled in the top's fabric on layer 2
 * (none for a top with a low neck, `fill: null`), `top` on layer 3 and `over` on the layers above (a jacket). `palette`:
 * the accent colour a palette changes (looks/palettes.ts), the colour of its main trim, or none.
 */
export function johnCasualLook(o: { bottom: Piece | null; top: Piece; over?: readonly Piece[]; fill?: Fill | null; palette?: string | null; liveHem?: boolean }): HeroineLook {
  const fill = o.fill === undefined ? { neckFront: SHIRT.neckFront } : o.fill;
  const over = o.over ?? [];
  if (over.length > 3) throw new Error('[johnCasual] at most three pieces over the top');
  return {
    ...JOHN_LOOK,
    clothes: {
      ...(JOHN_LOOK.clothes as object),
      // (the outfit's NAME stays his own: one the builder does not know makes it put its default clothes on)
      // (his boots are the game's: looks/gear.ts)
      shoes: 'none',
      detail: { nipple: null, navel: null },
      layers: [
        o.bottom ? layerOf(o.bottom) : null,
        fill ? { choice: { fabric: o.top.fabric, match: true, trim: null, stitch: 1, opacity: null }, detail: DETAIL, template: null, mask: '' } : null,
        layerOf(o.top),
        ...over.map(layerOf),
        ...Array.from({ length: 3 - over.length }, () => null),
      ],
    },
    maskPainters: [null, fill ? (fill.armpits ? either(fillCleavage(fill.neckFront, fill.from ?? 0.5, fill.half ?? 70), armpitFill) : fillCleavage(fill.neckFront, fill.from ?? 0.5, fill.half ?? 70)) : null, null],
    noCleavageBridge: true,
    // (the room's unnamed sheet over the crotch, in the skin's colour, is left out: heroineLook.ts)
    onlyNamedPieces: true,
    ...(o.palette ? { palette: { accent: o.palette } } : {}),
    // (his shirt's hem drawn live, as builder v0.9.95 draws it: liveHem.ts; not on a one-piece, J4)
    liveHem: o.liveHem ?? true,
  };
}
