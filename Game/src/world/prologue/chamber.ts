// ============================================================================
// chamber.ts -- SCENES 2 AND 3 OF THE PROLOGUE: THE CHAMBER, and what happens in it.
//
// Joshua's opening demo (docs/plan/OPENING_DEMO_DRAFT_2.md):
//   Scene 2, The Chamber (07:51): "The column stands in the middle with blue light moving under its surface." Scan three symbols,
//   examine a broken control mechanism, compare the symbols with earlier finds. "Almost like… instructions." The symbols
//   light one by one; a deep rumble.
//   Scene 3, The Seal (07:58): the chamber shakes, a stone barrier slides down over the doorway; a block falls behind John;
//   the gap closes. Sealed in. "Across the room, a slab sinks and a new archway opens" onto the ledge (abyss.ts).
//
// It stands at the end of the passage's crack (tunnel.ts): the crack's last ring is the chamber's doorway.
//
// WHERE THINGS ARE: its stone shapes in chamberRoom.ts, the column's shader in columnStone.ts, the stone's in stoneMaterial.ts,
// dust and grit in dust.ts. HERE it is put together and run: seven things to draw at the most (the stone, the floor, every
// carving, the column, the barrier, the arch's slab, falling stone), its lights, where he can stand (`resolve`), where the
// camera and the flashlight's beam may go (`insideAt`), and its parts in the story:
//
//   energy, lights      how alive the structure is; how far everything that glows is turned up
//   lightSymbol, lightFrieze   the symbols, one by one: each lights the wall round it
//   startSeal, setBarrier, barrierGap, onSealed   the barrier: a slab with a line of light along its foot
//   dropBlock           a great block falls, lands, and lies there from then on
//   shed, dropStones    dust and stones from the dome
//   openArch            the arch's slab sinks into the floor
//
// Units are metres; Y up; the floor is flat at y = 0.
// ============================================================================

import * as THREE from 'three';
import { drawGlyph, seeded, type Inscription } from '../../story/glyphs';
import type { Scannable } from '../../story/contracts';
import { HEROINE_RADIUS } from '../collision';
import { carvingPicture, placeIn, type Carving } from './carvings';
import { ABYSS_OPEN } from './abyss';
import { camp, CHAMBER, DIAL, doorRock, fallen, FIRST_FIN, frame, FRIEZE, mechanism, slab, structure, wallAndDome, type DialFace, type Opening, type RoomPlan } from './chamberRoom';
import { columnFace, ColumnStone } from './columnStone';
import type { CaveDust } from './dust';
import { hash3 } from './rockNoise';
import { look, StonePile } from './stoneKit';
import { MOST_GLOWS, placeLight, stoneMaterial, type PlaceLight } from './stoneMaterial';

export { CHAMBER } from './chamberRoom';

/** His body's own room inside the chamber's walls (beyond HEROINE_RADIUS), so he never brushes the rock. */
const WALL_ROOM = 0.1;
/** The slabs: how thick, and how far in from the wall's face each stands (metres). */
const BARRIER = { thick: 0.42, along: CHAMBER.radius - 0.24 } as const;
const ARCH_SLAB = { thick: 0.5, along: CHAMBER.radius - 0.2, seconds: 6.5 } as const;
/** THE GREAT BLOCK: how far across, how high it falls from, how fast it is already going as it comes into view (m/s). */
const BLOCK = { size: 1.5, from: 11.5, speed: 3.5, round: 0.82, most: 3 } as const;
/** Falling stones: how many can lie about. */
const STONES = 22;
const GRAVITY = 9.8;

/** A thing standing in the room that stops him: a circle on the floor (x, z, how far round). */
export interface FloorCircle { x: number; z: number; r: number }

/** The symbols the frieze and the mechanism are made of: the three on the column and their near-matches. */
const FRIEZE_SEEDS = [205, 206, 209, 418, 419, 433, 101, 103, 109, 312, 314, 523, 612, 618, 640, 650] as const;
/** The three symbols carved on the column, in the order they are found (story/chapters/johnChamber.ts compares them). */
export const COLUMN_SYMBOLS = [205, 418, 101] as const;

/** Where the chamber's carvings lie in their picture (points): the column's symbols, the dials, the frieze's sixteen. */
const PICTURE = { w: 1024, h: 1024 } as const;
const COLUMN_CELL = (k: number) => ({ x: k * 256, y: 0, w: 256, h: 256 });
const DIAL_CELL = (k: number) => ({ x: k * 256, y: 256, w: 256, h: 256 });
const FRIEZE_CELL = (k: number) => ({ x: (k % 4) * 256, y: 512 + Math.floor(k / 4) * 128, w: 256, h: 128 });

/** A stone falling, or lying where it fell. */
interface Falling { x: number; y: number; z: number; vy: number; turn: number; spin: number; size: number; rest: number; on: boolean; landed: boolean; done: (() => void) | null }
const falling = (): Falling => ({ x: 0, y: 0, z: 0, vy: 0, turn: 0, spin: 0, size: 1, rest: 0, on: false, landed: false, done: null });

export class Chamber {
  readonly group = new THREE.Group();
  /** Everything of it that is drawn (its lights are not in it: a light hidden and shown builds every shader again). */
  readonly room = new THREE.Group();
  /** The room's middle (on the floor). */
  readonly centre: THREE.Vector3;
  readonly radius = CHAMBER.radius;
  /** The doorway he comes in by (its middle on the floor), and the arch that opens in Scene 3. */
  readonly doorAt: THREE.Vector3;
  readonly archAt: THREE.Vector3;
  /** Where the ledge ends (the edge over the enormous tunnel): the story's last place to go. */
  readonly ledgeEdgeAt: THREE.Vector3;
  /** The way out from the middle through the arch, and across it (for the abyss beyond: abyss.ts). */
  readonly archOut: THREE.Vector3;
  readonly archSide: THREE.Vector3;
  /** The three symbols on the column, to SCAN (the story's own: story/engine/storyDirector.ts). */
  readonly symbols: Scannable[] = [];
  /** The damaged mechanism: where it is (its middle), and where he stands to examine it. */
  readonly mechanismAt: THREE.Vector3;
  /** Where he steps in through the doorway (a test start: ?scene=2), and the way he faces. */
  readonly entry: { x: number; z: number; yaw: number };
  /** Spots round the structure for the expedition: where each stands and which way they face. */
  readonly spots: { readonly x: number; readonly z: number; readonly yaw: number }[];

