// ============================================================================
// cropJacket.ts -- THE CRIMSON CROP JACKET (Joshua's outfit design 1,
// docs/reference/outfits/01-crop-jacket-red-black.png).
//
// (Joshua, 2026-12-08: "Let's go ahead and finish up the last 3", the crop
// jacket first, then the Star Knight and the Vanguard of his four-looks board.)
//
// HIS REFERENCE: a long-sleeved crimson crop jacket ending just under her bust,
// with a zip and a stand-up collar, charcoal side panels and sleeve undersides,
// glowing white lines down its front, back and sleeves; her belly bare; low-rise
// charcoal leggings slung under her belly with a broad crimson stripe down the
// outside of each leg and silver piping; a crimson belt slung on her hips with a
// silver buckle; silver shoulder plates and wrist cuffs, fingerless gloves; and
// heeled crimson boots to mid-calf.
//
// HOW IT IS MADE:
//   paint layer 1  THE LEGGINGS: the builder's under-belly leggings exactly as
//                  Joshua set them for M5 (casualSets.ts), in charcoal: their top
//                  slides down under her belly as it grows, as M5's do (the game
//                  draws their top live: liveWaist.ts, UNDER_BELLY_WAIST).
//   paint layers 2-6  THE JACKET AND THE LEGGINGS' STRIPES, PAINTED BY CODE
//                  (paintMask.ts), as Breezy's crop top is: every edge drawn by the
//                  numbers below, on her own trunk, arms, neck and legs: crimson
//                  (the jacket, the leggings' stripes), charcoal (its side panels,
//                  sleeve undersides and hem band), pale blue-white (the glowing
//                  lines: paint, the game has no glowing paint; its 3D gear glows),
//                  crimson again, silver (the zip, the collar's edge, a strap on
//                  each upper arm, the leggings' piping). Why in that order: THIN
//                  SHAPES AS EDGES OF WHOLE LAYERS, below.
//   IN 3D (looks/gear.ts `cropJacket`, suitGear.ts, beltGear.ts): the belt, silver
//   shoulder plates and cuffs, charcoal fingerless gloves, heeled crimson boots.
//
// The measures (paintMask.ts, suitShapes.ts): `along` up her TRUNK (0 her hip
// joints, 1 the base of her neck), down her LEG (0 the hip joint, about 0.47 the
// knee, 1 the ankle), down her ARM (0 the shoulder joint, 1 the wrist) or up her
// NECK (0 its base, 1 the top of her head); `turn` degrees round her (trunk: 0
// her front, 90 her side, 180 her back, both sides alike; arm and leg: 0 the
// front, +90 the OUTER side, 180 the back, -90 the inner side); sizes in leg
// lengths (0.01 is about 8 mm). Every number is GAME TUNING, read off his
// reference and pictured.
// ============================================================================
import type { HeroineLook } from '../heroineLook';
import { bakedWaist, type LiveWaist } from '../liveWaist';
import { turnBetween, type LegPlace, type MaskPainter, type PaintSurface } from '../paintMask';
import { RADIANS, any, through, LEG_PATH } from './suitShapes';
import { CASUAL_EXPORTS, UNDER_BELLY_WAIST } from './casualSets';
import { EXPORT_BODY } from './shadowSuit';

/** THE COLOURS (GAME TUNING, read off his reference). The 3D pieces take the same (looks/gear.ts). */
export const CROP_JACKET_COLOURS = Object.freeze({
  crimson: '#5c1723',
  charcoal: '#2d2c32',
  silver: '#c2c1c8',
  glow: '#d6eeff',
});
const C = CROP_JACKET_COLOURS;

/** A colour in the builder's smooth Flat cloth (its White dyed), as the builder saves one. The game gives it its sheen. */
const flat = (tint: string) => ({ family: 'flat', colour: 0, tint }) as const;
/** A layer's cloth in one Flat colour. */
const clothIn = (tint: string) => ({ fabric: flat(tint), match: true, trim: flat(tint), stitch: 1, opacity: 1 });
/** How much of her shows through (his own layers' setting). */
const DETAIL = { mode: 'auto', material: null, override: { nipple: 0.45, navel: 0.8 } } as const;
/** A layer painted by code, in one colour. */
const coded = (tint: string) => ({ choice: clothIn(tint), detail: DETAIL, template: null, mask: '' });

