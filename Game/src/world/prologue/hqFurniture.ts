// ============================================================================
// hqFurniture.ts -- WHAT STANDS IN THE OFFICE (A.R.C.H. headquarters, Scene 4), each thing made of a few cut boxes, turned
// shapes, cables and leaves (hqBuild.ts), all of it in the room's one draw.
//
// It is meant to look WORKED IN: chairs left where someone got up from them, papers not square to the desk, a jacket over a
// back, cables down to the floor, cups. MARY'S DESK is the one by the windows with her own things on it: a photograph of the
// two of them, ten small boxes on a card with nine crossed off, a note on her screen's edge.
//
// Two builders are filled: `room` (lit) and `glow` (what gives its own light: screens, lamps, strips; hqAir.ts draws it).
// ============================================================================
import * as THREE from 'three';
import { geometry, leaf, type HqBuilder, type Look } from './hqBuild';
import { SHEET } from './hqPictures';
import { ROOM } from './hqRoom';

/** The colours of the place: warm oak and off-white, dark steel, A.R.C.H.'s teal here and there. GAME TUNING. */
export const PAINT = {
  wall: { c: 0xe6e2d9, gloss: 0.1 }, ceiling: { c: 0xefeeea, gloss: 0.05 }, deep: { c: 0x2c4a50, gloss: 0.18 },
  steel: { c: 0x2b3036, gloss: 0.5 }, dark: { c: 0x191c20, gloss: 0.42 }, grey: { c: 0x8b9095, gloss: 0.3 }, pale: { c: 0xd9d8d2, gloss: 0.32 },
  brushed: { c: 0xb9bdc0, gloss: 0.62, metal: true }, chrome: { c: 0xdfe3e6, gloss: 0.88, metal: true }, brass: { c: 0xb98d4c, gloss: 0.6, metal: true },
  oak: { c: 0xffffff, gloss: 0.42 }, oakEdge: { c: 0xc7a06b, gloss: 0.3 }, walnut: { c: 0x6f4a2d, gloss: 0.32 },
  teal: { c: 0x1f8f96, gloss: 0.35 }, mint: { c: 0x9fcfc4, gloss: 0.4 }, white: { c: 0xf4f2ec, gloss: 0.55 }, paper: { c: 0xffffff, gloss: 0.04 },
  seat: { c: 0x3a4148, gloss: 0.12 }, seatTeal: { c: 0x2d6a70, gloss: 0.12 }, felt: { c: 0x587076, gloss: 0.03 }, rug: { c: 0x6d8583, gloss: 0.0 }, rugEdge: { c: 0x3f5a5e, gloss: 0.0 },
  clay: { c: 0xb8694a, gloss: 0.12 }, stone: { c: 0x9a978f, gloss: 0.2 }, soil: { c: 0x2c2019, gloss: 0 }, stem: { c: 0x6a7a44, gloss: 0.1 }, bark: { c: 0x6b5540, gloss: 0.05 },
  leaf: { c: 0x3c7a42, gloss: 0.42, leaf: true }, leafDeep: { c: 0x27603c, gloss: 0.5, leaf: true }, leafLight: { c: 0x74a653, gloss: 0.35, leaf: true },
  red: { c: 0xb93327, gloss: 0.6 }, amber: { c: 0xd9953a, gloss: 0.4 }, cable: { c: 0x1d2024, gloss: 0.3 }, cream: { c: 0xe9dcc0, gloss: 0.1 }, denim: { c: 0x3b5a78, gloss: 0.04 },
} as const satisfies Record<string, Look>;
const P = PAINT;

/** What the builders are, and a stream of chance that is the same every time. */
export interface Fitting { readonly room: HqBuilder; readonly glow: HqBuilder; readonly random: () => number }

/** Set both builders to measure from here. */
function from(f: Fitting, x: number, y: number, z: number, turn = 0): void { f.room.at(x, y, z, turn); f.glow.at(x, y, z, turn); }

/** A panel bowed like the back of a chair: its middle `bow` behind its edges, drawn on both sides, `thick` through. */
function bowed(w: number, h: number, bow: number, thick: number, nx = 6, ny = 4, lump = 0): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const side of [1, -1]) {
    const first = p.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const s = (i / nx) * 2 - 1, t = j / ny, round = 1 - 0.16 * Math.max(0, Math.abs(t * 2 - 1) - 0.5) * 2;
      const x = s * (w / 2) * round, wave = lump * (Math.sin(s * 5 + t * 3) + Math.sin(t * 9 + s));
      p.push(x, t * h - h / 2, -bow * (1 - s * s) + side * thick / 2 * (Math.abs(s) === 1 || t === 0 || t === 1 ? 0.2 : 1) + wave);
      const v = new THREE.Vector3((-2 * bow * s) / (w / 2), 0, 1).normalize().multiplyScalar(side);
      n.push(v.x + (Math.abs(s) === 1 ? s * 0.5 : 0), v.y + (t === 1 ? 0.5 : t === 0 ? -0.5 : 0), v.z); uv.push(i / nx, t);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = first + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  return geometry(p, n, uv, idx);
}

/** AN OFFICE CHAIR: five feet on wheels, a stem, a seat, a bowed back, two arms. It faces +z before it is turned. */
export function chair(f: Fitting, x: number, z: number, turn: number, cloth: Look = P.seat): void {
  const { room } = f;
  from(f, x, 0, z, turn);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3, s = Math.sin(a), c = Math.cos(a);
    room.box(0.045, 0.03, 0.3, P.steel, { x: s * 0.16, y: 0.085, z: c * 0.16, turn: a, tip: 0.07, edge: 0, light: false });
    room.add(new THREE.CylinderGeometry(0.028, 0.028, 0.034, 7).rotateZ(Math.PI / 2), P.dark, { x: s * 0.295, y: 0.03, z: c * 0.295, turn: a + 0.6, light: false });
  }
  room.add(new THREE.CylinderGeometry(0.026, 0.034, 0.34, 8), P.brushed, { y: 0.26, light: false });
  room.box(0.26, 0.04, 0.22, P.dark, { y: 0.425, edge: 0.01, light: false });
  room.box(0.5, 0.085, 0.48, cloth, { y: 0.485, z: 0.02, edge: 0.03 });
  room.add(bowed(0.46, 0.52, 0.05, 0.04), cloth, { y: 0.86, z: -0.215, tip: -0.14 });
  room.cable([[0, 0.43, -0.12], [0, 0.46, -0.27], [0, 0.66, -0.29], [0, 0.84, -0.285]], 0.017, P.steel);
  for (const s of [-1, 1]) {
    room.cable([[s * 0.2, 0.44, 0], [s * 0.285, 0.5, -0.02], [s * 0.285, 0.64, -0.03]], 0.013, P.steel, { steps: 4 });
    room.box(0.06, 0.026, 0.25, P.dark, { x: s * 0.285, y: 0.665, z: 0.0, edge: 0.01, light: false });
  }
}

