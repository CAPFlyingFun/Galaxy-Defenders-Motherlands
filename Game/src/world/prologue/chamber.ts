// ============================================================================
// chamber.ts -- SCENES 2 AND 3 OF THE PROLOGUE: THE CHAMBER (a BLOCKOUT).
//
// Joshua's opening demo, Draft 1 (2026-11-22; docs/plan/MOTHERLANDS_PLAN.md section 5):
//   Scene 2, The Chamber (07:51): "a huge round chamber, the expedition round a central structure with a faint blue
//   light moving under its surface". Scan three symbols, examine a damaged control mechanism, compare the symbols with
//   earlier finds. "Almost like… instructions." The symbols light one by one; a deep rumble.
//   Scene 3, The Seal (07:58): the chamber shakes, "back to the entrance!", a stone barrier comes down; sealed in.
//   Through a new archway, an enormous tunnel into the dark, bridges and structures far below (abyss.ts).
//
// A BLOCKOUT, as agreed (plain shapes, real light; the art once the flow plays well): all made in code, nothing to
// download. It stands at the end of the passage's crack (tunnel.ts): the crack's last ring is the chamber's doorway.
//
//   THE ROOM       a round floor 30 m across; a wall 6.5 m tall, then a dome to 15.5 m. Rough rock (pushed only
//                  OUTWARD, as the passage's, so the smooth shape is what stops him), smooth near the openings.
//   OPENINGS       the DOORWAY he comes in by (the crack behind it, a rock face round the crack's own shape so no
//                  gap shows), and, 130 degrees round, a sealed ARCH (a stone slab in a carved frame) that opens in
//                  Scene 3 onto a ledge over the enormous tunnel.
//   THE FRIEZE     a band of carved symbols all round the top of the wall: the same few symbols again and again, and
//                  never quite the same ("they repeat around the room, but they're not identical"). Each can light up
//                  on its own (its own four corners' colours on a glow layer): "the symbols light one by one".
//   THE STRUCTURE  in the middle: a low round dais, a tall eight-sided column with BLUE VEINS that move up under its
//                  surface (a picture of lines, scrolled), a crown ring at the top, three leaning fins; THREE SYMBOLS
//                  carved on the column's faces to SCAN. Its blue light grows with its ENERGY (the story's).
//   THE MECHANISM  a stone lectern on the far side, three symbol dials on its slanted top, the middle one cracked in
//                  two, light leaking from the crack, broken bits on the floor: EXAMINE, then COMPARE.
//   THE CAMP       the expedition's crates, a laptop and a work lamp on a tripod lighting the structure.
//   THE SEAL       a barrier slab that slides down out of the doorway's lintel; dust from the dome; falling stones.
//
// What the game asks of it, through underground.ts (which joins it to the passage): where he can stand (`resolve`),
// where the camera and the flashlight's beam may go (`insideAt`), and its story parts (energy, symbols, seal, arch).
// Units are metres; Y up; the floor is flat at y = 0.
// ============================================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { drawGlyph, inscriptionGlowCanvas, seeded, type Inscription } from '../../story/glyphs';
import type { Scannable } from '../../story/contracts';
import { HEROINE_RADIUS } from '../collision';
import { rock, hash3 } from './tunnel';

/** The chamber's size (metres). GAME TUNING (a blockout). */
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

/** How far the rock stands out past the smooth wall (metres): its roughness. */
const ROCK_OUT = 0.3;
/** Points round the room, and how high the wall's rows are. */
const SEGMENTS = 120;
const WALL_ROWS = 13;
const DOME_ROWS = 10;
/** The frieze round the top of the wall: its height (bottom, top) and how far apart its symbols are (metres). */
const FRIEZE = { bottom: 5.92, top: 6.48, apart: 1.0 } as const;
/** His body's own room inside the chamber's walls (beyond HEROINE_RADIUS), so he never brushes the rock. */
const WALL_ROOM = 0.1;

/** A thing standing in the room that stops him: a circle on the floor (x, z, how far round). */
export interface FloorCircle { x: number; z: number; r: number }

/** The symbols the frieze and the mechanism are made of: the three on the column and their near-matches. */
const FRIEZE_SEEDS = [205, 206, 209, 418, 419, 433, 101, 103, 109, 312, 314, 523, 612, 618, 640, 650] as const;
/** The three symbols carved on the column, in the order they are found (story/chapters/johnChamber.ts compares them). */
export const COLUMN_SYMBOLS = [205, 418, 101] as const;

/** A repeatable random number for a spot in the room. */
const chance = (n: number, k = 0): number => hash3(n, k, 91);

/**
 * A geometry with no picture coordinates, its own colour at every point, and no shared points (flat-shaded stone):
 * everything static in the room is made this way and merged into one draw.
 */
function painted(source: THREE.BufferGeometry, colour: (x: number, y: number, z: number, out: THREE.Color) => THREE.Color): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source.clone();
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colours = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    colour(pos.getX(i), pos.getY(i), pos.getZ(i), c);
    colours[i * 3] = c.r; colours[i * 3 + 1] = c.g; colours[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  if (source !== g) source.dispose();
  return g;
}

/** Every triangle turned to face `inside` (a point inside the room): the room is seen from within. */
function faceInward(g: THREE.BufferGeometry, inside: THREE.Vector3): void {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const all = Object.values(g.attributes) as THREE.BufferAttribute[];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), to = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.subVectors(b, a).cross(to.subVectors(c, a));
    if (n.dot(to.subVectors(inside, a)) >= 0) continue;
    // (the wrong way round: swap its second and third points, and everything else they carry: colours, picture spots)
    for (const attr of all) {
      for (let k = 0; k < attr.itemSize; k++) {
        const t = attr.getComponent(i + 1, k);
        attr.setComponent(i + 1, k, attr.getComponent(i + 2, k));
        attr.setComponent(i + 2, k, t);
      }
    }
  }
}

/** The worked stone of the room: grey-brown in faint strata, darker low down. */
function stone(x: number, y: number, z: number, out: THREE.Color, light = 1): THREE.Color {
  const n = rock(x * 0.6 + 7, y * 0.6, z * 0.6);
  const band = 0.5 + 0.5 * Math.sin(y * 3.1 + n * 4);
  const v = (0.21 + 0.12 * band + 0.09 * (n - 0.5)) * light * (y < 0.4 ? 0.82 + y * 0.45 : 1);
  return out.setRGB(v * 1.06, v * 1.0, v * 0.92);
}

