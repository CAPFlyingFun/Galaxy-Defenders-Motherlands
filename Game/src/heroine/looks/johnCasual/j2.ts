// ============================================================================
// johnCasual/j2.ts -- JOHN'S J2, TRAINING TANK SET (the board's "JOHN - CASUAL
// OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg, and
// its back view in the small panel at the bottom right): a navy-black tank with
// blue binding round its neck and armholes, a blue panel down each side with a
// thin blue seam in front of it and another down his back, over dark grey cargo
// pants with pockets and knee pads, a blue band across the back of the waist and
// a blue line down the back of each thigh; black boots. shared.ts says how his
// outfits are made.
//
// THE TANK IS PAINTED BY CODE (Joshua, 2026-12-16, of the first bake: "the tank
// top is the biggest issue I see"). The builder's drawn TANK is laid out in
// metres for her body: on his broader chest its straps came out thin, the strap
// met the armhole in a step and specks showed under his arms. Its tee with NO
// SLEEVE was tried next: its rounded armhole is not laid on his body, so the
// edge fell where his arm's skin meets his side's, along his triangles, and came
// out torn over his shoulders. So, as Breezy's crop top (breezy.ts), the tank is
// two layers of his fabric whose every edge is drawn by these numbers:
//   * ITS ARMHOLES where his arm carries a share of his skin (paintMask.ts
//     `armShare`, smooth over his shoulder and through his armpit alike: no
//     teeth with his arms down or straight out), cut in past his arm's root as
//     a muscle tank's are;
//   * ITS CREW NECK a little under the base of his neck, lower in front;
//   * ITS HEM low on his waist, under his belt.
// The BINDING is the lower layer, blue, the whole tank; the tank's own black on
// the layer over it is the same shape a binding's width smaller at the neck and
// armholes, so the blue shows as a band along those edges with two clean edges.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import type { LegPlace, MaskPainter, PaintSurface } from '../../paintMask';
import { smooth } from '../suitShapes';
import { accent, fabric, johnCasualLook, layerOf, type Piece, tights } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J2_COLOURS = Object.freeze({
  /** the tank: a black with a little navy in it */
  tank: '#171b26',
  pants: '#282b31',
  /** the cargo pockets a shade darker than the pants, their flaps darker still */
  pocket: '#1e2024',
  flap: '#17181b',
  /** the knee pads: near black, a little glossy */
  pad: '#141518',
  /** the trim: a bright blue (the colour a palette changes) */
  blue: '#2389e6',
});
const C = J2_COLOURS;

/**
 * THE TANK'S LINES (GAME TUNING, against the board). Heights UP HIS TRUNK: 0 his hip joints, 1 the base of his neck.
 * Distances in LEG LENGTHS (his hip joint to his ankle; 0.012 is about a centimetre).
 */
export const TANK = Object.freeze({
  /** its hem in front and behind: under his belt (his tights rise to 0.1 in front and 0.18 behind, under it) */
  hemFront: 0.03, hemBack: 0.1,
  /**
   * ITS CREW NECK: everything nearer the middle of the base of his neck than his neck's own radius and this much more is
   * open -- in front (lower: a crew dips in front), at his sides and behind.
   */
  neckFront: 0.03, neckSide: 0.016, neckBack: 0.012,
  /**
   * ITS ARMHOLES, MEASURED FROM HIS SHOULDER JOINTS (as the builder's sleeveless tee's are from hers, Char_B topCut.ts
   * `TEE_ARMHOLE`): seen from his side a rounded U about the joint -- `ahead` of it, `wide` either way, its foot `foot`
   * under the joint, open straight up over its middle -- and of that only what is further out from his middle than a
   * GATE, `strap` inside his shoulder joint at the height of the joint (the strap's outer edge over his shoulder) and
   * `inside` inside it at its foot (his armpit), straight between: a muscle tank's armhole, cut in over his shoulder.
   */
  armAhead: 0.008, armWide: 0.12, armFoot: 0.19, armPower: 3,
  strap: 0.085, inside: 0.06,
  /** the blue binding's width */
  binding: 0.011,
});

