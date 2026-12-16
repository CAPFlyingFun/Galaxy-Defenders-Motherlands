// ============================================================================
// palettes.ts -- MATCHING OUTFIT COLOURS for Mary and John.
//
// Joshua, 2026-12-09: "Please create the following shared color variants for both Mary and John: Electric Blue, Bright
// Orange, Red, Neon Green, Hunter Green. Optional additional colors: Purple, Gold, White/Silver, Black/Stealth. Use the
// existing catsuit designs... This should primarily be a recoloring task... separate the outfit style from its color
// palette... Try to reuse textures, materials and geometry wherever possible rather than duplicating large assets for
// every color." (Later: Team Orange is Bright Orange and Team Lettuce is Neon Green, for TOTL: Legacy.)
//
// HOW: a look that can be worn in a palette (heroineLook.ts `palette`) is baked ONCE, in its own colours, as before. Its
// accent (the one colour of its stripes, bands and trim) is found in its baked colour picture once, by baking it a
// second time with that colour swapped for a far-off one (scripts/make_palette_mask.py): its palette mask, a small
// one-channel picture. In the game her shader moves that share of each texel from the accent to the palette's colour
// (outfitMaterial.ts `palette`), and the live parts take it as they are made: her side band (liveBand.ts), the A.R.C.H.
// emblem, the belt's fittings, holsters and pouches, the boots' band and the guns' glow (looks/gear.ts `paletteGear`).
// Nothing else is downloaded or kept per colour: one bake, one mask, every palette.
//
// THE LOOKS THAT TAKE A PALETTE: Mary's catsuits M1-M3 (marySuits.ts: teal, orange, red as baked) and John's one-piece
// suit in black (johnSuit.ts `johnSuitBlack`: neon as baked). Settings -> HEROINE -> Outfit colour (hers) and John's
// outfit colour (his, or "Match Mary").
//
// ANY COLOUR, AT ONCE (Joshua, 2026-12-15: "can those be customized later and not baked maybe using like a color swap
// in-game?"; then "Yeah, can do for GDM"): besides the nine named palettes, a colour of his own ('#rrggbb', the last
// swatch of the row, the phone's colour picker), and a change is made in place, with no new body
// (fast/outfitColour.ts, FastHeroine `setOutfitColour`): her shader's shift and her gear's colours are set again.
// ============================================================================

/** ONE PALETTE: what Settings shows and its accent colour ('#rrggbb', as the cloth is dyed). */
export interface Palette {
  readonly name: string;
  readonly accent: string;
}

/**
 * THE PALETTES (GAME TUNING: each colour is a first reading of its name, for Joshua to judge in the game). The first
 * five are his shared ones; the rest his optional ones.
 */
export const PALETTES = Object.freeze({
  electricBlue: { name: 'Electric Blue', accent: '#1a6dff' },
  brightOrange: { name: 'Bright Orange', accent: '#ff7a00' },
  red: { name: 'Red', accent: '#e0141c' },
  neonGreen: { name: 'Neon Green', accent: '#39ff14' },
  hunterGreen: { name: 'Hunter Green', accent: '#3a6b42' },
  purple: { name: 'Purple', accent: '#8b3dff' },
  gold: { name: 'Gold', accent: '#e0a92a' },
  whiteSilver: { name: 'White / Silver', accent: '#dde2ea' },
  blackStealth: { name: 'Black / Stealth', accent: '#3b3e46' },
} satisfies Record<string, Palette>);

/** A colour of his own, picked with the phone's colour picker: '#rrggbb'. */
export type CustomColour = `#${string}`;
/** A palette's name, 'original' (the look's own colours as baked) or a colour of his own ('#rrggbb'). */
export type PaletteKey = keyof typeof PALETTES | 'original' | CustomColour;
/** John's: also 'match', whatever Mary's is. */
export type JohnPaletteKey = PaletteKey | 'match';

/** Is this text a colour of his own, '#rrggbb'? */
export const isCustomColour = (text: string | null | undefined): text is CustomColour => !!text && /^#[0-9a-f]{6}$/i.test(text);

/** Is this text a palette's name, or a colour of his own? */
export const isPaletteKey = (text: string | null): text is PaletteKey => text === 'original' || isCustomColour(text) || (!!text && text in PALETTES);

/** A palette's accent colour (a colour of his own as it is, in small letters), or null for 'original' (or anything unknown). */
export function paletteAccent(key: string | null | undefined): string | null {
  if (isCustomColour(key)) return key.toLowerCase();
  return key && key in PALETTES ? PALETTES[key as keyof typeof PALETTES].accent : null;
}
