// ============================================================================
// standInMember.ts -- A CAST MEMBER MADE OF SIMPLE SHAPES (contracts.ts `CastMember`), over the blockout's figure.
//
// (THE FOUNDATION'S SIMPLE VERSION, 2026-12-23: world/prologue/expedition.ts' `Member`, told what to do through the shared
//  interface, so every script and shot can be written before the real models are in. The expedition agent's light characters
//  take its place, one entry of castList.ts at a time; it stays as what a character is if a model cannot be loaded.)
// ============================================================================
import * as THREE from 'three';
import type { CastMember, CastPace, CastPose, CastProp, CharacterId, Gesture, GroundSpot, StandSpot, StoryPoint } from '../contracts';
import { Member, type MemberParts, type MemberSpec } from '../../world/prologue/expedition';

export class StandInMember implements CastMember {
  readonly figure: Member;
  readonly root: THREE.Object3D;
  private arrive: ((there: boolean) => void) | null = null;
  private poseNow: CastPose = 'stand';
  private down = 0;
  private wantDown = 0;
  private poseDone: { t: number; seconds: number; done: () => void } | null = null;
  private faceTo: number | null = null;
  private look: StoryPoint | null = null;

  constructor(readonly id: CharacterId, spec: MemberSpec, parts: MemberParts) {
    this.figure = new Member(spec, parts, 0, 0, 0);
    this.root = this.figure.root;
  }

  get x(): number { return this.figure.x; }
  get z(): number { return this.figure.z; }
  get yaw(): number { return this.figure.yaw; }
  get shown(): boolean { return this.root.visible; }
  set shown(on: boolean) { this.root.visible = on; }
  get radius(): number { return this.shown && this.figure.mode === 'idle' ? 0.3 : 0; }

  place(at: StandSpot): void { this.stop(); this.figure.x = at.x; this.figure.z = at.z; this.figure.yaw = at.yaw; this.faceTo = null; this.figure.root.position.set(at.x, 0, at.z); this.figure.root.rotation.y = at.yaw; }
  walk(path: readonly GroundSpot[], pace: CastPace = 'walk'): Promise<boolean> {
    this.arrive?.(false);
    this.faceTo = null;
    this.figure.pace = pace === 'run' ? 4.7 : pace === 'jog' ? 2.8 : 1.2;
    this.figure.run(path.map((p) => ({ x: p.x, z: p.z })));
    return new Promise((done) => { this.arrive = done; });
  }
  follow(spot: (() => StandSpot) | null): void { this.stop(); this.withSpot = spot; if (!spot) this.figure.halt(); }
  private withSpot: (() => StandSpot) | null = null;
  stop(): void { if (this.figure.mode === 'run') this.figure.halt(); this.arrive?.(false); this.arrive = null; }
  face(to: number | GroundSpot): void { this.faceTo = typeof to === 'number' ? to : Math.atan2(to.x - this.x, to.z - this.z); }
  lookAt(point: StoryPoint | null): void { this.look = point; }
  talk(seconds: number): void { this.figure.talking = seconds; }
  gesture(_kind: Gesture): void { this.figure.talking = Math.max(this.figure.talking, 1.2); }
  hold(_prop: CastProp): void { /* (as its figure was made) */ }
  pose(name: CastPose, seconds = 0.6): Promise<void> {
    this.poseNow = name;
    this.wantDown = name === 'fallen' ? 1 : name === 'helped' || name === 'crouch' || name === 'sit' ? 0.25 : 0;
    this.poseDone?.done();
    return new Promise((done) => { this.poseDone = { t: 0, seconds, done }; });
  }
  get posed(): CastPose { return this.poseNow; }
  head(out: THREE.Vector3): THREE.Vector3 { return out.set(0, 1.62 - this.down * 1.15, this.down * 0.35).applyAxisAngle(UP, this.yaw).add(this.root.position); }
  hand(side: 1 | -1, out: THREE.Vector3): THREE.Vector3 { return out.set(0.25 * side, 1.0 - this.down * 0.8, 0.3).applyAxisAngle(UP, this.yaw).add(this.root.position); }

  update(dt: number, player: THREE.Vector3, camera: THREE.Vector3): void {
    if (!this.shown) return;
    const f = this.figure;
    if (this.look) f.look = (f.look ?? new THREE.Vector3()).copy(typeof this.look === 'function' ? this.look() : this.look);
    if (this.faceTo !== null && f.mode === 'idle') {
      const turn = Math.atan2(Math.sin(this.faceTo - f.yaw), Math.cos(this.faceTo - f.yaw));
      f.yaw += turn * (1 - Math.exp(-dt / 0.25));
    }
    if (this.withSpot) {
      const to = this.withSpot(), went = Math.hypot(to.x - f.x, to.z - f.z);
      f.x = to.x; f.z = to.z; f.yaw = to.yaw;
      f.stepping = dt > 0 ? Math.min(1, went / dt / 1.2) : 0;
    } else f.stepping = 0;
    const was = f.mode;
    f.update(dt, player, camera);
    if (was === 'run' && f.mode !== 'run') { const done = this.arrive; this.arrive = null; done?.(true); }
    this.down += (this.wantDown - this.down) * (1 - Math.exp(-dt / 0.2));
    if (this.down > 0.01) { f.root.position.y -= this.down * 0.62; f.root.rotation.x = -this.down * 0.5; } else f.root.rotation.x = 0;
    const p = this.poseDone;
    if (p) { p.t += dt; if (p.t >= p.seconds) { this.poseDone = null; p.done(); } }
  }

  dispose(): void { this.root.removeFromParent(); }
}
const UP = new THREE.Vector3(0, 1, 0);
