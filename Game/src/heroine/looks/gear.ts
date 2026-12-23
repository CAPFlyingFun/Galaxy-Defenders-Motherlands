// ============================================================================
// looks/gear.ts -- each look's 3D GEAR: the colours of her belt, straps,
// holsters and pouches (beltGear.ts), and which fitted pieces she wears and in
// what colours (suitGear.ts: boots, wrist cuffs, shoulder plates).
//
// Kept apart from the looks themselves (looks/*.ts), which bring in the
// Character Builder's code: the fast heroine reads only this small file.
// A look not named here wears the belt in its own colours and no pieces.
// ============================================================================
import type { SuitGearStyle } from '../fast/suitGear';
import type { BELT_COLOURS, BeltGearSource } from '../fast/beltGear';
import type { GunColours } from '../guns';
import { BRONZE_PEBBLE, GOLD_GLITTER, NAVY_SPARKLE, WHITE_TECH, PERFORATED_MESH, type ClothShine } from '../fast/outfitMaterial';
import type { EmblemStyle } from '../fast/emblem';
import { J1_GEAR } from './johnCasual/j1-gear';
import { J2_GEAR } from './johnCasual/j2-gear';
import { J3_GEAR } from './johnCasual/j3-gear';
import { J4_GEAR } from './johnCasual/j4-gear';
import { J5_GEAR } from './johnCasual/j5-gear';
import { J6_GEAR } from './johnCasual/j6-gear';

export interface LookGear {
  /** The belt, straps, holsters and pouches (any left out keep beltGear.ts's own). */
  readonly belt?: Partial<Record<keyof typeof BELT_COLOURS, number>>;
  /** The belt's own line (beltGear.ts `line`): slung on her hips, never following a waistband. */
  readonly beltLine?: readonly [number, number, number];
  /**
   * How glossy her painted suit is, as roughnesses (0 mirror, 1 matt): `cloth` for its knits (the builder's bake them at
   * 0.72 and up), `trim` for its smooth Flat cloth (0.92); her skin is well under 0.6 and keeps its own
   * (`outfitMaterial.ts`). Unset: the fabrics' own. (Joshua, 2026-11-19, of the catsuit: "add a glossy almost leather
   * shine to it"; then, the shine picking out her nipples: half the shine on the knit, the glossy black on the trim.)
   */
  readonly clothShine?: ClothShine;
  /** Her guns' colours (and every clip's: in her pouches and on the table). Left out: dark metal and magenta. */
  readonly gun?: GunColours;
  /** The fitted pieces, if any. */
  readonly pieces?: SuitGearStyle;
  /** Which thighs carry a holster (left out: both), and whether she has clip pouches (left out: yes). beltGear.ts. */
  readonly holsters?: readonly ('left' | 'right')[];
  readonly pouches?: boolean;
  /** Straps down each side of her, from her top to her bikini (beltGear.ts `SIDE_STRAP`; Breezy). */
  readonly sideStraps?: BeltGearSource['sideStraps'];
}

/** The same gear for a catsuit's three styles: its oval (the name as it is), `Low` and `High` (catsuitStyles.ts). */
const inThreeStyles = (gear: Record<string, LookGear>): Record<string, LookGear> =>
  Object.fromEntries(Object.entries(gear).flatMap(([name, g]) => ['', 'Low', 'High'].map((style) => [name + style, g])));

/** TWO TONES: where the top colour ends, metres up her from her feet as baked (the bottom of her bust; GAME TUNING). */
const TWO_TONE_LINE = 1.19;
/**
 * TWO TONES: how far the line RISES as her belly grows ([belly %, metres], straight between, held past the ends; GAME
 * TUNING from a measure). Joshua, 2026-12-15, of them at 200 %: "the bottom trim is bigger... make sure it's the same
 * size". MEASURED (her front's profile through each breast, as she is now, pregnant): the band of the top colour from the
 * crease under her bust down to 1.19 m is 3.8 cm along her skin at 0-50 %, but from 100 % the top of her bump fills in
 * under her bust and the same 4.6 cm of height lies along its upper slope: 7.5-8.7 cm of band. For 3.8 cm again the line
 * comes up 0.8 cm at 75 % and 1.4-1.8 cm from 100 % (the crease itself moves under 1 cm). Still a level line.
 */
const TWO_TONE_LIFT: readonly (readonly [number, number])[] = [[0, 0], [50, 0], [75, 0.008], [100, 0.016]];

/**
 * A CATSUIT STYLE's gear (catsuitStyles.ts; Joshua, 2026-11-20: more colours of the same catsuit): flat knee-high boots
 * in the suit's lower colour (`boot`) with a darker trim, a belt in `belt`, guns in `gun` with an `accent` glow; its
 * cloth very glossy, with `metal` sheen for the metallic ones.
 */
function catsuitGear(o: { boot: string; trim: string; accent: string; sole: string; belt: number; edge: number; buckle: number; gun: number; metal?: number; cloth?: number; twoTone?: { on: string; top: string } }): LookGear {
  const accent = parseInt(o.accent.slice(1), 16);
  return {
    belt: { belt: o.belt, edge: o.edge, buckle: o.buckle, accent, strap: o.belt, holster: o.gun, plate: o.edge },
    beltLine: [-0.06, 0.035, 0.1],
    clothShine: {
      cloth: o.cloth ?? 0.28, trim: 0.16, ...(o.metal !== undefined ? { metal: o.metal } : {}),
      // (two tones: the top colour above the bottom of her bust, `TWO_TONE_LINE` metres up her, and down her arms)
      ...(o.twoTone ? { twoTone: { ...o.twoTone, line: TWO_TONE_LINE, lift: TWO_TONE_LIFT } } : {}),
    },
    gun: { metal: o.gun, glow: accent },
    pieces: { plate: o.boot, trim: o.trim, accent: o.accent, sole: o.sole, glow: '', boots: true, cuffs: false, shoulders: false, bootTop: 0.03 },
  };
}