/** A picture of moving veins for the column: thin lines and nodes, white on black (it is tinted blue as it glows). */
function veinPicture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 512;
  const g = canvas.getContext('2d');
  const random = seeded(4711);
  if (g) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 512);
    g.lineCap = 'round';
    // (circuit-like runs: mostly up, stepping sideways now and then, wrapping at the edges so the picture tiles)
    for (let k = 0; k < 26; k++) {
      let x = random() * 256, y = random() * 512;
      g.strokeStyle = `rgba(255, 255, 255, ${0.35 + random() * 0.55})`;
      g.lineWidth = 1 + random() * 2.2;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 9; s++) {
        if (random() < 0.6) y -= 20 + random() * 60; else x += (random() < 0.5 ? -1 : 1) * (12 + random() * 30);
        g.lineTo(x, y);
      }
      g.stroke();
      g.beginPath();
      g.arc(x, y, 2 + random() * 3, 0, Math.PI * 2);
      g.fillStyle = g.strokeStyle;
      g.fill();
    }
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}

/** One of the column's symbols, INLAID in pale stone on the dark column (a faint dark edge round it). */
function inlayCanvas(seed: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  if (g) {
    g.strokeStyle = g.fillStyle = 'rgba(10, 12, 16, 0.6)';
    g.lineWidth = 14;
    drawGlyph(g, seed, 129, 130, 190);
    g.strokeStyle = g.fillStyle = 'rgba(190, 200, 208, 0.92)';
    drawGlyph(g, seed, 128, 128, 190);
  }
  return canvas;
}