/** A SCREEN on its stand: `region` of the sheet shows on it, facing -z before it is turned. Returns its middle's height. */
export function monitor(f: Fitting, x: number, y: number, z: number, turn: number, wide: number, tall: number, region: readonly [number, number, number, number] | null): number {
  const { room, glow } = f, up = 0.115 + tall / 2;
  room.at(x, y, z, turn); glow.at(x, y, z, turn);
  room.box(0.24, 0.012, 0.19, P.steel, { y: 0.006, z: 0.05, edge: 0.004 });
  room.box(0.05, up, 0.018, P.steel, { y: up / 2, z: 0.09, edge: 0.004, tip: 0.05 });
  room.box(wide + 0.022, tall + 0.022, 0.022, P.dark, { y: up, z: 0.012, edge: 0.005 });
  room.box(wide * 0.5, tall * 0.5, 0.03, P.dark, { y: up, z: 0.034, edge: 0.012, light: false });
  room.box(wide + 0.022, 0.016, 0.024, P.steel, { y: up - tall / 2 - 0.012, z: 0.011, edge: 0.003, light: false });
  if (region) glow.add(new THREE.PlaneGeometry(wide, tall).rotateY(Math.PI), { c: 0xffffff }, { y: up, z: -0.0005, region, light: false, sun: false });
  return y + up;
}

/** Keys, a mouse on its mat, in front of a screen (they face the same way as `monitor`). */
function keys(f: Fitting, x: number, y: number, z: number, turn: number, mouse = 0.27): void {
  f.room.at(x, y, z, turn);
  f.room.box(0.43, 0.014, 0.14, P.dark, { y: 0.009, tip: -0.03, edge: 0.004, light: false });
  f.room.add(new THREE.PlaneGeometry(0.415, 0.128).rotateX(-Math.PI / 2).rotateY(Math.PI), { c: 0xffffff, gloss: 0.3 }, { y: 0.0172, tip: -0.03, region: SHEET.keys, light: false, sun: false });
  f.room.box(0.2, 0.003, 0.17, P.felt, { x: -mouse, y: 0.0015, edge: 0.001, light: false, sun: false });
  f.room.add(new THREE.SphereGeometry(0.032, 10, 6).scale(0.95, 0.62, 1.6), P.steel, { x: -mouse, y: 0.012, light: false });
}

/** A sheet of paper lying a little crooked, and one or two under it. */
function papers(f: Fitting, x: number, y: number, z: number, turn: number, regions: readonly (readonly [number, number, number, number])[]): void {
  regions.forEach((region, k) => {
    f.room.at(x + k * 0.03, y + 0.0015 + k * 0.0016, z - k * 0.024, turn + (k - 0.5) * 0.23);
    f.room.add(new THREE.PlaneGeometry(0.21, 0.28).rotateX(-Math.PI / 2), P.paper, { region, light: false, sun: false });
  });
}

/** The outline of a cup, `r` across its rim, `h` tall. */
export const cupOutline = (r: number, h: number): [number, number][] => [[0, 0.002], [r * 0.72, 0], [r * 0.82, 0.004], [r * 0.95, h * 0.3], [r, h * 0.94], [r - 0.0015, h], [r - 0.004, h], [r - 0.0055, h * 0.9], [r * 0.82, h * 0.2], [0, h * 0.14]];

/** A cup with its handle (standing about the room: the one Mary takes is its own thing, hqMug.ts). */
export function cup(f: Fitting, x: number, y: number, z: number, turn: number, look: Look, drink = false): void {
  f.room.at(x, y, z, turn);
  f.room.turned(cupOutline(0.04, 0.092), look, { sides: 12, light: false });
  f.room.cable([[0.036, 0.074, 0], [0.062, 0.072, 0], [0.068, 0.046, 0], [0.056, 0.022, 0], [0.034, 0.02, 0]], 0.0052, look, { steps: 8, sides: 5 });
  if (drink) f.room.add(new THREE.CircleGeometry(0.035, 12).rotateX(-Math.PI / 2), { c: 0x2a160c, gloss: 0.9 }, { y: 0.074, light: false, sun: false });
}

/** A DESK LAMP: a foot, two arms, a head over the desk (its light off: it is morning). */
function lamp(f: Fitting, x: number, y: number, z: number, turn: number, look: Look = P.steel): void {
  const { room } = f;
  room.at(x, y, z, turn);
  room.turned([[0, 0], [0.075, 0], [0.078, 0.01], [0.03, 0.018], [0, 0.02]], look, { light: false });
  room.cable([[0, 0.015, 0], [0, 0.2, -0.075], [0, 0.4, -0.13]], 0.007, P.brushed, { steps: 4 });
  room.cable([[0, 0.4, -0.13], [0, 0.45, 0.03], [0, 0.46, 0.16]], 0.007, P.brushed, { steps: 4 });
  room.add(new THREE.SphereGeometry(0.014, 8, 6), look, { y: 0.4, z: -0.13, light: false });
  room.turned([[0.015, 0.06], [0.022, 0.058], [0.062, 0], [0.06, 0], [0.018, 0.052]], look, { y: 0.41, z: 0.17, tip: 0.25, light: false });
}

/** A pot of `r`, `h` tall, with its soil. */
function pot(f: Fitting, r: number, h: number, look: Look): void {
  f.room.turned([[0, 0], [r * 0.76, 0], [r * 0.8, 0.01], [r, h * 0.93], [r * 1.02, h], [r * 0.92, h], [r * 0.9, h * 0.9]], look, { sides: 16 });
  f.room.add(new THREE.CircleGeometry(r * 0.92, 12).rotateX(-Math.PI / 2), P.soil, { y: h * 0.91, light: false, sun: false });
}

/** A TALL PLANT with broad leaves up a thin trunk or two. */
export function broadPlant(f: Fitting, x: number, z: number, tall: number, look: Look, potLook: Look, leaves = 30, size = 0.3): void {
  const { room, random } = f;
  from(f, x, 0, z, random() * 6);
  pot(f, 0.21, 0.4, potLook);
  for (let trunk = 0; trunk < 2; trunk++) {
    const lean = trunk ? -0.16 : 0.13, top = tall * (trunk ? 0.8 : 1);
    const at = (t: number): [number, number, number] => [lean * t * 1.1 + 0.03 * Math.sin(t * 6 + trunk), 0.36 + (top - 0.36) * t, 0.05 * Math.sin(t * 4 + trunk * 2)];
    room.cable([at(0), at(0.33), at(0.66), at(1)], 0.014, P.bark, { steps: 6, sides: 6 });
    const many = Math.round(leaves * (trunk ? 0.42 : 0.58));
    for (let k = 0; k < many; k++) {
      const t = 0.28 + 0.72 * ((k + random() * 0.6) / many), [px, py, pz] = at(t), high = (t - 0.28) / 0.72;
      const s = size * (1.12 - 0.42 * high) * (0.85 + random() * 0.3);
      room.add(leaf(s, s * 0.62, 0.75 - 0.35 * high, 0.55, 0.22, 3), random() > 0.72 ? P.leafLight : look, { x: px, y: py, z: pz, turn: k * 2.4 + random() * 0.5, tip: -0.35 - high * 0.75 + random() * 0.3, light: false });
    }
  }
  // (as a whole it keeps some light off what is behind it)
  room.boxes.push([x - 0.3, 0.8, z - 0.3, x + 0.3, tall * 0.92, z + 0.3]);
}

