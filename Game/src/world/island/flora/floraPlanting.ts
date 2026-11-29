// ============================================================================
// floraPlanting.ts -- THE SCI-FI FLORA PLANTED ON THE ISLAND (Settings ->
// WORLD -> Landscaping -> "Sci-fi flora"; Joshua, 2026-11-24: "Good to push so
// I can test the landscaping in the game").
//
// The species are flora/floraModels.ts's (giant mushrooms, clusters, shelf
// fungi, alien plants), each drawn from its NEAR model close by and its FAR
// (light) model further off. This file decides WHERE they grow and draws them.
//
// WHERE: the island is cut into square patches, planted as the camera comes
// near (a few a frame, nearest first) and let go when it is far, so memory
// stays the same however far she goes. Three LAYERS, each with its own patch
// size and reach, because a giant is seen from much further than a fern:
//   SMALL   ground cover (clusters, ferns, pods, coral, shelf tiers on cliffs):
//           a place every 8 m tried, drawn to about 200 m;
//   MEDIUM  the tall caps and shelf boulders: every 20 m tried, the caps drawn
//           to about 470 m, the boulders to about 300 m;
//   GIANTS  the Sky Parasols and Rust Crowns, landmarks: one place a 400 m
//           square tried, drawn to about 1.5 km so they stand on the skyline.
// Every place is tried by a steady number made from where it is (the same
// island always grows the same plants), jittered off the grid, and grows only
// where the ground suits it, by height above the sea and slope, as the ground
// is coloured (groundPaint.ts): the BEACH (sand, under 3 m) a few spore pods
// and siphon coral; GRASS (3-9 m) clusters and ferns; the FOREST (9-700 m)
// the tall caps, clusters, ferns, shelf boulders and, sparsely, the giants;
// bare HILLSIDES fewer; HIGH ground (rock and basalt, over 700 m) shelf
// boulders; steep CLIFF faces shelf tiers growing out of the rock. Nothing in
// the sea (below 0.8 m), and a clear circle round her arrival point (the
// weapons table, bars and door stand there).
//
// DRAWN: ONE InstancedMesh for each species and detail level (at most 22
// draws), refilled from the planted patches whenever the camera has moved a
// few metres or turned a little: only the plants in front of the camera (a
// little wider than its view) and in reach go in, so what the phone draws is
// what can be seen. Each fades in and out with the 3D trees' dithered wipe
// (treeObjects.ts: the near model wipes away from its top as the far one
// wipes in from its foot), so nothing pops.
//
// AT NIGHT: `setNight(0..1)` turns up the glowing parts (floraMaterial.ts).
// THE STEMS ARE SOLID: `trunkBlocks` stops her at the tall caps', the giants'
// and the boulders' feet, as the 3D trees' trunks do.
//
// THE FIRST REGION, ROUND WAILUA (2026-11-28; wailuaRegion.ts): inside the 1 m
// square round her arrival the ground's KINDS are the region's own (`setRegion`):
// the BEACH where the sand is drawn (by height or by the shore, as Settings ->
// WORLD -> Beach sand says), the BANKS of the lagoon, the ponds and the wet low
// ground, the LAWNS of the plain behind the beach, and the hills and forest as
// elsewhere. Each has its own plants and how thick they grow (GROWS: 'bank',
// 'lawn'), and the glowing ones there take that kind's colours (REGION_HUES:
// the sea's cyans and greens on the beach and banks, warm porch-light colours on
// the lawns), so at night the region reads as places.
//
// STANDING ON THE GROUND AS IT IS DRAWN (2026-11-28): the 1 m ground is drawn
// coarser far from the camera and finer near it (lidarDetail.ts), and can be
// switched off and on while she plays; a plant planted on it once stood on the
// ground as it was drawn THEN. Now whenever the ground under a patch changes,
// every plant there is SEATED AGAIN on the ground as drawn now (`reseat`, the
// same rule it was planted by), and when the ground's whole kind changes (the
// 1 m ground turned on or off, the region's rules, the sand) the patches there
// are PLANTED AGAIN in the background (`replant`), each kept until its new one
// is in, so nothing pops out.
// ============================================================================
import * as THREE from 'three';
import type { HydroGround, KauaiHydro } from '../hydro';
import { FADE_FRAGMENT_CUT, FADE_FRAGMENT_HEAD, FADE_VERTEX_HEAD, fadeRange, fadeUniforms, type FadeRange } from '../treeObjects';
import { noise3 } from './floraKit';
import { FLORA_HUES, FLORA_HUE_NAMES, floraUniforms, makeFloraMaterials, type FloraMaterials } from './floraMaterial';
import { FLORA_IDS, buildFlora, triangles, type FloraId, type FloraModel } from './floraModels';
import { floraSpecies } from './floraSpecies';
import type { RegionGround } from '../wailuaRegion';

// ---- the three layers ----------------------------------------------------------------------------------------------
type LayerName = 'small' | 'medium' | 'giant';

/**
 * EACH PLANTING LAYER'S NUMBERS (GAME TUNING; metres):
 *   cell      a patch's side
 *   step      how far apart the places tried are (one a step each way, jittered)
 *   reach     patches are planted out to this far from the camera (the furthest any of its species is drawn)
 *   keep      patches further than this from the camera are let go
 *   clear     how far round her arrival point it keeps clear (plus the plant's own spread)
 */
