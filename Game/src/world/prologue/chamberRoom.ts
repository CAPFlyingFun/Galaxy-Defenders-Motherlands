// ============================================================================
// chamberRoom.ts -- THE CHAMBER'S STONE: every shape in the round room, made in code (chamber.ts runs it: its lights, its story).
//
// "A huge round chamber, the expedition round a central structure." It is old, and it was made with great care: Theo says of
// it "Room's too round. It's expensive." So, against the broken rock of the passage, everything here is CUT AND FITTED:
//
//   THE WALL       24 flat piers round it, a sunk panel of laid blocks between each two, a foot and a ledge running all the way
//                  round; over the ledge THE FRIEZE, a band of fitted tiles, a symbol cut in each. Here and there the face has
//                  come away.
//   THE DOME       the piers go on up it as ribs, sunk panels between, to a round boss over the column.
//   THE OPENINGS   the doorway he comes in by and, 130 degrees round, an arch: jambs of laid blocks, a great lintel. A stone slab
//                  waits in the doorway's lintel; another fills the arch.
//   THE STRUCTURE  a stepped round dais; the column (its own shader: columnStone.ts); three curved fins leaning in to a
//                  stone ring at its top, a channel of light round the ring's inside.
//   THE MECHANISM  a stone desk on the far side, three dials on its slope, each with one of the column's three symbols; the
//                  middle one is cracked right through, and so is the desk under it, light leaking out.
//   THE CAMP       the expedition's cases, a laptop, a work lamp on a tripod, its cable and battery.
//
// Each function adds to a `StonePile` (stoneKit.ts); chamber.ts turns the piles into a few things to draw.
// Units are metres; Y up; the floor is flat at y = 0. Angles are round from +Z toward +X, as everywhere in the game.
// ============================================================================

import * as THREE from 'three';
import { hash3, noise3 } from './rockNoise';
import { look, StonePile, type Look } from './stoneKit';

/** The chamber's size (metres). GAME TUNING. */
export const CHAMBER = {
  radius: 15,
  wallHeight: 6.5,
  domeHeight: 9,
  /** The doorway he comes in by: its clear half width and height. */
  door: { half: 1.25, height: 3.3 },
  /** The sealed arch, and how far round from the doorway it is (radians). */
  arch: { half: 2.3, height: 5.0, round: (130 * Math.PI) / 180 },
  /** The ledge beyond the arch: how far out it reaches past the wall (metres). */
  ledgeOut: 7.5,
  /** How thick the wall is at the arch (the arch's passage through it, metres). */
  wallThick: 1.0,
} as const;

/** One of the room's openings, and its own frame: `out` from the middle through it, `side` across it. */
export interface Opening {
  readonly angle: number;
  readonly half: number;
  readonly height: number;
  readonly outX: number; readonly outZ: number;
  readonly sideX: number; readonly sideZ: number;
  /** His room in its lane (half width, less his own size). */
  readonly lane: number;
}

/** Where the room is and what opens off it. */
export interface RoomPlan { readonly cx: number; readonly cz: number; readonly doorAngle: number; readonly door: Opening; readonly arch: Opening }

/** The frieze round the top of the wall: its height (bottom, top), and about how far apart its symbols are (metres). */
export const FRIEZE = { bottom: 5.93, top: 6.47, apart: 1.0 } as const;
/** The first fin's way from the doorway's (radians), the others a third of the way round from it each. */
export const FIRST_FIN = Math.PI / 3 + 0.35;

/** The room's cut stone, and the darker stone of the slabs. */
const CUT = [0.215, 0.196, 0.172] as const;
const PALE = [0.29, 0.268, 0.236] as const;
const DARK = [0.125, 0.12, 0.118] as const;
/** The structure's blue, for what glows with it. */
const BLUE = [0.16, 0.5, 1] as const;

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** (between two angles, the shorter way) */
const between = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** How many piers, and half of one's width (metres). */
const PIERS = 24;
const PIER_HALF = 0.36;
/** The wall from its foot up: height, how far the piers stand back from the smooth wall there, and the panels between. */
const RISE: readonly (readonly [number, number, number])[] = [
  [-0.1, -0.12, -0.12], [0.42, -0.12, -0.12], [0.5, -0.05, -0.05], [0.62, -0.05, 0.2], [1.3, -0.05, 0.2], [2.0, -0.05, 0.2], [2.7, -0.05, 0.2], [3.4, -0.05, 0.2],
  [4.1, -0.05, 0.2], [4.7, -0.05, 0.2], [5.18, -0.05, 0.2], [5.28, -0.05, -0.02], [5.42, -0.1, -0.04], [5.6, -0.17, -0.16], [5.78, -0.22, -0.2], [5.87, -0.22, -0.2],
  [5.9, 0, 0], [6.2, 0, 0], [6.5, 0, 0], [6.54, -0.18, -0.16], [6.7, -0.22, -0.2], [6.79, -0.22, -0.2], [6.85, -0.12, 0.1],
];
/** ...and on up the dome: how far up its curve (degrees), the ribs, the panels between (a level band across at each -0.1). */
const CURVE: readonly (readonly [number, number, number])[] = [
  [8, -0.12, 0.1], [14, -0.12, 0.1], [20, -0.12, 0.1], [20.8, -0.13, -0.1], [23.6, -0.13, -0.1], [24.4, -0.12, 0.1], [30, -0.12, 0.1], [36, -0.12, 0.1], [41, -0.12, 0.1],
  [41.8, -0.13, -0.1], [44.6, -0.13, -0.1], [45.4, -0.12, 0.1], [53, -0.12, 0.1], [61, -0.12, 0.1], [61.8, -0.13, -0.1], [65, -0.13, -0.1], [66, -0.12, 0.08], [74, -0.1, 0.06], [82.6, -0.08, 0],
];

