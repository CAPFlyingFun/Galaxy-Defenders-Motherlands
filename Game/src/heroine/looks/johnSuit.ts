// ============================================================================
// johnSuit.ts -- JOHN'S ONE-PIECE SUIT: dark hunter green with neon green trim.
//
// Joshua (CLAUDE.md, JOHN: "LATER: a one-piece suit for him, dark hunter green
// or camouflage with neon trim"; 2026-11-28: dark hunter green with the neon
// first). Its style is the board of Mary's and John's suits (docs/reference/
// outfits/mary-john-catsuits-m1-m3-j1-j3.jpg): J1, the A.R.C.H. Engineer Suit,
// in his colours instead of its black: NEON SHOULDER YOKES over the tops of his
// shoulders and down the outside of his upper arms, a neon band down each SIDE,
// a neon line down each LEG that sweeps from the outside of his thigh round to
// the front of his shin, thin lines down his forearms, neon cuffs, and the
// A.R.C.H. emblem on his left chest (drawn live by the game: heroine/fast/
// emblem.ts, looks/gear.ts).
//
// HOW IT IS MADE, as Mary's catsuits are (marySuits.ts): ALL PAINT on his body
// (the builder's male base model), nothing new in 3D but his boots:
//   paint layer 1  THE ONE-PIECE: the builder's own drawn catsuit (its Full
//                  bodysuit, catsuit.ts `template`) with a mock collar up his
//                  neck, in the hunter green, the builder's smooth Flat cloth
//   paint layer 2  the gap the builder's tops leave at his chest, filled in the
//                  same green (john.ts does the same for his shirt)
//   paint layer 3  THE NEON, painted by code (paintMask.ts, suitShapes.ts):
//                  measured on his own trunk, arms and legs
// His head is his (johnHead.ts); his belt, guns and boots are the game's
// (looks/gear.ts `johnSuit`). His black and neon look (john.ts) stays his
// default; this is one he can be dressed in (Settings -> HEROINE -> John's outfit).
//
// THE CAMOUFLAGE ONE (`johnSuitCamo`): the same bake (looks/bakedAs.ts), its green
// covered by the game with a hunter camouflage picture (public/fabrics/hunter-
// camo-tile.png, made by scripts/make_camo_tile.py) wherever it is the suit's own
// green; the neon is left as it is.
//
// The measures (paintMask.ts): `along` up his TRUNK (0 his hip joints, 1 the base
// of his neck), down his LEG (0 the hip joint, about 0.47 the knee, 1 the ankle)
// or ARM (0 the shoulder joint, 1 the wrist); `turn` degrees round him (0 his
// front, +90 his outer side, 180 his back); widths in leg lengths (0.01 is about
// 8 mm on him). GAME TUNING, judged against the board.
// ============================================================================
import type { HeroineLook } from '../heroineLook';
import { plate, type LegPlace } from '../paintMask';
import { any, armStripe, band, cuff, painter, through, SIDE_PATH } from './suitShapes';
import { fillCleavage, template } from './catsuit';
import { JOHN_LOOK } from './john';

/** THE COLOURS (GAME TUNING): a dark hunter green and his neon green (the same neon as his black look's). */
export const JOHN_SUIT_COLOURS = Object.freeze({
  /** the suit: a dark hunter green */
  suit: '#26382a',
  /** the trim: his neon green */
  neon: '#39ff14',
});
const C = JOHN_SUIT_COLOURS;

/** His mock collar: the catsuit's neckline up his neck (1 the base of his neck; 1.1 its highest, about 5 cm up). */
const NECK_FRONT = 1.08;

/** A colour in the builder's smooth Flat cloth (its White dyed, as the builder saves one). */
const flat = (tint: string) => ({ family: 'flat', colour: 0, tint }) as const;
/** How much shows through (his own numbers: john.ts). */
const DETAIL = { mode: 'auto', material: null, override: { nipple: 0.45, navel: 0.8 } } as const;
/** A paint layer in one colour: a template's, or painted by code (its mask made when he loads: builderRoom.ts). */
const layer = (tint: string, t: ReturnType<typeof template> | null = null) => ({
  choice: { fabric: flat(tint), match: true, trim: flat(tint), stitch: 1, opacity: 1 },
  detail: DETAIL, template: t, mask: '',
});

// ------------------------------------------------------------------ the neon shapes

/**
 * THE SHOULDER YOKE on his trunk: over the top of each shoulder from the side of his collar (J1's green shoulders), kept
 * to the top: in DEGREES round him (his trunk is narrow near his neck: a width in lengths would run across his chest),
 * and not down onto his chest, where his trunk's measure is shallow and uneven and the yoke's front edge came out torn
 * (the first bake, 2026-11-28: from 0.86 up, 34 degrees wide).
 */
