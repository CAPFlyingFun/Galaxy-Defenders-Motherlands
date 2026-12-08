// ============================================================================
// breezy.ts -- BREEZY: the latched bikini harness and thigh boots (Joshua's
// outfit design 3, docs/reference/outfits/03-harness-thigh-boots.png).
//
// (Joshua, 2026-12-08: the builder's agent began her in the builder and was
// handed off -- "let me have the GDM agent do it instead for the game like the
// other outfits"; "build them here (B)... this is more game specific".)
//
// HIS OWN START (his export of 2026-12-04, made in builder v0.9.93,
// docs/reference/characters/character-breezy-2026-12-04.json: "I got closer to
// the outfit myself and did belly 100%"): paint alone, in his athletic knit,
// medium gray (#605f68) --
//   layer 1  the ATHLETIC BIKINI BOTTOM
//   layer 2  the CROP TOP drawn as a crop tee: scoop neck at 1, HEM / BELLY 0.63
//            in front and 0.59 behind, SLEEVE at its least (-0.05)
//   layer 3  THIGH-HIGH STOCKINGS, LEG TOP 0.21, over her feet
// and the builder's sneakers.
//
// What his version still lacks against his reference, in his words
// (2026-12-04 and 2026-12-08): "the side straps", "the leggings slant", "the
// edges around the arms" ("make sure straight down and straight out (90°) looks
// good and doesn't show ragged edges"), the crop top's hem curving up toward the
// middle of her bust, "and colors/textures".
//
// On his plain catsuit export's body (Mary's: shadowSuit.ts `EXPORT_BODY`), worn
// as Mary (her head: looks/index.ts), baked at 10 % like every look.
// ============================================================================
import type { HeroineLook } from '../heroineLook';
import { plate, type LegPlace, type MaskPainter, type PaintSurface } from '../paintMask';
import { band, smooth, through } from './suitShapes';
import { EXPORT_BODY } from './shadowSuit';

/** His export's `clothes`, exactly as saved (Breezy, 2026-12-04T07:10:42.539Z). */
export const BREEZY_EXPORT = {"outfit":"none","shirtLength":0,"layers":[{"choice":{"fabric":{"family":"athletic","colour":2},"match":true,"trim":null,"stitch":1,"opacity":null},"detail":{"mode":"auto","material":null,"override":{"nipple":0.45,"navel":0.8}},"template":{"id":"athleticBottom","params":{"riseFront":-9,"riseSide":-9,"riseBack":-9,"riseFrontWidth":1,"legStart":0,"legEnd":0,"feet":false,"hemFront":null,"hemBack":null,"neckFront":null,"neckBack":null,"sleeve":-1,"topFront":null,"topBack":null,"topSide":null,"strap":0,"strapIn":0,"armhole":null,"neckStyle":"crew","legCut":null,"length":null,"outline":"athleticBottom","outlineLine":"fill"}},"mask":""},{"choice":{"fabric":{"family":"athletic","colour":2},"match":true,"trim":null,"stitch":1,"opacity":null},"detail":{"mode":"auto","material":null,"override":{"nipple":0.45,"navel":0.8}},"template":{"id":"crop","params":{"riseFront":null,"riseSide":null,"riseBack":null,"riseFrontWidth":1,"legStart":0,"legEnd":0,"feet":false,"hemFront":0.63,"hemBack":0.59,"neckFront":1,"neckBack":0.97,"sleeve":-0.05,"topFront":null,"topBack":null,"topSide":null,"strap":0,"strapIn":0,"armhole":null,"neckStyle":"scoop","legCut":null,"length":null,"top":"cropTee"}},"mask":""},{"choice":{"fabric":{"family":"athletic","colour":2},"match":true,"trim":null,"stitch":1,"opacity":null},"detail":{"mode":"auto","material":null,"override":{"nipple":0.45,"navel":0.8}},"template":{"id":"stockings","params":{"riseFront":-9,"riseSide":-9,"riseBack":-9,"riseFrontWidth":1,"legStart":0.21,"legEnd":1,"feet":true,"hemFront":null,"hemBack":null,"neckFront":null,"neckBack":null,"sleeve":-1,"topFront":null,"topBack":null,"topSide":null,"strap":0,"strapIn":0,"armhole":null,"neckStyle":"crew","legCut":null,"length":null,"lowBand":{"top":0.045}}},"mask":""},null,null,null],"garments":{},"detail":{"nipple":null,"navel":null},"shoes":"sneakers"} as const;