/** UPRIGHT BLADES in a pot, on a shelf, a sill or the floor. */
export function bladePlant(f: Fitting, x: number, y: number, z: number, scale: number, potLook: Look, blades = 11): void {
  const { room, random } = f;
  from(f, x, y, z, random() * 6);
  pot(f, 0.15 * scale, 0.22 * scale, potLook);
  for (let k = 0; k < blades; k++) {
    const a = k * 2.4, r = 0.075 * scale * Math.sqrt(k / blades), s = scale * (0.42 + random() * 0.38);
    room.add(leaf(s, 0.07 * scale, 0.22, 0.4, 0.4, 3), k % 3 ? P.leafDeep : P.leafLight, { x: Math.sin(a) * r, y: 0.19 * scale, z: Math.cos(a) * r, turn: a, tip: -1.45 + random() * 0.22, light: false });
  }
}

/** A SMALL BUSHY PLANT, or one that trails over the edge it stands on (`trail` metres). */
export function smallPlant(f: Fitting, x: number, y: number, z: number, scale: number, potLook: Look, trail = 0): void {
  const { room, random } = f;
  from(f, x, y, z);
  pot(f, 0.07 * scale, 0.11 * scale, potLook);
  for (let k = 0; k < 15; k++) room.add(leaf((0.1 + random() * 0.05) * scale, 0.055 * scale, 0.9, 0.5, 0.2, 2), k % 4 ? P.leaf : P.leafLight, { y: (0.1 + random() * 0.06) * scale, turn: k * 2.4, tip: -0.3 - random() * 0.8, light: false });
  for (let s = 0; s < (trail ? 4 : 0); s++) {
    const a = -0.9 + s * 0.6, long = trail * (0.6 + random() * 0.5), dx = Math.sin(a) * 0.1 * scale;
    const way = (t: number): [number, number, number] => [dx * (1 + t), 0.1 * scale + 0.03 * Math.sin(t * 3) - long * t * t, 0.07 * scale + 0.06 * Math.min(1, t * 3)];
    room.cable([way(0), way(0.35), way(0.7), way(1)], 0.003, P.stem, { steps: 6, sides: 3 });
    for (let k = 0; k < 7; k++) { const [px, py, pz] = way((k + 0.7) / 7); room.add(leaf(0.075 * scale, 0.055 * scale, 0.7, 0.5, 0.2, 2), k % 3 ? P.leaf : P.leafLight, { x: px, y: py, z: pz, turn: (k % 2 ? 1 : -1) * 0.9, tip: 0.35, light: false, sun: false }); }
  }
}

/** A frame on a wall with a print in it, its back to the wall at z = 0 (faces +z before it is turned). */
export function framed(f: Fitting, x: number, y: number, z: number, turn: number, w: number, h: number, region: readonly [number, number, number, number], look: Look = P.oakEdge): void {
  f.room.at(x, y, z, turn);
  f.room.box(w + 0.05, h + 0.05, 0.026, look, { z: 0.013, edge: 0.004, light: false });
  f.room.add(new THREE.PlaneGeometry(w, h), { c: 0xffffff, gloss: 0.5 }, { z: 0.0268, region, light: false, sun: false });
}

/** A DESK'S TOP and legs: `long` along x, `deep` along z, measured from its middle. */
function table(f: Fitting, long: number, deep: number, top = 0.745): void {
  const { room } = f;
  room.box(long, 0.032, deep, P.oakEdge, { y: top - 0.0165, edge: 0.005 });
  room.sheet(long - 0.01, deep - 0.01, P.oak, Math.max(3, Math.round(long / 0.16)), Math.max(3, Math.round(deep / 0.16)), { y: top + 0.0004, tip: -Math.PI / 2, region: SHEET.wood });
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) room.box(0.045, top - 0.03, 0.045, P.steel, { x: s * (long / 2 - 0.06), y: (top - 0.03) / 2, z: t * (deep / 2 - 0.07), edge: 0.006 });
    room.box(0.04, 0.04, deep - 0.16, P.steel, { x: s * (long / 2 - 0.06), y: top - 0.055, edge: 0, light: false });
  }
}

