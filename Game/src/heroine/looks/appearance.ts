// ============================================================================
// appearance.ts -- A CHARACTER'S APPEARANCE: hair, eyes, brows, skin, height, width and build, on any outfit.
//
// Joshua, 2026-12-12 (TOTL card 02.01, "Simple modular character customization"): "Expand our existing in-game
// character customization without recreating the entire CCBS editor. Existing hairstyles and hair colors. Eye colors.
// Eyebrow and skin colors, if straightforward. Basic height, body width and general body build controls. Independent
// saved appearances for each character. A simple random appearance option... For TOTL, our main married couple will be
// Nathan and Aurora Sterling, both with medium-to-dark brown hair. Nathan should have hair by default... keep Mary and
// John's existing GDM identities and defaults separate."
//
// ONE RECORD A CHARACTER, every part a short key (what Settings keeps, what a save or a game is handed):
//   hair    a style and a colour (hairChoices.ts: the builder's own files and swatches; 'own' the outfit's own)
//   eyes    one of EYE_COLOURS (an outer colour and the ring round the pupil, as the builder draws a two-tone iris)
//   brows   'hair' (follow the hair's colour, as the builder does: `browFromHair`), 'own' (as baked), or BROW_COLOURS
//   skin    one of SKIN_TONES, or 'own' (as baked)
//   height  centimetres taller or shorter than the body as made (the builder's own HEIGHT, spread over legs, torso and neck)
//   width   -10..10: narrower or broader (the builder's SHOULDERS, WAIST and HIPS together)
//   shape   'own', or one of the builder's five build profiles (hourglass, pear, apple, rectangle, inverted triangle)
//
// HOW EACH IS DRAWN WITHOUT A RE-BAKE (no outfit is baked again for any of it):
//   * hair: its own file, coloured by the builder's hair shader (fastHair.ts).
//   * eyes and brows: a FACE MASK a head (public/faces/, bake/bakeLook.ts `bakeFaceMask`) says where they are in every
//     outfit's picture; the shader moves those texels' colour to the one chosen (fast/faceColours.ts).
//   * skin: her bare skin's colour (where her surface picture reads skin, not cloth, and her face mask leaves out) taken
//     to the tone chosen, her details (lips, freckles, nipples, navel) in proportion (fast/faceColours.ts).
//   * height, width, shape: the builder's own BUILD (Char_B actor/bodyBuild.ts, view/bodyBuild.ts) laid on her body as
//     it is made, and her skeleton bound to it (fast/bodyBuild.ts): every system after it (her walk, feet, hands, arms,
//     belt, gear, camera, seat) measures the body it is given, so it fits the new one as it fitted the old.
//
// Pure: no three.js, no DOM.
// ============================================================================
import { HAIR_COLOUR_CHOICES, HAIR_OWN, asHairColourKey, asHairStyleKey, hairStylesOf } from './hairChoices';

/** The part as it was made: the outfit's own (hair) or the head's own as baked (eyes, brows, skin). */
export const OWN = 'own';

/** An eye colour: the iris's outer colour and the ring round its pupil (the builder's two-tone iris), sRGB '#rrggbb'. */
export interface EyeColour { readonly key: string; readonly name: string; readonly outer: string; readonly inner: string }
/**
 * THE EYE COLOURS (GAME TUNING: first readings of their names, his to judge). Hazel is Mary's own (maryHead.ts) and
 * blue-gray John's (johnHead.ts), so either can be put back exactly.
 */
export const EYE_COLOURS: readonly EyeColour[] = Object.freeze([
  { key: 'dark-brown', name: 'Dark brown', outer: '#2e1c12', inner: '#1e120b' },
  { key: 'brown', name: 'Brown', outer: '#5a3820', inner: '#3a2412' },
  { key: 'amber', name: 'Amber', outer: '#9a6a28', inner: '#c79a4a' },
  { key: 'hazel', name: 'Hazel', outer: '#6c7a42', inner: '#bf8f45' },
  { key: 'green', name: 'Green', outer: '#4a7a46', inner: '#8fa25a' },
  { key: 'blue', name: 'Blue', outer: '#3f74b0', inner: '#87acd6' },
  { key: 'blue-gray', name: 'Blue-gray', outer: '#7f97a6', inner: '#8c9092' },
  { key: 'gray', name: 'Gray', outer: '#868c92', inner: '#a8adb2' },
].map((c) => Object.freeze(c)));

/** A colour on offer for brows or skin. */
export interface ColourChoice { readonly key: string; readonly name: string; readonly colour: string }
/** BROWS of their own colour (dark to light). 'hair' follows the hair; 'own' is as baked. */
export const BROW_COLOURS: readonly ColourChoice[] = Object.freeze([
  { key: 'black', name: 'Black', colour: '#141214' },
  { key: 'dark-brown', name: 'Dark brown', colour: '#2e1d13' },
  { key: 'brown', name: 'Brown', colour: '#4a2f1f' },
  { key: 'light-brown', name: 'Light brown', colour: '#6e5038' },
  { key: 'auburn', name: 'Auburn', colour: '#5e2a17' },
  { key: 'blonde', name: 'Blonde', colour: '#8f7450' },
  { key: 'gray', name: 'Gray', colour: '#6f6f72' },
].map((c) => Object.freeze(c)));
/** Brows that follow the hair's colour (the builder's own rule). */
export const BROWS_FROM_HAIR = 'hair';

