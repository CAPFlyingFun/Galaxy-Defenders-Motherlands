// ============================================================================
// underground.ts -- THE PROLOGUE'S WHOLE PLACE BENEATH THE ISLAND: the passage, the chamber, and what lies past it.
//
// Joshua's opening demo: Scene 1 is the passage (tunnel.ts), Scenes 2 and 3 the chamber at its end (chamber.ts; the team in
// it are the story's cast: story/cast/) and, once the new archway opens, the ledge over the enormous tunnel (abyss.ts). They
// are ONE place, walked through without a cut: the passage's crack comes out through the chamber's doorway. This joins them
// for the game:
//
//   WALLS        where he can step: the passage's own walls in the passage and its crack, the chamber's in the chamber
//                and on the ledge (each knows its own; at the doorway the chamber hands him to the crack and back).
//   THE CAMERA   kept inside the rock (`keepClear`): a point is in the open if it is in the passage OR the chamber's
//                space, and the camera is brought in to the first rock on its way out from him. The camera that FOLLOWS him
//                also comes down as it comes in, and to one side when it is very near, so that he stays in the picture.
//   THE BEAM     how far the flashlight's beam goes before it meets rock (`rayLength`), the same space.
//   THE AIR      by where the CAMERA is, a shot of the story's as much as the game's own: black and thick in the passage,
//                thin in the great chamber, a blue haze over the drop. And only what can be seen from there is drawn.
//   THE WAY      for the arrows on the floor, the minimap and the distance: along the passage while he is in it, then
//                straight across the chamber (it is open: a straight line does not go through rock).
//   LIGHTS OUT   the end of Scene 3: everything that glows, together (`setLights`); the tiny lights row by row (`lightsOut`).
// ============================================================================

import * as THREE from 'three';
import type { Walls } from '../../input/playerMotion';
import type { GroundPoint } from '../collision';
import { Abyss } from './abyss';
import { CAVE } from './caveLight';
import { Chamber, CHAMBER } from './chamber';
import { CaveDust } from './dust';
import { dropStoneTiles } from './stoneTiles';
import { Tunnel } from './tunnel';

/** THE AIR in each part, by where the camera is: how thick (FogExp2 density), what the distance fades to, and how strong the faint light from everywhere is. GAME TUNING. */
const AIR = {
  passage: { thick: 0.042, colour: new THREE.Color(0, 0, 0), faint: 0.14 },
  chamber: { thick: 0.0135, colour: new THREE.Color(0.0011, 0.002, 0.0042), faint: 0.21 },
  ledge: { thick: 0.0048, colour: new THREE.Color(0.0045, 0.0115, 0.025), faint: 0.15 },
} as const;
/** The stone takes the faint light more than a body does: the rock of a real place throws light about, this one does not. */
const STONE_FAINT = 1.9;
/** The air changes over this long as the camera moves from one part to the next, seconds; at once if it jumps this far (metres): a cut. */
const AIR_SECONDS = 0.7;
const CUT_FROM = 2.5;

/**
 * THE CAMERA THAT FOLLOWS HIM, in here: over his head it is `over` metres up and `rise` more for each metre behind him (so near
 * him it is low, just over his shoulder, and he never drops out of the bottom of the picture), at most as high as the game's
 * own, with `headroom` over it, behind him and `ahead` of him; nearer than `beside`, it slides `side` metres to one side of
 * him, past his head. In the passage it is no further back than `inPassage`: his light reaches no further, and all behind it
 * is dark.
 */
const FOLLOW = { over: 1.72, rise: 0.26, room: 0.22, headroom: 0.2, ahead: 1.6, beside: 3.6, side: 0.46, seconds: 0.3, outSpeed: 7, inPassage: 4.4, feelers: 4, feelApart: 0.06, perRadian: 16 } as const;