/** THE DESKS IN THE MIDDLE: two and two, back to back, a felt screen between them. `x`, `z`: the middle of the four. */
export function middleDesks(f: Fitting, x: number, z: number): void {
  const { room, random } = f, long = 1.62, deep = 0.78;
  const screens = [SHEET.screenA, SHEET.screenC, SHEET.screenB, SHEET.screenA];
  let k = 0;
  for (const side of [1, -1]) for (const end of [-1, 1]) {
    // (each measured with its long way along the room's z; who sits there faces the middle)
    const cx = x + side * (deep / 2 + 0.012), cz = z + end * (long / 2 + 0.006), turn = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    from(f, cx, 0, cz, turn);
    table(f, long, deep);
    const skew = (random() - 0.5) * 0.2, out = (a: number, b: number): [number, number] => [cx + Math.cos(turn) * a + Math.sin(turn) * b, cz - Math.sin(turn) * a + Math.cos(turn) * b];
    // (from the desk's own measures to the room's: along its length, and toward the middle)
    const [mx, mz] = out(0.05, 0.2); monitor(f, mx, 0.745, mz, turn + skew * 0.6, 0.6, 0.345, screens[k]);
    const [kx, kz] = out(0.04, -0.12); keys(f, kx, 0.745, kz, turn + skew);
    const [px, pz] = out(-0.5 + random() * 0.08, -0.08); papers(f, px, 0.745, pz, turn + (random() - 0.5) * 0.6, k % 2 ? [SHEET.paperC, SHEET.paperA] : [SHEET.paperB]);
    if (k === 0) { const [ax, az] = out(0.56, 0.16); lamp(f, ax, 0.745, az, turn + 2.4, P.teal); }
    if (k === 1) { const [ax, az] = out(0.6, 0.1); smallPlant(f, ax, 0.745, az, 1.0, P.white); }
    if (k === 2) { const [ax, az] = out(0.52, 0.02); cup(f, ax, 0.745, az, 1.2, P.amber, true); }
    if (k === 3) { const [ax, az] = out(0.58, 0.16); lamp(f, ax, 0.745, az, turn + 2.5, P.dark); const [bx, bz] = out(0.45, -0.18); cup(f, bx, 0.745, bz, 4, P.white); }
    // under it: a drawer unit on wheels, and the cables down to the floor
    from(f, cx, 0, cz, turn);
    room.box(0.4, 0.52, 0.5, P.pale, { x: -0.52, y: 0.31, z: 0.08, edge: 0.008 });
    for (let d = 0; d < 3; d++) { room.box(0.385, 0.158, 0.012, P.pale, { x: -0.52, y: 0.14 + d * 0.17, z: -0.174, edge: 0, light: false }); room.box(0.12, 0.012, 0.014, P.steel, { x: -0.52, y: 0.2 + d * 0.17, z: -0.186, edge: 0, light: false }); }
    room.cable([[0.05, 0.86, 0.29], [0.08, 0.74, 0.37], [0.16, 0.5, 0.35], [0.24, 0.24, 0.36], [0.2, 0.02, 0.33]], 0.0055, P.cable);
    room.cable([[0.1, 0.75, 0.37], [0.2, 0.6, 0.36], [0.27, 0.26, 0.37], [0.22, 0.02, 0.34]], 0.0045, P.cable);
    k++;
  }
  // the felt between them, with notes pinned on it, and the box in the floor the cables go to
  room.at(x, 0, z);
  room.box(0.03, 0.42, long * 2 - 0.3, P.felt, { y: 0.96, edge: 0.008 });
  for (let n = 0; n < 7; n++) {
    const side = n % 2 ? 1 : -1;
    room.add(new THREE.PlaneGeometry(0.075, 0.075).rotateY((side * Math.PI) / 2), P.paper, { x: side * 0.0165, y: 1.02 + random() * 0.09, z: -1.3 + n * 0.42 + random() * 0.1, tip: (random() - 0.5) * 0.2, region: SHEET.note, light: false, sun: false });
  }
  room.box(0.34, 0.012, 0.34, P.brushed, { y: 0.006, z: 0.02, edge: 0.003, light: false });
  // chairs, as they were left
  chair(f, x + 1.33, z - 0.98, -Math.PI / 2 - 0.35);
  chair(f, x + 1.42, z + 0.62, -Math.PI / 2 + 0.9, P.seatTeal);
  chair(f, x - 1.28, z - 0.72, Math.PI / 2 + 0.2);
  chair(f, x - 1.5, z + 1.05, Math.PI / 2 - 0.75);
}

/** Where Mary's screen is: its middle and its size (metres). It faces -x. */
export interface ScreenSpot { readonly at: THREE.Vector3; readonly wide: number; readonly tall: number }

/** MARY'S DESK by the windows: her things on it. `x`, `z`: its middle; whoever is at it faces +x. */
export function marysDesk(f: Fitting, x: number, z: number): ScreenSpot {
  const { room } = f, top = 0.745, turn = Math.PI / 2;
  from(f, x, 0, z, turn);
  table(f, 1.95, 0.86);
  // a drawer unit at her left, a shallow back panel
  room.box(0.42, 0.6, 0.56, P.deep, { x: 0.68, y: 0.35, z: 0.06, edge: 0.008 });
  for (let d = 0; d < 3; d++) { room.box(0.4, 0.18, 0.012, P.deep, { x: 0.68, y: 0.15 + d * 0.195, z: -0.226, edge: 0.004, light: false }); room.box(0.14, 0.012, 0.016, P.brass, { x: 0.68, y: 0.215 + d * 0.195, z: -0.24, edge: 0.003, light: false }); }
  room.box(1.7, 0.36, 0.016, P.steel, { y: 0.52, z: 0.37, edge: 0 });
  // THE SCREEN (what it shows is drawn by her terminal: ui/terminal.ts), its lower edge a little nearer her
  const wide = 0.74, tall = 0.44, sx = x + 0.2;
  const up = monitor(f, sx, top, z, turn, wide, tall, null);
  room.at(sx, up, z, turn);
  room.add(new THREE.PlaneGeometry(0.066, 0.066).rotateY(Math.PI), P.paper, { x: -(wide / 2 - 0.02), y: -tall / 2 + 0.005, z: -0.002, roll: 0.08, region: SHEET.note, light: false, sun: false });
  keys(f, x - 0.13, top, z, turn, 0.32);
  // HER OWN THINGS. The photograph of the two of them, on her left, turned to where she sits
  room.at(x + 0.12, top, z - 0.6, turn + 0.42);
  room.box(0.185, 0.145, 0.014, P.walnut, { y: 0.075, tip: 0.16, edge: 0.004 });
  room.add(new THREE.PlaneGeometry(0.155, 0.116).rotateY(Math.PI), { c: 0xffffff, gloss: 0.7 }, { y: 0.075, z: -0.0076, tip: 0.16, region: SHEET.photo, light: false, sun: false });
  room.box(0.03, 0.12, 0.006, P.walnut, { y: 0.058, z: 0.04, tip: -0.3, edge: 0, light: false });
  // the card of ten boxes, nine of them crossed, leaning on the foot of the screen's right side
  room.at(x + 0.16, top, z + 0.57, turn - 0.28);
  room.add(new THREE.PlaneGeometry(0.2, 0.075).rotateY(Math.PI), P.paper, { y: 0.04, tip: 0.3, region: SHEET.days, light: false });
  room.box(0.2, 0.075, 0.002, P.cream, { y: 0.0395, z: 0.0022, tip: 0.3, edge: 0, light: false, sun: false });
  // a pot of pens, a succulent, books with a small torch on them, a lamp, papers
  room.at(x + 0.3, top, z + 0.84);
  room.turned([[0, 0], [0.038, 0], [0.04, 0.004], [0.04, 0.1], [0.036, 0.1], [0.036, 0.01]], P.teal, { sides: 14, light: false });
  for (let k = 0; k < 5; k++) room.add(new THREE.CylinderGeometry(0.0038, 0.0038, 0.15, 5), [P.amber, P.dark, P.red, P.white, P.brass][k], { x: Math.sin(k * 2.4) * 0.018, y: 0.09, z: Math.cos(k * 2.4) * 0.018, tip: Math.cos(k * 2.4) * 0.2, roll: -Math.sin(k * 2.4) * 0.2, light: false });
  smallPlant(f, x + 0.25, top, z - 0.8, 0.85, P.clay);
  room.at(x - 0.02, top, z - 0.8, 0.12);
  [[0.24, 0.032, 0.17, P.deep], [0.22, 0.026, 0.16, P.cream], [0.2, 0.02, 0.15, P.clay]].reduce((y, [w, h, d, look], k) => { room.box(w as number, h as number, d as number, look as Look, { y: y + (h as number) / 2, turn: k * 0.16 - 0.1, edge: 0.003, light: false }); return y + (h as number); }, 0);
  papers(f, x - 0.18, top, z + 0.62, turn + 0.35, [SHEET.paperC, SHEET.paperB]);
  // the cables, behind and down to the sill
  room.at(x, 0, z, turn);
  room.cable([[0.02, 0.9, 0.3], [0.05, 0.75, 0.42], [0.12, 0.45, 0.46], [0.05, 0.2, 0.6], [0.1, 0.03, 0.8], [0.14, 0.02, 1.5]], 0.006, P.cable);
  room.cable([[-0.1, 0.75, 0.42], [-0.16, 0.42, 0.45], [-0.05, 0.12, 0.62], [0.06, 0.02, 0.95], [0.1, 0.02, 1.5]], 0.0048, P.cable);
  // her chair, pushed back and turned aside, a jacket over it
  const cx = x - 1.22, cz = z + 1.02, ct = 2.25;
  chair(f, cx, cz, ct, P.seatTeal);
  room.at(cx, 0, cz, ct);
  room.box(0.53, 0.44, 0.105, P.denim, { y: 0.87, z: -0.225, tip: -0.14, edge: 0.04 });
  room.box(0.57, 0.1, 0.125, P.denim, { y: 1.085, z: -0.255, tip: -0.14, edge: 0.042, light: false });
  room.box(0.26, 0.045, 0.15, P.denim, { y: 1.125, z: -0.255, tip: -0.2, edge: 0.018, light: false });
  for (const s of [-1, 1]) {
    room.box(0.1, 0.5, 0.115, P.denim, { x: s * 0.292, y: 0.86, z: -0.235, tip: -0.1, roll: s * 0.09, edge: 0.04, light: false });
    room.box(0.104, 0.045, 0.12, P.oakEdge, { x: s * 0.315, y: 0.615, z: -0.21, tip: -0.1, roll: s * 0.09, edge: 0.02, light: false });
  }
  return { at: new THREE.Vector3(sx, up, z), wide, tall };
}