// ============================================================================
// THE JACKET'S SHAPE.
// ============================================================================
export const JACKET = Object.freeze({
  /** Its hem up her trunk: level just under her bust, rising a little under the middle of it (as Breezy's crop top's). */
  hem: 0.6, archTop: 0.64, archHalf: 26,
  /** Its charcoal hem band (shares of her trunk: 0.032 is about 1.8 cm), and the light line along its top (the glow
   *  layer showing over it: see THIN LINES). */
  hemBand: 0.032, hemLine: 0.012,
  /** Its sleeves end at her wrists (her gloves and cuffs go over the join). */
  wrist: 0.975,
  /** Its stand-up collar's top up her neck. */
  collar: 0.22,
  /** Half the zip's width (leg lengths: 0.0045 is about 3.5 mm; at 2 mm it came out in dashes, her skin's points too few). */
  zip: 0.0045,
  /** Its charcoal side panels reach up to her armpit. */
  sideTop: 0.88,
  /** The sleeves: crimson round their outer side and back (degrees), charcoal under; crimson all round near her shoulder. */
  sleeveFrom: 40, sleeveTo: 165, sleeveCharcoalFrom: 0.18,
});

/**
 * ITS HEM BAND IN FRONT IS DRAWN LIVE (Joshua, 2026-12-08, his circled pictures: "check under the breasts on these
 * images... it gets off with a larger belly"). A painted edge is only as fine as her skin's points, and over a big belly
 * her skin under her bust is stretched, its points far apart: the band's painted bottom edge broke into teeth of
 * charcoal and skin. So in front the game draws the band and its glowing line from a picture (looks/gear.ts
 * `cropJacket.clothShine.frontPanels`, frontPanels.ts, made by scripts/make_crop_jacket_stencil.py), clean at any belly,
 * where the painted ones were at 10 %, laid on her shape as it is NOW in front (a level cut across her) and riding her
 * skin round her side, where this raise eases out (frontPanels.ts `nowWithin`: there the band and the paint stay
 * together; laid on her shape now there too, the paint's lit edge showed under the band at 200 %). Here the jacket's
 * own painted edge is RAISED three quarters of the way up that band, so as her skin moves under
 * the band with her belly (measured at 200 %: down 0.3-0.5 cm just over the hem, each point up to 0.4 cm more off its
 * neighbours) its teeth stay under it; and below it is her skin.
 * Full in front and round to `full` degrees, eased out by `none`, where the drawn band fades out as her side turns away
 * from the front (it is a picture seen from her front: frontPanels.ts).
 */
export const FRONT_LIFT = Object.freeze({ by: JACKET.hemBand * 0.75, full: 70, none: 84 });
/** How far the jacket's painted edge is raised at `turn` degrees round her (shares of her trunk). */
export function frontLift(turn: number): number {
  const t = Math.min(1, Math.max(0, (Math.abs(turn) - FRONT_LIFT.full) / (FRONT_LIFT.none - FRONT_LIFT.full)));
  return FRONT_LIFT.by * (1 - t * t * (3 - 2 * t));
}

/** Its hem up her trunk at `turn` degrees round her. */
export function jacketHem(turn: number): number {
  const t = Math.abs(turn);
  const bell = t < JACKET.archHalf ? 0.5 + 0.5 * Math.cos((Math.PI * t) / JACKET.archHalf) : 0;
  return JACKET.hem + (JACKET.archTop - JACKET.hem) * bell;
}

/**
 * Its SEAMS (degrees round her, up her trunk): in front from the shoulder down the outer side of her bust and in under it
 * to the hem; behind from the back of her shoulder down beside her shoulder blade to the hem. Between them, under her arm,
 * the charcoal side panel; the glowing lines run along them.
 */
export const FRONT_SEAM = through([[0.6, 30], [0.66, 40], [0.74, 48], [0.84, 52], [0.94, 50], [1.0, 46]]);
export const BACK_SEAM = through([[0.6, 140], [0.75, 137], [0.88, 128], [0.97, 116]]);

// ============================================================================
// THE LEGGINGS' STRIPES.
// ============================================================================
export const LEGGINGS = Object.freeze({
  /** The crimson stripe down the outside of each leg: how far round it reaches each side of its middle (degrees), broad at her hip. */
  stripeHalf: through([[0.02, 40], [0.18, 30], [0.45, 24], [0.97, 20]]),
  stripeFrom: 0.02, stripeTo: 0.97,
  /** Silver piping: half its width (leg lengths: 0.0045 is about 3.5 mm; at 3 mm it came out in dashes). */
  piping: 0.0045,
  /** The silver curve down the front of her thigh, from beside the stripe to the inside of her knee, and on down her shin. */
  thighCurve: through([[0.06, 56], [0.25, 30], [0.45, -30]]), thighFrom: 0.06, thighTo: 0.45,
  shinCurve: through([[0.5, -34], [0.72, -14], [0.9, 8]]), shinFrom: 0.5, shinTo: 0.9,
  /** The glowing stretch of the thigh curve, high on the front of her thigh. */
  glowFrom: 0.15, glowTo: 0.26, glowHalf: 0.0045,
});