  /** The doorway is open (until the seal), and the arch (from Scene 3). */
  doorOpen = true;
  archOpen = false;
  /** THE STRUCTURE'S ENERGY, 0 (faint) .. 1 (full): its light, its pulses, the grooves in the floor (the story raises it). */
  energy = 0.15;
  /** The room's lights, 0 (out) .. 1 (on): the work lamp, the structure, the frieze (the story's "lights go out"). */
  lights = 1;
  /** How far the barrier is down, 0 .. 1 (shut), and how far the arch's slab has sunk, 0 .. 1 (open). */
  barrier = 0;
  archSunk = 0;
  /** Told once the barrier hits the floor (the story's slam). */
  onSealed: (() => void) | null = null;
  /** What falls from its dome (underground.ts gives it). */
  dust: CaveDust | null = null;
  /** The lights its stone is lit by, besides the flashlight (the ledge beyond the arch shares them). */
  readonly light: PlaceLight = placeLight();

  private readonly door: Opening;
  private readonly arch: Opening;
  /** What stands in the room (circles on the floor), and the expedition's, given each frame. */
  private readonly fixed: FloorCircle[] = [];
  readonly people: FloorCircle[] = [];
  private readonly column: ColumnStone;
  /** Each carving that glows on its own: how much, and the scanner's sweep across it. */
  private readonly glowNumbers = Array.from({ length: MOST_GLOWS }, () => new THREE.Vector2(0, 2));
  private readonly symbolState = COLUMN_SYMBOLS.map(() => ({ asked: 0, reading: 0, sweep: 2, scan: 0, lit: 0, kept: 0 }));
  /** The frieze: each symbol's four corners in the carvings (how lit it is), and the same round the room as a picture for the wall. */
  private friezePanels!: THREE.BufferAttribute;
  private friezeFrom = 0;
  private readonly friezeCount: number;
  private readonly friezeLit: Float32Array;
  private readonly friezeShown: Float32Array;
  private readonly friezePicture: THREE.DataTexture;
  private readonly glow: THREE.PointLight;
  private readonly lamp: THREE.SpotLight;
  private readonly barrierMesh: THREE.Mesh;
  private readonly barrierSlid = { value: new THREE.Vector3() };
  private readonly archSlab: THREE.Mesh;
  private readonly archSlid = { value: new THREE.Vector3() };
  private readonly stones: THREE.InstancedMesh;
  private readonly stoneState: Falling[] = Array.from({ length: STONES }, falling);
  private readonly blocks: THREE.InstancedMesh;
  private readonly blockState: Falling[] = Array.from({ length: BLOCK.most }, falling);
  private sealing = false;
  private sinking = false;
  private time = 0;
  /** Where he was last frame (a block never lands on him). */
  private readonly john = { x: 0, z: 0 };
  private readonly disposables: { dispose(): void }[] = [];

  /**
   * Made at the end of the passage's crack: `entry` is the crack's last ring (the doorway's middle on the floor) and
   * the way the crack runs there (into the chamber); the crack's half width and height there (the rock round it).
   */
  constructor(entry: { x: number; z: number; dirX: number; dirZ: number }, crack: { half: number; height: number }) {
    const R = CHAMBER.radius;
    this.centre = new THREE.Vector3(entry.x + entry.dirX * R, 0, entry.z + entry.dirZ * R);
    const cx = this.centre.x, cz = this.centre.z;
    const doorAngle = Math.atan2(-entry.dirX, -entry.dirZ);
    const opening = (angle: number, half: number, height: number, lane: number): Opening => ({
      angle, half, height, outX: Math.sin(angle), outZ: Math.cos(angle), sideX: Math.cos(angle), sideZ: -Math.sin(angle), lane,
    });
    // (the doorway's lane is the crack's own width there, a little more: he comes in through the crack)
    this.door = opening(doorAngle, CHAMBER.door.half, CHAMBER.door.height, Math.max(0.3, crack.half - HEROINE_RADIUS - 0.12) + 0.06);
    this.arch = opening(doorAngle + CHAMBER.arch.round, CHAMBER.arch.half, CHAMBER.arch.height, Math.max(0.3, CHAMBER.arch.half - HEROINE_RADIUS - WALL_ROOM - 0.25));
    this.doorAt = new THREE.Vector3(entry.x, 0, entry.z);
    this.archAt = new THREE.Vector3(cx + this.arch.outX * R, 0, cz + this.arch.outZ * R);
    this.archOut = new THREE.Vector3(this.arch.outX, 0, this.arch.outZ);
    this.archSide = new THREE.Vector3(this.arch.sideX, 0, this.arch.sideZ);
    const ledgeEnd = R + CHAMBER.ledgeOut - 1.2;
    this.ledgeEdgeAt = new THREE.Vector3(cx + this.arch.outX * ledgeEnd, 0, cz + this.arch.outZ * ledgeEnd);
    // (places by angle round from the doorway and distance from the middle)
    const at = (round: number, r: number): { x: number; z: number; angle: number } => {
      const a = doorAngle + round;
      return { x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r, angle: a };
    };
    const e = at(0, R - 1.2);
    this.entry = { x: e.x, z: e.z, yaw: Math.atan2(cx - e.x, cz - e.z) };
    this.group.add(this.room);
    const draw = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      this.room.add(mesh);
      this.disposables.push(geometry);
      return mesh;
    };

