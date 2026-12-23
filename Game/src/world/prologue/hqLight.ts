// ============================================================================
// hqLight.ts -- THE OFFICE'S LIGHT, WORKED OUT ONCE AS THE ROOM IS MADE (A.R.C.H. headquarters, Scene 4).
//
// A phone cannot light a room properly forty times a second: the soft light that comes in from a bright sky, goes dim under
// a desk and in a corner, and comes back up warm off a sunlit floor. But the room does not change, so it is worked out ONCE,
// here, on the processor, for every corner of everything in the room and for a small picture of the floor, and kept. The
// shader (hqMaterial.ts) only reads it. What moves (Mary, Dana, the mug) is lit by the scene's own two lights, as ever.
//
//   FROM THE WINDOWS   15 spots of the glass, each as bright as the sky or the lawn seen through it from here, if nothing
//                      stands in the way (a ray through the furniture's boxes);
//   FROM THE FLOOR     the sun's patches on the floor and the south wall, sending warm light back up;
//   FROM THE ROOM      an even light, less where things stand close round (14 short rays: corners, under desks).
//
// THE SUN'S OWN SHADOWS (`sunShadows`): what each piece of furniture keeps off the floor, off the desks' tops, off the
// counter and off the south wall, drawn flat along the sun's way: four gray pictures in one (red, green, blue, alpha). The
// windows' own edges are not in it: the shader works those out exactly, for every pixel (hqRoom.ts `hqWindow`).
// ============================================================================
import * as THREE from 'three';
import { seeded } from '../../story/glyphs';
import { ROOM, SUN, SUN_LIGHT, WINDOWS, throughWindow } from './hqRoom';

/** GAME TUNING: how bright each light is (pi lights a white wall fully). Red, green, blue. */
const LIGHT = Object.freeze({
  sky: [4.6, 5.0, 5.5], sunSky: [7.5, 6.0, 4.2], lawn: [2.3, 2.4, 1.7],
  room: [0.92, 0.88, 0.84], bounce: 3.0, floorColour: [0.52, 0.4, 0.27], wallColour: [0.8, 0.78, 0.74],
  /** how far a thing still darkens a corner, metres */
  near: 1.5,
});
const CELL = 0.5;

/** A box that keeps light off: its least and most corners. */
export type LightBox = readonly [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];

export class RoomLight {
  private readonly nx = Math.ceil((ROOM.east - ROOM.west) / CELL);
  private readonly nz = Math.ceil((ROOM.north - ROOM.south) / CELL);
  private readonly cells: number[][] = [];
  private readonly panes: { x: number; y: number; z: number; area: number }[] = [];
  /** Where the sun lies on the floor and the south wall: a spot, its way out, and how much of it is lit (its area). */
  private readonly patches: { x: number; y: number; z: number; nx: number; ny: number; nz: number; r: number; g: number; b: number }[] = [];
  private readonly round: THREE.Vector3[] = [];