/**
 * THE A.R.C.H. EMBLEM on a suit (emblem.ts; the board of Mary's and John's suits): its mark in the suit's `accent`, its
 * letters in a light gray, 6 cm across on her left upper chest, its middle 8 cm under the base of her neck and 7 cm to
 * her left: above the top of her breast, clear of her shoulder caps (GAME TUNING; at 10 cm down it sat on her breast).
 */
const archEmblem = (accent: string, place: Partial<Pick<EmblemStyle, 'width' | 'down' | 'left'>> = {}): EmblemStyle =>
  ({ mark: accent, text: '#e4e8ee', width: 0.06, down: 0.08, left: 0.07, ...place });

/**
 * WHERE JOHN'S EMBLEM IS, over his left pectoral, as he has worn it since it was approved. (Its numbers were 0.065 down and
 * 0.08 left until 2026-12-23, when his neck was read 4.8 cm too low, emblem.ts `jointAtBind`: put right, these say the
 * same spot to a fraction of a millimetre.)
 */
const JOHN_EMBLEM = Object.freeze({ width: 0.07, down: 0.1124, left: 0.0797 });

/**
 * MARY'S SUITS' GEAR (marySuits.ts; Joshua's board, M1-M3): a near-black belt with the suit's `accent` on its buckle and
 * fittings, slung on her hips, with holsters and pouches; dark guns glowing the accent; low flat combat boots, dark gray,
 * the accent round their tops and down their fronts (the board's ankle boots); the suit glossy, as on the board.
 */
function marySuitGear(accent: string): LookGear {
  const a = parseInt(accent.slice(1), 16);
  return {
    belt: { belt: 0x1b1c20, edge: 0x34373d, buckle: 0xb8bcc4, accent: a, strap: 0x1b1c20, holster: 0x131417, plate: 0x26282d },
    beltLine: [-0.06, 0.035, 0.1],
    // (glossy as the board's suits, a satin rather than a latex: 0.34 read as latex)
    // (the A.R.C.H. emblem on her left chest, in the suit's colour: drawn live, emblem.ts)
    clothShine: { cloth: 0.46, trim: 0.3, emblem: archEmblem(accent) },
    gun: { metal: 0x16171a, glow: a },
    // (low boots: their tops 70% of the way down her shin)
    pieces: { plate: '#202226', trim: '#141518', accent, sole: '#0b0b0d', glow: '', boots: true, cuffs: false, shoulders: false, bootTop: 0.7 },
  };
}

/**
 * MARY'S CASUAL OUTFITS' GEAR (casualSets.ts; his own six): her catsuits' near-black belt with the outfit's `accent` (its
 * trim's colour) on its fittings, holsters and pouches, and dark guns glowing it; no boots (she wears the builder's
 * sneakers, as he saved them); the fabrics' own shine (a tee and leggings, not a glossy suit).
 */
function maryCasualGear(accent: string): LookGear {
  const a = parseInt(accent.slice(1), 16);
  return {
    belt: { belt: 0x1b1c20, edge: 0x34373d, buckle: 0xb8bcc4, accent: a, strap: 0x1b1c20, holster: 0x131417, plate: 0x26282d },
    beltLine: [-0.06, 0.035, 0.1],
    gun: { metal: 0x16171a, glow: a },
  };
}

/** THE GREEN AND GOLD CATSUIT's colours (greenGoldSuit.ts GREEN_GOLD_COLOURS: the same; kept apart, as this file is). */
const GREEN_GOLD = Object.freeze({ green: '#1f4a35', gold: '#c9a13b', copper: '#a8602a' });
/**
 * THE GREEN AND GOLD CATSUIT (greenGoldSuit.ts; Joshua's reference, looks5-6-catsuit-styles-green-gold-and-bronze.jpg):
 * the green very glossy; the gold bodice, belly shield and copper straps drawn live on her front (frontPanels.ts, the
 * picture from scripts/make_green_gold_stencil.py, whose numbers these must match), a little metallic, with Joshua's
 * gold glitter laid over the gold; gold shoulder plates edged copper, gold knee caps and flat knee-high gold boots with
 * a copper band; a dark leather belt with copper and gold fittings, holsters and pouches; dark green guns glowing gold.
 */
const GREEN_GOLD_GEAR: LookGear = {
  belt: { belt: 0x2a1d12, edge: 0x7a4a22, buckle: 0xd8b04a, accent: 0xd8b04a, strap: 0x231910, holster: 0x18261d, plate: 0x8a5a2a },
  beltLine: [-0.06, 0.035, 0.1],
  clothShine: {
    cloth: 0.3, trim: 0.2,
    // (his gold glitter over the gold, a 4 cm repeat and 0.3 mm deep, as Look 2's gold)
    prints: [{ ...GOLD_GLITTER, on: GREEN_GOLD.gold, metres: 0.04, depth: 0.0003 }],
    frontPanels: {
      file: 'stencils/green-gold-front.png', halfWidth: 0.2, bottom: -0.18, top: 0.92, mmPerStep: 0.4,
      main: GREEN_GOLD.gold, outline: GREEN_GOLD.copper, lines: GREEN_GOLD.green, outlineWidth: 0.008,
      roughness: 0.28, metalness: 0.35,
    },
  },
  gun: { metal: 0x18261d, glow: 0xd8b04a },
  pieces: {
    plate: GREEN_GOLD.gold, trim: GREEN_GOLD.gold, accent: GREEN_GOLD.copper, sole: '#20150c', glow: '',
    boots: true, cuffs: false, shoulders: true, knees: true,
    // (knee-high and flat, as the bronze catsuit's: his reference has gold from her knees down)
    bootTop: 0.03,
  },
};

