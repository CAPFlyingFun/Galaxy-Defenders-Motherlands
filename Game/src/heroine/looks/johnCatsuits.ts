// ============================================================================
// johnCatsuits.ts -- JOHN'S OTHER TWO ONE-PIECE SUITS from the board of Mary's
// and John's suits (docs/reference/outfits/mary-john-catsuits-m1-m3-j1-j3.jpg):
// J2, the CAVERN EXPLORER (dark navy, sky-blue shoulders, thin blue piping down
// his arms and sides, a blue panel down the outside of each thigh, blue rings
// round his knees, lines down his shins) and J3, the FIELD OPERATIVE (black,
// olive-green shoulders and side panels, grey wedges either side of his collar,
// green lines down his forearms, a grey stripe down the outside of each thigh).
// J1, the A.R.C.H. Engineer Suit, is johnSuit.ts.
//
// Joshua, 2026-12-16: "Can you next, start on the remaining outfits for John?
// Grab the latest CCBS update".
//
// HOW THEY ARE MADE: his body and head (john.ts), the builder's own drawn catsuit
// (its Full bodysuit, catsuit.ts `template`) with a mock collar up his neck, and
// every stripe, ring and panel one of THE BUILDER'S OWN ACCENTS (builder v0.9.94,
// Char_B sarahlab/accents.ts), kept on the catsuit's layer as a CCBS save keeps
// them. The builder draws an accent FOR EACH PIXEL, inside the piece's own cloth,
// so the bake keeps its edges as sharp as its picture (the game's own painted
// shapes, suitShapes.ts, are one number a point of his skin). A save of these
// clothes opens in the builder as they are, to be tweaked there.
//
// The measures (accents.ts's header): `along` up his TRUNK (0 his hip joints, 1
// the base of his neck), down his LEG (0 the hip joint, about 0.47 the knee, 1 the
// ankle) or ARM (0 the shoulder joint, 1 the wrist); `around` in degrees round the
// part (0 its front, 90 its outer side, 180 its back), the same on both sides;
// widths in centimetres. All of it GAME TUNING, judged against the board.
// ============================================================================
import type { HeroineLook } from '../heroineLook';
import { accentPreset, type Accent } from '@charb/sarahlab/accents';
import { fillCleavage, template } from './catsuit';
import { JOHN_LOOK } from './john';

/** THE COLOURS (GAME TUNING, read off the board). */
export const JOHN_CATSUIT_COLOURS = Object.freeze({
  /** J2: the suit a dark navy, its trim a sky blue */
  caveSuit: '#1a2232',
  caveBlue: '#36a6dc',
  /** J3: the suit black, its trim an olive green and a mid grey */
  fieldSuit: '#141517',
  fieldGreen: '#7c9a2c',
  fieldGrey: '#6f7276',
});
const C = JOHN_CATSUIT_COLOURS;

/** His mock collar: the catsuit's neckline up his neck (as his J1 suit's, johnSuit.ts). */
const NECK_FRONT = 1.08;

/** A colour in the builder's smooth Flat cloth (its White dyed, as the builder saves one). */
const flat = (tint: string) => ({ family: 'flat', colour: 0, tint }) as const;
/** How much shows through (his own numbers: john.ts). */
const DETAIL = { mode: 'auto', material: null, override: { nipple: 0.45, navel: 0.8 } } as const;

/** One of the builder's accents: a preset of its editor's ADD (accents.ts `ACCENT_PRESETS`) with its own numbers. */
export function accent(preset: string, change: Partial<Accent>): Accent {
  const start = accentPreset(preset);
  if (!start) throw new Error(`[johnCatsuits] the builder has no accent preset '${preset}'`);
  return { ...start, ...change };
}

/**
 * A paint layer in one colour: a template's (or, with none, painted by code: its mask made when he loads, builderRoom.ts)
 * with the builder's accents drawn over it.
 */
export const accentLayer = (tint: string, t: ReturnType<typeof template> | null, accents: readonly Accent[] = []) => ({
  choice: { fabric: flat(tint), match: true, trim: flat(tint), stitch: 1, opacity: 1, ...(accents.length ? { accents } : {}) },
  detail: DETAIL, template: t, mask: '',
});

/**
 * JOHN IN A ONE-PIECE SUIT with the builder's accents on it: under it (layer 1) the gap the builder's drawn tops leave at
 * his chest, filled in the suit's colour (painted by code, as his J1 suit's is; under the suit, so its accents are
 * never covered); over it (layer 2) the catsuit, a mock collar up his neck, and its accents. `palette`: the accent
 * colour a palette changes (looks/palettes.ts).
 */
