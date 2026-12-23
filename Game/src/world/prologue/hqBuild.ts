// ============================================================================
// hqBuild.ts -- MAKES THE OFFICE'S SHAPES (A.R.C.H. headquarters, Scene 4): every desk, chair, cup and leaf goes into ONE
// piece of geometry, so the whole room is one draw on a phone.
//
// Each point carries what it needs instead of a material of its own: its colour, how shiny it is, whether it is metal or a
// leaf the sun shines through, where in the room's one sheet of pictures it reads (hqPictures.ts; plain things read a white
// corner of it), and the soft light that reaches it, worked out once (hqLight.ts). hqMaterial.ts draws them all.
//
// NOTHING IS A PLAIN BOX: every edge is cut off by a few millimetres (`box`), because in a real room it is the edges that
// catch the light. A box costs 44 triangles that way.
// ============================================================================
import * as THREE from 'three';
import type { Caster, LightBox } from './hqLight';
import type { RoomLight } from './hqLight';

/** What a surface is like. `gloss` 0 (paper, cloth) .. 1 (glass, polished steel). */
export interface Look { readonly c: number; readonly gloss?: number; readonly metal?: boolean; readonly leaf?: boolean }
/** A part of the sheet of pictures: its left, bottom, right and top, 0..1. */
export type Region = readonly [u0: number, v0: number, u1: number, v1: number];
/** How a thing is put in: turned round and set down, and whether light, the sun and Mary are stopped by it. */
export interface Put {
  readonly x?: number; readonly y?: number; readonly z?: number;
  /** turned about the upright, then tipped about its own x and z (radians) */
  readonly turn?: number; readonly tip?: number; readonly roll?: number;
  readonly region?: Region;
  /** false: too small to keep any light off; else it does (its box) */
  readonly light?: boolean;
  /** false: casts no shadow in the sun */
  readonly sun?: boolean;
}

/** Where plain things read the sheet: a white corner (hqPictures.ts leaves it white). */
export const WHITE: Region = [0.9985, 0.0015, 0.9985, 0.0015];
/** What the soft light's stored 1 stands for (see `finish`). */
export const LIGHT_SCALE = 6;

export class HqBuilder {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uvs: number[] = [];
  private readonly col: number[] = [];
  private readonly kind: number[] = [];
  private readonly idx: number[] = [];
  /** Kept bright whatever stands round them (the terrace outside): from this point to that. */
  private readonly outdoors: [number, number][] = [];
  readonly boxes: LightBox[] = [];
  readonly casters: Caster[] = [];
  /** Everything put in until the next `at` is measured from here (a desk's own parts from the desk's middle). */
  private readonly base = new THREE.Matrix4();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly n3 = new THREE.Matrix3();
  private readonly v = new THREE.Vector3();
  private readonly c = new THREE.Color();

  get triangles(): number { return this.idx.length / 3; }

  /** Things from now on are placed from this spot, turned this way. */
  at(x: number, y: number, z: number, turn = 0): this { this.base.makeRotationY(turn).setPosition(x, y, z); return this; }

