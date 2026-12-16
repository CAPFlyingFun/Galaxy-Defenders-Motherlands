// ============================================================================
// johnCasual/j5.ts -- JOHN'S J5, CASUAL JACKET SET (the board's "JOHN - CASUAL
// OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg): a
// navy jacket worn open over a light grey tee, blue piping down its front edges
// and round its cuffs, over dark pants with a blue line down each leg, pockets and
// knee pads; black boots. shared.ts says how his outfits are made.
//
// THE JACKET IS PAINTED, as everything of his is: the builder's long-sleeve shirt
// in navy over the tee, and its OPEN FRONT an accent panel down its middle in the
// tee's own grey, edged blue: the tee showing between its two fronts.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, SHIRT, template, tights } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J5_COLOURS = Object.freeze({
  jacket: '#1c2436',
  tee: '#9ea3a9',
  pants: '#20242c',
  pad: '#191c22',
  /** the trim: a bright blue (the colour a palette changes) */
  blue: '#1e9bff',
});
const C = J5_COLOURS;

export const JOHN_J5_LOOK: HeroineLook = johnCasualLook({
  bottom: {
    fabric: fabric('athletic', C.pants),
    template: tights(),
    accents: [
      accent('legStripe', { colour: C.blue, around: 86, aroundEnd: 86, from: -0.02, to: 0.95, widthCm: 0.5 }),
      accent('sidePanel', { part: 'leg', colour: C.pad, around: 62, aroundEnd: 20, from: 0.17, to: 0.33, cornerCm: 1.5 }),
      accent('kneePad', { colour: C.pad, around: 0, aroundEnd: 48, from: 0.41, to: 0.56, cornerCm: 3 }),
    ],
  },
  // the tee, under the jacket
  top: { fabric: fabric('jersey', C.tee), template: template('teeShort', { ...SHIRT, sleeve: 0.3 }) },
  over: [{
    fabric: fabric('athletic', C.jacket),
    template: template('teeLong', { ...SHIRT, hemFront: -0.12, hemBack: -0.12 }),
    accents: [
      // its open front: the tee's grey down his middle, edged blue
      accent('sidePanel', { colour: C.tee, border: C.blue, borderCm: 0.35, around: 0, aroundEnd: 16, from: -0.3, to: 1.1, cornerCm: 0 }),
      // blue piping round its cuffs
      accent('piping', { colour: C.blue, edge: 'sleeve', insetCm: 1.2, widthCm: 0.4 }),
      // a thin blue line down the outside of each sleeve
      accent('armStripe', { colour: C.blue, around: 90, aroundEnd: 90, from: 0.1, to: 0.9, widthCm: 0.4 }),
    ],
  }],
  palette: C.blue,
});