const LAYERS: Record<LayerName, { cell: number; step: number; reach: number; keep: number; clear: number; salt: number }> = {
  small: { cell: 120, step: 8, reach: 205, keep: 360, clear: 25, salt: 11 },
  medium: { cell: 200, step: 20, reach: 470, keep: 700, clear: 30, salt: 23 },
  giant: { cell: 400, step: 400, reach: 1500, keep: 2100, clear: 80, salt: 37 },
};
/**
 * HOW FAR EACH IS DRAWN (GAME TUNING; metres from the camera to its foot), by how big it is:
 *   nearOut   the near model wipes away over [start, end], as the far one wipes in
 *   farOut    the far model wipes away over [start, end]
 * (Small things gone by about 200 m; the shelf boulders, 1-4 m, by 310; the tall caps by 470; the giants by 1.5 km.)
 */
type DrawClass = 'small' | 'boulder' | 'tall' | 'giant';
const DRAW: Record<DrawClass, { nearOut: [number, number]; farOut: [number, number] }> = {
  small: { nearOut: [48, 62], farOut: [165, 205] },
  boulder: { nearOut: [55, 70], farOut: [250, 310] },
  tall: { nearOut: [72, 90], farOut: [400, 470] },
  giant: { nearOut: [150, 180], farOut: [1350, 1500] },
};
const CLASS_OF: Record<FloraId, DrawClass> = {
  glowbellCluster: 'small', buttonCluster: 'small', crescentFern: 'small', sporePods: 'small', siphonCoral: 'small', bracketTiers: 'small',
  lanternCap: 'tall', umberParasol: 'tall', bracketBoulder: 'boulder',
  skyParasol: 'giant', rustCrown: 'giant',
};

/**
 * THE HEIGHTS THEY ARE PLANTED AT (metres; GAME TUNING), within each species' own range (floraSpecies.ts), and how
 * strongly small ones are favoured (the number a random share is raised to: 1 even, 2 mostly small). The clusters are
 * kept to 3 m: at 5 m their caps' facets show up close.
 */
const PLANT_SIZE: Record<FloraId, [number, number, number]> = {
  glowbellCluster: [0.3, 3, 2.2], buttonCluster: [0.25, 2.2, 2.2], crescentFern: [0.8, 2.8, 1.3], sporePods: [0.6, 2.2, 1.4],
  siphonCoral: [0.6, 2.6, 1.5], bracketTiers: [0.8, 2.6, 1.2],
  lanternCap: [8, 15, 1], umberParasol: [8, 14, 1], bracketBoulder: [1.2, 3.5, 1.4],
  skyParasol: [22, 40, 1], rustCrown: [20, 34, 1],
};

/**
 * HOW FAR EACH SPREADS round its foot (a share of its height): for the clear circle, the view test and, with `solid`,
 * what stops her walking (floraSpecies.ts `solid`; the giants' buttress roots wider than their stems).
 */
const SPREAD: Record<FloraId, number> = {
  glowbellCluster: 0.35, buttonCluster: 0.4, crescentFern: 0.65, sporePods: 0.5, siphonCoral: 0.3, bracketTiers: 0.3,
  lanternCap: 0.32, umberParasol: 0.34, bracketBoulder: 0.5, skyParasol: 0.43, rustCrown: 0.42,
};
const SOLID: Partial<Record<FloraId, number>> = { lanternCap: 0.045, umberParasol: 0.045, bracketBoulder: 0.36, skyParasol: 0.085, rustCrown: 0.085 };

// ---- what grows where ----------------------------------------------------------------------------------------------
/**
 * The kinds of ground, as the ground is coloured (groundPaint.ts): by height above the sea and slope; and inside the
 * Wailua region its own (wailuaRegion.ts): 'bank' (by inland water, wet low ground) and 'lawn' (the plain's low ground).
 */
type Ground = 'beach' | 'grass' | 'forest' | 'hill' | 'high' | 'cliff' | RegionGround;

/**
 * A REGION with its own kinds of ground (the Wailua square: wailuaRegion.ts): where it is (island metres), and the kind
 * at a place, `h` metres up, `slope` 0 flat .. 1 a wall (null: nothing grows there).
 */
export interface FloraRegion {
  box: { x0: number; z0: number; x1: number; z1: number };
  contains(ix: number, iz: number): boolean;
  kindAt(ix: number, iz: number, h: number, slope: number): RegionGround | null;
}

/** A square of ground, island metres (west, north, east, south). */
export interface GroundBox { x0: number; z0: number; x1: number; z1: number }

/** How the ground is told: `h` metres above the sea, `slope` 0 flat .. 1 a wall (1 minus its facing's up). */
function groundKind(h: number, slope: number): Ground | null {
  if (h < 0.8) return null;                  // the sea and the wet edge
  if (slope > 0.3) return 'cliff';           // steep faces are rock at any height
  if (h < 3) return 'beach';
  if (h < 9) return 'grass';
  if (h < 700) return slope > 0.14 ? 'hill' : 'forest';
  return 'high';
}

/**
 * WHAT EACH LAYER GROWS ON EACH GROUND (GAME TUNING): how likely a place tried is to grow anything, and the species
 * picked by weight. (A place left out is left bare: the ground itself shows.)
 */
