// ============================================================================
// stoneKit.ts -- MAKING STONE SHAPES: a pile of points and triangles, added to piece by piece, that becomes ONE thing to draw.
//
// Everything of a place that does not move is put into one `StonePile` (the wall, the frames, the rubble, the crates): the
// phone then draws it all in one go, which costs it far less than a hundred small things.
//
// Every point carries what stoneMaterial.ts asks for: where it is, the way it faces, its `tint` (colour, and how much light
// gets in there), its `info` (detail, gloss, dressed, glow) and `uv` (metres along and up a dressed face). A `Paint` says
// those for a piece: the same all over, or worked out from where each point is.
//
// EDGES. Two faces that meet at more than CREASE are drawn as a sharp edge, flatter ones as one smooth surface: a wall
// curving round a room is smooth, a block's corner is a corner, broken rock has both.
//
// Units are metres; Y up.
// ============================================================================

import * as THREE from 'three';

/** Faces that meet at a sharper angle than this keep a sharp edge between them. */
const CREASE = Math.cos((38 * Math.PI) / 180);

/** What a point of a piece carries. `tint`: red, green, blue, open; `info`: detail, gloss, dressed, glow (all 0..1). */
export interface Look { tint: [number, number, number, number]; info: [number, number, number, number] }
/** Says it for a point (its place in the world, its place on the piece `u`, `v` in metres). */
export type Paint = Look | ((x: number, y: number, z: number, out: Look, u: number, v: number) => void);

/** A look, the same all over. */
export const look = (tint: readonly [number, number, number], detail = 1, gloss = 0, dressed = 0, glow = 0, open = 1): Look =>
  ({ tint: [tint[0], tint[1], tint[2], open], info: [detail, gloss, dressed, glow] });

const clamp8 = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));

export class StonePile {
  private at: number[] = [];
  private facing: number[] = [];
  private tint: number[] = [];
  private info: number[] = [];
  private uv: number[] = [];
  private index: number[] = [];
  private readonly out: Look = { tint: [1, 1, 1, 1], info: [1, 0, 0, 0] };

  get triangles(): number { return this.index.length / 3; }

  /** One point (the way it faces need not be one long). Returns its number. */
  point(x: number, y: number, z: number, nx: number, ny: number, nz: number, paint: Paint, u = 0, v = 0): number {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.at.push(x, y, z);
    this.facing.push(Math.round((nx / l) * 127), Math.round((ny / l) * 127), Math.round((nz / l) * 127), 0);
    let o: Look = this.out;
    if (typeof paint === 'function') paint(x, y, z, o, u, v); else o = paint;
    this.tint.push(clamp8(o.tint[0]), clamp8(o.tint[1]), clamp8(o.tint[2]), clamp8(o.tint[3]));
    this.info.push(clamp8(o.info[0]), clamp8(o.info[1]), clamp8(o.info[2]), clamp8(o.info[3]));
    this.uv.push(u, v);
    return this.at.length / 3 - 1;
  }

  /** A three- or four-sided face between points already put down, the way round they are given (seen from its front, against the clock). */
  face(a: number, b: number, c: number, d?: number): void { this.index.push(a, b, c); if (d !== undefined) this.index.push(a, c, d); }

