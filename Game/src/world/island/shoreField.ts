// ============================================================================
// shoreField.ts -- HOW FAR EVERY PLACE ROUND WAILUA IS FROM THE SEA (the sums
// alone, no three.js, so they can run in a worker: shoreWorker.ts). Made for
// the first region (wailuaRegion.ts, 2026-11-28): the beach's sand by the
// shore, and the plants' kinds of ground.
//
// From the square's shoreline picture (the ground's height near the sea, as
// the sea itself is drawn from it: ocean.ts):
//   1. every 4 m cell is SEA where the ground under it is below the sea's
//      surface (half or more of the picture's pixels in it);
//   2. NARROW WATER is taken out (shrunk `narrowest` metres, grown back), so a
//      drain or a canal 5-10 m wide is not the sea;
//   3. only big water joined up is the OPEN SEA (over `openSea` square metres);
//      the pockets left (the lagoon behind the beach, ponds, the canal) are
//      INLAND WATER;
//   4. every cell's distance to the open sea and to inland water, exact
//      (Felzenszwalb and Huttenlocher's distance transform), kept as bytes.
// About 0.2 s of sums on a computer; in the worker none of it on the game's
// own thread.
// ============================================================================

/** A picture read to one byte a pixel, rows north to south (greyPng.ts). */
export interface GreyPicture { data: Uint8ClampedArray | Uint8Array; w: number; h: number }

/**
 * THE SHORE FIELD'S NUMBERS (GAME TUNING; metres):
 *   cell        the field's cells (the shoreline picture is 2 m a pixel; 4 m is plenty for a band tens of metres wide)
 *   narrowest   water narrower than twice this is not the sea (a drain, a canal)
 *   openSea     water joined up over this many square metres is the open sea; smaller pockets are inland water
 *   coastMargin cells of the open sea's own edge not counted as inland water (its little coves)
 *   step        the distances are kept as bytes, this many metres a step (255: 127.5 m and further)
 */
export const WAILUA_SHORE = { cell: 4, narrowest: 12, openSea: 40000, coastMargin: 2, step: 0.5 } as const;

/** The field: n x n cells, rows north to south; distances in WAILUA_SHORE.step metres a step. */
export interface ShoreBytes { n: number; sea: Uint8Array; inland: Uint8Array; ms: number }

/** One line of the exact distance transform: squared distances `f` in, `d` out (Felzenszwalb and Huttenlocher). */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array): void {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}

/** Every cell's SQUARED distance (in cells) to the nearest cell where `target` is 1; n x n, rows north to south. */
export function squaredDistances(target: Uint8Array, n: number): Float32Array {
  const far = 1e20, out = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) out[i] = target[i] ? 0 : far;
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < n; x++) {   // down every column
    for (let y = 0; y < n; y++) f[y] = out[y * n + x];
    edt1d(f, n, d, v, z);
    for (let y = 0; y < n; y++) out[y * n + x] = d[y];
  }
  for (let y = 0; y < n; y++) {   // then along every row
    const row = y * n;
    for (let x = 0; x < n; x++) f[x] = out[row + x];
    edt1d(f, n, d, v, z);
    for (let x = 0; x < n; x++) out[row + x] = d[x];
  }
  return out;
}

/** The joined-up patches of `mask` (4 ways) that cover at least `least` cells, as a mask. */
function bigPatches(mask: Uint8Array, n: number, least: number): Uint8Array {
  const seen = new Uint8Array(n * n), keep = new Uint8Array(n * n);
  const stack = new Int32Array(n * n), members = new Int32Array(n * n);
  for (let start = 0; start < n * n; start++) {
    if (!mask[start] || seen[start]) continue;
    let top = 0, count = 0;
    stack[top++] = start; seen[start] = 1;
    while (top) {
      const i = stack[--top];
      members[count++] = i;
      const x = i % n;
      // (its four neighbours, each pushed once)
      if (x > 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack[top++] = i - 1; }
      if (x < n - 1 && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack[top++] = i + 1; }
      if (i >= n && mask[i - n] && !seen[i - n]) { seen[i - n] = 1; stack[top++] = i - n; }
      if (i < n * n - n && mask[i + n] && !seen[i + n]) { seen[i + n] = 1; stack[top++] = i + n; }
    }
    if (count >= least) for (let m = 0; m < count; m++) keep[members[m]] = 1;
  }
  return keep;
}

/**
 * THE FIELD from the shoreline picture (`picture`, covering a square `size` metres a side): a pixel is under the sea's
 * surface when its value is `seaBelow` or less (its encoding's own number for the sea's surface).
 */
export function computeShoreField(picture: GreyPicture, size: number, seaBelow: number): ShoreBytes {
  const t0 = performance.now();
  const S = WAILUA_SHORE, P = picture.w;
  const n = Math.max(1, Math.round(size / S.cell)), per = P / n, all = n * n;
  // (1) SEA, a cell where half or more of the picture's pixels in it are under the sea's surface
  const raw = new Uint8Array(all);
  for (let j = 0; j < n; j++) {
    const y0 = Math.floor(j * per), y1 = Math.min(P, Math.ceil((j + 1) * per));
    for (let i = 0; i < n; i++) {
      const x0 = Math.floor(i * per), x1 = Math.min(P, Math.ceil((i + 1) * per));
      let wet = 0, count = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { count++; if (picture.data[y * P + x] <= seaBelow) wet++; }
      raw[j * n + i] = wet * 2 >= count ? 1 : 0;
    }
  }
  // (2) NARROW WATER OUT: the sea shrunk by `narrowest` (cells further than that from land stay), then grown back
  const r2 = (S.narrowest / S.cell) ** 2;
  const land = new Uint8Array(all);
  for (let i = 0; i < all; i++) land[i] = raw[i] ? 0 : 1;
  const toLand = squaredDistances(land, n);
  const core = new Uint8Array(all);
  for (let i = 0; i < all; i++) core[i] = raw[i] && toLand[i] > r2 ? 1 : 0;
  const toCore = squaredDistances(core, n);
  const opened = new Uint8Array(all);
  for (let i = 0; i < all; i++) opened[i] = raw[i] && toCore[i] <= r2 ? 1 : 0;
  // (3) THE OPEN SEA, the big water only; the rest of the sea is inland water (but not the open sea's own edge)
  const open = bigPatches(opened, n, S.openSea / (S.cell * S.cell));
  const toOpen = squaredDistances(open, n);
  const pocket = new Uint8Array(all);
  const margin2 = (S.coastMargin + 0.5) ** 2;
  for (let i = 0; i < all; i++) pocket[i] = raw[i] && !open[i] && toOpen[i] > margin2 ? 1 : 0;
  const toPocket = squaredDistances(pocket, n);
  // (4) BOTH DISTANCES in metres, kept as bytes (WAILUA_SHORE.step a step, 255 the furthest)
  const sea = new Uint8Array(all), inland = new Uint8Array(all);
  const perStep = S.cell / S.step;
  for (let i = 0; i < all; i++) {
    sea[i] = Math.min(255, Math.round(Math.sqrt(toOpen[i]) * perStep));
    inland[i] = Math.min(255, Math.round(Math.sqrt(toPocket[i]) * perStep));
  }
  return { n, sea, inland, ms: performance.now() - t0 };
}