const GROWS: Record<LayerName, Partial<Record<Ground, { chance: number; pick: [FloraId, number][]; groves?: boolean }>>> = {
  small: {
    beach: { chance: 0.07, pick: [['sporePods', 0.55], ['siphonCoral', 0.45]] },
    // (THE WAILUA REGION'S OWN, 2026-11-28: thick reeds of siphon coral, ferns and glowbells along the water; on the
    //  lawns clusters and ferns gathered round the groves of tall caps (`groves`), open lawn between)
    bank: { chance: 0.6, pick: [['siphonCoral', 0.42], ['crescentFern', 0.38], ['glowbellCluster', 0.2]] },
    lawn: { chance: 0.12, pick: [['buttonCluster', 0.35], ['glowbellCluster', 0.4], ['crescentFern', 0.25]], groves: true },
    grass: { chance: 0.22, pick: [['glowbellCluster', 0.3], ['buttonCluster', 0.3], ['crescentFern', 0.45], ['sporePods', 0.12]] },
    forest: { chance: 0.3, pick: [['glowbellCluster', 0.28], ['buttonCluster', 0.24], ['crescentFern', 0.55], ['siphonCoral', 0.08], ['sporePods', 0.06]] },
    hill: { chance: 0.14, pick: [['crescentFern', 0.5], ['buttonCluster', 0.3], ['glowbellCluster', 0.2]] },
    high: { chance: 0.05, pick: [['glowbellCluster', 0.5], ['siphonCoral', 0.5]] },
    cliff: { chance: 0.06, pick: [['bracketTiers', 1]] },
  },
  medium: {
    grass: { chance: 0.04, pick: [['umberParasol', 0.6], ['lanternCap', 0.4]] },
    // (the region's: tall caps in GROVES on the lawns, like a park's shade trees, open lawn between; a few by the
    //  water; none on the beach, where the sky stays open)
    lawn: { chance: 0.08, pick: [['umberParasol', 0.45], ['lanternCap', 0.55]], groves: true },
    bank: { chance: 0.06, pick: [['lanternCap', 0.65], ['umberParasol', 0.35]] },
    forest: { chance: 0.34, pick: [['lanternCap', 0.36], ['umberParasol', 0.34], ['bracketBoulder', 0.3]] },
    hill: { chance: 0.14, pick: [['bracketBoulder', 0.6], ['umberParasol', 0.2], ['lanternCap', 0.2]] },
    high: { chance: 0.08, pick: [['bracketBoulder', 1]] },
  },
  giant: {
    forest: { chance: 0.4, pick: [['skyParasol', 0.5], ['rustCrown', 0.5]] },
  },
};
/** Giants only on gentler ground well above the sea (GAME TUNING). */
const GIANT_HEIGHTS: [number, number] = [14, 650];

/**
 * GROVES (the Wailua region's lawns, 2026-11-28): how likely a place is to grow, times this, so the tall caps and the
 * small plants round them gather in groves about 100 m across with open lawn between (as a park's trees do), instead
 * of an even sprinkle that reads as nothing much from anywhere. From 0.25 between groves to 3.75 in the thick of one
 * (about 1.3 on average). GAME TUNING.
 */
function groveAt(x: number, z: number): number {
  const n = noise3(x / 110, 0.7, z / 110, 17) * 0.7 + noise3(x / 37, 1.9, z / 37, 23) * 0.3;
  const t = Math.min(1, Math.max(0, (n - 0.5) / 0.2));
  return 0.25 + 3.5 * t * t * (3 - 2 * t);
}

/** A steady number 0..1 for a grid place: the same place always gives the same number. */
function hash(i: number, j: number, salt: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

// ---- one planted plant ---------------------------------------------------------------------------------------------
interface Plant {
  id: FloraId;
  x: number; z: number;      // its foot, island metres
  height: number;            // metres
  reach: number;             // how far it spreads round its foot, metres
  solid: number;             // what stops her round its foot, metres (0: she walks through)
  matrix: THREE.Matrix4;     // where it stands, turned and scaled (island metres)
  hue: THREE.Color | null;   // its glow's colour (glowing species only)
  foot: number;              // how far round its foot the ground is looked at for its lowest point, metres (`seatY`)
  drop: number;              // how far under that lowest point it stands, metres (its sink, less a shelf's lift)
  zone: Ground;              // the kind of ground it was planted on (for the readout and the notes)
}
interface Cell { layer: LayerName; ci: number; cj: number; cx: number; cz: number; plants: Plant[]; solids: Plant[] }

/**
 * WHERE A PLANT'S FOOT STANDS: on the LOWEST ground under its foot (so on a slope it never floats), `drop` metres
 * into it. The same rule when it is planted and whenever the ground under it changes (`reseat`).
 */
function seatY(ground: HydroGround, x: number, z: number, foot: number, drop: number): number {
  let y = ground.surfaceHeightAt(x, z);
  if (foot > 0.3) {
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.4;
      y = Math.min(y, ground.surfaceHeightAt(x + Math.cos(a) * foot, z + Math.sin(a) * foot));
    }
  }
  return y - drop;
}