/** How far up his neck from its base the tank's measures still look at his neck's skin (leg lengths). */
const NECK_FOOT = 0.07;
/** How much flatter the neck's ball is behind than in front (its height counts this many times more). */
const NECK_FLAT_BEHIND = 1.5;
/** His arm's own skin, never covered: where his arm carries more than this share of it. */
const ARM_SKIN = 0.65;

/** Its hem up his trunk at `turn` degrees round him (0 his front, 180 his back). */
const hemAt = (turn: number): number => TANK.hemFront + (TANK.hemBack - TANK.hemFront) * smooth(60, 150, Math.abs(turn));

/**
 * HIS MEASURES (his skin's units, from his middle as `position` gives them): the middle of the base of his neck and his
 * neck's radius there; his shoulder joint (as far out from his middle, up and ahead; the two sides averaged, mirrored).
 */
interface TankFrame { readonly neckY: number; readonly neckZ: number; readonly neckR: number; readonly shoulderX: number; readonly shoulderY: number; readonly shoulderZ: number }
const frames = new WeakMap<PaintSurface, TankFrame>();
/** The ring of his skin round the base of his neck and round each arm at its joint, measured: their middles. */
function frameOf(surface: PaintSurface): TankFrame {
  let frame = frames.get(surface);
  if (frame) return frame;
  const place: LegPlace = { along: 0, turn: 0, radius: 0 }, at = { x: 0, y: 0, z: 0 }, neck: number[] = [], arm: number[] = [];
  for (let v = 0; v < surface.count; v++) {
    if (surface.neckPlace(v, place) && Math.abs(place.along) < 0.03) { surface.position(v, at); neck.push(at.x, at.y, at.z); }
    else if (surface.armPlace(v, place) && place.along > -0.02 && place.along < 0.02) { surface.position(v, at); arm.push(Math.abs(at.x), at.y, at.z); }
  }
  const middle = (ring: number[]) => {
    const n = ring.length / 3, m = [0, 0, 0];
    if (n < 20) throw new Error(`[j2] a ring of his skin was not found (${n} points)`);
    for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) m[i] += ring[k * 3 + i] / n;
    return m;
  };
  const [, neckY, neckZ] = middle(neck), [shoulderX, shoulderY, shoulderZ] = middle(arm);
  let neckR = 0;
  for (let k = 0; k < neck.length / 3; k++) neckR += Math.hypot(neck[k * 3], neck[k * 3 + 2] - neckZ) / (neck.length / 3);
  frame = { neckY, neckZ, neckR, shoulderX, shoulderY, shoulderZ };
  const L = surface.legLength, f = (x: number) => (x / L).toFixed(3);
  console.log(`[j2] his measures (leg lengths): neck radius ${f(neckR)}; shoulder joint ${f(shoulderX)} out, ${f(shoulderY - neckY)} up and ${f(shoulderZ - neckZ)} ahead of the base of his neck`);
  frames.set(surface, frame);
  return frame;
}

/**
 * THE TANK, `inset` in from its neck and armholes (0: its whole shape, the binding's layer; 1: the black over it): how
 * far inside it each point of him is (leg lengths; minus outside), as a mask painter wants.
 */
