// ============================================================================
// hairChoices.ts -- HAIRSTYLES AND HAIR COLOURS for Mary and John, on any outfit.
//
// Joshua, 2026-12-10: "Can I have multiple/random hair styles, colors, and facial features without rebaking 30+
// times since it's separate from outfits?" Then: "hair style and color first… as right now if I did one male and
// female character per team, they would look exactly the same except for the outfit color… We can use the default
// hair styles and later create more custom hair styles. Let's use all colors, but only these styles at the moment…
// Female: All hairstyles - no bald, plus these from the male version since they look better on a female than male
// and slightly different look even though same name… Male: Crew cut, Buzz cut, Side part, Slicked back, Curly top,
// Man bun".
//
// WHY NO RE-BAKE: her hair was never part of an outfit's bake. An outfit only NAMES the hair it was saved with
// (look.json `hair`: style, colour, length); the game loads that hairstyle's own file from the Character Builder and
// hangs it on her skeleton as she is made (fast/fastHair.ts), its colour drawn by the builder's own hair shader. So a
// choice here simply loads another file, or colours the same one, on whatever outfit she wears: one file per STYLE,
// every colour from it, nothing per outfit.
//
// THE STYLES are the builder's own files (Char_B/src/sarahlab/hairStyles.ts):
//   * HERS (`HAIR_STYLES`, models/hair/): her six, made on her head.
//   * HIS (`MALE_HAIR_STYLES`, models/hair/male/): six men's cuts (then her six as the builder laid them on his head).
//     Joshua asked for his files of her six on her too ("slightly different look even though same name"): TRIED
//     (2026-12-10, `his: true`, pictured front, side and back): they are bound to HIS skeleton and shaped round HIS
//     head, and on her the cap of each was missing (her scalp bare) and the rest hung at her neck. Left out until the
//     builder makes them for her head; `his` is kept for that.
//
// THE COLOURS are the builder's sixteen swatches (`HAIR_COLOURS`, hairColours.ts: black to white, then burgundy, pink,
// blue-teal and purple), each drawn by its own ramp of tones, plus the outfit's own (Mary's auburn).
//
// Pure: no three.js, no DOM.
// ============================================================================
import { HAIR_COLOURS } from '@charb/sarahlab/hairColours';

/** One hairstyle on offer: what Settings shows, the builder's style id, and whose folder its file is in. */
export interface HairStyleChoice {
  /** What Settings keeps ('gdm.maryHair', 'gdm.johnHair'): the style id. */
  readonly key: string;
  /** What Settings shows. */
  readonly name: string;
  /** The builder's style id (hairStyles.ts). */
  readonly style: string;
  /** The file from HIS folder (models/hair/male/): his cuts, and her six as laid on his head. */
  readonly his: boolean;
}

/** The outfit's own hair (what it was saved with: Mary's wavy low ponytail in auburn, John bald). */
export const HAIR_OWN = 'own';

/** HER STYLES (Joshua: "All hairstyles - no bald"): her six. */
export const MARY_HAIR_STYLES: readonly HairStyleChoice[] = Object.freeze([
  { key: 'ponytail', name: 'Ponytail', style: 'ponytail', his: false },
  { key: 'wavy-ponytail', name: 'Wavy low ponytail', style: 'wavy-ponytail', his: false },
  { key: 'long-loose', name: 'Long loose hair', style: 'long-loose', his: false },
  { key: 'braid', name: 'Braid', style: 'braid', his: false },
  { key: 'high-bun', name: 'High bun', style: 'high-bun', his: false },
  { key: 'bob', name: 'Bob', style: 'bob', his: false },
].map((s) => Object.freeze(s)));

/** HIS STYLES (Joshua: "Crew cut, Buzz cut, Side part, Slicked back, Curly top, Man bun"); bald is his outfit's own. */
export const JOHN_HAIR_STYLES: readonly HairStyleChoice[] = Object.freeze([
  { key: 'crew', name: 'Crew cut', style: 'crew', his: true },
  { key: 'buzz', name: 'Buzz cut', style: 'buzz', his: true },
  { key: 'side-part', name: 'Side part', style: 'side-part', his: true },
  { key: 'slicked-back', name: 'Slicked back', style: 'slicked-back', his: true },
  { key: 'curly-top', name: 'Curly top', style: 'curly-top', his: true },
  { key: 'man-bun', name: 'Man bun', style: 'man-bun', his: true },
].map((s) => Object.freeze(s)));