/** THE WALL AND THE DOME, in one sheet round the room, the openings left out. */
export function wallAndDome(pile: StonePile, plan: RoomPlan): void {
  const { cx, cz, doorAngle } = plan, R = CHAMBER.radius, turn = (Math.PI * 2) / PIERS;
  // (the columns of the sheet: at each pier its middle, its two edges, and four across the panel; the doorway in the middle
  //  of a panel)
  const ways: { a: number; pier: boolean }[] = [], bay = turn * R;
  for (let k = 0; k < PIERS; k++) {
    const a0 = doorAngle + Math.PI + turn * (k + 0.5), at = (m: number, pier: boolean): void => { ways.push({ a: a0 + m / R, pier }); };
    // (no pier where an opening's frame stands)
    const taken = [plan.door, plan.arch].some((o) => Math.abs(between(a0, o.angle)) * R < o.half + 1.35);
    at(-PIER_HALF, !taken); at(PIER_HALF, !taken); at(PIER_HALF + 0.07, false);
    for (const f of [0.25, 0.5, 0.75]) at(PIER_HALF + 0.07 + (bay - 2 * PIER_HALF - 0.14) * f, false);
    at(bay - PIER_HALF - 0.07, false);
  }
  const rows: { r: number; y: number; up: number; pier: number; panel: number; run: number }[] = [];
  let run = 0;
  for (const [y, pier, panel] of RISE) rows.push({ r: R, y, up: 0, pier, panel, run: y });
  for (const [deg, pier, panel] of CURVE) {
    const el = (deg * Math.PI) / 180, last = rows[rows.length - 1], r = R * Math.cos(el), y = CHAMBER.wallHeight + CHAMBER.domeHeight * Math.sin(el);
    run = last.run + Math.hypot(r - last.r, y - last.y);
    // (which way "out" is there: square to the curve)
    const nx = Math.cos(el) / R, ny = Math.sin(el) / CHAMBER.domeHeight, l = Math.hypot(nx, ny);
    rows.push({ r, y, up: ny / l, pier, panel, run });
  }
  const gone = (a: number, y: number): number => {
    // (where the face has come away: a few ragged patches, none by the openings or in the frieze)
    if (y < 0.5 || (y > 5.1 && y < 7)) return 0;
    for (const o of [plan.door, plan.arch]) if (Math.abs(between(a, o.angle)) * R < o.half + 1.8 && y < o.height + 1.4) return 0;
    const m = a * R;
    return smooth(0.66, 0.74, 0.7 * noise3(m * 0.34, y * 0.42, 31) + 0.3 * noise3(m * 1.7, y * 1.7, 32));
  };
  pile.sheet(ways.length, rows.length - 1, (i, j, out, uv) => {
    const w = ways[i % ways.length], row = rows[j], a = w.a + (i === ways.length ? Math.PI * 2 : 0);
    const broken = gone(w.a, row.y), off = (w.pier ? row.pier : row.panel) + broken * (0.12 + 0.3 * noise3(a * R * 1.3, row.y * 1.3, 33));
    const flat = Math.sqrt(1 - row.up * row.up);
    out.set(cx + Math.sin(a) * (row.r + flat * off), row.y + row.up * off, cz + Math.cos(a) * (row.r + flat * off));
    uv.set(a * R, row.run);
  }, (x, y, z, o, u) => {
    const a = u / R, broken = gone(a, y), n = noise3(u * 0.3, y * 0.5, 41), d = Math.hypot(x - cx, z - cz);
    const t = 0.82 + 0.36 * n;
    for (let k = 0; k < 3; k++) o.tint[k] = CUT[k] * t * (1 - 0.35 * broken);
    // (light finds its way less into the sunk panels' tops and corners, and the foot)
    const sunk = y < 5.3 ? smooth(-0.04, 0.16, d - R) : 0;
    o.tint[3] = (0.62 + 0.38 * smooth(0, 1.2, y)) * (1 - sunk * 0.3 * smooth(3.6, 5.2, y)) * (1 - 0.25 * broken) * (y > 5.1 && y < 5.95 ? 0.75 : 1);
    o.info[0] = 0.62 + 0.38 * broken; o.info[2] = 1 - broken; o.info[3] = 0;
    // (damp has run down it)
    o.info[1] = 0.55 * smooth(0.6, 0.76, noise3(u * 0.45, y * 0.07, 43)) * (y > 7 ? 0.5 : 1);
  }, {
    flip: true,
    skip: (i, j) => {
      const a = (ways[i].a + (i + 1 < ways.length ? ways[i + 1].a : ways[0].a + Math.PI * 2)) / 2, y = (rows[j].y + rows[j + 1].y) / 2;
      return [plan.door, plan.arch].some((o) => Math.abs(between(a, o.angle)) * R < o.half + 0.44 && y < o.height + 0.3);
    },
  });
  // THE BOSS over the column: a stepped round stone closing the dome
  const top = rows[rows.length - 1], y = top.y;
  pile.turned(cx, cz, [[0.02, y - 0.62], [0.7, y - 0.6], [0.78, y - 0.5], [0.8, y - 0.3], [1.3, y - 0.26], [1.36, y - 0.16], [1.38, y + 0.02], [2.4, y + 0.06]], 40, (_x, yy, _z, o) => {
    for (let k = 0; k < 3; k++) o.tint[k] = PALE[k];
    o.tint[3] = yy < y - 0.4 ? 1 : 0.7; o.info[0] = 0.6; o.info[1] = 0; o.info[2] = 0; o.info[3] = 0;
  });
}

