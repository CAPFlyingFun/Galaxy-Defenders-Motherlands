// ============================================================================
// cast.ts -- THE PEOPLE ROUND MARY AND JOHN: Marcus, Lena, Theo and Dana, the
// opening demo's cast, each one's own face on one of the outfits the game has.
//
// (Joshua, 2026-12-23, approving the Build Plan's picks: "own faces for all
// four, shown to me before they go in"; Lena the builder's own Lena look with
// purple trim; Dana in the light gray henley set.)
//
// THESE LOOKS ARE NEVER WORN IN THE GAME and are not in Settings. They are what
// the cast's light models are MADE from: scripts/make_cast.py bakes each one as
// any look is baked, exports it with the same exporter as TOTL's Mary and John
// (export/totlExport.ts) into public/cast/<id>.glb, about 1 MB each, and takes
// the bake's own folder away again (8 MB each, not wanted on the site). The game
// draws those files (story/cast/).
//
// HOW A PERSON IS MADE HERE
//   * THE BODY is Mary's or John's own (the builder's two bodies), so every clip,
//     bone and pose fits them.
//   * THE HEAD is the builder's own words (hair, eyes, brows, lips, facial hair,
//     its face sliders), as maryHead.ts and johnHead.ts are.
//   * THE SKIN TONE, HEIGHT AND BUILD are the Appearance settings' own (looks/
//     appearance.ts): laid on as the model is exported (`CAST_APPEARANCE`), not baked.
//   * THE OUTFIT is one the game has, its trim's colour changed (`inColours`).
//
// ALL OF IT IS GAME TUNING, by eye, for Joshua to judge from pictures.
// ============================================================================
import type { HeroineLook } from '../heroineLook';
import { JOHN_FIELD_LOOK } from './johnCatsuits';
import { JOHN_SUIT_BLACK_LOOK } from './johnSuit';
import { MARY_RESEARCH_SUIT_LOOK, MARY_SUIT_COLOURS } from './marySuits';
import { MARY_CASUAL_HENLEY_LOOK } from './casualSets';

/** The trims, so the game's gear (gear.ts) and the stand-ins can match them. */
export const CAST_TRIM = Object.freeze({
  /** Marcus: the field operative's olive, as the suit has it. */
  marcus: '#7c9a2c',
  /** Lena: purple (Joshua's pick; teal is Mary's). */
  lena: '#9a5cf0',
  /** Theo: surveyor's orange. */
  theo: '#ff8a1e',
  /** Dana: her henley's violet, as Joshua saved it. */
  dana: '#8a45d0',
});

/** An outfit with some of its colours changed: each `[from, to]` wherever the outfit names it (its paint, its live band). */
function inColours(look: HeroineLook, swaps: readonly (readonly [string, string])[]): Partial<HeroineLook> {
  const swap = <T>(part: T): T => {
    let text = JSON.stringify(part);
    for (const [from, to] of swaps) text = text.split(from).join(to);
    return JSON.parse(text) as T;
  };
  return {
    clothes: swap(look.clothes),
    // (the band's path is code, not data: only its colour is changed)
    ...(look.liveBand ? { liveBand: { ...look.liveBand, colour: swap(look.liveBand.colour) } } : {}),
  };
}

/** A person: an outfit's look, a head on it, how far the upper lids are lowered as baked, and rosy cheeks. */
function person(name: string, look: HeroineLook, head: object, lids: number, blush: number, change: Partial<HeroineLook> = {}): HeroineLook {
  const { palette: _palette, ...plain } = look;   // (their trim is their own: no palette mask is needed)
  return {
    ...plain, ...change, name,
    body: { ...look.body, head } as HeroineLook['body'],
    ...(blush ? { skinMarks: { blush } } : {}),
    bakedFace: { upperLids: lids },
  };
}

// ------------------------------------------------------------------ Marcus Hale

/**
 * MARCUS HALE, expedition leader: "calm, short orders, checks on everyone". The oldest of the team: close-cropped
 * hair, a short beard, a square jaw, heavy brows; John's J3 field suit, black and olive.
 */
const MARCUS_HEAD = {
  hair: { style: 'buzz', length: 1, colour: '#2b2725' },
  eyes: { colour: '#4a2f1c', inner: '#6a4526', innerSize: 0.4 },
  brows: { colour: '#1d1713', amount: 1, straight: 0.4, thick: 0.4, tilt: 1, arch: 0.2 },
  lips: { colour: null, amount: 0.8 },
  lashes: 0.8,
  face: {
    faceWidth: 0.1, faceLength: 0.2, jawWidth: 0.45, jawCorner: 0.35, chinWidth: 0.5, chinForward: 0.2, cheekFullness: 0.1, cheekbones: 0.3,
    noseWidth: 1, noseBridge: 0.2, noseLength: 0.2, lipFullness: 0.8, eyeSize: -0.7, eyeTilt: -0.7, browHeight: -1, eyeDepth: 0.5, earSize: 0.6,
  },
  beard: { style: 'short', colour: '#2a2320', amount: 0.55 },
  detail: { crease: 0.6, smile: 0.8, philtrum: 0.4 },
} as const;