const [BIKINI, SAVED_CROP, STOCKINGS] = BREEZY_EXPORT.layers;

// ============================================================================
// HER COLOURS, from his reference (03-latched-bikini-harness-and-thigh-boots):
// a slate NAVY suit (her top, bikini and boots) in a smooth satin cloth (the
// builder's Flat cloth, given a leather's sheen in the game: looks/gear.ts),
// SILVER cups and knee panels, a pale BLUE line down each boot, and MAROON
// shoulder plates (3D: looks/gear.ts). All GAME TUNING, read off his picture.
// ============================================================================
export const BREEZY_COLOURS = Object.freeze({
  navy: '#363b4f',
  silver: '#c3c1c9',
  piping: '#8fc4ff',
  maroon: '#7a2632',
});
/** A colour in the builder's smooth Flat cloth: its White dyed, as the builder saves one. */
const flat = (tint: string) => ({ family: 'flat', colour: 0, tint }) as const;
/** A layer's cloth in one Flat colour (his layers' own detail: how much of her shows through). */
const clothIn = (tint: string) => ({ fabric: flat(tint), match: true, trim: flat(tint), stitch: 1, opacity: 1 });
/** A layer painted by code, in one colour. */
const coded = (tint: string) => ({ choice: clothIn(tint), detail: SAVED_CROP!.detail, template: null, mask: '' });

// ============================================================================
// THE CROP TOP, PAINTED BY CODE. Baked from his save, the builder's crop at its
// shortest sleeve came out ragged over her shoulders and in her armpits (its
// sleeve's end is worked out from her arm's skin and her trunk's in turn, and
// the row of triangles joining the two mixes them), and its strip across her
// cleavage drew a hole in it: pictured 2026-12-08. So the top is one painted
// layer of his own fabric, every edge of it drawn by these numbers:
//   * ITS HEM, his HEM / BELLY (0.63 in front, 0.59 behind: up her trunk, 0 her
//     hip joints, 1 the base of her neck), rising in front to an ARCH under the
//     middle of her bust, as his reference's and most crop tops' and bras' do
//     (Joshua, 2026-12-04: "the bottom of like a bra or crop top isn't a straight
//     line and kind of curves around the belly upwards towards the middle of the
//     breasts");
//   * ITS ARMHOLES, where her arm carries half of her skin (paintMask.ts
//     `armShare`): that share changes smoothly round her arm's root, over her
//     shoulder and through her armpit alike, so the edge has no teeth with her
//     arms down or straight out (Joshua: "make sure straight down and straight
//     out (90°) looks good and doesn't show ragged edges");
//   * ITS COLLAR, a little way up her neck, as his reference's.
// All GAME TUNING, judged against his reference and pictured.
// ============================================================================
export const CROP = Object.freeze({
  /** Its hem up her trunk: in front (her sides and under her breasts) and behind (his: 0.63 and 0.59; in front 0.55,
   *  clear under the fold under her breasts: at 0.63 and at 0.6 it ran along the fold, partly on the underside of her
   *  breasts and partly on her ribs, and came out toothed, pictured 2026-12-08). */
  hemFront: 0.6, hemBack: 0.59,
  /** The arch: its top under the middle of her bust, and how far round her it reaches either side of her middle (degrees). */
  archTop: 0.66, archHalf: 30,
  /** The armhole's edge: where her arm carries this share of her skin (more: a smaller armhole). */
  armEdge: 0.5,
  /** Its collar's top up her neck (0 its base, 1 the top of her head). */
  collar: 0.2,
});

/** Its hem up her trunk at `turn` degrees round her (0 her front's middle, 180 her back). */
export function cropHem(turn: number): number {
  const t = Math.abs(turn);
  const level = CROP.hemFront + (CROP.hemBack - CROP.hemFront) * smooth(60, 150, t);
  // (a smooth bell: round at its top, easing into the level hem at its sides)
  const bell = t < CROP.archHalf ? 0.5 + 0.5 * Math.cos((Math.PI * t) / CROP.archHalf) : 0;
  return level + (CROP.archTop - CROP.hemFront) * bell;
}