/** THE STAR KNIGHT's colours (starKnight.ts STAR_KNIGHT_COLOURS: the same; kept apart, as this file is). */
const KNIGHT = Object.freeze({ black: '#151317', crimson: '#7d1c2b', lining: '#3e0d16', gold: '#c9a24f' });
/**
 * THE FANTASY STAR KNIGHT (starKnight.ts; look 3 of Joshua's four-looks board): the black suit glossy; the crimson cups
 * and side panels, their gold edges, the gold crest, V and belly lines and the filigree drawn live on her front
 * (frontPanels.ts, the picture from scripts/make_star_knight_stencil.py, whose numbers these must match), with Joshua's
 * gold glitter over the gold; GOLD shoulder plates and long gold bracers (`metal`), a black collar edged gold, black
 * fingerless gloves, black knee caps edged gold, black knee boots with small heels and gold piping (Look 2's set,
 * `design: 'anime'`, in his colours); a dark leather belt with gold fittings, one holster, no pouches; and the CRIMSON
 * CAPE from her belt round her sides and back, below her knees, edged gold and lined a darker crimson (Look 2's hip
 * panels, `hipPanel*`), swinging with her thighs.
 */
const STAR_KNIGHT_GEAR: LookGear = {
  belt: { belt: 0x3a1a14, edge: 0x6a2a1e, buckle: 0xd8b25a, accent: 0xd8b25a, strap: 0x2a130f, holster: 0x18161a, plate: 0xb8923e },
  beltLine: [-0.06, 0.035, 0.1],
  clothShine: {
    cloth: 0.32, trim: 0.24,
    prints: [{ ...GOLD_GLITTER, on: KNIGHT.gold, metres: 0.04, depth: 0.0003 }],
    frontPanels: {
      file: 'stencils/star-knight-front.png', halfWidth: 0.2, bottom: -0.1, top: 1.06, mmPerStep: 0.4,
      main: KNIGHT.crimson, outline: KNIGHT.gold, lines: KNIGHT.gold, outlineWidth: 0.006,
      roughness: 0.3, metalness: 0.2,
      // (her cups on her shape as it is now, her side panels and belly lines riding her belly: frontPanels.ts `nowAbove`)
      nowAbove: [0.48, 0.6],
    },
  },
  gun: { metal: 0x18161a, glow: 0xd8b25a },
  holsters: ['right'], pouches: false,
  pieces: {
    plate: KNIGHT.black, trim: '#1c1a1e', accent: KNIGHT.gold, sole: '#0e0d0f', glow: '',
    boots: true, cuffs: true, shoulders: true, knees: true, collar: true, gloves: true, design: 'anime',
    metal: KNIGHT.gold,
    // (the cape: from the belt round her sides and back, open in front, to below her knees)
    // (and her knee plates gold, a darker gold edged in the bright, as his board's)
    kneePlate: '#9a7632',
    hipPanelLining: KNIGHT.lining, hipPanelColour: KNIGHT.crimson, hipPanelDown: 0.68, hipPanelArc: [98, 180],
    hipPanelTop: [0.017, 0.082],
  },
};

/** THE VANGUARD's colours (vanguard.ts VANGUARD_COLOURS: the same; kept apart, as this file is). */
const VANGUARD = Object.freeze({ navy: '#1d2848', red: '#a51d2b', gold: '#c9a24f', silver: '#bfc3cb' });
/**
 * THE SUPERHERO VANGUARD (vanguard.ts; look 4 of Joshua's four-looks board): the navy suit glossy; her own emblem (a
 * winged V) drawn live (frontPanels.ts, the picture from scripts/make_vanguard_stencil.py,
 * whose numbers these must match); SILVER shoulder plates and silver wrist guards edged red (`metal`), red fingerless
 * gloves, a red collar edged gold, silver knee guards edged gold, navy knee boots with small heels and gold piping (Look
 * 2's set, `design: 'anime'`, in his colours; their toes silver); a dark leather belt with silver fittings and its pouches.
 */
const VANGUARD_GEAR: LookGear = {
  belt: { belt: 0x3b2418, edge: 0x5e3a24, buckle: 0xc8ccd4, accent: 0xc9a24f, strap: 0x2e1c12, holster: 0x1a1c24, plate: 0x9aa0aa },
  beltLine: [-0.06, 0.035, 0.1],
  clothShine: {
    cloth: 0.34, trim: 0.3,
    frontPanels: {
      file: 'stencils/vanguard-front.png', halfWidth: 0.2, bottom: -0.1, top: 1.06, mmPerStep: 0.4,
      main: VANGUARD.gold, outline: VANGUARD.gold, lines: VANGUARD.navy, outlineWidth: 0.0015,
      roughness: 0.3, metalness: 0.3,
    },
  },
  gun: { metal: 0x1a1c24, glow: 0xc9a24f },
  holsters: ['right'],
  pieces: {
    plate: VANGUARD.navy, trim: VANGUARD.red, accent: VANGUARD.gold, sole: '#101420', glow: '',
    boots: true, cuffs: true, shoulders: true, knees: true, collar: true, gloves: true, design: 'anime',
    metal: VANGUARD.silver, kneePlate: VANGUARD.silver, bootToe: VANGUARD.silver, cuffFrom: 0.74,
  },
};

