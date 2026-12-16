// ============================================================================
// looks/index.ts -- every saved look the game knows, by the name used in the
// address (?look=...) and for a baked look's folder (public/heroines/<name>/).
// ============================================================================
import type { HeroineLook } from '../heroineLook';
import { BLAZE_LOOK } from './blaze';
import { BLAZE_SUIT_LOOK } from './blazeSuit';
import { GRAY_SUIT_LOOK } from './graySuit';
import { BLAZE_PINK_LOOK } from './blazePink';
import { SHADOW_SUIT_LOOK } from './shadowSuit';
import { BLAZE_CATSUIT_LOOK } from './blazeCatsuit';
import { SPACE_HEROINE_LOOK } from './spaceHeroine';
import { BRONZE_SUIT_HIGH_LOOK, BRONZE_SUIT_LOOK, BRONZE_SUIT_LOW_LOOK } from './bronzeSuit';
import { COLOUR_CATSUIT_LOOKS, TWO_TONE_LOOKS } from './catsuitStyles';
import { JOHN_LOOK } from './john';
import { JOHN_SUIT_BLACK_LOOK, JOHN_SUIT_LOOK } from './johnSuit';
import { JOHN_CAVE_LOOK, JOHN_FIELD_LOOK } from './johnCatsuits';
import { JOHN_J1_LOOK } from './johnCasual/j1';
import { JOHN_J2_LOOK } from './johnCasual/j2';
import { JOHN_J3_LOOK } from './johnCasual/j3';
import { JOHN_J4_LOOK } from './johnCasual/j4';
import { JOHN_J5_LOOK } from './johnCasual/j5';
import { JOHN_J6_LOOK } from './johnCasual/j6';
import { GREEN_GOLD_SUIT_LOOK } from './greenGoldSuit';
import { MARY_EXPLORER_SUIT_LOOK, MARY_RESEARCH_SUIT_LOOK, MARY_STEALTH_SUIT_LOOK } from './marySuits';
import { MARY_CASUAL_CROP_LOOK, MARY_CASUAL_FIELD_LOOK, MARY_CASUAL_HENLEY_LOOK, MARY_CASUAL_POLO_LOOK, MARY_CASUAL_TANK_LOOK, MARY_CASUAL_TEE_LOOK } from './casualSets';
import { BREEZY_LOOK } from './breezy';
import { CROP_JACKET_LOOK } from './cropJacket';
import { STAR_KNIGHT_LOOK } from './starKnight';
import { VANGUARD_LOOK } from './vanguard';
import { asMary } from './maryHead';

/**
 * Every look as saved, before Mary's head goes on (below). The exports keep the heads they were saved with; the game
 * uses LOOKS.
 */
