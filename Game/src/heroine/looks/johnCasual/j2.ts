// ============================================================================
// johnCasual/j2.ts -- JOHN'S J2, TRAINING TANK SET (the board's "JOHN - CASUAL
// OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg): a
// navy-black tank with blue panels down its sides and blue piping round its
// armholes and neck, over dark grey cargo pants with pockets and knee pads; black
// boots. shared.ts says how his outfits are made.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, SHIRT, template, tights } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J2_COLOURS = Object.freeze({
  tank: '#1a2030',
  pants: '#2e3035',
  pad: '#232428',
  /** the trim: a bright blue (the colour a palette changes) */
  blue: '#2389e6',
});
const C = J2_COLOURS;

export const JOHN_J2_LOOK: HeroineLook = johnCasualLook({
  bottom: {
    fabric: fabric('athletic', C.pants),
    template: tights(),
    accents: [
      accent('sidePanel', { part: 'leg', colour: C.pad, around: 62, aroundEnd: 20, from: 0.17, to: 0.33, cornerCm: 1.5 }),
      accent('kneePad', { colour: C.pad, around: 0, aroundEnd: 48, from: 0.41, to: 0.56, cornerCm: 3 }),
    ],
  },
  top: {
    fabric: fabric('athletic', C.tank),
    // (the builder's tank: wide straps, its armholes cut in; a scoop at the neck, higher than hers)
    template: template('tank', { ...SHIRT, neckFront: 0.9, neckBack: 0.94, strap: 0.6, strapIn: 1, armhole: 0.8, sleeve: -1 }),
    accents: [
      // a blue panel down each side, under his arm to his hem
      accent('sidePanel', { colour: C.blue, around: 90, aroundEnd: 20, from: -0.15, to: 0.72, cornerCm: 3 }),
      // blue piping round the neck and armholes
      accent('piping', { colour: C.blue, edge: 'neck', insetCm: 0.7, widthCm: 0.45 }),
    ],
  },
  // (a scoop neck: nothing at his chest for the builder to leave)
  fill: null,
  palette: C.blue,
});
