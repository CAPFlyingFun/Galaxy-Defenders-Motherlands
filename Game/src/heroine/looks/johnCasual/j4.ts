// ============================================================================
// johnCasual/j4.ts -- JOHN'S J4, UTILITY ROMPER (the board's "JOHN - CASUAL
// OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg, and
// its back view in the small panel at the bottom right): a black one-piece with
// short sleeves and legs to a hand above his knees; orange shoulders and the
// fronts of his sleeves, orange panels down his sides, an orange zip down his
// front, thin orange lines down his chest, his back (his spine, a yoke over his
// shoulder blades, down each side) and his legs, front and back; bare legs and
// black boots. shared.ts says how his outfits are made.
//
// HOW IT IS BUILT: the builder's drawn catsuit (its Full bodysuit) with its legs
// cut short, and OVER it, in the same black cloth, the builder's athletic shorts:
// they give the romper its waistband and its legs' hems, and they carry the lines
// on its shorts part (a piece takes at most eight accents, and the top half uses
// all eight of the catsuit's). Its legs end a little higher than the shorts', so
// the shorts' hems are the edge you see.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, template, type Accent } from './shared';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J4_COLOURS = Object.freeze({
  suit: '#1d1e21',
  /** the trim: a burnt orange (the colour a palette changes) */
  orange: '#e8741f',
});
const C = J4_COLOURS;

/** Where its legs end (shares of his leg: his knee about 0.47): a hand above his knee, as the board's. */
const LEG_END = 0.36;

/** The one-piece: the builder's drawn catsuit, a mock collar up his neck, short sleeves and its legs ending under the shorts' hems. */
const ROMPER = template('bodysuitFull', { neckFront: 1.05, neckStyle: 'crew', sleeve: 0.3, legEnd: LEG_END - 0.02 });

/** Its shorts part, drawn over the one-piece in the same cloth: the builder's athletic shorts, their waistband and hems. */
const SHORTS = template('shortsMale', { legEnd: LEG_END });

/** The zip, down the middle of his front from his crotch to the top of his collar. */
const ZIP: Accent = accent('sideStripe', { colour: C.orange, around: 0, aroundEnd: 0, from: 0.1, to: 1.08, widthCm: 0.45 });

/**
 * THE ZIP ACROSS THE GAP AT HIS CHEST. The builder's drawn tops leave a gap down the middle of his chest (where a woman's
 * cleavage is, which it bridges with a sheet his outfits leave out), and shared.ts fills it in the suit's own black on
 * paint layer 2, UNDER the one-piece (`johnCasualLook`'s `fill`). So the zip drawn on the one-piece stopped there: a hand's
 * length of it missing between his pecs (pictured). The same zip is drawn on the fill as well (the builder draws a
 * hand-painted layer's accents inside its own paint, as a template's), and the two meet exactly: they are one line on his
 * body.
 */
function withZipOverGap(look: HeroineLook, zip: Accent): HeroineLook {
  const clothes = look.clothes as { readonly layers: readonly ({ readonly choice: object } | null)[] };
  return {
    ...look,
    clothes: {
      ...clothes,
      // (layer 2, index 1, is the fill: shared.ts `johnCasualLook`)
      layers: clothes.layers.map((layer, i) => (i === 1 && layer ? { ...layer, choice: { ...layer.choice, accents: [zip] } } : layer)),
    },
  };
}

export const JOHN_J4_LOOK: HeroineLook = withZipOverGap(johnCasualLook({
  // (a one-piece: it is his top, and there is nothing under it but the gap at his chest, filled in its own colour; it
  //  has no shirt's hem to draw live, liveHem.ts)
  liveHem: false,
  bottom: null,
  top: {
    fabric: fabric('athletic', C.suit),
    template: ROMPER,
    accents: [
      // the front of each sleeve, orange, to a black cuff 3 cm deep (the back of it is the suit's black, as the board's back view)
      accent('shoulderCap', { colour: C.orange, around: 35, aroundEnd: 75, from: -0.2, to: 0.255, cornerCm: 0 }),
      // the front of each shoulder, orange out from a seam that runs from the front of his armpit up and round toward his
      // collar: a wide stripe whose inner edge is that seam (its outer edge is cut off where his arm begins). It stops
      // short of his neck: near his neck his trunk is narrow, and a stripe's round end reaching it spread across the
      // whole front of his collar (pictured), so a black yoke runs round his collar, as the board's black front does. Its
      // low end starts at his side, not behind it (from 95 degrees round its round end showed as an orange blob on his back)
      accent('sideStripe', { colour: C.orange, around: 86, aroundEnd: 62, from: 0.73, to: 0.9, widthCm: 11 }),
      // a panel down each side, from under his arm to his waist
      accent('sidePanel', { colour: C.orange, around: 80, aroundEnd: 16, from: 0.16, to: 0.74, cornerCm: 1 }),
      // the zip (and on the fill at his chest: `withZipOverGap`)
      ZIP,
      // a thin line down each side of his front, inside the side panel
      accent('sideStripe', { colour: C.orange, around: 46, aroundEnd: 52, from: 0.12, to: 0.68, widthCm: 0.45 }),
      // a line down his spine
      accent('sideStripe', { colour: C.orange, around: 180, aroundEnd: 180, from: 0.12, to: 0.92, widthCm: 0.6 }),
      // from the top of his spine out over each shoulder blade to his shoulder (the board's yoke behind)
      accent('sideStripe', { colour: C.orange, around: 178, aroundEnd: 118, from: 0.86, to: 0.96, widthCm: 0.5 }),
      // a line down each side of his back
      accent('sideStripe', { colour: C.orange, around: 140, aroundEnd: 128, from: 0.12, to: 0.72, widthCm: 0.45 }),
    ],
  },
  over: [{
    // the shorts part: its waistband and hems the builder's own, its lines the board's
    fabric: fabric('athletic', C.suit),
    template: SHORTS,
    accents: [
      // the zip carried on through the waistband
      accent('sideStripe', { colour: C.orange, around: 0, aroundEnd: 0, from: 0, to: 0.3, widthCm: 0.45 }),
      // the chest's thin lines carried on through the waistband
      accent('sideStripe', { colour: C.orange, around: 46, aroundEnd: 46, from: 0, to: 0.3, widthCm: 0.45 }),
      // a line down the front of each leg to its hem
      accent('legStripe', { colour: C.orange, around: 28, aroundEnd: 40, from: -0.2, to: 0.45, widthCm: 0.5 }),
      // a pocket's curve over each hip, sweeping out to his side
      accent('legStripe', { colour: C.orange, around: 58, aroundEnd: 96, from: -0.2, to: 0.1, widthCm: 0.45 }),
      // a line across the top of his seat, under the waistband (a panel a centimetre tall)
      accent('sidePanel', { colour: C.orange, around: 180, aroundEnd: 52, from: 0.06, to: 0.07, cornerCm: 0 }),
      // down each side of his seat and the back of each leg to its hem
      accent('legStripe', { colour: C.orange, around: 128, aroundEnd: 150, from: -0.2, to: 0.45, widthCm: 0.5 }),
    ],
  }],
  fill: { neckFront: 1.05 },
  palette: C.orange,
}), ZIP);
