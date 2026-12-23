// ============================================================================
// headquarters.ts -- THE OPENING DEMO'S SCENE 4: A.R.C.H. HEADQUARTERS, THE MORNING AFTER (Mary).
//
// Joshua's opening demo, Draft 2 (docs/plan/OPENING_DEMO_DRAFT_2.md): "Shot: low morning sun through tall windows. A hand
// takes a mug. The camera lifts to Mary"; then she walks to her terminal by the windows. A SEPARATE LIGHT SCENE (the island
// is not loaded), all of it made in code: nothing is downloaded for it.
//
//   THE ROOM      14 x 11 m under a 3.5 m ceiling. East, five TALL WINDOWS and a bright morning beyond them; the sun comes
//                 in low through them and lies in long bars across the oak floor and along the south wall.
//   THE COFFEE    a counter along the south wall in that light, the machine on it, and THE MUG (hqMug.ts).
//   MARY'S DESK   by the windows, her own things on it; its screen shows her terminal (ui/terminal.ts, `showOnScreen`).
//   THE MIDDLE    four desks back to back; a planning table by the door; the big display on the north wall.
//   THE RACK      on the north wall by Mary's desk, her belt and guns on it (beltRack.ts): PUT ON BELT, TAKE OFF BELT.
//
// HOW IT IS DRAWN FOR A PHONE: everything that stands still is ONE draw (hqBuild.ts), its soft light worked out once as it is
// made (hqLight.ts), the sun through the windows worked out for each pixel (hqMaterial.ts). The scene's own sun still lights
// Mary and Dana and throws their shadows; what keeps it off them is `shade`, the window wall in a few plain boxes that are
// never seen, only cast.
//
// What the game asks of it: where Mary can stand (`walls`), where the camera may go (`keepClear`, `ceiling`), its lights
// (`light`), and its spots for the story (story/chapters/maryHeadquarters.ts).
// ============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Walls } from '../../input/playerMotion';
import type { SignalPattern, StandSpot } from '../../story/contracts';
import { seeded } from '../../story/glyphs';
import type { GroundPoint } from '../collision';
import { BeltRack } from './beltRack';
import { HqAir, glowMaterial } from './hqAir';
import { HqBuilder, LIGHT_SCALE } from './hqBuild';
import { PAINT, bladePlant, broadPlant, byTheDoor, coffeeCounter, framed, lowCabinet, marysDesk, middleDesks, planningTable, shelves, smallPlant, type Fitting, type ScreenSpot } from './hqFurniture';
import { RoomLight, sunShadows } from './hqLight';
import { FEET, floorMaterial, hqUniforms, roomMaterial } from './hqMaterial';
import { CounterMug } from './hqMug';
import { SHEET, boardsPicture, sheetPicture } from './hqPictures';
import { ROOM, SUN, SUN_LIGHT, WINDOWS } from './hqRoom';

/** Where along the north wall the belt rack hangs (its middle). */
const RACK_X = 3.7;
/** How near her middle comes to a thing's edge (metres): near enough to reach what stands on a desk or the counter. */
const BODY = 0.27;
const P = PAINT;

/** A box in the room that stops her (its middle, half sizes), axis-aligned. */
interface Block { x: number; z: number; hx: number; hz: number }
/** A thing the story uses here: where it is (its middle) and where she stands to use it, facing it. */
export interface HqThing { readonly at: THREE.Vector3; readonly standAt: StandSpot }

/** THE SCENE'S OWN TWO LIGHTS here (GAME TUNING): the sky's soft light, from the windows' side; and round a face lit by a screen. */
const MORNING = Object.freeze({ sky: 0xe8f0fa, ground: 0xb79f82, soft: 2.15, from: [1, 0.95, 0.15] as const });
const BY_SCREEN = Object.freeze({ sky: 0xb4efe6, ground: 0x141c26, soft: 2.3, room: 0.17, sun: 0.0, seconds: 0.9 });

