// ============================================================================
// johnCasual/j3.ts -- JOHN'S J3, ZIP TOP & CARGO PANTS (the board's "JOHN -
// CASUAL OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg):
// a mid-grey short-sleeve top with charcoal raglan shoulders and sleeves, a stand-up
// collar and a short zip down its front, a blue line over each shoulder and down
// the sleeve to a blue-edged cuff, and charcoal and blue panels down its sides,
// over charcoal cargo pants with black panels over the fronts of the thighs, black
// pockets and knee pads; black boots. shared.ts says how his outfits are made.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, SHIRT, template, tights } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J3_COLOURS = Object.freeze({
  top: '#5f6268',
  /** its raglan shoulders and sleeves, its collar and its side panels (the template's edging): a charcoal with navy in it */
  shoulders: '#2c3039',
  zip: '#1b1d21',
  pants: '#2a2b30',
  /** the black panels over the fronts of his thighs, his pockets and knee pads */
  panel: '#16171a',
  flap: '#0f1012',
  pad: '#121315',
  /** the trim: a bright blue (the colour a palette changes) */
  blue: '#2a8cff',
});
const C = J3_COLOURS;

export const JOHN_J3_LOOK: HeroineLook = johnCasualLook({
  bottom: {
    fabric: fabric('athletic', C.pants),
    template: tights(),
    accents: [
      // (THE WAY ROUND HIS THIGH is measured round the line from his hip joint to his knee: high on his thigh what is
      //  drawn sits some 20 degrees further OUT than its number -- 46 is the front-outer of his thigh -- less so toward
      //  his knee. MEASURED by eye on the bake, 2026-12-16)
      // A BLACK PANEL over the front of each thigh, from under his hip down into his knee pad
      accent('sidePanel', { part: 'leg', colour: C.panel, around: 2, aroundEnd: 29, from: 0.07, to: 0.47, cornerCm: 5 }),
      // a black CARGO POCKET on the front-outer side of each thigh (in front of his holster, so it still shows) ...
      accent('sidePanel', { part: 'leg', colour: C.panel, around: 56, aroundEnd: 17, from: 0.14, to: 0.36, cornerCm: 1.2 }),
      // ... and its flap, darker, across its top
      accent('sidePanel', { part: 'leg', colour: C.flap, around: 56, aroundEnd: 17, from: 0.14, to: 0.195, cornerCm: 1 }),
      // KNEE PADS over the front of each knee
      accent('kneePad', { colour: C.pad, around: 0, aroundEnd: 52, from: 0.42, to: 0.585, cornerCm: 3.5, finish: { gloss: 0.45 } }),
    ],
  },
  top: {
    fabric: fabric('athletic', C.top),
    // (the builder's raglan tee: its sleeves, shoulders and neckband in its EDGING's colour; its neckline taken past the
    //  base of his neck, which makes the builder draw a COLLAR standing up his neck: 1.09 is about 4.5 cm of it, the
    //  builder's most is 5 cm at 1.1)
    trim: fabric('athletic', C.shoulders),
    template: template('teeRaglan', { ...SHIRT, neckFront: 1.09, sleeve: 0.3 }),
    accents: [
      // the ZIP down the middle of his front, from the top of his collar to his chest
      accent('sideStripe', { colour: C.zip, around: 0, aroundEnd: 0, from: 0.77, to: 1.2, widthCm: 0.6 }),
      // THE BLUE SHOULDER LINE, as J1's (j1.ts): from his collar back and out over the top of each shoulder to its point ...
      accent('sideStripe', { colour: C.blue, around: 92, aroundEnd: 70, from: 0.92, to: 1.1, widthCm: 0.45 }),
      // ... and on down the outer front of his sleeve to its end
      accent('armStripe', { colour: C.blue, around: 72, aroundEnd: 72, from: -0.2, to: 0.45, widthCm: 0.45 }),
      // blue piping round each sleeve's end
      accent('piping', { colour: C.blue, edge: 'sleeve', insetCm: 0.3, widthCm: 0.5 }),
      // A CHARCOAL PANEL down each side, from the hem up into his armpit, where it meets the charcoal raglan sleeve (and
      // covers the sleeve's ragged foot there: an accent is drawn over the piece's own drawn details) ...
      accent('sidePanel', { colour: C.shoulders, around: 90, aroundEnd: 20, from: -0.2, to: 0.82, cornerCm: 2.5 }),
      // ... a BLUE PANEL in it, from the hem up under his arm ...
      accent('sidePanel', { colour: C.blue, around: 100, aroundEnd: 9, from: -0.2, to: 0.6, cornerCm: 2 }),
      // ... and a thin blue line along the charcoal panel's front edge
      accent('sideStripe', { colour: C.blue, around: 70, aroundEnd: 70, from: -0.2, to: 0.78, widthCm: 0.35 }),
    ],
  },
  // (the chest's gap filled only to the base of his neck: above it the collar is the top's own; and his armpits, under
  //  the sleeves' foot: shared.ts `armpitFill`)
  fill: { neckFront: 1.0, armpits: true },
  palette: C.blue,
});