/** How far inside a band round `path(along)` degrees, `halfDeg` degrees each side, a place is (leg lengths). */
const within = (p: LegPlace, middle: number, halfDeg: number): number =>
  (halfDeg - Math.abs(turnBetween(p.turn, middle))) * RADIANS * p.radius;
/** A thin line `half` wide (leg lengths) round `turn` degrees. */
const line = (p: LegPlace, turn: number, half: number): number =>
  half - Math.abs(turnBetween(p.turn, turn)) * RADIANS * p.radius;
/** Between `from` and `to` along (shares of her trunk, about 0.7 leg lengths). */
const between = (p: LegPlace, from: number, to: number, scale = 0.7): number => Math.min(p.along - from, to - p.along) * scale;

/** The crimson stripe down the outside of a leg (leg lengths inside; minus outside). */
const legStripe = (p: LegPlace): number =>
  Math.min(within(p, LEG_PATH(p.along), LEGGINGS.stripeHalf(p.along)), between(p, LEGGINGS.stripeFrom, LEGGINGS.stripeTo, 0.6));
/** The silver piping on the leggings: the stripe's inner edge, and the curves down the front of the thigh and shin. */
const legPiping = (p: LegPlace): number => any(
  Math.min(line(p, LEG_PATH(p.along) - LEGGINGS.stripeHalf(p.along), LEGGINGS.piping), between(p, 0.04, LEGGINGS.stripeTo, 0.6)),
  Math.min(line(p, LEGGINGS.thighCurve(p.along), LEGGINGS.piping), between(p, LEGGINGS.thighFrom, LEGGINGS.thighTo, 0.6)),
  Math.min(line(p, LEGGINGS.shinCurve(p.along), LEGGINGS.piping), between(p, LEGGINGS.shinFrom, LEGGINGS.shinTo, 0.6)),
);
/** The glowing stretch high on the thigh curve. */
const legGlow = (p: LegPlace): number =>
  Math.min(line(p, LEGGINGS.thighCurve(p.along), LEGGINGS.glowHalf), between(p, LEGGINGS.glowFrom, LEGGINGS.glowTo, 0.6));

// ============================================================================
// THE PAINTED LAYERS. Each answers, for every point of her, how far inside its
// shapes the point is (leg lengths; minus outside).
// ============================================================================

/** One layer from a rule for each part of her: arm (to her wrist), trunk (arm skin by it measured as trunk), neck, leg. */
function layer(parts: {
  arm?: (p: LegPlace) => number;
  trunk?: (p: LegPlace) => number;
  neck?: (p: LegPlace) => number;
  leg?: (p: LegPlace) => number;
}): MaskPainter {
  return (surface: PaintSurface): Float32Array => {
    const inside = new Float32Array(surface.count).fill(-1);
    const place: LegPlace = { along: 0, turn: 0, radius: 0 };
    for (let v = 0; v < surface.count; v++) {
      let best = -1;
      // (her arm first: its skin up by her shoulder is her sleeve's, whatever her trunk would say of it)
      if (surface.armPlace(v, place)) best = parts.arm ? parts.arm(place) : -1;
      else {
        if (parts.trunk && surface.trunkPlace(v, place, true)) best = Math.max(best, parts.trunk(place));
        if (parts.neck && surface.neckPlace(v, place)) best = Math.max(best, parts.neck(place));
        if (parts.leg && surface.legPlace(v, place)) best = Math.max(best, parts.leg(place));
      }
      inside[v] = best;
    }
    return inside;
  };
}

/**
 * On her NECK only from just under its base up: the neck's measure reaches a hand's width down her chest (so a collar's
 * lower edge can be drawn smoothly), and taken there it painted her chest down to where that measure stops, a torn line
 * across her at the jacket's hem (the first bake, 2026-12-08). Below this her trunk's measure is the one.
 */
const onNeck = (p: LegPlace, value: number): number => Math.min(value, (p.along + 0.06) * 0.35);

/** Inside the jacket's body: above its hem. */
// (its painted edge: raised in front to the middle of the band drawn live there, `FRONT_LIFT`)
const body = (p: LegPlace): number => (p.along - jacketHem(p.turn) - frontLift(p.turn)) * 0.7;
/** Inside a sleeve: down to her wrist. */
const sleeve = (p: LegPlace): number => (JACKET.wrist - p.along) * 0.6;