  constructor(private readonly boxes: readonly LightBox[]) {
    for (let k = 0; k < this.nx * this.nz; k++) this.cells.push([]);
    boxes.forEach((b, k) => {
      for (let i = this.col(b[0]); i <= this.col(b[3]); i++) for (let j = this.row(b[2]); j <= this.row(b[5]); j++) this.cells[j * this.nx + i].push(k);
    });
    const tall = 3;
    WINDOWS.heads.forEach((head, k) => {
      for (let j = 0; j < tall; j++) {
        const h = (head - WINDOWS.sill) / tall;
        this.panes.push({ x: ROOM.east, y: WINDOWS.sill + h * (j + 0.5), z: ROOM.south + WINDOWS.bay * (k + 0.5), area: h * (WINDOWS.bay - 0.12) });
      }
    });
    // (the sun's patches: every 0.7 m of the floor and the south wall, how much of the square is in the sun)
    const step = 0.7, sun = new THREE.Color(SUN_LIGHT.colour);
    const patch = (x: number, y: number, z: number, n: readonly [number, number, number], albedo: readonly number[]): void => {
      const facing = SUN.x * n[0] + SUN.y * n[1] + SUN.z * n[2];
      const lit = throughWindow(x, y, z, SUN.x, SUN.y, SUN.z, 0.02) * (this.blocked(x + n[0] * 0.02, y + n[1] * 0.02, z + n[2] * 0.02, SUN.x, SUN.y, SUN.z, 12) ? 0 : 1);
      if (lit < 0.05 || facing <= 0) return;
      const out = (LIGHT.bounce * SUN_LIGHT.strength * facing * lit * step * step) / Math.PI;
      this.patches.push({ x, y, z, nx: n[0], ny: n[1], nz: n[2], r: out * sun.r * albedo[0], g: out * sun.g * albedo[1], b: out * sun.b * albedo[2] });
    };
    for (let x = ROOM.west + step / 2; x < ROOM.east; x += step) {
      for (let z = ROOM.south + step / 2; z < ROOM.north; z += step) patch(x, 0, z, [0, 1, 0], LIGHT.floorColour);
      for (let y = step / 2; y < 2.6; y += step) patch(x, y, ROOM.south, [0, 0, 1], LIGHT.wallColour);
    }
    // (short ways round a surface, thickest straight out from it: a sunflower's spiral)
    for (let k = 0; k < 14; k++) {
      const r = Math.sqrt((k + 0.5) / 14), a = k * 2.399963;
      this.round.push(new THREE.Vector3(Math.cos(a) * r, Math.sqrt(1 - r * r), Math.sin(a) * r));
    }
  }

  private col(x: number): number { return Math.max(0, Math.min(this.nx - 1, Math.floor((x - ROOM.west) / CELL))); }
  private row(z: number): number { return Math.max(0, Math.min(this.nz - 1, Math.floor((z - ROOM.south) / CELL))); }

  /** Does anything stand in this way, within `far` metres? (the floor's squares it passes over, one after another) */
  blocked(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): boolean {
    let i = this.col(x), j = this.row(z);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const ix = Math.abs(dx) > 1e-6 ? 1 / dx : 1e9, iz = Math.abs(dz) > 1e-6 ? 1 / dz : 1e9, iy = Math.abs(dy) > 1e-6 ? 1 / dy : 1e9;
    let tx = Math.abs(dx) > 1e-6 ? (ROOM.west + (i + (dx > 0 ? 1 : 0)) * CELL - x) * ix : Infinity;
    let tz = Math.abs(dz) > 1e-6 ? (ROOM.south + (j + (dz > 0 ? 1 : 0)) * CELL - z) * iz : Infinity;
    const wx = Math.abs(ix) * CELL, wz = Math.abs(iz) * CELL;
    for (let hops = 0; hops < 64; hops++) {
      for (const k of this.cells[j * this.nx + i]) {
        const b = this.boxes[k];
        let a = (b[0] - x) * ix, c = (b[3] - x) * ix, lo = Math.min(a, c), hi = Math.max(a, c);
        a = (b[1] - y) * iy; c = (b[4] - y) * iy;
        lo = Math.max(lo, Math.min(a, c)); hi = Math.min(hi, Math.max(a, c));
        a = (b[2] - z) * iz; c = (b[5] - z) * iz;
        lo = Math.max(lo, Math.min(a, c)); hi = Math.min(hi, Math.max(a, c));
        // (a box the spot itself lies in does not count: a round thing's own corners would darken it)
        if (hi > lo && lo > 0 && lo < far) return true;
      }
      if (Math.min(tx, tz) > far) return false;
      if (tx < tz) { i += si; tx += wx; if (i < 0 || i >= this.nx) return false; } else { j += sj; tz += wz; if (j < 0 || j >= this.nz) return false; }
    }
    return false;
  }

  private readonly up = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly fore = new THREE.Vector3();