const yokeOnTrunk = (p: LegPlace): number =>
  plate(p, { from: 0.9, to: 1.04, centre: 106, widthTop: 14, widthBottom: 30, corner: 0.02 });
/**
 * ...and on his arm: from over his shoulder joint down the outside of his upper arm, to a point above his elbow. Its top
 * is wide and reaches up over his shoulder, and the trunk's part reaches out to it, so where his skin stops being
 * measured as trunk and starts being measured as arm both say "inside": no edge is drawn along that seam (an edge there
 * came out as a notch, 2026-11-28).
 */
const yokeOnArm = (p: LegPlace): number =>
  band(p, { from: -0.15, to: 0.42, path: () => 90, half: through([[-0.15, 0.11], [0.12, 0.07], [0.42, 0.008]]) });

/**
 * THE SIDE BAND: from under his arm down his side (the side path of Mary's suits), in at his waist, out over his hip.
 * PAINTED. (Tried drawn live, as Mary's side bands are, liveBand.ts, 2026-11-28: on his body its edges came out torn and
 * thin lines ran along his arms; his belly never grows, so the live band's reason, a band that keeps its width over a
 * growing bump, is not his.)
 */
const sideStripe = (p: LegPlace): number =>
  band(p, { from: -0.05, to: 0.82, path: SIDE_PATH, half: through([[-0.05, 0.012], [0.3, 0.02], [0.5, 0.02], [0.82, 0.01]]) });

/** THE LEG LINE: from the outside of his hip down his thigh, sweeping round the outside of his knee to the front of his shin. */
const LEG_SWEEP = through([[-0.05, 82], [0.22, 80], [0.4, 62], [0.5, 34], [0.62, 16], [0.97, 8]]);
const legLine = (p: LegPlace): number => band(p, { from: -0.05, to: 0.95, path: LEG_SWEEP, half: () => 0.0075 });

/** ONE NEON LAYER: his yokes, side bands, leg lines, forearm lines and cuffs. */
const NEON = painter({
  trunk: (p) => any(yokeOnTrunk(p), sideStripe(p)),
  leg: (p) => legLine(p),
  // (the forearm's line from his elbow down the outside to his cuff; the cuff round his wrist)
  arm: (p) => any(yokeOnArm(p), armStripe(p, 0.0055, 0.5), cuff(p, 0.03)),
});

// ------------------------------------------------------------------ the look

/**
 * JOHN'S ONE-PIECE SUIT in a body colour and a trim colour: his body and head (john.ts), the catsuit, the trim painted
 * on. `palette`: its trim is the accent a palette changes (looks/palettes.ts).
 */
function johnSuitLook(suit: string, neon: string, palette = false): HeroineLook {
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
        // 1. the one-piece: the builder's drawn catsuit, a mock collar up his neck
        layer(suit, template('bodysuitFull', { neckFront: NECK_FRONT, neckStyle: 'crew' })),
        // 2. (painted by code, below: the gap at his chest filled in the suit's colour)
        layer(suit),
        // 3. (painted by code, below: the trim)
        layer(neon),
        null, null, null,
      ],
    },
    // (layer 1 the builder's template; 2 the chest gap, as john.ts fills his shirt's: from half way up his trunk, 70
    //  degrees either side of his front; 3 the trim)
    maskPainters: [null, fillCleavage(NECK_FRONT, 0.5, 70), NEON],
    noCleavageBridge: true,
    // (the room's unnamed sheet over the crotch, in the skin's colour, is left out: heroineLook.ts)
    onlyNamedPieces: true,
    ...(palette ? { palette: { accent: neon } } : {}),
    // (his paint measured as when his suit was approved: heroineLook.ts)
    paintWithoutShapes: true,
  };
}

/** JOHN IN HIS ONE-PIECE SUIT: the catsuit in hunter green, the neon painted on. */
export const JOHN_SUIT_LOOK: HeroineLook = johnSuitLook(C.suit, C.neon);

/**
 * THE BLACK ONE (Joshua, 2026-12-09: matching colour options for Mary and John, "use the existing catsuit designs"):
 * the board's J1 as it is drawn there, BLACK (Mary's catsuits' black, marySuits.ts) with his neon trim, and that trim
 * the accent a palette changes (looks/palettes.ts), so he can match her suits in any of their colours. His hunter
 * green suit stays as it is (a hunter green trim would be lost on it).
 */
export const JOHN_SUIT_BLACK = '#121316';
export const JOHN_SUIT_BLACK_LOOK: HeroineLook = johnSuitLook(JOHN_SUIT_BLACK, C.neon, true);