/** Set a block in an opening's own frame: `lat` across it, `y` up, `along` out from the room's middle. */
function inFrame(plan: RoomPlan, o: Opening, lat: number, y: number, along: number, tilt = 0): THREE.Matrix4 {
  const m = new THREE.Matrix4().makeRotationY(o.angle);
  if (tilt) m.multiply(new THREE.Matrix4().makeRotationZ(tilt));
  return m.setPosition(plan.cx + o.outX * along + o.sideX * lat, y, plan.cz + o.outZ * along + o.sideZ * lat);
}

/** AN OPENING'S FRAME: jambs of laid blocks, a great lintel standing out into the room, a worn sill. */
export function frame(pile: StonePile, plan: RoomPlan, o: Opening, deep: number): void {
  const R = CHAMBER.radius, wide = 0.95, h = o.height, courses = Math.round(h / 0.86), each = h / courses;
  const stone = (seed: number): Look => { const t = 0.85 + 0.3 * hash3(seed, 3, 51); return look([PALE[0] * t, PALE[1] * t, PALE[2] * t], 0.62); };
  for (const side of [-1, 1]) for (let k = 0; k < courses; k++) {
    const seed = Math.round(o.half * 100) + k * 2 + (side > 0 ? 1 : 0), slip = (hash3(seed, 1, 51) - 0.5) * 0.045, w = wide + (k % 2 ? 0.16 : 0);
    pile.block(w, each - 0.006, deep, inFrame(plan, o, side * (o.half + w / 2 + slip * 0.4), each * (k + 0.5), R + slip), stone(seed), 0.03);
  }
  // (the lintel in three great pieces, the middle one the biggest, a ledge along its top)
  const span = o.half * 2 + wide * 2 + 0.5, mid = o.half * 1.15;
  pile.block(mid * 2, 0.92, deep + 0.24, inFrame(plan, o, 0, h + 0.46, R - 0.06), stone(71), 0.05);
  for (const side of [-1, 1]) pile.block(span / 2 - mid - 0.008, 0.88, deep + 0.12, inFrame(plan, o, side * (mid + (span / 2 - mid) / 2 + 0.004), h + 0.44, R - 0.02), stone(73 + side), 0.045);
  pile.block(span + 0.24, 0.2, deep + 0.42, inFrame(plan, o, 0, h + 1.02, R - 0.1), stone(77), 0.05);
  pile.block(o.half * 2 - 0.01, 0.12, deep * 0.94, inFrame(plan, o, 0, -0.035, R), look([PALE[0] * 0.8, PALE[1] * 0.8, PALE[2] * 0.8], 0.75, 0.35), 0.02);
}