// ------------------------------------------------------------------ Dr. Lena Ortiz

/**
 * DR. LENA ORTIZ, researcher: "fast and curious". THE BUILDER'S OWN LENA (Char_B docs/reference/lena/, its ROUND face
 * and its wavy low ponytail in black, both made for her there), big dark brown eyes, warm cheeks; Mary's M1 research
 * suit with purple trim.
 */
const LENA_HEAD = {
  hair: { style: 'wavy-ponytail', length: 1, colour: '#17141a' },
  eyes: { colour: '#4a2a17', inner: '#7a4a26', innerSize: 0.45 },
  brows: { colour: '#1b1412', amount: 1, arch: 0.3, thick: 0.35 },
  lips: { colour: '#b9605a', amount: 0.6 },
  lashes: 1,
  // (the builder's ROUND face, faceShapes.ts FACE_TYPES "ROUND is the first character's (Lena...)")
  face: {
    faceWidth: 0.6, faceLength: -0.5, jawCorner: -0.8, jawWidth: 0.2, chinLength: -0.4, chinWidth: 0.4, cheekFullness: 1, cheekbones: -0.4,
    noseLength: -0.3, eyeSize: 0.4, lipFullness: 0.3, noseTip: 0.4,
  },
  detail: { crease: 0.5, smile: 0.35, philtrum: 0.5 },
} as const;

// ------------------------------------------------------------------ Theo Park

/**
 * THEO PARK, surveyor: "quiet, says little, always right about the rock". The youngest: lean, a longer face, black hair in
 * a side part, clean-shaven, straight brows; John's black one-piece suit with orange trim.
 */
const THEO_HEAD = {
  hair: { style: 'side-part', length: 1, colour: '#17130f' },
  eyes: { colour: '#3a2415', inner: '#5a3a20', innerSize: 0.35 },
  brows: { colour: '#17110d', amount: 0.9, straight: 0.6, tilt: 0.9 },
  lips: { colour: null, amount: 0.7 },
  lashes: 0.7,
  face: {
    faceWidth: -0.3, faceLength: 0.35, jawWidth: -0.35, jawCorner: -0.2, chinWidth: -0.2, cheekFullness: 0.2, cheekbones: 0.5,
    noseWidth: 0.3, noseBridge: -0.3, noseLength: -0.1, lipFullness: 0.4, eyeSize: -0.6, eyeTilt: -0.1, browHeight: -0.5, earSize: 0.3,
  },
  detail: { crease: 0.15, smile: 0.2, philtrum: 0.4 },
} as const;

// ------------------------------------------------------------------ Dana

/**
 * DANA, Mary's colleague: "friendly, on her second coffee". Light brown hair up in a bun (the builder's bob was
 * tried: it came out with holes down its sides), blue-gray eyes, a soft face, a few freckles; the casual M3 set (light gray henley, violet trim), with flat ankle boots for the office.
 */
const DANA_HEAD = {
  hair: { style: 'high-bun', length: 1, colour: '#7a4e2c' },
  eyes: { colour: '#6d8fa6', inner: '#9aa88a', innerSize: 0.4 },
  brows: { colour: '#5b3b22', amount: 0.9, arch: 0.2 },
  lips: { colour: '#c0706a', amount: 0.5 },
  lashes: 0.9,
  face: {
    faceWidth: 0.25, faceLength: -0.1, cheekFullness: 0.6, jawCorner: -0.5, chinForward: -0.1, chinWidth: -0.2, noseTip: 0.5, noseBridge: -0.2,
    lipFullness: 0.2, eyeSize: -0.1, eyeTilt: -0.6, browHeight: -0.7, mouthWidth: 0.4,
  },
  marks: { amount: 0.3, size: 0.25, colour: null, nose: true, cheeks: true, forehead: false, shoulders: false },
  detail: { crease: 0.55, smile: 0.5, philtrum: 0.4 },
} as const;

/** The four, under the names the bake, the lab and scripts/make_cast.py know them by. */
export const CAST_LOOKS: Readonly<Record<string, HeroineLook>> = {
  castMarcus: person('Marcus', JOHN_FIELD_LOOK, MARCUS_HEAD, 0.2, 0),
  castLena: person('Lena', MARY_RESEARCH_SUIT_LOOK, LENA_HEAD, 0.08, 0.45,
    inColours(MARY_RESEARCH_SUIT_LOOK, [[MARY_SUIT_COLOURS.research.teal, CAST_TRIM.lena]])),
  castTheo: person('Theo', JOHN_SUIT_BLACK_LOOK, THEO_HEAD, 0.2, 0,
    inColours(JOHN_SUIT_BLACK_LOOK, [['#39ff14', CAST_TRIM.theo]])),
  castDana: person('Dana', MARY_CASUAL_HENLEY_LOOK, DANA_HEAD, 0.13, 0.3,
    // (her boots are the game's: gear.ts `castDana`)
    { clothes: { ...(MARY_CASUAL_HENLEY_LOOK.clothes as object), shoes: 'none' } }),
};
