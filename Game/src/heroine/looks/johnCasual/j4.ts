// ============================================================================
// johnCasual/j4.ts -- JOHN'S J4, UTILITY ROMPER (the board's "JOHN - CASUAL
// OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg): a
// black one-piece with short sleeves and legs to above his knees, orange
// shoulders, an orange zip line down its front, orange piping down his front,
// back and legs; bare legs and black boots. shared.ts says how his outfits are
// made.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, template } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J4_COLOURS = Object.freeze({
  suit: '#18191c',
  /** the trim: an orange (the colour a palette changes) */
  orange: '#ff7a1a',
});
const C = J4_COLOURS;

/** The one-piece: the builder's drawn catsuit, a mock collar up his neck, short sleeves and legs to above his knees. */
const ROMPER = template('bodysuitFull', { neckFront: 1.05, neckStyle: 'crew', sleeve: 0.3, legEnd: 0.36 });

export const JOHN_J4_LOOK: HeroineLook = johnCasualLook({
  // (a one-piece: it is his top, and there is nothing under it but the gap at his chest, filled in its own colour)
  bottom: null,
  top: {
    fabric: fabric('athletic', C.suit),
    template: ROMPER,
    accents: [
      // his shoulders and the tops of his sleeves
      accent('shoulderCap', { colour: C.orange, around: 90, aroundEnd: 110, from: -0.2, to: 0.18, cornerCm: 3 }),
      // the zip, down the middle of his front
      accent('sideStripe', { colour: C.orange, around: 0, aroundEnd: 0, from: 0.15, to: 1.08, widthCm: 0.4 }),
      // a line down each side of his front, from his shoulder to his leg
      accent('sideStripe', { colour: C.orange, around: 55, aroundEnd: 40, from: -0.1, to: 0.95, widthCm: 0.4 }),
      // a line down his spine
      accent('sideStripe', { colour: C.orange, around: 180, aroundEnd: 180, from: 0.2, to: 1.0, widthCm: 0.45 }),
      // a line down the outside of each leg
      accent('legStripe', { colour: C.orange, around: 90, aroundEnd: 90, from: -0.05, to: 0.33, widthCm: 0.45 }),
    ],
  },
  fill: { neckFront: 1.05 },
  palette: C.orange,
});