/** The frieze's symbols in one strip: each cell one symbol, carved (light edge, dark groove) or glowing (white). */
function friezeAtlas(glow: boolean): THREE.CanvasTexture {
  const cell = 96;
  const canvas = document.createElement('canvas');
  canvas.width = cell * FRIEZE_SEEDS.length; canvas.height = cell;
  const g = canvas.getContext('2d');
  if (g) {
    if (glow) { g.fillStyle = '#000'; g.fillRect(0, 0, canvas.width, cell); }
    FRIEZE_SEEDS.forEach((seed, k) => {
      const cx = cell * (k + 0.5), cy = cell / 2, size = cell * 0.72;
      if (glow) {
        g.strokeStyle = g.fillStyle = '#fff';
        drawGlyph(g, seed, cx, cy, size);
      } else {
        g.strokeStyle = g.fillStyle = 'rgba(214, 198, 170, 0.5)';
        drawGlyph(g, seed, cx - 1.5, cy - 1.5, size);
        g.strokeStyle = g.fillStyle = 'rgba(24, 19, 15, 0.92)';
        drawGlyph(g, seed, cx, cy, size);
      }
    });
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}

/** One of the room's openings, and its own frame: `out` from the middle through it, `side` across it. */
interface Opening {
  readonly angle: number;
  readonly half: number;
  readonly height: number;
  readonly outX: number; readonly outZ: number;
  readonly sideX: number; readonly sideZ: number;
  /** His room in its lane (half width, less his own size). */
  readonly lane: number;
}

export class Chamber {
  readonly group = new THREE.Group();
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
  /** The three symbols on the column, to SCAN (the story's own: story/storyDirector.ts). */
  readonly symbols: Scannable[] = [];
  /** The damaged mechanism: where it is (its middle), and where he stands to examine it. */
  readonly mechanismAt: THREE.Vector3;
  /** Where he steps in through the doorway (a test start: ?scene=2), and the way he faces. */
  readonly entry: { x: number; z: number; yaw: number };
  /** Spots round the structure for the expedition (expedition.ts): where each stands and which way they face. */
  readonly spots: { readonly x: number; readonly z: number; readonly yaw: number }[];

  /** The doorway is open (until the seal), and the arch (from Scene 3). */
  doorOpen = true;
  archOpen = false;
  /** THE STRUCTURE'S ENERGY, 0 (faint) .. 1 (full): its veins, its light, its hum (the story raises it). */
  energy = 0.15;
  /** The room's lights, 0 (out) .. 1 (on): the work lamp, the structure, the frieze (the story's "lights go out"). */
  lights = 1;
  /** How far the barrier is down, 0 .. 1 (shut), and how far the arch's slab has sunk, 0 .. 1 (open). */
  barrier = 0;
  archSunk = 0;
  /** Told once the barrier hits the floor (the story's slam). */
  onSealed: (() => void) | null = null;

  private readonly door: Opening;
  private readonly arch: Opening;
  /** What stands in the room (circles on the floor), and the expedition's, given each frame. */
  private readonly fixed: FloorCircle[] = [];
  readonly people: FloorCircle[] = [];
  private readonly stoneMaterial: THREE.MeshStandardMaterial;
  private readonly columnMaterial: THREE.MeshStandardMaterial;
  private readonly veins: THREE.CanvasTexture;
  private readonly crownMaterial: THREE.MeshBasicMaterial;
  private readonly grooveMaterial: THREE.MeshBasicMaterial;
  private readonly crackGlow: THREE.MeshBasicMaterial;
  private readonly screenMaterial: THREE.MeshBasicMaterial;
  private readonly friezeGlow: THREE.BufferAttribute;
  private readonly friezeCount: number;
  private readonly friezeLit: Float32Array;
  private readonly glow: THREE.PointLight;
  private readonly lamp: THREE.SpotLight;
  private readonly barrierMesh: THREE.Mesh;
  private readonly archSlab: THREE.Mesh;
  private readonly dust: THREE.Points;
  private readonly dustFall: Float32Array;
  private dustLeft = 0;
  private readonly stones: THREE.InstancedMesh;
  private readonly stoneState: { x: number; y: number; z: number; vy: number; spin: number; landed: boolean; on: boolean }[] = [];
  private sealing = false;
  private sinking = false;
  private time = 0;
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
    // (the doorway's lane is the crack's own width, a little more: he comes in through the crack)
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
    const inward = new THREE.Vector3(cx, CHAMBER.wallHeight * 0.6, cz);
    const e = at(0, R - 1.2);
    this.entry = { x: e.x, z: e.z, yaw: Math.atan2(cx - e.x, cz - e.z) };

    // ---- THE STONE: walls, dome, floor, frames, the structure's stone parts, the camp's crates (one draw) ----------
    this.stoneMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true });
    this.disposables.push(this.stoneMaterial);
    const parts: THREE.BufferGeometry[] = [];
    const colourOf = (light = 1) => (x: number, y: number, z: number, out: THREE.Color) => stone(x, y, z, out, light);

    // 1. THE WALL AND DOME: rows up the wall, then up the dome; a grid round the room, the openings left out
    {
      const rows: { r: number; y: number; up: number }[] = [];
      for (let i = 0; i <= WALL_ROWS; i++) rows.push({ r: R, y: (CHAMBER.wallHeight * i) / WALL_ROWS, up: 0 });
      for (let k = 1; k <= DOME_ROWS; k++) {
        const el = (k / DOME_ROWS) * (Math.PI / 2) * 0.985;
        rows.push({ r: R * Math.cos(el), y: CHAMBER.wallHeight + CHAMBER.domeHeight * Math.sin(el), up: Math.sin(el) });
      }
      const across = SEGMENTS + 1;
      const grid: number[] = [];
      for (const row of rows) {
        for (let j = 0; j <= SEGMENTS; j++) {
          const a = doorAngle + Math.PI + (2 * Math.PI * j) / SEGMENTS;
          const sx = Math.sin(a), sz = Math.cos(a);
          const bx = cx + sx * row.r, bz = cz + sz * row.r;
          // (out along the wall's own facing: level on the wall, tipping up over the dome; smooth by the openings)
          const flat = Math.sqrt(1 - row.up * row.up);
          const out = ROCK_OUT * rock(bx, row.y, bz) * this.roughnessAt(a, row.y);
          grid.push(bx + sx * flat * out, row.y + row.up * out, bz + sz * flat * out);
        }
      }
      const positions: number[] = [];
      const push = (i: number, j: number): void => { const k = (i * across + j) * 3; positions.push(grid[k], grid[k + 1], grid[k + 2]); };
      for (let i = 0; i < rows.length - 1; i++) {
        for (let j = 0; j < SEGMENTS; j++) {
          const a = doorAngle + Math.PI + (2 * Math.PI * (j + 0.5)) / SEGMENTS;
          const y = (rows[i].y + rows[i + 1].y) / 2;
          if (this.inHole(this.door, a, y) || this.inHole(this.arch, a, y)) continue;
          push(i, j); push(i, j + 1); push(i + 1, j);
          push(i, j + 1); push(i + 1, j + 1); push(i + 1, j);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const walls = painted(g, colourOf());
      faceInward(walls, inward);
      parts.push(walls);
    }

    // 2. THE FLOOR: a disc of worked stone (the dais covers its middle), a little past the wall all round
    {
      const RINGS = 14, inner = 2.3, outer = R + 0.45;
      const positions: number[] = [];
      const p = (r: number, j: number): [number, number, number] => {
        const a = (2 * Math.PI * j) / SEGMENTS;
        // (a few millimetres under the passage's own floor, which reaches into the doorway: no two floors in one place)
        return [cx + Math.sin(a) * r, -0.005, cz + Math.cos(a) * r];
      };
      for (let i = 0; i < RINGS; i++) {
        const r0 = inner + ((outer - inner) * i) / RINGS, r1 = inner + ((outer - inner) * (i + 1)) / RINGS;
        for (let j = 0; j < SEGMENTS; j++) {
          const a = p(r0, j), b = p(r0, j + 1), c = p(r1, j), d = p(r1, j + 1);
          positions.push(...a, ...c, ...b, ...b, ...c, ...d);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const floor = painted(g, (x, y, z, out) => {
        const n = rock(x * 1.1, 0, z * 1.1);
        const v = 0.15 + 0.09 * n;
        return out.setRGB(v * 1.06, v, v * 0.9);
      });
      faceInward(floor, new THREE.Vector3(cx, 10, cz));
      parts.push(floor);
    }

    // 3. THE OPENINGS' FRAMES: two jambs and a lintel each, in lighter, worked stone
    const frame = (o: Opening, depth: number): void => {
      const put = (w: number, h: number, d: number, lat: number, y: number, along: number): void => {
        const box = new THREE.BoxGeometry(w, h, d);
        box.applyMatrix4(new THREE.Matrix4().makeRotationY(o.angle));
        box.translate(cx + o.outX * along + o.sideX * lat, y, cz + o.outZ * along + o.sideZ * lat);
        parts.push(painted(box, colourOf(1.35)));
      };
      const jambW = 0.9, h = o.height;
      put(jambW, h + 0.8, depth, o.half + jambW / 2, (h + 0.8) / 2, R);
      put(jambW, h + 0.8, depth, -(o.half + jambW / 2), (h + 0.8) / 2, R);
      put(o.half * 2 + jambW * 2 + 0.2, 0.8, depth, 0, h + 0.4, R);
      // (a worn step across its foot)
      put(o.half * 2, 0.06, depth * 0.9, 0, 0.03, R);
    };
    frame(this.door, 1.0);
    frame(this.arch, 1.2);

    // 4. THE DOORWAY'S ROCK, round the crack's own shape (so no gap shows round the crack's end)
    {
      const shape = new THREE.Shape();
      const W = this.door.half + 0.55, H = this.door.height + 0.5;
      shape.moveTo(-W, -0.3); shape.lineTo(W, -0.3); shape.lineTo(W, H); shape.lineTo(-W, H); shape.closePath();
      const hole = new THREE.Path();
      const POINTS = 16;
      for (let k = 0; k <= POINTS; k++) {
        const th = (Math.PI * k) / POINTS, c = Math.cos(th), s = Math.sin(th);
        const x = (Math.sign(c) || 1) * crack.half * 0.97 * Math.pow(Math.abs(c), 2 / 3);
        const y = crack.height * 0.97 * Math.pow(Math.abs(s), 2 / 3);
        if (k === 0) hole.moveTo(x, y); else hole.lineTo(x, y);
      }
      hole.closePath();
      shape.holes.push(hole);
      const face = new THREE.ShapeGeometry(shape);
      // (standing in the doorway, facing into the room)
      face.applyMatrix4(new THREE.Matrix4().makeRotationY(this.door.angle + Math.PI));
      face.translate(entry.x, 0, entry.z);
      parts.push(painted(face, colourOf(0.9)));
    }

    // 5. THE STRUCTURE'S STONE: the dais, the three leaning fins, the base of the column
    {
      const dais = new THREE.CylinderGeometry(2.6, 2.75, 0.25, 32, 1);
      dais.translate(cx, 0.125, cz);
      parts.push(painted(dais, colourOf(1.25)));
      for (let k = 0; k < 3; k++) {
        const a = doorAngle + Math.PI / 3 + (k * 2 * Math.PI) / 3 + 0.35;
        const fin = new THREE.BoxGeometry(0.22, 5.6, 0.85, 1, 4, 1);
        // (tapering to the top, leaning in toward the column)
        const pos = fin.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const k2 = (pos.getY(i) + 2.8) / 5.6;
          pos.setZ(i, pos.getZ(i) * (1 - 0.65 * k2));
        }
        fin.translate(0, 2.8, 0);
        fin.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.17));
        fin.applyMatrix4(new THREE.Matrix4().makeRotationY(a));
        fin.translate(cx + Math.sin(a) * 2.05, 0.2, cz + Math.cos(a) * 2.05);
        parts.push(painted(fin, colourOf(1.05)));
      }
    }

    // 6. THE CAMP: crates in A.R.C.H. grey and orange, the laptop's case, the work lamp's tripod and head
    const camp = at(-0.62, 8.4);
    const lampAt = at(-0.38, 9.6);
    {
      const crate = (round: number, r: number, w: number, h: number, d: number, turn: number, orange: boolean): void => {
        const p = at(round, r);
        const box = new THREE.BoxGeometry(w, h, d);
        box.applyMatrix4(new THREE.Matrix4().makeRotationY(p.angle + turn));
        box.translate(p.x, h / 2, p.z);
        parts.push(painted(box, (x, y, z, out) => (orange && Math.abs(y - h * 0.62) < 0.06 ? out.setRGB(0.85, 0.36, 0.08) : out.setRGB(0.33, 0.35, 0.37))));
        this.fixed.push({ x: p.x, z: p.z, r: Math.max(w, d) * 0.55 });
      };
      crate(-0.62, 8.4, 0.9, 0.55, 0.6, 0.2, true);
      crate(-0.66, 8.9, 0.6, 0.45, 0.5, -0.4, true);
      crate(-0.58, 7.6, 0.55, 0.38, 0.45, 0.8, false);
      // the laptop on the first crate: its base and lid (its screen glows: below)
      const lap = new THREE.BoxGeometry(0.34, 0.02, 0.24);
      lap.applyMatrix4(new THREE.Matrix4().makeRotationY(camp.angle + Math.PI));
      lap.translate(camp.x, 0.56, camp.z);
      parts.push(painted(lap, (_x, _y, _z, out) => out.setRGB(0.12, 0.12, 0.13)));
      // the work lamp: three thin legs and a head
      for (let k = 0; k < 3; k++) {
        const a = (k * 2 * Math.PI) / 3;
        const leg = new THREE.CylinderGeometry(0.018, 0.018, 1.95, 5);
        leg.applyMatrix4(new THREE.Matrix4().makeRotationZ(0.2));
        leg.applyMatrix4(new THREE.Matrix4().makeRotationY(a));
        leg.translate(lampAt.x + Math.sin(a) * 0.2, 0.95, lampAt.z + Math.cos(a) * 0.2);
        parts.push(painted(leg, (_x, _y, _z, out) => out.setRGB(0.6, 0.6, 0.6)));
      }
      const head = new THREE.BoxGeometry(0.42, 0.3, 0.2);
      head.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(cx - lampAt.x, cz - lampAt.z)));
      head.translate(lampAt.x, 1.98, lampAt.z);
      parts.push(painted(head, (_x, _y, _z, out) => out.setRGB(0.9, 0.62, 0.1)));
      this.fixed.push({ x: lampAt.x, z: lampAt.z, r: 0.38 });
    }

    // 7. THE MECHANISM: a stone lectern on a pedestal, on the structure's far side from the doorway
    const mech = at(Math.PI - 0.32, 5.3);
    this.mechanismAt = new THREE.Vector3(mech.x, 1.0, mech.z);
    const mechFace = Math.atan2(cx - mech.x, cz - mech.z) + Math.PI;   // (it faces away from the structure: out into the room)
    const dialAt: THREE.Vector3[] = [];
    {
      const pedestal = new THREE.BoxGeometry(0.62, 0.92, 0.48);
      pedestal.applyMatrix4(new THREE.Matrix4().makeRotationY(mechFace));
      pedestal.translate(mech.x, 0.46, mech.z);
      parts.push(painted(pedestal, colourOf(1.2)));
      const top = new THREE.BoxGeometry(1.15, 0.12, 0.74);
      const tilt = new THREE.Matrix4().makeRotationX(-0.55);
      top.applyMatrix4(tilt);
      top.applyMatrix4(new THREE.Matrix4().makeRotationY(mechFace));
      top.translate(mech.x, 1.0, mech.z);
      parts.push(painted(top, colourOf(1.4)));
      // (three dials on the slant, the middle one cracked in two halves, pushed apart)
      const slant = new THREE.Matrix4().makeRotationY(mechFace).multiply(tilt);
      for (let k = 0; k < 3; k++) {
        const local = new THREE.Vector3((k - 1) * 0.34, 0.08, 0.02).applyMatrix4(slant);
        const centre = new THREE.Vector3(mech.x + local.x, 1.0 + local.y, mech.z + local.z);
        dialAt.push(centre);
        if (k === 1) {
          for (const side of [-1, 1]) {
            const half = new THREE.CylinderGeometry(0.15, 0.15, 0.06, 12, 1, false, side > 0 ? 0 : Math.PI, Math.PI);
            half.applyMatrix4(new THREE.Matrix4().makeTranslation(side * 0.025, 0, 0));
            half.applyMatrix4(new THREE.Matrix4().makeRotationZ(side * 0.12));
            half.applyMatrix4(slant);
            half.translate(centre.x, centre.y, centre.z);
            parts.push(painted(half, colourOf(1.6)));
          }
        } else {
          const dial = new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14);
          dial.applyMatrix4(slant);
          dial.translate(centre.x, centre.y, centre.z);
          parts.push(painted(dial, colourOf(1.6)));
        }
      }
      // (broken bits on the floor in front of it)
      for (let k = 0; k < 6; k++) {
        const bit = new THREE.DodecahedronGeometry(0.05 + chance(k, 3) * 0.06, 0);
        const fx = Math.sin(mechFace), fz = Math.cos(mechFace);
        const d = 0.5 + chance(k, 4) * 0.7, side = (chance(k, 5) - 0.5) * 1.2;
        bit.translate(mech.x + fx * d + fz * side, 0.04, mech.z + fz * d - fx * side);
        parts.push(painted(bit, colourOf(1.5)));
      }
      this.fixed.push({ x: mech.x, z: mech.z, r: 0.6 });
    }

    // ONE DRAW for all of that stone
    const solid = new THREE.Mesh(mergeGeometries(parts), this.stoneMaterial);
    for (const p of parts) p.dispose();
    solid.geometry.computeVertexNormals();
    solid.receiveShadow = true;
    solid.name = 'chamber stone';
    this.group.add(solid);
    this.disposables.push(solid.geometry);
    this.fixed.push({ x: cx, z: cz, r: 2.75 });

    // ---- THE COLUMN: eight sides, tapering, dark stone with blue veins moving up under its surface ----------------
    this.veins = veinPicture();
    this.veins.repeat.set(2, 1.4);
    this.columnMaterial = new THREE.MeshStandardMaterial({
      color: 0x2a2c31, roughness: 0.6, metalness: 0.1, flatShading: true,
      emissive: new THREE.Color(0x3f9dff), emissiveMap: this.veins, emissiveIntensity: 0.4,
    });
    const columnGeo = new THREE.CylinderGeometry(0.95, 1.15, 6.2, 8, 6);
    // (turned so one face looks straight at the doorway: the first symbol is the one he sees coming in)
    columnGeo.applyMatrix4(new THREE.Matrix4().makeRotationY(doorAngle - Math.PI / 8));
    columnGeo.translate(cx, 0.25 + 3.1, cz);
    const column = new THREE.Mesh(columnGeo, this.columnMaterial);
    column.name = 'chamber column';
    this.group.add(column);
    this.disposables.push(columnGeo, this.columnMaterial, this.veins);
    // the crown ring at its top, glowing faintly
    this.crownMaterial = new THREE.MeshBasicMaterial({ color: 0x2a6fb8 });
    const crownGeo = new THREE.TorusGeometry(1.45, 0.1, 6, 32);
    crownGeo.rotateX(Math.PI / 2);
    crownGeo.translate(cx, 6.1, cz);
    const crown = new THREE.Mesh(crownGeo, this.crownMaterial);
    this.group.add(crown);
    this.disposables.push(crownGeo, this.crownMaterial);

    // ---- THE THREE SYMBOLS on the column's faces: toward the doorway, and 135 degrees round each way ----------------
    const faces = [0, 3, 5];
    COLUMN_SYMBOLS.forEach((seed, k) => {
      const a = doorAngle + (faces[k] * Math.PI) / 4;
      const r = 1.04;
      const centre = new THREE.Vector3(cx + Math.sin(a) * r, 1.65, cz + Math.cos(a) * r);
      const facing = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const ins: Inscription = { rows: [[seed]], known: new Set(), reconstructed: 0.92 };
      // (inlaid in a paler stone, so it reads on the dark column; the passage's carvings are cut into pale rock)
      const carved = new THREE.CanvasTexture(inlayCanvas(seed));
      carved.colorSpace = THREE.SRGBColorSpace;
      const glowPic = new THREE.CanvasTexture(inscriptionGlowCanvas(ins, 256, 256, 0.05, 700 + k));
      glowPic.colorSpace = THREE.SRGBColorSpace;
      const material = new THREE.MeshStandardMaterial({
        map: carved, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
        emissive: new THREE.Color(0x5ee8c8), emissiveMap: glowPic, emissiveIntensity: 0,
      });
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), material);
      panel.position.copy(centre);
      panel.lookAt(centre.x + facing.x, centre.y, centre.z + facing.z);
      panel.name = `column symbol ${k + 1}`;
      this.group.add(panel);
      this.disposables.push(carved, glowPic, material, panel.geometry);
      // (the scanner's spot: on the floor-level line out from the face, so "near it" is measured from his feet)
      let lit = 0;
      this.symbols.push({
        id: `column${k + 1}`, at: centre, facing, inscription: ins,
        setGlow: (amount: number) => { material.emissiveIntensity = Math.max(lit, Math.min(1.6, amount * 1.6)); },
      });
      this.symbolLit.push((v: number) => { lit = v; material.emissiveIntensity = Math.max(material.emissiveIntensity, v); });
    });

    // ---- THE FRIEZE: a band of symbols all round the top of the wall, each able to light alone ------------------------
    {
      const carvedAtlas = friezeAtlas(false), glowAtlas = friezeAtlas(true);
      const count = Math.floor((2 * Math.PI * R) / FRIEZE.apart);
      this.friezeCount = count;
      const positions = new Float32Array(count * 6 * 3), uvs = new Float32Array(count * 6 * 2), colours = new Float32Array(count * 6 * 3);
      const rf = R - 0.06, cells = FRIEZE_SEEDS.length;
      for (let k = 0; k < count; k++) {
        // (the same few symbols over and over, each time a near-variant: 205-ish, 418-ish, 101-ish, then another)
        const group = k % 4, round = Math.floor(k / 4);
        const cell = group < 3 ? group * 3 + ((round * (group + 1)) % 3) : 9 + (round % 7);
        const a0 = doorAngle + Math.PI + ((k + 0.12) * 2 * Math.PI) / count, a1 = doorAngle + Math.PI + ((k + 0.88) * 2 * Math.PI) / count;
        const corner = (a: number, y: number): number[] => [cx + Math.sin(a) * rf, y, cz + Math.cos(a) * rf];
        const quad = [corner(a1, FRIEZE.bottom), corner(a0, FRIEZE.bottom), corner(a1, FRIEZE.top), corner(a0, FRIEZE.bottom), corner(a0, FRIEZE.top), corner(a1, FRIEZE.top)];
        const u0 = cell / cells, u1 = (cell + 1) / cells;
        const uv = [[u0, 0], [u1, 0], [u0, 1], [u1, 0], [u1, 1], [u0, 1]];
        for (let v = 0; v < 6; v++) {
          positions.set(quad[v], (k * 6 + v) * 3);
          uvs.set(uv[v], (k * 6 + v) * 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      faceInward(g, inward);
      g.computeVertexNormals();
      const carvedMat = new THREE.MeshStandardMaterial({ map: carvedAtlas, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const carvedMesh = new THREE.Mesh(g, carvedMat);
      carvedMesh.name = 'chamber frieze';
      this.group.add(carvedMesh);
      // (the glow layer: the same quads, the white symbols, added on; each quad's colour says how lit it is)
      const glowGeo = g.clone();
      this.friezeGlow = new THREE.BufferAttribute(colours, 3);
      glowGeo.setAttribute('color', this.friezeGlow);
      const glowMat = new THREE.MeshBasicMaterial({ map: glowAtlas, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const glowMesh = new THREE.Mesh(glowGeo, glowMat);
      glowMesh.renderOrder = 3;
      this.group.add(glowMesh);
      this.friezeLit = new Float32Array(count);
      this.disposables.push(carvedAtlas, glowAtlas, g, glowGeo, carvedMat, glowMat);
    }

    // ---- THE FLOOR'S CARVED RINGS AND SPOKES: dark grooves (they glow blue as the symbols light) --------------------
    {
      const parts2: THREE.BufferGeometry[] = [];
      for (const r of [4.2, 7.6, 11.2]) {
        const ring = new THREE.RingGeometry(r - 0.06, r + 0.06, 96);
        ring.rotateX(-Math.PI / 2);
        ring.translate(cx, 0.012, cz);
        parts2.push(ring);
      }
      for (let k = 0; k < 12; k++) {
        const a = doorAngle + (k * Math.PI) / 6 + Math.PI / 12;
        const spoke = new THREE.PlaneGeometry(0.1, 8.4);
        spoke.rotateX(-Math.PI / 2);
        spoke.translate(0, 0, 3.0 + 4.2);
        spoke.applyMatrix4(new THREE.Matrix4().makeRotationY(a));
        spoke.translate(cx, 0.012, cz);
        parts2.push(spoke);
      }
      const merged = mergeGeometries(parts2.map((p) => { p.deleteAttribute('uv'); p.deleteAttribute('normal'); return p.index ? p.toNonIndexed() : p; }));
      for (const p of parts2) p.dispose();
      this.grooveMaterial = new THREE.MeshBasicMaterial({ color: 0x0a0b0d });
      const grooves = new THREE.Mesh(merged, this.grooveMaterial);
      grooves.name = 'chamber grooves';
      this.group.add(grooves);
      this.disposables.push(merged, this.grooveMaterial);
    }

    // ---- WHAT GLOWS BY ITSELF: the mechanism's crack, the laptop's screen and the lamp's face ----------------------
    {
      this.crackGlow = new THREE.MeshBasicMaterial({ color: 0x3f9dff });
      const gap = new THREE.BoxGeometry(0.02, 0.07, 0.26);
      gap.applyMatrix4(new THREE.Matrix4().makeRotationY(mechFace).multiply(new THREE.Matrix4().makeRotationX(-0.55)));
      gap.translate(dialAt[1].x, dialAt[1].y, dialAt[1].z);
      const crackMesh = new THREE.Mesh(gap, this.crackGlow);
      this.group.add(crackMesh);
      this.screenMaterial = new THREE.MeshBasicMaterial({ color: 0x9fdcff });
      const screen = new THREE.PlaneGeometry(0.32, 0.2);
      const face = camp.angle + Math.PI;
      screen.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.25));
      screen.applyMatrix4(new THREE.Matrix4().makeRotationY(face));
      screen.translate(camp.x - Math.sin(face) * 0.1, 0.67, camp.z - Math.cos(face) * 0.1);
      const lampFace = new THREE.PlaneGeometry(0.34, 0.22);
      lampFace.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(cx - lampAt.x, cz - lampAt.z)));
      const ld = Math.hypot(cx - lampAt.x, cz - lampAt.z);
      lampFace.translate(lampAt.x + ((cx - lampAt.x) / ld) * 0.105, 1.98, lampAt.z + ((cz - lampAt.z) / ld) * 0.105);
      const glowing = new THREE.Mesh(mergeGeometries([screen.toNonIndexed(), lampFace.toNonIndexed()]), this.screenMaterial);
      this.group.add(glowing);
      this.disposables.push(gap, this.crackGlow, screen, lampFace, glowing.geometry, this.screenMaterial);
    }

    // ---- THE LIGHTS: the structure's blue, and the expedition's work lamp on it (made now and never removed: a light
    //      added later would rebuild every shader, a hitch on a phone) ---------------------------------------------
    this.glow = new THREE.PointLight(0x4fa6ff, 0, 22, 2);
    this.glow.position.set(cx, 2.6, cz);
    this.group.add(this.glow);
    this.lamp = new THREE.SpotLight(0xfff1dc, 0, 40, 0.5, 0.55, 1);
    this.lamp.position.set(lampAt.x, 1.98, lampAt.z);
    this.lamp.target.position.set(cx, 2.6, cz);
    this.lamp.castShadow = false;
    this.group.add(this.lamp, this.lamp.target);

    // ---- THE BARRIER (out of the doorway's lintel) and THE ARCH'S SLAB (sinking into the floor) --------------------
    {
      const slabColour = colourOf(0.75);
      const barrier = painted(new THREE.BoxGeometry(this.door.half * 2 + 0.12, 1, 0.42, 3, 6, 1), slabColour);
      barrier.computeVertexNormals();
      this.barrierMesh = new THREE.Mesh(barrier, this.stoneMaterial);
      this.barrierMesh.rotation.y = this.door.angle;
      const bAlong = R - 0.22;
      this.barrierMesh.position.set(cx + this.door.outX * bAlong, this.door.height, cz + this.door.outZ * bAlong);
      this.barrierMesh.visible = false;
      this.barrierMesh.name = 'chamber barrier';
      this.group.add(this.barrierMesh);
      const slab = painted(new THREE.BoxGeometry(this.arch.half * 2 + 0.1, 1, 0.5, 4, 8, 1), slabColour);
      slab.computeVertexNormals();
      this.archSlab = new THREE.Mesh(slab, this.stoneMaterial);
      this.archSlab.rotation.y = this.arch.angle;
      const sAlong = R - 0.2;
      this.archSlab.position.set(cx + this.arch.outX * sAlong, this.arch.height / 2, cz + this.arch.outZ * sAlong);
      this.archSlab.scale.y = this.arch.height;
      this.archSlab.name = 'chamber arch slab';
      this.group.add(this.archSlab);
      this.disposables.push(barrier, slab);
    }

    // ---- DUST (falling from the dome while it shakes) and STONES (a few, falling near the doorway) -----------------
    {
      const COUNT = 420;
      const positions = new Float32Array(COUNT * 3);
      this.dustFall = new Float32Array(COUNT);
      const random = seeded(99);
      for (let i = 0; i < COUNT; i++) {
        const a = random() * Math.PI * 2, r = Math.sqrt(random()) * (R - 1);
        positions[i * 3] = cx + Math.sin(a) * r;
        positions[i * 3 + 1] = random() * 12;
        positions[i * 3 + 2] = cz + Math.cos(a) * r;
        this.dustFall[i] = 0.6 + random() * 1.6;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const material = new THREE.PointsMaterial({ color: 0x8a7a66, size: 0.05, transparent: true, opacity: 0.55, depthWrite: false });
      this.dust = new THREE.Points(g, material);
      this.dust.visible = false;
      this.dust.frustumCulled = false;
      this.group.add(this.dust);
      this.disposables.push(g, material);
      const stoneGeo = new THREE.DodecahedronGeometry(0.16, 0);
      this.stones = new THREE.InstancedMesh(stoneGeo, this.stoneMaterial, 9);
      this.stones.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(9 * 3).fill(0.6), 3);
      this.stones.visible = false;
      this.stones.frustumCulled = false;
      this.group.add(this.stones);
      for (let k = 0; k < 9; k++) this.stoneState.push({ x: 0, y: 0, z: 0, vy: 0, spin: 0, landed: false, on: false });
      // (a stone without the stone's own colours: give its geometry the attribute the material asks for)
      const n = (stoneGeo.attributes.position as THREE.BufferAttribute).count;
      stoneGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.5), 3));
      this.disposables.push(stoneGeo);
    }

    // THE EXPEDITION'S SPOTS round the structure (expedition.ts): leader by the doorway's face, a researcher at the
    // column's left with the scanner, a surveyor by the camp
    const spot = (round: number, r: number) => { const p = at(round, r); return { x: p.x, z: p.z, yaw: Math.atan2(cx - p.x, cz - p.z) }; };
    this.spots = [spot(0.32, 4.3), spot(-0.95, 4.0), spot(-0.3, 7.4)];
  }

  /** (the column's three symbols each lit to stay: set as they light one by one) */
  private readonly symbolLit: ((v: number) => void)[] = [];

  /** Is a quad of the wall at angle `a`, height `y` inside this opening's hole? */
  private inHole(o: Opening, a: number, y: number): boolean {
    let d = a - o.angle;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return Math.abs(d) * CHAMBER.radius < o.half + 0.35 && y < o.height + 0.25;
  }

  /** How rough the rock is at angle `a`, height `y`: smooth by the openings (their frames lie on it), else 1. */
  private roughnessAt(a: number, y: number): number {
    let rough = 1;
    for (const o of [this.door, this.arch]) {
      if (!o) continue;
      let d = a - o.angle;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const off = Math.max(Math.abs(d) * CHAMBER.radius - o.half - 1.3, y - o.height - 1.0);
      rough = Math.min(rough, Math.max(0.1, Math.min(1, off / 1.2)));
    }
    // (and under the frieze, so its band lies on the wall)
    if (y > FRIEZE.bottom - 0.4 && y < FRIEZE.top + 0.4) rough = Math.min(rough, 0.25);
    return rough;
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
      if (along >= R + CHAMBER.wallThick && along < R + 60 && Math.abs(lat) < 40 && y > -80 && y < 30 && (y > room || along > R + CHAMBER.ledgeOut + 0.3 || Math.abs(lat) > o.half + 0.4)) return true;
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
      if (Math.abs(lat) < half - room && y < Math.min(o.height * (1 - this.barrier), along > R ? 2.8 : o.height) - room) return true;
    }
    return false;
  }

  // ---- The story's parts ----------------------------------------------------------------------------------------------

  /** Light the column's symbol `k` (0..2) to stay lit (as the symbols light one by one). */
  lightSymbol(k: number, amount = 1): void { this.symbolLit[k]?.(amount * 1.6); }

  /** How many of the frieze's symbols round the room (each can light alone). */
  get friezeSymbols(): number { return this.friezeCount; }

  /** Light the frieze's symbol `k` (0 .. friezeSymbols - 1), 0 .. 1. */
  lightFrieze(k: number, amount = 1): void {
    if (k < 0 || k >= this.friezeCount) return;
    this.friezeLit[k] = amount;
    this.friezePaint(k);
  }

  private friezePaint(k: number): void {
    const v = this.friezeLit[k] * this.lights;
    for (let i = 0; i < 6; i++) this.friezeGlow.setXYZ(k * 6 + i, 0.37 * v, 0.91 * v, 0.78 * v);
    this.friezeGlow.needsUpdate = true;
  }

  /** The barrier starts down out of the doorway's lintel (Scene 3); the doorway is shut to walking from now on. */
  startSeal(): void { this.sealing = true; this.doorOpen = false; this.barrierMesh.visible = true; }
  get sealed(): boolean { return this.barrier >= 1; }
  /** The story lowers it itself (Lena's rescue): 0 up .. 1 shut; at 1 it slams (`onSealed`). `startSeal` first. */
  setBarrier(down: number): void { this.barrierHeld = true; this.barrier = Math.max(0, Math.min(1, down)); this.layBarrier(); }
  private barrierHeld = false;
  /** How much room is left under it, metres. */
  get barrierGap(): number { return Math.max(0, (1 - this.barrier) * this.door.height); }
  /** Once the story has let go of it, the barrier comes down as it did (`startSeal`). */
  private layBarrier(): void {
    const h = this.barrier * (this.door.height + 0.05);
    this.barrierMesh.scale.y = Math.max(0.001, h);
    this.barrierMesh.position.y = this.door.height - h / 2;
    if (this.barrier >= 1 && this.sealing) { this.sealing = false; this.onSealed?.(); }
  }
  /** A great block falls at (x, z): resolves as it lands; it lies there, in the way, from then on. */
  dropBlock(x: number, z: number): Promise<void> {
    this.dropStones(x, z, 3);
    this.shed(2);
    return new Promise((done) => { this.landing = { left: 0.8, done }; });
  }
  private landing: { left: number; done: () => void } | null = null;

  /** The arch's slab starts sinking into the floor (Scene 3); the arch opens once it is low enough. */
  openArch(): void { this.sinking = true; }

  /** Dust from the dome for `seconds` (the chamber shaking). */
  shed(seconds: number): void { this.dustLeft = Math.max(this.dustLeft, seconds); this.dust.visible = true; }

  /** Stones fall: `count` of them, round (x, z), from the dome. */
  dropStones(x: number, z: number, count: number): void {
    let n = 0;
    for (const s of this.stoneState) {
      if (s.on || n >= count) continue;
      const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 3.2;
      s.x = x + Math.sin(a) * r; s.z = z + Math.cos(a) * r;
      s.y = 7 + Math.random() * 4; s.vy = 0; s.spin = Math.random() * 6; s.on = true; s.landed = false;
      n++;
    }
    if (n) this.stones.visible = true;
  }

  /**
   * Once a frame: the veins move, the light breathes with the energy, the barrier and the slab move, the dust falls.
   * `john` is where he stands (the barrier comes down quicker when he is near it: the escape he cannot win), and
   * `fastAllowed` says whether it may yet (not until the expedition is through).
   */
  update(dt: number, john: { x: number; z: number }, fastAllowed: boolean): void {
    this.time += dt;
    const on = this.lights;
    const e = this.energy;
    // THE VEINS move up under the column's surface; quicker and brighter as the energy rises
    this.veins.offset.y -= dt * (0.025 + 0.09 * e);
    const breath = 0.8 + 0.2 * Math.sin(this.time * (1.2 + 3 * e));
    this.columnMaterial.emissiveIntensity = (0.25 + 1.6 * e) * breath * on;
    this.crownMaterial.color.setRGB(0.1 + 0.25 * e * on * breath, 0.25 + 0.5 * e * on * breath, 0.45 + 0.55 * e * on * breath).multiplyScalar(Math.max(0.15, on));
    this.glow.intensity = (3 + 22 * e) * breath * on;
    this.lamp.intensity = 26 * on * (on < 1 ? 0.6 + 0.4 * Math.sin(this.time * 47) : 1);
    this.crackGlow.color.setRGB(0.25 * (0.4 + e) * on * breath, 0.62 * (0.4 + e) * on * breath, 1.0 * (0.4 + e) * on * breath);
    this.screenMaterial.color.setRGB(0.62 * on, 0.86 * on, 1 * on);
    // (the grooves in the floor fill with blue light as the energy gets high)
    const g = Math.max(0, e - 0.55) / 0.45 * on * breath;
    this.grooveMaterial.color.setRGB(0.04 + 0.2 * g, 0.045 + 0.45 * g, 0.05 + 0.9 * g);
    if (on < 1) for (let k = 0; k < this.friezeCount; k++) if (this.friezeLit[k] > 0) this.friezePaint(k);

    // THE BARRIER: down out of the lintel; MUCH quicker once he is near it (he cannot reach it: never a fail)
    if (this.landing && (this.landing.left -= dt) <= 0) { const { done } = this.landing; this.landing = null; done(); }
    if (this.sealing && this.barrier < 1 && !this.barrierHeld) {
      const near = Math.hypot(john.x - this.doorAt.x, john.z - this.doorAt.z) < 5.5;
      this.barrier = Math.min(1, this.barrier + dt * (near && fastAllowed ? 2.4 : 0.115));
      this.layBarrier();
    }
    // THE ARCH'S SLAB sinks into the floor; the arch opens once it is under his knees
    if (this.sinking && this.archSunk < 1) {
      this.archSunk = Math.min(1, this.archSunk + dt / 6.5);
      const h = (1 - this.archSunk) * this.arch.height;
      this.archSlab.scale.y = Math.max(0.001, h);
      this.archSlab.position.y = h / 2;
      if (this.archSunk > 0.9) this.archOpen = true;
      if (this.archSunk >= 1) { this.archSlab.visible = false; this.sinking = false; }
    }
    // DUST: falling, drifting, round again from the dome
    if (this.dustLeft > 0) {
      this.dustLeft -= dt;
      const pos = this.dust.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - this.dustFall[i] * dt;
        if (y < 0) y += 12;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      (this.dust.material as THREE.PointsMaterial).opacity = 0.55 * Math.min(1, this.dustLeft / 1.5);
      if (this.dustLeft <= 0) this.dust.visible = false;
    }
    // STONES: falling, landing, staying where they land
    if (this.stones.visible) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), axis = new THREE.Vector3(0.3, 1, 0.5).normalize();
      this.stoneState.forEach((st, k) => {
        if (!st.on) { m.makeScale(0, 0, 0); this.stones.setMatrixAt(k, m); return; }
        if (!st.landed) {
          st.vy -= 9.8 * dt;
          st.y += st.vy * dt;
          st.spin += dt * 5;
          if (st.y <= 0.12) { st.y = 0.12; st.landed = true; }
        }
        q.setFromAxisAngle(axis, st.spin);
        m.compose(p.set(st.x, st.y, st.z), q, s.setScalar(0.7 + chance(k, 9) * 0.8));
        this.stones.setMatrixAt(k, m);
      });
      this.stones.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.disposables) d.dispose();
    this.glow.dispose();
    this.lamp.dispose();
    this.stones.dispose();
  }
}

/** The crack's half width just behind the doorway, less a little (the camera in the doorway's last metre). */
const CRACK_ROOM_HALF = 0.9;