/**
 * SKIN TONES (GAME TUNING: light to deep). 'fair' is Mary's EVEN skin (the builder's `EVEN_SKIN_COLOUR`), so it is her
 * own; any tone is measured against the skin as baked (public/faces/<head>.json `skin`).
 */
export const SKIN_TONES: readonly ColourChoice[] = Object.freeze([
  { key: 'porcelain', name: 'Porcelain', colour: '#f2d3c4' },
  { key: 'fair', name: 'Fair', colour: '#e4b5a5' },
  { key: 'light', name: 'Light', colour: '#d9a988' },
  { key: 'medium', name: 'Medium', colour: '#c4906a' },
  { key: 'olive', name: 'Olive', colour: '#b08760' },
  { key: 'tan', name: 'Tan', colour: '#9c6c48' },
  { key: 'brown', name: 'Brown', colour: '#7a4f35' },
  { key: 'deep', name: 'Deep', colour: '#583626' },
].map((c) => Object.freeze(c)));

/** The builder's five build profiles (actor/bodyBuild.ts BUILD_PROFILES), by their ids, and their names here. */
export const BODY_SHAPES: readonly { readonly key: string; readonly name: string }[] = Object.freeze([
  { key: 'hourglass', name: 'Hourglass' },
  { key: 'pear', name: 'Pear' },
  { key: 'apple', name: 'Apple' },
  { key: 'rectangle', name: 'Rectangle' },
  { key: 'invertedTriangle', name: 'Inverted triangle' },
].map((s) => Object.freeze(s)));

/**
 * HOW FAR HEIGHT AND WIDTH GO (GAME TUNING). The builder allows 30 cm either way; here 12, so a seat, a bed, a door
 * handle and a table made for the approved bodies still fit (each was tried at both ends: fast/bodyBuild.ts).
 */
export const HEIGHT_RANGE = Object.freeze({ min: -12, max: 12, step: 1 });
export const WIDTH_RANGE = Object.freeze({ min: -10, max: 10, step: 1 });
/**
 * WIDTH, as the builder's controls (per step of WIDTH, -10..10): shoulders in cm, waist and hips in %. At 10: 3 cm more
 * across her shoulders, a waist 12 % and hips 10 % wider. (GAME TUNING.)
 */
export const WIDTH_PER_STEP = Object.freeze({ shoulders: 0.3, waist: 1.2, hips: 1.0 });

/** One character's appearance: every part a key Settings keeps. */
export interface Appearance {
  readonly hair: { readonly style: string; readonly colour: string };
  readonly eyes: string;
  readonly brows: string;
  readonly skin: string;
  readonly height: number;
  readonly width: number;
  readonly shape: string;
}

/** As made: every part its own (Mary's wavy low ponytail in auburn, hazel eyes, fair skin; John bald, blue-gray eyes). */
export const APPEARANCE_OWN: Appearance = Object.freeze({
  hair: Object.freeze({ style: HAIR_OWN, colour: HAIR_OWN }),
  eyes: OWN, brows: OWN, skin: OWN, height: 0, width: 0, shape: OWN,
});

/**
 * TOTL'S MAIN COUPLE (Joshua, 2026-12-12: "Nathan and Aurora Sterling, both with medium-to-dark brown hair. Nathan
 * should have hair by default"; TOTL card 00.02). Their own records, kept apart from Mary and John's (whose defaults are
 * their own, APPEARANCE_OWN): GDM shows them as previews; TOTL starts its couple from them (exports/totl-legacy/
 * appearance.json). The rest is a first choice, his to change: Aurora's long loose hair, green eyes; Nathan's side part,
 * brown eyes, a little taller.
 */
export const TOTL_DEFAULTS: Readonly<Record<'aurora' | 'nathan', { readonly name: string; readonly body: 'female' | 'male'; readonly appearance: Appearance }>> = Object.freeze({
  aurora: Object.freeze({
    name: 'Aurora Sterling', body: 'female',
    appearance: Object.freeze({ hair: Object.freeze({ style: 'long-loose', colour: 'chestnut' }), eyes: 'green', brows: BROWS_FROM_HAIR, skin: 'light', height: 2, width: 0, shape: OWN }),
  }),
  nathan: Object.freeze({
    name: 'Nathan Sterling', body: 'male',
    appearance: Object.freeze({ hair: Object.freeze({ style: 'side-part', colour: 'dark-brown' }), eyes: 'brown', brows: BROWS_FROM_HAIR, skin: 'medium', height: 3, width: 1, shape: OWN }),
  }),
});