/** Does a patch (its north-west corner and side) touch a box? */
const touches = (x0: number, z0: number, side: number, b: GroundBox): boolean => x0 < b.x1 && x0 + side > b.x0 && z0 < b.z1 && z0 + side > b.z0;

/**
 * THE WAILUA REGION'S GLOW COLOURS by its kind of ground (GAME TUNING): the sea's own colours on the beach and by the
 * water, the warm light of homes on the lawns. (Elsewhere, and on its hills, `hueAt`'s patches.)
 */
const REGION_HUES: Partial<Record<Ground, readonly (keyof typeof FLORA_HUES)[]>> = {
  beach: ['cyan', 'cyan', 'emerald'],
  bank: ['cyan', 'emerald', 'violet'],
  lawn: ['amber', 'amber', 'violet', 'magenta'],
};

/** Each glowing plant's colour: the same over a stretch of ground (patches of colour), with now and then another. */
function hueAt(x: number, z: number, i: number, j: number, salt: number): THREE.Color {
  const n = noise3(x / 190, 0.5, z / 190, 7) * 0.7 + noise3(x / 60, 1.5, z / 60, 9) * 0.3;
  let k = Math.min(FLORA_HUE_NAMES.length - 1, Math.floor(n * FLORA_HUE_NAMES.length * 1.15 - 0.4));
  if (hash(i, j, salt + 91) < 0.22) k = Math.floor(hash(i, j, salt + 92) * FLORA_HUE_NAMES.length);
  return new THREE.Color(FLORA_HUES[FLORA_HUE_NAMES[Math.max(0, k)]]);
}

// ---- drawing -------------------------------------------------------------------------------------------------------
/** One species' draw at one detail level: an InstancedMesh refilled from the patches. */
interface Draw { id: FloraId; lod: 'near' | 'far'; mesh: THREE.InstancedMesh | null; capacity: number }

/** The wipe's numbers in the vertex program: the plant's foot's level distance to the camera, how far up it the point is. */
const FADE_CALL = `
  vec3 floraWipeFoot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  treeFade(length(cameraPosition.xz - floraWipeFoot.xz), position.y);`;

export interface FloraCounts { trees: number; draws: number; triangles: number }

export class IslandFlora {
  readonly group = new THREE.Group();
  private readonly uniforms = floraUniforms();
  /** The materials for each draw class and detail (each with its own fade), made when first wanted. */
  private materials: Partial<Record<`${DrawClass}-${'near' | 'far'}`, FloraMaterials>> = {};
  private readonly fades: Record<`${DrawClass}-${'near' | 'far'}`, FadeRange>;
  private readonly models = new Map<FloraId, FloraModel>();
  private readonly modelQueue: FloraId[] = [...FLORA_IDS];
  private readonly draws: Draw[] = [];
  private readonly cells: Record<LayerName, Map<string, Cell>> = { small: new Map(), medium: new Map(), giant: new Map() };
  private readonly queues: Record<LayerName, { ci: number; cj: number; d2: number }[]> = { small: [], medium: [], giant: [] };
  private active: boolean;
  private allowed = false;
  private disposed = false;
  /** The camera as it was at the last refill (to know when to refill again). */
  private last = { x: Infinity, z: Infinity, yaw: 0, cells: -1, time: 0 };
  private clock = 0;
  private drawn: FloraCounts = { trees: 0, draws: 0, triangles: 0 };
  private readonly forward = new THREE.Vector3();
  /** The region with its own kinds of ground (the Wailua square, wailuaRegion.ts), or none. */
  private region: FloraRegion | null = null;
  /** Squares whose ground has changed since the last frame: every plant in them is seated again (`reseat`). */
  private readonly reseatBoxes: GroundBox[] = [];
  /** Patches to be planted again (`replant`), by their key 'layer:ci,cj': the old one stays until the new one is in. */
  private readonly stale = new Map<string, { layer: LayerName; ci: number; cj: number }>();
  /** Plants seated again so far, and patches planted again (for the notes and the test pages). */
  readonly reseated = { plants: 0, patches: 0 };

  /**
   * `parent` is the island's group moved by her arrival point (positions inside it are the island's own metres);
   * `active` whether Landscaping is "Sci-fi flora" now; `clear` places (island metres) kept clear of plants (each
   * layer's own `clear` metres round them: her arrival point, where the weapons table, bars and door stand).
   */
  constructor(parent: THREE.Object3D, active: boolean, private readonly clear: { x: number; z: number }[] = []) {
    this.group.name = 'island-flora';
    parent.add(this.group);
    this.active = active;
    this.group.visible = active;
    this.fades = {} as typeof this.fades;
    for (const c of Object.keys(DRAW) as DrawClass[]) {
      const D = DRAW[c];
      // (near: whole from the start, wiped away over nearOut; far: wiped in over nearOut, away over farOut)
      this.fades[`${c}-near`] = fadeRange(0, 0, D.nearOut[0], D.nearOut[1]);
      this.fades[`${c}-far`] = fadeRange(D.nearOut[0], D.nearOut[1], D.farOut[0], D.farOut[1]);
    }
    for (const id of FLORA_IDS) for (const lod of ['near', 'far'] as const) this.draws.push({ id, lod, mesh: null, capacity: 0 });
  }