/** THE COFFEE COUNTER along the south wall: cupboards, the machine, cups on a shelf. Returns the spot on the machine's tray, and how high the counter is. */
export function coffeeCounter(f: Fitting, x0: number, x1: number): { tray: THREE.Vector3; top: number } {
  const { room, glow, random } = f, long = x1 - x0, mid = (x0 + x1) / 2, back = ROOM.south, top = 0.925;
  from(f, mid, 0, back);
  // cupboards, a dark foot set back under them, the top over them
  room.box(long, 0.78, 0.6, P.deep, { y: 0.49, z: 0.3, edge: 0.004 });
  room.box(long - 0.04, 0.1, 0.54, P.dark, { y: 0.05, z: 0.27, edge: 0 });
  const doors = Math.round(long / 0.56);
  for (let k = 0; k < doors; k++) {
    const w = long / doors, dx = -long / 2 + w * (k + 0.5);
    room.box(w - 0.008, 0.765, 0.02, P.deep, { x: dx, y: 0.49, z: 0.609, edge: 0.005, light: false });
    room.cable([[dx + (k % 2 ? -1 : 1) * (w / 2 - 0.05), 0.82, 0.62], [dx + (k % 2 ? -1 : 1) * (w / 2 - 0.05), 0.815, 0.65], [dx + (k % 2 ? -1 : 1) * (w / 2 - 0.05), 0.655, 0.65], [dx + (k % 2 ? -1 : 1) * (w / 2 - 0.05), 0.65, 0.62]], 0.006, P.brass, { steps: 8 });
  }
  room.box(long + 0.03, 0.042, 0.665, P.oakEdge, { y: top - 0.0215, z: 0.333, edge: 0.005 });
  room.sheet(long + 0.02, 0.655, P.oak, Math.round(long / 0.16), 4, { y: top + 0.0004, z: 0.333, tip: -Math.PI / 2, region: SHEET.wood });
  // small glazed tiles behind it
  const tw = 0.105, rows = 5, cols = Math.floor((long + 0.02) / tw);
  for (let j = 0; j < rows; j++) for (let k = 0; k < cols; k++) {
    const shade = random();
    room.add(new THREE.PlaneGeometry(tw - 0.006, tw - 0.006), { c: shade > 0.8 ? 0x7fb9b2 : shade > 0.4 ? 0xa6d0c8 : 0xb9d9d1, gloss: 0.72 }, { x: -((cols - 1) * tw) / 2 + k * tw, y: top + 0.012 + tw * (j + 0.5), z: 0.012, light: false, sun: false });
  }
  room.box(cols * tw + 0.02, rows * tw + 0.02, 0.01, P.pale, { y: top + 0.01 + (rows * tw) / 2, z: 0.0055, edge: 0, light: false });
  // THE MACHINE: a steel body, its head over the tray, a glass for water behind, a small panel with its light
  const mx = x1 - 0.62, mz = back + 0.38;
  from(f, mx, top, mz);
  const shell: Look = { c: 0x39474b, gloss: 0.62 };
  room.box(0.3, 0.05, 0.42, P.dark, { y: 0.0255, z: 0.02, edge: 0.012 });
  room.box(0.296, 0.33, 0.2, shell, { y: 0.2, z: -0.09, edge: 0.016 });
  room.box(0.3, 0.115, 0.4, shell, { y: 0.375, z: 0.01, edge: 0.018 });
  for (const y of [0.3125, 0.436]) room.box(0.304, 0.011, 0.404, P.chrome, { y, z: 0.01, edge: 0.003, light: false });
  // (its sides: a steel plate let in, a row of slots over it)
  for (const s of [-1, 1]) {
    room.box(0.004, 0.17, 0.13, P.brushed, { x: s * 0.149, y: 0.165, z: -0.09, edge: 0.001, light: false });
    for (let k = 0; k < 7; k++) room.box(0.003, 0.006, 0.1, P.dark, { x: s * 0.1505, y: 0.352 + k * 0.0098, z: -0.085, edge: 0, light: false, sun: false });
  }
  room.box(0.22, 0.056, 0.006, P.dark, { y: 0.376, z: 0.2115, edge: 0.002, light: false });
  room.turned([[0, 0], [0.036, 0], [0.038, 0.01], [0.038, 0.046], [0, 0.046]], P.chrome, { y: 0.262, z: 0.115, light: false });
  for (const s of [-1, 1]) room.cable([[s * 0.006, 0.265, 0.115], [s * 0.013, 0.25, 0.118], [s * 0.014, 0.232, 0.118]], 0.0052, P.chrome, { steps: 3 });
  // (the tray her mug stands on, and the steam's pipe on its far side)
  room.box(0.21, 0.006, 0.175, P.chrome, { y: 0.0535, z: 0.125, edge: 0.002, light: false });
  for (let k = 0; k < 6; k++) room.box(0.19, 0.002, 0.008, P.dark, { y: 0.0575, z: 0.06 + k * 0.026, edge: 0, light: false, sun: false });
  room.cable([[0.152, 0.33, 0.1], [0.178, 0.31, 0.12], [0.18, 0.21, 0.135], [0.172, 0.14, 0.145]], 0.005, P.chrome, { steps: 8 });
  // (cups kept warm on its top, behind a low rail; the glass for its water at the back)
  room.cable([[-0.135, 0.442, -0.1], [-0.135, 0.466, 0.0], [-0.135, 0.466, 0.17], [0, 0.466, 0.19], [0.135, 0.466, 0.17], [0.135, 0.466, 0.0], [0.135, 0.442, -0.1]], 0.004, P.chrome, { steps: 16 });
  for (const [x, z, look] of [[-0.075, 0.1, P.white], [0.015, 0.115, P.white], [0.09, 0.06, P.mint]] as const) room.turned([[0, 0.045], [0.026, 0.05], [0.036, 0.045], [0.034, 0.002], [0.03, 0], [0.028, 0.004]].reverse() as [number, number][], look, { x, y: 0.442, z, sides: 12, light: false });
  room.box(0.2, 0.07, 0.12, { c: 0x9fc4cc, gloss: 0.9 }, { y: 0.475, z: -0.11, edge: 0.012, light: false });
  glow.add(new THREE.CircleGeometry(0.0085, 10), { c: 0x7dffe0, metal: true }, { x: 0.075, y: 0.376, z: 0.2152, light: false, sun: false });
  glow.add(new THREE.PlaneGeometry(0.07, 0.022), { c: 0x9fd9d0 }, { x: -0.03, y: 0.376, z: 0.2152, light: false, sun: false });
  // a kettle, a jar, a bowl of fruit, a folded cloth
  room.at(x0 + 1.62, top, back + 0.24, 0.5);
  room.turned([[0, 0], [0.075, 0], [0.082, 0.02], [0.074, 0.13], [0.05, 0.18], [0.02, 0.19], [0.012, 0.21], [0, 0.212]], P.white, { sides: 16 });
  room.cable([[0.03, 0.185, 0], [0.11, 0.2, 0], [0.125, 0.12, 0], [0.085, 0.05, 0]], 0.009, P.dark, { steps: 10 });
  room.cable([[-0.07, 0.09, 0], [-0.11, 0.13, 0], [-0.125, 0.165, 0]], 0.012, P.white, { steps: 5 });
  for (let k = 0; k < 2; k++) {
    room.at(x0 + 1.98 + k * 0.15, top, back + 0.17 + k * 0.03);
    room.turned([[0, 0], [0.05, 0], [0.054, 0.008], [0.054, 0.13], [0.046, 0.145], [0, 0.146]], k ? { c: 0x6d4527, gloss: 0.85 } : { c: 0xd9b98a, gloss: 0.85 }, { sides: 14 });
    room.turned([[0, 0.146], [0.05, 0.146], [0.05, 0.166], [0, 0.168]], P.oakEdge, { sides: 14, light: false });
  }
  room.at(x0 + 1.05, top, back + 0.36);
  room.turned([[0, 0], [0.06, 0], [0.07, 0.012], [0.15, 0.07], [0.146, 0.072], [0.07, 0.022], [0, 0.018]], P.stone, { sides: 18 });
  for (let k = 0; k < 6; k++) room.add(new THREE.SphereGeometry(0.038, 10, 7), k % 3 === 1 ? { c: 0x9db83c, gloss: 0.5 } : k % 3 ? { c: 0xd9772c, gloss: 0.3 } : { c: 0xc23a2a, gloss: 0.55 }, { x: k < 5 ? Math.sin(k * 1.256) * 0.066 : 0, y: k < 5 ? 0.06 : 0.108, z: k < 5 ? Math.cos(k * 1.256) * 0.066 : 0, light: false });
  // a small sink with its tap
  room.at(x0 + 0.5, top, back + 0.34);
  room.box(0.46, 0.005, 0.36, P.brushed, { y: 0.003, edge: 0.002, light: false, sun: false });
  room.box(0.4, 0.002, 0.3, { c: 0x555b60, gloss: 0.6, metal: true }, { y: 0.0062, edge: 0, light: false, sun: false });
  room.cable([[0, 0, -0.2], [0, 0.22, -0.2], [0, 0.29, -0.13], [0, 0.26, -0.055], [0, 0.22, -0.045]], 0.0105, P.chrome, { steps: 14, sides: 7 });
  // THE SHELF over it: cups, a plant that hangs, a small clock
  const sy = 1.66, sx0 = x0 + 0.1, sx1 = x0 + 2.3;
  room.at((sx0 + sx1) / 2, sy, back + 0.13);
  room.box(sx1 - sx0, 0.032, 0.25, P.oakEdge, { edge: 0.005 });
  for (const s of [-1, 1]) room.box(0.02, 0.11, 0.2, P.steel, { x: s * ((sx1 - sx0) / 2 - 0.2), y: -0.07, z: -0.02, edge: 0.004, light: false });
  smallPlant(f, sx0 + 0.16, sy + 0.016, back + 0.14, 1.15, P.white, 0.55);
  ([[0.5, P.white], [0.64, P.teal], [0.77, P.white], [0.91, P.clay], [1.2, P.white]] as const).forEach(([dx, look], k) => cup(f, sx0 + dx, sy + 0.016, back + 0.12 + (k % 2) * 0.03, 0.7 + k * 1.1, look));
  room.at(sx0 + 1.62, sy + 0.016, back + 0.13);
  for (let k = 0; k < 5; k++) room.turned([[0, 0], [0.07, 0], [0.105, 0.014], [0.104, 0.017], [0.068, 0.005], [0, 0.005]], P.white, { y: k * 0.0085, sides: 14, light: false });
  room.at(sx0 + 1.95, sy + 0.016, back + 0.13);
  room.turned([[0, 0], [0.045, 0], [0.05, 0.01], [0.05, 0.12], [0.03, 0.15], [0.03, 0.17], [0, 0.172]], { c: 0x9fc4cc, gloss: 0.9 }, { sides: 14, light: false });
  // a round clock on the wall past the shelf: sixteen minutes past eight
  room.at(x1 + 0.12, 2.28, back);
  room.add(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 24).rotateX(Math.PI / 2), P.steel, { z: 0.018, light: false });
  room.add(new THREE.CircleGeometry(0.155, 24), { c: 0xf6f3ea, gloss: 0.35 }, { z: 0.0362, light: false, sun: false });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; room.add(new THREE.PlaneGeometry(0.007, k % 3 ? 0.015 : 0.028), P.dark, { x: Math.sin(a) * 0.134, y: Math.cos(a) * 0.134, z: 0.037, roll: -a, light: false, sun: false }); }
  for (const [turn, long, wide] of [[(8 + 16 / 60) / 12, 0.082, 0.012], [16 / 60, 0.122, 0.007]]) { const a = turn * Math.PI * 2; room.add(new THREE.PlaneGeometry(wide, long), P.dark, { x: Math.sin(a) * long * 0.42, y: Math.cos(a) * long * 0.42, z: 0.0385, roll: -a, light: false, sun: false }); }
  // the tall fridge at its west end, a note and a leaf print held on its door
  from(f, x0 - 0.4, 0, back);
  room.box(0.7, 2.02, 0.64, P.pale, { y: 1.03, z: 0.33, edge: 0.012 });
  room.box(0.695, 0.006, 0.01, P.dark, { y: 0.72, z: 0.652, edge: 0, light: false });
  for (const [y, h] of [[1.05, 0.42], [0.52, 0.26]]) room.box(0.018, h, 0.03, P.brushed, { x: 0.27, y, z: 0.672, edge: 0.005, light: false });
  room.add(new THREE.PlaneGeometry(0.1, 0.1), P.paper, { x: -0.1, y: 1.5, z: 0.6515, roll: 0.06, region: SHEET.note, light: false, sun: false });
  room.add(new THREE.PlaneGeometry(0.16, 0.21), P.paper, { x: 0.08, y: 1.36, z: 0.6515, roll: -0.03, region: SHEET.paperB, light: false, sun: false });
  return { tray: new THREE.Vector3(mx, top + 0.0588, mz + 0.118), top };
}