/** THE DOORWAY'S ROCK, round the crack's own shape, so no gap shows round the crack's end. */
export function doorRock(pile: StonePile, plan: RoomPlan, at: { x: number; z: number }, crack: { half: number; height: number }): void {
  const shape = new THREE.Shape(), W = plan.door.half + 0.6, H = plan.door.height + 0.6;
  shape.moveTo(-W, -0.3); shape.lineTo(W, -0.3); shape.lineTo(W, H); shape.lineTo(-W, H); shape.closePath();
  const hole = new THREE.Path();
  for (let k = 0; k <= 16; k++) {
    const th = (Math.PI * k) / 16, c = Math.cos(th), s = Math.sin(th);
    const x = (Math.sign(c) || 1) * crack.half * 0.98 * Math.pow(Math.abs(c), 2 / 3), y = crack.height * 0.98 * Math.pow(Math.abs(s), 2 / 3);
    if (k === 0) hole.moveTo(x, y); else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);
  const face = new THREE.ShapeGeometry(shape).toNonIndexed(), pos = face.attributes.position, m = new THREE.Matrix4().makeRotationY(plan.door.angle + Math.PI).setPosition(at.x, 0, at.z);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], rock = look([0.17, 0.152, 0.134], 1, 0.1, 0, 0, 0.7);
  for (let i = 0; i < pos.count; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, i + k).applyMatrix4(m); pile.triangle(v[0], v[1], v[2], rock); }
  face.dispose();
}

/** THE STRUCTURE'S STONE: the stepped dais, three fins leaning in, the ring they hold up. */
export function structure(pile: StonePile, plan: RoomPlan): void {
  const { cx, cz } = plan, cut = look([CUT[0] * 0.95, CUT[1] * 0.95, CUT[2] * 0.98], 0.45, 0.05);
  pile.turned(cx, cz, [[2.78, -0.02], [2.78, 0.09], [2.74, 0.125], [2.5, 0.125], [2.48, 0.14], [2.48, 0.215], [2.44, 0.25], [0.9, 0.25]], 56, (x, y, z, o) => {
    const t = 0.9 + 0.25 * noise3(x * 1.2, y, z * 1.2);
    for (let k = 0; k < 3; k++) o.tint[k] = CUT[k] * 1.12 * t;
    o.tint[3] = Math.hypot(x - cx, z - cz) < 1.4 ? 0.6 : 1; o.info[0] = 0.6; o.info[1] = 0.1; o.info[2] = 0; o.info[3] = 0;
  });
  for (let f = 0; f < 3; f++) {
    const a = plan.doorAngle + FIRST_FIN + (f * 2 * Math.PI) / 3, ox = Math.sin(a), oz = Math.cos(a), sx = oz, sz = -ox, ROWS = 16;
    // (a curved blade: its foot far out and deep, sweeping in and up to the ring)
    pile.sheet(12, ROWS, (i, j, out, uv) => {
      const t = j / ROWS, y = 0.2 + 5.95 * t, mid = 2.18 - 0.72 * Math.pow(t, 1.7), deep = 0.52 * Math.pow(1 - t, 1.25) + 0.15, thick = 0.17 - 0.075 * t, b = 0.045;
      // (twelve points round it: a long oblong, its corners taken off, a shallow groove down each broad side)
      const ring = [[1, 0], [1, 1], [0.45, 1], [0.3, 0.72], [-0.3, 0.72], [-0.45, 1], [-1, 1], [-1, 0], [-1, -1], [-0.45, -1], [0, -0.72], [0.45, -1], [1, 0]][i];
      const corner = Math.abs(ring[0]) === 1 && Math.abs(ring[1]) === 1;
      const r = mid + ring[0] * (deep - (corner ? b : 0)), s = ring[1] * (corner ? thick - b * 0.3 : thick);
      out.set(cx + ox * r + sx * s, y, cz + oz * r + sz * s);
      uv.set(i * 0.2, y);
    }, cut, { wrap: true });
    // (its foot, standing down over the dais's steps to the floor)
    const m = new THREE.Matrix4().makeRotationY(a).setPosition(cx + ox * 2.17, 0.19, cz + oz * 2.17);
    pile.block(0.52, 0.44, 1.42, m, look([PALE[0], PALE[1], PALE[2]], 0.55), 0.04);
  }
  // THE RING, a channel of light round its inside
  pile.turned(cx, cz, [[1.72, 5.98], [1.76, 6.03], [1.76, 6.27], [1.7, 6.33], [1.36, 6.33], [1.3, 6.29], [1.3, 6.235], [1.33, 6.225], [1.33, 6.085], [1.3, 6.075], [1.3, 6.02], [1.36, 5.98], [1.72, 5.98]], 64, (x, y, z, o) => {
    const inside = Math.hypot(x - cx, z - cz) > 1.315 && Math.hypot(x - cx, z - cz) < 1.345 && y > 6.05 && y < 6.26;
    for (let k = 0; k < 3; k++) o.tint[k] = inside ? BLUE[k] : PALE[k] * 0.9;
    o.tint[3] = 1; o.info[0] = inside ? 0 : 0.5; o.info[1] = 0; o.info[2] = 0; o.info[3] = inside ? 0.5 : 0;
  });
}

