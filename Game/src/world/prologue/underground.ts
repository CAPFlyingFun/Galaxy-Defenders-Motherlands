// ============================================================================
// underground.ts -- THE PROLOGUE'S WHOLE PLACE BENEATH THE ISLAND: the passage, the chamber, and what lies past it.
//
// Joshua's opening demo, Draft 1: Scene 1 is the passage (tunnel.ts), Scenes 2 and 3 the chamber at its end
// (chamber.ts; the team in it are the story's cast: story/cast/) and, once the new archway opens, the ledge over the enormous tunnel
// (abyss.ts, made only then). They are ONE place, walked through without a cut: the passage's crack comes out through
// the chamber's doorway. This joins them for the game:
//
//   WALLS        where he can step: the passage's own walls in the passage and its crack, the chamber's in the chamber
//                and on the ledge (each knows its own; at the doorway the chamber hands him to the crack and back).
//   THE CAMERA   kept inside the rock (`keepClear`): a point is in the open if it is in the passage OR the chamber's
//                space, and the camera is brought in to the first rock on its way out from him.
//   THE BEAM     how far the flashlight's beam goes before it meets rock (`rayLength`), the same space.
//   THE AIR      the black fog thins in the big chamber and more out over the drop, so the far side reads; the faint
//                ambient light rises a little in the chamber (its work lamp and the structure light it too).
//   THE WAY      for the arrows on the floor, the minimap and the distance: along the passage while he is in it, then
//                straight across the chamber (it is open: a straight line does not go through rock).
//   LIGHTS OUT   the end of Scene 3: everything that glows, together (`setLights`).
// ============================================================================

import * as THREE from 'three';
import type { Walls } from '../../input/playerMotion';
import type { GroundPoint } from '../collision';
import { Tunnel } from './tunnel';
import { Chamber, CHAMBER } from './chamber';
import type { Abyss } from './abyss';

/** The black fog's thickness (FogExp2 density) in the passage, the chamber and out over the drop. GAME TUNING. */
const FOG = { passage: 0.045, chamber: 0.024, ledge: 0.006 } as const;
/** The faint light from everywhere (the hemisphere light): in the passage, and in the chamber while its lights are on. */
const AMBIENT = { passage: 0.07, chamber: 0.16 } as const;

/** Where he is: the passage (and its crack), the chamber, or out on the ledge. */
export type UndergroundZone = 'passage' | 'chamber' | 'ledge';

export class Underground {
  readonly group = new THREE.Group();
  readonly tunnel: Tunnel;
  readonly chamber: Chamber;
  /** Who stands in the room, as circles on the floor (the story's cast: story/stages/undergroundStage.ts). */
  crowd: ((out: { x: number; z: number; r: number }[]) => void) | null = null;
  /** The team are all out through the doorway (the barrier may come down fast). */
  teamOut: () => boolean = () => false;
  /** The lamps and screens the team carry, 0 .. 1, with the place's lights. */
  lampsOf: ((on: number) => void) | null = null;
  /** The enormous tunnel past the arch: made when the arch begins to open (`openArch`). */
  abyss: Abyss | null = null;
  readonly walls: Walls;
  /** The scene's fog and its faint all-round light (main.ts gives them), set by where he is. */
  fog: THREE.FogExp2 | null = null;
  ambient: THREE.HemisphereLight | null = null;
  /** How strongly the place's lights are on, 0 .. 1 (`setLights`). */
  private lights = 1;
  private fogNow: number = FOG.passage;
  private ambientNow: number = AMBIENT.passage;
  private readonly people: { x: number; z: number; r: number }[] = [];
  private readonly probe = new THREE.Vector3();

  constructor() {
    this.tunnel = new Tunnel();
    this.chamber = new Chamber(
      { x: this.tunnel.endAt.x, z: this.tunnel.endAt.z, dirX: this.tunnel.endDir.x, dirZ: this.tunnel.endDir.z },
      { half: this.tunnel.endHalfWidth, height: this.tunnel.endHeight },
    );
    this.group.add(this.tunnel.group, this.chamber.group);
    this.walls = { move: (x, z, sx, sz, out) => this.move(x, z, sx, sz, out) };
  }

  /** Where he starts: Scene 1 at the passage's dead end; a test start in a later scene just inside the doorway. */
  startFor(scene: number): { x: number; z: number; yaw: number } {
    return scene >= 2 ? this.chamber.entry : this.tunnel.start;
  }