  /** THE SOFT LIGHT that reaches a spot facing (nx, ny, nz): red, green, blue into `out` at `o`. */
  at(x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Float32Array, o: number): void {
    let r = 0, g = 0, b = 0;
    const px = x + nx * 0.02, py = y + ny * 0.02, pz = z + nz * 0.02;
    for (const w of this.panes) {
      const dx = w.x - px, dy = w.y - py, dz = w.z - pz, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2);
      if (dx <= 0.01) continue;
      const here = (dx * nx + dy * ny + dz * nz) / d;
      if (here <= 0) continue;
      const much = (here * (dx / d) * w.area) / Math.max(0.35, d2);
      if (much < 0.0015 || this.blocked(px, py, pz, dx / d, dy / d, dz / d, d - 0.05)) continue;
      const rise = dy / d, toSun = Math.max(0, (dx * SUN.x + dy * SUN.y + dz * SUN.z) / d) ** 6;
      const up = Math.max(0, Math.min(1, rise * 4 + 0.5));
      r += much * (LIGHT.lawn[0] + (LIGHT.sky[0] - LIGHT.lawn[0]) * up + LIGHT.sunSky[0] * toSun * 0.35);
      g += much * (LIGHT.lawn[1] + (LIGHT.sky[1] - LIGHT.lawn[1]) * up + LIGHT.sunSky[1] * toSun * 0.35);
      b += much * (LIGHT.lawn[2] + (LIGHT.sky[2] - LIGHT.lawn[2]) * up + LIGHT.sunSky[2] * toSun * 0.35);
    }
    let br = 0, bg = 0, bb = 0;
    for (const p of this.patches) {
      const dx = p.x - px, dy = p.y - py, dz = p.z - pz, d2 = dx * dx + dy * dy + dz * dz + 0.25, d = Math.sqrt(d2);
      const here = dx * nx + dy * ny + dz * nz, there = -(dx * p.nx + dy * p.ny + dz * p.nz);
      if (here <= 0 || there <= 0) continue;
      const much = (here * there) / (d2 * d * d);
      br += much * p.r; bg += much * p.g; bb += much * p.b;
    }
    // (how open it is round about: the short rays, laid round the way it faces)
    this.up.set(nx, ny, nz);
    this.side.set(Math.abs(ny) > 0.9 ? 1 : 0, Math.abs(ny) > 0.9 ? 0 : 1, 0).cross(this.up).normalize();
    this.fore.crossVectors(this.up, this.side);
    let open = 0;
    for (const s of this.round) {
      const dx = this.side.x * s.x + nx * s.y + this.fore.x * s.z, dy = this.side.y * s.x + ny * s.y + this.fore.y * s.z, dz = this.side.z * s.x + nz * s.y + this.fore.z * s.z;
      // (the room's own walls, floor and ceiling close by darken a corner a little too)
      const wall = Math.min(dy < 0 ? -py / dy : Infinity, dy > 0 ? (ROOM.ceiling - py) / dy : Infinity, dx < 0 ? (ROOM.west - px) / dx : Infinity, dz < 0 ? (ROOM.south - pz) / dz : dz > 0 ? (ROOM.north - pz) / dz : Infinity);
      open += this.blocked(px, py, pz, dx, dy, dz, LIGHT.near) ? 0 : 0.55 + 0.45 * Math.min(1, Math.max(0, wall) / LIGHT.near);
    }
    open /= this.round.length;
    out[o] = r + (br + LIGHT.room[0]) * open;
    out[o + 1] = g + (bg + LIGHT.room[1]) * open;
    out[o + 2] = b + (bb + LIGHT.room[2]) * open;
  }

  /** THE FLOOR'S LIGHT, as a small picture (a square every 8 cm), softened. `scale`: what 255 stands for. */
  floorPicture(scale: number): THREE.DataTexture {
    const w = 176, h = 138, light = new Float32Array(w * h * 3), random = seeded(3);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      this.at(ROOM.west + ((i + 0.2 + random() * 0.6) / w) * (ROOM.east - ROOM.west), 0, ROOM.south + ((j + 0.2 + random() * 0.6) / h) * (ROOM.north - ROOM.south), 0, 1, 0, light, (j * w + i) * 3);
    }
    const data = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4;
      for (let c = 0; c < 3; c++) {
        let sum = 0, of = 0;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
          const u = i + a, v = j + b, k = (a === 0 ? 2 : 1) * (b === 0 ? 2 : 1);
          if (u < 0 || v < 0 || u >= w || v >= h) continue;
          sum += light[(v * w + u) * 3 + c] * k; of += k;
        }
        // (kept as its square root, so the dark end has as many steps as the bright)
        data[o + c] = Math.round(255 * Math.sqrt(Math.min(1, sum / of / scale)));
      }
      data[o + 3] = 255;
    }
    const picture = new THREE.DataTexture(data, w, h);
    picture.magFilter = picture.minFilter = THREE.LinearFilter;
    picture.needsUpdate = true;
    return picture;
  }
}

