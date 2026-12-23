// ============================================================================
// abyss.ts -- BEYOND THE NEW ARCHWAY: THE LEDGE, AND AN ENORMOUS TUNNEL INTO THE DARK (the prologue's Scene 3).
//
// Joshua's opening demo, Scene 3: "close behind John as he walks out. Then the camera pulls back, and keeps pulling back, until
// his flashlight is one small dot over an enormous tunnel. Bridges cross it far below, with lights on them." So it has to
// stand being looked at from the ledge AND from a hundred metres out over the drop, looking back.
//
//   THE CLIFF       the rock the chamber is cut into: fine round the arch, coarser and coarser away from it (one sheet, its
//                   lines further apart the further they are), curving over at its top into the tunnel's vault.
//   THE LEDGE       a shelf of laid stone out from the arch, broken off at its end.
//   THE TUNNEL      190 m across, 170 deep: its far wall, great ribs up both sides and over the vault, galleries along them,
//                   bridges from side to side at different depths on tall piers, a floor lost in a blue glow.
//                   (What built it, and what the glow is, is not said anywhere, here either: Joshua, 2026-12-23.)
//   THE HAZE        what is far is paler, bluer and dimmer, by how far it is from the CAMERA (stoneMaterial.ts 'cliff'), so
//                   it holds from anywhere; three sheets of glowing mist hang in the deep.
//   THE TINY LIGHTS about a thousand, in ROWS (along a bridge, along a gallery), each a point. `lightsOut` puts them out a row at a
//                   time, the furthest row first.
//
// All of it three things to draw: the stone, the mist, the lights.
// ============================================================================

import * as THREE from 'three';
import { seeded } from '../../story/glyphs';
import { CAVE, CAVE_GLSL, measureScreen } from './caveLight';
import { beds, hash3, noise3, rock, type Bed } from './rockNoise';
import { look, StonePile, type Look } from './stoneKit';
import { placeLight, stoneMaterial, type PlaceLight } from './stoneMaterial';
import { stoneTiles } from './stoneTiles';

/** The enormous tunnel's size (metres): how far across to its far wall, how deep its floor, how high its vault, how far it is drawn each way. */
const ACROSS = 190;
const DEEP = 172;
const HIGH = 74;
const LONG = 560;
/** Where a camera may be out there, from the cliff: how far out, along it either way, the lowest and highest. */
export const ABYSS_OPEN = { out: 165, along: 300, low: -140, high: 52 } as const;