/** SHELVES of boxes, cases and books against the south wall. */
export function shelves(f: Fitting, x0: number, x1: number): void {
  const { room, random } = f, long = x1 - x0, back = ROOM.south, deep = 0.36, tall = 1.96, rows = 5;
  from(f, (x0 + x1) / 2, 0, back + deep / 2 + 0.01);
  for (const s of [-1, 0, 1]) for (const t of [-1, 1]) room.box(0.03, tall, 0.03, P.steel, { x: s * (long / 2 - 0.015), y: tall / 2, z: t * (deep / 2 - 0.015), edge: 0 });
  for (let r = 0; r < rows; r++) room.box(long, 0.026, deep, P.oakEdge, { y: 0.12 + r * 0.45, edge: 0.004 });
  const at = (r: number): number => 0.133 + r * 0.45;
  const boxOn = (dx: number, r: number, w: number, h: number, d: number, look: Look, label = false): void => {
    room.box(w, h, d, look, { x: dx, y: at(r) + h / 2, z: (random() - 0.5) * 0.04, turn: (random() - 0.5) * 0.08, edge: 0.007 });
    if (label) room.add(new THREE.PlaneGeometry(0.13, 0.034), P.paper, { x: dx, y: at(r) + h * 0.62, z: d / 2 + 0.022, region: SHEET.label, light: false, sun: false });
  };
  boxOn(-0.95, 0, 0.44, 0.31, 0.3, P.cream, true); boxOn(-0.46, 0, 0.4, 0.31, 0.3, P.cream, true); boxOn(0.32, 0, 0.55, 0.26, 0.3, P.steel); boxOn(0.92, 0, 0.42, 0.33, 0.3, P.cream, true);
  boxOn(-0.9, 1, 0.5, 0.22, 0.28, P.teal); boxOn(-0.33, 1, 0.34, 0.28, 0.28, P.cream, true); boxOn(0.98, 1, 0.34, 0.16, 0.26, P.amber);
  for (const [dx, r, w, h, region] of [[0.44, 1, 0.66, 0.24, SHEET.spines], [-0.62, 2, 1.1, 0.27, SHEET.spines], [0.72, 2, 0.8, 0.25, SHEET.spinesB], [-0.76, 3, 0.7, 0.24, SHEET.spinesB], [0.86, 3, 0.62, 0.27, SHEET.spines]] as const) {
    room.box(w, h, 0.2, P.dark, { x: dx, y: at(r) + h / 2, z: -0.02, edge: 0, sun: false });
    room.add(new THREE.PlaneGeometry(w, h), { c: 0xffffff, gloss: 0.2 }, { x: dx, y: at(r) + h / 2, z: 0.0825, region, light: false, sun: false });
  }
  const cx = (x0 + x1) / 2, cz = back + deep / 2 + 0.01;
  smallPlant(f, cx + 0.18, at(3), cz, 1.2, P.clay);
  smallPlant(f, cx - 0.98, at(4), cz + 0.02, 1.5, P.white, 0.7);
  bladePlant(f, cx + 0.95, at(4), cz, 0.72, P.stone, 8);
  room.at(cx, 0, cz);
  room.box(0.52, 0.3, 0.3, P.steel, { x: -0.1, y: at(4) + 0.15, edge: 0.012 });
  for (const s of [-1, 1]) room.box(0.05, 0.05, 0.02, P.brushed, { x: -0.1 + s * 0.16, y: at(4) + 0.18, z: 0.158, edge: 0.004, light: false });
}

