// ============================================================================
// wailuaRegion.ts -- THE FIRST REGION, ROUND WAILUA (2026-11-28): where the
// beach is, where the low wet ground is, and what kind of ground every place
// in the 1 m square round her arrival is, for the ground's colours and for
// the plants that grow there.
//
// The plan agreed with Joshua (docs/plan/MOTHERLANDS_PLAN.md section 9) has
// the island delivered "one polished region at a time", the first "with the
// island's own flora and its glow at night". The 1 m lidar square round her
// arrival beach (lidarDetail.ts, v0.2.183) is that region.
//
// WHY THIS FILE: the ground is coloured by height (groundPaint.ts), sand under
// 3 m. On the 1 m ground the whole plain behind the beach, the lawns, the roads
// and the low fields by the river, is 1-3 m up, so all of it read as sand.
// Joshua decided the biomes stay by height, so the fix is a SETTING (Settings
// -> WORLD -> Beach sand): by height as now, or BY THE SHORE, where sand is
// how far a place is from the open sea, not how high it is.
//
// HOW FAR THE SEA IS, worked out once from the square's own shoreline picture
// (Mow & Grow's coast-wailua.png: the ground's height near the sea, 2 m a
// pixel, -8..+2 m; the sea itself is drawn from it, ocean.ts), in a worker
// (shoreWorker.ts; the sums are shoreField.ts's): every 4 m cell's distance to
// the OPEN SEA (the big water, narrow drains and canals taken out) and to
// INLAND WATER (the pockets left: the lagoon behind the beach at the river's
// mouth, ponds, the canal). The sea's distance goes to the graphics chip as one
// byte a cell (875 x 875, 0.77 MB; groundPaint.ts reads it for the sand); both
// are kept here for the plants. Only when something wants it (the sand by the
// shore, or the sci-fi flora): never with the defaults.
//
// THE REGION'S KINDS OF GROUND (`kindAt`, for the flora: floraPlanting.ts):
//   BEACH   where the ground shows sand (the same sums as its shader, so the
//           plants grow where the sand is drawn, by height or by the shore);
//   BANK    within 22 m of inland water, or wet low ground (under 1.6 m and
//           well back from the sea): the lagoon, the ponds, the river's low
//           edges, the marshy fields of the plain;
//   LAWN    the rest of the low, gentle ground: the plain with the homes;
//   HILL / FOREST / HIGH / CLIFF  as the rest of the island, by height and
//           slope.
// ============================================================================
import * as THREE from 'three';
import { SHORE_SAND, type SandMode, type ShoreField } from './groundPaint';
import { WATER_Y } from './ocean';
import { WAILUA_SHORE, computeShoreField, type ShoreBytes } from './shoreField';
import { loadRaster } from './greyPng';

/**
 * THE REGION'S KINDS OF GROUND (GAME TUNING; metres):
 *   bankWithin  ground this near inland water is its bank
 *   wetBelow    ground lower than this, at least wetFromSea from the open sea, is wet low ground (a bank too)
 *   lawnTop     the lawns go up to this height (jittered as the ground's colours are: grass gives way to forest
 *               colour from 9 to 13 m)
 *   hillSlope   steeper than this (1 minus the ground's facing up) is a hillside; cliffSlope, a cliff
 */
export const WAILUA_KINDS = { bankWithin: 22, wetBelow: 1.6, wetFromSea: 60, lawnTop: 11, hillSlope: 0.14, cliffSlope: 0.3 } as const;

/** The kinds of ground the region's plants know (floraPlanting.ts). */
export type RegionGround = 'beach' | 'bank' | 'lawn' | 'hill' | 'forest' | 'high' | 'cliff';

/** The shoreline picture's place, as wailua-1m.json gives it (island metres). */
export interface CoastPicture { file: string; x0: number; z0: number; size: number; pixels: number }