/** JOHN'S ONE-PIECE SUIT's colours (johnSuit.ts JOHN_SUIT_COLOURS: the same). */
const JOHN_SUIT = Object.freeze({ suit: '#26382a', neon: '#39ff14' });
/**
 * JOHN'S ONE-PIECE SUIT (johnSuit.ts; the board's J1 in dark hunter green and his neon): his black belt and holsters with
 * neon fittings, black guns glowing neon; a satin suit; the A.R.C.H. emblem on his left chest in neon; mid-calf black
 * combat boots with a neon band and neon soles (the board's boots). `camo`: his camouflage suit, the same bake with a
 * hunter camouflage over the suit's own green (scripts/make_camo_tile.py), half a metre a repeat.
 */
function johnSuitGear(camo: boolean, neon: string = JOHN_SUIT.neon): LookGear {
  const n = parseInt(neon.slice(1), 16);
  return {
    belt: { belt: 0x141416, edge: 0x24262a, buckle: n, accent: n, strap: 0x141416, holster: 0x101012, plate: 0x24262a },
    beltLine: [-0.04, 0.04, 0.1],
    clothShine: {
      cloth: 0.5, trim: 0.45,
      ...(camo ? { prints: [{ file: 'fabrics/hunter-camo-tile.png', on: JOHN_SUIT.suit, metres: 0.5 }] } : {}),
      // (on his chest: a little bigger than on Mary, over his left pectoral as on the board's J1)
      emblem: archEmblem(neon, JOHN_EMBLEM),
    },
    gun: { metal: 0x121314, glow: n },
    // (his soles a dark shade of the trim: the neon's was #1d4a14)
    pieces: { plate: '#1b1d1c', trim: '#111312', accent: neon, sole: neon === JOHN_SUIT.neon ? '#1d4a14' : shadeOf(neon, 0.3), glow: '', boots: true, cuffs: false, shoulders: false, bootTop: 0.55 },
  };
}

/**
 * JOHN'S OWN BLACK AND NEON (john.ts), his default outfit: its neon in any outfit colour (Joshua, 2026-12-16: "They
 * should both update regardless who is playing what character"; before v0.2.210 only his black suit took a colour).
 * The neon is on his belt's fittings and buckle, his guns' glow and his clips; nothing else of his gear changes.
 */
function johnGear(neon: string): LookGear {
  const n = parseInt(neon.slice(1), 16);
  return {
    belt: { belt: 0x141416, edge: 0x24262a, buckle: n, accent: n, strap: 0x141416, holster: 0x101012, plate: 0x24262a },
    gun: { metal: 0x121314, glow: n },
  };
}

/**
 * JOHN'S CASUAL OUTFITS' GEAR (johnCasual/: the board's J1-J6), each outfit's numbers in its own small file (jN-gear.ts):
 * his near-black belt with a silver buckle and the outfit's `accent` on its fittings, holsters and pouches; dark guns
 * glowing the accent; the A.R.C.H. emblem on his left chest (the accent's, or `emblem`'s colour; `emblemAt` its place,
 * or `emblem: null` for none); black combat boots (`boot`, `bootTrim`, `sole`), PLAIN as the board draws them: the band
 * round their tops, the line down their fronts and their heels in `bootAccent` (left out: a dark grey, #2a2c30; set it
 * to the outfit's accent for boots in its colour), their tops `bootTop` of the way down his shin (0.7: above his ankle);
 * `cloth` and `trim` how glossy his clothes are (left out: the fabrics' own).
 */
export interface JohnCasualGear {
  readonly accent: string;
  readonly emblem?: string | null;
  readonly emblemAt?: Partial<Pick<EmblemStyle, 'width' | 'down' | 'left'>>;
  readonly boot?: string;
  readonly bootTrim?: string;
  readonly bootAccent?: string;
  readonly sole?: string;
  readonly bootTop?: number;
  readonly cloth?: number;
  readonly trim?: number;
  /**
   * A JACKET'S STAND-UP COLLAR (fast/suitGear.ts `collarColour`): its colour, its top edge in the outfit's accent (so a
   * palette changes it), how many degrees it is open at his front and how far it stands up his neck. Left out: none.
   */
  readonly collar?: { readonly colour: string; readonly open: number; readonly to: number; readonly from?: number };
}
function johnCasualGear(o: JohnCasualGear, accent: string = o.accent): LookGear {
  const a = parseInt(accent.slice(1), 16);
  const emblem = o.emblem === null ? null : archEmblem(o.emblem ?? accent, { ...JOHN_EMBLEM, ...o.emblemAt });
  return {
    belt: { belt: 0x141416, edge: 0x2a2c30, buckle: 0xb8bcc4, accent: a, strap: 0x141416, holster: 0x101012, plate: 0x26282d },
    beltLine: [-0.04, 0.04, 0.1],
    clothShine: { ...(o.cloth !== undefined ? { cloth: o.cloth } : {}), ...(o.trim !== undefined ? { trim: o.trim } : {}), ...(emblem ? { emblem } : {}) },
    gun: { metal: 0x121314, glow: a },
    // (the boots plain unless an outfit gives them its accent: a palette then changes them too, as `accent` is passed in)
    pieces: {
      plate: o.boot ?? '#1b1c1f', trim: o.bootTrim ?? '#111214', accent: o.bootAccent === o.accent ? accent : o.bootAccent ?? '#2a2c30', sole: o.sole ?? '#0c0c0d', glow: '', boots: true, cuffs: false, shoulders: false, bootTop: o.bootTop ?? 0.7,
      ...(o.collar ? { collar: true, collarColour: o.collar.colour, collarEdge: accent, collarOpen: o.collar.open, collarTo: o.collar.to, collarFrom: o.collar.from } : {}),
    },
  };
}