  /** Which part of the place (x, z) is in. */
  zoneAt(x: number, z: number): UndergroundZone {
    if (!this.chamber.inRealm(x, z)) return 'passage';
    const c = this.chamber.centre;
    return Math.hypot(x - c.x, z - c.z) > CHAMBER.radius + 0.4 ? 'ledge' : 'chamber';
  }

  /** Inside the chamber proper (past its doorway, not in the crack): the story's "he has rejoined the expedition". */
  inChamber(x: number, z: number): boolean {
    const c = this.chamber.centre;
    return Math.hypot(x - c.x, z - c.z) < CHAMBER.radius - 1.0;
  }

  // ---- Walls, camera, beam --------------------------------------------------------------------------------------------

  /** His step from (x, z): the chamber's walls inside it, the passage's in the passage, handed over at the doorway. */
  private move(x: number, z: number, sx: number, sz: number, out: GroundPoint): GroundPoint {
    const ch = this.chamber;
    // (the expedition stand in his way while they stand)
    this.crowd?.(this.people);
    ch.people.length = 0;
    for (const p of this.people) ch.people.push(p);
    const nowIn = ch.inRealm(x, z), nextIn = ch.inRealm(x + sx, z + sz);
    if (!nowIn && !nextIn) return this.tunnel.walls.move(x, z, sx, sz, out);
    if (nowIn) {
      ch.resolve(x, z, x + sx, z + sz, out);
      // (out through the doorway into the crack: the passage places him there)
      if (!ch.inRealm(out.x, out.z)) return this.tunnel.walls.move(x, z, out.x - x, out.z - z, out);
      return out;
    }
    // (from the crack into the doorway: the passage keeps him in the crack's width, then the chamber has him; not
    //  once the barrier is down: there is no way in from the crack then)
    this.tunnel.walls.move(x, z, sx, sz, out);
    if (!ch.doorOpen && ch.inRealm(out.x, out.z)) { out.x = x; out.z = z; return out; }
    if (ch.inRealm(out.x, out.z)) ch.resolve(x, z, out.x, out.z, out);
    return out;
  }

  /** Is (x, y, z) in the open, at least `room` from the rock: the passage or the chamber's space? */
  private open(x: number, y: number, z: number, room: number): boolean {
    return this.chamber.insideAt(x, y, z, room) || this.tunnel.insideAt(x, y, z, room);
  }

