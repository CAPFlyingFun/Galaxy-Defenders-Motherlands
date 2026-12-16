// ============================================================================
// johnCasual/j6.ts -- JOHN'S J6, FIELD CASUAL (the board's "JOHN - CASUAL
// OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg): an
// olive long-sleeve henley with grey lower sleeves and cuffs, over charcoal cargo
// pants with pockets and knee pads; black boots. shared.ts says how his outfits
// are made.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, SHIRT, template, tights } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J6_COLOURS = Object.freeze({
  henley: '#5d6340',
  /** its lower sleeves and cuffs */
  grey: '#8a8d91',
  pants: '#2c2e33',
  pad: '#222327',
});
const C = J6_COLOURS;

export const JOHN_J6_LOOK: HeroineLook = johnCasualLook({
  bottom: {
    fabric: fabric('athletic', C.pants),
    template: tights(),
    accents: [
      accent('sidePanel', { part: 'leg', colour: C.pad, around: 62, aroundEnd: 20, from: 0.17, to: 0.33, cornerCm: 1.5 }),
      accent('kneePad', { colour: C.pad, around: 0, aroundEnd: 48, from: 0.41, to: 0.56, cornerCm: 3 }),
    ],
  },
  top: {
    fabric: fabric('jersey', C.henley),
    // (the builder's henley: its placket down from the neck)
    template: template('henley', { ...SHIRT, sleeve: 1, neckFront: 0.9 }),
    accents: [
      // his lower sleeves, elbow to cuff, grey
      accent('arms', { colour: C.grey, around: 0, aroundEnd: 180, from: 0.55, to: 1.45, cornerCm: 0 }),
    ],
  },
  fill: { neckFront: 0.9 },
  palette: null,
});