/** THE CROP TOP: how far inside it each point of her is (leg lengths; minus outside). */
export const paintCrop: MaskPainter = (surface: PaintSurface): Float32Array => {
  const inside = new Float32Array(surface.count).fill(-1);
  const place: LegPlace = { along: 0, turn: 0, radius: 0 };
  for (let v = 0; v < surface.count; v++) {
    // (her armhole: her arm's share of the point, a share of about 0.08 leg lengths' worth of her skin round its root)
    const armhole = (CROP.armEdge - surface.armShare(v)) * 0.08;
    if (surface.trunkPlace(v, place, true)) {
      // (her trunk -- and her arm's skin up by it, which its armhole takes off -- above its hem; a share of her trunk
      //  is about 0.7 leg lengths)
      inside[v] = Math.min((place.along - cropHem(place.turn)) * 0.7, armhole);
    } else if (surface.neckPlace(v, place)) {
      inside[v] = Math.min((CROP.collar - place.along) * 0.35, armhole);
    }
  }
  return inside;
};

// ============================================================================
// THE STOCKINGS' SLANTED TOPS. His reference's thigh boots are cut on a slant
// (Joshua, 2026-12-04: "in the reference the leggings slant"): high on the
// outside of her thigh, low on the inside. The builder's stockings have one
// level LEG TOP, so the top of each stocking is painted by code in his fabric,
// down past her knee, over the builder's stockings (now started lower, under
// it, so they still cover her shins and feet as his did).
//   THE SLANT is the builder's agent's own numbers (its LEG_SLANT, 2026-12-08):
//   from his LEG TOP, 0.1 of her leg higher on the outside, 0.04 lower in
//   front, 0.12 lower on the inside, 0.06 higher behind; between them a smooth
//   curve round her leg (fitted to those four).
// ============================================================================
export const STOCKING = Object.freeze({
  /** His LEG TOP: how far down her leg (0 her hip joint, 1 her ankle) the middle of the slant is. */
  legTop: 0.21,
  /** The slant round her leg: the top is at legTop + front cos + side sin + twice cos(2 turn) (turn + her outer side). */
  front: 0.05, side: -0.11, twice: -0.01,
  /** How far down her leg the painted part reaches: well past her knee, over the builder's stockings. */
  down: 0.62,
  /** Where the builder's own stockings start (his LEG TOP lowered under the painted part, its top band off). */
  under: 0.5,
});

/** The stocking's top, down her leg, at `turn` degrees round it (0 its front, +90 its outer side). */
export function stockingTop(turn: number): number {
  const a = (turn * Math.PI) / 180;
  return STOCKING.legTop + STOCKING.front * Math.cos(a) + STOCKING.side * Math.sin(a) + STOCKING.twice * Math.cos(2 * a);
}

/** THE STOCKINGS' TOPS: how far inside them each point of her leg is (leg lengths; minus outside). */
export const paintStockingTops: MaskPainter = (surface: PaintSurface): Float32Array => {
  const inside = new Float32Array(surface.count).fill(-1);
  const place: LegPlace = { along: 0, turn: 0, radius: 0 };
  for (let v = 0; v < surface.count; v++) {
    if (!surface.legPlace(v, place)) continue;
    inside[v] = Math.min(place.along - stockingTop(place.turn), STOCKING.down - place.along);
  }
  return inside;
};

// ============================================================================
// THE SILVER: A CUP OVER EACH BREAST (his reference's top: silver cups in a
// navy top, a navy V between them and a navy band under them), and a PANEL
// OVER EACH KNEE of her boots.
// ============================================================================
export const CUPS = Object.freeze({
  /** How far round each breast's tip a cup reaches (leg lengths: 0.11 is about 8.5 cm), and how much taller it is than wide. */
  radius: 0.11, tall: 1.0,
  /** The navy V between them: no cup nearer her front's middle than this (degrees round her). */
  middle: 7,
  /** The navy band under them: no cup nearer the top's hem than this (shares of her trunk: 0.03 is about 1.7 cm). */
  overHem: 0.03,
  /** Where each breast's tip is looked for: up her trunk, and round her (degrees from her front). */
  tipFrom: 0.6, tipTo: 0.9, tipTurnFrom: 6, tipTurnTo: 70,
});
export const KNEE_PANEL = Object.freeze({
  /** Down her leg from a little over her knee to a little under it (shares of her leg, from her knee), its widths round her leg (degrees each side) and corners. */
  above: 0.07, below: 0.09, widthTop: 42, widthBottom: 30, corner: 0.025,
});