export class Headquarters {
  readonly group = new THREE.Group();
  readonly walls: Walls;
  /**
   * What the game's own camera is told of the ceiling (the stage keeps the point it looks from 0.6 m under this): the height
   * of a room at home, not this room's 3.5 m. Told that, it looked level from 2.9 m up, over her head: with a wall close
   * behind her Mary was under the bottom of the picture, and half of what was in it was ceiling.
   */
  readonly ceiling = 2.72;
  /** Where Mary is as the scene begins: at the coffee counter, facing it. */
  readonly start: StandSpot;
  /** Her terminal. */
  readonly terminal: HqThing;
  /** Dana: by Mary at the counter; at her own desk after; behind Mary's shoulder for the signal. And the ways between. */
  readonly dana: { readonly counter: StandSpot; readonly desk: StandSpot; readonly shoulder: StandSpot; readonly toDesk: readonly { x: number; z: number }[]; readonly toShoulder: readonly { x: number; z: number }[] };
  /** (where the stage stands Dana as it opens, and what she looks at: the wall display) */
  readonly colleagueStand: StandSpot;
  readonly colleagueLook = new THREE.Vector3(-1.1, 1.8, ROOM.north);
  /** The rack her belt and guns hang on, and where it is (PUT ON BELT). */
  readonly rack = new BeltRack();
  readonly rackAt: THREE.Vector3;
  /** Mary's mug, where it stands filled (under the machine), and where she puts it down. */
  readonly mug: CounterMug;
  readonly mugFilled: THREE.Vector3;
  readonly mugDown: THREE.Vector3;
  /** Mary's screen: its middle and its size (it faces -x). */
  readonly screen: ScreenSpot;
  /** What the story has done here (for the minimap's dots). */
  readonly done = { reports: false };
  /** Who stands in the room, as circles on the floor (the story's cast: story/stages/headquartersStage.ts). */
  crowd: ((out: { x: number; z: number; r: number }[]) => void) | null = null;
  /** How long it took to make, and how much there is of it (for the tests). */
  readonly made: { ms: number; triangles: number; draws: number };

  private readonly blocks: Block[] = [];
  private readonly people: { x: number; z: number; r: number }[] = [];
  private readonly own: { dispose(): void }[] = [];
  private readonly uniforms = hqUniforms();
  private readonly air: HqAir;
  private readonly blink = { value: 0.15 };
  /** Told each frame of play how much time went by (her terminal draws itself on it). */
  eachFrame: ((dt: number) => void) | null = null;
  private beeping: { pattern: SignalPattern; t: number } | null = null;
  private readonly screenMaterial = new THREE.MeshBasicMaterial({ color: 0x0c2030 });
  private screenPicture: THREE.CanvasTexture | null = null;
  private lights: { sky: THREE.HemisphereLight; key: THREE.DirectionalLight } | null = null;
  /** How much the room has given way to a screen's light on a face (0..1), and where that is wanted. */
  private byScreen = 0;
  private wantByScreen = 0;
  private readonly shadeMesh = this.shade();
  private readonly tint = new THREE.Color();
  private readonly way = new THREE.Vector3();

