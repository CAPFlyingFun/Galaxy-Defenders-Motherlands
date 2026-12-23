// ============================================================================
// headquarters.ts -- THE OPENING DEMO'S SCENE 4: A.R.C.H. HEADQUARTERS, THE MORNING AFTER (Mary; a BLOCKOUT).
//
// Joshua's opening demo, Draft 1 (2026-11-22; docs/plan/MOTHERLANDS_PLAN.md section 5): "DAY 10 | 08:16 | A.R.C.H.
// HEADQUARTERS: morning sun, terminals, a coffee machine. A colleague: 'You're here early.' / 'Couldn't sleep.' Nothing
// from John yet. The camera moves behind her and the player takes over. Objective: Check the latest expedition
// reports." The draft's notes: the chamber and headquarters are SEPARATE LIGHT SCENES (the island is not loaded).
//
// A BLOCKOUT (plain shapes, real light; the art later), all made in code, nothing to download:
//
//   THE ROOM      an open-plan office 16 x 11 m under a 3.2 m ceiling: pale floor, white walls, light panels in the
//                 ceiling; along its east side TALL WINDOWS, the low morning sun coming in through them (the scene's
//                 key light, its shadows if Real shadows are on) and a bright morning outside (hills, palms, sky: a
//                 picture made in code on a backdrop beyond the glass).
//   THE TERMINALS four desks with monitors glowing their A.R.C.H. screens; MARY'S by the windows: READ REPORTS.
//   THE COFFEE    a counter by the door with the coffee machine on it (COFFEE: a cup, if she wants one).
//   THE WALL      a big display on the north wall: A.R.C.H. FIELD OPERATIONS and the expedition's last check-in.
//   THE RACK      on the north wall by Mary's desk, her belt and guns hanging on it (beltRack.ts, 2026-12-23): PUT ON
//                 BELT, TAKE OFF BELT.
//   A COLLEAGUE   a stand-in (expedition.ts' figures, with hair and a tablet), by the middle desks.
//
// What the game asks of it: where Mary can stand (`walls`: inside the room, round the desks and the counter), where
// the camera may go (`keepClear`: inside the walls, under the ceiling, `ceiling`), its lights (`light`), and its parts
// for the story (story/chapters/maryHeadquarters.ts).
// ============================================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Walls } from '../../input/playerMotion';
import type { GroundPoint } from '../collision';
import { HEROINE_RADIUS } from '../collision';
import { Member, MemberParts } from './expedition';
import { seeded } from '../../story/glyphs';
import { BeltRack } from './beltRack';

/** The room: its half width (x), half depth (z) and its ceiling (metres). GAME TUNING (a blockout). */
const HALF_X = 8, HALF_Z = 5.5, CEILING = 3.2;
/** Where along the north wall the belt rack hangs (its middle). */
const RACK_X = 3.7;
/** The windows' sill and head heights, along the east wall. */
const SILL = 0.55, HEAD = 2.85;

/** A box in the room that stops her (its middle, half sizes), axis-aligned. */
interface Block { x: number; z: number; hx: number; hz: number }

/** A thing the story uses here: where it is (its middle) and where she stands to use it. */
export interface HqThing { readonly at: THREE.Vector3; readonly standAt: { x: number; z: number } }

/** The monitors' screens: lines of an A.R.C.H. desktop, made in code. */
function screenPicture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 160;
  const g = canvas.getContext('2d');
  const random = seeded(11);
  if (g) {
    g.fillStyle = '#0d2236'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#5ee8c8'; g.font = '700 14px system-ui, sans-serif'; g.fillText('A.R.C.H.', 10, 22);
    g.fillStyle = 'rgba(94, 232, 200, 0.35)'; g.fillRect(10, 30, 236, 2);
    for (let k = 0; k < 9; k++) {
      g.fillStyle = `rgba(200, 225, 245, ${0.3 + random() * 0.4})`;
      g.fillRect(10, 42 + k * 12, 40 + random() * 180, 5);
    }
    g.strokeStyle = 'rgba(94, 232, 200, 0.7)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(170, 140);
    for (let k = 0; k < 8; k++) g.lineTo(170 + k * 10, 140 - random() * 40);
    g.stroke();
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}