/** THE SILVER: her cups and her knee panels (leg lengths inside; minus outside). */
export const paintSilver: MaskPainter = (surface: PaintSurface): Float32Array => {
  const inside = new Float32Array(surface.count).fill(-1);
  const place: LegPlace = { along: 0, turn: 0, radius: 0 }, at = { x: 0, y: 0, z: 0 };
  // each breast's tip: the furthest forward of her chest's points on that side
  const tip = [{ x: 0, y: 0, z: -Infinity }, { x: 0, y: 0, z: -Infinity }];
  for (let v = 0; v < surface.count; v++) {
    if (!surface.trunkPlace(v, place) || place.along < CUPS.tipFrom || place.along > CUPS.tipTo) continue;
    if (place.turn < CUPS.tipTurnFrom || place.turn > CUPS.tipTurnTo) continue;
    surface.position(v, at);
    const t = tip[at.x >= 0 ? 0 : 1];
    if (at.z > t.z) { t.x = at.x; t.y = at.y; t.z = at.z; }
  }
  const unit = surface.legLength;
  for (let v = 0; v < surface.count; v++) {
    if (surface.trunkPlace(v, place)) {
      surface.position(v, at);
      const t = tip[at.x >= 0 ? 0 : 1];
      if (!Number.isFinite(t.z)) continue;
      // (round its tip: straight-line distance, its height counted `tall` times less)
      const d = Math.hypot(at.x - t.x, (at.y - t.y) / CUPS.tall, at.z - t.z) / unit;
      const middle = (place.turn - CUPS.middle) * (Math.PI / 180) * place.radius;
      inside[v] = Math.min(CUPS.radius - d, middle, (place.along - cropHem(place.turn) - CUPS.overHem) * 0.7);
    } else if (surface.legPlace(v, place)) {
      inside[v] = plate(place, {
        from: surface.knee - KNEE_PANEL.above, to: surface.knee + KNEE_PANEL.below, centre: 0,
        widthTop: KNEE_PANEL.widthTop, widthBottom: KNEE_PANEL.widthBottom, corner: KNEE_PANEL.corner,
      });
    }
  }
  return inside;
};

// ============================================================================
// THE PALE BLUE LINE down each boot, as his reference's: from the boot's top
// on the front of her thigh, curving out past her knee and down the outside
// front of her shin.
// ============================================================================
export const BOOT_LINE = Object.freeze({
  /** Half its width (leg lengths: 0.004 is about 3 mm). */
  half: 0.004,
  /** Round her leg (degrees from its front, + its outer side) down it: [along her leg, turn]. */
  path: [[0.18, 20], [0.4, 48], [0.55, 52], [0.95, 38]] as readonly (readonly [number, number])[],
  /** Its bottom end, down her leg. */
  to: 0.95,
});
const BOOT_LINE_PATH = through(BOOT_LINE.path);

/** THE PALE BLUE LINE down each boot (leg lengths inside; minus outside). */
export const paintPiping: MaskPainter = (surface: PaintSurface): Float32Array => {
  const inside = new Float32Array(surface.count).fill(-1);
  const place: LegPlace = { along: 0, turn: 0, radius: 0 };
  for (let v = 0; v < surface.count; v++) {
    if (!surface.legPlace(v, place)) continue;
    // (from just under the boot's top where it runs, down to its foot)
    const from = stockingTop(BOOT_LINE_PATH(0.2)) + 0.02;
    inside[v] = band(place, { from, to: BOOT_LINE.to, path: BOOT_LINE_PATH, half: () => BOOT_LINE.half });
  }
  return inside;
};

/** BREEZY: his bikini and stockings as saved, and the crop top painted by code in his fabric. */
export const BREEZY_LOOK: HeroineLook = {
  name: 'Blaze',
  body: EXPORT_BODY,
  clothes: {
    ...BREEZY_EXPORT,
    // (her boots are the game's: looks/gear.ts)
    shoes: 'none',
    layers: [
      // his bikini, in the navy
      { ...BIKINI!, choice: clothIn(BREEZY_COLOURS.navy) },
      coded(BREEZY_COLOURS.navy),
      // (his stockings, started under the painted tops, their top band left off: the painted tops are the stockings' top)
      { ...STOCKINGS!, choice: clothIn(BREEZY_COLOURS.navy), template: { ...STOCKINGS!.template!, params: { ...STOCKINGS!.template!.params, legStart: STOCKING.under, lowBand: null } } },
      coded(BREEZY_COLOURS.navy),
      coded(BREEZY_COLOURS.silver),
      coded(BREEZY_COLOURS.piping),
    ],
  },
  // (her side straps are the game's, 3D: looks/gear.ts, beltGear.ts `SIDE_STRAP`)
  maskPainters: [null, paintCrop, null, paintStockingTops, paintSilver, paintPiping],
  // (the builder's strip over her cleavage is left out: her top covers it)
  noCleavageBridge: true,
};
