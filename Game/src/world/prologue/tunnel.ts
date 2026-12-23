// ============================================================================
// tunnel.ts -- SCENE 1 OF THE PROLOGUE: THE PASSAGE BENEATH THE ISLAND.
//
// Joshua's opening demo, Scene 1, "Beneath the Island": "A flashlight flickers on. Ancient passageways stretch ahead.
// Roots hang from overhead cracks, and geometric markings cover the stone walls." John walks it to rejoin the expedition,
// scanning markings on the way; it ends in a narrow crack, blue light spilling through it, into the chamber (chamber.ts).
//
// ALL MADE IN CODE, nothing to download (2026-12-23; before that a blockout of plain faceted arches):
//
//   THE PATH      a winding line on the ground (PATH below), about 100 m, its width and height changing along it.
//                 Smoothed into a curve and cut into "rings" every half metre: what stops him, what the camera and the beam
//                 keep to, is worked out on these.
//   THE ROCK      round every ring an ARCH: walls that rise nearly straight and round over at the top (a "superellipse").
//                 The rock is drawn standing back from that smooth arch, never in front of it, so the arch is the nearest it
//                 ever comes and the walls that stop him can trust it: level beds of uneven thickness broken along their
//                 length (rockNoise.ts `beds`), each its own tone, damp running down it here and there.
//   WORKED ARCHES old ribs of cut stone, a little proud of the rock, some of their blocks gone: someone made this place.
//   THE FLOOR     packed earth, pools lying in it, scree and fallen stone along the foot of the walls (outside his lane).
//   ROOTS         hanging in bundles from cracks in the roof, a few creeping down the walls.
//   MARKINGS      tablets of paler stone set in the walls, the symbols cut into them (carvings.ts). Three can be SCANNED
//                 (the story's own); the rest are only seen. As the scanner reads one, the symbols light behind a bright
//                 line that sweeps across them.
//   THE CRACK     the last 10 m: the passage pinches to a cleft a man edges through, then opens to the doorway.
//
// DRAWN IN LENGTHS of about 12 m, each one thing to draw: the ones behind the camera or lost in the dark are not drawn
// (`showFrom`).
//
// What else the game asks of it: where he can stand (`walls`, given to his movement), how far along the passage he is
// (`progressAt`, the story's triggers), and whether a point is in the open (`insideAt`: the camera, the beam).
//
// Units are metres; Y up; the floor is flat at y = 0 where he walks (his feet need no ground-height lookups here).
// ============================================================================

import * as THREE from 'three';
import type { Walls } from '../../input/playerMotion';
import type { GroundPoint } from '../collision';
import { HEROINE_RADIUS } from '../collision';
import { drawInscription, type Inscription } from '../../story/glyphs';
import { CAVE } from './caveLight';
import { carvingPicture, placeIn, type Carving } from './carvings';
import type { CaveDust } from './dust';
import { beds, hash3, noise3, rock, type Bed } from './rockNoise';
import { look, StonePile, type Look } from './stoneKit';
import { MOST_GLOWS, placeLight, stoneMaterial, type PlaceLight } from './stoneMaterial';

/** A point the passage goes through: where (x, z), its half width and its height (metres). */
interface PathPoint { readonly x: number; readonly z: number; readonly hw: number; readonly h: number }

/**
 * THE PASSAGE, start to end. It starts at a dead end (behind where John stands), narrows and widens, squeezes under roots
 * in the middle, and opens out toward its end; then the last three points are the way through the CRACK to the chamber's
 * doorway (its width there: CRACK). GAME TUNING.
 */
const PATH: readonly PathPoint[] = [
  { x: 0, z: -3, hw: 1.9, h: 3.0 },
  { x: 0, z: 8, hw: 1.7, h: 2.9 },
  { x: 2.5, z: 20, hw: 1.6, h: 2.8 },
  { x: 9, z: 31, hw: 2.2, h: 3.4 },
  { x: 12, z: 44, hw: 1.45, h: 2.6 },
  { x: 7, z: 56, hw: 1.6, h: 2.8 },
  { x: 4, z: 69, hw: 2.3, h: 3.5 },
  { x: 9, z: 82, hw: 2.7, h: 3.9 },
  { x: 13, z: 91, hw: 3.0, h: 4.3 },
  { x: 14.6, z: 94.6, hw: 3.0, h: 4.3 },
  { x: 15.8, z: 97.3, hw: 3.0, h: 4.3 },
  { x: 17.0, z: 100.0, hw: 3.0, h: 4.3 },
];
/** Which of PATH's points is the passage's old end, where the crack begins (Scene 1's "passage's end"). */
const CRACK_POINT = 8;
/**
 * THE CRACK, by how far into it (a share of its length): half width, height, and the arch's shape there (3 straight walls and
 * a flat roof, under 2 a cleft pinched at the top). He is kept 0.45 m round (playerMotion), so where it is narrowest he
 * walks its middle line.
 */
const CRACK: readonly { readonly at: number; readonly hw: number; readonly h: number; readonly power: number }[] = [
  { at: 0, hw: 3.0, h: 4.3, power: 3 }, { at: 0.24, hw: 1.55, h: 4.0, power: 2.4 }, { at: 0.42, hw: 0.72, h: 3.6, power: 1.75 },
  { at: 0.68, hw: 0.64, h: 3.4, power: 1.7 }, { at: 0.84, hw: 1.05, h: 3.2, power: 2.4 }, { at: 0.95, hw: 1.2, h: 3.2, power: 3 }, { at: 1, hw: 1.2, h: 3.2, power: 3 },
];

/** How far apart the rings are along the passage (metres), for walking, the camera and the beam. */
const RING_STEP = 0.5;
/** The drawn rock: how far apart its points are along the passage (metres), and how many go round each arch. */
const DRAWN_STEP = 0.24;
const DRAWN_ROUND = 44;
/** One drawn length of the passage (metres), and how far off the dark has swallowed it. */
const LENGTH = 12;
const LOST_FROM = 32;
/** The arch's shape: 2 is a half ellipse; higher, its walls stand straighter and its roof is flatter. */
const ARCH_POWER = 3;
/** How far the rock may stand back past the smooth arch (metres): its roughness. */
const ROCK_OUT = 0.52;
/** How far short of the smooth arch his middle stops (beyond his own size), so he never brushes the rock. */
const WALL_ROOM = 0.12;
/** The worked arches: how far along each is (metres), clear of every marking. */
const RIBS = [11, 19, 35.6, 46, 57, 69.4, 80, 90.2] as const;
const RIB = { wide: 0.56, proud: 0.05, deep: 0.42 } as const;
/** One reading of the scanner sweeps a marking in this long (the story's SCAN_SECONDS), seconds; and its glow then dies in this long. */
const SWEEP_SECONDS = 2.4;
const AFTERGLOW = 1.3;