/** What a dial needs to be drawn on (chamber.ts puts its symbol there): its middle, and the way its face looks and which way is up on it. */
export interface DialFace { readonly at: THREE.Vector3; readonly out: THREE.Vector3; readonly up: THREE.Vector3; readonly right: THREE.Vector3; readonly part: 'whole' | 'left' | 'right' }
/** How big a dial is across its symbol (half, metres). */
export const DIAL = 0.15;

/** THE MECHANISM: a stone desk, three dials on its slope, the middle one and the desk under it cracked through. `face`: the way it looks. */
export function mechanism(pile: StonePile, x: number, z: number, face: number): DialFace[] {
  const base = new THREE.Matrix4().makeRotationY(face).setPosition(x, 0, z), put = (lx: number, ly: number, lz: number, tilt = 0, roll = 0): THREE.Matrix4 =>
    base.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, 0, roll)).setPosition(lx, ly, lz));
  const cut = look(PALE, 0.5), dark = look(DARK, 0.6), leak = look(BLUE, 0, 0, 0, 0.5);
  const SLOPE = 0.55;
  pile.block(1.02, 0.14, 0.78, put(0, 0.07, 0), dark, 0.03);
  // (the stem, narrowing to a waist and out again)
  const p = new THREE.Vector3();
  pile.sheet(8, 6, (i, j, out) => {
    const t = j / 6, w = 0.36 - 0.1 * Math.sin(t * Math.PI), d = 0.26 - 0.07 * Math.sin(t * Math.PI), c = [[1, -0.8], [1, 0.8], [0.8, 1], [-0.8, 1], [-1, 0.8], [-1, -0.8], [-0.8, -1], [0.8, -1], [1, -0.8]][i];
    out.copy(p.set(c[0] * w, 0.12 + 0.74 * t, c[1] * d).applyMatrix4(base));
  }, look([CUT[0] * 1.15, CUT[1] * 1.15, CUT[2] * 1.15], 0.6), { wrap: true, flip: true });
  // (the desk: two halves a finger's width apart, the right one sunk a little; a raised rim)
  const desk = put(0, 1.0, 0, SLOPE), on = (lx: number, ly: number, lz: number, roll = 0): THREE.Matrix4 => desk.clone().multiply(new THREE.Matrix4().makeRotationZ(roll).setPosition(lx, ly, lz));
  pile.block(0.655, 0.13, 0.8, on(-0.336, 0, 0, 0.012), cut, 0.02);
  pile.block(0.655, 0.13, 0.8, on(0.342, -0.012, 0.006, -0.03), cut, 0.02);
  for (const s of [-1, 1]) pile.block(0.05, 0.05, 0.8, on(s * 0.636, 0.08 + (s > 0 ? -0.03 : 0.002), 0), dark, 0.012);
  for (const s of [-1, 1]) for (const e of [-1, 1]) pile.block(0.6, 0.05, 0.05, on(s * 0.33, 0.08 + (s > 0 ? -0.018 : 0), e * 0.372, s > 0 ? -0.03 : 0.012), dark, 0.012);
  pile.block(0.012, 0.1, 0.74, on(0.002, 0.008, 0), leak, 0);
  // (the crack goes on down the stem)
  const crack: [number, number][] = [[0.0, 0.92], [0.035, 0.8], [-0.02, 0.68], [0.03, 0.55], [0.008, 0.42], [0.05, 0.3]];
  for (let k = 0; k < crack.length - 1; k++) {
    const [x0, y0] = crack[k], [x1, y1] = crack[k + 1], thin = 0.009 * (1 - k / crack.length), at = (cx: number, cy: number): THREE.Vector3 => new THREE.Vector3(cx, cy, 0.26 - 0.07 * Math.sin(((cy - 0.12) / 0.74) * Math.PI) + 0.004).applyMatrix4(base);
    const a = at(x0 - thin, y0), b = at(x0 + thin, y0), c = at(x1 - thin * 0.8, y1), d = at(x1 + thin * 0.8, y1);
    pile.triangle(a, c, b, leak); pile.triangle(b, c, d, leak);
  }
  // THE DIALS: a stone wheel each, its rim cut with notches; the middle one in two halves, sprung apart
  const faces: DialFace[] = [], rim = look([PALE[0] * 1.08, PALE[1] * 1.08, PALE[2] * 1.05], 0.35);
  const wheel = (m: THREE.Matrix4, from: number, sweep: number, part: DialFace['part']): void => {
    const profile = [[DIAL + 0.03, -0.01], [DIAL + 0.03, 0.045], [DIAL + 0.018, 0.058], [DIAL + 0.004, 0.058], [DIAL, 0.048]] as const, n = Math.round((sweep / (Math.PI * 2)) * 36);
    pile.sheet(n, profile.length - 1, (i, j, out) => {
      const a = from + (i / n) * sweep, notch = i % 3 === 0 && j < 3 ? 0.007 : 0, r = profile[j][0] - notch;
      out.set(Math.sin(a) * r, profile[j][1], Math.cos(a) * r).applyMatrix4(m);
    }, rim, { wrap: part === 'whole' });
    faces.push({ at: new THREE.Vector3(0, 0.048, 0).applyMatrix4(m), out: new THREE.Vector3(0, 1, 0).transformDirection(m), up: new THREE.Vector3(0, 0, -1).transformDirection(m), right: new THREE.Vector3(1, 0, 0).transformDirection(m), part });
  };
  wheel(on(-0.4, 0.065, 0.01), 0, Math.PI * 2, 'whole');
  wheel(on(-0.016, 0.068, 0.012, 0.05), Math.PI, Math.PI, 'left');
  wheel(on(0.03, 0.05, -0.012, -0.13), 0, Math.PI, 'right');
  wheel(on(0.4, 0.045, 0.01, -0.03), 0, Math.PI * 2, 'whole');
  // (broken bits, on the desk and on the floor in front of it)
  for (let k = 0; k < 11; k++) {
    const c = (n: number): number => hash3(k, n, 71), d = 0.42 + 0.75 * c(1), s = (c(2) - 0.5) * 1.3, r = 0.02 + 0.05 * c(3) * c(3) + (k < 3 ? 0.03 : 0);
    p.set(s, r * 0.5, d).applyMatrix4(base);
    pile.lump(p.x, p.y, p.z, r, 0.75, (n) => hash3(k, n, 72), k % 3 ? cut : dark);
  }
  return faces;
}