    // ---- THE FRIEZE'S LIGHT ON THE WALL: a picture one point high, a point a symbol, round the room -------------------
    this.friezeCount = Math.floor((2 * Math.PI * R) / FRIEZE.apart);
    this.friezeLit = new Float32Array(this.friezeCount);
    this.friezeShown = new Float32Array(this.friezeCount).fill(-1);
    this.friezePicture = new THREE.DataTexture(new Uint8Array(this.friezeCount * 4), this.friezeCount, 1, THREE.RGBAFormat);
    this.friezePicture.wrapS = THREE.RepeatWrapping;
    this.friezePicture.minFilter = this.friezePicture.magFilter = THREE.LinearFilter;
    this.friezePicture.needsUpdate = true;
    this.light.uFrieze.value = this.friezePicture;
    this.light.uMiddle.value.set(cx, cz, doorAngle, FIRST_FIN);
    this.disposables.push(this.friezePicture);

    // ---- THE STONE: wall, dome, frames, the structure, the mechanism, the camp (one thing to draw) --------------------
    const plan: RoomPlan = { cx, cz, doorAngle, door: this.door, arch: this.arch }, stone = stoneMaterial('chamber', this.light);
    this.disposables.push(stone);
    const lampAt = at(-0.38, 9.6), mech = at(Math.PI - 0.32, 5.3), pile = new StonePile();
    wallAndDome(pile, plan);
    frame(pile, plan, this.door, 1.0);
    frame(pile, plan, this.arch, 1.2);
    doorRock(pile, plan, entry, crack);
    structure(pile, plan);
    this.mechanismAt = new THREE.Vector3(mech.x, 1.0, mech.z);
    // (it faces away from the structure: out into the room)
    const dials = mechanism(pile, mech.x, mech.z, Math.atan2(mech.x - cx, mech.z - cz));
    this.fixed.push({ x: cx, z: cz, r: 2.75 }, { x: mech.x, z: mech.z, r: 0.6 }, ...camp(pile, at, plan, lampAt));
    fallen(pile, plan);
    // (the slabs of paler stone the column's symbols are cut in)
    const faces = [0, 3, 5].map((f) => doorAngle + (f * Math.PI) / 4), plate = look([0.13, 0.137, 0.148], 0.4, 0.1);
    for (const a of faces) pile.block(0.8, 0.8, 0.14, new THREE.Matrix4().makeRotationY(a).setPosition(cx + Math.sin(a) * (columnFace(1.65) - 0.015), 1.65, cz + Math.cos(a) * (columnFace(1.65) - 0.015)), plate, 0.03);
    this.stoneTriangles = pile.triangles;
    draw('chamber stone', pile.build(), stone);

    // ---- THE FLOOR: laid paving, the grooves cut in it (its shader works them out from the middle) --------------------
    {
      const floor = stoneMaterial('floor', this.light), ground = new StonePile(), rings = [2.4, 4, 6, 9, 12, R + 0.35], AROUND = 72;
      this.disposables.push(floor);
      ground.sheet(AROUND, rings.length - 1, (i, j, out) => {
        const a = (i / AROUND) * Math.PI * 2;
        // (a few millimetres under the passage's own floor, which reaches into the doorway: no two floors in one place)
        out.set(cx + Math.sin(a) * rings[j], -0.045, cz + Math.cos(a) * rings[j]);
        out.y = j === rings.length - 1 ? -0.045 : -0.004;
      }, (x, _y, z, o) => {
        const d = Math.hypot(x - cx, z - cz), worn = 0.92 + 0.12 * hash3(Math.round(x * 3), Math.round(z * 3), 7);
        o.tint[0] = 0.185 * worn; o.tint[1] = 0.17 * worn; o.tint[2] = 0.152 * worn; o.tint[3] = d < 3 ? 0.75 : d > R - 0.4 ? 0.6 : 1;
        o.info[0] = 0.7; o.info[1] = 0.22; o.info[2] = 1; o.info[3] = 0;
      }, { wrap: true, flip: true });
      draw('chamber floor', ground.build(), floor);
    }

    // ---- THE COLUMN -------------------------------------------------------------------------------------------------
    this.column = new ColumnStone(cx, cz, doorAngle, this.light);
    this.room.add(this.column.mesh);
    this.disposables.push(this.column);

    // ---- EVERY CARVING: the column's three symbols, the dials', the frieze (one picture, one thing to draw) -----------
    this.carve(faces, dials);

    // ---- THE LIGHTS for John and the team (three.js's own), made now and never removed: a light added later would
    //      build every shader again, a hitch on a phone. The stone's copies are set beside them, in `update`. ----------
    this.glow = new THREE.PointLight(0x4fa6ff, 0, 22, 2);
    this.glow.position.set(cx, 2.6, cz);
    this.lamp = new THREE.SpotLight(0xfff1dc, 0, 40, 0.62, 0.6, 1);
    this.lamp.position.set(lampAt.x, 1.98, lampAt.z);
    this.lamp.target.position.set(cx, 2.6, cz);
    this.lamp.castShadow = false;
    this.group.add(this.glow, this.lamp, this.lamp.target);
    this.light.uSecondAt.value.copy(this.lamp.position);
    this.light.uSecondWay.value.copy(this.lamp.target.position).sub(this.lamp.position).normalize();
    this.light.uSecondShape.value.set(Math.cos(0.72), Math.cos(0.3), 40, 1);
    this.light.uLineFrom.value.set(cx, 0.6, cz);
    this.light.uLineTo.value.set(cx, 6.1, cz);
    this.light.uLineShape.value.set(27, 1, 0.8);