/** One marking panel, as the story knows it. */
export interface Marking {
  /** Its name in the story (`markingA`...). */
  readonly id: string;
  /** Can it be scanned (the story's own), or is it only seen? */
  readonly scannable: boolean;
  /** Where its middle is, and the way its face looks (into the passage). */
  readonly at: THREE.Vector3;
  readonly facing: THREE.Vector3;
  /** How far along the passage it is (metres from the start). */
  readonly s: number;
  readonly inscription: Inscription;
  /** Set how much it glows, 0 (not at all) .. 1; over 0.5 the scanner is reading it: the light sweeps across it. */
  setGlow(amount: number): void;
}

/** The passage's markings: where they are along it (metres), which wall (+1 left, -1 right), size, and what is carved. */
const MARKINGS: readonly { id: string; s: number; side: 1 | -1; y: number; w: number; h: number; scannable: boolean; worn: number; ins: Inscription }[] = [
  // (the one the story needs: John's "These markings weren't in the original survey")
  {
    id: 'markingA', s: 23, side: 1, y: 1.4, w: 1.7, h: 0.95, scannable: true, worn: 0.25,
    ins: { rows: [[101, 205, 312, 101, 418, 523], [205, 330, 101, 612, 205, 341], [418, 101, 223, 507, 101, 312]], known: new Set([101, 205, 312, 418]), reconstructed: 0.58 },
  },
  // (two more, to find: some of the same symbols, some not quite the same)
  {
    id: 'markingB', s: 40, side: -1, y: 1.3, w: 1.4, h: 0.8, scannable: true, worn: 0.45,
    ins: { rows: [[205, 101, 344, 418, 109], [312, 205, 101, 433, 205]], known: new Set([101, 205, 312, 418]), reconstructed: 0.41 },
  },
  {
    id: 'markingC', s: 63, side: 1, y: 1.5, w: 1.3, h: 1.0, scannable: true, worn: 0.6,
    ins: { rows: [[101, 650, 655, 101], [618, 101, 640, 612], [101, 601, 101, 677]], known: new Set([101]), reconstructed: 0.33 },
  },
  // (only seen: the walls are covered in them)
  { id: 'decor1', s: 7, side: -1, y: 1.6, w: 0.9, h: 0.55, scannable: false, worn: 0.7, ins: { rows: [[101, 220, 335], [440, 101, 205]], known: new Set(), reconstructed: 0 } },
  { id: 'decor2', s: 15, side: 1, y: 0.9, w: 0.8, h: 0.5, scannable: false, worn: 0.8, ins: { rows: [[312, 418, 101]], known: new Set(), reconstructed: 0 } },
  { id: 'decor3', s: 31, side: -1, y: 1.8, w: 1.0, h: 0.6, scannable: false, worn: 0.65, ins: { rows: [[523, 101, 205, 312], [101, 344, 101, 205]], known: new Set(), reconstructed: 0 } },
  { id: 'decor4', s: 51, side: 1, y: 1.1, w: 0.9, h: 0.5, scannable: false, worn: 0.75, ins: { rows: [[205, 612, 101]], known: new Set(), reconstructed: 0 } },
  { id: 'decor5', s: 74, side: -1, y: 1.7, w: 1.1, h: 0.65, scannable: false, worn: 0.5, ins: { rows: [[101, 205, 312, 418], [523, 101, 640, 101]], known: new Set(), reconstructed: 0 } },
  { id: 'decor6', s: 85, side: 1, y: 1.4, w: 1.2, h: 0.7, scannable: false, worn: 0.4, ins: { rows: [[101, 101, 205, 101], [312, 101, 418, 101]], known: new Set(), reconstructed: 0 } },
];

/** Where each marking lies in the carvings' picture (points), in MARKINGS' order. */
const PICTURE = { w: 1024, h: 800 } as const;
const CELLS: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 512, 286], [512, 0, 512, 292], [0, 292, 384, 296],
  [0, 592, 288, 176], [288, 592, 256, 160], [544, 592, 266, 160], [812, 592, 212, 118], [384, 292, 320, 188], [704, 292, 320, 186],
];

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** The smooth arch's wall at height `y` (0 at the floor): how far out from the middle it is. */
function wallOut(hw: number, h: number, y: number, power = ARCH_POWER): number {
  const k = Math.min(1, Math.max(0, y / h));
  return hw * Math.pow(1 - Math.pow(k, power), 1 / power);
}

/** The rock's own tones, dark beds to pale ones (its colour in white light). */
const TONES = [[0.115, 0.108, 0.106], [0.15, 0.135, 0.122], [0.205, 0.176, 0.146], [0.24, 0.202, 0.158], [0.275, 0.246, 0.205]] as const;
const TABLET = look([0.33, 0.3, 0.255], 0.62);
const RIB_TONE = [0.235, 0.214, 0.186] as const;

/** Where a point of the passage is, by how far along it, how far to the left of its middle line, and how high. */
interface Along { x: number; z: number; tx: number; tz: number; hw: number; h: number; power: number }

export class Tunnel {
  /** Everything to draw: the rock in lengths, the carvings, the light in the crack. */
  readonly group = new THREE.Group();
  /** What stops him (given to his movement, input/playerMotion.ts). */
  readonly walls: Walls;
  /** Where he starts: a little way from the dead end, facing along the passage. */
  readonly start: { x: number; z: number; yaw: number };
  /** How long the passage is (metres). */
  readonly length: number;
  readonly markings: readonly Marking[];
  /** The way into the chamber: the crack's far end, where it comes out into the chamber (the doorway). */
  readonly gapAt = new THREE.Vector3();
  /** How far along the passage the crack begins (metres): the old end of the passage, Scene 1's end. */
  readonly crackFrom: number;
  /** The passage's last ring (the crack's end, at the chamber's doorway) and the way it runs there (into the chamber). */
  readonly endAt: { readonly x: number; readonly z: number };
  readonly endDir: { readonly x: number; readonly z: number };
  /** The crack's half width and height at its end (the chamber's doorway is cut to fit round it). */
  readonly endHalfWidth: number;
  readonly endHeight: number;
  /** What falls from its roof (underground.ts gives it). */
  dust: CaveDust | null = null;
  /** The lights its stone is lit by, besides the flashlight. */
  readonly light: PlaceLight;