/** THE CAMP: the expedition's things. Returns what stands in the way, as circles on the floor. */
export function camp(pile: StonePile, at: (round: number, r: number) => { x: number; z: number; angle: number }, plan: RoomPlan, lamp: { x: number; z: number }): { x: number; z: number; r: number }[] {
  const solid: { x: number; z: number; r: number }[] = [];
  const shell = look([0.1, 0.108, 0.115], 0, 0.35), edge = look([0.035, 0.037, 0.04], 0, 0.3), orange = look([0.62, 0.2, 0.035], 0, 0.3), metal = look([0.36, 0.37, 0.38], 0, 0.6), black = look([0.018, 0.019, 0.021], 0, 0.3), sand = look([0.27, 0.225, 0.15], 0.12, 0);
  // A FIELD CASE: a ribbed shell, a dark band where it opens, corner guards, catches, an orange stripe, a handle
  const box = (round: number, r: number, w: number, h: number, d: number, turn: number, stripe: boolean, lift = 0, paint: Look = shell): THREE.Matrix4 => {
    const p = at(round, r), m = new THREE.Matrix4().makeRotationY(p.angle + turn).setPosition(p.x, lift, p.z);
    const on = (x: number, y: number, z: number): THREE.Matrix4 => m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));
    pile.block(w, h * 0.62, d, on(0, h * 0.31, 0), paint, 0.018); pile.block(w, h * 0.35, d, on(0, h * 0.825, 0), paint, 0.022); pile.block(w - 0.015, h * 0.05, d - 0.015, on(0, h * 0.635, 0), black, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pile.block(0.05, h * 0.98, 0.05, on(sx * (w / 2 - 0.018), h * 0.5, sz * (d / 2 - 0.018)), edge, 0.008);
    for (const sx of [-0.28, 0.28]) pile.block(0.06, 0.09, 0.02, on(sx * w, h * 0.63, d / 2 + 0.006), metal, 0.006);
    if (stripe) pile.block(w * 0.62, 0.05, 0.012, on(0, h * 0.36, d / 2 + 0.002), orange, 0);
    pile.block(0.16, 0.025, 0.03, on(0, h * 0.82, d / 2 + 0.03), black, 0.008);
    if (!lift) solid.push({ x: p.x, z: p.z, r: Math.max(w, d) * 0.55 });
    return m;
  };
  const table = box(-0.62, 8.4, 0.95, 0.56, 0.62, 0.2, true);
  box(-0.665, 9.0, 0.62, 0.42, 0.5, -0.4, true);
  box(-0.575, 7.62, 0.56, 0.36, 0.44, 0.8, false, 0, sand);
  box(-0.668, 9.03, 0.44, 0.24, 0.34, -0.1, false, 0.42, sand);
  // THE LAPTOP on the first case, open toward the room's middle; a mug, a coil of rope beside it
  const on = (x: number, y: number, z: number, tilt = 0, turn = 0): THREE.Matrix4 => table.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ')).setPosition(x, 0.56 + y, z));
  pile.block(0.36, 0.018, 0.25, on(-0.12, 0.01, -0.02, 0, Math.PI), black, 0.004);
  pile.block(0.36, 0.012, 0.24, on(-0.12, 0.125, 0.135, Math.PI / 2 - 0.25, Math.PI), black, 0.004);
  pile.block(0.33, 0.002, 0.2, on(-0.12, 0.125, 0.126, Math.PI / 2 - 0.25, Math.PI), look([0.3, 0.62, 0.72], 0, 0, 0, 0.8), 0);
  { const m = on(0.26, 0, 0.1), q = new THREE.Vector3().setFromMatrixPosition(m); pile.turned(q.x, q.z, [[0.036, 0.56], [0.04, 0.655], [0.034, 0.655], [0.032, 0.6], [0.002, 0.6]], 12, orange); }
  // THE WORK LAMP: a tripod, a mast, a panel of light in a yellow guard
  const mid = new THREE.Vector3(lamp.x, 0, lamp.z), way = Math.atan2(plan.cx - lamp.x, plan.cz - lamp.z);
  for (let k = 0; k < 3; k++) {
    const a = way + 0.5 + (k * 2 * Math.PI) / 3, foot = new THREE.Vector3(lamp.x + Math.sin(a) * 0.42, 0.01, lamp.z + Math.cos(a) * 0.42), top = new THREE.Vector3(lamp.x, 0.98, lamp.z);
    pile.tube([foot, foot.clone().lerp(top, 0.5), top], () => 0.014, 6, black);
    pile.tube([foot.clone().lerp(top, 0.38), new THREE.Vector3(lamp.x, 0.42, lamp.z)], () => 0.007, 4, metal);
    pile.block(0.05, 0.02, 0.05, new THREE.Matrix4().makeTranslation(foot.x, 0.01, foot.z), black, 0.004);
  }
  pile.tube([mid.clone().setY(0.36), mid.clone().setY(1.2), mid.clone().setY(1.86)], (t) => (t < 0.6 ? 0.017 : 0.012), 8, metal);
  const head = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.06, way, 0, 'YXZ')).setPosition(lamp.x, 1.98, lamp.z), guard = look([0.66, 0.36, 0.03], 0, 0.3);
  const onHead = (x: number, y: number, z: number): THREE.Matrix4 => head.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));
  pile.block(0.44, 0.3, 0.09, onHead(0, 0, 0), black, 0.014);
  for (const s of [-1, 1]) { pile.block(0.48, 0.03, 0.13, onHead(0, s * 0.155, 0.01), guard, 0.008); pile.block(0.03, 0.33, 0.13, onHead(s * 0.232, 0, 0.01), guard, 0.008); }
  for (const s of [-1, 1]) pile.block(0.185, 0.23, 0.004, onHead(s * 0.1, 0, 0.047), look([1, 0.93, 0.8], 0, 0, 0, 1), 0);
  for (let k = 0; k < 6; k++) pile.block(0.4, 0.012, 0.03, onHead(0, -0.11 + k * 0.044, -0.056), edge, 0);
  solid.push({ x: lamp.x, z: lamp.z, r: 0.4 });
  // (its cable, lying where it fell, to the battery by the cases)
  const battery = at(-0.5, 9.2), cable: THREE.Vector3[] = [];
  for (let k = 0; k <= 12; k++) { const t = k / 12; cable.push(new THREE.Vector3(lamp.x + (battery.x - lamp.x) * t + 0.22 * Math.sin(t * 9), 0.012, lamp.z + (battery.z - lamp.z) * t + 0.2 * Math.sin(t * 6 + 1))); }
  pile.tube(cable, () => 0.009, 5, orange);
  pile.block(0.36, 0.26, 0.24, new THREE.Matrix4().makeRotationY(battery.angle + 0.4).setPosition(battery.x, 0.13, battery.z), guard, 0.02);
  pile.block(0.3, 0.02, 0.03, new THREE.Matrix4().makeRotationY(battery.angle + 0.4).setPosition(battery.x, 0.285, battery.z), black, 0.008);
  solid.push({ x: battery.x, z: battery.z, r: 0.22 });
  return solid;
}

