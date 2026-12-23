// ============================================================================
// stoneTiles.ts -- THE STONE'S SURFACE, two small pictures worked out in code as the place is made: nothing to download.
//
//   WALL     bedded rock: thin layers lying level, chipped faces turned every way, a few cracks.
//   GROUND   packed earth: grit, pebbles, hollows where water lies.
//
// Each repeats without a seam (every noise in it wraps round at the picture's edge) and holds four numbers a point:
//   red, green   which way the surface leans there (so light catches it as if it were really rough)
//   blue         how high it stands (hollows are darker: light does not get into them)
//   alpha        its tone (paler and darker grains)
// ============================================================================

import * as THREE from 'three';

/** Points across each picture. 512 over TILE metres of rock is about 3 mm a point. */
const SIZE = 512;
/** How much rock one picture covers, metres (stoneMaterial.ts lays them on at this size). */
export const TILE = 1.9;

/** Numbers 0..1 on a wrapped grid, a fixed table (the same rock every time). */
const TABLE = new Float32Array(4096);
{ let a = 20261223; for (let i = 0; i < TABLE.length; i++) { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; TABLE[i] = (a >>> 8) / 16777216; } }
const at = (x: number, y: number, k: number): number => TABLE[(Math.imul(x, 73) + Math.imul(y, 947) + k * 311) & 4095];

/** Smooth noise 0..1 at (x, y) on a grid that wraps every `px` by `py` cells. */
function noise(x: number, y: number, px: number, py: number, k: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
  const a = at(x0, y0, k), b = at(x1, y0, k), c = at(x0, y1, k), d = at(x1, y1, k);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Several sizes of it on top of each other, each half as big and half as strong (0..1). */
function layers(x: number, y: number, px: number, py: number, k: number, many: number): number {
  let sum = 0, amount = 0.5, all = 0;
  for (let i = 0; i < many; i++) { sum += amount * noise(x, y, px, py, k + i); all += amount; x *= 2; y *= 2; px *= 2; py *= 2; amount *= 0.5; }
  return sum / all;
}
/** Broken stone: cells round scattered points, wrapping every `px` by `py`. `edge` how far from the nearest crack between two cells, `lean` a face of its own for each cell. */
const cell = { edge: 0, lean: 0, id: 0 };
function cells(x: number, y: number, px: number, py: number, k: number): typeof cell {
  const xi = Math.floor(x), yi = Math.floor(y);
  let best = 9, second = 9, bx = 0, by = 0, dx = 0, dy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = (((xi + i) % px) + px) % px, cy = (((yi + j) % py) + py) % py;
    const ox = xi + i + at(cx, cy, k) - x, oy = yi + j + at(cx, cy, k + 1) - y;
    const d = ox * ox + oy * oy;
    if (d < best) { second = best; best = d; bx = cx; by = cy; dx = ox; dy = oy; } else if (d < second) second = d;
  }
  cell.edge = Math.sqrt(second) - Math.sqrt(best);
  cell.id = at(bx, by, k + 2);
  cell.lean = dx * (at(bx, by, k + 3) - 0.5) + dy * (at(bx, by, k + 4) - 0.5);
  return cell;
}
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Height (about 0..1) and tone (0..1) of the bedded wall at (u, v), both 0..1 across the picture; v is up. */
function wall(u: number, v: number, out: { h: number; tone: number }): void {
  const warp = layers(u * 3, v * 3, 3, 3, 10, 3);
  // (beds of uneven thickness: each a step back or forward, its upper edge worn)
  const bed = v * 9 + (warp - 0.5) * 2.4;
  const b0 = Math.floor(bed), f = bed - b0, n = ((b0 % 9) + 9) % 9;
  // (each broken along it into four lengths)
  const run = (((u * 4) % 4) + 4) % 4, part = Math.floor(run), into = step(0.8, 1, run - part);
  const length = (m: number): number => { const a = at(m, part, 40); return a + (at(m, (part + 1) % 4, 40) - a) * into; };
  const here = length(n), under = length((n + 8) % 9);
  const ledge = under + (here - under) * step(0, 0.16, f);
  // (chipped faces, each leaning its own way, worn where they meet)
  cells(u * 5 + warp * 0.8, v * 6, 5, 6, 60);
  const chip = cell.lean * step(0, 0.16, cell.edge);
  const fine = layers(u * 14, v * 22, 14, 22, 70, 4);
  const crack = cells(u * 4 + (fine - 0.5) * 0.25, v * 4 + (warp - 0.5) * 0.3, 4, 4, 90).edge;
  const open = step(0.56, 0.8, noise(u * 3, v * 3, 3, 3, 95));
  const cut = (1 - step(0.0, 0.035 + 0.03 * open, crack)) * open;
  out.h = 0.18 + 0.3 * ledge + 0.5 * chip + 0.34 * fine - 0.3 * cut;
  out.tone = 0.3 + 0.3 * at(n, 3, 44) + 0.42 * fine + 0.16 * (warp - 0.5) - 0.1 * cut;
}

/** The same for the packed ground. */
function ground(u: number, v: number, out: { h: number; tone: number }): void {
  const low = layers(u * 3, v * 3, 3, 3, 110, 4);
  const grit = layers(u * 40, v * 40, 40, 40, 130, 3);
  const pebble = cells(u * 22, v * 22, 22, 22, 150);
  const round = step(0.05, 0.5, pebble.edge) * step(0.62, 0.8, pebble.id);
  const stoneTone = pebble.id;
  out.h = 0.1 + 0.42 * low + 0.26 * grit + 0.4 * round;
  out.tone = 0.24 + 0.36 * low + 0.3 * grit + round * (stoneTone - 0.62) * 0.9;
}

/** One picture from its height and tone: the leans worked out from each point's neighbours (`deep`: its relief, in picture widths). */
function picture(shape: (u: number, v: number, out: { h: number; tone: number }) => void, deep: number): THREE.DataTexture {
  const N = SIZE, high = new Float32Array(N * N), data = new Uint8Array(N * N * 4), p = { h: 0, tone: 0 };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    shape(x / N, y / N, p);
    high[y * N + x] = p.h;
    data[(y * N + x) * 4 + 3] = Math.max(0, Math.min(255, p.tone * 255));
  }
  // (each height evened with its neighbours': a step from one point to the next would show as a dotted line, seen from near)
  const rough = high.slice();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let sum = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) sum += rough[((y + j + N) % N) * N + ((x + i + N) % N)] * (2 - Math.abs(i)) * (2 - Math.abs(j));
    high[y * N + x] = sum / 16;
  }
  const k = deep * N * 0.5;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    const dx = (high[y * N + ((x + 1) % N)] - high[y * N + ((x + N - 1) % N)]) * k;
    const dy = (high[((y + 1) % N) * N + x] - high[((y + N - 1) % N) * N + x]) * k;
    const l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
    data[i] = 127.5 - dx * l * 127.5;
    data[i + 1] = 127.5 - dy * l * 127.5;
    data[i + 2] = Math.max(0, Math.min(255, high[y * N + x] * 255));
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

let made: { wall: THREE.DataTexture; ground: THREE.DataTexture } | null = null;
/** The two pictures (made once, shared by every stone down there). */
export function stoneTiles(): { wall: THREE.DataTexture; ground: THREE.DataTexture } {
  made ??= { wall: picture(wall, 0.042), ground: picture(ground, 0.03) };
  return made;
}
/** Let go of them (the place is left). */
export function dropStoneTiles(): void { made?.wall.dispose(); made?.ground.dispose(); made = null; }