/** THE LOW CABINET under the wall display, and what stands on it. */
export function lowCabinet(f: Fitting, x0: number, x1: number): void {
  const { room } = f, long = x1 - x0, back = ROOM.north, mid = (x0 + x1) / 2;
  // (measured facing out from the north wall: its x runs the other way along the room)
  from(f, mid, 0, back, Math.PI);
  room.box(long, 0.5, 0.42, P.oakEdge, { y: 0.35, z: 0.23, edge: 0.006 });
  for (const s of [-1, 1]) for (const z of [0.08, 0.38]) room.box(0.035, 0.1, 0.035, P.steel, { x: s * (long / 2 - 0.12), y: 0.05, z, edge: 0 });
  const doors = 6, w = long / doors;
  for (let k = 0; k < doors; k++) { room.box(w - 0.008, 0.48, 0.016, P.oakEdge, { x: -long / 2 + w * (k + 0.5), y: 0.35, z: 0.447, edge: 0.004, light: false }); room.box(0.012, 0.1, 0.014, P.steel, { x: -long / 2 + w * (k + (k % 2 ? 0.1 : 0.9)), y: 0.45, z: 0.46, edge: 0, light: false }); }
  // field radios in their charger, a case, books, a dish of stones
  room.box(0.46, 0.06, 0.16, P.dark, { x: -1.0, y: 0.63, z: 0.22, edge: 0.01 });
  for (let k = 0; k < 4; k++) { room.box(0.062, 0.15, 0.036, k === 2 ? P.amber : P.steel, { x: -1.165 + k * 0.11, y: 0.73, z: 0.22, edge: 0.008, light: false }); room.cable([[-1.185 + k * 0.11, 0.8, 0.22], [-1.185 + k * 0.11, 0.93, 0.22]], 0.005, P.dark, { steps: 2 }); }
  for (let k = 0; k < 4; k++) if (k !== 2) f.glow.add(new THREE.CircleGeometry(0.005, 8), { c: k === 1 ? 0xffb347 : 0x5ee8c8 }, { x: -1.165 + k * 0.11, y: 0.785, z: 0.2387, light: false, sun: false });
  room.box(0.52, 0.17, 0.32, P.amber, { x: 0.95, y: 0.686, z: 0.22, turn: 0.12, edge: 0.02 });
  room.cable([[0.85, 0.74, 0.385], [0.86, 0.75, 0.43], [1.0, 0.75, 0.42], [1.01, 0.74, 0.37]], 0.009, P.dark);
  room.box(0.4, 0.13, 0.19, P.dark, { x: 0.18, y: 0.665, z: 0.18, edge: 0, light: false });
  room.add(new THREE.PlaneGeometry(0.4, 0.13), { c: 0xffffff, gloss: 0.2 }, { x: 0.18, y: 0.666, z: 0.2765, region: SHEET.spinesB, light: false, sun: false });
  smallPlant(f, mid + 0.45, 0.6, back - 0.22, 1.35, P.stone);
}

