// ============================================================================
// johnCasual/j5.ts -- JOHN'S J5, CASUAL JACKET SET (the board's "JOHN - CASUAL
// OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg): a
// navy jacket worn open over a light grey tee, blue piping down its front edges,
// over its shoulders and down its sleeves, sleeves pushed up to his forearms;
// over dark pants with cargo pockets edged blue, knee pads and a blue line down
// the back of each leg; black boots. shared.ts says how his outfits are made.
//
// THE JACKET IS PAINTED, as everything of his is: the builder's long-sleeve shirt
// in navy over the tee, cut with a V at its neck (so the tee's own crew neck shows
// inside it), and its OPEN FRONT an accent panel down its middle in the tee's own
// grey, edged blue: the tee showing between its two fronts. Where the V is wider
// than the panel the tee itself shows; below, the panel; so its fronts' edges run
// straight down from the V to the hem, as an open jacket's do.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, SHIRT, template, tights } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J5_COLOURS = Object.freeze({
  jacket: '#1f2433',
  tee: '#8d9196',
  pants: '#2a2c30',
  pad: '#18191c',
  /** the pockets' stitched edges, a shade lighter than the pants */
  seam: '#3c3f45',
  /** the trim: a bright azure blue (the colour a palette changes) */
  blue: '#22a4e6',
});
const C = J5_COLOURS;

/**
 * Where the jacket ends up his trunk (0 his hip joints), in front and behind: its hem band on his belt, as the board's (the
 * game's belt is slung lower in front than behind: looks/gear.ts `beltLine`). The tee ends just above it, unseen.
 */
const HEM = Object.freeze({ front: 0.0, back: 0.08 });

export const JOHN_J5_LOOK: HeroineLook = johnCasualLook({
  bottom: {
    fabric: fabric('athletic', C.pants),
    // (their waistband a little higher than his tights' own, so no skin shows under the jacket's hem in front)
    template: tights({ riseFront: 0.16, riseSide: 0.18, riseBack: 0.2 }),
    accents: [
      // a cargo pocket on the front-outside of each thigh (his holster is on its outside)
      accent('sidePanel', { part: 'leg', colour: C.pad, border: C.seam, borderCm: 0.2, around: 62, aroundEnd: 20, from: 0.17, to: 0.36, cornerCm: 1.5 }),
      // a blue line down the pocket's front edge
      accent('legStripe', { colour: C.blue, around: 40, aroundEnd: 42, from: 0.15, to: 0.37, widthCm: 0.5 }),
      // knee pads, a little glossier than the pants
      accent('kneePad', { colour: C.pad, border: C.seam, borderCm: 0.2, finish: { gloss: 0.45 }, around: 0, aroundEnd: 50, from: 0.4, to: 0.57, cornerCm: 3 }),
      // a blue line down the back of each leg, seat to ankle
      accent('legStripe', { colour: C.blue, around: 150, aroundEnd: 158, from: 0.02, to: 0.95, widthCm: 0.5 }),
    ],
  },
  // the tee, under the jacket: only its crew neck and the strip between the jacket's fronts show (its hem where the
  // jacket's is: a drawn tee whose hem is its own, `top: 'cropTee'`, as the builder's crop tees are)
  top: { fabric: fabric('jersey', C.tee), template: template('teeShort', { ...SHIRT, sleeve: 0.3, top: 'cropTee', length: null, hemFront: HEM.front + 0.02, hemBack: HEM.back + 0.02 }) },
  over: [{
    fabric: fabric('athletic', C.jacket),
    // the jacket: the builder's long-sleeve shirt, its V neck a little wider than a tee's, its sleeves pushed up to his
    // forearms in their cuffs, and a ribbed hem band at his waist (its bands the jacket's own navy, a shade darker). Its
    // hem is its own (`top: 'cropTee'`, the kind the builder draws a crop tee's hem by): a shirt's LENGTH reaches no
    // higher than just over his crotch, and a top with no length at all is not drawn but painted point by point (ragged)
    template: template('teeLong', {
      ...SHIRT, top: 'cropTee', length: null, hemFront: HEM.front, hemBack: HEM.back, neckStyle: 'v', neckFront: 0.82, neckWide: 1.25, sleeve: 0.76,
      band: { neck: 0.012, sleeve: 0.05, hem: 0.04 },
    }),
    accents: [
      // blue along the V and round the back of his neck (first, so the open front below covers the V's tip)
      accent('piping', { colour: C.blue, edge: 'neck', insetCm: 0.1, widthCm: 0.4 }),
      // its open front: the tee's grey down his middle, edged blue (the jacket's two front edges)
      accent('sidePanel', { colour: C.tee, border: C.blue, borderCm: 0.4, around: 0, aroundEnd: 11, from: -0.3, to: 1.1, cornerCm: 0 }),
      // a blue line over each shoulder, from his collar out to the point of his shoulder...
      accent('sideStripe', { colour: C.blue, around: 90, aroundEnd: 90, from: 0.9, to: 1.03, widthCm: 0.8 }),
      // ...and on down the outside of each sleeve to its cuff
      accent('armStripe', { colour: C.blue, around: 90, aroundEnd: 90, from: -0.05, to: 0.72, widthCm: 0.8 }),
      // a blue line round each cuff
      accent('piping', { colour: C.blue, edge: 'sleeve', insetCm: 2.5, widthCm: 0.5 }),
      // a zip pocket low on each front, slanting in toward his middle as it rises
      accent('sideStripe', { colour: C.blue, around: 70, aroundEnd: 52, from: 0.12, to: 0.3, widthCm: 0.45 }),
      // behind: a yoke across his shoulder blades, each half rising from his spine out to his shoulder
      accent('sideStripe', { colour: C.blue, around: 180, aroundEnd: 116, from: 0.78, to: 0.86, widthCm: 0.5 }),
      // and a line down each side of his back, from under his arm to his hem
      accent('sideStripe', { colour: C.blue, around: 128, aroundEnd: 136, from: 0.14, to: 0.64, widthCm: 0.5 }),
    ],
  }],
  palette: C.blue,
});