function johnCatsuit(suit: string, accents: readonly Accent[], palette: string | null): HeroineLook {
  return {
    ...JOHN_LOOK,
    // (a catsuit: no shirt, so no shirt's hem drawn live, liveHem.ts)
    liveHem: false,
    clothes: {
      ...(JOHN_LOOK.clothes as object),
      // (the outfit's NAME stays his own: one the builder does not know makes it put its default clothes on)
      // (his boots are the game's: looks/gear.ts)
      shoes: 'none',
      detail: { nipple: null, navel: null },
      layers: [
        // 1. (painted by code, below: the gap at his chest filled in the suit's colour)
        accentLayer(suit, null),
        // 2. the one-piece: the builder's drawn catsuit, a mock collar up his neck, and its accents
        accentLayer(suit, template('bodysuitFull', { neckFront: NECK_FRONT, neckStyle: 'crew' }), accents),
        null, null, null, null,
      ],
    },
    // (layer 1 the chest gap, as john.ts fills his shirt's: from half way up his trunk, 70 degrees either side of his front)
    maskPainters: [fillCleavage(NECK_FRONT, 0.5, 70), null],
    noCleavageBridge: true,
    // (the room's unnamed sheet over the crotch, in the skin's colour, is left out: heroineLook.ts)
    onlyNamedPieces: true,
    ...(palette ? { palette: { accent: palette } } : {}),
  };
}

// ------------------------------------------------------------------ J2: the Cavern Explorer

/** J2's accents, all in its sky blue (the colour a palette changes). */
const CAVE: readonly Accent[] = [
  // his shoulders' tops and the outside of his upper arms, down to a third of the way to his elbow
  accent('shoulderCap', { colour: C.caveBlue, around: 90, aroundEnd: 105, from: -0.2, to: 0.2, cornerCm: 3 }),
  // a thin line on down the outside of each arm to his wrist
  accent('armStripe', { colour: C.caveBlue, around: 90, aroundEnd: 90, from: 0.18, to: 0.97, widthCm: 0.55 }),
  // a thin line from his hip up his side, curving round onto his chest toward the front of his shoulder (the board's
  // lines from his shoulders down his chest to his waist)
  accent('sideStripe', { colour: C.caveBlue, around: 88, aroundEnd: 44, from: 0.18, to: 0.94, widthCm: 0.55 }),
  // a blue stripe down the outside of each thigh, hip to above his knee
  accent('legStripe', { colour: C.caveBlue, around: 90, aroundEnd: 90, from: -0.04, to: 0.4, widthCm: 3 }),
  // a blue ring round each kneecap: a pad of the suit's own colour, edged blue
  accent('kneePad', { colour: C.caveSuit, border: C.caveBlue, borderCm: 0.5, around: 0, aroundEnd: 42, from: 0.42, to: 0.55, cornerCm: 3.5 }),
  // a line from under his knee down his shin, sweeping from its front to its outside
  accent('legStripe', { colour: C.caveBlue, around: 18, aroundEnd: 70, from: 0.58, to: 0.97, widthCm: 0.55 }),
  // a thin piping round his collar
  accent('piping', { colour: C.caveBlue, edge: 'neck', insetCm: 0.8, widthCm: 0.4 }),
];

/** J2, THE CAVERN EXPLORER: dark navy, sky-blue trim. */
export const JOHN_CAVE_LOOK: HeroineLook = johnCatsuit(C.caveSuit, CAVE, C.caveBlue);

// ------------------------------------------------------------------ J3: the Field Operative

/** J3's accents: olive green (the colour a palette changes) and grey. */
const FIELD: readonly Accent[] = [
  // his shoulders and the outside of his upper arms, half way to his elbow
  accent('shoulderCap', { colour: C.fieldGreen, around: 90, aroundEnd: 110, from: -0.2, to: 0.3, cornerCm: 4 }),
  // a wide panel down each side, from under his arm to his hip
  accent('sidePanel', { colour: C.fieldGreen, around: 90, aroundEnd: 30, from: 0.06, to: 0.8, cornerCm: 5 }),
  // a grey V from the tops of his shoulders down to his chest under his collar
  accent('sideStripe', { colour: C.fieldGrey, around: 6, aroundEnd: 78, from: 0.85, to: 0.98, widthCm: 2 }),
  // a green line down the outside of each forearm
  accent('armStripe', { colour: C.fieldGreen, around: 100, aroundEnd: 100, from: 0.52, to: 0.95, widthCm: 0.9 }),
  // a grey stripe down the outside of each thigh
  accent('legStripe', { colour: C.fieldGrey, around: 90, aroundEnd: 90, from: 0.0, to: 0.45, widthCm: 2.6 }),
];

/** J3, THE FIELD OPERATIVE: black, olive green and grey. */
export const JOHN_FIELD_LOOK: HeroineLook = johnCatsuit(C.fieldSuit, FIELD, C.fieldGreen);