const SAVED_LOOKS: Readonly<Record<string, HeroineLook>> = {
  /** Blaze in pink and black: the game's Blaze (blazeSuit.ts). */
  blazeSuit: BLAZE_SUIT_LOOK,
  /** Blaze exactly as Joshua exported her from the Character Room: the all-pink two-piece (blaze.ts). */
  blaze: BLAZE_LOOK,
  /** Blaze in the gray and red suit: Joshua's outfit design 2 (graySuit.ts). Not the default until he approves it. */
  graySuit: GRAY_SUIT_LOOK,
  /** Blaze exactly as Joshua saved her on 2026-11-19: all pink, athletic fabric, short leggings (blazePink.ts). To try. */
  blazePink: BLAZE_PINK_LOOK,
  /** Blaze in the Shadow Operative catsuit: look 1 of Joshua's outfit board (shadowSuit.ts). */
  shadowSuit: SHADOW_SUIT_LOOK,
  /** Blaze exactly as Joshua saved her in his plain black catsuit (blazeCatsuit.ts): the catsuit's base, to compare. */
  blazeCatsuit: BLAZE_CATSUIT_LOOK,
  /** Blaze as the Anime Space Heroine: look 2 of Joshua's outfit board (spaceHeroine.ts). */
  spaceHeroine: SPACE_HEROINE_LOOK,
  /** Blaze in the bronze catsuit: one of Joshua's catsuit styles (bronzeSuit.ts). */
  bronzeSuit: BRONZE_SUIT_LOOK,
  /** Joshua's own low neck and high neck on the builder's template (bronzeSuit.ts). */
  bronzeSuitLow: BRONZE_SUIT_LOW_LOOK,
  bronzeSuitHigh: BRONZE_SUIT_HIGH_LOOK,
  /** The same catsuit in more colours, and two tones (catsuitStyles.ts). */
  ...COLOUR_CATSUIT_LOOKS,
  ...TWO_TONE_LOOKS,
  /** The green and gold armoured catsuit (greenGoldSuit.ts): his reference's other catsuit, its gold drawn live. */
  greenGoldSuit: GREEN_GOLD_SUIT_LOOK,
  /** Mary's catsuits M1-M3 (marySuits.ts; Joshua's board of Mary's and John's suits, 2026-11-22). */
  maryResearchSuit: MARY_RESEARCH_SUIT_LOOK,
  maryExplorerSuit: MARY_EXPLORER_SUIT_LOOK,
  maryStealthSuit: MARY_STEALTH_SUIT_LOOK,
  // MARY'S CASUAL OUTFITS (casualSets.ts; his own six, M1-M6)
  maryCasualTee: MARY_CASUAL_TEE_LOOK,
  maryCasualTank: MARY_CASUAL_TANK_LOOK,
  maryCasualHenley: MARY_CASUAL_HENLEY_LOOK,
  maryCasualPolo: MARY_CASUAL_POLO_LOOK,
  maryCasualCrop: MARY_CASUAL_CROP_LOOK,
  maryCasualField: MARY_CASUAL_FIELD_LOOK,
  /** BREEZY: the latched bikini harness and thigh boots, his outfit design 3 (breezy.ts). */
  breezy: BREEZY_LOOK,
  /** THE CRIMSON CROP JACKET, his outfit design 1 (cropJacket.ts). */
  cropJacket: CROP_JACKET_LOOK,
  /** THE FANTASY STAR KNIGHT, look 3 of his four-looks board (starKnight.ts). */
  starKnight: STAR_KNIGHT_LOOK,
  /** THE SUPERHERO VANGUARD, look 4 of his four-looks board (vanguard.ts). */
  vanguard: VANGUARD_LOOK,
  /** John, Blaze's husband, as Joshua saved him (john.ts): the builder's male body. */
  john: JOHN_LOOK,
  /** John's one-piece suit, dark hunter green with neon green trim (johnSuit.ts); and the same in camouflage (bakedAs.ts). */
  johnSuit: JOHN_SUIT_LOOK,
  johnSuitCamo: JOHN_SUIT_LOOK,
  /** The same suit in black with his neon trim, the trim in any palette's colour (johnSuit.ts, looks/palettes.ts). */
  johnSuitBlack: JOHN_SUIT_BLACK_LOOK,
  /** J2, the Cavern Explorer, and J3, the Field Operative: his other two one-piece suits, the builder's accents on them (johnCatsuits.ts). */
  johnCave: JOHN_CAVE_LOOK,
  johnField: JOHN_FIELD_LOOK,
  /** His six casual outfits, the board's J1-J6 (johnCasual/). */
  johnTechTee: JOHN_J1_LOOK,
  johnTrainingTank: JOHN_J2_LOOK,
  johnZipTop: JOHN_J3_LOOK,
  johnRomper: JOHN_J4_LOOK,
  johnJacket: JOHN_J5_LOOK,
  johnFieldCasual: JOHN_J6_LOOK,
};

/**
 * THE LOOKS THE GAME USES: every look on her body worn by MARY "BLAZE" FISHER, with her one head and her freckles
 * (maryHead.ts; Joshua, 2026-11-22). The bake, the game and her hidden live body all read these.
 */
export const LOOKS: Readonly<Record<string, HeroineLook>> = Object.fromEntries(
  Object.entries(SAVED_LOOKS).map(([key, look]) => [key, asMary(look)]),
);

/** The look the game's heroine wears when the address does not name one. */
export const DEFAULT_LOOK = 'blazeSuit';

/** The look's key for what the address asked (`?look=`): a known name, or the default. */
export function lookKey(asked: string | null): string {
  return asked && asked in LOOKS ? asked : DEFAULT_LOOK;
}
