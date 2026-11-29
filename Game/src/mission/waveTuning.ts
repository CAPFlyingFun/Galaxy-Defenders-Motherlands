// ============================================================================
// waveTuning.ts -- EVERY NUMBER OF THE DOME WAVE IN ONE PLACE (step 1a: one
// playable wave on the town map; CLAUDE.md, "COMMANDER DIRECTION").
//
// GAME TUNING: change a number here and the wave, the turrets, the dome's
// damage, the HUD ring and the radar all follow. Distances are metres, times
// seconds, angles radians unless the name says degrees.
//
// WHERE THE NUMBERS COME FROM. Joshua's HTML game (docs/reference/
// galaxy-defenders-mother-overlord.html) is a 2D screen: enemies fall from the
// top and slam into the dome (`ETYPES`, `domeHit(8 + wave*0.6 ...)`); its
// Laser Lance holds a beam on one target, its Mortar lobs at clusters. Here the
// dome is Joshua's real 3D half sphere, 125 m round, so speeds and ranges are
// in metres, chosen so the reference's timing holds: a WISP (its fast small
// one, 10 HP) reaches the dome in about 6 s, a TANK (its slow tough one,
// 90 HP) in about 18 s, and a hit costs a section what it cost the dome there
// (8 + 0.6 a wave, a tank 10 more).
// ============================================================================

/** The two enemy kinds of wave 1 (the reference's `wisp` and `tank`). */
export type EnemyKind = 'wisp' | 'tank';

export interface EnemyTuning {
  /** Its health. */
  hp: number;
  /** Metres a second flying at the dome, and inside it (slower, circling the core). */
  speed: number;
  insideSpeed: number;
  /** Its size: the radius shots are tested against (and its look is drawn to), metres. */
  radius: number;
  /** How far it sways off its line as it comes, metres, and how fast (radians a second). */
  sway: number;
  swayRate: number;
  /** HP it takes off a dome section when it slams into it. */
  domeDamage: number;
  /** Inside the dome: HP it takes off the city core each zap, and seconds between zaps. */
  coreDamage: number;
  zapEvery: number;
}

export const ENEMIES: Readonly<Record<EnemyKind, EnemyTuning>> = Object.freeze({
  // WISP: the fast small flyer (the reference's wisp: hp 10, its quickest common foe, pink)
  wisp: { hp: 10, speed: 30, insideSpeed: 16, radius: 1.6, sway: 7, swayRate: 1.7, domeDamage: 9, coreDamage: 2, zapEvery: 1.6 },
  // TANK: the slow tough one (the reference's tank: hp 90, a third of the wisp's speed, green; it hits 10 harder)
  tank: { hp: 90, speed: 11, insideSpeed: 7, radius: 3.4, sway: 1.5, swayRate: 0.6, domeDamage: 19, coreDamage: 5, zapEvery: 2.0 },
});

/** How many of each kind can be in the air at once (the pools: nothing is made while the wave runs). */
export const ENEMY_POOL: Readonly<Record<EnemyKind, number>> = Object.freeze({ wisp: 48, tank: 16 });

/** WHERE THEY COME FROM: spawned out in the sky beyond the dome, this far from the city's middle and this high. */
export const SPAWN = Object.freeze({
  distance: [270, 330] as const,
  height: [70, 150] as const,
  /** How far round from the section they aim at they may start, degrees (so a group comes in at a slant). */
  slantDegrees: 22,
  /** Seconds between two of one group appearing (each drawn between these). */
  apart: [0.35, 0.75] as const,
  /** Where on their section they aim: degrees up the dome from its foot (12 = low on the wall, 55 = high). */
  elevationDegrees: [14, 55] as const,
});

/**
 * WAVE 1 (Joshua's split: "1a = one playable wave"): groups, each at a time after the wave starts, of so many of each
 * kind, sent at one dome section. WHICH section is picked as the wave starts, by what the group is for:
 *   flak / lance  a section that turret covers (they show the turrets working)
 *   gap           a section NEITHER turret covers: the heroine has to fight there
 *   any           anywhere round the dome
 *   breach        a section already broken, if there is one (they go for the hole), else a gap
 * About two minutes, 56 enemies (46 wisps, 10 tanks). The 8th, a heavy group at a gap, breaks that section unless she
 * stops it: the crisis Joshua's direction asks for ("a breach is a recoverable crisis").
 */
export interface WaveGroup { at: number; wisp: number; tank: number; aim: 'flak' | 'lance' | 'gap' | 'any' | 'breach' }
export const WAVE_ONE: readonly WaveGroup[] = Object.freeze([
  { at: 2, wisp: 5, tank: 0, aim: 'flak' },
  { at: 13, wisp: 5, tank: 0, aim: 'lance' },
  { at: 24, wisp: 6, tank: 0, aim: 'any' },
  { at: 36, wisp: 3, tank: 2, aim: 'flak' },
  { at: 48, wisp: 7, tank: 0, aim: 'gap' },
  { at: 60, wisp: 0, tank: 3, aim: 'lance' },
  { at: 72, wisp: 4, tank: 0, aim: 'any' },
  { at: 74, wisp: 4, tank: 0, aim: 'any' },
  { at: 86, wisp: 6, tank: 3, aim: 'gap' },
  { at: 102, wisp: 6, tank: 2, aim: 'breach' },
]);

/** Once a section is broken, this share of the groups that follow (and of their members) turn for the hole. */
export const BREACH_PULL = 0.5;
/** Seconds of "WAVE 1 INCOMING" before the first group's clock starts. */
export const INCOMING_SECONDS = 3;