/** The big wall display: A.R.C.H. FIELD OPERATIONS, an island's outline with the site marked, the last check-in. */
function wallPicture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const g = canvas.getContext('2d');
  if (g) {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#0b1a2b'); grad.addColorStop(1, '#10263b');
    g.fillStyle = grad; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#5ee8c8'; g.font = '800 44px system-ui, sans-serif'; g.fillText('A.R.C.H.', 40, 70);
    g.fillStyle = '#9fc2dd'; g.font = '600 24px system-ui, sans-serif'; g.fillText('FIELD OPERATIONS', 40, 104);
    // (an island's outline, made from a wobbling circle: which island is not decided, so it is no real one)
    g.strokeStyle = 'rgba(94, 232, 200, 0.8)'; g.lineWidth = 3;
    g.beginPath();
    const random = seeded(5);
    const bumps = Array.from({ length: 9 }, () => random());
    for (let k = 0; k <= 90; k++) {
      const a = (k / 90) * Math.PI * 2;
      let r = 150;
      bumps.forEach((b, i) => { r += Math.sin(a * (i + 2) + b * 6) * (14 / (i + 1)); });
      const x = 300 + Math.cos(a) * r * 1.15, y = 310 + Math.sin(a) * r * 0.82;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.stroke();
    g.fillStyle = 'rgba(94, 232, 200, 0.08)'; g.fill();
    g.fillStyle = '#ffb347'; g.beginPath(); g.arc(352, 268, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255, 179, 71, 0.6)'; g.beginPath(); g.arc(352, 268, 18, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#eaf2ff'; g.font = '700 26px system-ui, sans-serif';
    g.fillText('EXPEDITION · SUBSURFACE SITE', 560, 200);
    g.fillStyle = '#9fc2dd'; g.font = '500 22px system-ui, sans-serif';
    g.fillText('Day 10 of 10', 560, 240);
    g.fillText('Last check-in: Day 9, 07:58', 560, 276);
    g.fillText('Next scheduled: Day 10, 12:00', 560, 312);
    g.fillStyle = '#ffb347'; g.fillText('Status: awaiting contact', 560, 348);
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}

/** Outside the windows: a bright morning, hills and palms against the sky. */
function outsidePicture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 384;
  const g = canvas.getContext('2d');
  const random = seeded(77);
  if (g) {
    const sky = g.createLinearGradient(0, 0, 0, 384);
    sky.addColorStop(0, '#8fc4ec'); sky.addColorStop(0.55, '#d8ecf7'); sky.addColorStop(0.8, '#fff1d6'); sky.addColorStop(1, '#f6e3bd');
    g.fillStyle = sky; g.fillRect(0, 0, 1024, 384);
    // (the sun's glow, low to the left of the windows)
    const sun = g.createRadialGradient(260, 250, 4, 260, 250, 220);
    sun.addColorStop(0, 'rgba(255, 250, 230, 1)'); sun.addColorStop(0.15, 'rgba(255, 236, 190, 0.7)'); sun.addColorStop(1, 'rgba(255, 236, 190, 0)');
    g.fillStyle = sun; g.fillRect(0, 0, 1024, 384);
    // hills, far (hazed) and near
    for (const [y0, colour, amp] of [[250, '#9db8a6', 40], [295, '#5f8a62', 30]] as const) {
      g.fillStyle = colour; g.beginPath(); g.moveTo(0, 384);
      for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y0 - Math.sin(x * 0.006 + y0) * amp - Math.sin(x * 0.021) * amp * 0.3);
      g.lineTo(1024, 384); g.closePath(); g.fill();
    }
    // palms
    g.strokeStyle = '#2f4a32'; g.fillStyle = '#2f4a32';
    for (let k = 0; k < 7; k++) {
      const x = 60 + random() * 900, base = 384, top = 230 + random() * 60;
      g.lineWidth = 5; g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + 14, (base + top) / 2, x + 8, top); g.stroke();
      for (let f = 0; f < 7; f++) {
        const a = -Math.PI + (f / 6) * Math.PI;
        g.lineWidth = 3; g.beginPath(); g.moveTo(x + 8, top);
        g.quadraticCurveTo(x + 8 + Math.cos(a) * 30, top + Math.sin(a) * 18 - 6, x + 8 + Math.cos(a) * 52, top + 18);
        g.stroke();
      }
    }
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}

