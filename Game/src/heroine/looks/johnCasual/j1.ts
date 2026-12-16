// ============================================================================
// johnCasual/j1.ts -- JOHN'S J1, TECH TEE & UTILITY PANTS (the board's "JOHN -
// CASUAL OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg):
// a black short-sleeve tee with lime-green piping along its raglan seams and down
// its sides, over charcoal utility pants with a green line down each leg, cargo
// pockets and knee pads; black boots. shared.ts says how his outfits are made.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, SHIRT, template, tights } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J1_COLOURS = Object.freeze({
  tee: '#17181b',
  pants: '#26282c',
  /** the pockets and knee pads: a shade darker than the pants */
  pad: '#1b1c1f',
  /** the trim: a lime green (the colour a palette changes) */
  green: '#62d82e',
});
const C = J1_COLOURS;

export const JOHN_J1_LOOK: HeroineLook = johnCasualLook({
  bottom: {
    fabric: fabric('athletic', C.pants),
    template: tights(),
    accents: [
      // a line down the outside of each leg, sweeping toward the front of his shin
      accent('legStripe', { colour: C.green, around: 86, aroundEnd: 40, from: -0.02, to: 0.95, widthCm: 0.5 }),
      // a cargo pocket on the outside of each thigh, edged green
      accent('sidePanel', { part: 'leg', colour: C.pad, border: C.green, borderCm: 0.25, around: 62, aroundEnd: 20, from: 0.17, to: 0.33, cornerCm: 1.5 }),
      // knee pads
      accent('kneePad', { colour: C.pad, around: 0, aroundEnd: 48, from: 0.41, to: 0.56, cornerCm: 3 }),
    ],
  },
  top: {
    fabric: fabric('jersey', C.tee),
    template: template('teeShort', { ...SHIRT, sleeve: 0.3 }),
    accents: [
      // the raglan seams: from his armpit up to beside his collar, front and back (a stripe runs from `from` to `to`,
      // `around` at its start and `aroundEnd` at its end)
      accent('sideStripe', { colour: C.green, around: 78, aroundEnd: 22, from: 0.74, to: 0.97, widthCm: 0.5 }),
      accent('sideStripe', { colour: C.green, around: 102, aroundEnd: 158, from: 0.74, to: 0.97, widthCm: 0.5 }),
      // down each side, armpit to hem
      accent('sideStripe', { colour: C.green, around: 90, aroundEnd: 90, from: -0.15, to: 0.74, widthCm: 0.5 }),
      // round the sleeves' ends
      accent('piping', { colour: C.green, edge: 'sleeve', insetCm: 0.8, widthCm: 0.4 }),
    ],
  },
  palette: C.green,
});