/** The ledge: how far it reaches out from the cliff, how wide (half), how thick at its end and at its root. */
export const LEDGE = { out: 7.1, half: 2.75, thick: 0.9, root: 3.4 } as const;
/** How far apart the great ribs stand along the tunnel, and the deepest they reach (metres). */
const RIBS_APART = 62;

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Lines from `-far` to `far` (or `from` to `to`), close together near nought and further and further apart: [reach, apart] steps. */
function lines(steps: readonly (readonly [number, number])[], low: number, high: number): number[] {
  const out = [0];
  for (const sign of [-1, 1]) {
    let at = 0;
    const end = sign < 0 ? -low : high;
    for (const [reach, apart] of steps) while (at < Math.min(reach, end) - 1e-6) { at = Math.min(end, at + apart); out.push(sign * at); }
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

/** A row of tiny lights: where each is, warm or cold. */
interface LightRow { readonly at: THREE.Vector3[]; readonly warm: boolean; readonly size: number }

export class Abyss {
  readonly group = new THREE.Group();
  /** The story's last shot: places that hold up (underground.ts `pullBack`). */
  readonly pullBack: { readonly from: THREE.Vector3; readonly to: THREE.Vector3; readonly look: THREE.Vector3; readonly lookTo: THREE.Vector3 };
  private readonly light: PlaceLight = placeLight();
  /** The air out there, the same from wherever it is seen (through the arch, from the ledge, from over the drop). */
  private readonly air = { uAirColour: { value: new THREE.Color() }, uAirDensity: { value: 0.0046 } };
  /** Where the glow of the deep reaches whoever stands on the ledge from (for a light on them). */
  readonly glowAt: THREE.Vector3;
  /** The tiny lights: how lit all of them are, how far the dark has come (0 none out .. 1 all out). */
  private readonly life = { value: new THREE.Vector2(1, 0) };
  private readonly mistLit = { value: 1 };
  private out: { t: number; seconds: number; done: () => void } | null = null;
  private lit = 1;
  private readonly disposables: { dispose(): void }[] = [];
  private readonly turn: number;

  /**
   * `origin` is where the arch's passage comes out through the cliff (on the floor), `out` the way out from it (across the
   * enormous tunnel), `side` across the arch.
   */
  constructor(private readonly origin: THREE.Vector3, private readonly outWay: THREE.Vector3, private readonly side: THREE.Vector3, arch: { half: number; height: number }) {
    this.turn = Math.atan2(outWay.x, outWay.z);
    const pile = new StonePile(), rows: LightRow[] = [];
    this.cliff(pile, arch);
    this.ledge(pile, arch);
    this.farSide(pile, rows);
    this.ribs(pile, rows);
    this.bridges(pile, rows);
    // ITS LIGHT: the chamber's, coming out through the arch onto the ledge
    this.light.uSecondAt.value.copy(this.at(-2.2, 0, 2.6));
    this.light.uSecondWay.value.copy(outWay).setY(-0.12).normalize();
    this.light.uSecondShape.value.set(Math.cos(1.25), Math.cos(0.5), 26, 1.1);
    // ...and the glow along the floor of the deep, on everything that faces it
    this.light.uLineFrom.value.copy(this.at(ACROSS * 0.5, -LONG, -DEEP + 8));
    this.light.uLineTo.value.copy(this.at(ACROSS * 0.5, LONG, -DEEP + 8));
    this.light.uLineShape.value.set(420, 0.9, 1);
    this.glowAt = this.at(LEDGE.out + 1.6, 0.8, 0.2);
    const stone = stoneMaterial('cliff', this.light, { air: this.air }), mesh = new THREE.Mesh(pile.build(), stone);
    mesh.name = 'abyss stone';
    this.group.add(mesh);
    this.disposables.push(stone, mesh.geometry);
    this.mist();
    this.lights(rows);
    this.pullBack = { from: this.at(10.5, 3.4, 2.3), to: this.at(92, 78, 30), look: this.at(LEDGE.out - 1.6, 0, 1.4), lookTo: this.at(16, -26, -34) };
    this.setLights(1);
  }

  /** A place out there in the tunnel's own terms: `a` metres out across it, `t` along it, `y` up. */
  private at(a: number, t: number, y: number, out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.origin.x + this.outWay.x * a + this.side.x * t, y, this.origin.z + this.outWay.z * a + this.side.z * t);
  }
  /** A block's place out there: its width along the tunnel, its depth across it. */
  private put(a: number, t: number, y: number, tilt = 0): THREE.Matrix4 {
    const m = new THREE.Matrix4().makeRotationY(this.turn);
    if (tilt) m.multiply(new THREE.Matrix4().makeRotationX(tilt));
    const p = this.at(a, t, y);
    return m.setPosition(p.x, p.y, p.z);
  }

  /** The vault: how far out from the cliff its roof has come at a height (the far side the same, mirrored). */
  private vault(y: number): number { const k = Math.max(0, (y - 26) / (HIGH - 26)); return k >= 1 ? ACROSS / 2 : (ACROSS / 2) * (1 - Math.sqrt(1 - k * k)); }

  /** THE CLIFF, the arch's hole through it left open. */
  private cliff(pile: StonePile, arch: { half: number; height: number }): void {
    const T = lines([[7, 0.85], [20, 1.9], [48, 4], [120, 10], [300, 26], [LONG, 44]], -LONG, LONG);
    const Y = lines([[7, 0.85], [18, 2], [46, 4.4], [200, 12]], -DEEP, HIGH), bed: Bed = { back: 0, id: 0 };
    const mid = (a: number[], i: number): number => (a[i] + a[i + 1]) / 2;
    pile.sheet(T.length - 1, Y.length - 1, (i, j, out, uv) => {
      const t = T[i], y = Y[j];
      // (flat round the arch, so the arch's frame lies on it; rougher the further from it)
      const off = Math.max(0, Math.abs(t) - arch.half - 2.2, -3.2 - y, y - arch.height - 2.4), rough = Math.min(1, off / 7);
      beds(t, y, 2.7, 21, bed);
      const near = 0.45 * rock(t * 0.8, y * 0.8, 31), broad = 5.5 * noise3(t * 0.045, y * 0.05, 7) + 2.2 * noise3(t * 0.16, y * 0.16, 9);
      this.at(0.1 + near * (0.15 + 0.85 * Math.min(1, off / 2)) + rough * (1.5 * (1 - bed.back) + broad * Math.min(1, off / 22)) + this.vault(y), t, y, out);
      uv.set(bed.id, bed.back);
    }, (_x, y, _z, o, id, back) => {
      const t = 0.75 + 0.5 * id;
      o.tint[0] = 0.165 * t; o.tint[1] = 0.153 * t; o.tint[2] = 0.142 * t; o.tint[3] = (0.6 + 0.4 * (1 - back)) * (y > -3 && y < 0 ? 0.7 : 1);
      o.info[0] = 1; o.info[1] = 0.12; o.info[2] = 0; o.info[3] = 0;
    }, { skip: (i, j) => Math.abs(mid(T, i)) < arch.half + 0.75 && mid(Y, j) > -0.2 && mid(Y, j) < arch.height + 0.55 });
  }

  /** THE LEDGE: laid stone, worn, broken off at its end; and the arch's own frame on the cliff's face. */
  private ledge(pile: StonePile, arch: { half: number; height: number }): void {
    const N = 16, M = 12, W = LEDGE.half, end = (t: number): number => LEDGE.out + 0.9 * noise3(t * 0.9 + 5, 1, 3) - 0.55 + 0.35 * noise3(t * 3.1, 2, 3);
    const edge = (a: number, side: number): number => W + 0.3 * noise3(a * 0.8, side * 3, 5) - 0.12;
    const spot = (i: number, j: number, out: THREE.Vector3): { t: number; a: number } => {
      const f = (i / N) * 2 - 1, far = j / M, t = f * edge(far * LEDGE.out, Math.sign(f)), a = -0.62 + (end(t) + 0.62) * far;
      this.at(a, t, 0, out);
      return { t, a };
    };
    const top: (x: number, y: number, z: number, o: Look) => void = (x, _y, z, o) => {
      const n = 0.85 + 0.3 * noise3(x * 1.4, 1, z * 1.4);
      o.tint[0] = 0.215 * n; o.tint[1] = 0.198 * n; o.tint[2] = 0.178 * n; o.tint[3] = 1; o.info[0] = 0.75; o.info[1] = 0.3; o.info[2] = 0.9; o.info[3] = 0;
    };
    // (its top: along it, then across: facing up)
    pile.sheet(N, M, (i, j, out, uv) => { const s = spot(i, j, out); out.y = -0.004 - 0.05 * noise3(s.t * 1.3, s.a * 1.3, 8) * smooth(0.6, 1.0, Math.max(Math.abs(s.t) / W, j / M)); uv.set(s.t * 1.0 + 40, s.a * 0.72 + 20); }, top, { flip: true });
    // (its edge and underside, thicker toward the cliff)
    const rim: [number, number][] = [];
    for (let j = 0; j <= M; j++) rim.push([0, j]);
    for (let i = 1; i <= N; i++) rim.push([i, M]);
    for (let j = M - 1; j >= 0; j--) rim.push([N, j]);
    pile.sheet(rim.length - 1, 4, (i, j, out) => {
      const [ri, rj] = rim[i], s = spot(ri, rj, out), k = j / 4, deep = LEDGE.thick + (LEDGE.root - LEDGE.thick) * Math.pow(1 - rj / M, 1.4);
      const inward = 1 - 0.55 * k * k - 0.1 * k * noise3(s.t * 1.7, s.a * 1.7 + j, 6);
      this.at(-0.62 + (s.a + 0.62) * (rj === M ? 1 - 0.3 * k * k - 0.12 * noise3(s.t * 2, j, 6) : 1), s.t * inward, 0, out);
      out.y = -0.004 - deep * k - (j ? 0.3 * noise3(s.t * 1.1, s.a * 1.1, 12 + j) * k : 0);
    }, (x, y, z, o) => { const n = 0.7 + 0.5 * rock(x, y, z); o.tint[0] = 0.18 * n; o.tint[1] = 0.165 * n; o.tint[2] = 0.15 * n; o.tint[3] = 0.85; o.info[0] = 1; o.info[1] = 0.1; o.info[2] = 0; o.info[3] = 0; }, { flip: true });
    // (stones left along its sides, most of them gone)
    for (let k = 0; k < 14; k++) {
      const c = (n: number): number => hash3(k, n, 131), s = k % 2 ? 1 : -1, a = 0.7 + Math.floor(k / 2) * 0.92;
      if (c(1) > 0.62 || a > LEDGE.out - 0.9) continue;
      pile.block(0.34 + 0.08 * c(2), 0.26 + 0.12 * c(3), 0.84, this.put(a, s * (W - 0.32), 0.12, (c(4) - 0.5) * 0.05), look([0.23, 0.212, 0.188], 0.8, 0.1), 0.035);
    }
    for (let k = 0; k < 16; k++) { const c = (n: number): number => hash3(k, n, 137), p = this.at(0.5 + c(1) * (LEDGE.out - 1.4), (c(2) < 0.5 ? -1 : 1) * (W - 0.5 - 0.5 * c(3) * c(3)), 0), r = 0.04 + 0.12 * c(4) * c(4); pile.lump(p.x, r * 0.35, p.z, r, 0.7, (n) => hash3(k, n, 138), look([0.2, 0.183, 0.163], 1)); }
    // THE ARCH'S PASSAGE through the wall, and its frame outside: jambs and a great lintel, worn
    const cut: Look = look([0.235, 0.218, 0.195], 0.7, 0.05), courses = 6, each = (arch.height + 0.1) / courses;
    for (const s of [-1, 1]) for (let k = 0; k < courses; k++) {
      const w = 1.15 + (k % 2 ? 0.3 : 0), slip = 0.05 * (hash3(k, s, 141) - 0.5);
      pile.block(w, each - 0.01, 1.5, this.put(-0.2 + slip, s * (arch.half + w / 2 - 0.02), each * (k + 0.5) - 0.03), cut, 0.045);
    }
    pile.block(arch.half * 2 + 3.6, 1.15, 1.75, this.put(-0.12, 0, arch.height + 0.6), cut, 0.07);
    pile.block(arch.half * 2 + 4.1, 0.32, 2.0, this.put(-0.06, 0, arch.height + 1.33), cut, 0.05);
    pile.block(arch.half * 2, 0.4, 1.7, this.put(-0.3, 0, arch.height + 0.18), cut, 0.02);
  }

  /** THE FAR WALL, curving over into the vault as the cliff does, and THE FLOOR of the deep. */
  private farSide(pile: StonePile, rows: LightRow[]): void {
    const T: number[] = [], Y = [-DEEP, -150, -132, -118, -112, -96, -80, -66, -60, -44, -30, -18, -12, 4, 20, 34, 40, 50, 60, 68, HIGH];
    for (let t = -LONG; t <= LONG; t += t > -200 && t < 200 ? 20 : 45) T.push(t);
    const shelf = (y: number): number => ([-118, -66, -18, 34].some((s) => y === s) ? 7 : 0);
    pile.sheet(T.length - 1, Y.length - 1, (i, j, out) => {
      const t = T[i], y = Y[j], n = 5 * noise3(t * 0.03, y * 0.03, 51) + 3 * noise3(t * 0.09, y * 0.09, 52);
      this.at(ACROSS - n - shelf(y) - this.vault(y), t, y, out);
    }, (x, y, z, o) => { const n = 0.8 + 0.4 * noise3(x * 0.06, y * 0.06, z * 0.06); o.tint[0] = 0.15 * n; o.tint[1] = 0.15 * n; o.tint[2] = 0.155 * n; o.tint[3] = 1; o.info[0] = 1; o.info[1] = 0; o.info[2] = 0; o.info[3] = 0; }, { flip: true });
    pile.sheet(8, 24, (i, j, out) => { this.at(-8 + ((ACROSS + 16) * i) / 8, -LONG + (2 * LONG * j) / 24, -DEEP + 3 * noise3(i * 1.3, j * 0.7, 53), out); }, look([0.1, 0.11, 0.13], 1, 0.2));
    // (and past both ends nothing but the haze: a sheet across, so far off that the haze is all there is of it)
    for (const s of [-1, 1]) pile.sheet(1, 1, (i, j, out) => { this.at(-20 + (ACROSS + 40) * i, s * LONG, -DEEP - 10 + (DEEP + HIGH + 30) * j, out); }, look([0.05, 0.05, 0.05], 0), { flip: s < 0 });
    // (lights along its galleries, in broken runs)
    const random = seeded(77);
    for (const y of [-118, -66, -18, 34]) for (let t = -340; t < 340; ) {
      const many = 5 + Math.floor(random() * 12), at: THREE.Vector3[] = [], apart = 4.6;
      for (let k = 0; k < many; k++) if (random() > 0.08) at.push(this.at(ACROSS - 13 - this.vault(y), t + k * apart, y + 2.2));
      if (random() < 0.62) rows.push({ at, warm: random() < 0.68, size: 0.5 });
      t += many * apart + 12 + random() * 55;
    }
  }

  /** THE GREAT RIBS: up the cliff, over the vault, down the far wall, one every RIBS_APART metres; lit windows up some of them. */
  private ribs(pile: StonePile, rows: LightRow[]): void {
    const random = seeded(2027), stone = look([0.175, 0.172, 0.172], 1);
    // (round the tunnel's own shape: down one side, over, down the other)
    const round: [number, number][] = [];
    for (const y of [-DEEP, -120, -60, -10, 26]) round.push([this.vault(y), y]);
    for (let k = 1; k < 16; k++) { const w = (k / 16) * Math.PI; round.push([ACROSS / 2 - (ACROSS / 2) * Math.cos(w), 26 + (HIGH - 26) * Math.sin(w)]); }
    for (const y of [26, -10, -60, -120, -DEEP]) round.push([ACROSS - this.vault(y), y]);
    for (let n = -7; n <= 7; n++) {
      const t0 = (n + 0.5) * RIBS_APART + 5, half = 4.6, deep = 9;
      if (Math.abs(t0) > LONG - 40) continue;
      const line = [[-half, -3], [-half, deep], [-half * 0.55, deep], [-half * 0.45, deep - 2], [half * 0.45, deep - 2], [half * 0.55, deep], [half, deep], [half, -3]];
      pile.sheet(line.length - 1, round.length - 1, (i, j, out) => {
        const [a, y] = round[j], p = round[Math.max(0, j - 1)], q = round[Math.min(round.length - 1, j + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        // (in from the wall, square to it)
        const ia = (q[1] - p[1]) / l, iy = -(q[0] - p[0]) / l;
        this.at(a + ia * line[i][1], t0 + line[i][0], y + iy * line[i][1], out);
      }, stone);
      for (const near of [true, false]) if (random() < 0.75) {
        const from = -105 + random() * 45, many = 5 + Math.floor(random() * 9), warm = random() < 0.5, at: THREE.Vector3[] = [];
        for (let k = 0; k < many; k++) at.push(this.at(near ? deep - 1.4 : ACROSS - deep + 1.4, t0, from + k * 6.5));
        rows.push({ at, warm, size: 0.55 });
      }
    }
  }

  /** THE BRIDGES: a deck on a long flat arch, a parapet each side, a pier into the deep, lamps along both edges, their light lying on the deck, a lit gate at each end. */
  private bridges(pile: StonePile, rows: LightRow[]): void {
    const spans = [
      { t: -31, y: -25, w: 5.2, pier: 0.44 }, { t: 30, y: -52, w: 4.4, pier: 0.6 }, { t: -92, y: -70, w: 6, pier: 0.38 }, { t: 108, y: -38, w: 5, pier: 0.5 },
      { t: 150, y: -96, w: 5, pier: 0.62 }, { t: -160, y: -34, w: 5.4, pier: 0.55 }, { t: -236, y: -88, w: 6, pier: 0.45 }, { t: 232, y: -60, w: 5.6, pier: 0.4 }, { t: -330, y: -52, w: 6, pier: 0.5 }, { t: 338, y: -84, w: 6, pier: 0.5 },
    ];
    const stone: [number, number, number] = [0.185, 0.18, 0.176], APART = 6.2;
    spans.forEach((b, n) => {
      const lamps = Math.floor((ACROSS - 2) / APART), to = lamps * APART, N = Math.abs(b.t) < 120 ? lamps * 2 : lamps;
      // (two sheets carried over from side to side: the deck between its parapets, a pool of light on it round each lamp; and what is
      //  under it, a long flat arch each side of its pier, dark)
      const half = b.w / 2, deck: [number, number][] = [[-half - 0.35, 1.05], [-half, 1.05], [-half, 0], [half, 0], [half, 1.05], [half + 0.35, 1.05]];
      const under = (k: number): [number, number][] => { const belly = 2 + 9 * Math.pow(Math.abs(((k * 2) % 1) * 2 - 1), 2.2); return [[half + 0.35, 1.05], [half + 0.35, -0.9], [half, -belly], [-half, -belly], [-half - 0.35, -0.9], [-half - 0.35, 1.05]]; };
      pile.sheet(5, N, (i, j, out) => { this.at(to * (j / N), b.t + deck[i][0], b.y + deck[i][1], out); }, (x, _y, z, o) => {
        const a = (x - this.origin.x) * this.outWay.x + (z - this.origin.z) * this.outWay.z;
        o.tint[0] = 0.62; o.tint[1] = 0.4; o.tint[2] = 0.2; o.tint[3] = 1; o.info[0] = 1; o.info[1] = 0.1; o.info[2] = 0;
        o.info[3] = 0.595 + 0.04 * Math.cos((a / APART) * Math.PI * 2);
      }, { flip: true });
      pile.sheet(5, N, (i, j, out) => { const [s, y] = under(j / N)[i]; this.at(to * (j / N), b.t + s, b.y + y, out); }, look(stone, 1, 0.1), { flip: true });
      // (its pier, stepping in as it rises)
      const at = to * b.pier, foot = -DEEP - 2, tall = b.y - 8 - foot;
      for (const [w, share, up] of [[2.3, 0.45, 0], [1.8, 0.4, 0.43], [1.4, 0.24, 0.8]] as const) pile.block(b.w * w, tall * share, b.w * w * 0.9, this.put(at, b.t, foot + tall * (up + share / 2)), look(stone, 1), 0.5);
      // (its gates: a block standing out of the wall, a lit doorway in it)
      for (const [a, s] of [[4, 1], [ACROSS - 5, -1]] as const) {
        const face = a + s * 7.5, w = b.w * 0.24;
        pile.block(b.w + 3.4, 9.5, 15, this.put(a, b.t, b.y + 2.6), look(stone, 0.9), 0.35);
        pile.sheet(1, 1, (i, j, out) => { this.at(face + s * 0.03, b.t + (i ? w : -w), b.y + 3.9 * j, out); }, look([0.62, 0.4, 0.2], 0, 0, 0, 0.93), { flip: s < 0 });
      }
      // (its lamps, a row each side)
      for (const s of [-1, 1]) {
        const at2: THREE.Vector3[] = [];
        for (let k = 1; k < lamps; k++) at2.push(this.at(k * APART, b.t + s * (b.w / 2 + 0.17), b.y + 1.9));
        rows.push({ at: at2, warm: n % 3 !== 1, size: 0.42 });
      }
    });
  }

  /** THE GLOW FAR BELOW: three sheets of mist, one over another, brightest along the tunnel's middle, drifting. */
  private mist(): void {
    const g = new THREE.PlaneGeometry(1, 1, 1, 1), parts: number[] = [], uv: number[] = [], index: number[] = [];
    g.dispose();
    [[-DEEP + 5, 1], [-128, 0.5], [-86, 0.22]].forEach(([y, strength], k) => {
      const c = [[2, -LONG], [ACROSS - 2, -LONG], [2, LONG], [ACROSS - 2, LONG]];
      c.forEach(([a, t], q) => { const p = this.at(a, t, y); parts.push(p.x, p.y, p.z, strength); uv.push(q % 2, t); });
      const i = k * 4; index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    });
    const geometry = new THREE.BufferGeometry(), four = new Float32Array(parts), pos = new Float32Array((four.length / 4) * 3), power = new Float32Array(four.length / 4);
    for (let i = 0; i < power.length; i++) { pos.set(four.subarray(i * 4, i * 4 + 3), i * 3); power[i] = four[i * 4 + 3]; }
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('power', new THREE.BufferAttribute(power, 1));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const material = new THREE.ShaderMaterial({
      name: 'mist', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { ...CAVE, ...this.air, uNoise: { value: stoneTiles().ground }, uLit: this.mistLit },
      vertexShader: /* glsl */ `
        attribute float power;
        varying vec3 vAt;
        varying vec3 vMist;
        void main() { vAt = position; vMist = vec3(uv, power); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNoise;
        uniform float uLit;
        varying vec3 vAt, vMist;
        ${CAVE_GLSL}
        void main() {
          float across = 1.0 - abs(vMist.x * 2.0 - 1.0);
          float n = texture2D(uNoise, vAt.xz * 0.0031 + vec2(uTime * 0.0016, 0.0) * (2.0 - vMist.z)).a * 0.65 + texture2D(uNoise, vAt.xz * 0.0083 - vec2(0.0, uTime * 0.0021)).a * 0.35;
          float a = smoothstep(0.0, 0.85, across) * smoothstep(0.12, 0.75, n + 0.25 * across) * smoothstep(${LONG.toFixed(1)}, 150.0, abs(vMist.y)) * vMist.z;
          // (seen at a slant there is more of it in the way; and it fades with distance as everything does)
          vec3 to = cameraPosition - vAt; float far = length(to);
          a *= mix(0.55, 1.0, 1.0 - abs(to.y / far)) * mix(0.35, 1.0, throughAir(far * 0.55));
          gl_FragColor = vec4(mix(vec3(0.02, 0.09, 0.27), vec3(0.12, 0.4, 0.72), across * across) * a * uLit * 0.4, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'abyss mist';
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.disposables.push(geometry, material);
  }

  /** THE TINY LIGHTS: every row in the order it will go out, the furthest first. */
  private lights(rows: LightRow[]): void {
    const far = (r: LightRow): number => r.at.reduce((s, p) => s + p.distanceTo(this.origin), 0) / Math.max(1, r.at.length);
    const sorted = rows.filter((r) => r.at.length).map((r) => ({ r, d: far(r) })).sort((a, b) => b.d - a.d), pos: number[] = [], own: number[] = [];
    sorted.forEach(({ r }, k) => r.at.forEach((p, i) => {
      pos.push(p.x, p.y, p.z);
      // (when it goes out, 0 first .. 1 last: all of a row nearly at once, a flick along it; warm or cold; how big)
      own.push((k + 0.35 * (i / r.at.length)) / sorted.length, r.warm ? 1 : 0, r.size * (0.8 + 0.5 * hash3(i, k, 151)), hash3(k, i, 152));
    }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('own', new THREE.Float32BufferAttribute(own, 4));
    const material = new THREE.ShaderMaterial({
      name: 'tiny lights', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...CAVE, ...this.air, uLife: this.life },
      vertexShader: /* glsl */ `
        attribute vec4 own;
        uniform vec2 uLife;
        uniform float uPixels;
        varying vec4 vLook;
        ${CAVE_GLSL}
        void main() {
          vec4 seen = viewMatrix * vec4(position, 1.0);
          float far = length(seen.xyz);
          gl_Position = projectionMatrix * seen;
          // (each is drawn four times its size, a soft halo round it; so far off that it would be under two pixels, two pixels and fainter)
          float px = own.z * 4.0 * uPixels / far;
          gl_PointSize = clamp(px, 2.4, 40.0);
          // (its row's turn to go: a stutter, then out)
          float left = own.x + 0.02 - uLife.y * 1.04, on = smoothstep(0.0, 0.012, left);
          on *= left < 0.03 ? step(0.4, fract(sin(floor(uTime * 24.0) * 12.99 + own.w * 78.2) * 43758.5)) : 1.0;
          on *= 0.88 + 0.12 * sin(uTime * (1.0 + own.w * 2.0) + own.w * 40.0);
          vec3 colour = mix(vec3(0.32, 0.78, 1.0), vec3(1.0, 0.6, 0.24), own.y);
          vLook = vec4(colour * 1.9, on * uLife.x * min(1.0, 0.3 + px / 4.0) * mix(0.3, 1.0, throughAir(far * 0.62)));
          if (vLook.a < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vLook;
        void main() {
          float d = length(gl_PointCoord * 2.0 - 1.0);
          float a = smoothstep(0.42, 0.12, d) + 0.22 * max(0.0, 1.0 - d) * max(0.0, 1.0 - d);
          gl_FragColor = vec4(vLook.rgb * a * vLook.a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const points = new THREE.Points(geometry, material);
    points.name = 'abyss lights';
    points.renderOrder = 2;
    points.frustumCulled = false;
    points.onBeforeRender = measureScreen;
    this.group.add(points);
    this.disposables.push(geometry, material);
  }

  /** Its lights, 0 (all out) .. 1 (on), together with the place's (underground.ts `setLights`). */
  setLights(level: number): void {
    this.lit = Math.max(0, Math.min(1, level));
    this.show();
  }

  /** THE TINY LIGHTS GO OUT row by row, from the furthest toward him, over `seconds` (0: at once); resolves once the last is out. */
  lightsOut(seconds: number): Promise<void> {
    this.out?.done();
    if (seconds <= 0) { this.life.value.y = 1; this.show(); return Promise.resolve(); }
    return new Promise((done) => { this.out = { t: 0, seconds, done }; });
  }

  private show(): void {
    const gone = this.life.value.y;
    this.life.value.x = this.lit;
    // (as they go the deep dims with them, but not to nothing: the shapes stay, darker)
    this.mistLit.value = this.lit * (1 - 0.72 * gone);
    this.light.uOwnGlow.value.set(this.lit * (1 - 0.6 * gone), this.lit * Math.max(0, 1 - gone * 1.15));
    this.light.uSecondColour.value.setRGB(0.12, 0.42, 1).multiplyScalar(9 * this.lit);
    this.light.uLineColour.value.setRGB(0.16, 0.46, 1).multiplyScalar(96 * this.lit * (1 - 0.6 * gone));
    this.air.uAirColour.value.setRGB(0.0045, 0.0125, 0.027).multiplyScalar(0.1 + 0.9 * this.lit * (1 - 0.55 * gone));
  }

  update(dt: number): void {
    if (!this.out) return;
    const o = this.out;
    o.t += dt;
    this.life.value.y = Math.min(1, o.t / o.seconds);
    this.show();
    if (o.t >= o.seconds) { this.out = null; o.done(); }
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }
}