export class Headquarters {
  readonly group = new THREE.Group();
  readonly walls: Walls;
  readonly ceiling = CEILING;
  /** Where Mary starts (by the door, looking in at the room) and the way she faces. */
  readonly start: { x: number; z: number; yaw: number };
  /** Her terminal (READ REPORTS), the coffee machine (COFFEE), and the colleague (TALK). */
  readonly terminal: HqThing;
  readonly coffee: HqThing;
  readonly colleagueAt: THREE.Vector3;
  /** The rack her belt and guns hang on, and where it is (PUT ON BELT). */
  readonly rack = new BeltRack();
  readonly rackAt: THREE.Vector3;
  /** What the story has done here (for the minimap's dots). */
  readonly done = { reports: false, coffee: false };
  private readonly blocks: Block[] = [];
  private readonly colleague: Member;
  private readonly parts = new MemberParts();
  private readonly screens: THREE.MeshBasicMaterial;
  private readonly disposables: { dispose(): void }[] = [];
  private time = 0;

  constructor() {
    const solid: THREE.BufferGeometry[] = [];
    const glow: THREE.BufferGeometry[] = [];
    const colour = new THREE.Color();
    /** A box of one colour into the room's one draw (`block`: it stops her, as a floor rectangle). */
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number, block = false): void => {
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
      g.deleteAttribute('uv');
      g.translate(x, y, z);
      const n = (g.attributes.position as THREE.BufferAttribute).count;
      const c = new Float32Array(n * 3);
      colour.set(hex);
      for (let i = 0; i < n; i++) { c[i * 3] = colour.r; c[i * 3 + 1] = colour.g; c[i * 3 + 2] = colour.b; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      solid.push(g);
      if (block) this.blocks.push({ x, z, hx: w / 2, hz: d / 2 });
    };
    /** A flat glowing picture (screens, the wall display, the ceiling's panels): `u0..u1` of its picture. */
    const plane = (w: number, h: number, x: number, y: number, z: number, turnY: number, tiltX = 0, list = glow): THREE.BufferGeometry => {
      const g = new THREE.PlaneGeometry(w, h);
      g.rotateX(tiltX);
      g.rotateY(turnY);
      g.translate(x, y, z);
      list.push(g);
      return g;
    };

    // ---- THE ROOM: floor, ceiling, walls (the east wall round its windows) ------------------------------------------
    box(HALF_X * 2 + 0.4, 0.1, HALF_Z * 2 + 0.4, 0, -0.05, 0, 0xb9b5ad);
    box(HALF_X * 2 + 0.4, 0.1, HALF_Z * 2 + 0.4, 0, CEILING + 0.05, 0, 0xf2f2ef);
    box(HALF_X * 2, CEILING, 0.2, 0, CEILING / 2, -HALF_Z - 0.1, 0xe6e3dd);   // south
    box(HALF_X * 2, CEILING, 0.2, 0, CEILING / 2, HALF_Z + 0.1, 0xe6e3dd);    // north
    box(0.2, CEILING, HALF_Z * 2, -HALF_X - 0.1, CEILING / 2, 0, 0xe2dfd8);   // west (the door's)
    // (east: the sill, the head over the windows, and mullions between the panes)
    box(0.2, SILL, HALF_Z * 2, HALF_X + 0.1, SILL / 2, 0, 0xd8d5ce);
    box(0.2, CEILING - HEAD, HALF_Z * 2, HALF_X + 0.1, (CEILING + HEAD) / 2, 0, 0xd8d5ce);
    for (let z = -HALF_Z; z <= HALF_Z + 0.01; z += 2.2) box(0.24, HEAD - SILL, 0.16, HALF_X + 0.1, (SILL + HEAD) / 2, z, 0x40454c);
    // (a skirting and the door's frame, on the west wall)
    box(0.06, 0.1, HALF_Z * 2, -HALF_X + 0.03, 0.05, 0, 0x7a776f);
    box(0.08, 2.2, 1.1, -HALF_X + 0.04, 1.1, -1.2, 0x8c7a62);

    // ---- THE DESKS: two rows of two, each a top, legs, a chair and a monitor (its screen glows) ---------------------
    const desk = (x: number, z: number, faceX: number): { screen: THREE.Vector3 } => {
      box(1.6, 0.05, 0.8, x, 0.74, z, 0xcbb894, true);
      for (const [lx, lz] of [[-0.74, -0.34], [0.74, -0.34], [-0.74, 0.34], [0.74, 0.34]]) box(0.05, 0.72, 0.05, x + lx, 0.36, z + lz, 0x3a3d42);
      // (the monitor stands on the desk's far edge, its screen toward whoever sits at it: they face +x or -x)
      const mx = x + faceX * 0.15, mz = z;
      box(0.06, 0.4, 0.62, mx + faceX * 0.03, 1.02, mz, 0x1b1d21);
      box(0.2, 0.04, 0.2, mx + faceX * 0.03, 0.78, mz, 0x2b2e33);
      plane(0.58, 0.36, mx - faceX * 0.005, 1.02, mz, faceX > 0 ? -Math.PI / 2 : Math.PI / 2);
      // (a chair on the near side)
      const cx = x - faceX * 0.75;
      box(0.5, 0.08, 0.5, cx, 0.46, z, 0x2e3238);
      box(0.08, 0.5, 0.5, cx - faceX * 0.24, 0.76, z, 0x2e3238);
      box(0.06, 0.42, 0.06, cx, 0.21, z, 0x50545a);
      this.blocks.push({ x: cx, z, hx: 0.28, hz: 0.28 });
      return { screen: new THREE.Vector3(mx, 1.02, mz) };
    };
    desk(-1.6, 2.6, 1);
    desk(-1.6, -1.6, 1);
    desk(2.4, -1.6, 1);
    const mine = desk(4.6, 2.6, 1);
    this.terminal = { at: mine.screen, standAt: { x: 4.6 - 0.75 - 0.55, z: 2.6 - 0.5 } };

    // ---- THE COFFEE: a counter by the door, the machine on it ---------------------------------------------------------
    box(0.65, 0.92, 2.4, -HALF_X + 0.35, 0.46, -3.8, 0xd5d0c6, true);
    box(0.4, 0.52, 0.38, -HALF_X + 0.32, 1.18, -4.0, 0x2a2c30);
    box(0.16, 0.12, 0.16, -HALF_X + 0.52, 1.0, -4.0, 0xf3f1ec);   // (a cup under the spout)
    this.coffee = { at: new THREE.Vector3(-HALF_X + 0.35, 1.1, -4.0), standAt: { x: -HALF_X + 1.35, z: -4.0 } };

    // ---- PLANTS: two pots by the windows -------------------------------------------------------------------------------
    for (const z of [-4.4, 4.6]) {
      box(0.45, 0.5, 0.45, HALF_X - 0.5, 0.25, z, 0x6a5a48, true);
      const leaves = new THREE.IcosahedronGeometry(0.45, 0).toNonIndexed();
      leaves.deleteAttribute('uv');
      leaves.scale(1, 1.4, 1);
      leaves.translate(HALF_X - 0.5, 1.05, z);
      const n = (leaves.attributes.position as THREE.BufferAttribute).count;
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { c[i * 3] = 0.24; c[i * 3 + 1] = 0.45 + 0.1 * Math.random(); c[i * 3 + 2] = 0.22; }
      leaves.setAttribute('color', new THREE.BufferAttribute(c, 3));
      solid.push(leaves);
    }

    // one draw for everything solid
    const room = new THREE.Mesh(mergeGeometries(solid), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }));
    for (const g of solid) g.dispose();
    room.geometry.computeVertexNormals();
    room.castShadow = true;
    room.receiveShadow = true;
    room.name = 'hq room';
    this.group.add(room);
    this.disposables.push(room.geometry, room.material as THREE.Material);

    // ---- WHAT GLOWS: the screens (one picture for all of them) and the coffee machine's light --------------------------
    const screenPic = screenPicture();
    this.screens = new THREE.MeshBasicMaterial({ map: screenPic });
    const screenMesh = new THREE.Mesh(mergeGeometries(glow), this.screens);
    for (const g of glow) g.dispose();
    screenMesh.name = 'hq screens';
    this.group.add(screenMesh);
    this.disposables.push(screenMesh.geometry, screenPic, this.screens);

    // the ceiling's light panels (plain glowing white)
    const panels: THREE.BufferGeometry[] = [];
    for (let x = -6; x <= 6; x += 3) for (const z of [-2.6, 2.6]) plane(1.2, 0.6, x, CEILING - 0.005, z, 0, Math.PI / 2, panels);
    const panelMaterial = new THREE.MeshBasicMaterial({ color: 0xfafcff });
    const panelMesh = new THREE.Mesh(mergeGeometries(panels), panelMaterial);
    for (const g of panels) g.dispose();
    this.group.add(panelMesh);
    this.disposables.push(panelMesh.geometry, panelMaterial);

    // the wall display, north
    const wallPic = wallPicture();
    const wallMaterial = new THREE.MeshBasicMaterial({ map: wallPic });
    const wallGeo = new THREE.PlaneGeometry(4.2, 2.1);
    wallGeo.rotateY(Math.PI);
    wallGeo.translate(-0.6, 1.75, HALF_Z - 0.02);
    const wallMesh = new THREE.Mesh(wallGeo, wallMaterial);
    this.group.add(wallMesh);
    this.disposables.push(wallGeo, wallPic, wallMaterial);

    // the windows: faint glass, and the bright morning beyond (never fogged: it is far and lit by the sun)
    const glass = new THREE.MeshBasicMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.1, depthWrite: false });
    const glassGeo = new THREE.PlaneGeometry(HALF_Z * 2, HEAD - SILL);
    glassGeo.rotateY(-Math.PI / 2);
    glassGeo.translate(HALF_X + 0.05, (SILL + HEAD) / 2, 0);
    this.group.add(new THREE.Mesh(glassGeo, glass));
    const outside = outsidePicture();
    const outsideMaterial = new THREE.MeshBasicMaterial({ map: outside, fog: false });
    const outsideGeo = new THREE.PlaneGeometry(64, 24);
    outsideGeo.rotateY(-Math.PI / 2);
    outsideGeo.translate(HALF_X + 22, 6, 0);
    this.group.add(new THREE.Mesh(outsideGeo, outsideMaterial));
    this.disposables.push(glass, glassGeo, outside, outsideMaterial, outsideGeo);

    // ---- THE BELT RACK: on the north wall behind Mary's desk, in sight as she comes to her terminal ------------------
    this.rackAt = new THREE.Vector3(RACK_X, 1.4, HALF_Z);
    this.rack.group.position.set(RACK_X, 0, HALF_Z);
    this.rack.group.rotation.y = Math.PI;   // (out from the wall into the room: south)
    this.group.add(this.rack.group);

    // ---- THE COLLEAGUE: a stand-in by the middle desks, with a tablet, looking at the wall display ----------------
    this.colleagueAt = new THREE.Vector3(0.6, 0, 0.6);
    this.colleague = new Member({ id: 'colleague', name: 'COLLEAGUE', jacket: 0x3d5a80, trousers: 0x2b2c31, holds: 'tablet', hair: 0x2a1d14 }, this.parts, this.colleagueAt.x, this.colleagueAt.z, -2.4);
    this.colleague.look = new THREE.Vector3(-0.6, 1.8, HALF_Z);
    this.group.add(this.colleague.root);

    // Mary starts just in from the door on the west side, looking in (east, +x): far enough in that the camera has
    // room behind her when it moves there
    this.start = { x: -HALF_X + 2.6, z: -1.2, yaw: Math.PI / 2 };
    this.walls = { move: (x, z, sx, sz, out) => this.move(x, z, sx, sz, out) };
  }

  /** The morning light: the low sun through the east windows (the key light), and the room's own soft light. */
  light(sky: THREE.HemisphereLight, key: THREE.DirectionalLight, keyDir: THREE.Vector3): void {
    sky.color.set(0xeaf3ff); sky.groundColor.set(0xa89c8a); sky.intensity = 1.35;
    key.color.set(0xffe0b2); key.intensity = 2.3;
    keyDir.set(1, 0.42, -0.42).normalize();
  }

  /** The colleague turns to Mary and moves a hand while speaking, for `seconds`. */
  talk(seconds: number): void { this.colleague.talking = seconds; }

  /** Where to stand to talk to the colleague. */
  get colleagueSpot(): { x: number; z: number } { return { x: this.colleagueAt.x - 1.2, z: this.colleagueAt.z - 0.6 }; }

  /** Her step from (x, z): kept inside the room, out of the desks, chairs, the counter, and the colleague. */
  private move(x: number, z: number, sx: number, sz: number, out: GroundPoint): GroundPoint {
    const r = HEROINE_RADIUS;
    let px = Math.max(-HALF_X + r + 0.05, Math.min(HALF_X - r - 0.25, x + sx));
    let pz = Math.max(-HALF_Z + r + 0.05, Math.min(HALF_Z - r - 0.05, z + sz));
    for (const b of this.blocks) {
      const dx = px - b.x, dz = pz - b.z, ox = b.hx + r - Math.abs(dx), oz = b.hz + r - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;
      // (out of it the shorter way)
      if (ox < oz) px += Math.sign(dx || 1) * ox; else pz += Math.sign(dz || 1) * oz;
    }
    const cx = px - this.colleagueAt.x, cz = pz - this.colleagueAt.z, d = Math.hypot(cx, cz), keep = r + 0.3;
    if (d < keep && d > 1e-6) { px = this.colleagueAt.x + (cx / d) * keep; pz = this.colleagueAt.z + (cz / d) * keep; }
    out.x = px; out.z = pz;
    return out;
  }

  /** THE CAMERA KEPT IN THE ROOM: brought in along its line from her to just inside the walls (cameraRig.ts). */
  keepClear(from: THREE.Vector3, to: THREE.Vector3): void {
    const room = 0.2;
    const inside = (x: number, z: number): boolean => Math.abs(x) < HALF_X - room && Math.abs(z) < HALF_Z - room;
    if (inside(to.x, to.z)) return;
    let a = 0, b = 1;
    for (let k = 0; k < 10; k++) { const m = (a + b) / 2; if (inside(from.x + (to.x - from.x) * m, from.z + (to.z - from.z) * m)) a = m; else b = m; }
    to.set(from.x + (to.x - from.x) * a, from.y + (to.y - from.y) * a, from.z + (to.z - from.z) * a);
  }

  /** The room from above (the minimap). */
  mapAreas(): number[][] { return [[-HALF_X, -HALF_Z, HALF_X, -HALF_Z, HALF_X, HALF_Z, -HALF_X, HALF_Z]]; }
  /** The things to find on the minimap: her terminal and the coffee. */
  mapPoints(): { x: number; z: number; done: boolean }[] {
    return [{ x: this.terminal.at.x, z: this.terminal.at.z, done: this.done.reports }, { x: this.coffee.at.x, z: this.coffee.at.z, done: this.done.coffee }];
  }

  update(dt: number, mary: THREE.Vector3, camera: THREE.Vector3): void {
    this.time += dt;
    this.colleague.update(dt, mary, camera);
    // (the screens' faint flicker of a refresh, now and then)
    const k = 0.92 + 0.08 * Math.sin(this.time * 0.7);
    this.screens.color.setScalar(k);
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.disposables) d.dispose();
    this.parts.dispose();
    this.rack.dispose();
  }
}