  /** Landscaping chose (or left) "Sci-fi flora": shown and planted, or hidden (what is planted is kept). */
  setActive(on: boolean): void {
    this.active = on;
    this.group.visible = on;
    this.last.cells = -1; // (refill at once when shown again)
  }

  /** The island's ground round her is in and she is playing: the flora may start (as the forest's `begin`). */
  begin(): void { this.allowed = true; }

  /** NIGHT, 0 day .. 1 night: the glowing parts light up (floraMaterial.ts). The sky's time of day sets it. */
  setNight(n: number): void { this.uniforms.night.value = Math.min(1, Math.max(0, n)); }

  /** What is drawn now (for the readout: plants, draws, triangles). */
  get counts(): FloraCounts { return this.drawn; }

  /**
   * THE REGION'S OWN KINDS OF GROUND (the Wailua square, wailuaRegion.ts), or none (null): changed, the patches it
   * covers (now or before) are planted again in the background.
   */
  setRegion(region: FloraRegion | null): void {
    const before = this.region;
    this.region = region;
    if (before) this.replant(before.box);
    if (region) this.replant(region.box);
  }

  /** THE GROUND UNDER A SQUARE HAS CHANGED (island metres): every plant there is seated again, next frame. */
  reseat(box: GroundBox): void {
    // (nothing planted: nothing to seat. While the flora is hidden the squares wait for it, merged into one past 64)
    if (!this.cells.small.size && !this.cells.medium.size && !this.cells.giant.size) return;
    if (this.reseatBoxes.length >= 64) {
      const all = this.reseatBoxes.splice(0);
      all.push(box);
      box = { x0: Math.min(...all.map((b) => b.x0)), z0: Math.min(...all.map((b) => b.z0)), x1: Math.max(...all.map((b) => b.x1)), z1: Math.max(...all.map((b) => b.z1)) };
    }
    this.reseatBoxes.push(box);
  }

  /**
   * THE GROUND'S KIND UNDER A SQUARE HAS CHANGED (the 1 m ground on or off, the region's rules): every planted patch
   * touching it is seated again at once and planted again in the background, nearest first.
   */
  replant(box: GroundBox): void {
    this.reseat(box);
    for (const layer of Object.keys(LAYERS) as LayerName[]) {
      const side = LAYERS[layer].cell;
      for (const cell of this.cells[layer].values()) {
        if (touches(cell.ci * side, cell.cj * side, side, box)) this.stale.set(`${layer}:${cell.ci},${cell.cj}`, { layer, ci: cell.ci, cj: cell.cj });
      }
    }
  }

  /**
   * Seat every planted plant whose foot touches a square (its middle, or the ground round it that `seatY` looks at) on
   * the ground as drawn now; true if any moved.
   */
  private seatAgain(box: GroundBox, ground: HydroGround): boolean {
    let moved = false;
    // (a foot reaches at most 6 m round its middle: a giant's)
    const wide = { x0: box.x0 - 6, z0: box.z0 - 6, x1: box.x1 + 6, z1: box.z1 + 6 };
    for (const layer of Object.keys(LAYERS) as LayerName[]) {
      const side = LAYERS[layer].cell;
      for (const cell of this.cells[layer].values()) {
        if (!touches(cell.ci * side, cell.cj * side, side, wide)) continue;
        for (const p of cell.plants) {
          const r = p.foot > 0.3 ? p.foot : 0;
          if (p.x + r < box.x0 || p.x - r >= box.x1 || p.z + r < box.z0 || p.z - r >= box.z1) continue;
          const y = seatY(ground, p.x, p.z, p.foot, p.drop);
          const e = p.matrix.elements;
          if (Math.abs(e[13] - y) < 1e-4) continue;
          e[13] = y;   // (a matrix's height is its 14th number: the column of where it stands)
          moved = true;
          this.reseated.plants++;
        }
      }
    }
    return moved;
  }

  /**
   * FOR THE TEST PAGES: every planted plant within `radius` of (cx, cz) (island metres) against the ground as drawn
   * NOW: how far its foot is from where the planting rule would seat it (`seatY`), the most either way, how many float
   * or are buried by more than 5 cm; and how many were planted on each kind of ground.
   */
  seatCheck(ground: HydroGround, cx: number, cz: number, radius: number): { plants: number; floating: number; buried: number; worstUp: number; worstDown: number; zones: Record<string, number> } {
    let plants = 0, floating = 0, buried = 0, worstUp = 0, worstDown = 0;
    const zones: Record<string, number> = {};
    for (const layer of Object.keys(LAYERS) as LayerName[]) {
      for (const cell of this.cells[layer].values()) {
        for (const p of cell.plants) {
          if ((p.x - cx) ** 2 + (p.z - cz) ** 2 > radius * radius) continue;
          plants++;
          zones[p.zone] = (zones[p.zone] ?? 0) + 1;
          const off = p.matrix.elements[13] - seatY(ground, p.x, p.z, p.foot, p.drop);
          worstUp = Math.max(worstUp, off);
          worstDown = Math.min(worstDown, off);
          if (off > 0.05) floating++;
          if (off < -0.05) buried++;
        }
      }
    }
    return { plants, floating, buried, worstUp, worstDown, zones };
  }