/** A colour darkened to `share` of its brightness ('#rrggbb'). */
function shadeOf(hex: string, share: number): string {
  const v = parseInt(hex.slice(1), 16);
  const c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => Math.round(x * share));
  return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
}

/**
 * THE GEAR OF A LOOK IN A PALETTE (looks/palettes.ts; Joshua, 2026-12-09: "Changing colors should also update the
 * matching... Boots and accessories, Emblems, Weapon accents"): the looks that come in every palette, each with its gear
 * made again in the palette's colour where it wore its accent (the belt's fittings, holster and pouch trim, the guns'
 * glow, the boots' band, the A.R.C.H. emblem). Null for a look that does not.
 */
const PALETTE_GEAR: Readonly<Record<string, (accent: string) => LookGear>> = {
  maryResearchSuit: marySuitGear,
  maryExplorerSuit: marySuitGear,
  maryStealthSuit: marySuitGear,
  johnSuitBlack: (accent) => johnSuitGear(false, accent),
  john: johnGear,
  johnCave: (accent) => johnSuitGear(false, accent),
  johnField: (accent) => johnSuitGear(false, accent),
  johnTechTee: (accent) => johnCasualGear(J1_GEAR, accent),
  johnTrainingTank: (accent) => johnCasualGear(J2_GEAR, accent),
  johnZipTop: (accent) => johnCasualGear(J3_GEAR, accent),
  johnRomper: (accent) => johnCasualGear(J4_GEAR, accent),
  johnJacket: (accent) => johnCasualGear(J5_GEAR, accent),
};
export function paletteGear(look: string, accent: string): LookGear | null {
  return PALETTE_GEAR[look]?.(accent) ?? null;
}

