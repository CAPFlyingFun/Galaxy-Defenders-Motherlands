// ============================================================================
// johnCasual/j3.ts -- JOHN'S J3, ZIP TOP & CARGO PANTS (the board's "JOHN -
// CASUAL OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg):
// a light grey short-sleeve top with charcoal raglan shoulders and sleeves, a zip
// down its front and a blue stripe down each side, over dark cargo pants with
// pockets and knee pads; black boots. shared.ts says how his outfits are made.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, SHIRT, template, tights } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J3_COLOURS = Object.freeze({
  top: '#7b7f86',
  /** its raglan shoulders and sleeves (the template's edging) */
  shoulders: '#3d4046',
  zip: '#2a2c30',
  pants: '#26282c',
  pad: '#1d1e21',
  /** the trim: a bright blue (the colour a palette changes) */
  blue: '#2a8cff',
});
const C = J3_COLOURS;

export const JOHN_J3_LOOK: HeroineLook = johnCasualLook({
  bottom: {
    fabric: fabric('athletic', C.pants),
    template: tights(),
    accents: [
      accent('sidePanel', { part: 'leg', colour: C.pad, around: 62, aroundEnd: 20, from: 0.17, to: 0.33, cornerCm: 1.5 }),
      accent('kneePad', { colour: C.pad, around: 0, aroundEnd: 48, from: 0.41, to: 0.56, cornerCm: 3 }),
    ],
  },
  top: {
    fabric: fabric('athletic', C.top),
    // (the builder's raglan tee: its sleeves, shoulders and neckband in its EDGING's colour)
    trim: fabric('athletic', C.shoulders),
    template: template('teeRaglan', { ...SHIRT, sleeve: 0.3 }),
    accents: [
      // the zip, down the middle of his front from his collar
      accent('sideStripe', { colour: C.zip, around: 0, aroundEnd: 0, from: 0.6, to: 1.08, widthCm: 0.7 }),
      // a blue stripe down each side
      accent('sideStripe', { colour: C.blue, around: 90, aroundEnd: 90, from: -0.15, to: 0.72, widthCm: 2.2 }),
    ],
  },
  palette: C.blue,
});