/** 2. CRIMSON: the whole jacket, and the leggings' stripes. */
export const paintCrimson = layer({
  arm: sleeve,
  trunk: body,
  neck: (p) => onNeck(p, (JACKET.collar - p.along) * 0.35),
  leg: legStripe,
});

// THIN SHAPES AS EDGES OF WHOLE LAYERS. A painted shape is only as fine as her skin's points: drawn as a stripe (inside
// between two edges), a line a few millimetres wide, and even the 1.8 cm hem band, came out torn across her back, where
// her points are about a centimetre apart (the first bakes, 2026-12-08: the hem band's top, its silver line, the
// glowing seams). An edge on its own is drawn cleanly; so across her trunk every band and line is where one layer's
// single edge shows past the next's:
//   2 crimson   the whole jacket (its edge: the hem)
//   3 charcoal  the whole jacket's body again (the same edge), and the undersides of the sleeves
//   4 glow      above the hem band, outside the side panels (its edges: the band's top, the seams): so the charcoal
//               still shows in the side panels and the hem band
//   5 crimson   above the glowing line over the hem band, outside the side panels grown by a line's width (its edges:
//               that line's top, the seams a line's width out), and outside her shoulders above them grown the same
//               (`shoulder`, crimson under it): so the glow still shows as a line along the hem band, down each seam and
//               on up over her shoulder
//   6 silver    the zip, the collar's edge, the straps, the leggings' piping
// Her arms and legs, whose points lie closer, keep plain lines.

/** How wide the glowing lines along the side panels are (leg lengths: 0.009 is about 7 mm). */
const GLOW_LINE = 0.009;

/** How far round a sleeve's crimson outer band a place is (degrees: plus inside it, minus under the sleeve). */
const inSleeveBand = (p: LegPlace): number => Math.min(turnBetween(p.turn, JACKET.sleeveFrom), turnBetween(JACKET.sleeveTo, p.turn));
/** The charcoal under a sleeve (leg lengths inside; minus outside). */
const sleeveUnder = (p: LegPlace): number =>
  Math.min(-inSleeveBand(p) * RADIANS * p.radius, (p.along - JACKET.sleeveCharcoalFrom) * 0.6, sleeve(p));
/** The charcoal side panel under an arm, grown by `grow` across its two seams. */
const sidePanel = (p: LegPlace, grow: number): number => Math.min(
  turnBetween(p.turn, FRONT_SEAM(p.along)) * RADIANS * p.radius + grow,
  turnBetween(BACK_SEAM(p.along), p.turn) * RADIANS * p.radius + grow,
  (JACKET.sideTop - p.along) * 0.7,
);
/** Above `over` (shares of her trunk) over the hem. */
const overHem = (p: LegPlace, over: number): number => (p.along - jacketHem(p.turn) - over) * 0.7;
/**
 * HER SHOULDER ABOVE EACH SIDE PANEL: the panel's two seams carried on up over her shoulder (FRONT_SEAM, BACK_SEAM),
 * from `from` up her trunk, grown by `grow` across the seams. CRIMSON (the charcoal and the glow are left off it), so the
 * side panel's glowing seams carry on up its edges to her shoulder, as his reference's lines do.
 * WHY (2026-12-08): those lines were painted as stripes (inside between two edges of the same layer, a centimetre wide),
 * and over her shoulders, where her skin's points are about a centimetre apart, they came out in dashes. Now each line's
 * edges are two layers' own edges, as the seams' are: the glow's (this shoulder's edge) and the crimson over it (the
 * edge grown by a line's width).
 */
const shoulder = (p: LegPlace, grow: number, from: number): number => Math.min(
  turnBetween(p.turn, FRONT_SEAM(p.along)) * RADIANS * p.radius + grow,
  turnBetween(BACK_SEAM(p.along), p.turn) * RADIANS * p.radius + grow,
  (p.along - from) * 0.7,
);
/** Where the glowing lines up her shoulder end, in front and behind (shares of her trunk): over them the crimson again. */
const lineTop = (p: LegPlace): number => (Math.abs(p.turn) < 90 ? 0.96 : 0.94);

/** 3. CHARCOAL: the jacket's whole body (all but the side panels and the hem band covered next), the sleeves' undersides;
 *  not over her shoulders above the side panels (`shoulder`: its edge half a line out, under the glowing line). */
export const paintCharcoal = layer({
  arm: sleeveUnder,
  trunk: (p) => Math.min(body(p) + 0.003, -shoulder(p, GLOW_LINE / 2, JACKET.sideTop)),
});