// ---- the ground shader's noise, the same sums on the CPU ------------------------------------------------------------
// (groundPaint.ts `bhash`/`bnoise`: a place's own wobble. Written the same way here so the plants follow the very edge
// the ground draws; the graphics chip rounds to fewer digits, a difference far too small to see.)
const fract = (x: number): number => x - Math.floor(x);
function bhash(px: number, py: number): number {
  let x = fract(px * 0.1031), y = fract(py * 0.1031), z = fract(px * 0.1031);
  const d = x * (y + 33.33) + y * (z + 33.33) + z * (x + 33.33);
  x += d; y += d; z += d;
  return fract((x + y) * z);
}
function bnoise(px: number, py: number): number {
  const ix = Math.floor(px), iy = Math.floor(py);
  let fx = px - ix, fy = py - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = bhash(ix, iy), b = bhash(ix + 1, iy), c = bhash(ix, iy + 1), d = bhash(ix + 1, iy + 1);
  return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
}
const smoothstep = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The ground's height as its colours read it: wobbled by up to about 45 m high up, hardly at all near the sea (groundPaint.ts `ej`). */
export function jitteredHeight(gameX: number, gameZ: number, e: number): number {
  const jit = bnoise(gameX * 0.011, gameZ * 0.011) * 0.65 + bnoise(gameX * 0.047, gameZ * 0.047) * 0.35 - 0.5;
  return e + jit * 90 * Math.min(1, Math.max(e, 0) / 60);
}

/**
 * THE SHORE'S DISTANCES, in a worker when the browser has them (shoreWorker.ts), else here (the same sums: a few tenths
 * of a second on this thread). `size` is the picture's side in metres.
 */
async function shoreBytes(url: string, size: number): Promise<ShoreBytes | null> {
  // (the picture's encoding: -8 + value / 255 * 10 metres; the sea is drawn where that is under WATER_Y)
  const seaBelow = Math.floor(((WATER_Y + 8) / 10) * 255);
  const absolute = new URL(url, location.href).toString(); // (a worker reads addresses from where its own code is)
  if (typeof Worker !== 'undefined') {
    try {
      const worker = new Worker(new URL('./shoreWorker.ts', import.meta.url), { type: 'module' });
      const answer = await new Promise<ShoreBytes>((done, fail) => {
        worker.onmessage = (event: MessageEvent<ShoreBytes & { error?: string }>) => (event.data.error ? fail(new Error(event.data.error)) : done(event.data));
        worker.onerror = (event) => fail(new Error(event.message || 'the shore worker stopped'));
        worker.postMessage({ url: absolute, size, seaBelow });
      }).finally(() => worker.terminate());
      return answer;
    } catch (error) {
      console.warn('[wailua] the shore worker failed; working the shore out here instead.', error);
    }
  }
  const picture = await loadRaster(absolute);
  return picture ? computeShoreField(picture, size, seaBelow) : null;
}

export class WailuaShore {
  /** The open sea's distance, for the ground's shader (groundPaint.ts `setShore`). */
  readonly texture: THREE.DataTexture;
  /** Cells across (and down), and their side in metres. */
  readonly n: number;
  readonly cell: number;
  /** The square, island metres. */
  readonly x0: number;
  readonly z0: number;
  readonly size: number;
  /** Bytes a cell, SHORE_SAND.step metres a step: to the open sea, and to inland water. */
  private readonly sea: Uint8Array;
  private readonly inland: Uint8Array;
  /** How long its sums took (in the worker), milliseconds (for the notes). */
  readonly madeMs: number;

  private constructor(coast: CoastPicture, field: ShoreBytes, private readonly origin: THREE.Vector2) {
    this.n = field.n;
    this.cell = coast.size / field.n;
    this.x0 = coast.x0;
    this.z0 = coast.z0;
    this.size = coast.size;
    this.sea = field.sea;
    this.inland = field.inland;
    this.madeMs = field.ms;
    // (one byte a cell on the graphics chip; read smooth between cells; no smaller copies: a soft band needs none)
    this.texture = new THREE.DataTexture(this.sea, this.n, this.n, THREE.RedFormat, THREE.UnsignedByteType);
    this.texture.magFilter = this.texture.minFilter = THREE.LinearFilter;
    this.texture.wrapS = this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.generateMipmaps = false;
    this.texture.needsUpdate = true;
    this.texture.name = 'wailua-shore';
  }

  /**
   * READ THE SHORELINE AND WORK OUT THE DISTANCES (see the top of this file). `base` is where the island's files are;
   * `origin` her arrival in the island's metres. Null if the picture does not come (the sand stays by height).
   */
  static async load(base: string, coast: CoastPicture, origin: THREE.Vector2): Promise<WailuaShore | null> {
    const field = await shoreBytes(`${base}kauai/${coast.file}`, coast.size).catch(() => null);
    return field ? new WailuaShore(coast, field, origin) : null;
  }

