// ============================================================================
// johnCasual/j1.ts -- JOHN'S J1, TECH TEE & UTILITY PANTS (the board's "JOHN -
// CASUAL OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg):
// a black short-sleeve tee with lime-green piping round its neck, a green line from
// the collar over each shoulder and down the outside of the sleeve, charcoal cuffs, a
// green panel down each side with a thin green line in front of it, over charcoal
// utility pants with a green line from each hip down the front of the thigh and on
// down the outside of the shin, black cargo pockets and knee pads; black boots.
// shared.ts says how his outfits are made.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, SHIRT, template, tights } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J1_COLOURS = Object.freeze({
  tee: '#151619',
  /** the tee's sleeve ends: a charcoal band, a shade lighter than the tee */
  cuff: '#2e3035',
  pants: '#222327',
  /** the cargo pockets: near black on the charcoal pants, their flaps darker still */
  pocket: '#131416',
  flap: '#0b0c0e',
  /** the knee pads: near black, a little glossy */
  pad: '#111214',
  /** the trim: the board's lime green (the colour a palette changes) */
  green: '#86cc2e',
});
const C = J1_COLOURS;

export const JOHN_J1_LOOK: HeroineLook = johnCasualLook({
  bottom: {
    fabric: fabric('athletic', C.pants),
    template: tights(),
    accents: [
      // (THE WAY ROUND HIS THIGH is measured round the line from his hip joint to his knee: high on his thigh what is drawn
      //  sits some 20-25 degrees further OUT than its number says -- 46 is the front-outer of his thigh, 64 its outside --
      //  less so toward his knee. MEASURED by eye on the bake, 2026-12-16.)
      // THE GREEN LINE DOWN EACH LEG, in three runs as the board draws it: from the side of his hip, by the pocket's
      // opening, sweeping round onto the front of his thigh ...
      accent('pinstripe', { colour: C.green, around: 52, aroundEnd: 18, from: -0.06, to: 0.2, widthCm: 0.5 }),
      // ... down the front-outer of his thigh into the top of his knee pad ...
      accent('pinstripe', { colour: C.green, around: 18, aroundEnd: 26, from: 0.2, to: 0.44, widthCm: 0.5 }),
      // ... and from under the knee pad's outer side down the outside of his shin, toward the back of his ankle
      accent('pinstripe', { colour: C.green, around: 46, aroundEnd: 106, from: 0.56, to: 0.98, widthCm: 0.5 }),
      // a CARGO POCKET on the front-outer side of each thigh (in front of his holster, so it still shows) ...
      accent('sidePanel', { part: 'leg', colour: C.pocket, around: 46, aroundEnd: 20, from: 0.15, to: 0.37, cornerCm: 1.2 }),
      // ... and its flap, darker, across its top
      accent('sidePanel', { part: 'leg', colour: C.flap, around: 46, aroundEnd: 20, from: 0.15, to: 0.205, cornerCm: 1 }),
      // KNEE PADS over the front of each knee, drawn after the green line so they cover its ends
      accent('kneePad', { colour: C.pad, around: 0, aroundEnd: 52, from: 0.41, to: 0.575, cornerCm: 3.5, finish: { gloss: 0.45 } }),
    ],
  },
  top: {
    fabric: fabric('jersey', C.tee),
    template: template('teeShort', { ...SHIRT, sleeve: 0.3 }),
    accents: [
      // green piping round the neck, just inside its rim
      accent('piping', { colour: C.green, edge: 'neck', insetCm: 0.3, widthCm: 0.45 }),
      // THE SHOULDER LINE: from his collar, a little in front of the side of his neck, back and out over the top of each
      // shoulder to its point (a stripe at one way round his trunk is where a plane through his middle meets him: high up,
      // that plane crosses the top of his shoulder) ...
      accent('sideStripe', { colour: C.green, around: 92, aroundEnd: 70, from: 0.92, to: 1.1, widthCm: 0.5 }),
      // ... and on down the outer front of his sleeve to its end
      accent('armStripe', { colour: C.green, around: 72, aroundEnd: 72, from: -0.2, to: 0.45, widthCm: 0.5 }),
      // A GREEN PANEL down each side, under his arm to the hem
      accent('sidePanel', { colour: C.green, around: 97, aroundEnd: 9, from: -0.2, to: 0.7, cornerCm: 2 }),
      // a thin green line in front of it, from the front of his armpit down to the hem
      accent('sideStripe', { colour: C.green, around: 66, aroundEnd: 74, from: -0.2, to: 0.74, widthCm: 0.45 }),
      // a charcoal band round each sleeve's end
      accent('piping', { colour: C.cuff, edge: 'sleeve', insetCm: 0.2, widthCm: 1.3 }),
    ],
  },
  // (the chest's gap filled under the tee, as every drawn top's, and his armpits under its sleeves' foot: shared.ts
  //  `armpitFill`)
  fill: { neckFront: SHIRT.neckFront, armpits: true },
  palette: C.green,
});
