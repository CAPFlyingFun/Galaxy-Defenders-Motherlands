// ============================================================================
// storyCamera.ts -- THE STORY'S CAMERA: shots laid over the game's own camera, and handed back to it (contracts.ts `Shot`).
//
// (THE FOUNDATION'S SIMPLE VERSION, 2026-12-23: cuts, moves, glides, a two-shot and the hand-back. The cinematics agent
//  makes it right: framing kept out of walls and off a big body, drift, what each talk shows.)
//
// The game's camera (camera/cameraRig.ts) goes on underneath, every frame, as if nothing were laid over it. `apply` is
// called after it (story/stage.ts): while a shot has the picture, the camera is put where the shot says; handing back, it
// is moved from there to where the game's camera is NOW, over a moment, so it lands exactly on it whatever the player did.
// ============================================================================
import * as THREE from 'three';
import type { Shot, StoryCamera, StoryPoint } from '../contracts';

const smooth = (k: number): number => k * k * (3 - 2 * k);
const clamp01 = (k: number): number => Math.max(0, Math.min(1, k));
/** Drawn from this near while a shot has the picture (metres): first person draws from 1 cm, too fine for a far view. */
const NEAR = 0.05;

export class ShotCamera implements StoryCamera {
  /** The picture is the story's from now on (true), or the game's again (false): the stage shows the played one whole. */
  onActive: ((on: boolean) => void) | null = null;
  /** Keep a wanted camera place in the open (walls), looking from the point it looks at: the stage's (`keepClear`). */
  keepClear: ((from: THREE.Vector3, to: THREE.Vector3) => void) | null = null;
  /** How near the game's camera the picture must be, handing back, for `onActive(false)` (first person: her head hidden). */
  private shot: Shot | null = null;
  private t = 0;
  private moved: (() => void) | null = null;
  private back: { t: number; seconds: number; done: () => void } | null = null;
  private readonly at = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private fov = 0;
  /** The picture as last drawn, and as it was when this shot or hand-back began (what it glides from). */
  private readonly lastAt = new THREE.Vector3();
  private readonly lastTurn = new THREE.Quaternion();
  private lastFov = 0;
  private readonly fromAt = new THREE.Vector3();
  private readonly fromTurn = new THREE.Quaternion();
  private fromFov = 0;
  private readonly m = new THREE.Matrix4();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private game = { near: 0, fov: 0 };

  get active(): boolean { return this.shot !== null || this.back !== null; }

  play(shot: Shot): Promise<void> {
    const was = this.active;
    this.fromAt.copy(this.lastAt); this.fromTurn.copy(this.lastTurn); this.fromFov = this.lastFov;
    this.moved?.();
    this.back?.done();
    this.back = null;
    this.shot = shot;
    this.t = 0;
    if (!was) this.onActive?.(true);
    return new Promise((done) => {
      this.moved = done;
      if (!shot.to && !shot.lookTo && shot.fovTo === undefined) { this.moved = null; done(); }
    });
  }

  twoShot(a: StoryPoint, b: StoryPoint, on: 'a' | 'b'): void {
    // over the listener's shoulder, a little to one side, on the face of the one who speaks; the same side for both
    const speaker = on === 'a' ? a : b, listener = on === 'a' ? b : a, side = on === 'a' ? -1 : 1;
    const from = new THREE.Vector3(), out = new THREE.Vector3();
    void this.play({
      from: () => {
        const s = read(speaker, this.a), l = read(listener, this.b);
        out.subVectors(l, s).setY(0).normalize();
        return from.copy(l).addScaledVector(out, 0.28).add(this.offset.set(-out.z * 0.42 * side, 0.06, out.x * 0.42 * side));
      },
      look: speaker, fov: 34,
    });
  }
  private readonly offset = new THREE.Vector3();

  handBack(seconds = 0.6): Promise<void> {
    if (!this.active) return Promise.resolve();
    this.fromAt.copy(this.lastAt); this.fromTurn.copy(this.lastTurn); this.fromFov = this.lastFov;
    this.moved?.(); this.moved = null;
    this.shot = null;
    this.back?.done();
    return new Promise((done) => { this.back = { t: 0, seconds, done }; });
  }

  /** Once a frame, after the game's camera is placed: lay the shot over it. */
  apply(camera: THREE.PerspectiveCamera, dt: number): void {
    if (!this.active) { this.remember(camera); return; }
    this.game.near = camera.near; this.game.fov = camera.fov;
    if (this.back) {
      const b = this.back;
      b.t += dt;
      const k = b.seconds > 0 ? smooth(clamp01(b.t / b.seconds)) : 1;
      if (k >= 1) { this.back = null; this.onActive?.(false); this.remember(camera); b.done(); return; }
      this.at.lerpVectors(this.fromAt, camera.position, k);
      this.turn.slerpQuaternions(this.fromTurn, camera.quaternion, k);
      this.fov = this.fromFov + (camera.fov - this.fromFov) * k;
    } else {
      const s = this.shot!;
      this.t += dt;
      const k = s.seconds ? smooth(clamp01(this.t / s.seconds)) : 1;
      this.at.copy(read(s.from, this.a));
      this.look.copy(read(s.look, this.b));
      if (s.to) this.at.lerp(read(s.to, this.a), k);
      if (s.lookTo) this.look.lerp(read(s.lookTo, this.b), k);
      this.keepClear?.(this.a.copy(this.look), this.at);
      this.turn.setFromRotationMatrix(this.m.lookAt(this.at, this.look, this.up));
      const fov = s.fov ?? camera.fov;
      this.fov = s.fovTo !== undefined ? fov + (s.fovTo - fov) * k : fov;
      if (s.glide && this.t < s.glide) {
        const g = smooth(clamp01(this.t / s.glide));
        this.at.lerpVectors(this.fromAt, this.at, g);
        this.turn.slerpQuaternions(this.fromTurn, this.turn, g);
        this.fov = this.fromFov + (this.fov - this.fromFov) * g;
      }
      if (k >= 1 && this.moved) { const done = this.moved; this.moved = null; done(); }
    }
    camera.position.copy(this.at);
    camera.quaternion.copy(this.turn);
    camera.near = NEAR;
    camera.fov = this.fov;
    camera.updateProjectionMatrix();
    this.lastAt.copy(this.at); this.lastTurn.copy(this.turn); this.lastFov = this.fov;
    this.laid = true;
  }
  private laid = false;

  /** Before the game's camera is placed: its lens put back as it was (a shot has its own). */
  restore(camera: THREE.PerspectiveCamera): void {
    if (!this.laid) return;
    this.laid = false;
    camera.near = this.game.near; camera.fov = this.game.fov;
    camera.updateProjectionMatrix();
  }

  private remember(camera: THREE.PerspectiveCamera): void {
    this.lastAt.copy(camera.position); this.lastTurn.copy(camera.quaternion); this.lastFov = camera.fov;
  }
}

function read(p: StoryPoint, into: THREE.Vector3): THREE.Vector3 { return into.copy(typeof p === 'function' ? p() : p); }