  /** One flat triangle. */
  triangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, paint: Paint): void {
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const i = this.point(a.x, a.y, a.z, nx, ny, nz, paint);
    this.point(b.x, b.y, b.z, nx, ny, nz, paint); this.point(c.x, c.y, c.z, nx, ny, nz, paint);
    this.index.push(i, i + 1, i + 2);
  }

  /**
   * A SHEET of (nu + 1) x (nv + 1) points: `place(i, j, out)` says where each is and, if it is dressed, its `uv` in metres
   * (out.w unused). It faces the way "u to v" turns (`flip`: the other). `wrap`: its last column is its first (a tube).
   * `skip(i, j)`: no stone there (an opening). `soft(i, j)`: no sharp edges there, however it bends (worn stone, seen from very near).
   */
  sheet(
    nu: number, nv: number, place: (i: number, j: number, out: THREE.Vector3, uv: THREE.Vector2) => void, paint: Paint,
    options: { flip?: boolean; wrap?: boolean; skip?: (i: number, j: number) => boolean; soft?: (i: number, j: number) => boolean } = {},
  ): void {
    const across = nu + 1, P = new Float32Array(across * (nv + 1) * 3), T = new Float32Array(across * (nv + 1) * 2);
    const p = new THREE.Vector3(), t = new THREE.Vector2();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      t.set(0, 0);
      place(i, j, p, t);
      const k = j * across + i;
      P[k * 3] = p.x; P[k * 3 + 1] = p.y; P[k * 3 + 2] = p.z; T[k * 2] = t.x; T[k * 2 + 1] = t.y;
    }
    // (each square's own facing: across its two diagonals)
    const F = new Float32Array(nu * nv * 3), way = options.flip ? -1 : 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = (j * across + i) * 3, b = a + 3, c = a + across * 3, d = c + 3;
      const e1x = P[d] - P[a], e1y = P[d + 1] - P[a + 1], e1z = P[d + 2] - P[a + 2], e2x = P[c] - P[b], e2y = P[c + 1] - P[b + 1], e2z = P[c + 2] - P[b + 2];
      let nx = (e1y * e2z - e1z * e2y) * way, ny = (e1z * e2x - e1x * e2z) * way, nz = (e1x * e2y - e1y * e2x) * way;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const f = (j * nu + i) * 3;
      F[f] = nx; F[f + 1] = ny; F[f + 2] = nz;
    }
    // (each square its own four points, each facing the middle of the squares round it that are not across an edge)
    const n = [0, 0, 0];
    const facingAt = (i: number, j: number, ci: number, cj: number): void => {
      const f0 = (j * nu + i) * 3, x = F[f0], y = F[f0 + 1], z = F[f0 + 2];
      n[0] = x; n[1] = y; n[2] = z;
      for (let dj = -1; dj <= 0; dj++) for (let di = -1; di <= 0; di++) {
        let qi = ci + di;
        const qj = cj + dj;
        if (options.wrap) qi = (qi + nu) % nu;
        if (qi < 0 || qi >= nu || qj < 0 || qj >= nv || (qi === i && qj === j) || options.skip?.(qi, qj)) continue;
        const f = (qj * nu + qi) * 3;
        if (F[f] * x + F[f + 1] * y + F[f + 2] * z < (options.soft?.(i, j) ? -0.2 : CREASE)) continue;
        n[0] += F[f]; n[1] += F[f + 1]; n[2] += F[f + 2];
      }
    };
    const corner = (i: number, j: number, ci: number, cj: number): number => {
      facingAt(i, j, ci, cj);
      const k = cj * across + ci;
      return this.point(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], n[0], n[1], n[2], paint, T[k * 2], T[k * 2 + 1]);
    };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (options.skip?.(i, j)) continue;
      const a = corner(i, j, i, j), b = corner(i, j, i + 1, j), c = corner(i, j, i, j + 1), d = corner(i, j, i + 1, j + 1);
      if (options.flip) this.index.push(a, c, b, b, c, d); else this.index.push(a, b, c, b, d, c);
    }
  }

  /**
   * A BLOCK: a box with its edges taken off (`bevel` metres), placed by `m`. Its faces carry `uv` in metres (from its own
   * corner, moved by `course`), for the joints between blocks where it is dressed.
   */
  block(w: number, h: number, d: number, m: THREE.Matrix4, paint: Paint, bevel = 0.02, course: readonly [number, number] = [0, 0]): void {
    const b = Math.min(bevel, w * 0.45, h * 0.45, d * 0.45), p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
    const X = [w / 2, h / 2, d / 2], turn = new THREE.Matrix3().getNormalMatrix(m);
    const pointAt = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number => {
      p.set(x, y, z).applyMatrix4(m); n.set(nx, ny, nz).applyMatrix3(turn);
      return this.point(p.x, p.y, p.z, n.x, n.y, n.z, paint, u + course[0], v + course[1]);
    };
    // six faces, each drawn in from its edges
    for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
      const a1 = (axis + 1) % 3, a2 = (axis + 2) % 3, c = [0, 0, 0], N = [0, 0, 0];
      c[axis] = side * X[axis]; N[axis] = side;
      const ids: number[] = [];
      for (const [s, t] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        c[a1] = s * (X[a1] - b); c[a2] = t * (X[a2] - b);
        const up = axis === 1 ? c[2] : c[1], along = axis === 0 ? c[2] : c[0];
        ids.push(pointAt(c[0], c[1], c[2], N[0], N[1], N[2], along + X[0], up + X[1]));
      }
      if (side > 0) this.index.push(ids[0], ids[1], ids[2], ids[1], ids[3], ids[2]); else this.index.push(ids[0], ids[2], ids[1], ids[1], ids[2], ids[3]);
    }
    if (b < 1e-4) return;
    // twelve edges
    for (let axis = 0; axis < 3; axis++) {
      const a1 = (axis + 1) % 3, a2 = (axis + 2) % 3;
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const N = [0, 0, 0]; N[a1] = s; N[a2] = t;
        const ids: number[] = [];
        for (const e of [-1, 1]) for (const f of [0, 1]) {
          const c = [0, 0, 0];
          c[axis] = e * (X[axis] - b); c[a1] = s * (X[a1] - (f ? b : 0)); c[a2] = t * (X[a2] - (f ? 0 : b));
          const up = axis === 1 ? c[2] : c[1], along = axis === 0 ? c[2] : c[0];
          ids.push(pointAt(c[0], c[1], c[2], N[0], N[1], N[2], along + X[0], up + X[1]));
        }
        if (s * t > 0) this.index.push(ids[0], ids[1], ids[2], ids[1], ids[3], ids[2]); else this.index.push(ids[0], ids[2], ids[1], ids[1], ids[2], ids[3]);
      }
    }
    // eight corners
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const A = q.set(sx * X[0], sy * (X[1] - b), sz * (X[2] - b)).clone().applyMatrix4(m), B = q.set(sx * (X[0] - b), sy * X[1], sz * (X[2] - b)).clone().applyMatrix4(m), C = q.set(sx * (X[0] - b), sy * (X[1] - b), sz * X[2]).clone().applyMatrix4(m);
      if (sx * sy * sz > 0) this.triangle(A, B, C, paint); else this.triangle(A, C, B, paint);
    }
  }

  /** A LUMP of broken rock: a ball of twenty faces knocked out of shape (`chance(k)` 0..1 for its k-th number), `flat` its height's share. */
  lump(x: number, y: number, z: number, r: number, flat: number, chance: (k: number) => number, paint: Paint, fine = false): void {
    const g = fine ? BALL_FINE : BALL, spin = chance(90) * 6.28, c = Math.cos(spin), s = Math.sin(spin), sx = 0.75 + 0.5 * chance(91), sz = 0.75 + 0.5 * chance(92);
    const V = g.points.map((p, k) => {
      const out = r * (0.72 + 0.5 * chance(k % 60));
      const px = p.x * out * sx, py = p.y * out * flat, pz = p.z * out * sz;
      return new THREE.Vector3(x + px * c - pz * s, y + py, z + px * s + pz * c);
    });
    for (const [a, b, d] of g.faces) this.triangle(V[a], V[b], V[d], paint);
  }

  /** A TUBE along a line of points, its thickness at each, `sides` round (a root, a cable, a lamp's leg). */
  tube(line: readonly THREE.Vector3[], thick: (k: number) => number, sides: number, paint: Paint): void {
    const n = line.length - 1, dir = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0.31, 0.2, 0.93).normalize();
    this.sheet(sides, n, (i, j, out) => {
      dir.subVectors(line[Math.min(n, j + 1)], line[Math.max(0, j - 1)]).normalize();
      a.crossVectors(dir, up).normalize(); b.crossVectors(dir, a);
      const th = ((i % sides) / sides) * Math.PI * 2, r = thick(j / n);
      out.copy(line[j]).addScaledVector(a, Math.cos(th) * r).addScaledVector(b, Math.sin(th) * r);
    }, paint, { wrap: true });
  }

  /** ROUND, as from a lathe: a line of (radius, height) pairs turned about the upright through (x, z), `sides` round. */
  turned(x: number, z: number, profile: readonly (readonly [number, number])[], sides: number, paint: Paint, options: { from?: number; tilt?: THREE.Matrix4 } = {}): void {
    const from = options.from ?? 0;
    let run = 0;
    const runs = profile.map(([r, y], k) => { if (k) run += Math.hypot(r - profile[k - 1][0], y - profile[k - 1][1]); return run; });
    const widest = Math.max(...profile.map((p) => p[0]));
    this.sheet(sides, profile.length - 1, (i, j, out, uv) => {
      const a = from + (i / sides) * Math.PI * 2, [r, y] = profile[j];
      out.set(Math.sin(a) * r, y, Math.cos(a) * r);
      if (options.tilt) out.applyMatrix4(options.tilt);
      out.x += x; out.z += z;
      uv.set((i / sides) * Math.PI * 2 * widest, runs[j]);
    }, paint, { wrap: true });
  }

  /** The pile as one shape to draw. `panels`: a carving's own numbers for each point (stoneMaterial.ts 'carved'). */
  build(panels?: Float32Array): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.facing), 4, true));
    g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(this.tint), 4, true));
    g.setAttribute('info', new THREE.BufferAttribute(new Uint8Array(this.info), 4, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (panels) g.setAttribute('panel', new THREE.BufferAttribute(panels, 3));
    const points = this.at.length / 3;
    g.setIndex(new THREE.BufferAttribute(points > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1));
    g.computeBoundingSphere();
    this.at = []; this.facing = []; this.tint = []; this.info = []; this.uv = []; this.index = [];
    return g;
  }
}

/** A ball of triangles as numbered points and faces: twenty faces, and eighty. */
function ball(detail: number): { points: THREE.Vector3[]; faces: [number, number, number][] } {
  const g = new THREE.IcosahedronGeometry(1, detail), pos = g.attributes.position, points: THREE.Vector3[] = [], faces: [number, number, number][] = [], seen = new Map<string, number>();
  const id = (i: number): number => {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let n = seen.get(key);
    if (n === undefined) { n = points.length; points.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i))); seen.set(key, n); }
    return n;
  };
  for (let i = 0; i < pos.count; i += 3) faces.push([id(i), id(i + 1), id(i + 2)]);
  g.dispose();
  return { points, faces };
}
const BALL = ball(0);
const BALL_FINE = ball(1);