  /** Is (ix, iz), island metres, in the square? */
  contains(ix: number, iz: number): boolean {
    return ix > this.x0 && iz > this.z0 && ix < this.x0 + this.size && iz < this.z0 + this.size;
  }

  /** The shader's view of it: the distance picture and the square in the GAME's metres. */
  field(): ShoreField {
    return { texture: this.texture, x0: this.x0 - this.origin.x, z0: this.z0 - this.origin.y, size: this.size };
  }

  /** A byte field read at (ix, iz), island metres, blended between its four cells, in metres (127.5 at most). */
  private read(field: Uint8Array, ix: number, iz: number): number {
    const n = this.n;
    // (cell centres, as the graphics chip reads a picture)
    const fx = Math.min(n - 1, Math.max(0, (ix - this.x0) / this.cell - 0.5));
    const fz = Math.min(n - 1, Math.max(0, (iz - this.z0) / this.cell - 0.5));
    const x0 = Math.floor(fx), z0 = Math.floor(fz), x1 = Math.min(n - 1, x0 + 1), z1 = Math.min(n - 1, z0 + 1);
    const u = fx - x0, v = fz - z0;
    const top = field[z0 * n + x0] * (1 - u) + field[z0 * n + x1] * u;
    const bottom = field[z1 * n + x0] * (1 - u) + field[z1 * n + x1] * u;
    return (top * (1 - v) + bottom * v) * WAILUA_SHORE.step;
  }

  /** Metres to the open sea (127.5 and over read as 127.5). */
  seaDistance(ix: number, iz: number): number { return this.read(this.sea, ix, iz); }
  /** Metres to inland water: the lagoon, a pond, the canal (127.5 and over read as 127.5). */
  inlandDistance(ix: number, iz: number): number { return this.read(this.inland, ix, iz); }

  /**
   * HOW MUCH OF THE GROUND AT (ix, iz) IS SAND, 0..1, exactly as its shader works it out (groundPaint.ts: `sandW`, and
   * SHORE_GLSL by the shore), for ground `e` metres up.
   */
  sandAt(ix: number, iz: number, e: number, mode: SandMode): number {
    const gx = ix - this.origin.x, gz = iz - this.origin.y;
    const byHeight = 1 - smoothstep(3, 5, jitteredHeight(gx, gz, e));
    if (mode !== 'shore') return byHeight;
    const S = SHORE_SAND;
    const wob = (bnoise(gx * 0.031, gz * 0.031) * 0.7 + bnoise(gx * 0.093, gz * 0.093) * 0.3 - 0.5) * 2 * S.jitter;
    const dj = Math.min(127.5, this.seaDistance(ix, iz)) + wob;
    let byShore = Math.max(1 - smoothstep(S.full, S.none, dj), (1 - smoothstep(S.flatFull, S.flatNone, dj)) * (1 - smoothstep(S.flatLow, S.flatHigh, e)));
    byShore *= 1 - smoothstep(S.topFrom, S.topTo, e);
    const edge = Math.min(ix - this.x0, iz - this.z0, this.x0 + this.size - ix, this.z0 + this.size - iz);
    return byHeight + (byShore - byHeight) * smoothstep(0, S.edge, edge);
  }

  /**
   * THE KIND OF GROUND AT (ix, iz), island metres, `h` metres up, `slope` 0 flat .. 1 a wall: for the plants
   * (floraPlanting.ts). Null where nothing grows (the sea and its wet edge).
   */
  kindAt(ix: number, iz: number, h: number, slope: number, mode: SandMode): RegionGround | null {
    const K = WAILUA_KINDS;
    if (h < 0.8) return null;
    if (slope > K.cliffSlope) return 'cliff';
    if (this.sandAt(ix, iz, h, mode) > 0.5) return 'beach';
    const toSea = this.seaDistance(ix, iz);
    if (this.inlandDistance(ix, iz) < K.bankWithin || (h < K.wetBelow && toSea > K.wetFromSea)) return 'bank';
    if (jitteredHeight(ix - this.origin.x, iz - this.origin.y, h) < K.lawnTop) return slope > K.hillSlope ? 'hill' : 'lawn';
    if (h < 700) return slope > K.hillSlope ? 'hill' : 'forest';
    return 'high';
  }

  dispose(): void {
    this.texture.dispose();
  }
}
