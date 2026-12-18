// ============================================================================
// johnCasual/j6.ts -- JOHN'S J6, FIELD CASUAL (the board's "JOHN - CASUAL
// OPTIONS", docs/reference/outfits/mary-john-casual-options-m1-m6-j1-j6.jpg): an
// olive long-sleeve henley, its sleeves pushed up to his forearms over grey
// turned-back cuffs, grey piping along its raglan seams, a grey stripe over each
// shoulder and down each sleeve and grey panels down its sides; over charcoal
// cargo pants with flapped pockets and knee pads; black boots. shared.ts says how
// his outfits are made.
// ============================================================================
import type { HeroineLook } from '../../heroineLook';
import { accent, fabric, johnCasualLook, SHIRT, template, tights } from './shared';
import { SHIRT_HEM_BAND } from '@charb/sarahlab/topCut';

/** THE COLOURS (GAME TUNING, read off the board). */
export const J6_COLOURS = Object.freeze({
  henley: '#5e5d40',
  /** its stripes, side panels and cuffs */
  grey: '#8a8d91',
  pants: '#3d3f44',
  /** the pockets and knee pads: a shade darker than the pants */
  pad: '#303236',
  /** their stitched edges: a shade lighter */
  seam: '#585b61',
});
const C = J6_COLOURS;

/**
 * Where the henley ends up his trunk (0 his hip joints), in front and behind: under his belt all round, as the board's is
 * tucked (the game's belt is slung lower in front than behind: looks/gear.ts `beltLine`).
 */
const HEM = Object.freeze({ front: -0.06, back: 0.06 });

export const JOHN_J6_LOOK: HeroineLook = johnCasualLook({
  bottom: {
    fabric: fabric('athletic', C.pants),
    template: tights(),
    accents: [
      // a slanted front pocket's opening over each hip, from the waistband out to his side
      accent('legStripe', { colour: C.seam, around: 46, aroundEnd: 90, from: -0.16, to: 0.02, widthCm: 0.3 }),
      // a cargo pocket on the front-outside of each thigh (his holster is on its outside), its stitched edge lighter
      accent('sidePanel', { part: 'leg', colour: C.pad, border: C.seam, borderCm: 0.2, around: 62, aroundEnd: 20, from: 0.17, to: 0.36, cornerCm: 1 }),
      // its flap across the top of the pocket
      accent('sidePanel', { part: 'leg', colour: C.pants, border: C.seam, borderCm: 0.2, around: 62, aroundEnd: 21, from: 0.165, to: 0.215, cornerCm: 0.5 }),
      // knee pads, a little glossier than the pants, stitched round
      accent('kneePad', { colour: C.pad, border: C.seam, borderCm: 0.2, finish: { gloss: 0.4 }, around: 0, aroundEnd: 50, from: 0.4, to: 0.57, cornerCm: 3 }),
    ],
  },
  top: {
    fabric: fabric('jersey', C.henley),
    // the builder's henley (its placket down from the neck), its sleeves pushed up to his forearms; its hem its own
    // (`top: 'cropTee'`, the kind the builder draws a crop tee's hem by), under his belt, as the board's is tucked
    // (and a 2 cm stitched band at its hem, drawn live with its seam and fold: v0.2.213, liveHem.ts. The builder gives a
    //  shirt with a LENGTH one and a crop tee none, Char_B topCut.ts; asked for here as a template's own band is)
    template: template('henley', { ...SHIRT, top: 'cropTee', length: null, hemFront: HEM.front, hemBack: HEM.back, sleeve: 0.76, neckFront: 0.9, band: { hem: SHIRT_HEM_BAND } }),
    accents: [
      // grey piping along the raglan seams, from his armpit up to beside his collar, front and back
      accent('sideStripe', { colour: C.grey, around: 78, aroundEnd: 24, from: 0.74, to: 0.97, widthCm: 0.45 }),
      accent('sideStripe', { colour: C.grey, around: 102, aroundEnd: 156, from: 0.74, to: 0.97, widthCm: 0.45 }),
      // a grey stripe along the top of each shoulder, from his collar out to the point of his shoulder...
      accent('sideStripe', { colour: C.grey, around: 90, aroundEnd: 90, from: 0.9, to: 1.03, widthCm: 2.4 }),
      // ...and on down the outside of each sleeve to its cuff
      accent('armStripe', { colour: C.grey, around: 92, aroundEnd: 92, from: -0.05, to: 0.75, widthCm: 2.4 }),
      // a grey panel down each side, from under his arm to his hem
      accent('sidePanel', { colour: C.grey, around: 90, aroundEnd: 11, from: -0.2, to: 0.72, cornerCm: 1 }),
      // the sleeves' turned-back cuffs, grey
      accent('cuff', { colour: C.grey, from: 0.73, widthCm: 5 }),
    ],
  },
  fill: { neckFront: 0.9 },
  palette: null,
});
