// ============================================================================
// carvings.ts -- SYMBOLS CUT INTO STONE: one picture that holds every carving of a place, for stoneMaterial.ts 'carved'.
//
// The symbols are drawn in white on black (story/glyphs.ts), and from that one drawing three things are worked out, one in
// each colour of the picture:
//   red     HOW DEEP the stone is cut there: the drawing softened a little, so the cut has sloping sides that catch the
//           torch, and eaten into by the weather, so its edges are not clean.
//   green   THE SYMBOL itself, sharp: what glows when the scanner reads it.
//   blue    ITS HALO: the drawing softened a lot, the glow's light on the stone round it.
// ============================================================================

import * as THREE from 'three';
import { hash3 } from './rockNoise';

/** One carving's place in the picture, in points: where, how big, and what draws it (in white, in that box). */
export interface Carving {
  readonly x: number; readonly y: number; readonly w: number; readonly h: number;
  readonly draw: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;
  /** How eaten away its edges are, 0..1. */
  readonly worn: number;
}

/** Each point the middle of those within `r` of it, across and then down (a running sum: the size of `r` costs nothing). */
function softened(from: Float32Array, w: number, h: number, r: number): Float32Array {
  const mid = new Float32Array(w * h), out = new Float32Array(w * h), n = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += x >= 0 && x < w ? from[y * w + x] : 0;
    for (let x = 0; x < w; x++) {
      mid[y * w + x] = sum * n;
      sum += (x + r + 1 < w ? from[y * w + x + r + 1] : 0) - (x - r >= 0 ? from[y * w + x - r] : 0);
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += y >= 0 && y < h ? mid[y * w + x] : 0;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum * n;
      sum += (y + r + 1 < h ? mid[(y + r + 1) * w + x] : 0) - (y - r >= 0 ? mid[(y - r) * w + x] : 0);
    }
  }
  return out;
}

/** The picture of all these carvings, `w` by `h` points. */
export function carvingPicture(w: number, h: number, carvings: readonly Carving[]): THREE.DataTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const data = new Uint8Array(w * h * 4);
  if (g) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = '#fff';
    for (const c of carvings) { g.save(); c.draw(g, c.x, c.y, c.w, c.h); g.restore(); }
    const drawn = g.getImageData(0, 0, w, h).data, sharp = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) sharp[i] = drawn[i * 4] / 255;
    // (the weather: bites out of the edges, a few points across, each carving as worn as it is)
    const worn = new Float32Array(w * h);
    for (const c of carvings) for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) worn[y * w + x] = c.worn;
    const cut = softened(softened(sharp, w, h, 1), w, h, 2), halo = softened(softened(sharp, w, h, 9), w, h, 13);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      // (the canvas's first row is its top; the picture's first row is its bottom)
      const o = ((h - 1 - y) * w + x) * 4;
      let bite = 0;
      if (cut[i] > 0.01 && worn[i] > 0) bite = worn[i] * Math.max(0, 0.62 * hash3(x >> 2, y >> 2, 7) + 0.5 * hash3(x >> 4, y >> 4, 8) - 0.38);
      data[o] = 255 * Math.max(0, Math.min(1, cut[i] * 1.25 - bite));
      data[o + 1] = 255 * Math.max(0, Math.min(1, sharp[i] - bite * 0.7));
      data[o + 2] = 255 * Math.min(1, halo[i] * 2.6);
      data[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** A carving's corner (0..1 across and up it) as a place in the picture. */
export function placeIn(c: Pick<Carving, 'x' | 'y' | 'w' | 'h'>, picture: { w: number; h: number }, across: number, up: number, out: THREE.Vector2): THREE.Vector2 {
  return out.set((c.x + across * c.w) / picture.w, 1 - (c.y + (1 - up) * c.h) / picture.h);
}
