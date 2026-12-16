// ============================================================================
// johnCasual/j2.ts -- JOHN'S J2, TRAINING TANK SET (the board's "JOHN - CASUAL
// OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg, and
// its back view in the small panel at the bottom right): a navy-black tank with
// blue binding round its neck and armholes, a blue panel down each side with a
// thin blue seam in front of it and another down his back, over dark grey cargo
// pants with pockets and knee pads, a blue band across the back of the waist and
// a blue line down the back of each thigh; black boots. shared.ts says how his
// outfits are made.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, SHIRT, template, tights } from './shared';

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

export const JOHN_J2_LOOK: HeroineLook = johnCasualLook({
  bottom: {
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
  },
  top: {
    fabric: fabric('athletic', C.tank),
    // (the builder's drawn TANK: its straps and armholes are its outline's; its neck a round scoop, raised here toward a
    //  crew as the board's is. Its outline is laid out for her body: on his broader chest the strap meets the armhole in
    //  a small step at the front, and the armhole's foot runs along the row where his arm's skin meets his side's. Its
    //  SLEEVELESS SHIRT was tried instead: a cap sleeve over his shoulder, ragged under his arm, a hairline across it)
    template: template('tank', { ...SHIRT, neckFront: 0.93 }),
    accents: [
      // blue binding round the neck and armholes, over the outline's own bound edge (a drawn tank's outline is one edge:
      // its neck, its straps and its armholes)
      accent('piping', { colour: C.blue, edge: 'neck', insetCm: 0.1, widthCm: 0.85 }),
      // A BLUE PANEL down each side, under his arm to the hem
      accent('sidePanel', { colour: C.blue, around: 94, aroundEnd: 13, from: -0.2, to: 0.62, cornerCm: 2.5 }),
      // a thin blue seam in front of it, from the front of his armpit down to the hem ...
      accent('sideStripe', { colour: C.blue, around: 66, aroundEnd: 72, from: -0.2, to: 0.72, widthCm: 0.35 }),
      // ... and one behind it, down his back from his armpit to the panel's widening low on his back
      accent('sideStripe', { colour: C.blue, around: 122, aroundEnd: 126, from: 0.15, to: 0.72, widthCm: 0.35 }),
      // the panel widens round his back low down (the board's back view: blue at the lower back's sides)
      accent('sidePanel', { colour: C.blue, around: 112, aroundEnd: 16, from: -0.2, to: 0.3, cornerCm: 3 }),
    ],
  },
  // (the gap the builder's drawn tops leave at his chest, filled under the tank up to its neckline: only near the middle
  //  of his chest, clear of the armholes)
  fill: { neckFront: 0.93, from: 0.5, half: 30 },
  palette: C.blue,
});