/** What has come down over the years: broken stone along the foot of the wall, thick under the places where its face is gone. */
export function fallen(pile: StonePile, plan: RoomPlan): void {
  const R = CHAMBER.radius;
  for (let k = 0; k < 110; k++) {
    const c = (n: number): number => hash3(k, n, 81), a = c(1) * Math.PI * 2;
    if ([plan.door, plan.arch].some((o) => Math.abs(between(a, o.angle)) * R < o.half + 0.9)) continue;
    if (noise3(a * R * 0.34, 2, 31) < 0.42 + 0.3 * c(2)) continue;
    const r = 0.04 + 0.24 * Math.pow(c(3), 2.6), out = R - 0.14 - 0.75 * c(4) * c(4), x = plan.cx + Math.sin(a) * out, z = plan.cz + Math.cos(a) * out, t = 0.8 + 0.5 * c(5);
    if (r > 0.15 && c(6) > 0.4) {
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((c(7) - 0.5) * 0.8, c(8) * 6, (c(9) - 0.5) * 0.8)).setPosition(x, r * 0.7, z);
      pile.block(r * 2.4, r * 1.5, r * 1.7, m, look([CUT[0] * t, CUT[1] * t, CUT[2] * t], 0.8), 0.025);
    } else pile.lump(x, r * 0.35, z, r, 0.7, (n) => hash3(k, n, 82), look([CUT[0] * t, CUT[1] * t, CUT[2] * t], 1), r > 0.16);
  }
}