/** Where he is: the passage (and its crack), the chamber, or out on the ledge. */
export type UndergroundZone = 'passage' | 'chamber' | 'ledge';

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Underground {
  readonly group = new THREE.Group();
  readonly tunnel: Tunnel;
  readonly chamber: Chamber;
  /** What falls and hangs in the air, anywhere down here. */
  readonly dust: CaveDust;
  /** Who stands in the room, as circles on the floor (the story's cast: story/stages/undergroundStage.ts). */
  crowd: ((out: { x: number; z: number; r: number }[]) => void) | null = null;
  /** The team are all out through the doorway (the barrier may come down fast). */
  teamOut: () => boolean = () => false;
  /** The lamps and screens the team carry, 0 .. 1, with the place's lights. */
  lampsOf: ((on: number) => void) | null = null;
  /** The enormous tunnel past the arch. Built with the rest, behind the splash (building it as the arch opens would be a hitch in the middle of the scene); drawn only once the arch opens. */
  readonly abyss: Abyss;
  /** SCENE 3'S LAST SHOT, places that hold up (pictured): from close by him on the ledge, back and up over the drop until his torch is a dot. `look` where it looks at first, `lookTo` at the end. */
  readonly pullBack: { readonly from: THREE.Vector3; readonly to: THREE.Vector3; readonly look: THREE.Vector3; readonly lookTo: THREE.Vector3 };
  readonly walls: Walls;
  /** The scene's fog and its faint all-round light (the stage gives them), set by where the camera is. */
  fog: THREE.FogExp2 | null = null;
  ambient: THREE.HemisphereLight | null = null;
  /** How strongly the place's lights are on, 0 .. 1 (`setLights`). */
  private lights = 1;
  private thickNow: number = AIR.passage.thick;
  private faintNow: number = AIR.passage.faint;
  private readonly people: { x: number; z: number; r: number }[] = [];
  /** The camera's place (the game's own object: read as the picture is drawn, once a shot has been laid over it), and where it was last. */
  private eye: THREE.Vector3 | null = null;
  private readonly eyeWas = new THREE.Vector3(1e6, 0, 0);
  /** (seconds since the air was last set, and the last frame's own length) */
  private step = 0;
  private frame = 0;
  private readonly john = new THREE.Vector3(1e6, 0, 0);
  private onLedge = false;
  /** The following camera: how high it is, how far behind, and to which side (-1 .. 1), eased. */
  private readonly behind = { x: Infinity, z: 0, up: 0, far: 4, most: 0, side: 1, side0: 1 };

  constructor() {
    this.tunnel = new Tunnel();
    this.chamber = new Chamber(
      { x: this.tunnel.endAt.x, z: this.tunnel.endAt.z, dirX: this.tunnel.endDir.x, dirZ: this.tunnel.endDir.z },
      { half: this.tunnel.endHalfWidth, height: this.tunnel.endHeight },
    );
    this.dust = new CaveDust(this.chamber.light);
    this.tunnel.dust = this.chamber.dust = this.dust;
    const ch = this.chamber, origin = new THREE.Vector3().copy(ch.centre).addScaledVector(ch.archOut, CHAMBER.radius + CHAMBER.wallThick);
    this.abyss = new Abyss(origin, ch.archOut, ch.archSide, CHAMBER.arch);
    this.pullBack = this.abyss.pullBack;
    this.group.add(this.tunnel.group, ch.group, this.abyss.group, this.dust.points);
    this.walls = { move: (x, z, sx, sz, out) => this.move(x, z, sx, sz, out) };
    // THE AIR AND WHAT IS DRAWN are set as the picture is about to be drawn: the story lays its shots over the game's camera
    // after `update`, and the fog must be the shot's, not the fog where the game's camera waits. (three.js brings every
    // object's place up to date first thing as it draws: this rides on that.)
    const own = this.group.updateMatrixWorld.bind(this.group);
    this.group.updateMatrixWorld = (force?: boolean) => { this.see(); own(force); };
  }

  /** Where he starts: Scene 1 at the passage's dead end; a test start in a later scene just inside the doorway. */
  startFor(scene: number): { x: number; z: number; yaw: number } {
    return scene >= 2 ? this.chamber.entry : this.tunnel.start;
  }

  /** Which part of the place (x, z) is in. */
  zoneAt(x: number, z: number): UndergroundZone {
    const c = this.chamber.centre, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz);
    if (d < CHAMBER.radius - 0.1) return 'chamber';
    if (this.chamber.archOpen && dx * this.chamber.archOut.x + dz * this.chamber.archOut.z > CHAMBER.radius * 0.8) return 'ledge';
    return 'passage';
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

  private openAlong(from: THREE.Vector3, dir: THREE.Vector3, d: number, room: number): boolean { return this.open(from.x + dir.x * d, from.y + dir.y * d, from.z + dir.z * d, room); }

  /** How far from `from` along `dir` (one long) the way is in the open, at most `most` metres. */
  private clearFor(from: THREE.Vector3, dir: THREE.Vector3, most: number, room: number): number {
    const steps = Math.max(1, Math.min(24, Math.ceil(most / 0.4))), each = most / steps;
    let last = 0;
    for (let k = 1; k <= steps; k++) {
      if (this.openAlong(from, dir, k * each, room)) { last = k * each; continue; }
      let a = last, b = k * each;
      for (let h = 0; h < 6; h++) { const m = (a + b) / 2; if (this.openAlong(from, dir, m, room)) a = m; else b = m; }
      return a;
    }
    return most;
  }

  /**
   * THE CAMERA KEPT OUT OF THE ROCK (cameraRig.ts `keepClear`, and the story's shots): looking from `from` to where the camera wants to
   * be (`to`), it comes in along that line to just short of the first rock in the way. A shot IN THE CHAMBER, or out over the drop, is
   * left where it was put, whatever stands between (the column is there to be looked past), as long as its place is in the open; so
   * is one that looks at a point in the rock itself (a slab, a carving).
   *
   * THE CAMERA THAT FOLLOWS HIM is asked for the same way, from a point hanging over his head, higher than anyone's eyes (that is
   * how it is told from a shot, which looks at someone): see `follow`.
   */
  keepClear(from: THREE.Vector3, to: THREE.Vector3): void {
    const way = this.way.subVectors(to, from), most = way.length();
    if (most < 1e-3) return;
    way.multiplyScalar(1 / most);
    if (from.y > 2.02 && Math.hypot(from.x - this.john.x, from.z - this.john.z) < 1.2) { this.follow(from, to, way, most); return; }
    const room = this.zoneAt(from.x, from.z), free = room !== 'passage' && room === this.zoneAt(to.x, to.z) && this.open(to.x, to.y, to.z, FOLLOW.room);
    if (free) return;
    if (this.open(from.x, from.y, from.z, FOLLOW.room)) { to.copy(from).addScaledVector(way, this.clearFor(from, way, most, FOLLOW.room)); return; }
    for (let d = most; d > 0 && !this.open(to.x, to.y, to.z, FOLLOW.room); d -= 0.25) to.copy(from).addScaledVector(way, Math.max(0, d));
  }
  private readonly way = new THREE.Vector3();
  private readonly across = new THREE.Vector3();
  private readonly feeler = new THREE.Vector3();

  /**
   * THE CAMERA THAT FOLLOWS HIM. Brought straight in under a low roof it ended up over his head, looking past him; and at a bend, or
   * passing a doorway, it jumped. So here: it comes DOWN as it comes in (FOLLOW), and slides past his shoulder when very near;
   * it FEELS to both sides of its line, so it is already coming in before the line meets the rock; and as he walks in through the
   * chamber's doorway it comes out of the crack after him bit by bit.
   */
  private follow(from: THREE.Vector3, to: THREE.Vector3, way: THREE.Vector3, asked: number): void {
    const b = this.behind, F = FOLLOW, k = 1 - Math.exp(-this.frame / F.seconds), high = from.y, zone = this.zoneAt(from.x, from.z);
    // (just come into play, or put somewhere else: at its place at once)
    const fresh = Math.hypot(from.x - b.x, from.z - b.z) > CUT_FROM;
    b.x = from.x; b.z = from.z;
    const longest = zone === 'passage' ? Math.min(asked, F.inPassage) : asked;
    b.most = fresh ? longest : Math.min(asked, b.most + (longest - b.most) * k);
    const most = b.most;
    // HOW HIGH: under the roof here, and no higher over him than suits how far back it can go; and lower where a little higher there is
    // less room behind him or in front of him (the lintel of a doorway, the crack's low roof): on its way down before it gets there
    const roof = zone === 'passage' ? this.tunnel.roofAt(from.x, from.z) - F.room - 0.1 : high;
    let up = Math.min(high, roof, F.over + F.rise * b.far);
    const low = this.clearAt(F.over, from, way, most) * 0.85, ahead = this.feeler.copy(way).negate(), next = this.clearFor(from, ahead, F.ahead, F.room) * 0.85;
    while (up > F.over && (this.clearAt(up + F.headroom, from, way, most) < low || this.clearFor(from, ahead, F.ahead, F.room) < next)) up -= 0.15;
    b.up = fresh ? up : b.up + (Math.max(F.over, up) - b.up) * k;
    while (b.up > F.over && !this.open(from.x, b.up, from.z, F.room)) b.up -= 0.1;
    let far = this.clearAt(b.up, from, way, most);
    // HOW FAR: a line a little to either side may not go so far; the nearer to this one, the nearer to that
    for (let n = 1; n <= F.feelers; n++) for (let side = -1; side <= 1; side += 2) {
      const a = side * n * F.feelApart, c = Math.cos(a), s = Math.sin(a);
      this.feeler.set(way.x * c + way.z * s, way.y, way.z * c - way.x * s);
      if (far > n * F.feelApart * F.perRadian) far = Math.min(far, this.clearFor(from, this.feeler, most, F.room) + n * F.feelApart * F.perRadian);
    }
    // (in the chamber, a line that goes out through an opening: the further in he is, the less of what is past the wall)
    if (zone === 'chamber') {
      const c = this.chamber.centre, px = from.x - c.x, pz = from.z - c.z, w2 = way.x * way.x + way.z * way.z || 1e-6, h = px * way.x + pz * way.z, R = CHAMBER.radius - 0.45;
      const wall = (-h + Math.sqrt(Math.max(0, h * h - w2 * (px * px + pz * pz - R * R)))) / w2;
      if (far > wall) far = wall + (far - wall) * smooth(3.4, 0.5, R - Math.hypot(px, pz));
    }
    // (in at once, never through rock; out again gently)
    b.far = fresh ? far : Math.min(far, b.far + F.outSpeed * this.frame + 1e-4);
    from.y = b.up;
    to.copy(from).addScaledVector(way, b.far);
    // TO ONE SIDE, very near him (past his head, but not so far that he is out of the picture): the side that has the room, keeping
    // to the one it is on while that has enough
    const beside = Math.min(F.side * (1 - smooth(0.9, F.beside, b.far)), 0.12 + 0.5 * b.far), l = Math.hypot(way.x, way.z);
    if (beside < 0.01 || l < 0.05) return;
    // (his right, seen from behind: `way` runs back from him)
    this.across.set(way.z / l, 0, -way.x / l);
    const right = this.clearFor(to, this.across, F.side, F.room), left = this.clearFor(to, this.across.negate(), F.side, F.room);
    if (b.side0 > 0 ? right < left - 0.15 && right < F.side * 0.7 : left < right - 0.15 && left < F.side * 0.7) b.side0 = -b.side0;
    b.side += (b.side0 - b.side) * k;
    const want = b.side * beside, can = want > 0 ? Math.min(want, right) : -Math.min(-want, left);
    // (`across` is his left now)
    to.addScaledVector(this.across, -can);
  }

  /** (how far back it can go from `up` metres over the floor: `from` is left at that height) */
  private clearAt(up: number, from: THREE.Vector3, way: THREE.Vector3, most: number): number { from.y = up; return this.clearFor(from, way, most, FOLLOW.room); }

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

  /** The arch begins to open (Scene 3), the enormous tunnel beyond it. `now`: open at once (a checkpoint come back to). */
  openArch(now = false): Promise<void> {
    this.chamber.openArch(now);
    return Promise.resolve();
  }

  /** Everything that glows, together, 0 (out) .. 1 (on): the chamber, the crack's light, the expedition's lamps, past the arch. */
  setLights(level: number): void {
    this.lights = Math.max(0, Math.min(1, level));
    this.chamber.lights = this.lights;
    this.tunnel.setGlow(this.lights);
    this.lampsOf?.(this.lights);
    this.abyss.setLights(this.lights);
  }

  /** The tiny lights below go out row by row, from the furthest toward him, over `seconds`; resolves once they are out. */
  lightsOut(seconds: number): Promise<void> { return this.abyss.lightsOut(seconds); }

  /** Once a frame: the clock, the chamber, the crack's light, what lies past the arch, the dust. `camera`: its place (kept: read again as the picture is drawn). */
  update(dt: number, john: THREE.Vector3, camera: THREE.Vector3): void {
    CAVE.uTime.value += dt;
    this.step += dt;
    this.frame = dt;
    this.eye = camera;
    this.john.copy(john);
    this.tunnel.update(dt);
    this.chamber.update(dt, john, this.teamOut());
    this.abyss.update(dt);
    // (out on the ledge the glow of the deep comes up on him: the crack's light, which nobody can see any more, lent to it)
    const out = this.zoneAt(john.x, john.z) === 'ledge';
    if (out !== this.onLedge) { this.onLedge = out; this.tunnel.lendGlow(out ? this.abyss.glowAt : null, 7); }
    this.dust.update();
  }

  /** As the picture is drawn: the air where the camera is, and only what can be seen from there. */
  private see(): void {
    const eye = this.eye;
    if (!eye) return;
    const ch = this.chamber, t = this.tunnel, zone = this.zoneAt(eye.x, eye.z);
    const s = zone === 'passage' ? t.sOf(eye.x, eye.z) : 0;
    // (through the crack the air thins toward the chamber's)
    const into = zone === 'passage' ? smooth(t.crackFrom - 4, t.length - 1, s) : zone === 'chamber' ? 1 : 0;
    const a = zone === 'ledge' ? AIR.ledge : AIR.passage, b = zone === 'ledge' ? AIR.ledge : AIR.chamber;
    const thick = a.thick + (b.thick - a.thick) * into, faint = (a.faint + (b.faint - a.faint) * into) * Math.max(0.12, zone === 'passage' ? 0.5 + 0.5 * this.lights : this.lights);
    const k = eye.distanceTo(this.eyeWas) > CUT_FROM ? 1 : 1 - Math.exp(-this.step / AIR_SECONDS);
    this.eyeWas.copy(eye);
    this.step = 0;
    this.thickNow += (thick - this.thickNow) * k;
    this.faintNow += (faint - this.faintNow) * k;
    const colour = CAVE.uAirColour.value;
    colour.lerp(this.airWant.copy(a.colour).lerp(b.colour, into).multiplyScalar(this.lights * 0.9 + 0.1), k);
    CAVE.uAirDensity.value = this.thickNow;
    if (this.fog) { this.fog.density = this.thickNow; this.fog.color.copy(colour); }
    if (this.ambient) {
      this.ambient.intensity = this.faintNow;
      CAVE.uSkyLight.value.copy(this.ambient.color).multiplyScalar(this.faintNow * STONE_FAINT);
      CAVE.uGroundLight.value.copy(this.ambient.groundColor).multiplyScalar(this.faintNow * STONE_FAINT * 2.4);
    }
    // WHAT IS DRAWN
    t.showFrom(zone === 'passage' ? s : zone === 'chamber' ? null : Infinity);
    ch.room.visible = zone !== 'passage' || s > t.crackFrom - 16;
    this.abyss.group.visible = zone === 'ledge' || (zone === 'chamber' && ch.archSunk > 0);
  }
  private readonly airWant = new THREE.Color();

  /** The place from above for the minimap: the passage's two walls, and the chamber's round floor. */
  mapAreas(): number[][] {
    const c = this.chamber.centre, R = CHAMBER.radius, ring: number[] = [];
    for (let k = 0; k <= 48; k++) { const a = (k / 48) * Math.PI * 2; ring.push(c.x + Math.sin(a) * R, c.z + Math.cos(a) * R); }
    return [ring];
  }

  dispose(): void {
    this.tunnel.dispose();
    this.chamber.dispose();
    this.abyss.dispose();
    this.dust.dispose();
    dropStoneTiles();
    this.group.removeFromParent();
  }
}