/** 4. THE GLOWING LINES: above the hem band outside the side panels (crimson covers all but the lines next); on the
 *  sleeves, lines down both edges of their undersides; high on each thigh. */
export const paintGlow = layer({
  arm: (p) => Math.min(any(line(p, JACKET.sleeveFrom, 0.0045), line(p, JACKET.sleeveTo, 0.0045)), between(p, JACKET.sleeveCharcoalFrom, 0.95, 0.6)),
  // (and not over her shoulders above the side panels: from a little under the panels' top, so the two meet)
  trunk: (p) => Math.min(overHem(p, JACKET.hemBand), -sidePanel(p, 0), -shoulder(p, 0, JACKET.sideTop - 0.02)),
  leg: legGlow,
});

/** 5. CRIMSON AGAIN: over all of the jacket's body but the side panels and the hem band and the lines along them; over
 *  her shoulders above the side panels only past its glowing lines' tops. ALSO OVER HER NECK'S COLLAR AND THE TOPS OF HER
 *  SLEEVES, as the crimson under it: where her trunk's measure hands over to her neck's or her arm's, the layers under it
 *  (charcoal and glow, trunk only) faded out under the crimson there with it, and the glow showed in a faint light line
 *  across her upper chest and back (2026-12-08); covered on both sides, they fade out unseen. */
export const paintCrimsonOver = layer({
  arm: (p) => Math.min(sleeve(p), any((JACKET.sleeveCharcoalFrom - p.along) * 0.6, inSleeveBand(p) * RADIANS * p.radius - 0.0045)),
  trunk: (p) => Math.min(overHem(p, JACKET.hemBand + JACKET.hemLine), -sidePanel(p, GLOW_LINE),
    any(-shoulder(p, GLOW_LINE, JACKET.sideTop - 0.02), (p.along - lineTop(p)) * 0.7)),
  neck: (p) => onNeck(p, (JACKET.collar - p.along) * 0.35),
});

/** 6. SILVER: the zip, the collar's edge, a strap on each upper arm, the leggings' piping. */
export const paintSilver = layer({
  // (the strap: a short silver band across the outside of her upper arm, as his reference's)
  arm: (p) => Math.min(within(p, 100, 34), between(p, 0.3, 0.355, 0.6)),
  // (the zip down to the jacket's painted edge: the band drawn live in front carries it on to the hem)
  trunk: (p) => Math.min(line(p, 0, JACKET.zip), (p.along - jacketHem(p.turn) - frontLift(p.turn)) * 0.7),
  neck: (p) => onNeck(p, any(
    Math.min(line(p, 0, JACKET.zip), (JACKET.collar - 0.03 - p.along) * 0.35),
    between(p, JACKET.collar - 0.022, JACKET.collar + 0.002, 0.35),
  )),
  leg: legPiping,
});

// ============================================================================
// THE LOOK: his M5 leggings (the builder's under-belly leggings) in charcoal,
// their top sliding under her belly as it grows, and the four painted layers.
// ============================================================================
const LEGGINGS_LAYER = CASUAL_EXPORTS.M5.layers[0]!;
/** Its leggings' top drawn live (liveWaist.ts), as M5's: baked at the least of his heights, then moved by the game. */
const LIVE_WAIST: LiveWaist = { layer: 0, keys: UNDER_BELLY_WAIST };
const LOW = bakedWaist(LIVE_WAIST);

export const CROP_JACKET_LOOK: HeroineLook = {
  name: 'Blaze',
  body: EXPORT_BODY,
  clothes: {
    ...CASUAL_EXPORTS.M5,
    // (her boots are the game's: looks/gear.ts)
    shoes: 'none',
    layers: [
      {
        ...LEGGINGS_LAYER,
        choice: clothIn(C.charcoal),
        template: {
          ...LEGGINGS_LAYER.template,
          params: { ...LEGGINGS_LAYER.template.params, riseFront: LOW[0], riseSide: LOW[1], riseBack: LOW[2], lowBowl: LOW[3], follow: null },
        },
      },
      coded(C.crimson),
      coded(C.charcoal),
      coded(C.glow),
      coded(C.crimson),
      coded(C.silver),
    ],
  },
  maskPainters: [null, paintCrimson, paintCharcoal, paintGlow, paintCrimsonOver, paintSilver],
  // (her jacket covers her cleavage: no strip of the builder's there)
  noCleavageBridge: true,
  liveWaist: LIVE_WAIST,
  // (the room's unnamed sheet over her crotch, in her skin's colour, is left out: heroineLook.ts)
  onlyNamedPieces: true,
};