  // The rings (one per RING_STEP along the passage): middle, direction along, half width, height, the arch's shape, distance along.
  private readonly px: number[] = [];
  private readonly pz: number[] = [];
  private readonly tx: number[] = [];
  private readonly tz: number[] = [];
  private readonly hw: number[] = [];
  private readonly ht: number[] = [];
  private readonly power: number[] = [];
  private readonly sAt: number[] = [];
  /** The ring nearest him last frame: every search starts near it. */
  private hint = 0;
  /** The drawn lengths, and from where to where each runs (metres along). */
  private readonly lengths: { readonly mesh: THREE.Mesh; readonly from: number; readonly to: number }[] = [];
  private readonly glowLight: THREE.PointLight;
  /** How strong the crack's blue light is, 0..1 (the story turns it down when the lights go out). */
  private glowLevel = 1;
  private time = 0;
  /** Each marking's glow: what the story asks, the scanner's sweep across it, and how lit it is now. */
  private readonly glows: { asked: number; reading: number; sweep: number; lit: number }[] = [];
  private readonly glowNumbers = Array.from({ length: MOST_GLOWS }, () => new THREE.Vector2(0, 2));
  private readonly disposables: { dispose(): void }[] = [];

  constructor() {
    // 1. THE PATH, smoothed and cut into rings
    const curve = new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(p.x, 0, p.z)), false, 'centripetal');
    const total = curve.getLength();
    const rings = Math.max(2, Math.round(total / RING_STEP));
    const point = new THREE.Vector3(), along = new THREE.Vector3();
    const crackT = CRACK_POINT / (PATH.length - 1);
    let crackFrom = total;
    for (let i = 0; i <= rings; i++) {
      const u = i / rings;
      const t = curve.getUtoTmapping(u, 0);
      curve.getPoint(t, point);
      curve.getTangent(t, along);
      // (the width and height between the path's own points, by how far between them this ring is)
      const f = t * (PATH.length - 1), k = Math.min(PATH.length - 2, Math.floor(f)), m = f - k;
      const part = m * m * (3 - 2 * m);
      this.px.push(point.x); this.pz.push(point.z);
      const flat = Math.hypot(along.x, along.z) || 1;
      this.tx.push(along.x / flat); this.tz.push(along.z / flat);
      this.hw.push(mix(PATH[k].hw, PATH[k + 1].hw, part));
      this.ht.push(mix(PATH[k].h, PATH[k + 1].h, part));
      this.power.push(ARCH_POWER);
      this.sAt.push(u * total);
      if (t >= crackT && crackFrom === total) crackFrom = u * total;
    }
    this.length = total;
    this.crackFrom = crackFrom;
    // (the crack's own shape)
    for (let i = 0; i <= rings; i++) {
      const into = (this.sAt[i] - crackFrom) / (total - crackFrom);
      if (into <= 0) continue;
      const k = Math.max(0, CRACK.findIndex((c) => c.at >= into) - 1), a = CRACK[k], b = CRACK[k + 1], m = smooth(a.at, b.at, into);
      this.hw[i] = mix(a.hw, b.hw, m); this.ht[i] = mix(a.h, b.h, m); this.power[i] = mix(a.power, b.power, m);
    }
    const startRing = Math.round(2.5 / RING_STEP);
    this.start = { x: this.px[startRing], z: this.pz[startRing], yaw: Math.atan2(this.tx[startRing], this.tz[startRing]) };

    // 2. ITS LIGHTS: the beam's own bounce off the rock, and the chamber's blue along the crack
    this.light = { ...placeLight(), uSecondAt: CAVE.uBounceAt, uSecondColour: CAVE.uBounceColour };
    this.light.uSecondShape.value.set(-2, -1, 11, 1.15);
    const end = this.ringCount - 1;
    const ex = this.px[end], ez = this.pz[end], etx = this.tx[end], etz = this.tz[end];
    this.endAt = { x: ex, z: ez };
    this.endDir = { x: etx, z: etz };
    this.endHalfWidth = this.hw[end];
    this.endHeight = this.ht[end];
    this.gapAt.set(ex, 1.4, ez);
    const mouth = this.pointAt(mix(crackFrom, total, 0.3), { x: 0, z: 0, tx: 0, tz: 0 });
    this.light.uLineFrom.value.set(mouth.x, 1.3, mouth.z);
    this.light.uLineTo.value.set(ex, 1.7, ez);
    this.light.uLineShape.value.set(14, 1.3, 0.3);
    // (and one of three.js's own just inside the crack's end, for John and the team as they come through)
    this.glowLight = new THREE.PointLight(0x4fa6ff, 6, 14, 2);
    this.glowLight.position.set(ex - etx * 1.2, 1.6, ez - etz * 1.2);
    this.glowHome.copy(this.glowLight.position);
    this.group.add(this.glowLight);

    // 3. THE ROCK, in lengths
    const stone = stoneMaterial('passage', this.light);
    this.disposables.push(stone);
    for (let from = 0; from < total - 0.01; from += LENGTH) {
      let to = Math.min(total, from + LENGTH);
      if (total - to < LENGTH * 0.4) to = total;
      const pile = new StonePile();
      if (from === 0) this.deadEnd(pile);
      this.rock(pile, from, to);
      this.floor(pile, from, to);
      this.ribs(pile, from, to);
      this.rubble(pile, from, to);
      this.roots(pile, from, to);
      for (const [k, m] of MARKINGS.entries()) if (m.s >= from && m.s < to) this.tablet(pile, k);
      const mesh = new THREE.Mesh(pile.build(), stone);
      mesh.name = `passage ${Math.round(from)} m`;
      this.group.add(mesh);
      this.lengths.push({ mesh, from, to });
      this.disposables.push(mesh.geometry);
      if (to === total) break;
    }

    // 4. THE MARKINGS: the symbols cut into the tablets
    this.markings = MARKINGS.map((m, k) => {
      this.glows.push({ asked: 0, reading: 0, sweep: 2, lit: 0 });
      const { at, facing } = this.markingPlace(k), glow = this.glows[k];
      return { id: m.id, scannable: m.scannable, at, facing, s: m.s, inscription: m.ins, setGlow: (amount: number) => { glow.asked = amount; if (amount > 0.5) glow.reading = 0.3; } };
    });
    this.carve();

    this.walls = { move: (x, z, sx, sz, out) => this.move(x, z, sx, sz, out) };
  }

  private get ringCount(): number { return this.px.length; }

  // ---- Building -----------------------------------------------------------------------------------------------------

  /** The passage at `s` metres along: its middle, its way, its width, height and shape. */
  private readonly here: Along = { x: 0, z: 0, tx: 0, tz: 1, hw: 1, h: 1, power: 3 };
  private along(s: number, out: Along = this.here): Along {
    this.pointAt(s, out);
    const f = Math.min(this.ringCount - 1.001, Math.max(0, s / RING_STEP)), i = Math.floor(f), k = f - i;
    out.hw = mix(this.hw[i], this.hw[i + 1], k); out.h = mix(this.ht[i], this.ht[i + 1], k); out.power = mix(this.power[i], this.power[i + 1], k);
    return out;
  }
  /** A spot `lat` metres left of the middle line, `y` up. (Left is the way along turned a quarter.) */
  private spot(p: Along, lat: number, y: number, out: THREE.Vector3): THREE.Vector3 { return out.set(p.x + p.tz * lat, y, p.z - p.tx * lat); }

  /** How much the rock is smoothed near a marking (so its tablet lies in the wall): 0 flat .. 1 rough. */
  private roughnessNear(s: number, side: number, y: number): number {
    let rough = 1;
    for (const m of MARKINGS) {
      if (m.side !== side || Math.abs(s - m.s) > 2.5) continue;
      const along = Math.abs(s - m.s) - m.w / 2 - 0.05, up = Math.abs(y - m.y) - m.h / 2 - 0.05;
      rough = Math.min(rough, smooth(0, 0.45, Math.max(along, up)));
    }
    return rough;
  }

  /** The rock at `s` along and `k` (0..1) round the arch from the right foot over the roof to the left: how it lies there. */
  private readonly bedL: Bed = { back: 0, id: 0 };
  private readonly bedR: Bed = { back: 0, id: 0 };
  private readonly bed: Bed = { back: 0, id: 0 };
  private rockAt(p: Along, s: number, k: number, out: THREE.Vector3): Bed {
    const theta = -0.05 + (Math.PI + 0.1) * k, c = Math.cos(theta), sn = Math.sin(theta);
    const lat = -(Math.sign(c) || 1) * p.hw * Math.pow(Math.abs(c), 2 / p.power);
    const y = (sn >= 0 ? 1 : -1) * p.h * Math.pow(Math.abs(sn), 2 / p.power);
    // (each wall has its own beds; over the roof one runs into the other)
    const left = smooth(-0.3, 0.3, lat / p.hw);
    beds(s, y, 0.46, 5, this.bedL); beds(s, y, 0.52, 9, this.bedR);
    const back = this.bed.back = mix(this.bedR.back, this.bedL.back, left);
    this.bed.id = left > 0.5 ? this.bedL.id : this.bedR.id;
    const rough = Math.min(1, Math.max(0.3, p.hw / 1.5)) * this.roughnessNear(s, lat > 0 ? 1 : -1, y);
    const out0 = ROCK_OUT * rough * ((s > this.crackFrom ? 0.4 : 0.68) * back + 0.42 * rock(p.x + p.tz * lat, y * 1.3, p.z - p.tx * lat));
    // (out from the arch's middle: never in)
    const ox = lat / p.hw, oy = (y - p.h * 0.35) / p.h, l = Math.hypot(ox, oy) || 1;
    this.spot(p, lat + (ox / l) * out0, y + (oy / l) * out0, out);
    return this.bed;
  }

  /** The rock's colour, its damp and how open it lies, at a point of the wall. */
  private paintRock(out: Look, x: number, y: number, z: number, id: number, back: number): void {
    const n = noise3(x * 0.55, y * 0.55, z * 0.55), t = Math.min(3.999, Math.max(0, id * 3.4 + n * 1.1)), k = Math.floor(t), a = TONES[k], b = TONES[k + 1], m = t - k;
    // (soil has washed down over the foot of it)
    const soil = smooth(0.75, 0.05, y + 0.5 * (n - 0.5));
    out.tint[0] = mix(mix(a[0], b[0], m), 0.125, soil * 0.7); out.tint[1] = mix(mix(a[1], b[1], m), 0.1, soil * 0.7); out.tint[2] = mix(mix(a[2], b[2], m), 0.076, soil * 0.7);
    out.tint[3] = (0.42 + 0.58 * smooth(-0.05, 0.7, y)) * (1 - 0.42 * back);
    // (damp: down the face in broad streaks)
    const damp = smooth(0.56, 0.74, noise3(x * 0.42 + 9, y * 0.1, z * 0.42));
    out.info[0] = 1; out.info[1] = 0.1 + 0.55 * damp; out.info[2] = 0; out.info[3] = 0;
  }

  private rock(pile: StonePile, from: number, to: number): void {
    const n = Math.max(1, Math.round((to - from) / DRAWN_STEP)), p: Along = { ...this.here };
    // (`u` runs back along the passage, `v` round the arch, so the sheet faces in. It is not dressed, so its `uv` is free to
    //  carry how far each point stands back and which bed it is in to its paint)
    pile.sheet(n, DRAWN_ROUND, (i, j, out, uv) => {
      const s = to - ((to - from) * i) / n, r = this.rockAt(this.along(s, p), s, j / DRAWN_ROUND, out);
      uv.set(r.back, r.id);
    }, (x, y, z, out, back, id) => this.paintRock(out, x, y, z, id, back), { soft: (i) => to - ((to - from) * i) / n > this.crackFrom - 0.4 });
  }

  /** Packed earth, a little hollowed, pools lying in it; scree heaped along the foot of the walls. */
  private floor(pile: StonePile, from: number, to: number): void {
    const n = Math.max(1, Math.round((to - from) / 0.34)), ACROSS = 14, p: Along = { ...this.here };
    pile.sheet(ACROSS, n, (i, j, out) => {
      const s = from + ((to - from) * j) / n;
      this.along(s, p);
      const half = p.hw + ROCK_OUT * 0.8 + 0.1, lat = half * (1 - (2 * i) / ACROSS);
      this.spot(p, lat, 0, out);
      const heap = smooth(p.hw - 0.42, p.hw + 0.3, Math.abs(lat)) * Math.min(1, p.hw / 1.5);
      out.y = -0.035 * noise3(out.x * 0.9, 1, out.z * 0.9) + heap * (0.1 + 0.3 * noise3(out.x * 1.4, 4, out.z * 1.4));
    }, (x, y, z, out) => {
      const t = rock(x * 1.1, 2, z * 1.1);
      out.tint[0] = 0.115 + 0.1 * t; out.tint[1] = 0.096 + 0.084 * t; out.tint[2] = 0.075 + 0.066 * t;
      out.tint[3] = y > 0.02 ? 0.62 : 0.95;
      out.info[0] = 0.9; out.info[1] = y > 0.02 ? 0.1 : 0.15 + 0.85 * smooth(0.5, 0.68, noise3(x * 0.38 + 3, 7, z * 0.38)); out.info[2] = 0; out.info[3] = 0;
    });
  }

  /** The rock he has "been staring at for twenty minutes": the passage's start, choked with fallen blocks. */
  private deadEnd(pile: StonePile): void {
    const p = this.along(0, { ...this.here }), v = new THREE.Vector3();
    // (a face right across, a little inside the first length, bulging toward him)
    pile.sheet(14, 8, (i, j, out) => {
      const lat = (p.hw + 0.7) * (1 - (2 * i) / 14), y = -0.1 + ((p.h + 0.7) * j) / 8;
      const bulge = 0.75 * (1 - Math.pow(Math.abs(lat) / (p.hw + 0.7), 2)) * (1 - 0.6 * (j / 8)) + 0.55 * rock(lat * 1.4, y * 1.4, 77);
      this.spot(p, lat, y, out);
      out.x += p.tx * (bulge - 0.15); out.z += p.tz * (bulge - 0.15);
    }, (x, y, z, out) => this.paintRock(out, x, y, z, hash3(Math.floor(y * 2.2), 5, 5), 0.3), { flip: true });
    for (let k = 0; k < 26; k++) {
      const c = (n: number): number => hash3(k, n, 501), r = 0.14 + 0.36 * c(1) * c(1), lat = (c(2) * 2 - 1) * (p.hw + 0.1), up = Math.max(0, 1.25 - c(3) * 1.6);
      this.spot(p, lat, up * c(4), v);
      const ahead = 0.5 + 0.75 * c(5) * (1 - up * 0.4);
      const tone = TONES[1 + Math.floor(c(6) * 3.9)];
      pile.lump(v.x + p.tx * ahead, Math.max(r * 0.35, v.y), v.z + p.tz * ahead, r, 0.8, (n) => hash3(k, n, 502), look(tone, 1, 0.1, 0, 0, 0.8), r > 0.3);
    }
  }

  /** The worked arches: a band of cut blocks round the passage, some of them fallen out. */
  private ribs(pile: StonePile, from: number, to: number): void {
    const p: Along = { ...this.here }, ROUND = 40;
    for (const [n, s0] of RIBS.entries()) {
      if (s0 < from || s0 >= to) continue;
      const half = RIB.wide / 2, line = [[-half, RIB.deep], [-half, 0.03], [-half + 0.03, 0], [half - 0.03, 0], [half, 0.03], [half, RIB.deep]] as const;
      const at = this.along(s0, { ...this.here }), long = (2 * at.h + at.hw * 1.3) / ROUND;
      // (whole blocks gone: the band stands back there)
      const gone = (j: number): number => { const b = Math.floor((j * long) / 0.86); return hash3(b, n, 611) > 0.7 ? 0.16 + 0.2 * hash3(b, n, 612) : 0; };
      pile.sheet(line.length - 1, ROUND, (i, j, out, uv) => {
        this.along(s0 + line[i][0], p);
        const k = j / ROUND, theta = -0.04 + (Math.PI + 0.08) * k, c = Math.cos(theta), sn = Math.sin(theta);
        const lat = -(Math.sign(c) || 1) * p.hw * Math.pow(Math.abs(c), 2 / p.power), y = (sn >= 0 ? 1 : -1) * p.h * Math.pow(Math.abs(sn), 2 / p.power);
        const back = line[i][1] - RIB.proud + Math.max(gone(j), gone(j - 0.5)) * (i > 0 && i < line.length - 1 ? 1 : 0) + 0.02 * noise3(lat * 5, y * 5, s0);
        const ox = lat / p.hw, oy = (y - p.h * 0.35) / p.h, l = Math.hypot(ox, oy) || 1;
        this.spot(p, lat + (ox / l) * back, y + (oy / l) * back, out);
        uv.set(line[i][0] + n * 3.1, j * long);
      }, (_x, y, _z, out) => {
        const worn = 0.85 + 0.15 * noise3(y * 3, s0, 2);
        out.tint[0] = RIB_TONE[0] * worn; out.tint[1] = RIB_TONE[1] * worn; out.tint[2] = RIB_TONE[2] * worn; out.tint[3] = 0.5 + 0.5 * smooth(-0.05, 0.5, y);
        out.info[0] = 0.7; out.info[1] = 0.1; out.info[2] = 1; out.info[3] = 0;
      }, { flip: true });
      // (and lie at its foot)
      for (let k = 0; k < 3; k++) {
        const side = k % 2 ? 1 : -1, c = (q: number): number => hash3(k + n * 7, q, 633), v = new THREE.Vector3();
        const q = this.along(s0 + (c(1) - 0.5) * 2.2, { ...this.here });
        this.spot(q, side * (q.hw - 0.08 - 0.12 * c(2)), 0, v);
        const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((c(3) - 0.5) * 0.5, c(4) * 6, (c(5) - 0.5) * 0.7)).setPosition(v.x, 0.12, v.z);
        pile.block(0.3 + 0.2 * c(6), 0.24, 0.26 + 0.12 * c(7), m, look(RIB_TONE, 0.8, 0.1, 0, 0, 0.8), 0.025);
      }
    }
  }

  /** Fallen stone along the foot of the walls, thick in some places, thin in others; never in his lane. */
  private rubble(pile: StonePile, from: number, to: number): void {
    const p: Along = { ...this.here }, v = new THREE.Vector3();
    const many = Math.round((to - from) * 9);
    for (let k = 0; k < many; k++) {
      const c = (n: number): number => hash3(k + Math.round(from) * 131, n, 77);
      const s = from + (to - from) * c(1), side = c(2) < 0.5 ? -1 : 1;
      if (c(3) > 0.35 + 0.75 * noise3(s * 0.35, side, 4)) continue;
      this.along(s, p);
      const wide = Math.min(1, p.hw / 1.6), r = (0.035 + 0.24 * Math.pow(c(4), 3.2)) * wide;
      this.spot(p, side * (p.hw - 0.4 * wide * (1 - r * 2) + 0.55 * wide * c(5) * c(5)), 0, v);
      const tone = TONES[1 + Math.floor(c(6) * 3.99) % 4];
      pile.lump(v.x, r * 0.3 + 0.06 * c(8), v.z, r, 0.62 + 0.3 * c(7), (n) => hash3(k, n, 78), look(tone, 1, 0.1, 0, 0, 0.78), r > 0.17);
    }
  }

  /** Roots, in bundles from cracks in the roof: a few thick ones, more thin ones, and some that have crept down the wall. */
  private roots(pile: StonePile, from: number, to: number): void {
    const p: Along = { ...this.here }, bark = look([0.15, 0.098, 0.062], 0.5, 0.05), thin = look([0.21, 0.15, 0.1], 0.3, 0.05);
    for (let slot = Math.floor(from / 4.2); slot * 4.2 < to; slot++) {
      const c0 = (n: number): number => hash3(slot, n, 17), s0 = slot * 4.2 + 1.2 + 2.4 * c0(1);
      if (s0 < Math.max(4, from) || s0 >= to || s0 > this.crackFrom + 1 || c0(2) < 0.2 || RIBS.some((r) => Math.abs(r - s0) < 0.8)) continue;
      this.along(s0, p);
      const low = p.h < 3, many = 5 + Math.floor(c0(3) * (low ? 9 : 6)), crack = (c0(4) - 0.5) * 1.3 * p.hw;
      for (let r = 0; r < many; r++) {
        const c = (n: number): number => hash3(slot * 40 + r, n, 19), fine = r > 2;
        const s = s0 + (c(1) - 0.5) * 1.5, lat = Math.max(-0.93, Math.min(0.93, (crack + (c(2) - 0.5) * 0.7) / p.hw)) * p.hw;
        this.along(s, p);
        const top = p.h * Math.pow(1 - Math.pow(Math.min(0.99, Math.abs(lat) / p.hw), p.power), 1 / p.power) + 0.35;
        // (over his way they end above his head; by the wall they may hang lower)
        const clear = Math.abs(lat) > p.hw - 0.5 ? 1.0 : 2.12, long = Math.max(0.5, Math.min(0.55 + c(3) * (fine ? 1.7 : 1.3), top - clear)), sway = 0.1 + 0.22 * c(4), a = c(5) * 6.28;
        const line: THREE.Vector3[] = [], steps = fine ? 5 : 8;
        for (let k = 0; k <= steps; k++) {
          const t = k / steps, v = this.spot(p, lat, top - long * t, new THREE.Vector3()), w = sway * t * (1 + 0.5 * Math.sin(t * 7 + a));
          v.x += Math.cos(a) * w + 0.035 * Math.sin(t * 9 + r); v.z += Math.sin(a) * w + 0.035 * Math.cos(t * 8 + r);
          line.push(v);
        }
        const thick = fine ? 0.005 + 0.006 * c(6) : 0.016 + 0.024 * c(6);
        pile.tube(line, (t) => thick * (1 - 0.82 * t) * (1 + 0.25 * Math.sin(t * 13 + r)), fine ? 3 : 5, fine ? thin : bark);
      }
      // (one that has crept down the wall, held to it)
      if (c0(6) > 0.45) {
        const side = crack > 0 ? 1 : -1, line: THREE.Vector3[] = [], down = 0.55 + 0.3 * c0(7);
        for (let k = 0; k <= 9; k++) {
          const t = k / 9, s = s0 + (t - 0.2) * 1.7 * (c0(8) - 0.5) + 0.12 * Math.sin(t * 8 + slot), y = p.h * (0.97 - down * t);
          this.along(Math.min(this.length, Math.max(0, s)), p);
          line.push(this.spot(p, side * (wallOut(p.hw, p.h, y, p.power) + 0.03), y, new THREE.Vector3()));
        }
        pile.tube(line, (t) => 0.034 * (1 - 0.75 * t) * (1 + 0.2 * Math.sin(t * 17)), 5, bark);
      }
    }
  }

  /** Where marking `k` is: its tablet's middle, on the smooth wall, and the way it faces (in). */
  private markingPlace(k: number): { at: THREE.Vector3; facing: THREE.Vector3 } {
    const m = MARKINGS[k], p = this.along(m.s, { ...this.here });
    const at = this.spot(p, m.side * wallOut(p.hw, p.h, m.y), m.y, new THREE.Vector3()), facing = new THREE.Vector3(-p.tz * m.side, 0, p.tx * m.side);
    // (the wall leans in over it, and the passage bends: brought out until no part of the wall stands before it)
    let most = 0;
    const v = new THREE.Vector3(), q: Along = { ...this.here };
    for (let i = -4; i <= 4; i++) for (const y of [m.y - m.h / 2, m.y + m.h / 2 + 0.05]) {
      this.along(m.s + (i / 4) * (m.w / 2 + 0.1), q);
      this.spot(q, m.side * wallOut(q.hw, q.h, y), y, v);
      most = Math.max(most, (v.x - at.x) * facing.x + (v.z - at.z) * facing.z);
    }
    at.addScaledVector(facing, most + 0.02);
    return { at, facing };
  }
  /** Its tablet: a slab of paler stone set in the rock, its face a hand's thickness proud, its edges knocked off. */
  private tablet(pile: StonePile, k: number): void {
    const m = MARKINGS[k], { at, facing } = this.markingPlace(k), turn = new THREE.Matrix4().makeRotationY(Math.atan2(facing.x, facing.z));
    pile.block(m.w + 0.1, m.h + 0.1, 0.5, turn.setPosition(at.x - facing.x * 0.25, at.y, at.z - facing.z * 0.25), TABLET, 0.045);
  }
  /** The symbols on every tablet: one picture, one thing to draw. */
  private carve(): void {
    const cells: Carving[] = MARKINGS.map((m, k) => {
      const [x, y, w, h] = CELLS[k];
      return {
        x, y, w, h, worn: m.worn,
        draw: (g, cx, cy, cw, ch) => {
          drawInscription(g, m.ins, cx + cw * 0.05, cy + ch * 0.07, cw * 0.9, ch * 0.86, m.worn, m.s * 31);
          // (a line cut round them, a little inside the tablet's edge)
          g.strokeStyle = 'rgba(255, 255, 255, 0.55)'; g.lineWidth = Math.max(2, cw * 0.007);
          g.strokeRect(cx + cw * 0.022, cy + ch * 0.036, cw * 0.956, ch * 0.928);
        },
      };
    });
    const picture = carvingPicture(PICTURE.w, PICTURE.h, cells), pile = new StonePile(), panels: number[] = [], uv = new THREE.Vector2();
    MARKINGS.forEach((m, k) => {
      const { at, facing } = this.markings[k], across = new THREE.Vector3(facing.z, 0, -facing.x);
      const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => {
        const a = (u - 0.5) * m.w, x = at.x + across.x * a + facing.x * 0.004, z = at.z + across.z * a + facing.z * 0.004;
        placeIn(cells[k], PICTURE, u, v, uv);
        panels.push(u, v, k);
        return pile.point(x, at.y + (v - 0.5) * m.h, z, facing.x, 0, facing.z, TABLET, uv.x, uv.y);
      });
      pile.face(corners[0], corners[1], corners[3], corners[2]);
    });
    const material = stoneMaterial('carved', this.light, { carvings: picture, glows: { value: this.glowNumbers } });
    const mesh = new THREE.Mesh(pile.build(new Float32Array(panels)), material);
    mesh.name = 'passage carvings';
    this.group.add(mesh);
    this.disposables.push(picture, material, mesh.geometry);
  }

  // ---- Where he is, and where he can go -------------------------------------------------------------------------------

  /**
   * The ring segment nearest (x, z), looked for round `from` (or everywhere): its first ring, how far along it (0..1,
   * or past either end of the passage), the distance across from the passage's middle line (left +), and the
   * passage's half width and height there.
   */
  private nearest(x: number, z: number, from: number | null): { i: number; t: number; lat: number; along: number; hw: number; h: number; power: number; d: number } {
    const last = this.ringCount - 2;
    const lo = from === null ? 0 : Math.max(0, from - 24), hi = from === null ? last : Math.min(last, from + 24);
    let best = { i: lo, t: 0, lat: 0, along: 0, hw: this.hw[lo], h: this.ht[lo], power: this.power[lo], d: Infinity };
    for (let i = lo; i <= hi; i++) {
      const ax = this.px[i], az = this.pz[i], bx = this.px[i + 1], bz = this.pz[i + 1];
      const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
      const raw = ((x - ax) * dx + (z - az) * dz) / len2;
      const t = Math.min(1, Math.max(0, raw));
      const qx = ax + dx * t, qz = az + dz * t;
      const d = Math.hypot(x - qx, z - qz);
      if (d < best.d) {
        const lx = this.tz[i], lz = -this.tx[i];
        best = {
          i, t: i === 0 && raw < 0 ? raw : i === last && raw > 1 ? raw : t,
          lat: (x - qx) * lx + (z - qz) * lz, along: 0,
          hw: this.hw[i] + (this.hw[i + 1] - this.hw[i]) * t, h: this.ht[i] + (this.ht[i + 1] - this.ht[i]) * t, power: this.power[i] + (this.power[i + 1] - this.power[i]) * t, d,
        };
        // (past the start or the end: how far past, along the passage)
        best.along = best.t < 0 ? best.t * Math.sqrt(len2) : best.t > 1 ? (best.t - 1) * Math.sqrt(len2) : 0;
      }
    }
    // (the nearest found at the very edge of the search round `from`: the true nearest may be further on, as when he
    //  starts somewhere else than the passage's start, ?scene=2: look along the whole passage once, 2026-11-28)
    if (from !== null && ((best.i === lo && lo > 0) || (best.i === hi && hi < last))) return this.nearest(x, z, null);
    return best;
  }

  /** How far along the passage (x, z) is, metres from its start (the story's triggers). Also follows him for searches. */
  progressAt(x: number, z: number): number {
    const n = this.nearest(x, z, this.hint);
    this.hint = n.i;
    return this.sAt[n.i] + RING_STEP * Math.min(1, Math.max(0, n.t));
  }

  /** How far along the passage (x, z) is (metres), WITHOUT moving where searches start (for a fixed place: a target). */
  sOf(x: number, z: number): number {
    const n = this.nearest(x, z, null);
    return this.sAt[n.i] + RING_STEP * Math.min(1, Math.max(0, n.t));
  }

  /** The passage's middle line at `s` metres along it: where (x, z), and the way it runs there (tx, tz, one long). */
  pointAt(s: number, out: { x: number; z: number; tx: number; tz: number }): { x: number; z: number; tx: number; tz: number } {
    const f = Math.min(this.ringCount - 1.001, Math.max(0, s / RING_STEP));
    const i = Math.floor(f), k = f - i;
    out.x = this.px[i] + (this.px[i + 1] - this.px[i]) * k;
    out.z = this.pz[i] + (this.pz[i + 1] - this.pz[i]) * k;
    const tx = this.tx[i] + (this.tx[i + 1] - this.tx[i]) * k, tz = this.tz[i] + (this.tz[i + 1] - this.tz[i]) * k;
    const l = Math.hypot(tx, tz) || 1;
    out.tx = tx / l; out.tz = tz / l;
    return out;
  }

  /**
   * THE PASSAGE SEEN FROM ABOVE, for the minimap (ui/miniMap.ts): its two walls at the floor as lines of points
   * (x, z, x, z...), every metre or so, start to end.
   */
  outline(): { left: number[]; right: number[] } {
    const left: number[] = [], right: number[] = [];
    for (let i = 0; i < this.ringCount; i += 2) {
      const lx = this.tz[i], lz = -this.tx[i], hw = this.hw[i];
      left.push(this.px[i] + lx * hw, this.pz[i] + lz * hw);
      right.push(this.px[i] - lx * hw, this.pz[i] - lz * hw);
    }
    return { left, right };
  }

  /** His step from (x, z): where it really ends, kept inside the passage (sliding along a wall). */
  private move(x: number, z: number, stepX: number, stepZ: number, out: GroundPoint): GroundPoint {
    let nx = x + stepX, nz = z + stepZ;
    const n = this.nearest(nx, nz, this.hint);
    const i = n.i, lx = this.tz[i], lz = -this.tx[i];
    // (in the crack there is hardly any: he edges along its middle line)
    const room = Math.max(0.08, n.hw - HEROINE_RADIUS - WALL_ROOM);
    const endRoom = HEROINE_RADIUS + 0.35;
    // the middle line's point he is beside
    const qx = nx - lx * n.lat, qz = nz - lz * n.lat;
    let lat = Math.max(-room, Math.min(room, n.lat));
    let bx = qx, bz = qz;
    // (at the start: no further than the end face, less his own size; the far end is OPEN, into the chamber's
    //  doorway, and past it the chamber's own walls take over: underground.ts)
    const startGap = this.sAt[i] + RING_STEP * n.t;
    if (startGap < endRoom) {
      const back = endRoom - startGap;
      bx += this.tx[i] * back; bz += this.tz[i] * back;
    }
    nx = bx + lx * lat; nz = bz + lz * lat;
    out.x = nx; out.z = nz;
    return out;
  }

  /**
   * Is (x, y, z) inside the passage, at least `room` metres from the rock? For the space the camera and the flashlight
   * may use (underground.ts joins it to the chamber's). The search starts where the last one ended.
   */
  insideAt(x: number, y: number, z: number, room: number): boolean {
    const r = this.inside(x, y, z, room, this.searchFrom);
    this.searchFrom = r.i;
    return r.ok;
  }
  /** (where `insideAt` last found a point) */
  private searchFrom = 0;

  /** Is the point (x, y, z) inside the passage, at least `room` metres from the rock? (and the ring it was found by) */
  private inside(x: number, y: number, z: number, room: number, from: number): { ok: boolean; i: number } {
    const n = this.nearest(x, z, from);
    if (y < room) return { ok: false, i: n.i };
    const s = this.sAt[n.i] + RING_STEP * n.t;
    if (s < room + 0.4 || s > this.length - room - 0.4) return { ok: false, i: n.i };
    const hw = n.hw - room, h = n.h - room;
    if (hw <= 0 || h <= 0) return { ok: false, i: n.i };
    const k = Math.pow(Math.abs(n.lat) / hw, n.power) + Math.pow(Math.max(0, y) / h, n.power);
    return { ok: k <= 1, i: n.i };
  }

  /** How high the roof is over (x, z), metres. */
  roofAt(x: number, z: number): number {
    const n = this.nearest(x, z, this.hint);
    return n.h * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(n.lat) / n.hw), n.power)), 1 / n.power);
  }

  // ---- The story's parts ----------------------------------------------------------------------------------------------

  /** The crack's blue light, 0 (out) .. 1 (as it is): the story turns it down when the chamber's lights go out. */
  setGlow(level: number): void { this.glowLevel = Math.max(0, level); }

  /** Grit and fine dust fall from the roof round (x, z) for so long (a tremor). `strength` 0 .. 1. */
  shed(x: number, z: number, seconds: number, strength = 0.5): void {
    this.dust?.sift(x, z, Math.max(1.6, this.roofAt(x, z)) + 0.1, 1.5, seconds, Math.round(80 + 340 * strength));
  }

  /**
   * THE CRACK'S LIGHT LENT to another place, once nobody can stand in the crack (the ledge, where the glow of the deep comes up on
   * whoever stands there): it is there, in that strength; null gives it back. (One of three.js's lights, for the characters: moved,
   * not another one made.)
   */
  lendGlow(at: THREE.Vector3 | null, strength = 6): void {
    this.lentGlow = at ? strength : 0;
    this.glowLight.position.copy(at ?? this.glowHome);
  }
  private lentGlow = 0;
  private readonly glowHome = new THREE.Vector3();

  /** Drawn from a camera this far along (metres), or in the chamber (`null`: only what shows through the doorway). */
  showFrom(s: number | null): void {
    for (const part of this.lengths) part.mesh.visible = s === null ? part.to > this.length - 11 : part.to > s - LOST_FROM && part.from < s + LOST_FROM;
  }

  /** Once a frame: the chamber's light in the crack moves a little (it is alive); the markings glow as they are read. */
  update(dt: number): void {
    this.time += dt;
    const flicker = (0.75 + 0.15 * Math.sin(this.time * 1.7) + 0.1 * Math.sin(this.time * 4.3 + 1)) * this.glowLevel;
    this.glowLight.intensity = (this.lentGlow || 6) * flicker;
    this.light.uLineColour.value.setRGB(0.12, 0.4, 1).multiplyScalar(3.4 * flicker);
    this.glows.forEach((g, k) => {
      // (over 0.5 the scanner is reading it: the light sweeps across; then it dies away slowly; near it, a soft glow)
      if (g.reading > 0) {
        if (g.sweep >= 2) { g.sweep = 0; g.lit = 1; }
        g.reading -= dt;
        g.sweep = Math.min(1.05, g.sweep + dt / SWEEP_SECONDS);
        if (g.reading <= 0) g.sweep = 2;
      } else {
        const want = g.asked * 0.55;
        g.lit = want > g.lit ? Math.min(want, g.lit + dt * 2) : Math.max(want, g.lit - dt / AFTERGLOW);
      }
      this.glowNumbers[k].set(g.lit, g.sweep);
    });
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.disposables) d.dispose();
    this.glowLight.dispose();
  }
}