  /** Put a shape in (its geometry is used up). */
  add(shape: THREE.BufferGeometry, look: Look, put: Put = {}): void {
    this.m.compose(this.v.set(put.x ?? 0, put.y ?? 0, put.z ?? 0), this.q.setFromEuler(this.e.set(put.tip ?? 0, put.turn ?? 0, put.roll ?? 0, 'YXZ')), new THREE.Vector3(1, 1, 1)).premultiply(this.base);
    this.n3.getNormalMatrix(this.m);
    const p = shape.getAttribute('position'), n = shape.getAttribute('normal'), uv = shape.getAttribute('uv'), index = shape.getIndex();
    const first = this.pos.length / 3, region = put.region ?? WHITE;
    this.c.set(look.c);
    const least = [Infinity, Infinity, Infinity], most = [-Infinity, -Infinity, -Infinity], points: number[] = [];
    for (let i = 0; i < p.count; i++) {
      this.v.fromBufferAttribute(p, i).applyMatrix4(this.m);
      this.pos.push(this.v.x, this.v.y, this.v.z); points.push(this.v.x, this.v.y, this.v.z);
      for (let k = 0; k < 3; k++) { const a = this.v.getComponent(k); least[k] = Math.min(least[k], a); most[k] = Math.max(most[k], a); }
      this.v.fromBufferAttribute(n, i).applyMatrix3(this.n3).normalize();
      this.nor.push(this.v.x, this.v.y, this.v.z);
      const s = uv && put.region ? uv.getX(i) : 0.5, t = uv && put.region ? uv.getY(i) : 0.5;
      this.uvs.push(region[0] + (region[2] - region[0]) * s, region[1] + (region[3] - region[1]) * t);
      this.col.push(this.c.r, this.c.g, this.c.b);
      this.kind.push(look.gloss ?? 0.25, look.metal ? 1 : 0, look.leaf ? 1 : 0);
    }
    if (index) for (let i = 0; i < index.count; i++) this.idx.push(first + index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(first + i);
    if (put.light !== false) this.boxes.push([least[0], least[1], least[2], most[0], most[1], most[2]]);
    if (put.sun !== false) this.casters.push(points);
    shape.dispose();
  }

  /** A BOX with its edges cut off by `edge` (0: not, for what is small or far): `w` along x, `h` up, `d` along z, its middle at the place given. */
  box(w: number, h: number, d: number, look: Look, put: Put & { readonly edge?: number } = {}): void {
    const e = put.edge ?? Math.min(0.006, w * 0.2, h * 0.2, d * 0.2);
    this.add(e > 0 ? cutBox(w, h, d, e) : new THREE.BoxGeometry(w, h, d), look, put);
  }

  /** A round thing by its outline from the bottom up: pairs of (how far out, how high). */
  turned(outline: readonly (readonly [number, number])[], look: Look, put: Put & { readonly sides?: number } = {}): void {
    this.add(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), put.sides ?? 14), look, put);
  }

  /** A rod or a cable along these points. */
  cable(points: readonly (readonly [number, number, number])[], radius: number, look: Look, put: Put & { readonly steps?: number; readonly sides?: number } = {}): void {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    this.add(new THREE.TubeGeometry(curve, put.steps ?? (points.length - 1) * 3, radius, put.sides ?? (radius < 0.008 ? 4 : 6)), look, { light: false, sun: false, ...put });
  }

  /** A FLAT SHEET in squares (a wall, a desk's top), so the soft light can change across it. Faces +z before it is turned. */
  sheet(w: number, h: number, look: Look, across: number, up: number, put: Put = {}): void {
    this.add(new THREE.PlaneGeometry(w, h, across, up), look, { light: false, sun: false, ...put });
  }

  /** What is put in by `make` stands outdoors: lit by the open sky. */
  outside(make: () => void): void { const from = this.pos.length / 3; make(); this.outdoors.push([from, this.pos.length / 3]); }

  /** THE ONE GEOMETRY, with the soft light worked out at every point. */
  finish(light: RoomLight): THREE.BufferGeometry {
    const n = this.pos.length / 3, soft = new Float32Array(n * 3), seen = new Map<string, number>();
    const outdoors = (i: number): boolean => this.outdoors.some(([a, b]) => i >= a && i < b);
    for (let i = 0; i < n; i++) {
      const o = i * 3, p = this.pos, q = this.nor;
      if (outdoors(i)) { const k = 0.65 + 0.35 * q[o + 1]; soft[o] = 1.9 * k; soft[o + 1] = 2.1 * k; soft[o + 2] = 2.4 * k; continue; }
      // (points that lie together and face the same way are lit the same: worked out once)
      const key = `${Math.round(p[o] * 40)},${Math.round(p[o + 1] * 40)},${Math.round(p[o + 2] * 40)},${Math.round(q[o] * 3)},${Math.round(q[o + 1] * 3)},${Math.round(q[o + 2] * 3)}`;
      const same = seen.get(key);
      if (same !== undefined) { soft[o] = soft[same]; soft[o + 1] = soft[same + 1]; soft[o + 2] = soft[same + 2]; continue; }
      light.at(p[o], p[o + 1], p[o + 2], q[o], q[o + 1], q[o + 2], soft, o);
      // (a leaf is lit through, from both sides)
      if (this.kind[o + 2]) for (let c = 0; c < 3; c++) soft[o + c] = soft[o + c] * 0.75 + 0.5;
      seen.set(key, o);
    }
    const out = new THREE.BufferGeometry();
    const small = (from: ArrayLike<number>, f: (v: number) => number, extra?: (i: number) => number): THREE.BufferAttribute => {
      const wide = extra ? 4 : 3, a = new Uint16Array(n * wide);
      for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) a[i * wide + k] = Math.round(65535 * Math.max(0, Math.min(1, f(from[i * 3 + k])))); if (extra) a[i * wide + 3] = Math.round(65535 * extra(i)); }
      return new THREE.BufferAttribute(a, wide, true);
    };
    out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    const facing = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) facing[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127);
    out.setAttribute('normal', new THREE.BufferAttribute(facing, 4, true));
    out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uvs), 2));
    out.setAttribute('color', small(this.col, (v) => v));
    // (the soft light as its square root, and beside it nothing; what kind of surface in a set of its own)
    out.setAttribute('hqSoft', small(soft, (v) => Math.sqrt(v / LIGHT_SCALE)));
    out.setAttribute('hqKind', small(this.kind, (v) => v));
    out.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    out.computeBoundingSphere();
    return out;
  }
}