  constructor() {
    const began = performance.now();
    this.group.name = 'headquarters';
    const room = new HqBuilder(), glow = new HqBuilder(), f: Fitting = { room, glow, random: seeded(23) };
    const block = (x0: number, z0: number, x1: number, z1: number): void => { this.blocks.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: Math.abs(x1 - x0) / 2, hz: Math.abs(z1 - z0) / 2 }); };

    this.shell(f);
    // ---- THE MIDDLE OF THE ROOM
    middleDesks(f, 0.3, 0.25);
    block(-0.5, -1.4, 1.1, 1.9);
    for (const [x, z] of [[1.63, -0.73], [1.72, 0.87], [-0.98, -0.47], [-1.2, 1.3]]) block(x - 0.27, z - 0.27, x + 0.27, z + 0.27);
    // ---- MARY'S DESK, and where she stands at it
    const desk = { x: 5.62, z: 3.0 };
    this.screen = marysDesk(f, desk.x, desk.z);
    block(desk.x - 0.44, desk.z - 0.98, desk.x + 0.44, desk.z + 0.98);
    block(desk.x - 1.46, desk.z + 0.78, desk.x - 0.98, desk.z + 1.26);
    this.terminal = { at: this.screen.at.clone(), standAt: { x: desk.x - 0.44 - BODY - 0.03, z: desk.z, yaw: Math.PI / 2 } };
    // ---- THE COFFEE, and what stands along the south wall beside it
    const counter = coffeeCounter(f, -0.35, 2.85);
    block(-1.15, ROOM.south, 2.87, ROOM.south + 0.68);
    shelves(f, 3.55, 6.15);
    block(3.55, ROOM.south, 6.15, ROOM.south + 0.38);
    this.mugFilled = counter.tray.clone();
    this.mugDown = new THREE.Vector3(counter.tray.x - 0.42, counter.top, ROOM.south + 0.5);
    this.start = { x: counter.tray.x - 0.12, z: ROOM.south + 0.68 + BODY + 0.01, yaw: Math.PI };
    // ---- BY THE DOOR, and the north wall
    byTheDoor(f);
    block(ROOM.west, -5.4, ROOM.west + 0.48, -3.42); block(ROOM.west, -2.5, ROOM.west + 0.2, -2.2);
    planningTable(f, -3.35, 1.75);
    block(-3.95, 1.15, -2.75, 2.35);
    lowCabinet(f, -2.9, 0.7);
    block(-2.9, ROOM.north - 0.48, 0.7, ROOM.north);
    // ---- PLANTS
    broadPlant(f, 7.15, -4.75, 2.15, P.leafDeep, P.stone, 34, 0.33); block(6.95, -4.95, 7.35, -4.55);
    broadPlant(f, -5.35, 4.75, 1.9, P.leaf, P.white, 30, 0.3); block(-5.55, 4.55, -5.15, 4.95);
    bladePlant(f, 7.35, 0, 4.85, 1.45, P.clay, 13); block(7.15, 4.65, 7.55, 5.05);
    [[-2.35, 1.0, P.clay], [-1.95, 0.8, P.white], [0.35, 1.15, P.stone], [2.45, 0.9, P.teal]].forEach(([z, scale, look]) => smallPlant(f, ROOM.east - 0.17, WINDOWS.sill + 0.02, z as number, scale as number, look as typeof P.clay));

    // ---- ALL OF IT MADE: the light worked out, then one draw for the room, one for what glows, one for the floor
    const light = new RoomLight(room.boxes);
    const sheet = sheetPicture(), boards = boardsPicture();
    this.uniforms.hqSunShadows.value = sunShadows(room.casters);
    this.uniforms.hqFloorLight.value = light.floorPicture(LIGHT_SCALE);
    const add = (name: string, g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => { const mesh = new THREE.Mesh(g, m); mesh.name = name; this.group.add(mesh); this.own.push(g, m); return mesh; };
    add('hq room', room.finish(light), roomMaterial(this.uniforms, sheet)).receiveShadow = true;
    add('hq glow', glow.finish(light), glowMaterial(sheet, this.blink));
    const wide = ROOM.east - ROOM.west, deep = ROOM.north - ROOM.south, floor = new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).translate((ROOM.east + ROOM.west) / 2, 0, 0);
    const spots = floor.getAttribute('position'), uv = floor.getAttribute('uv');
    for (let i = 0; i < 4; i++) uv.setXY(i, spots.getX(i) / 2.4, spots.getZ(i) / 1.5);
    add('hq floor', floor, floorMaterial(this.uniforms, boards)).receiveShadow = true;
    add('hq screen', new THREE.PlaneGeometry(this.screen.wide, this.screen.tall).rotateY(-Math.PI / 2).translate(this.screen.at.x - 0.0006, this.screen.at.y, this.screen.at.z), this.screenMaterial);
    this.own.push(sheet, boards, this.uniforms.hqSunShadows.value, this.uniforms.hqFloorLight.value);
    this.air = new HqAir(this.uniforms);
    this.group.add(this.air.group);
    this.group.add(this.shadeMesh);

    // ---- THE MUG under the machine
    this.mug = new CounterMug(this.group, this.uniforms.hqTime);
    this.mug.stand(this.mugFilled, 0.5);

    // ---- THE BELT RACK: on the north wall behind Mary's desk, in sight as she comes to her terminal
    this.rackAt = new THREE.Vector3(RACK_X, 1.4, ROOM.north);
    this.rack.group.position.set(RACK_X, 0, ROOM.north);
    this.rack.group.rotation.y = Math.PI;   // (out from the wall into the room)
    this.group.add(this.rack.group);
    this.rack.alsoStep = (dt, body) => this.mug.steady(dt, body);

    // ---- WHERE PEOPLE STAND
    const c = this.start;
    this.dana = {
      counter: { x: c.x - 1.32, z: c.z + 0.06, yaw: Math.PI / 2 },
      desk: { x: 2.1, z: 0.1, yaw: -Math.PI / 2 },
      shoulder: { x: this.terminal.standAt.x - 0.72, z: this.terminal.standAt.z - 0.82, yaw: 1.05 },
      toDesk: [{ x: 1.0, z: -2.75 }, { x: 2.25, z: -1.5 }, { x: 2.1, z: 0.1 }],
      toShoulder: [{ x: 2.6, z: 0.9 }, { x: this.terminal.standAt.x - 0.72, z: this.terminal.standAt.z - 0.82 }],
    };
    this.colleagueStand = this.dana.counter;
    this.walls = { move: (x, z, sx, sz, out) => this.move(x, z, sx, sz, out) };
    this.made = { ms: Math.round(performance.now() - began), triangles: room.triangles + glow.triangles, draws: this.group.children.length + this.air.group.children.length };
  }

  /** THE ROOM ITSELF: walls, ceiling, the window wall, the door, what hangs from the ceiling and on the walls. */
  private shell(f: Fitting): void {
    const { room, glow } = f, wide = ROOM.east - ROOM.west, deep = ROOM.north - ROOM.south, mx = (ROOM.east + ROOM.west) / 2, tall = ROOM.ceiling;
    room.at(0, 0, 0); glow.at(0, 0, 0);
    const S = Math.PI / 2;
    room.sheet(wide, deep, P.ceiling, 26, 20, { x: mx, y: tall, tip: S });
    room.sheet(wide, tall, P.wall, 34, 12, { x: mx, y: tall / 2, z: ROOM.south });
    room.sheet(wide, tall, P.wall, 34, 12, { x: mx, y: tall / 2, z: ROOM.north, turn: Math.PI });
    room.sheet(deep, tall, P.wall, 26, 12, { x: ROOM.west, y: tall / 2, turn: S });
    for (const [w, x, z, turn] of [[wide, mx, ROOM.south + 0.007, 0], [wide, mx, ROOM.north - 0.007, 0], [deep, ROOM.west + 0.007, 0, S]] as const) room.box(w, 0.09, 0.014, P.steel, { x, y: 0.045, z, turn, edge: 0.003, light: false, sun: false });
    // ---- THE WINDOW WALL: a low wall with a ledge, posts, a rail, a head; the shades where they are drawn down
    const E = ROOM.east;
    room.box(0.2, WINDOWS.sill, deep, P.wall, { x: E + 0.1, y: WINDOWS.sill / 2, edge: 0, light: false, sun: false });
    room.sheet(deep, WINDOWS.sill, P.wall, 22, 2, { x: E - 0.001, y: WINDOWS.sill / 2, turn: -S });
    room.box(0.36, 0.035, deep, P.oakEdge, { x: E - 0.12, y: WINDOWS.sill, edge: 0.006 });
    room.box(0.2, tall - WINDOWS.head, deep, P.wall, { x: E + 0.1, y: (tall + WINDOWS.head) / 2, edge: 0, light: false, sun: false });
    room.sheet(deep, tall - WINDOWS.head, P.wall, 22, 1, { x: E - 0.001, y: (tall + WINDOWS.head) / 2, turn: -S });
    const glassTall = WINDOWS.head - WINDOWS.sill, midY = (WINDOWS.head + WINDOWS.sill) / 2;
    for (let k = 0; k <= 5; k++) room.box(0.13, glassTall, WINDOWS.post * 2, P.steel, { x: E + 0.05, y: midY, z: ROOM.south + k * WINDOWS.bay, edge: 0.006, light: false, sun: false });
    room.box(0.08, WINDOWS.railHalf * 2, deep, P.steel, { x: E + 0.05, y: WINDOWS.rail, edge: 0.004, light: false, sun: false });
    for (const y of [WINDOWS.sill + 0.03, WINDOWS.head - 0.02]) room.box(0.1, 0.04, deep, P.steel, { x: E + 0.05, y, edge: 0.004, light: false, sun: false });
    WINDOWS.heads.forEach((head, k) => {
      const z = ROOM.south + WINDOWS.bay * (k + 0.5), w = WINDOWS.bay - WINDOWS.post * 2 - 0.02, long = WINDOWS.head - head;
      room.add(new THREE.CylinderGeometry(0.035, 0.035, w, 10).rotateX(S), P.pale, { x: E - 0.04, y: WINDOWS.head - 0.045, z, light: false, sun: false });
      if (long < 0.1) return;
      // (cloth with the morning behind it glows)
      glow.add(new THREE.PlaneGeometry(w, long).rotateY(-S), { c: 0xe6d2aa }, { x: E - 0.03, y: head + long / 2, z, region: SHEET.cloth, light: false, sun: false });
      room.box(0.02, 0.03, w, P.pale, { x: E - 0.03, y: head, z, edge: 0.004, light: false, sun: false });
    });
    // ---- OUTSIDE THE GLASS: a terrace with a rail and two planters
    room.outside(() => {
      room.box(2.6, 0.1, deep + 3, P.stone, { x: E + 1.55, y: 0.0, edge: 0, light: false, sun: false });
      room.box(0.06, 0.05, deep + 3, P.steel, { x: E + 2.75, y: 1.05, edge: 0, light: false, sun: false });
      for (let z = -6; z <= 6; z += 1.5) room.box(0.04, 1.0, 0.04, P.steel, { x: E + 2.75, y: 0.55, z, edge: 0, light: false, sun: false });
      for (const y of [0.35, 0.58, 0.81]) room.box(0.014, 0.014, deep + 3, P.steel, { x: E + 2.75, y, edge: 0, light: false, sun: false });
    });
    // ---- CEILING: beams across, two long lights hung under it, a round duct by the door
    for (let k = 0; k < 5; k++) room.box(0.11, 0.2, deep, P.pale, { x: ROOM.west + 1.5 + k * 2.75, y: tall - 0.1, edge: 0.006, light: false, sun: false });
    for (const z of [-2.4, 2.4]) {
      room.box(8.6, 0.055, 0.07, P.steel, { x: 0.4, y: 2.96, z, edge: 0.004, light: false, sun: false });
      glow.add(new THREE.PlaneGeometry(8.5, 0.045).rotateX(S), { c: 0xfff1d8 }, { x: 0.4, y: 2.9315, z, light: false, sun: false });
      for (const x of [-3.6, 0.4, 4.4]) room.cable([[x, tall, z], [x, 2.985, z]], 0.003, P.cable, { steps: 1, sides: 3 });
    }
    room.add(new THREE.CylinderGeometry(0.17, 0.17, deep, 18, 1, true).rotateX(S), P.brushed, { x: ROOM.west + 0.75, y: 3.08, light: false, sun: false });
    for (let z = -4.4; z <= 5; z += 2.2) { room.add(new THREE.CylinderGeometry(0.182, 0.182, 0.045, 18, 1, true).rotateX(S), P.steel, { x: ROOM.west + 0.75, y: 3.08, z, light: false, sun: false }); room.box(0.3, 0.09, 0.42, P.steel, { x: ROOM.west + 0.75, y: 2.9, z: z + 1.1, edge: 0.006, light: false, sun: false }); }
    // ---- THE DOOR, west: two glazed leaves in a dark frame, a corridor beyond them
    const dz = -1.2, W = ROOM.west;
    glow.add(new THREE.PlaneGeometry(1.8, 2.25).rotateY(S), { c: 0xffffff }, { x: W + 0.012, y: 1.13, z: dz, region: SHEET.corridor, light: false, sun: false });
    for (const z of [dz - 0.93, dz, dz + 0.93]) room.box(0.07, 2.3, z === dz ? 0.09 : 0.07, P.steel, { x: W + 0.035, y: 1.15, z, edge: 0.006, light: false });
    for (const y of [0.06, 2.3]) room.box(0.07, 0.12, 1.93, P.steel, { x: W + 0.035, y, z: dz, edge: 0.006, light: false });
    for (const s of [-1, 1]) room.cable([[W + 0.04, 1.35, dz + s * 0.1], [W + 0.09, 1.34, dz + s * 0.1], [W + 0.09, 0.86, dz + s * 0.1], [W + 0.04, 0.85, dz + s * 0.1]], 0.012, P.brushed, { steps: 8, sides: 7 });
    for (const y of [1.02, 1.1, 1.18]) for (const s of [-1, 1]) glow.add(new THREE.PlaneGeometry(0.76, 0.03).rotateY(S), { c: 0xa9c6c6 }, { x: W + 0.018, y, z: dz + s * 0.47, light: false, sun: false });
    glow.add(new THREE.PlaneGeometry(0.2, 0.08).rotateY(S), { c: 0x5ee8c8 }, { x: W + 0.02, y: 2.47, z: dz, light: false, sun: false });
    room.box(0.02, 0.12, 0.26, P.dark, { x: W + 0.008, y: 2.47, z: dz, edge: 0.004, light: false, sun: false });
    // ---- THE EMBLEM on a dark panel, west
    room.box(0.05, 2.5, 2.3, P.deep, { x: W + 0.026, y: 1.85, z: 3.0, edge: 0.01, light: false });
    glow.add(new THREE.PlaneGeometry(1.9, 1.9).rotateY(S), { c: 0xffffff }, { x: W + 0.053, y: 1.92, z: 3.0, region: SHEET.emblem, light: false, sun: false });
    // ---- THE NORTH WALL: a stretch of oak slats, the display on it; two prints toward the windows
    const N = ROOM.north, x0 = -4.05, x1 = 2.25;
    room.box(x1 - x0, 2.9, 0.012, P.dark, { x: (x0 + x1) / 2, y: 1.55, z: N - 0.006, edge: 0, light: false, sun: false });
    for (let x = x0 + 0.03; x < x1; x += 0.075) if (x < -3.02 || x > 0.84) room.box(0.042, 2.9, 0.028, P.oakEdge, { x, y: 1.55, z: N - 0.026, edge: 0, light: false, sun: false });
    for (let x = -3.0; x < 0.83; x += 0.075) room.box(0.042, 0.42, 0.028, P.oakEdge, { x, y: 2.79, z: N - 0.026, edge: 0, light: false, sun: false });
    room.box(3.86, 1.86, 0.05, P.dark, { x: -1.1, y: 1.63, z: N - 0.045, edge: 0.008, light: false, sun: false });
    glow.add(new THREE.PlaneGeometry(3.78, 1.772).rotateY(Math.PI), { c: 0xffffff }, { x: -1.1, y: 1.63, z: N - 0.0715, region: SHEET.wall, light: false, sun: false });
    framed(f, 5.35, 1.66, N, Math.PI, 0.5, 0.69, SHEET.printB);
    framed(f, 6.02, 1.66, N, Math.PI, 0.5, 0.69, SHEET.printA);
    // ---- RUGS under the planning table and at Mary's desk
    room.at(0, 0, 0); glow.at(0, 0, 0);
    for (const [x, z, w, d] of [[-3.35, 1.75, 2.9, 2.9], [5.05, 3.05, 2.1, 2.7]] as const) {
      room.box(w, 0.012, d, P.rugEdge, { x, y: 0.006, z, edge: 0.004, light: false, sun: false });
      room.sheet(w - 0.12, d - 0.12, P.rug, 12, 12, { x, y: 0.0125, z, tip: -S });
    }
  }

  /** WHAT KEEPS THE SUN OFF MARY AND DANA: the window wall and the north wall as plain boxes, cast but never seen. */
  private shade(): THREE.Mesh {
    const parts: THREE.BufferGeometry[] = [], deep = ROOM.north - ROOM.south, E = ROOM.east + 0.05;
    const box = (w: number, h: number, d: number, x: number, y: number, z: number): void => { parts.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z)); };
    box(0.1, WINDOWS.sill, deep, E, WINDOWS.sill / 2, 0);
    box(0.05, WINDOWS.railHalf * 2, deep, E, WINDOWS.rail, 0);
    for (let k = 0; k <= 5; k++) box(0.1, ROOM.ceiling, WINDOWS.post * 2, E, ROOM.ceiling / 2, ROOM.south + k * WINDOWS.bay);
    WINDOWS.heads.forEach((head, k) => box(0.1, ROOM.ceiling + 1 - head, WINDOWS.bay, E, (ROOM.ceiling + 1 + head) / 2, ROOM.south + WINDOWS.bay * (k + 0.5)));
    box(ROOM.east - ROOM.west, ROOM.ceiling + 1, 0.1, (ROOM.east + ROOM.west) / 2, (ROOM.ceiling + 1) / 2, ROOM.north + 0.05);
    const g = mergeGeometries(parts), m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    for (const p of parts) p.dispose();
    const mesh = new THREE.Mesh(g, m);
    mesh.name = 'hq shade'; mesh.castShadow = true; mesh.renderOrder = -1;
    this.own.push(g, m);
    return mesh;
  }

  /** The morning light: the low sun through the windows (the key light), and the sky's soft light from their side. */
  light(sky: THREE.HemisphereLight, key: THREE.DirectionalLight, keyDir: THREE.Vector3): void {
    this.lights = { sky, key };
    keyDir.copy(SUN);
    key.color.set(SUN_LIGHT.colour);
    this.setLight(0);
  }

  /** The scene's two lights between the morning (0) and a face in a screen's light (1); the room dims with them. */
  private setLight(k: number): void {
    const l = this.lights;
    if (!l) return;
    l.key.intensity = SUN_LIGHT.onPeople * (1 + (BY_SCREEN.sun - 1) * k);
    l.sky.color.set(MORNING.sky).lerp(this.tint.set(BY_SCREEN.sky), k);
    l.sky.groundColor.set(MORNING.ground).lerp(this.tint.set(BY_SCREEN.ground), k);
    l.sky.intensity = MORNING.soft + (BY_SCREEN.soft - MORNING.soft) * k;
    // (the soft light comes from the way its lamp stands: the windows' side, or the screen before her face)
    l.sky.position.set(...MORNING.from).normalize().lerp(this.way.set(1, -0.32, 0).normalize(), k);
    this.uniforms.hqLit.value = 1 + (BY_SCREEN.room - 1) * k;
  }

  /** THE ROOM GIVES WAY to a screen's light on a face, and comes back (eased; `now`: at once). No light is added for it. */
  faceInScreenLight(on: boolean, now = false): void { this.wantByScreen = on ? 1 : 0; if (now) { this.byScreen = this.wantByScreen; this.setLight(this.byScreen); } }

  /** What Mary's screen shows: a canvas (her terminal draws it), sent up again whenever `screenChanged` says so. */
  showOnScreen(canvas: HTMLCanvasElement): void {
    this.screenPicture?.dispose();
    this.screenPicture = new THREE.CanvasTexture(canvas);
    this.screenPicture.colorSpace = THREE.SRGBColorSpace;
    this.screenPicture.anisotropy = 4;
    this.screenMaterial.map = this.screenPicture;
    this.screenMaterial.color.set(0xffffff);
    this.screenMaterial.needsUpdate = true;
  }
  screenChanged(): void { if (this.screenPicture) this.screenPicture.needsUpdate = true; }

  /** The coffee machine's light blinks this pattern, once (its beeps are heard with it). */
  blinkMachine(pattern: SignalPattern): void { this.beeping = { pattern, t: 0 }; }

  /** Her step from (x, z): kept inside the room, out of the furniture, and off whoever stands there. */
  private move(x: number, z: number, sx: number, sz: number, out: GroundPoint): GroundPoint {
    const r = BODY;
    let px = Math.max(ROOM.west + r + 0.05, Math.min(ROOM.east - r - 0.32, x + sx));
    let pz = Math.max(ROOM.south + r + 0.05, Math.min(ROOM.north - r - 0.05, z + sz));
    for (const b of this.blocks) {
      const dx = px - b.x, dz = pz - b.z, ox = b.hx + r - Math.abs(dx), oz = b.hz + r - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;
      // (out of it the shorter way)
      if (ox < oz) px += Math.sign(dx || 1) * ox; else pz += Math.sign(dz || 1) * oz;
    }
    this.crowd?.(this.people);
    for (const p of this.people) {
      const cx = px - p.x, cz = pz - p.z, d = Math.hypot(cx, cz), keep = r + p.r;
      if (d < keep && d > 1e-6) { px = p.x + (cx / d) * keep; pz = p.z + (cz / d) * keep; }
    }
    out.x = px; out.z = pz;
    return out;
  }

  /** THE CAMERA KEPT IN THE ROOM: brought in along its line from her to just inside the walls (cameraRig.ts). */
  keepClear(from: THREE.Vector3, to: THREE.Vector3): void {
    const room = 0.2;
    const inside = (x: number, z: number): boolean => x > ROOM.west + room && x < ROOM.east - room && z > ROOM.south + room && z < ROOM.north - room;
    if (inside(to.x, to.z)) return;
    let a = 0, b = 1;
    for (let k = 0; k < 10; k++) { const m = (a + b) / 2; if (inside(from.x + (to.x - from.x) * m, from.z + (to.z - from.z) * m)) a = m; else b = m; }
    to.set(from.x + (to.x - from.x) * a, from.y + (to.y - from.y) * a, from.z + (to.z - from.z) * a);
  }

  /** The room from above (the minimap), and what is to be found in it: her terminal. */
  mapAreas(): number[][] { return [[ROOM.west, ROOM.south, ROOM.east, ROOM.south, ROOM.east, ROOM.north, ROOM.west, ROOM.north]]; }
  mapPoints(): { x: number; z: number; done: boolean }[] { return [{ x: this.terminal.at.x, z: this.terminal.at.z, done: this.done.reports }]; }

  /** Once a frame of play. */
  update(dt: number): void {
    const u = this.uniforms;
    u.hqTime.value += dt;
    // (the machine's light: the pattern while it beeps, else barely on)
    const b = this.beeping;
    if (b) {
      b.t += dt;
      const k = Math.floor(b.t / b.pattern.beat);
      this.blink.value = k < b.pattern.beats.length && b.pattern.beats[k] && b.t - k * b.pattern.beat < 0.2 ? 1 : 0.15;
      if (k >= b.pattern.beats.length) this.beeping = null;
    }
    this.mug.update(dt);
    this.eachFrame?.(dt);
    if (this.byScreen !== this.wantByScreen) {
      const step = dt / BY_SCREEN.seconds, off = this.wantByScreen - this.byScreen;
      this.byScreen = Math.abs(off) <= step ? this.wantByScreen : this.byScreen + Math.sign(off) * step;
      this.setLight(this.byScreen * this.byScreen * (3 - 2 * this.byScreen));
    }
    // (the floor a little darker under whoever stands on it: Mary, where the sun's target follows her, and the others)
    const feet = u.hqFeet.value, her = this.lights?.key.target.position;
    if (her) {
      feet[0].set(her.x, her.z, 0.5);
      // (the sun's shadow picture reaches only so far toward the sun: from far across the room the unseen window wall is
      //  brought nearer along the sun's own way, which leaves its shadow where it was)
      this.shadeMesh.position.copy(SUN).multiplyScalar(-Math.max(0, (ROOM.east - her.x) / SUN.x - 7));
    }
    this.crowd?.(this.people);
    for (let k = 1; k < FEET; k++) { const p = this.people[k - 1]; if (p) feet[k].set(p.x, p.z, 0.5); else feet[k].z = 0; }
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.own) d.dispose();
    this.screenPicture?.dispose();
    this.screenMaterial.dispose();
    this.mug.dispose();
    this.air.dispose();
    this.rack.dispose();
  }
}