/** What casts a shadow: a set of points whose outline, seen along the sun's way, is the shadow's. */
export type Caster = readonly number[];
/** The levels a shadow is drawn on: the floor, a desk's top, the counter's top (metres). The last picture is the south wall. */
export const SHADOW_LEVELS: readonly number[] = [0, 0.745, 0.925];

/** THE SUN'S SHADOWS of these things: 1 where one falls (see the top of this file). */
export function sunShadows(casters: readonly Caster[]): THREE.DataTexture {
  const w = 896, h = 704, data = new Uint8Array(w * h * 4);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const wide = ROOM.east - ROOM.west, deep = ROOM.north - ROOM.south;
  if (g) for (let level = 0; level < 4; level++) {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    for (const c of casters) {
      const flat: [number, number][] = [];
      for (let k = 0; k < c.length; k += 3) {
        if (level < 3) {
          // (what is under this level is not in its light: a point lower than it is brought up to it)
          const t = (c[k + 1] - SHADOW_LEVELS[level]) / SUN.y;
          if (t < -0.002 / SUN.y) continue;
          flat.push([((c[k] - SUN.x * t - ROOM.west) / wide) * w, ((c[k + 2] - SUN.z * t - ROOM.south) / deep) * h]);
        } else {
          const t = (c[k + 2] - ROOM.south) / SUN.z;
          if (t < 0.05) continue;
          flat.push([((c[k] - SUN.x * t - ROOM.west) / wide) * w, ((c[k + 1] - SUN.y * t) / ROOM.ceiling) * h]);
        }
      }
      const edge = outline(flat);
      if (edge.length < 3) continue;
      g.beginPath();
      edge.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath(); g.fill();
    }
    const read = g.getImageData(0, 0, w, h).data, one = new Uint8Array(w * h);
    for (let k = 0; k < one.length; k++) one[k] = read[k * 4];
    soften(one, w, h); soften(one, w, h);
    for (let k = 0; k < one.length; k++) data[k * 4 + level] = one[k];
  }
  const picture = new THREE.DataTexture(data, w, h);
  picture.magFilter = THREE.LinearFilter;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 4;
  picture.needsUpdate = true;
  return picture;
}

/** The outline round these points (their convex hull). */
function outline(points: [number, number][]): [number, number][] {
  if (points.length < 3) return points;
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: [number, number][]): [number, number][] => {
    const out: [number, number][] = [];
    for (const p of list) {
      while (out.length > 1 && (out[out.length - 1][0] - out[out.length - 2][0]) * (p[1] - out[out.length - 2][1]) - (out[out.length - 1][1] - out[out.length - 2][1]) * (p[0] - out[out.length - 2][0]) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  const low = half(points);
  return low.concat(half(points.reverse()));
}

/** A soft edge: each spot the average of itself and its neighbours, across and then down. */
function soften(a: Uint8Array, w: number, h: number): void {
  const was = a.slice();
  for (let j = 0; j < h; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; was[k] = (a[k - 1] + a[k] * 2 + a[k + 1]) >> 2; }
  for (let j = 1; j < h - 1; j++) for (let i = 0; i < w; i++) { const k = j * w + i; a[k] = (was[k - w] + was[k] * 2 + was[k + w]) >> 2; }
}