/** The dome: an enemy has hit it when its middle is this close to the city's middle (the panels sit inside a sphere). */
export const IMPACT_RADIUS_SHARE = 0.965;

/**
 * THE CITY CORE (Joshua's direction: "enemies fly in and attack the city core until the section is resealed"): a
 * crystal floating over the plaza. Enemies through a breach circle it and zap it; at 0 the wave is lost.
 */
export const CORE = Object.freeze({
  hp: 150,
  /** Where it floats (over the plaza's middle), metres up. High enough that nothing circling it meets a roof. */
  height: 30,
  /** How far from it, and how far above or below it, the enemies that get in circle it. */
  orbit: [14, 20] as const,
  orbitHeight: [-2, 8] as const,
});

/**
 * THE TWO ROOFTOP TURRETS of wave 1 (of the first four: Flak, Mortar, Laser Lance, Shield Projector). THEY GUARD THE SKY
 * OUTSIDE THE GLASS ONLY: guns on the roofs firing down into the dome would hit the city, so an enemy through a broken
 * section is the heroine's and John's to stop (her 25% of the work: CLAUDE.md, COMMANDER DIRECTION).
 */
export type TurretKind = 'flak' | 'lance';
export const TURRETS = Object.freeze({
  /** Which roof pad each stands on: the dome section of the pad (city.ts: one pad under each section). Opposite sides. */
  pads: { flak: 1, lance: 7 } as Record<TurretKind, number>,
  /** How far round from its own direction (from the city's middle) a turret covers the sky, either way (degrees). */
  arcDegrees: 75,
  /** The height of its gun above the roof, metres. */
  gunHeight: 2.2,
  /** How fast it turns (radians a second), and how near its aim must be before it fires (degrees). */
  turnRate: 2.6,
  onTargetDegrees: 3,
});

export const FLAK = Object.freeze({
  range: 230,
  /** Shells in a burst, seconds between them, then seconds before the next burst. */
  burst: 5,
  shellGap: 0.12,
  reload: 1.1,
  /** Metres a second a shell flies; it bursts at the point worked out for its target, or by any enemy it passes. */
  shellSpeed: 160,
  proximity: 3,
  /** Each burst's damage: full at its middle, half at the edge of its reach (metres). */
  damage: 10,
  splash: 8,
  /** Shells in the air at once (the pool). */
  pool: 40,
});

export const LANCE = Object.freeze({
  range: 240,
  /** Damage a second: it starts low and ramps up the longer the beam stays on the same target (the reference's lance). */
  dpsFrom: 10,
  dpsTo: 40,
  rampSeconds: 2,
});

/** HER GUNS AND JOHN'S: each shot that meets an enemy takes this off it. */
export const GUN = Object.freeze({
  damage: 4,
  /** A shot strays up to this far off its line (degrees), and counts as a hit this many times the enemy's radius out. */
  spreadDegrees: 0.7,
  assist: 1.4,
  /** How far a shot reaches, and how far her AUTO looks for an enemy, metres. */
  reach: 320,
  autoReach: 200,
});

/**
 * THE HEROINE'S REPAIR at the dome's foot (Joshua's direction: she "commands the dome and fights, repairs and boosts";
 * the task: "a simple hold-to-repair by the heroine at its foot"): standing within `reach` of the glass in a hurt
 * section, the prompt says REPAIR; tapped, she repairs while she stays there. A broken section is SEALED first (its
 * glass back and enemies stopped) once `sealAt` HP have gone in.
 */
export const REPAIR = Object.freeze({
  reach: 14,
  /** HP a second. 0 to full in about 8 s. */
  rate: 12.5,
  sealAt: 30,
});

/**
 * JOSHUA'S 11-STOP SCALE for a dome section's health (CLAUDE.md: "neon green at 100% down through browns, orange, red,
 * magenta at 10%, charcoal at 0, always with the number shown"). Each stop covers the ten below it: 91-100 the first
 * colour, 81-90 the next ... 1-10 magenta; exactly 0 (broken) charcoal. MY READING OF HIS WORDS: he sets the codes.
 */
export const HEALTH_STOPS: readonly string[] = Object.freeze([
  '#2e2f33', // 0    charcoal: broken
  '#ff1fd2', // 1-10   magenta
  '#e81e2c', // 11-20  red
  '#ff5b1f', // 21-30  red-orange
  '#e8811e', // 31-40  orange
  '#a35e2e', // 41-50  rust brown
  '#8e7040', // 51-60  brown
  '#a59a3c', // 61-70  olive brown
  '#a9c934', // 71-80  olive green
  '#8be628', // 81-90  lime
  '#39ff14', // 91-100 neon green
]);

/** The 11-stop colour for a health of `percent` (0-100). */
export function healthColour(percent: number): string {
  if (percent <= 0) return HEALTH_STOPS[0];
  return HEALTH_STOPS[Math.min(10, Math.ceil(Math.min(100, percent) / 10))];
}

/** The game's colours for the wave (the reference's: the wisp's pink, the tank's green, the lance's green beam). */
export const WAVE_COLOURS = Object.freeze({
  wispBody: '#3b2030',
  wispGlow: '#ff5fa2',
  tankBody: '#1d2b22',
  tankGlow: '#69db7c',
  flakShell: '#ffd56b',
  flakBurst: '#ffb347',
  lanceBeam: '#39ff6a',
  coreGlow: '#5ee8c8',
  coreHurt: '#ff4a5e',
  zap: '#ff4a5e',
  repair: '#5ee8c8',
  shard: '#bfeeff',
});
