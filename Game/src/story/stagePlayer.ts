// ============================================================================
// stagePlayer.ts -- THE PLAYED CHARACTER AS THE STORY MOVES THEM (contracts.ts `StoryPlayer`), joined to the game's own body.
//
// The body, its walk, its feet and its hands are the game's, untouched: this only says where to walk, which way to face,
// what to look at, a pose to lay over it, a hand to put somewhere; main.ts asks it where it would ask the stick.
// ============================================================================
import * as THREE from 'three';
import type { CameraRig } from '../camera/cameraRig';
import type { Hand, HeroineHands } from '../core/contracts';
import type { CastProp, GroundSpot, StandSpot, StoryPlayer, StoryPoint } from './contracts';
import type { StageGame } from './stage';
import { StoryHold } from './storyHold';

/** What it needs of a body past the game's own contract (the fast heroine has it; the simple stand-in body does not). */
export interface StageBody {
  readonly poses?: { to(pose: string | null, seconds?: number): void };
  mouth?(out: THREE.Vector3, forward?: THREE.Vector3): THREE.Vector3;
  readonly hands?: HeroineHands | null;
}

/** Held up this long on a walk of the story's, it counts as there (never a script stuck on a wall). */
const STUCK_SECONDS = 2;

interface Walk { readonly to: GroundSpot; readonly speed: number; readonly done: () => void; stuck: number; x: number; z: number }

export class StagePlayer implements StoryPlayer {
  readonly eye = new THREE.Vector3();
  readonly mouth = new THREE.Vector3();
  /** Where the story walks them now (main.ts steps them there), or null. */
  walking: Walk | null = null;
  private game: StageGame | null = null;
  private faceTo: number | GroundSpot | null = null;
  private looking: StoryPoint | null = null;
  private view: { yaw: number; pitch: number } | null = null;
  private view0 = 0;
  private readonly hands: Record<Hand, { point: StoryPoint | null; on: boolean }> = { left: { point: null, on: false }, right: { point: null, on: false } };
  private readonly m = new THREE.Matrix4();
  private readonly into = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly spot = new THREE.Vector3();

  constructor(readonly id: 'john' | 'mary') {}

  join(game: StageGame): void { this.game = game; }

  get x(): number { return this.game?.feet.x ?? 0; }
  get z(): number { return this.game?.feet.z ?? 0; }
  get yaw(): number { return this.game?.facing.base ?? 0; }
  get viewYaw(): number { return this.view0; }

  walkTo(to: GroundSpot, speed = 1.1): Promise<void> {
    this.walking?.done();
    return new Promise((done) => { this.walking = { to, speed, done, stuck: 0, x: NaN, z: NaN }; });
  }
  face(to: number | GroundSpot | null): void { this.faceTo = to; }
  lookAt(point: StoryPoint | null): void { this.looking = point; }
  place(at: StandSpot): void {
    const g = this.game;
    if (!g) return;
    this.walking?.done(); this.walking = null;
    g.feet.x = at.x; g.feet.z = at.z;
    g.facing.reset(at.yaw);
  }
  pose(id: string | null, seconds = 0.6): void { this.game?.body.poses?.to(id, seconds); }
  reach(side: 1 | -1, point: StoryPoint | null): void { this.hands[side === 1 ? 'left' : 'right'].point = point; }
  /** What each hand holds for the story, and the hand holding it (storyHold.ts). While it holds something, `reach` says where
   *  the THING goes; with nothing in it, where the palm goes. */
  readonly held: Record<Hand, StoryHold> = { left: new StoryHold('left'), right: new StoryHold('right') };
  hold(prop: CastProp, side: 1 | -1 = -1): void { this.held[side === 1 ? 'left' : 'right'].set(prop); }
  setView(yaw: number, pitch = 0): void {
    this.view = { yaw, pitch };
    this.game?.rig.faceAtOnce(yaw, pitch);
  }

  // ---- for the stage and the game loop --------------------------------------------------------------------------------

  /** The way the body faces for the story, or null: where it was told (walking too: sideways through a crack), else the way it
   *  walks. */
  faceYaw(): number | null {
    const f = this.faceTo;
    if (f === null) return null;
    return typeof f === 'number' ? f : Math.atan2(f.x - this.x, f.z - this.z);
  }

  /** Where the head looks for the story: its way and its tip up or down, or null. */
  headLook(): { yaw: number; pitch: number } | null {
    if (!this.looking) return null;
    const p = typeof this.looking === 'function' ? this.looking() : this.looking;
    const dx = p.x - this.eye.x, dy = p.y - this.eye.y, dz = p.z - this.eye.z;
    return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.max(0.05, Math.hypot(dx, dz))) };
  }

  /** Before the body is posed: a walk that has got there (or is held up) ends, the hands go where they were asked. */
  step(dt: number): void {
    const w = this.walking;
    if (w) {
      const left = Math.hypot(w.to.x - this.x, w.to.z - this.z);
      const went = Math.hypot(this.x - w.x, this.z - w.z);
      w.stuck = Number.isFinite(went) && went < 0.05 * dt ? w.stuck + dt : 0;
      w.x = this.x; w.z = this.z;
      if (left < 0.04 || w.stuck > STUCK_SECONDS) { this.walking = null; w.done(); }
    }
    const hands = this.game?.body.hands;
    if (!hands?.flatPose) return;
    for (const hand of ['left', 'right'] as const) {
      const h = this.hands[hand], held = this.held[hand];
      // (something in the hand: the thing goes where the script says; a gun in it is never pushed aside)
      if (held.holding && !hands.hasGun(hand)) {
        const p = typeof h.point === 'function' ? h.point() : h.point;
        held.step(dt, hands, this.eye, this.yaw, p ? this.spot.copy(p) : null);
        h.on = false;
        continue;
      }
      held.step(dt, hands, this.eye, this.yaw, null, 'none');   // (nothing in it: put away if there was)
      if (!h.point) { if (h.on) { h.on = false; hands.reach(hand, null); } continue; }
      if (hands.hasGun(hand)) continue;
      this.spot.copy(typeof h.point === 'function' ? h.point() : h.point);
      this.into.set(this.spot.x - this.x, 0, this.spot.z - this.z).normalize();
      hands.flatPose(hand, this.spot, this.into, this.up, this.m);
      if (h.on) hands.moveReach(hand, this.m); else { hands.reach(hand, this.m, undefined, true); h.on = true; }
    }
  }

  /** Once the game's camera is placed: where the eyes are and the way the view looks. */
  see(rig: CameraRig): void {
    const body = this.game?.body;
    if (!body) return;
    body.eye(this.eye);
    if (body.mouth) { body.mouth(this.mouth, this.into); this.mouth.addScaledVector(this.into, 0.04); } else this.mouth.copy(this.eye).setY(this.eye.y - 0.08);
    this.view0 = rig.viewYaw;
  }

  /** The player has the view again: where the story set it, or the way the body faces now (so ahead is ahead). */
  giveBackView(): void {
    const g = this.game;
    if (!g) return;
    if (this.view) g.rig.faceAtOnce(this.view.yaw, this.view.pitch);
    else g.rig.faceAtOnce(g.facing.base);
    this.view = null;
  }
}