/** A box with its twelve edges cut off at 45 degrees by `e`: each face keeps its own way, so the cuts shade as rounded. */
export function cutBox(w: number, h: number, d: number, e: number): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2], p: number[] = [], n: number[] = [], uv: number[] = [], idx: number[] = [];
  // each corner three times, once for each face it touches: point [corner][axis]
  const at = (sx: number, sy: number, sz: number, axis: number): number => (((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + axis);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let axis = 0; axis < 3; axis++) {
    const s = [sx, sy, sz], q = s.map((k, a) => k * (half[a] - (a === axis ? 0 : e)));
    p.push(q[0], q[1], q[2]);
    n.push(axis === 0 ? sx : 0, axis === 1 ? sy : 0, axis === 2 ? sz : 0);
    // (a picture laid on a face: across and up as seen from outside it)
    if (axis === 0) uv.push(sx * -sz * 0.5 + 0.5, sy * 0.5 + 0.5); else if (axis === 1) uv.push(sx * 0.5 + 0.5, -sz * sy * 0.5 + 0.5); else uv.push(sx * sz * 0.5 + 0.5, sy * 0.5 + 0.5);
  }
  const P = (i: number): THREE.Vector3 => new THREE.Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
  const tri = (a: number, b: number, c: number): void => {
    // (wound to face out from the middle)
    const A = P(a), out = P(b).sub(A).cross(P(c).sub(A)).dot(A.clone().add(P(b)).add(P(c)));
    if (out >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  const quad = (a: number, b: number, c: number, f: number): void => { tri(a, b, c); tri(b, f, c); };
  const pm = [-1, 1];
  for (const s of pm) {
    quad(at(s, -1, -1, 0), at(s, 1, -1, 0), at(s, -1, 1, 0), at(s, 1, 1, 0));
    quad(at(-1, s, -1, 1), at(1, s, -1, 1), at(-1, s, 1, 1), at(1, s, 1, 1));
    quad(at(-1, -1, s, 2), at(1, -1, s, 2), at(-1, 1, s, 2), at(1, 1, s, 2));
    for (const t of pm) {
      quad(at(s, t, -1, 0), at(s, t, 1, 0), at(s, t, -1, 1), at(s, t, 1, 1));
      quad(at(s, -1, t, 0), at(s, 1, t, 0), at(s, -1, t, 2), at(s, 1, t, 2));
      quad(at(-1, s, t, 1), at(1, s, t, 1), at(-1, s, t, 2), at(1, s, t, 2));
      for (const u of pm) tri(at(s, t, u, 0), at(s, t, u, 1), at(s, t, u, 2));
    }
  }
  return geometry(p, n, uv, idx);
}

/** Bare numbers made into a shape. */
export function geometry(p: number[], n: number[], uv: number[], idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/**
 * A LEAF from its stem's end: `long` along +z rising and falling over (`droop`, radians), `wide` at its widest `at` of the way
 * along, folded a little along its middle. Drawn from both sides (the sun shines through it).
 */
export function leaf(long: number, wide: number, droop: number, at = 0.45, fold = 0.25, steps = 4): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], uv: number[] = [], idx: number[] = [];
  const spots: { y: number; z: number; w: number; a: number }[] = [];
  let y = 0, z = 0;
  for (let k = 0; k <= steps; k++) {
    const s = k / steps, a = droop * s;
    if (k) { y -= Math.sin(droop * (s - 0.5 / steps)) * (long / steps); z += Math.cos(droop * (s - 0.5 / steps)) * (long / steps); }
    const w = (s < at ? Math.sin((s / at) * Math.PI * 0.5) ** 0.8 : Math.cos(((s - at) / (1 - at)) * Math.PI * 0.5) ** 0.75) * wide * 0.5;
    spots.push({ y, z, w: Math.max(0.002, w), a });
  }
  for (const side of [1, -1]) {
    const first = p.length / 3;
    for (const s of spots) for (const x of [-1, 0, 1]) {
      p.push(x * s.w, s.y + Math.abs(x) * s.w * fold, s.z);
      const v = new THREE.Vector3(-x * fold, Math.cos(s.a), Math.sin(s.a)).normalize().multiplyScalar(side);
      n.push(v.x, v.y, v.z); uv.push(x * 0.5 + 0.5, s.z / long);
    }
    for (let k = 0; k < steps; k++) for (const x of [0, 1]) {
      const a = first + k * 3 + x, b = a + 1, c = a + 3, d = a + 4;
      if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  return geometry(p, n, uv, idx);
}