/**
 * A GREAT SLAB, standing on its own middle bottom at the origin, its face along +Z and -Z: two sunk fields one over the other, a line
 * of light let into it just over its foot (so, coming down in the dark, how much room is left under it is plain to see).
 */
export function slab(half: number, height: number, thick: number, lit: boolean): StonePile {
  const pile = new StonePile(), ROWS = Math.round(height / 0.17), t = thick / 2, b = 0.05;
  const sunk = (y: number): number => { const f = [[0.34, height * 0.5 - 0.1], [height * 0.5 + 0.1, height - 0.3]]; return f.some(([a, c]) => y > a && y < c) ? 1 : 0; };
  const heights: number[] = [0, 0.05];
  for (const y of [0.09, 0.094, 0.124, 0.128, 0.33, 0.37, height * 0.5 - 0.13, height * 0.5 - 0.09, height * 0.5 + 0.09, height * 0.5 + 0.13, height - 0.31, height - 0.27, height]) heights.push(y);
  for (let k = 1; k < ROWS; k++) { const y = (height * k) / ROWS; if (y > 0.2 && heights.every((q) => Math.abs(q - y) > 0.06)) heights.push(y); }
  heights.sort((p, q) => p - q);
  // (round it: down one face, round the edge, back along the other)
  const inX = half - 0.24, line: [number, number, number][] = [[-half, -t + b, 0], [-half, t - b, 0], [-half + b, t, 0], [-inX, t, 0], [-inX + 0.035, t, 1], [inX - 0.035, t, 1], [inX, t, 0], [half - b, t, 0], [half, t - b, 0], [half, -t + b, 0], [half - b, -t, 0], [inX, -t, 0], [inX - 0.035, -t, 1], [-inX + 0.035, -t, 1], [-inX, -t, 0], [-half + b, -t, 0], [-half, -t + b, 0]];
  pile.sheet(line.length - 1, heights.length - 1, (i, j, out, uv) => {
    const [x, z, field] = line[i], y = heights[j], deep = field * sunk(y) * 0.045, foot = j === 0 ? 0.05 : 0;
    out.set(x * (1 - foot / half), y, z - Math.sign(z) * (deep + foot));
    uv.set(x, y);
  }, (x, y, _z, o) => {
    const glow = lit && y > 0.092 && y < 0.126 && Math.abs(x) < half - 0.1, n = 0.85 + 0.3 * noise3(x * 1.3, y * 1.3, 5);
    for (let k = 0; k < 3; k++) o.tint[k] = glow ? BLUE[k] : DARK[k] * 1.35 * n;
    o.tint[3] = 1 - 0.3 * sunk(y); o.info[0] = glow ? 0 : 0.8; o.info[1] = 0.05; o.info[2] = 0; o.info[3] = glow ? 0.5 : 0;
  }, { wrap: true });
  const p = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z), h = half - 0.05, u = t - 0.05, under = look(DARK, 0.9);
  pile.triangle(p(-h, -u), p(h, -u), p(h, u), under); pile.triangle(p(-h, -u), p(h, u), p(-h, u), under);
  return pile;
}