function tankPainter(inset: number): MaskPainter {
  return (surface: PaintSurface): Float32Array => {
    const inside = new Float32Array(surface.count).fill(-1);
    const place: LegPlace = { along: 0, turn: 0, radius: 0 }, at = { x: 0, y: 0, z: 0 };
    const L = surface.legLength, F = frameOf(surface), band = inset * TANK.binding, T = TANK;
    const sx = F.shoulderX / L, sy = (F.shoulderY - F.neckY) / L, sz = (F.shoulderZ - F.neckZ) / L;
    for (let v = 0; v < surface.count; v++) {
      // (his trunk, with his arm's skin up by it, and the foot of his neck: whichever skin a point counts as, the tank's
      //  edges are measured by where it is, so where his trunk's skin meets his neck's or arm's, which his triangles
      //  decide, is never an edge)
      const trunk = surface.trunkPlace(v, place, true);
      const hem = trunk ? (place.along - hemAt(place.turn)) * 0.7 : 1;
      if (!trunk && !surface.neckPlace(v, place)) continue;
      surface.position(v, at);
      // (in leg lengths: across from his middle, up from the base of his neck, ahead of its middle)
      const across = Math.abs(at.x) / L, up = (at.y - F.neckY) / L, ahead = (at.z - F.neckZ) / L;
      // (his neck's skin only at its foot: higher, his head is wider than his neck and would be "outside" its opening)
      const low = trunk ? 1 : NECK_FOOT - up;
      // THE NECK: open within his neck's radius and a crew's room more (most in front) of the middle of its base
      const round = (Math.atan2(across, ahead) * 180) / Math.PI;   // (0 his front, 90 his side, 180 his back)
      const room = round < 90
        ? T.neckFront + (T.neckSide - T.neckFront) * smooth(0, 90, round)
        : T.neckSide + (T.neckBack - T.neckSide) * smooth(90, 180, round);
      // (measured, below the base of his neck, as a ball about it in front, where a crew dips onto his chest, and
      //  behind as a ball squashed flat, so it keeps near the height of his neck's base: a round ball cut a notch down
      //  the groove of his spine between his shoulders, and a tube straight up a hole down his back, where his back
      //  curves in under them. Above the base, by how far out from its middle a point is alone: his neck is open, the
      //  flare of his neck into his shoulders is not)
      const level = 1 + NECK_FLAT_BEHIND * smooth(90, 160, round);
      const neckCut = Math.hypot(across, Math.min(0, up) * level, ahead) - (F.neckR / L + room + band);
      // THE ARMHOLE: inside its U (seen from his side: open above its middle) and past its gate
      const foot = sy - T.armFoot, mid = sy, wide = T.armWide + band, deep = mid - foot + band;
      const e = Math.pow(Math.pow(Math.abs(ahead - sz - T.armAhead) / wide, T.armPower) + Math.pow(Math.max(0, mid - up) / deep, T.armPower), 1 / T.armPower);
      const inU = (1 - e) * Math.min(wide, deep);
      const gate = (sx - T.inside) + (T.inside - T.strap) * Math.min(1, Math.max(0, (up - (foot - band)) / (mid - foot + band)));
      const pastGate = across - (gate - band);
      // (and his ARM'S OWN SKIN, which his trunk's measure counts as trunk: what his arm carries most of, a share's worth
      //  about 0.08 leg lengths of skin round its root, as Breezy's. Further out than the U, so the U is the edge;
      //  below it, on his upper arm's inside where it lies against his side, this is: out of sight)
      const armSkin = (surface.armShare(v) - ARM_SKIN) * 0.08;
      const armCut = -Math.max(Math.min(inU, pastGate), armSkin);   // (+ outside the armhole)
      // (a share of his trunk is about 0.7 leg lengths)
      inside[v] = Math.min(hem, neckCut, armCut, low);
    }
    return inside;
  };
}

/**
 * HOW FAR OVER THE TANK'S HEM each point of him is, in his skin's own units (minus under it; not finite off his trunk),
 * by the same numbers its painters' hem is drawn by, so its zero is the painted hem's edge: the game draws the hem's
 * stitched band, seam and fold from it (heroineLook.ts `hemOf`, liveHem.ts; v0.2.213).
 */
function tankHemOver(surface: PaintSurface): Float32Array {
  const over = new Float32Array(surface.count).fill(Infinity);
  const place: LegPlace = { along: 0, turn: 0, radius: 0 }, L = surface.legLength;
  for (let v = 0; v < surface.count; v++) {
    // (his trunk, his arm's skin up by it counted with it, as the painters count it)
    if (surface.trunkPlace(v, place, true)) over[v] = (place.along - hemAt(place.turn)) * 0.7 * L;
  }
  return over;
}

/** The blue binding's layer: the whole tank. */
export const paintTankBinding: MaskPainter = tankPainter(0);
/** The tank's own black: a binding's width in from its neck and armholes. */
export const paintTank: MaskPainter = tankPainter(1);