    // ---- THE BARRIER (out of the doorway's lintel) and THE ARCH'S SLAB (sinking into the floor) --------------------
    {
      const hidden = { value: this.door.height + 0.02 }, a = this.door, b = this.arch;
      const barrierStone = stoneMaterial('chamber', this.light, { slid: this.barrierSlid, topAt: hidden }), archStone = stoneMaterial('chamber', this.light, { slid: this.archSlid });
      this.disposables.push(barrierStone, archStone);
      this.barrierMesh = draw('chamber barrier', slab(a.half + 0.06, a.height + 0.05, BARRIER.thick, true).build(), barrierStone);
      this.barrierMesh.rotation.y = a.angle;
      this.barrierMesh.position.set(cx + a.outX * BARRIER.along, a.height, cz + a.outZ * BARRIER.along);
      this.archSlab = draw('chamber arch slab', slab(b.half + 0.04, b.height, ARCH_SLAB.thick, false).build(), archStone);
      this.archSlab.rotation.y = b.angle;
      this.archSlab.position.set(cx + b.outX * ARCH_SLAB.along, 0, cz + b.outZ * ARCH_SLAB.along);
    }

    // ---- FALLING STONE: small ones, and the great blocks (a piece of the dome, one side of it still dressed) ----------
    {
      const loose = stoneMaterial('loose', this.light), bit = new StonePile(), big = new StonePile();
      this.disposables.push(loose);
      bit.lump(0, 0, 0, 1, 0.8, (k) => hash3(k, 3, 91), look([0.2, 0.183, 0.16], 1), true);
      big.lump(0, 0, 0, 0.62, 0.86, (k) => 0.35 + 0.65 * hash3(k, 4, 92), look([0.19, 0.172, 0.15], 1), true);
      big.block(1.16, 0.5, 0.95, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12, 0.3, -0.1)).setPosition(0.05, 0.12, 0.02), look([0.235, 0.215, 0.188], 0.7), 0.07);
      this.stones = new THREE.InstancedMesh(bit.build(), loose, STONES);
      this.blocks = new THREE.InstancedMesh(big.build(), loose, BLOCK.most);
      for (const m of [this.stones, this.blocks]) { m.frustumCulled = false; m.instanceMatrix.array.fill(0); this.room.add(m); this.disposables.push(m.geometry, m); }
      this.stones.name = 'fallen stones'; this.blocks.name = 'fallen blocks';
    }

    // THE EXPEDITION'S SPOTS round the structure: leader by the doorway's face, a researcher at the column's left with the
    // scanner, a surveyor by the camp
    const spot = (round: number, r: number) => { const p = at(round, r); return { x: p.x, z: p.z, yaw: Math.atan2(cx - p.x, cz - p.z) }; };
    this.spots = [spot(0.32, 4.3), spot(-0.95, 4.0), spot(-0.3, 7.4)];
  }
  /** How many triangles its stone is (for the budget). */
  readonly stoneTriangles: number;

  /** The carvings: their picture, and a face for each: the column's symbols (numbers 0-2), the dials' (3-5), the frieze's. */
  private carve(faces: readonly number[], dials: readonly DialFace[]): void {
    const cx = this.centre.x, cz = this.centre.z, cells: Carving[] = [];
    const glyph = (seed: number, share: number) => (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void => drawGlyph(g, seed, x + w / 2, y + h / 2, Math.min(w, h) * share);
    COLUMN_SYMBOLS.forEach((seed, k) => {
      cells.push({ ...COLUMN_CELL(k), worn: 0.08, draw: (g, x, y, w, h) => {
        glyph(seed, 0.72)(g, x, y, w, h);
        g.lineWidth = 3; g.strokeStyle = 'rgba(255, 255, 255, 0.6)'; g.strokeRect(x + 12, y + 12, w - 24, h - 24);
      } });
      cells.push({ ...DIAL_CELL(k), worn: k === 1 ? 0.35 : 0.12, draw: (g, x, y, w, h) => {
        glyph(seed, 0.6)(g, x, y, w, h);
        // (marks round it, as on any dial)
        g.lineWidth = 4;
        for (let t = 0; t < 24; t++) { const a = (t / 24) * Math.PI * 2, r0 = w * (t % 6 ? 0.43 : 0.395), r1 = w * 0.465; g.beginPath(); g.moveTo(x + w / 2 + Math.sin(a) * r0, y + h / 2 - Math.cos(a) * r0); g.lineTo(x + w / 2 + Math.sin(a) * r1, y + h / 2 - Math.cos(a) * r1); g.stroke(); }
      } });
    });
    FRIEZE_SEEDS.forEach((seed, k) => cells.push({ ...FRIEZE_CELL(k), worn: 0.3, draw: glyph(seed, 0.74) }));
    const picture = carvingPicture(PICTURE.w, PICTURE.h, cells), pile = new StonePile(), panels: number[] = [], uv = new THREE.Vector2();
    // THE COLUMN'S SYMBOLS
    const plate = look([0.15, 0.158, 0.17], 0.4, 0.1);
    faces.forEach((a, k) => {
      const facing = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), across = new THREE.Vector3(facing.z, 0, -facing.x), r = columnFace(1.65) + 0.058;
      const centre = new THREE.Vector3(cx + facing.x * r, 1.65, cz + facing.z * r), half = 0.36;
      const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => {
        placeIn(COLUMN_CELL(k), PICTURE, u, v, uv);
        panels.push(u, v, k);
        const s = (u - 0.5) * 2 * half;
        return pile.point(centre.x + across.x * s, centre.y + (v - 0.5) * 2 * half, centre.z + across.z * s, facing.x, 0, facing.z, plate, uv.x, uv.y);
      });
      pile.face(c[0], c[1], c[2], c[3]);
      const state = this.symbolState[k];
      this.symbols.push({
        id: `column${k + 1}`, at: centre, facing, inscription: { rows: [[COLUMN_SYMBOLS[k]]], known: new Set(), reconstructed: 0.92 } satisfies Inscription,
        setGlow: (amount: number) => { state.asked = amount; if (amount > 0.5) state.reading = 0.3; },
      });
    });
    // THE DIALS: a round face each, the cracked one in two halves
    const order = [0, 1, 1, 2], pale = look([0.33, 0.31, 0.275], 0.3);
    dials.forEach((d, n) => {
      const k = order[n], AROUND = 28, from = d.part === 'right' ? 0 : d.part === 'left' ? Math.PI : 0, sweep = d.part === 'whole' ? Math.PI * 2 : Math.PI;
      const put = (x: number, y: number): number => {
        placeIn(DIAL_CELL(k), PICTURE, 0.5 + x * 0.5, 0.5 + y * 0.5, uv);
        panels.push(0.5 + x * 0.5, 0.5 + y * 0.5, 3 + k);
        const p = d.at.clone().addScaledVector(d.right, x * DIAL).addScaledVector(d.up, y * DIAL);
        return pile.point(p.x, p.y, p.z, d.out.x, d.out.y, d.out.z, pale, uv.x, uv.y);
      };
      const middle = put(0, 0), steps = d.part === 'whole' ? AROUND : AROUND / 2, rim: number[] = [];
      for (let i = 0; i <= steps; i++) { const a = from + (i / steps) * sweep; rim.push(put(Math.sin(a), Math.cos(a))); }
      for (let i = 0; i < steps; i++) pile.face(middle, rim[i + 1], rim[i]);
    });
    // THE FRIEZE: the same few symbols over and over, each time a near-variant (205-ish, 418-ish, 101-ish, then another)
    this.friezeFrom = panels.length / 3;
    const tile = look([0.27, 0.249, 0.219], 0.5), rf = CHAMBER.radius - 0.03, doorAngle = this.door.angle;
    for (let k = 0; k < this.friezeCount; k++) {
      const group = k % 4, round = Math.floor(k / 4), cell = FRIEZE_CELL(group < 3 ? group * 3 + ((round * (group + 1)) % 3) : 9 + (round % 7));
      const a = (f: number): number => doorAngle + Math.PI + ((k + f) * 2 * Math.PI) / this.friezeCount, mid = (FRIEZE.bottom + FRIEZE.top) / 2, half = (FRIEZE.top - FRIEZE.bottom) / 2;
      // (seen from inside, the way round the room runs to the left: its left edge is the further round)
      const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => {
        const w = a(0.97 - 0.94 * u);
        placeIn(cell, PICTURE, u, v, uv);
        panels.push(u, v, -1);
        return pile.point(cx + Math.sin(w) * rf, mid + (v * 2 - 1) * half, cz + Math.cos(w) * rf, -Math.sin(w), 0, -Math.cos(w), tile, uv.x, uv.y);
      });
      pile.face(c[0], c[1], c[2], c[3]);
    }
    const geometry = pile.build(new Float32Array(panels)), material = stoneMaterial('carved', this.light, { carvings: picture, glows: { value: this.glowNumbers } });
    this.friezePanels = geometry.getAttribute('panel') as THREE.BufferAttribute;
    this.friezePanels.setUsage(THREE.DynamicDrawUsage);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'chamber carvings';
    this.room.add(mesh);
    this.disposables.push(geometry, material, picture);
  }

  // ---- Where he is, and where he can go -----------------------------------------------------------------------------

  /** The free circle he can stand in (his middle), metres from the room's middle. */
  private get freeRadius(): number { return CHAMBER.radius - HEROINE_RADIUS - WALL_ROOM; }

  /** Is (x, z) the chamber's to look after: inside its wall, or out through the open arch on the ledge? */
  inRealm(x: number, z: number): boolean {
    const dx = x - this.centre.x, dz = z - this.centre.z;
    if (Math.hypot(dx, dz) < CHAMBER.radius + 0.35) return true;
    if (!this.archOpen) return false;
    const along = dx * this.arch.outX + dz * this.arch.outZ, lat = dx * this.arch.sideX + dz * this.arch.sideZ;
    return along > 0 && along < CHAMBER.radius + CHAMBER.ledgeOut + 1 && Math.abs(lat) < CHAMBER.arch.half + 0.5;
  }

  /** Is (x, z) out past the free circle in this opening's lane (and how far along it)? */
  private inLane(o: Opening, x: number, z: number): { along: number; lat: number } {
    const dx = x - this.centre.x, dz = z - this.centre.z;
    return { along: dx * o.outX + dz * o.outZ, lat: dx * o.sideX + dz * o.sideZ };
  }

  /**
   * A step from (x, z) to (toX, toZ) inside the chamber: where it really ends (into `out`). Pushed out of what stands
   * in the room (the dais, the mechanism, the camp, the expedition); kept inside the wall, but where an opening is
   * open: through the doorway's lane (and on into the crack, which the passage looks after) and through the arch onto
   * the ledge, to its end.
   */
  resolve(x: number, z: number, toX: number, toZ: number, out: { x: number; z: number }): { x: number; z: number } {
    let px = toX, pz = toZ;
    // (pushed out of anything standing in the room, his own size added)
    for (const list of [this.fixed, this.people]) {
      for (const c of list) {
        const r = c.r + HEROINE_RADIUS;
        const dx = px - c.x, dz = pz - c.z, d = Math.hypot(dx, dz);
        if (d < r && d > 1e-6) { px = c.x + (dx / d) * r; pz = c.z + (dz / d) * r; }
      }
    }
    const free = this.freeRadius;
    const dNow = Math.hypot(x - this.centre.x, z - this.centre.z);
    const dx = px - this.centre.x, dz = pz - this.centre.z, d = Math.hypot(dx, dz);
    if (d <= free) { out.x = px; out.z = pz; return out; }
    // (out past the free circle: only through an open opening's lane)
    for (const [o, open, far] of [[this.door, this.doorOpen, Infinity], [this.arch, this.archOpen, CHAMBER.radius + CHAMBER.ledgeOut - HEROINE_RADIUS - 0.25]] as const) {
      if (!open) continue;
      const to = this.inLane(o, px, pz);
      if (to.along <= 0) continue;
      const from = this.inLane(o, x, z);
      const inLaneNow = dNow > free && from.along > 0 && Math.abs(from.lat) <= o.lane + 0.02;
      if (Math.abs(to.lat) <= o.lane || inLaneNow) {
        // (in the lane: kept to its width, and to its far end)
        const lat = Math.max(-o.lane, Math.min(o.lane, to.lat));
        const along = Math.min(far, to.along);
        out.x = this.centre.x + o.outX * along + o.sideX * lat;
        out.z = this.centre.z + o.outZ * along + o.sideZ * lat;
        return out;
      }
    }
    // (against the wall: kept on the free circle, sliding round it)
    out.x = this.centre.x + (dx / d) * free;
    out.z = this.centre.z + (dz / d) * free;
    return out;
  }

  /**
   * Is (x, y, z) inside the chamber's space, at least `room` from the rock (the camera and the flashlight's beam,
   * underground.ts)? The room under its dome less the column; the doorway; the arch, the ledge and the open air over
   * the enormous tunnel beyond it once it is open.
   */
  insideAt(x: number, y: number, z: number, room: number): boolean {
    const dx = x - this.centre.x, dz = z - this.centre.z, d = Math.hypot(dx, dz);
    const R = CHAMBER.radius;
    if (this.archOpen) {
      const o = this.arch, along = dx * o.outX + dz * o.outZ, lat = dx * o.sideX + dz * o.sideZ;
      // (through the arch, and out over the ledge and the drop beyond it)
      if (along > R - 0.5 && along < R + CHAMBER.wallThick && Math.abs(lat) < o.half - room && y > room && y < o.height - room) return true;
      // (over the ledge; off it, clear of the cliff it is cut from; the drop is open for a long way: the story's last shot goes far out)
      const past = along - R - CHAMBER.wallThick;
      if (past >= 0 && past < ABYSS_OPEN.out && Math.abs(lat) < ABYSS_OPEN.along && y > ABYSS_OPEN.low && y < ABYSS_OPEN.high && (Math.abs(lat) < o.half + 0.4 ? y > room || past > CHAMBER.ledgeOut - 0.4 : past > 3.2)) return true;
    }
    if (y < room) return false;
    if (d < R - room) {
      // (under the dome: an ellipse over the wall's top)
      const over = y - CHAMBER.wallHeight;
      if (over > 0) {
        const a = d / (R - room), b = over / (CHAMBER.domeHeight - room);
        if (a * a + b * b > 1) return false;
      }
      // (not inside the column, the dais or the crown)
      if (d < 1.25 + room && y < 6.6 + room) return false;
      if (d < 2.8 + room && y < 0.25 + room) return false;
      return true;
    }
    // (the doorway, and the crack's last metre behind it)
    const o = this.door, along = dx * o.outX + dz * o.outZ, lat = dx * o.sideX + dz * o.sideZ;
    if (this.barrier < 0.98 && along > R - 1 && along < R + 1.2) {
      const half = along > R ? CRACK_ROOM_HALF : o.half;
      if (Math.abs(lat) < half - room && y < Math.min(o.height * (1 - this.barrier), along > R ? 3.12 : o.height) - room) return true;
    }
    return false;
  }

  // ---- The story's parts ----------------------------------------------------------------------------------------------

  /** Light the column's symbol `k` (0..2) to stay lit (as the symbols light one by one). */
  lightSymbol(k: number, amount = 1): void { if (this.symbolState[k]) this.symbolState[k].kept = amount; }

  /** How many of the frieze's symbols round the room (each can light alone). */
  get friezeSymbols(): number { return this.friezeCount; }

  /** Light the frieze's symbol `k` (0 .. friezeSymbols - 1), 0 .. 1. (0 and the last are opposite the doorway; the middle ones over it.) */
  lightFrieze(k: number, amount = 1): void { if (k >= 0 && k < this.friezeCount) this.friezeLit[k] = amount; }

  /** The barrier starts down out of the doorway's lintel (Scene 3); the doorway is shut to walking from now on. */
  startSeal(): void { this.sealing = true; this.doorOpen = false; this.barrierMesh.visible = true; this.layBarrier(); }
  get sealed(): boolean { return this.barrier >= 1; }
  /** The story lowers it itself (Lena's rescue): 0 up .. 1 shut; at 1 it slams (`onSealed`). `startSeal` first. */
  setBarrier(down: number): void { this.barrierHeld = true; this.barrier = Math.max(0, Math.min(1, down)); this.layBarrier(); }
  private barrierHeld = false;
  /** How much room is left under it, metres. */
  get barrierGap(): number { return Math.max(0, (1 - this.barrier) * this.door.height); }
  /** (how far down it was when it last shook grit loose) */
  private ground = 0;
  private layBarrier(): void {
    const up = (1 - this.barrier) * this.door.height, o = this.door, along = BARRIER.along - BARRIER.thick / 2 - 0.05;
    this.barrierMesh.position.y = up;
    this.barrierSlid.value.set(0, up, 0);
    // (grit runs down its face from the slot as it comes)
    if (this.sealing && Math.abs(this.barrier - this.ground) > 0.035) {
      this.ground = this.barrier;
      const x = this.centre.x + o.outX * along, z = this.centre.z + o.outZ * along;
      this.dust?.grind(x - o.sideX * o.half, z - o.sideZ * o.half, x + o.sideX * o.half, z + o.sideZ * o.half, o.height - 0.05, 0.5, 22);
    }
    if (this.barrier >= 1 && this.sealing) {
      this.sealing = false;
      // (it lands: dust is thrown out along its whole foot, into the room)
      for (const s of [-0.75, 0, 0.75]) this.dust?.burst(this.centre.x + o.outX * along + o.sideX * s * o.half, 0, this.centre.z + o.outZ * along + o.sideZ * s * o.half, 0.9, 0.8, -o.outX * 1.2, -o.outZ * 1.2);
      this.onSealed?.();
    }
  }

  /**
   * A GREAT BLOCK falls at (x, z): resolves as it lands; it lies there, solid, from then on. Never on anyone, nor in the doorway: it
   * comes down beside them, and there is always a way past. `now`: lying there at once (a checkpoint come back to).
   */
  dropBlock(x: number, z: number, now = false): Promise<void> {
    const spot = this.clearSpot(x, z), b = this.blockState.find((q) => !q.on) ?? this.blockState[0];
    b.done?.();
    b.x = spot.x; b.z = spot.z; b.size = BLOCK.size; b.turn = hash3(Math.round(x * 10), Math.round(z * 10), 3) * 6.28; b.spin = 0.9; b.rest = BLOCK.size * 0.36;
    b.on = true; b.landed = now; b.vy = -BLOCK.speed; b.y = now ? b.rest : BLOCK.from;
    this.blocks.visible = true;
    if (now) { b.done = null; this.fixed.push({ x: b.x, z: b.z, r: BLOCK.round }); return Promise.resolve(); }
    this.dust?.sift(b.x, b.z, 11, 1.1, 1.2, 90);
    return new Promise((done) => { b.done = done; });
  }
  /** (x, z) moved off anyone standing there, off what stands in the room, and out of the doorway's way. */
  private clearSpot(x: number, z: number): { x: number; z: number } {
    const p = { x, z }, off = (c: { x: number; z: number }, far: number): void => {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
      if (d >= far) return;
      const l = d || 1;
      p.x = c.x + (d ? dx / l : 1) * far; p.z = c.z + (d ? dz / l : 0) * far;
    };
    for (let k = 0; k < 3; k++) {
      off(this.john, BLOCK.round + HEROINE_RADIUS + 0.35);
      for (const c of this.people) off(c, BLOCK.round + c.r + 0.3);
      for (const c of this.fixed) off(c, BLOCK.round + c.r + 0.1);
      off(this.doorAt, 3);
      const dx = p.x - this.centre.x, dz = p.z - this.centre.z, d = Math.hypot(dx, dz), most = CHAMBER.radius - BLOCK.round - 0.5;
      if (d > most) { p.x = this.centre.x + (dx / d) * most; p.z = this.centre.z + (dz / d) * most; }
    }
    return p;
  }

  /** The arch's slab starts sinking into the floor (Scene 3); the arch opens once it is low enough. `now`: open at once. */
  openArch(now = false): void {
    if (now) { this.archSunk = 1; this.archOpen = true; this.archSlab.visible = false; this.sinking = false; return; }
    if (this.archSunk < 1) this.sinking = true;
  }

  /** Dust and grit from the dome for `seconds` (the chamber shaking). */
  shed(seconds: number): void {
    for (let k = 0; k < 7; k++) {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 11;
      this.dust?.sift(this.centre.x + Math.sin(a) * r, this.centre.z + Math.cos(a) * r, 9 + 4 * Math.random(), 2.2, seconds, Math.round(14 + 6 * Math.min(8, seconds)));
    }
  }

  /** Stones fall: `count` of them, round (x, z), from the dome. */
  dropStones(x: number, z: number, count: number): void {
    let n = 0;
    for (const s of this.stoneState) {
      if (n >= count) break;
      if (s.on) continue;
      const a = Math.random() * Math.PI * 2, r = 0.9 + Math.random() * 3.2;
      s.x = x + Math.sin(a) * r; s.z = z + Math.cos(a) * r;
      s.size = 0.07 + 0.17 * Math.random() * Math.random() + 0.03; s.rest = s.size * 0.5;
      s.y = 8 + Math.random() * 4; s.vy = 0; s.turn = Math.random() * 6; s.spin = 3 + Math.random() * 5; s.on = true; s.landed = false;
      n++;
    }
    if (n) this.stones.visible = true;
  }

  // (made once, for laying the falling stones each frame)
  private readonly lay = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), p: new THREE.Vector3(), axis: new THREE.Vector3(0.3, 1, 0.5).normalize() };
  /** Everything of this kind that is falling falls; what has landed lies still. */
  private fall(dt: number, mesh: THREE.InstancedMesh, state: readonly Falling[], landed: (s: Falling) => void): void {
    if (!mesh.visible) return;
    const { m, q, s, p, axis } = this.lay;
    let moving = false;
    for (let k = 0; k < state.length; k++) {
      const f = state[k];
      if (f.on && !f.landed) {
        moving = true;
        f.vy -= GRAVITY * dt; f.y += f.vy * dt; f.turn += f.spin * dt;
        if (f.y <= f.rest) { f.y = f.rest; f.landed = true; landed(f); }
      }
      if (f.on) m.compose(p.set(f.x, f.y, f.z), q.setFromAxisAngle(axis, f.turn), s.setScalar(f.size)); else m.makeScale(0, 0, 0);
      mesh.setMatrixAt(k, m);
    }
    if (moving || this.stonesFresh > 0) mesh.instanceMatrix.needsUpdate = true;
  }
  /** (a frame or two after anything of them changed at once) */
  private stonesFresh = 2;

  /**
   * Once a frame: the column's light moves, the room breathes with the energy, the barrier and the slab move, stones fall.
   * `john` is where he stands (left to itself the barrier comes down quicker when he is near it: the escape he cannot
   * win), and `fastAllowed` says whether it may yet (not until the expedition is through).
   */
  update(dt: number, john: { x: number; z: number }, fastAllowed: boolean): void {
    // (what is not needed yet was left to be drawn with the first picture, behind the splash, so that its shader is built then;
    //  play has begun: away with it until it is wanted)
    if (this.time === 0) { this.barrierMesh.visible = this.sealing || this.barrier > 0; this.stones.visible = this.stoneState.some((s) => s.on); this.blocks.visible = this.blockState.some((s) => s.on); }
    this.time += Math.max(dt, 1e-6);
    this.john.x = john.x; this.john.z = john.z;
    const on = this.lights, e = this.energy;
    const breath = 0.82 + 0.18 * Math.sin(this.time * (1.2 + 3 * e)), live = (0.3 + 1.5 * e) * breath * on;
    // THE COLUMN, AND ITS LIGHT ON EVERYTHING
    this.column.update(dt, (0.42 + 1.25 * e) * breath * on, e);
    this.glow.intensity = (3 + 22 * e) * breath * on;
    this.light.uLineColour.value.setRGB(0.13, 0.41, 1).multiplyScalar((7 + 21 * e) * breath * on);
    // THE WORK LAMP (it stutters as it dies)
    const lamp = on * (on < 1 ? 0.6 + 0.4 * Math.sin(this.time * 47) : 1);
    this.lamp.intensity = 26 * lamp;
    this.light.uSecondColour.value.setRGB(1, 0.9, 0.74).multiplyScalar(21 * lamp);
    this.light.uOwnGlow.value.set(live, on);
    // THE GROOVES IN THE FLOOR: the light runs out along them from the middle as the energy gets high
    const g = Math.max(0, e - 0.5) / 0.5;
    this.light.uFlow.value.set(g > 0 ? 2.4 + 14 * g : 0, (0.25 + 0.75 * g) * breath * on);
    this.stepSymbols(dt, on);

    // THE BARRIER, left to itself: down out of the lintel; MUCH quicker once he is near it (he cannot reach it: never a fail)
    if (this.sealing && this.barrier < 1 && !this.barrierHeld) {
      const near = Math.hypot(john.x - this.doorAt.x, john.z - this.doorAt.z) < 5.5;
      this.barrier = Math.min(1, this.barrier + dt * (near && fastAllowed ? 2.4 : 0.115));
      this.layBarrier();
    }
    // THE ARCH'S SLAB sinks into the floor, grinding; the arch opens once it is under his knees
    if (this.sinking && this.archSunk < 1) {
      const was = this.archSunk, o = this.arch, along = ARCH_SLAB.along - ARCH_SLAB.thick / 2;
      this.archSunk = Math.min(1, this.archSunk + dt / ARCH_SLAB.seconds);
      if (Math.floor(was * 14) !== Math.floor(this.archSunk * 14)) {
        const x = this.centre.x + o.outX * along, z = this.centre.z + o.outZ * along;
        this.dust?.grind(x - o.sideX * o.half, z - o.sideZ * o.half, x + o.sideX * o.half, z + o.sideZ * o.half, o.height, 0.5, 26);
      }
      if (this.archSunk > 0.9) this.archOpen = true;
      if (this.archSunk >= 1) { this.archSlab.visible = false; this.sinking = false; }
    }
    this.archSlab.position.y = -this.archSunk * (this.arch.height + 0.05);
    this.archSlid.value.set(0, this.archSlab.position.y, 0);
    this.fall(dt, this.stones, this.stoneState, this.stoneLands);
    this.fall(dt, this.blocks, this.blockState, this.blockLands);
    this.stonesFresh = Math.max(0, this.stonesFresh - 1);
  }
  private readonly stoneLands = (s: Falling): void => { this.dust?.burst(s.x, 0, s.z, s.size, 0.16); };
  private readonly blockLands = (b: Falling): void => {
    this.dust?.burst(b.x, 0, b.z, BLOCK.size, 1.5);
    this.fixed.push({ x: b.x, z: b.z, r: BLOCK.round });
    // (pieces break off it and lie about)
    for (let k = 0, n = 0; k < STONES && n < 6; k++) {
      const s = this.stoneState[k];
      if (s.on) continue;
      const a = n * 1.05 + b.turn, r = BLOCK.round + 0.15 + 0.7 * Math.random();
      s.x = b.x + Math.sin(a) * r; s.z = b.z + Math.cos(a) * r; s.size = 0.06 + 0.12 * Math.random(); s.rest = s.size * 0.5; s.y = 0.5 + Math.random() * 0.3; s.vy = 1.5; s.turn = a; s.spin = 9; s.on = true; s.landed = false;
      n++;
    }
    this.stones.visible = true;
    b.done?.(); b.done = null;
  };

  /** The symbols: the scanner's sweep across the column's, those that stay lit, the frieze's and their light on the wall. */
  private stepSymbols(dt: number, on: number): void {
    this.symbolState.forEach((s, k) => {
      if (s.reading > 0) {
        if (s.sweep >= 2) { s.sweep = 0; s.scan = 1; }
        s.reading -= dt;
        s.sweep = Math.min(1.05, s.sweep + dt / 2.4);
        if (s.reading <= 0) s.sweep = 2;
      } else {
        const want = s.asked * 0.55;
        s.scan = want > s.scan ? Math.min(want, s.scan + dt * 2) : Math.max(want, s.scan - dt / 1.3);
      }
      s.lit += (s.kept - s.lit) * (1 - Math.exp(-dt / 0.12));
      // (lit to stay, it is whole whatever the scanner does)
      const kept = s.lit * on;
      this.glowNumbers[k].set(Math.max(s.scan, kept), kept >= s.scan ? 2 : s.sweep);
      this.glowNumbers[3 + k].set(kept * 0.8, 2);
    });
    const picture = this.friezePicture.image.data as Uint8Array;
    let changed = false;
    for (let k = 0; k < this.friezeCount; k++) {
      const v = this.friezeLit[k] * on;
      if (v === this.friezeShown[k]) continue;
      this.friezeShown[k] = v; changed = true;
      picture[k * 4] = v * 255;
      for (let c = 0; c < 4; c++) this.friezePanels.setZ(this.friezeFrom + k * 4 + c, Math.min(-0.0001, v - 1));
    }
    if (changed) { this.friezePicture.needsUpdate = true; this.friezePanels.needsUpdate = true; }
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.disposables) d.dispose();
    this.glow.dispose();
    this.lamp.dispose();
  }
}

/** The crack's half width just behind the doorway, less a little (the camera in the doorway's last metre). */
const CRACK_ROOM_HALF = 1.1;