  /** A draw class's materials (lit and glow, with its fade at that detail), made the first time they are wanted. */
  private materialsFor(c: DrawClass, lod: 'near' | 'far'): FloraMaterials {
    const key = `${c}-${lod}` as const;
    let m = this.materials[key];
    if (!m) {
      const fade = this.fades[key];
      m = makeFloraMaterials(this.uniforms, {
        // (THE WIPE, as the 3D trees': treeObjects.ts; the same shader text for every layer, its own numbers)
        key: 'island',
        onCompile: (shader) => {
          fadeUniforms(shader, fade);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
              ${FADE_VERTEX_HEAD}`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
              ${FADE_CALL}`);
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
              ${FADE_FRAGMENT_HEAD}`)
            .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
              ${FADE_FRAGMENT_CUT}`);
        },
      });
      this.materials[key] = m;
    }
    return m;
  }

  // ---- planting -------------------------------------------------------------------------------------------------
  /** Is the ground in at all four corners of a patch (so no place in it is planted on a tile still missing)? */
  private patchReady(layer: LayerName, ci: number, cj: number, ground: HydroGround): boolean {
    const s = LAYERS[layer].cell, x0 = ci * s, z0 = cj * s;
    return ground.tileReadyAt(x0, z0) && ground.tileReadyAt(x0 + s, z0) && ground.tileReadyAt(x0, z0 + s) && ground.tileReadyAt(x0 + s, z0 + s);
  }

  /** PLANT ONE PATCH of a layer: every place tried, kept where its ground suits a species, stood on the ground. */
  private buildCell(layer: LayerName, ci: number, cj: number, ground: HydroGround, hydro: KauaiHydro | null): void {
    const L = LAYERS[layer];
    const x0 = ci * L.cell, z0 = cj * L.cell;
    const plants: Plant[] = [];
    const q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0);
    const pos = new THREE.Vector3(), scl = new THREE.Vector3();
    for (let gx = x0; gx < x0 + L.cell; gx += L.step) {
      for (let gz = z0; gz < z0 + L.cell; gz += L.step) {
        const i = Math.round(gx / L.step), j = Math.round(gz / L.step);
        const px = gx + L.step * (0.5 + (hash(i, j, L.salt) - 0.5) * 0.9), pz = gz + L.step * (0.5 + (hash(i, j, L.salt + 1) - 0.5) * 0.9);
        const h = ground.surfaceHeightAt(px, pz);
        if (!(h >= 0.8)) continue;
        // its slope, from the ground a few metres either side
        const d = layer === 'giant' ? 10 : layer === 'medium' ? 4 : 2;
        const sx = (ground.surfaceHeightAt(px + d, pz) - ground.surfaceHeightAt(px - d, pz)) / (2 * d);
        const sz = (ground.surfaceHeightAt(px, pz + d) - ground.surfaceHeightAt(px, pz - d)) / (2 * d);
        const slope = 1 - 1 / Math.sqrt(1 + sx * sx + sz * sz);
        // (inside the Wailua region its own kinds: the beach where the sand is drawn, banks, lawns: wailuaRegion.ts)
        const kind = this.region?.contains(px, pz) ? this.region.kindAt(px, pz, h, slope) : groundKind(h, slope);
        if (!kind) continue;
        const grows = GROWS[layer][kind];
        if (!grows || hash(i, j, L.salt + 2) > grows.chance * (grows.groves ? groveAt(px, pz) : 1)) continue;
        if (layer === 'giant' && (h < GIANT_HEIGHTS[0] || h > GIANT_HEIGHTS[1] || slope > 0.22)) continue;
        // which species (by weight), and how tall
        let total = 0;
        for (const [, w] of grows.pick) total += w;
        let r = hash(i, j, L.salt + 3) * total, id = grows.pick[0][0];
        for (const [sp, w] of grows.pick) { r -= w; if (r <= 0) { id = sp; break; } }
        // (shelf tiers only on faces steep enough to grow out of: over about 57 degrees)
        if (id === 'bracketTiers' && slope < 0.45) continue;
        const [lo, hi, bias] = PLANT_SIZE[id];
        const height = lo + (hi - lo) * hash(i, j, L.salt + 4) ** bias;
        const reach = height * SPREAD[id];
        // nothing round her arrival point
        if (this.clear.some((c) => (px - c.x) ** 2 + (pz - c.z) ** 2 < (L.clear + reach) ** 2)) continue;
        // nothing in a river or lake (only with Rivers & lakes on)
        if (hydro) { const w = hydro.waterLevelAt(px, pz); if (w !== null && w > h - 0.3) continue; }
        // ITS FOOT on the lowest ground under it (so on a slope it never floats), a little into the ground (`seatY`:
        // the same rule seats it again whenever the ground under it changes)
        const foot = Math.min(reach * 0.5, layer === 'giant' ? 6 : 3);
        let drop = layer === 'giant' ? 0.8 : layer === 'medium' ? 0.25 + 0.01 * height : 0.04 + 0.02 * height;
        // turned at random; shelf tiers turned to face down the slope, their back leaning into it
        let turn = hash(i, j, L.salt + 5) * Math.PI * 2;
        q.setFromAxisAngle(up, turn);
        if (id === 'bracketTiers') {
          turn = Math.atan2(-sx, -sz);            // (their front, +z, down the slope)
          q.setFromAxisAngle(up, turn);
          // (the face's angle from level; the tiers' back is leant back by most of what the face lacks of upright)
          const face = Math.acos(Math.min(1, 1 - slope));
          tilt.setFromAxisAngle(side, -(Math.PI / 2 - face) * 0.85);
          q.multiply(tilt);
          drop -= 0.05 * height;
        }
        const y = seatY(ground, px, pz, foot, drop);
        const matrix = new THREE.Matrix4().compose(pos.set(px, y, pz), q, scl.setScalar(height));
        const glows = floraSpecies(id).material === 'glow';
        // (its glow's colour: the region's for its kind of ground, else the island's patches)
        const palette = REGION_HUES[kind];
        const hue = !glows ? null : palette ? new THREE.Color(FLORA_HUES[palette[Math.floor(hash(i, j, L.salt + 93) * palette.length)]]) : hueAt(px, pz, i, j, L.salt);
        plants.push({ id, x: px, z: pz, height, reach, solid: (SOLID[id] ?? 0) * height, matrix, hue, foot, drop, zone: kind });
      }
    }
    this.cells[layer].set(`${ci},${cj}`, { layer, ci, cj, cx: x0 + L.cell / 2, cz: z0 + L.cell / 2, plants, solids: plants.filter((p) => p.solid > 0) });
  }

  // ---- every frame ----------------------------------------------------------------------------------------------
  /**
   * Every frame. `camera` the game's camera; `camX`/`camZ` its place in the island's own metres; `ground` the ground as
   * drawn (island metres); `hydro` the rivers and lakes (null: Rivers & lakes off).
   */
  update(dt: number, camera: THREE.Camera, camX: number, camZ: number, ground: HydroGround, hydro: KauaiHydro | null): void {
    this.uniforms.time.value += dt;
    this.clock += dt;
    if (!this.active || !this.allowed || this.disposed) return;
    // THE MODELS, one species a frame (each a few milliseconds: never all at once, so starting it never hitches)
    if (this.modelQueue.length) {
      const id = this.modelQueue.shift()!;
      this.models.set(id, buildFlora(id));
      return;
    }
    // let go of patches that are far behind, and queue those coming into reach (whose ground is in)
    let changed = false;
    for (const layer of Object.keys(LAYERS) as LayerName[]) {
      const L = LAYERS[layer], cells = this.cells[layer], queue = this.queues[layer];
      for (const cell of [...cells.values()]) {
        if ((cell.cx - camX) ** 2 + (cell.cz - camZ) ** 2 > L.keep * L.keep) { cells.delete(`${cell.ci},${cell.cj}`); changed = true; }
      }
      const reach = L.reach + L.cell * 0.75;
      const c0 = Math.floor((camX - reach) / L.cell), c1 = Math.floor((camX + reach) / L.cell);
      const r0 = Math.floor((camZ - reach) / L.cell), r1 = Math.floor((camZ + reach) / L.cell);
      queue.length = 0;
      for (let ci = c0; ci <= c1; ci++) {
        for (let cj = r0; cj <= r1; cj++) {
          if (cells.has(`${ci},${cj}`)) continue;
          const d2 = ((ci + 0.5) * L.cell - camX) ** 2 + ((cj + 0.5) * L.cell - camZ) ** 2;
          if (d2 > reach * reach || !this.patchReady(layer, ci, cj, ground)) continue;
          queue.push({ ci, cj, d2 });
        }
      }
      queue.sort((a, b) => a.d2 - b.d2);
    }
    // THE GROUND CHANGED UNDER SOME (the 1 m ground built finer or coarser as the camera moved, or switched): those
    // plants seated again on it as it is drawn now (a few hundred, well under a millisecond)
    while (this.reseatBoxes.length) if (this.seatAgain(this.reseatBoxes.shift()!, ground)) changed = true;
    // PLANT a few patches, nearest first, the small layer first (it is what is right round her), within about 3 ms
    const start = performance.now();
    for (const layer of ['small', 'medium', 'giant'] as LayerName[]) {
      const queue = this.queues[layer];
      while (queue.length && performance.now() - start < 3) {
        const { ci, cj } = queue.shift()!;
        this.buildCell(layer, ci, cj, ground, hydro && hydro.isLoaded ? hydro : null);
        changed = true;
      }
    }
    // PLANT AGAIN the patches whose ground's kind changed (in the time left; nearest first): each new one simply
    // takes its old one's place, so the old stays drawn until then
    if (this.stale.size && performance.now() - start < 3) {
      const list = [...this.stale.entries()].map(([key, c]) => {
        const side = LAYERS[c.layer].cell;
        return { key, c, d2: ((c.ci + 0.5) * side - camX) ** 2 + ((c.cj + 0.5) * side - camZ) ** 2 };
      }).sort((a, b) => a.d2 - b.d2);
      for (const { key, c } of list) {
        if (performance.now() - start >= 3) break;
        this.stale.delete(key);
        if (!this.cells[c.layer].has(`${c.ci},${c.cj}`)) continue; // (let go meanwhile: planted fresh when it comes back)
        this.buildCell(c.layer, c.ci, c.cj, ground, hydro && hydro.isLoaded ? hydro : null);
        this.reseated.patches++;
        changed = true;
      }
    }
    // REFILL the draws when the camera has moved 3 m or turned 8 degrees, or patches came or went (at most 8 a second)
    camera.getWorldDirection(this.forward);
    const yaw = Math.atan2(this.forward.x, this.forward.z);
    let turned = Math.abs(yaw - this.last.yaw);
    if (turned > Math.PI) turned = Math.PI * 2 - turned;
    const moved = (camX - this.last.x) ** 2 + (camZ - this.last.z) ** 2 > 9;
    if ((changed || moved || turned > 0.14 || this.last.cells < 0) && this.clock - this.last.time > 0.12) {
      this.refill(camera, camX, camZ, yaw);
      this.last = { x: camX, z: camZ, yaw, cells: 1, time: this.clock };
    }
  }

  /**
   * FILL THE DRAWS: every planted plant in reach and in front of the camera (its view, widened a little and by the
   * plant's own spread) into its species' near or far draw, or both across the swap (their wipes meet there).
   */
  private refill(camera: THREE.Camera, camX: number, camZ: number, yaw: number): void {
    const persp = camera as THREE.PerspectiveCamera;
    const vfov = ((persp.fov ?? 60) * Math.PI) / 180;
    const half = Math.atan(Math.tan(vfov / 2) * (persp.aspect ?? 2)) + 0.3; // (half the view across, and about 17 degrees more)
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const lists = new Map<string, Plant[]>();
    for (const d of this.draws) lists.set(`${d.id}-${d.lod}`, []);
    for (const layer of Object.keys(LAYERS) as LayerName[]) {
      const L = LAYERS[layer];
      const most = L.reach + L.cell;
      for (const cell of this.cells[layer].values()) {
        if ((cell.cx - camX) ** 2 + (cell.cz - camZ) ** 2 > most * most) continue;
        for (const p of cell.plants) {
          const D = DRAW[CLASS_OF[p.id]];
          const dx = p.x - camX, dz = p.z - camZ, dist = Math.hypot(dx, dz);
          if (dist > D.farOut[1]) continue;
          // in front of the camera? (anything within its own spread plus 10 m always: it may be round her)
          if (dist > p.reach + 10) {
            const cos = (dx * fx + dz * fz) / dist;
            const off = Math.acos(Math.max(-1, Math.min(1, cos)));
            if (off > half + Math.asin(Math.min(1, p.reach / dist))) continue;
          }
          if (dist <= D.nearOut[1]) lists.get(`${p.id}-near`)!.push(p);
          if (dist >= D.nearOut[0]) lists.get(`${p.id}-far`)!.push(p);
        }
      }
    }
    let trees = 0, draws = 0, tris = 0;
    for (const d of this.draws) {
      const list = lists.get(`${d.id}-${d.lod}`)!;
      const model = this.models.get(d.id);
      if (!model) continue;
      if (list.length > d.capacity) {
        // (grown in steps, so a few more plants do not remake the draw each time)
        if (d.mesh) { this.group.remove(d.mesh); d.mesh.dispose(); }
        d.capacity = Math.ceil((list.length * 1.4) / 32) * 32;
        const sp = floraSpecies(d.id);
        const mats = this.materialsFor(CLASS_OF[d.id], d.lod);
        d.mesh = new THREE.InstancedMesh(model[d.lod], sp.material === 'glow' ? mats.glow : mats.lit, d.capacity);
        d.mesh.name = `island-flora-${d.id}-${d.lod}`;
        d.mesh.frustumCulled = false; // (culled above, plant by plant)
        this.group.add(d.mesh);
      }
      const mesh = d.mesh;
      if (!mesh) continue;
      const arr = mesh.instanceMatrix.array as Float32Array;
      list.forEach((p, k) => {
        arr.set(p.matrix.elements, k * 16);
        if (p.hue) mesh.setColorAt(k, p.hue);
      });
      mesh.count = list.length;
      mesh.visible = list.length > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      if (list.length) { trees += list.length; draws++; tris += list.length * triangles(model[d.lod]); }
    }
    this.drawn = { trees, draws, triangles: tris };
  }

  /**
   * IS A STEM IN THE WAY? (island metres; `body` her own radius). The tall caps', the giants' and the boulders' feet,
   * only while the flora is shown.
   */
  trunkBlocks(x: number, z: number, body: number): boolean {
    if (!this.active) return false;
    for (const layer of ['medium', 'giant'] as LayerName[]) {
      const s = LAYERS[layer].cell, ci = Math.floor(x / s), cj = Math.floor(z / s);
      for (let a = ci - 1; a <= ci + 1; a++) {
        for (let b = cj - 1; b <= cj + 1; b++) {
          const cell = this.cells[layer].get(`${a},${b}`);
          if (!cell) continue;
          for (const p of cell.solids) {
            const r = p.solid + body;
            if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) return true;
          }
        }
      }
    }
    return false;
  }

  dispose(): void {
    this.disposed = true;
    for (const d of this.draws) if (d.mesh) { this.group.remove(d.mesh); d.mesh.dispose(); }
    for (const m of this.models.values()) { m.near.dispose(); m.far.dispose(); }
    for (const m of Object.values(this.materials)) m?.dispose();
    for (const layer of Object.keys(LAYERS) as LayerName[]) this.cells[layer].clear();
    this.group.removeFromParent();
  }
}