  /**
   * THE CAMERA KEPT OUT OF THE ROCK (cameraRig.ts `keepClear`): looking from `from` (by him, in the open) to where the
   * camera wants to be (`to`), it comes in along that line to just short of the first rock in the way. (As the
   * passage's own did; now over the whole place.)
   */
  keepClear(from: THREE.Vector3, to: THREE.Vector3): void {
    const ROOM = 0.22, STEPS = 12;
    // (the point it looks from must itself be in the open: under a low roof it comes down until it is)
    for (let k = 0; k < 24 && !this.open(from.x, from.y, from.z, ROOM) && from.y > ROOM + 0.1; k++) from.y -= 0.1;
    let lastIn = 0;
    const p = this.probe;
    const ok = (k: number): boolean => this.open(p.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k).x, p.y, p.z, ROOM);
    for (let s = 1; s <= STEPS; s++) {
      if (ok(s / STEPS)) { lastIn = s / STEPS; continue; }
      let a = lastIn, b = s / STEPS;
      for (let h = 0; h < 6; h++) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m; }
      to.set(from.x + (to.x - from.x) * a, from.y + (to.y - from.y) * a, from.z + (to.z - from.z) * a);
      return;
    }
  }

  /** How far a line from `origin` along `dir` goes before it meets rock (metres, at most `most`): the flashlight's. */
  rayLength(origin: THREE.Vector3, dir: THREE.Vector3, most: number): number {
    const STEP = 0.4;
    for (let d = STEP; d <= most; d += STEP) {
      if (!this.open(origin.x + dir.x * d, origin.y + dir.y * d, origin.z + dir.z * d, 0)) return d;
    }
    return most;
  }

  // ---- The way to the objective ----------------------------------------------------------------------------------------

  /** How far it is to walk from (x, z) to the objective `to` (metres): along the passage, then across the chamber. */
  distanceTo(x: number, z: number, progress: number, to: { x: number; z: number } | null): number | null {
    if (!to) return null;
    const t = this.tunnel, door = this.chamber.doorAt;
    const meIn = this.chamber.inRealm(x, z), itIn = this.chamber.inRealm(to.x, to.z) && !this.inCrack(to);
    if (meIn && itIn) return Math.hypot(to.x - x, to.z - z);
    if (!meIn && itIn) return Math.max(0, t.length - progress) + Math.hypot(to.x - door.x, to.z - door.z);
    if (meIn && !itIn) return Math.hypot(door.x - x, door.z - z) + Math.max(0, t.length - t.sOf(to.x, to.z));
    return Math.abs(t.sOf(to.x, to.z) - progress);
  }

  /** (a point exactly at the crack's end counts as the passage's: Scene 1's way to the doorway) */
  private inCrack(p: { x: number; z: number }): boolean {
    return Math.hypot(p.x - this.chamber.doorAt.x, p.z - this.chamber.doorAt.z) < 0.05;
  }

  /**
   * Where along the passage the arrows on the floor should lead (metres), for an objective `to` from where he is in
   * the passage (`progress`): the objective's own place, or the doorway's for one in the chamber. Null in the chamber
   * (there the arrows go straight: `straightTo`).
   */
  passageTarget(x: number, z: number, to: { x: number; z: number } | null): number | null {
    if (!to || this.chamber.inRealm(x, z)) return null;
    const itIn = this.chamber.inRealm(to.x, to.z) && !this.inCrack(to);
    return itIn ? this.tunnel.length + 2 : this.tunnel.sOf(to.x, to.z);
  }

  // ---- The story's parts ----------------------------------------------------------------------------------------------

  /** The arch begins to open (Scene 3): the enormous tunnel beyond it is made now (it was not needed before). */
  async openArch(): Promise<void> {
    if (!this.abyss) {
      const { Abyss } = await import('./abyss');
      const ch = this.chamber;
      const origin = new THREE.Vector3().copy(ch.centre).addScaledVector(ch.archOut, CHAMBER.radius + CHAMBER.wallThick);
      this.abyss = new Abyss(origin, ch.archOut, ch.archSide, this.stoneMaterial(), CHAMBER.arch);
      this.group.add(this.abyss.group);
    }
    this.chamber.openArch();
  }

  /** (the chamber's rock material, for the cliff and ledge: the same stone) */
  private stoneMaterial(): THREE.Material {
    let found: THREE.Material | null = null;
    this.chamber.group.traverse((n) => { if (!found && n.name === 'chamber stone') found = (n as THREE.Mesh).material as THREE.Material; });
    return found ?? new THREE.MeshStandardMaterial({ color: 0x3a3632, flatShading: true });
  }

  /** Everything that glows, together, 0 (out) .. 1 (on): the chamber, the crack's light, the expedition's lamps, past the arch. */
  setLights(level: number): void {
    this.lights = Math.max(0, Math.min(1, level));
    this.chamber.lights = this.lights;
    this.tunnel.setGlow(this.lights);
    this.lampsOf?.(this.lights);
    this.abyss?.setLights(this.lights);
  }

  /** Once a frame: where he is sets the air; the chamber, the expedition and what lies past the arch move. */
  update(dt: number, john: THREE.Vector3, camera: THREE.Vector3): void {
    this.tunnel.update(dt);
    this.chamber.update(dt, john, this.teamOut());
    this.abyss?.update(dt);
    // THE AIR, eased as he goes from one part to the next (by the camera's place: it is what sees)
    const zone = this.zoneAt(camera.x, camera.z);
    const wantFog = zone === 'ledge' ? FOG.ledge : zone === 'chamber' ? FOG.chamber : FOG.passage;
    const wantAmbient = zone === 'passage' ? AMBIENT.passage : AMBIENT.passage + (AMBIENT.chamber - AMBIENT.passage) * this.lights;
    const k = 1 - Math.exp(-dt / 0.8);
    this.fogNow += (wantFog - this.fogNow) * k;
    this.ambientNow += (wantAmbient * Math.max(0.15, this.lights) - this.ambientNow) * k;
    if (this.fog) this.fog.density = this.fogNow;
    if (this.ambient) this.ambient.intensity = this.ambientNow;
  }

  /** The place from above for the minimap: the passage's two walls, and the chamber's round floor. */
  mapAreas(): number[][] {
    const c = this.chamber.centre, R = CHAMBER.radius, ring: number[] = [];
    for (let k = 0; k <= 48; k++) { const a = (k / 48) * Math.PI * 2; ring.push(c.x + Math.sin(a) * R, c.z + Math.cos(a) * R); }
    return [ring];
  }

  dispose(): void {
    this.tunnel.dispose();
    this.chamber.dispose();
    this.abyss?.dispose();
    this.group.removeFromParent();
  }
}