export const LOOK_GEAR: Readonly<Record<string, LookGear>> = {
  /** THE GREEN AND GOLD CATSUIT (above). */
  greenGoldSuit: GREEN_GOLD_GEAR,
  /** THE FANTASY STAR KNIGHT (above). */
  starKnight: STAR_KNIGHT_GEAR,
  /** THE SUPERHERO VANGUARD (above). */
  vanguard: VANGUARD_GEAR,
  /** JOHN'S ONE-PIECE SUIT, hunter green, and the same in camouflage (above). */
  johnSuit: johnSuitGear(false),
  johnSuitCamo: johnSuitGear(true),
  /** JOHN'S ONE-PIECE SUIT IN BLACK, his neon trim (any palette's colour: `paletteGear`). */
  johnSuitBlack: johnSuitGear(false),
  /** JOHN'S J2 AND J3 SUITS (johnCatsuits.ts): his suits' gear in their trims' colours, sky blue and olive green. */
  johnCave: johnSuitGear(false, '#36a6dc'),
  johnField: johnSuitGear(false, '#7c9a2c'),
  /** JOHN'S CASUAL OUTFITS (johnCasual/: the board's J1-J6), each in its own colours (jN-gear.ts). */
  johnTechTee: johnCasualGear(J1_GEAR),
  johnTrainingTank: johnCasualGear(J2_GEAR),
  johnZipTop: johnCasualGear(J3_GEAR),
  johnRomper: johnCasualGear(J4_GEAR),
  johnJacket: johnCasualGear(J5_GEAR),
  johnFieldCasual: johnCasualGear(J6_GEAR),
  /** MARY'S CASUAL OUTFITS (casualSets.ts): M1 blue, M2 burgundy, M3 purple, M4 orange, M5 white, M6 olive. */
  maryCasualTee: maryCasualGear('#2f6fe0'),
  maryCasualTank: maryCasualGear('#a3304a'),
  maryCasualHenley: maryCasualGear('#8a45d0'),
  maryCasualPolo: maryCasualGear('#f0641a'),
  maryCasualCrop: maryCasualGear('#d8dce2'),
  maryCasualField: maryCasualGear('#9ea84a'),
  /** MARY'S CATSUITS (marySuits.ts): M1 teal, M2 orange, M3 red. */
  maryResearchSuit: marySuitGear('#18c6c8'),
  maryExplorerSuit: marySuitGear('#f2961c'),
  maryStealthSuit: marySuitGear('#e0141c'),
  /** THE OPENING DEMO'S OTHER PEOPLE (cast.ts; their trims there): their outfits' own gear in their colours. */
  castMarcus: johnSuitGear(false, '#7c9a2c'),
  castLena: marySuitGear('#9a5cf0'),
  castTheo: johnSuitGear(false, '#ff8a1e'),
  castDana: { ...maryCasualGear('#8a45d0'), pieces: { plate: '#2a2b30', trim: '#1a1b1f', accent: '#3a3b42', sole: '#0b0b0d', glow: '', boots: true, cuffs: false, shoulders: false, bootTop: 0.8 } },
  // THE CATSUIT COLOURS, each in its three styles (catsuitStyles.ts): the same gear for every style
  ...inThreeStyles({
    /** THE GOLD CATSUIT: gold boots, a black belt with gold fittings, black guns glowing gold; a metal sheen. */
    catsuitGold: catsuitGear({ boot: '#c8962e', trim: '#7a5414', accent: '#f0c24a', sole: '#1a1408', belt: 0x16140f, edge: 0x2a241a, buckle: 0xe0b040, gun: 0x18150e, metal: 0.35, cloth: 0.24 }),
    /** THE BLACK CATSUIT: black boots, a black belt with silver fittings, black guns glowing silver-blue. */
    catsuitBlack: catsuitGear({ boot: '#16171b', trim: '#2c2e34', accent: '#9fc3ff', sole: '#08080a', belt: 0x1a1a1e, edge: 0x34363c, buckle: 0xc0c4cc, gun: 0x121316, cloth: 0.22 }),
    /** THE SILVER CATSUIT: silver boots, a dark belt with silver fittings, dark guns glowing cyan; a metal sheen. */
    catsuitSilver: catsuitGear({ boot: '#a9aeb6', trim: '#5c6068', accent: '#7fe8ff', sole: '#141518', belt: 0x24262c, edge: 0x4a4e56, buckle: 0xd0d4dc, gun: 0x1c1e22, metal: 0.35, cloth: 0.24 }),
    /** BLACK AND GOLD (the gold catsuit's bakes): gold boots, the lower colour; a black belt with gold fittings. */
    catsuitBlackGold: catsuitGear({ boot: '#c8962e', trim: '#16171b', accent: '#f0c24a', sole: '#0c0b08', belt: 0x16140f, edge: 0x2a241a, buckle: 0xe0b040, gun: 0x18150e, metal: 0.25, cloth: 0.24, twoTone: { on: '#c8962e', top: '#141519' } }),
    /** GOLD AND BLACK (the black catsuit's bakes): black boots edged gold; a black belt with gold fittings. */
    catsuitGoldBlack: catsuitGear({ boot: '#16171b', trim: '#c8962e', accent: '#f0c24a', sole: '#08080a', belt: 0x16140f, edge: 0x2a241a, buckle: 0xe0b040, gun: 0x18150e, metal: 0.25, cloth: 0.24, twoTone: { on: '#141519', top: '#c8962e' } }),
    /** BLACK AND SILVER (the silver catsuit's bakes): silver boots, a dark belt with silver fittings. */
    catsuitBlackSilver: catsuitGear({ boot: '#a9aeb6', trim: '#16171b', accent: '#7fe8ff', sole: '#141518', belt: 0x1a1a1e, edge: 0x34363c, buckle: 0xd0d4dc, gun: 0x121316, metal: 0.25, cloth: 0.24, twoTone: { on: '#a9aeb6', top: '#141519' } }),
  }),
  /**
   * THE SHADOW OPERATIVE CATSUIT (shadowSuit.ts; look 1 of Joshua's board): a leather-brown belt SLUNG on her
   * hips -- at her sides a little over her hip joints, behind higher, at her front sagging down toward her pelvis --
   * with a steel buckle and red accents, black holsters and pouches; tall flat black combat boots with a red band and
   * dark wrist cuffs; no shoulder plates (look 1 has none) and no glowing strips.
   */
  /**
   * JOHN (john.ts; Joshua, 2026-11-21: "Black and Neon Green"): a black belt, straps and holsters with neon green
   * fittings, black guns glowing neon green (and his clips). Since v0.2.210 in any outfit colour (`johnGear`).
   */
  john: johnGear(JOHN_SUIT.neon),
  shadowSuit: {
    // (a leather brown light enough to read on the near-black suit, as look 1's belt does)
    belt: { belt: 0x6e5443, edge: 0x947866, buckle: 0xb4b8c0, accent: 0xff0000, strap: 0x5a4436, holster: 0x121214, plate: 0x1c1c20 },
    beltLine: [-0.06, 0.035, 0.1],
    // (the knit: between the full gloss, 0.42, and half of it, 0.57 -- Joshua, 2026-11-19: "I prefer the more glossy
    //  look as it looks more like a sci-fi spacesuit... between the two... a good compromise"; the smooth trim: glossier)
    // (darken: the knit's Dark gray about half way to its Black -- Joshua: "darkening the image about 50%")
    // (knit: the game's knit over the suit -- the PERFORATED MESH of his picture; the athletic knit was at the stitch
    //  Joshua picked from the 1x-4x pictures, 2.2x)
    clothShine: { cloth: 0.49, trim: 0.22, darken: 0.48, knit: { ...PERFORATED_MESH, stitch: 1.5, strength: 1 } },
    // (blackened metal and the suit's red, as the guns in Look 1's picture)
    gun: { metal: 0x141518, glow: 0xff0000 },
    pieces: {
      plate: '#1b1c20', trim: '#2c2d33', accent: '#ff0000', sole: '#0e0e10', glow: '',
      boots: true, cuffs: true, shoulders: false,
    },
  },
  /**
   * THE BRONZE CATSUIT (bronzeSuit.ts; one of Joshua's catsuit styles): its smooth bronze very glossy, as his picture's
   * near-liquid sheen; a dark leather belt with bronze fittings; flat knee-high bronze boots, no cuffs; bronzed guns.
   */
  bronzeSuit: {
    belt: { belt: 0x3a2416, edge: 0x6a4228, buckle: 0xc07a40, accent: 0xc07a40, strap: 0x2e1c10, holster: 0x2a1a0e, plate: 0x4a2812 },
    beltLine: [-0.06, 0.035, 0.1],
    // (Joshua's pebble picture's grain over the bronze: 12 cm a repeat, 0.3 mm deep)
    clothShine: { cloth: 0.3, trim: 0.16, prints: [{ ...BRONZE_PEBBLE, on: '#84461f', metres: 0.12, depth: 0.0003 }] },
    gun: { metal: 0x2a1a0e, glow: 0xc07a40 },
    pieces: {
      plate: '#8a5028', trim: '#4a2812', accent: '#c07a40', sole: '#1e120a', glow: '',
      boots: true, cuffs: false, shoulders: false,
      // (KNEE-HIGH and flat: Joshua, 2026-11-20, "knee high flat-footed boots")
      bootTop: 0.03,
    },
  },  // (version B: the same gear)
  bronzeSuitLow: {
    belt: { belt: 0x3a2416, edge: 0x6a4228, buckle: 0xc07a40, accent: 0xc07a40, strap: 0x2e1c10, holster: 0x2a1a0e, plate: 0x4a2812 },
    beltLine: [-0.06, 0.035, 0.1],
    // (Joshua's pebble picture's grain over the bronze: 12 cm a repeat, 0.3 mm deep)
    clothShine: { cloth: 0.3, trim: 0.16, prints: [{ ...BRONZE_PEBBLE, on: '#84461f', metres: 0.12, depth: 0.0003 }] },
    gun: { metal: 0x2a1a0e, glow: 0xc07a40 },
    pieces: {
      plate: '#8a5028', trim: '#4a2812', accent: '#c07a40', sole: '#1e120a', glow: '',
      boots: true, cuffs: false, shoulders: false,
      // (KNEE-HIGH and flat: Joshua, 2026-11-20, "knee high flat-footed boots")
      bootTop: 0.03,
    },
  },  // (his high neck: the same gear)
  bronzeSuitHigh: {
    belt: { belt: 0x3a2416, edge: 0x6a4228, buckle: 0xc07a40, accent: 0xc07a40, strap: 0x2e1c10, holster: 0x2a1a0e, plate: 0x4a2812 },
    beltLine: [-0.06, 0.035, 0.1],
    // (Joshua's pebble picture's grain over the bronze: 12 cm a repeat, 0.3 mm deep)
    clothShine: { cloth: 0.3, trim: 0.16, prints: [{ ...BRONZE_PEBBLE, on: '#84461f', metres: 0.12, depth: 0.0003 }] },
    gun: { metal: 0x2a1a0e, glow: 0xc07a40 },
    pieces: {
      plate: '#8a5028', trim: '#4a2812', accent: '#c07a40', sole: '#1e120a', glow: '',
      boots: true, cuffs: false, shoulders: false,
      // (KNEE-HIGH and flat: Joshua, 2026-11-20, "knee high flat-footed boots")
      bootTop: 0.03,
    },
  },
  /**
   * THE ANIME SPACE HEROINE (spaceHeroine.ts; look 2 of Joshua's board): a brown leather belt with gold buckle and
   * edges; the holster navy; her guns dark with gold. Her leotard a smooth satin sheen. (Her 3D pieces come next.)
   */
  /**
   * BREEZY (breezy.ts; Joshua's outfit design 3): a strap down each side of her from in under her cup (35.2 cm over
   * her hip joints at her sides), across her crop top's hem, down over her belt (her bikini's band) to its middle, 3.2 cm wide at the top narrowing to
   * 1.2 at the bottom, 64 degrees round her from her front at the top (off her cups) to 78 at the bottom, navy edged
   * pale blue, a silver buckle at each end.
   * Her BELT is her bikini's waistband, slung low on her hips, navy with a silver buckle (his reference's silver plate);
   * one holster, on her right thigh, no pouches (as Look 2). Her suit a satin leather (its Flat cloth glossier); MAROON
   * shoulder plates edged silver, navy bracers banded maroon, and low navy boots with small heels (Look 2's set,
   * `design: 'anime'`, in her colours). Read off his picture: all to be judged by him.
   */
  breezy: {
    belt: { belt: 0x2c3146, edge: 0x8fc4ff, buckle: 0xc3c1c9, accent: 0x8fc4ff, strap: 0x2c3146, holster: 0x23273a, plate: 0x23273a },
    beltLine: [-0.065, 0.04, 0.07],
    clothShine: { trim: 0.32 },
    gun: { metal: 0x23273a, glow: 0x8fc4ff },
    holsters: ['right'], pouches: false,
    // (Joshua, 2026-12-08: "modify the bottom thinner going thicker higher up"; "latching to the front edge of the breast
    //  cups... look weird": its top moved round off her cups, onto the navy band under them, at her top's hem)
    // (then, of his circled picture: "the top and bottom are flush with the top and bottom so it looks off and like it
    //  doesn't belong": it now runs up in under her cup, its buckle across her top's hem, and down over her belt to its
    //  middle, its buckle on the belt)
    sideStraps: { topAboveHips: 0.352, topBuckleAboveHips: 0.306, bottomAboveHips: 0.022, bottomOnBelt: true, turnTop: 90, turnBottom: 90, halfTop: 0.016, halfBottom: 0.006 },
    pieces: {
      plate: '#363b4f', trim: '#7a2632', accent: '#c3c1c9', sole: '#1d2030', glow: '',
      // (low boots, so her painted boot legs -- his slanted tops, the silver knee panels, the blue line -- show above)
      boots: true, cuffs: true, shoulders: true, design: 'anime', bootTop: 0.72,
    },
  },
  /**
   * THE CRIMSON CROP JACKET (cropJacket.ts; Joshua's outfit design 1): a crimson leather belt slung low on her hips
   * (under her belly in front), silver buckle and keepers; one holster, on her right thigh, no pouches (his reference
   * has none: as Breezy); her jacket and leggings a leather's sheen. SILVER shoulder plates and wrist cuffs (`metal`),
   * banded charcoal, their slots glowing; charcoal fingerless gloves; crimson boots to mid-calf with small heels, a
   * charcoal toe cap, sole and heel, silver piping (Look 2's set, `design: 'anime'`, in his colours).
   */
  cropJacket: {
    belt: { belt: 0x5c1622, edge: 0x9a2c3c, buckle: 0xc2c1c8, accent: 0xd6eeff, strap: 0x5c1622, holster: 0x2d2c32, plate: 0xc2c1c8 },
    beltLine: [-0.075, 0.03, 0.06],
    clothShine: {
      trim: 0.34,
      // ITS HEM BAND UNDER HER BUST, DRAWN LIVE (Joshua, 2026-12-08: "check under the breasts... it gets off with a
      // larger belly"): the charcoal band, its pale glowing line and the zip through it, from the picture made by
      // scripts/make_crop_jacket_stencil.py (whose numbers these must match), over her bare skin too (`onSkin`: the
      // jacket's painted edge is raised under it, cropJacket.ts `FRONT_LIFT`); the jacket's own smooth cloth's shine.
      // In front, on her shape as it is now (a level cut, clean at any belly); round her side, from 8.5 to 12.5 cm out
      // from her middle, riding her skin as the jacket's paint does where it is no longer raised under the band, so the
      // two stay together as her belly grows (frontPanels.ts `nowWithin`)
      frontPanels: {
        file: 'stencils/crop-jacket-front.png', halfWidth: 0.2, bottom: 0.5, top: 0.8, mmPerStep: 0.2,
        main: '#2d2c32', outline: '#d6eeff', lines: '#c2c1c8', outlineWidth: 0,
        roughness: 0.34, metalness: 0, onSkin: true, nowWithin: [0.085, 0.125], nowMoving: true,
      },
    },
    gun: { metal: 0x2d2c32, glow: 0xd6eeff },
    holsters: ['right'], pouches: false,
    pieces: {
      plate: '#5c1723', trim: '#2d2c32', accent: '#c2c1c8', sole: '#1e1d22', glow: '#cfe9ff',
      boots: true, cuffs: true, shoulders: true, gloves: true, design: 'anime', bootTop: 0.4,
      metal: '#bebdc5', cuffFrom: 0.72,
    },
  },
  spaceHeroine: {
    belt: { belt: 0x6a4a34, edge: 0xc9a35e, buckle: 0xd8b46a, accent: 0xc9a35e, strap: 0x3a2a20, holster: 0x1c2445, plate: 0x1c2445 },
    beltLine: [-0.06, 0.035, 0.1],
    // (Joshua's pictures laid on in their own colours: his navy over the navy, a 10 cm repeat; his gold glitter over the
    //  gold, a 4 cm repeat, so its glints are fine on the thin piping; his white tech pattern over the white, 14 cm. Depth, Joshua: "add some depth to the blue and gold": 0.4 and 0.3 mm)
    clothShine: { cloth: 0.5, trim: 0.42, prints: [{ ...NAVY_SPARKLE, on: '#1c2445', metres: 0.1, depth: 0.0004 }, { ...GOLD_GLITTER, on: '#c59b60', metres: 0.04, depth: 0.0003 }, { ...WHITE_TECH, on: '#efeef3', metres: 0.14 }] },
    gun: { metal: 0x23283a, glow: 0xd8b46a },
    // (Joshua, 2026-11-19: "Go for one holster": on her right thigh, as in his picture; no clip pouches)
    holsters: ['right'], pouches: false,
    // (her pieces, Look 2's set: plate = its white, trim = its navy, accent = its gold, sole navy)
    pieces: {
      plate: '#eeeef2', trim: '#1c2445', accent: '#c9a35e', sole: '#1c2445', glow: '',
      boots: true, cuffs: true, shoulders: true, design: 'anime', knees: true, collar: true, gloves: true, hipPanelLining: '#b3202a',
      // (the panels hang from the middle of the belt: its top is 3.5 cm over her hip joints at her sides, 10 cm behind)
      hipPanelTop: [0.017, 0.082],
    },
  },
  /**
   * THE GRAY AND RED SUIT (graySuit.ts; Joshua's outfit design 2): a gray belt with silver edges and a glowing pale
   * blue accent where it was pink, holsters and pouches in dark gray; tall flat combat boots, wrist cuffs and shoulder
   * plates in the suit's light gray, darker gray and red, with glowing pale blue strips.
   */
  graySuit: {
    // (gunmetal gray and the suit's red)
    gun: { metal: 0x3c4049, glow: 0xc4142e },
    belt: { belt: 0x5a5e68, edge: 0xa9aeb8, buckle: 0xd0d4dc, accent: 0x9fe6ff, strap: 0x5a5e68, holster: 0x2a2d34, plate: 0x3c4049 },
    pieces: {
      plate: '#c9ccd3', trim: '#7d818b', accent: '#8e1f36', sole: '#25272d', glow: '#a8ecff',
      boots: true, cuffs: true, shoulders: true,
    },
  },
};