/** The styles on offer for a body. */
export const hairStylesOf = (male: boolean): readonly HairStyleChoice[] => (male ? JOHN_HAIR_STYLES : MARY_HAIR_STYLES);

/** THE COLOURS: the builder's sixteen ('#rrggbb' what the hair reads as overall), by their keys. */
export interface HairColourChoice { readonly key: string; readonly name: string; readonly colour: string }
export const HAIR_COLOUR_CHOICES: readonly HairColourChoice[] = Object.freeze(HAIR_COLOURS.map((c) => Object.freeze({ key: c.id, name: c.name, colour: c.colour })));

/**
 * HIS HAIR'S COLOUR WHEN NONE IS CHOSEN: his outfits are saved bald, so they carry no hair colour; a style chosen alone
 * is in the dark brown his head was saved with (looks/johnHead.ts), not the builder's reference copper.
 */
export const JOHN_OWN_HAIR_COLOUR = '#2b211c';

/** Settings' two keys for one character's hair: a style's key and a colour's key, each 'own' for the outfit's own. */
export interface HairKeys { readonly style: string; readonly colour: string }

/** A style kept in Settings, or the outfit's own ('own', or one not known). */
export function hairStyleOf(key: string | null | undefined, male: boolean): HairStyleChoice | null {
  return hairStylesOf(male).find((s) => s.key === key) ?? null;
}
/** A colour kept in Settings ('#rrggbb'), or the outfit's own (null). */
export function hairColourOf(key: string | null | undefined): string | null {
  return HAIR_COLOUR_CHOICES.find((c) => c.key === key)?.colour ?? null;
}
/** Settings' keys, checked: a style for that body, or 'own'. */
export const asHairStyleKey = (v: string | null | undefined, male: boolean): string => (hairStyleOf(v, male) ? v! : HAIR_OWN);
/** A colour's key, or 'own'. */
export const asHairColourKey = (v: string | null | undefined): string => (HAIR_COLOUR_CHOICES.some((c) => c.key === v) ? v! : HAIR_OWN);

/**
 * WHAT IS WORN instead of the outfit's own hair: the style (and whose file), its colour and its length, or null (the
 * outfit's own, whole). A style chosen keeps the outfit's own length if it has hair (Mary's 0.6), else the builder's
 * default, its longest (John's outfits are bald). A colour chosen alone recolours the outfit's own style.
 */
export interface HairWorn { readonly style: string; readonly his: boolean; readonly colour: string | null; readonly length: number }
export function hairWorn(
  styleKey: string, colourKey: string, male: boolean,
  own: { readonly style: string; readonly colour: string | null; readonly length: number } | null,
): HairWorn | null {
  const style = hairStyleOf(styleKey, male), colour = hairColourOf(colourKey);
  if (!style && !colour) return null;
  if (!style && !own) return null;   // (a colour for a bald head: nothing to colour)
  return {
    style: style ? style.style : own!.style,
    // (the outfit's own style is in its body's own folder)
    his: style ? style.his : male,
    colour: colour ?? own?.colour ?? (male ? JOHN_OWN_HAIR_COLOUR : null),
    length: own ? own.length : 1,
  };
}

/** 🎲 A RANDOM LOOK: a style of the body's and one of the sixteen colours (never the one it has now, if it can help it). */
export function randomHair(male: boolean, now: { style: string; colour: string }, random: () => number = Math.random): { style: string; colour: string } {
  const styles = hairStylesOf(male).map((s) => s.key), colours = HAIR_COLOUR_CHOICES.map((c) => c.key);
  const pick = (list: readonly string[], not: string): string => {
    const from = list.length > 1 ? list.filter((k) => k !== not) : list;
    return from[Math.floor(random() * from.length) % from.length];
  };
  return { style: pick(styles, now.style), colour: pick(colours, now.colour) };
}