const clamp = (v: unknown, r: { min: number; max: number }): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.min(r.max, Math.max(r.min, Math.round(n))) : 0;
};
const keyIn = (v: unknown, list: readonly { key: string }[], extra: readonly string[]): string =>
  (typeof v === 'string' && (extra.includes(v) || list.some((c) => c.key === v)) ? v : OWN);

/** Any record brought into range, for a body: an unknown part is its own, a number held to its range. */
export function cleanAppearance(raw: Partial<Record<keyof Appearance, unknown>> | null | undefined, male: boolean): Appearance {
  const r = raw ?? {};
  const hair = (r.hair ?? {}) as { style?: unknown; colour?: unknown };
  return Object.freeze({
    hair: Object.freeze({ style: asHairStyleKey(hair.style as string, male), colour: asHairColourKey(hair.colour as string) }),
    eyes: keyIn(r.eyes, EYE_COLOURS, [OWN]),
    brows: keyIn(r.brows, BROW_COLOURS, [OWN, BROWS_FROM_HAIR]),
    skin: keyIn(r.skin, SKIN_TONES, [OWN]),
    height: clamp(r.height, HEIGHT_RANGE),
    width: clamp(r.width, WIDTH_RANGE),
    shape: keyIn(r.shape, BODY_SHAPES, [OWN]),
  });
}

/** 🎲 A RANDOM APPEARANCE for a body: a style and colour of hair, eyes, brows that follow the hair, a skin tone, and a
 * height, width and shape within a natural spread (most near the middle). */
export function randomAppearance(male: boolean, random: () => number = Math.random): Appearance {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length) % list.length];
  // (two draws averaged: most near the middle, the ends rarer)
  const spread = (r: { min: number; max: number }, share: number): number => Math.round(((random() + random()) / 2 - 0.5) * 2 * r.max * share);
  return cleanAppearance({
    hair: { style: pick(hairStylesOf(male)).key, colour: pick(HAIR_COLOUR_CHOICES.slice(0, 12)).key },   // (the natural twelve; the bright four by hand)
    eyes: pick(EYE_COLOURS).key,
    brows: BROWS_FROM_HAIR,
    skin: pick(SKIN_TONES).key,
    height: spread(HEIGHT_RANGE, 0.8),
    width: spread(WIDTH_RANGE, 0.7),
    shape: random() < 0.4 ? OWN : pick(BODY_SHAPES).key,
  }, male);
}

/** What the shader is told: the colours chosen ('#rrggbb'), or null where the part is as baked. */
export interface AppearanceColours {
  readonly eyesOuter: string | null;
  readonly eyesInner: string | null;
  /** The brows' colour: their own, or from the hair (worked out by the caller with the builder's `browFromHair`). */
  readonly brows: string | null;
  readonly skin: string | null;
}

/** The colours of an appearance; `browsFromHair` is the builder's rule (hairColours.ts `browFromHair`). */
export function appearanceColours(a: Appearance, browsFromHair: (hair: string) => string): AppearanceColours {
  const eye = EYE_COLOURS.find((c) => c.key === a.eyes) ?? null;
  const hairColour = HAIR_COLOUR_CHOICES.find((c) => c.key === a.hair.colour)?.colour ?? null;
  const brows = a.brows === BROWS_FROM_HAIR ? (hairColour ? browsFromHair(hairColour) : null) : (BROW_COLOURS.find((c) => c.key === a.brows)?.colour ?? null);
  return Object.freeze({
    eyesOuter: eye?.outer ?? null,
    eyesInner: eye?.inner ?? null,
    brows,
    skin: SKIN_TONES.find((c) => c.key === a.skin)?.colour ?? null,
  });
}

/** The builder's build controls an appearance asks for (actor/bodyShape.ts keys), or null: the body as made. */
export function appearanceBuild(a: Appearance, profiles: readonly { id: string; values: Readonly<Record<string, number | undefined>> }[]): Readonly<Record<string, number>> | null {
  const profile = profiles.find((p) => p.id === a.shape)?.values ?? {};
  const shoulders = (profile.shoulders ?? 0) + a.width * WIDTH_PER_STEP.shoulders;
  const waist = (profile.waist ?? 0) + a.width * WIDTH_PER_STEP.waist;
  const hips = (profile.hips ?? 0) + a.width * WIDTH_PER_STEP.hips;
  if (!a.height && !shoulders && !waist && !hips) return null;
  return Object.freeze({ height: a.height, shoulders, waist, hips });
}

/** A short key for a build (null: as made), for telling whether the body made has it already. */
export const buildKeyOf = (b: Readonly<Record<string, number>> | null): string => (b ? `h${b.height}|s${b.shoulders.toFixed(2)}|w${b.waist.toFixed(2)}|p${b.hips.toFixed(2)}` : '');