/** The pants: the builder's compression tights at his rise, with his pockets, knee pads and lines as accents. */
const PANTS: Piece = {
  fabric: fabric('athletic', C.pants),
  template: tights(),
  accents: [
    // (THE WAY ROUND HIS THIGH is measured round the line from his hip joint to his knee: high on his thigh what is drawn
    //  sits some 20-25 degrees further OUT than its number says, j1.ts)
    // a CARGO POCKET on the front-outer side of each thigh (in front of his holster, so it still shows) ...
    accent('sidePanel', { part: 'leg', colour: C.pocket, around: 46, aroundEnd: 20, from: 0.15, to: 0.37, cornerCm: 1.2 }),
    // ... and its flap, darker, across its top
    accent('sidePanel', { part: 'leg', colour: C.flap, around: 46, aroundEnd: 20, from: 0.15, to: 0.205, cornerCm: 1 }),
    // KNEE PADS over the front of each knee
    accent('kneePad', { colour: C.pad, around: 0, aroundEnd: 52, from: 0.41, to: 0.575, cornerCm: 3.5, finish: { gloss: 0.45 } }),
    // a blue line down the back of each thigh, from under his seat to the back of his knee (the board's back view)
    accent('pinstripe', { colour: C.blue, around: 158, aroundEnd: 166, from: 0.1, to: 0.5, widthCm: 0.55 }),
    // a blue band across the back of his waist, just under his belt: a panel over the back of his trunk
    accent('back', { colour: C.blue, around: 180, aroundEnd: 82, from: 0.015, to: 0.05, cornerCm: 0 }),
  ],
};

/** The tank's own black, painted by code (`paintTank`), with the board's blue panels and seams on it as accents. */
const TANK_TOP: Piece = {
  fabric: fabric('athletic', C.tank),
  template: null,
  accents: [
    // A BLUE PANEL down each side, under his arm to the hem (up into his armhole, so it meets the binding: stopped short
    // of it, a sliver of black was left between the two under his arm)
    accent('sidePanel', { colour: C.blue, around: 94, aroundEnd: 13, from: -0.2, to: 0.85, cornerCm: 2.5 }),
    // a thin blue seam in front of it, from the front of his armpit down to the hem ...
    accent('sideStripe', { colour: C.blue, around: 66, aroundEnd: 72, from: -0.2, to: 0.85, widthCm: 0.35 }),
    // ... and one behind it, down his back from his armpit to the panel's widening low on his back
    accent('sideStripe', { colour: C.blue, around: 122, aroundEnd: 126, from: 0.15, to: 0.85, widthCm: 0.35 }),
    // the panel widens round his back low down (the board's back view: blue at the lower back's sides)
    accent('sidePanel', { colour: C.blue, around: 112, aroundEnd: 16, from: -0.2, to: 0.3, cornerCm: 3 }),
  ],
};

/** The binding: the whole tank in blue, under the black (`paintTankBinding`). */
const BINDING: Piece = { fabric: fabric('athletic', C.blue), template: null };

// (made as his other casual looks are, then its top layers put as this one's: the binding on layer 2, where the others
//  fill the chest's gap a drawn top leaves -- a painted tank leaves none -- and the tank over it on layer 3)
const BASE = johnCasualLook({ bottom: PANTS, top: TANK_TOP, fill: null, palette: C.blue });
const BASE_LAYERS = (BASE.clothes as { layers: unknown[] }).layers;

export const JOHN_J2_LOOK: HeroineLook = {
  ...BASE,
  clothes: { ...(BASE.clothes as object), layers: [BASE_LAYERS[0], layerOf(BINDING), layerOf(TANK_TOP), ...BASE_LAYERS.slice(3)] },
  maskPainters: [null, paintTankBinding, paintTank],
  // ITS HEM DRAWN LIVE (v0.2.213, liveHem.ts; Joshua, 2026-12-17: "update all the painted shirts for both of them with
  // the bottom hem"): the builder's 2 cm stitched band, its seam and its fold, by the tank's own hem (`tankHemOver`)
  liveHem: true,
  hemOf: { band: 0.02, over: tankHemOver },
};