/** THE PLANNING TABLE near the door: round, a drawing spread on it, stools round it, a lamp hanging over it. */
export function planningTable(f: Fitting, x: number, z: number): void {
  const { room, glow } = f;
  from(f, x, 0, z);
  room.turned([[0, 0.713], [0.66, 0.713], [0.672, 0.72], [0.672, 0.738], [0.664, 0.745], [0, 0.745]], P.oakEdge, { sides: 32 });
  room.add(new THREE.CircleGeometry(0.66, 32).rotateX(-Math.PI / 2), P.oak, { y: 0.7455, region: SHEET.wood, light: false, sun: false });
  room.turned([[0, 0], [0.3, 0], [0.31, 0.015], [0.05, 0.05], [0.04, 0.7], [0, 0.7]], P.steel, { sides: 16 });
  room.add(new THREE.PlaneGeometry(0.66, 0.45).rotateX(-Math.PI / 2), P.paper, { x: -0.05, y: 0.7475, z: 0.02, turn: 0.32, region: SHEET.plan, light: false, sun: false });
  room.add(new THREE.CylinderGeometry(0.03, 0.03, 0.52, 10).rotateZ(Math.PI / 2), P.white, { x: 0.12, y: 0.776, z: 0.36, turn: 0.5, light: false });
  room.add(new THREE.CylinderGeometry(0.018, 0.018, 0.045, 8), P.amber, { x: 0.33, y: 0.768, z: -0.1, light: false });
  cup(f, x - 0.42, 0.745, z - 0.26, 0.4, P.teal, true);
  for (const [a, r] of [[0.7, 0.95], [2.9, 1.02], [4.7, 0.92]]) {
    from(f, x + Math.sin(a) * r, 0, z + Math.cos(a) * r, a);
    room.turned([[0, 0.43], [0.17, 0.43], [0.18, 0.44], [0.18, 0.465], [0.165, 0.478], [0, 0.48]], P.seatTeal, { sides: 16 });
    for (let k = 0; k < 4; k++) { const b = k * 1.571 + 0.785; room.cable([[Math.sin(b) * 0.13, 0.43, Math.cos(b) * 0.13], [Math.sin(b) * 0.19, 0, Math.cos(b) * 0.19]], 0.011, P.oakEdge, { steps: 1, sides: 6, sun: true }); }
  }
  from(f, x, 0, z);
  room.cable([[0, ROOM.ceiling, 0], [0, 2.32, 0]], 0.004, P.cable, { steps: 1, sides: 4 });
  room.turned([[0.02, 2.33], [0.05, 2.32], [0.19, 2.2], [0.23, 2.1], [0.225, 2.1], [0.18, 2.19], [0.03, 2.3]], P.deep, { sides: 24, light: false });
  glow.add(new THREE.SphereGeometry(0.045, 10, 8), { c: 0xffe9c0 }, { y: 2.16, light: false, sun: false });
}

/** BY THE DOOR: lockers in the corner, coats on hooks, a red extinguisher. */
export function byTheDoor(f: Fitting): void {
  const { room } = f;
  from(f, ROOM.west, 0, -4.42, Math.PI / 2);
  for (let k = 0; k < 4; k++) {
    const x = -0.72 + k * 0.48;
    room.box(0.472, 1.86, 0.44, P.pale, { x, y: 0.98, z: 0.23, edge: 0.006 });
    room.box(0.45, 1.8, 0.014, k === 1 ? P.teal : P.mint, { x, y: 0.98, z: 0.457, edge: 0.005, light: false });
    for (let v = 0; v < 4; v++) room.box(0.2, 0.01, 0.006, P.deep, { x, y: 1.62 + v * 0.045, z: 0.465, edge: 0, light: false, sun: false });
    room.box(0.02, 0.09, 0.02, P.brushed, { x: x + 0.17, y: 1.08, z: 0.473, edge: 0.004, light: false });
    room.add(new THREE.PlaneGeometry(0.12, 0.03), P.paper, { x, y: 1.5, z: 0.4645, region: SHEET.label, light: false, sun: false });
  }
  room.box(1.9, 0.05, 0.44, P.dark, { y: 0.025, z: 0.23, edge: 0 });
  room.box(0.4, 0.22, 0.3, P.cream, { x: -0.5, y: 2.02, z: 0.23, turn: 0.1, edge: 0.008 });
  // the hooks and coats, on the door's other side
  from(f, ROOM.west, 0, 0.72, Math.PI / 2);
  room.box(1.1, 0.09, 0.022, P.oakEdge, { y: 1.72, z: 0.011, edge: 0.004 });
  for (let k = 0; k < 5; k++) room.cable([[-0.42 + k * 0.21, 1.72, 0.02], [-0.42 + k * 0.21, 1.71, 0.075], [-0.42 + k * 0.21, 1.745, 0.09]], 0.007, P.brushed, { steps: 5 });
  for (const [x, w, long, look] of [[-0.42, 0.36, 0.82, P.deep], [0.0, 0.34, 0.74, P.seat], [0.42, 0.33, 0.66, P.clay]] as const) {
    room.add(bowed(w, long, -0.1, 0.045, 8, 6, 0.012), look, { x, y: 1.7 - long / 2, z: 0.07 });
    for (const s of [-1, 1]) room.cable([[x + s * w * 0.36, 1.6, 0.1], [x + s * w * 0.55, 1.42, 0.11], [x + s * w * 0.56, 1.12, 0.1]], 0.04, look, { sides: 6 });
  }
  from(f, ROOM.west, 0, -2.62, Math.PI / 2);
  room.turned([[0, 0.55], [0.062, 0.55], [0.068, 0.57], [0.068, 0.92], [0.05, 0.97], [0.02, 0.985], [0.02, 1.02], [0, 1.02]], P.red, { x: 0.28, z: 0.1, sides: 14, light: false });
  room.cable([[0.28, 1.0, 0.1], [0.34, 1.0, 0.13], [0.37, 0.88, 0.15], [0.35, 0.74, 0.16]], 0.009, P.dark);
}
