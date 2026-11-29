// ============================================================================
// posePlayer.ts -- A POSE OR A CLIP OF THE LIBRARY LAID OVER THE FAST HEROINE,
// EASED IN AND OUT, AND FROM ONE POSE TO THE NEXT.
// (Joshua, 2026-11-26: "...then you can just do animations between different
// poses".)
//
// The poses are the Character Builder's (Char_B actor/poseLibrary.ts `PoseSpec`,
// clips actor/poseClip.ts `PoseClip`; GDM's list of them: heroine/poses/
// poseLibrary.ts). This file only PLAYS them on the game's own body, Mary's or
// John's: the builder's `posePose` makes each body's joint turns from a pose, by
// role, from its own bind, so one pose fits both.
//
// HOW IT IS LAID ON (fastHeroine.ts calls `begin` as her frame starts and
// `apply` after everything else has posed her: her walk, her feet, her aim, her
// hands' jobs, her fingers):
//   * A POSE IS HER WHOLE BODY, as in the builder's room: every joint the pose
//     names takes the pose's turn, and every other bone goes to her bind (as the
//     room's `rig.apply` does), so her fingers are straight unless the pose curls
//     them, and her back's in-between bones are as rigged.
//   * mixed with the game's own pose by a WEIGHT, 0 (all the game's) .. 1 (all
//     the pose's): each bone halfway round between the two (BodyMotion.overlay).
//   * EASED IN AND OUT: `to(pose, 0.6)` takes 0.6 s, smoothly, from whatever she
//     shows now (the game's own pose, another pose, a clip mid-way) to the new one;
//     `to(null, 0.6)` gives her back to the game. From one pose to another her
//     ANGLES go on a straight line (the builder's `mixAngles`, as its clips do), so
//     an arm swings from one place to the other the way a person's would.
//   * HER BODY'S TURN AS A WHOLE (a pose's `body`: lying, on all fours) turns her
//     about her hips, which stay where the game had them across the floor; then
//     she is SET ON WHAT HOLDS HER (`support`): her feet on the floor; a seat
//     `seat` metres high; or the floor under her (her lowest knee, hand, elbow,
//     head or hip on it). The room reads her SKIN for that; the game reads her
//     JOINTS, each with the flesh round it (groundPose.ts STANCE.groundPad, the
//     pads her crouch and crawl are measured with; her feet by their own height
//     as she stands, her shoes counted in): a few centimetres out at most.
//
// FOR LATER CODE (her actions at home, the story): `heroine.poses.to(...)`,
// `.play(clip)`, `.sequence([...])` ("go to pose X over 0.6 s, hold, then pose
// Y"), `.stop()`. A pose or clip is given as itself or by its id in the library.
// ============================================================================
import * as THREE from 'three';
import { anglesOfTurns, mirrorAngles, mixAngles, resolveReach, type BodyAngles } from '@charb/actor/bodyAngles';
import { newJointTurn, type HumanMeasure, type JointTurn, type MutableJointTurn } from '@charb/actor/humanRig';
import { clipLength, sampleAsPose, sampleClip, type PoseClip } from '@charb/actor/poseClip';
import { anglesAt, posePose, type PoseSpec } from '@charb/actor/poseLibrary';
import { findClip, findPose } from '../poses/poseLibrary';
import type { BodyMotion } from './bodyMotion';
import { STANCE } from './groundPose';
import { SIT } from './sitPose';

/** One step of a `sequence`: where to go, how long getting there takes, how long it is held there. */
export interface PoseStep {
  /** A pose, a clip, or an id of either in the library; null gives her back to the game. */
  readonly to: PoseSpec | PoseClip | string | null;
  /** Seconds to ease into it (default 0.6). */
  readonly blend?: number;
  /** Seconds it is held once there (default: a clip's own length, a pose 0). */
  readonly hold?: number;
  /** Her left and right swapped (a pose made for her right hand, played on her left). */
  readonly mirror?: boolean;
  /** A clip only: played round and round (default: as the clip says), and how fast (default 1). */
  readonly loop?: boolean;
  readonly speed?: number;
}

/** Where to show a clip from, when one is asked for: its time now, played on or held. */
interface ClipTarget { readonly kind: 'clip'; readonly clip: PoseClip; t: number; playing: boolean; loop: boolean; speed: number; mirror: boolean }
interface PoseTarget { readonly kind: 'pose'; readonly spec: PoseSpec }
type Target = ClipTarget | PoseTarget | null;

/** GAME TUNING: how quickly she is set onto what holds her as a pose comes in (a share of its weight: by a third, fully). */
const PLACE_BY_WEIGHT = 3;
/** The joints that may rest on the floor, with the flesh round each (groundPose.ts STANCE.groundPad). */
type Pad = keyof typeof STANCE.groundPad;
const smooth = (x: number): number => x * x * (3 - 2 * x);
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

/** A pose with her left and right swapped (the builder's `mirrorAngles`; her body's turn and lean turned round too). */
export function mirrorPose(spec: PoseSpec): PoseSpec {
  const turn = (b: PoseSpec['body']): PoseSpec['body'] => (b ? { ...b, ...(b.yaw !== undefined ? { yaw: -b.yaw } : {}), ...(b.roll !== undefined ? { roll: -b.roll } : {}) } : b);
  return {
    ...spec, id: `${spec.id}~mirror`, angles: mirrorAngles(spec.angles), ...(spec.bump ? { bump: mirrorAngles(spec.bump) } : {}),
    ...(spec.body ? { body: turn(spec.body) } : {}), ...(spec.bumpBody ? { bumpBody: turn(spec.bumpBody) } : {}),
  };
}

/**
 * Two poses mixed `t` of the way (0 a, 1 b), both at her belly `bump` (0 .. 2): their angles on a straight line (the
 * builder's `mixAngles`, as its clips are), her body's turn with them; what holds her is the nearer one's.
 */
export function mixPoses(a: PoseSpec, b: PoseSpec, t: number, bump: number): PoseSpec {
  const turn = (p: PoseSpec, k: 'yaw' | 'pitch' | 'roll'): number => {
    const share = Math.min(1, Math.max(0, bump / 2));
    const zero = p.body?.[k] ?? 0;
    return zero + ((p.bumpBody?.[k] ?? zero) - zero) * share;
  };
  const near = t < 0.5 ? a : b;
  return {
    id: `${a.id}>${b.id}@${t.toFixed(3)}`, name: near.name, sheet: 'mix', ref: '', tags: [], contacts: [],
    support: near.support, ...(near.seat !== undefined ? { seat: near.seat } : {}),
    body: { yaw: turn(a, 'yaw') + (turn(b, 'yaw') - turn(a, 'yaw')) * t, pitch: turn(a, 'pitch') + (turn(b, 'pitch') - turn(a, 'pitch')) * t, roll: turn(a, 'roll') + (turn(b, 'roll') - turn(a, 'roll')) * t },
    // (both already at her belly: this one has no `bump` of its own)
    angles: mixAngles(anglesAt(a, bump), anglesAt(b, bump), t),
  };
}

export class PosePlayer {
  /** How much of the pose shows over the game's own, on top of the easing (1: all of it). The game may turn it down. */
  weight = 1;
  /** The library to look ids up in (default: the game's, heroine/poses/poseLibrary.ts). */
  lookupPose: (id: string) => PoseSpec | undefined = findPose;
  lookupClip: (id: string) => PoseClip | undefined = findClip;

  // (what she showed when the last change began, and where she is going)
  private from: { spec: PoseSpec | null; w: number } = { spec: null, w: 0 };
  private target: Target = null;
  private blendT = 0;
  private blendSeconds = 0;
  // (a sequence: the steps still to come, the hold of the one under way, and who waits for the end)
  private steps: PoseStep[] = [];
  private holdLeft = 0;
  private stepping = false;
  private done: ((finished: boolean) => void) | null = null;
  /** Her belly as the poses take it, 0 .. 2 (the builder's `bump`: her 200 % at 2). The heroine sets it each frame. */
  bump = 0;

  // ---- her bones and her bind, read once ----
  private readonly bones: readonly THREE.Bone[];
  private readonly measure: HumanMeasure;
  private readonly bind: BodyMotion['bind'];
  /** Her bind's units a metre, as the builder reads them (HumanRig.bindScale): what a reach's offsets are in. */
  private readonly unitsPerMetre: number;
  /** Each bone's bind rotation (in the bind's own frame), for reading her pose back as turns. */
  private readonly bindWorld: THREE.Quaternion[] = [];
  /** The root bone as loaded (its rotation and place): a pose's turn as a whole is laid on it, and its place put back each frame. */
  private readonly rootBone: THREE.Bone;
  private readonly rootIndex: number;
  private readonly rootLoaded = new THREE.Quaternion();
  private readonly rootRest = new THREE.Vector3();
  private moved = false;
  /** Her feet's own heights over the floor as she stands (her shoes counted in): what her feet rest at, standing in a pose. */
  private readonly footStand: { ankle: [number, number]; toe: [number, number] } = { ankle: [0.08, 0.08], toe: [0.045, 0.045] };
  private readonly toes: [number, number];
  // ---- what is worked out again only when the pose changes ----
  private readonly turnsOut: MutableJointTurn[] = [];
  private readonly full: MutableJointTurn[] = [];
  private readonly listed: Uint8Array;
  private cached: { spec: PoseSpec | null; bump: number; turns: readonly JointTurn[]; root: THREE.Quaternion } = { spec: null, bump: NaN, turns: [], root: new THREE.Quaternion() };
  // scratch
  private readonly v = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly hipsBefore = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();

  /**
   * @param root    the heroine's root (her feet's ground is its height)
   * @param skin    her skin: its skeleton's bones are the ones posed
   * @param motion  her pose's maker (its rig lays the turns, its measure names her joints)
   */
  constructor(private readonly root: THREE.Object3D, skin: THREE.SkinnedMesh, private readonly motion: BodyMotion) {
    this.bones = skin.skeleton.bones;
    this.measure = motion.measure;
    this.bind = motion.bind;
    this.listed = new Uint8Array(this.bones.length);
    // (her bind rotations, as the builder's HumanRig reads them: each bone's inverse bind matrix turned round)
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3();
    let bindScale = 1;
    this.bones.forEach((_, i) => {
      const q = new THREE.Quaternion();
      m.copy(skin.skeleton.boneInverses[i]).invert().decompose(p, q, s);
      if (i === 0) bindScale = s.x;
      this.bindWorld.push(q.normalize());
    });
    this.unitsPerMetre = bindScale > 0 ? bindScale : 1;
    this.rootIndex = Math.max(0, this.bind.findIndex((b) => b.parent < 0));
    this.rootBone = this.bones[this.rootIndex];
    // (made while she stands as loaded: her root bone as the file has it, her feet's heights with her shoes on)
    this.rootLoaded.copy(this.rootBone.quaternion);
    this.rootRest.copy(this.rootBone.position);
    const j = this.measure.joints;
    const toeOf = (ankle: number): number => this.bind.findIndex((b) => b.parent === ankle);
    this.toes = [toeOf(j.ankleL), toeOf(j.ankleR)];
    root.updateMatrixWorld(true);
    const floor = root.getWorldPosition(this.v2).y;
    [j.ankleL, j.ankleR].forEach((a, side) => { this.footStand.ankle[side] = this.bones[a].getWorldPosition(this.v).y - floor; });
    this.toes.forEach((t, side) => { if (t >= 0) this.footStand.toe[side] = this.bones[t].getWorldPosition(this.v).y - floor; });
  }

  // ------------------------------------------------------------------------------------------ asking for poses

  /** EASE INTO A POSE over `seconds` (by itself, or by its id in the library) and hold it; null gives her back to the game. */
  to(pose: PoseSpec | string | null, seconds = 0.6, options: { mirror?: boolean } = {}): void {
    this.endSequence(false);
    this.go(this.poseTarget(pose, options.mirror === true), seconds);
  }

  /** PLAY A CLIP (by itself or by its id), easing into it over `blend` seconds, from `from` seconds into it. */
  play(clip: PoseClip | string, options: { blend?: number; from?: number; loop?: boolean; speed?: number; mirror?: boolean } = {}): void {
    this.endSequence(false);
    const c = typeof clip === 'string' ? this.lookupClip(clip) : clip;
    if (!c) { console.warn(`[poses] no clip "${String(clip)}"`); return; }
    this.go({ kind: 'clip', clip: c, t: options.from ?? 0, playing: true, loop: options.loop ?? c.loop === true, speed: options.speed ?? 1, mirror: options.mirror === true }, options.blend ?? 0.6);
  }

  /**
   * ONE STEP AFTER ANOTHER ("go to pose X over 0.6 s, hold, then pose Y"): each step eased into, then held. Resolves
   * true when the last step is reached and held, false if something else was asked for first. The last step's pose
   * stays (end on `{ to: null }` to give her back to the game).
   */
  sequence(steps: readonly PoseStep[]): Promise<boolean> {
    this.endSequence(false);
    this.steps = [...steps];
    this.stepping = true;
    const promise = new Promise<boolean>((resolve) => { this.done = resolve; });
    this.nextStep();
    return promise;
  }

  /** Give her back to the game over `seconds`. */
  stop(seconds = 0.6): void { this.to(null, seconds); }

  /** SHOW A POSE AT ONCE, all of it (the pose builder, as a finger drags a slider); null: the game's own pose at once. */
  show(pose: PoseSpec | null): void {
    this.endSequence(false);
    this.target = pose ? { kind: 'pose', spec: pose } : null;
    this.from = { spec: pose, w: pose ? 1 : 0 };
    this.blendT = 0; this.blendSeconds = 0;
  }

  /** SHOW A CLIP AT ONE MOMENT, held there (the pose builder's scrubber). */
  showClipAt(clip: PoseClip, t: number): void {
    this.endSequence(false);
    this.target = { kind: 'clip', clip, t, playing: false, loop: clip.loop === true, speed: 1, mirror: false };
    this.from = { spec: null, w: 1 };
    this.blendT = 0; this.blendSeconds = 0;
  }

  /** Hold a playing clip where it is (it stays shown). */
  pause(): void { if (this.target?.kind === 'clip') this.target.playing = false; }

  /** A clip playing now, and where in it (seconds); null if none plays. */
  clipNow(): { readonly clip: PoseClip; readonly t: number; readonly playing: boolean } | null {
    return this.target?.kind === 'clip' ? { clip: this.target.clip, t: this.target.t, playing: this.target.playing } : null;
  }

  /** Whether any of a pose shows on her this frame. */
  get active(): boolean { return this.target !== null || this.from.w > 0; }

  /** The pose she shows now (a mix while easing; a clip's moment), or null for the game's own. */
  shownPose(): PoseSpec | null { return this.now().spec; }

  /**
   * HER POSE NOW AS THE BUILDER'S ANGLES (its pose builder's START FROM CURRENT POSE): a pose shown, its angles with
   * every reach worked out into plain angles for her body; else her bones read back as turns and those as angles
   * (the builder's `anglesOfTurns`: any pose, the game's walk or sit too).
   */
  currentAngles(): BodyAngles {
    const { spec, w } = this.now();
    if (spec && w >= 0.999) return resolveReach(this.measure, this.bind, anglesAt(spec, this.bump), { unitsPerMetre: this.unitsPerMetre });
    return anglesOfTurns(this.measure, this.bind, this.turnsNow());
  }

  /** A pose's reaches worked out into plain angles for THIS body (the builder's `resolveReach`, its pose builder's `plain`). */
  plainAngles(angles: BodyAngles): BodyAngles {
    return resolveReach(this.measure, this.bind, angles, { unitsPerMetre: this.unitsPerMetre });
  }

  /** Every bone's turn as she is posed now, in the builder's terms (an axis and an angle in her bind's frame). */
  turnsNow(): JointTurn[] {
    const out: JointTurn[] = [];
    const q = new THREE.Quaternion(), p = new THREE.Quaternion();
    this.bones.forEach((bone, i) => {
      const parent = this.bind[i].parent;
      // (a bone's own rotation is P⁻¹ · R · B, P its parent's bind rotation and B its own: so R = P · local · B⁻¹; the root's
      //  P is its rotation as loaded taken off its own bind)
      if (parent >= 0) q.copy(this.bindWorld[parent]).multiply(bone.quaternion);
      else q.copy(this.bindWorld[i]).multiply(p.copy(this.rootLoaded).invert()).multiply(bone.quaternion);
      q.multiply(p.copy(this.bindWorld[i]).invert()).normalize();
      if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      const s = Math.hypot(q.x, q.y, q.z);
      out.push(s < 1e-9 ? { joint: i, ax: 0, ay: 1, az: 0, radians: 0 } : { joint: i, ax: q.x / s, ay: q.y / s, az: q.z / s, radians: 2 * Math.atan2(s, q.w) });
    });
    return out;
  }

  // ------------------------------------------------------------------------------------------ each frame

  /** As her frame starts: her root bone back to its own place (a pose set her down by moving it last frame). */
  begin(): void {
    if (!this.moved) return;
    this.rootBone.position.copy(this.rootRest);
    this.moved = false;
  }

  /**
   * THE FRAME'S POSE, laid over everything the game posed her in this frame. Returns true if her bones were changed (her
   * world matrices are then brought up to date here).
   */
  apply(dt: number): boolean {
    this.advance(dt);
    const { spec, w } = this.now();
    const weight = w * clamp01(this.weight);
    if (!spec || weight <= 1e-4) return false;
    const { turns, root } = this.turnsFor(spec);
    // (her whole body: the pose's turns, every other bone at her bind, the pose's turn as a whole on her root bone)
    const full = this.full;
    let n = 0;
    const put = (joint: number, ax: number, ay: number, az: number, radians: number): void => {
      while (full.length <= n) full.push(newJointTurn());
      const t = full[n++]; t.joint = joint; t.ax = ax; t.ay = ay; t.az = az; t.radians = radians;
    };
    this.listed.fill(0);
    for (const t of turns) { if (t.joint < 0 || t.joint >= this.bones.length) continue; put(t.joint, t.ax, t.ay, t.az, t.radians); this.listed[t.joint] = 1; }
    {
      const q = root, s = Math.hypot(q.x, q.y, q.z);
      if (s > 1e-9) put(this.rootIndex, q.x / s, q.y / s, q.z / s, 2 * Math.atan2(s, q.w)); else put(this.rootIndex, 0, 1, 0, 0);
      this.listed[this.rootIndex] = 1;
    }
    for (let i = 0; i < this.bones.length; i++) if (!this.listed[i]) put(i, 0, 1, 0, 0);
    full.length = n;
    // (her hips' middle as the game had them: they stay there across the floor whatever the pose turns her by)
    const j = this.measure.joints;
    this.root.updateMatrixWorld(true);
    this.hipsMiddle(this.hipsBefore);
    this.motion.overlay(full, weight);
    this.root.updateMatrixWorld(true);
    // SET ON WHAT HOLDS HER: across, back over where her hips were; up or down onto her feet, the seat or the floor
    const hipsNow = this.hipsMiddle(this.v);
    const shift = this.v2.set(this.hipsBefore.x - hipsNow.x, 0, this.hipsBefore.z - hipsNow.z);
    const floor = this.root.getWorldPosition(this.v).y;
    let up = 0;
    if (spec.support === 'seat') {
      // (her hip joints the flesh under her hips over the seat's top: sitPose.ts SIT.pad)
      const hips = (this.bones[j.hipL].getWorldPosition(this.v).y + this.bones[j.hipR].getWorldPosition(this.v).y) / 2;
      up = floor + (spec.seat ?? 0.45) + SIT.pad - hips;
    } else {
      let lowest = Infinity;
      const rest = (bone: number, pad: number): void => { if (bone >= 0) lowest = Math.min(lowest, this.bones[bone].getWorldPosition(this.v).y - floor - pad); };
      if (spec.support === 'feet') {
        // (her feet at their own standing heights, shoes and all)
        rest(j.ankleL, this.footStand.ankle[0]); rest(j.ankleR, this.footStand.ankle[1]);
        rest(this.toes[0], this.footStand.toe[0]); rest(this.toes[1], this.footStand.toe[1]);
      } else {
        // (on the floor: whichever of her knees, feet, hands, elbows, head or hips is lowest rests on it)
        const pad = (k: Pad): number => STANCE.groundPad[k];
        rest(j.kneeL, pad('knee')); rest(j.kneeR, pad('knee'));
        rest(j.ankleL, pad('ankle')); rest(j.ankleR, pad('ankle'));
        rest(this.toes[0], pad('toe')); rest(this.toes[1], pad('toe'));
        rest(j.wristL, pad('wrist')); rest(j.wristR, pad('wrist'));
        rest(j.elbowL, pad('elbow')); rest(j.elbowR, pad('elbow'));
        rest(j.head, pad('head')); rest(j.pelvis, pad('pelvis'));
      }
      up = Number.isFinite(lowest) ? -lowest : 0;
    }
    shift.y = up;
    shift.multiplyScalar(clamp01(weight * PLACE_BY_WEIGHT));
    if (shift.lengthSq() > 1e-10 && this.rootBone.parent) {
      // (a move in the world, as a move of her root bone in its parent's own units)
      const parent = this.rootBone.parent, at = this.rootBone.getWorldPosition(this.v);
      const a = parent.worldToLocal(this.hipsBefore.copy(at)), b = parent.worldToLocal(at.add(shift));
      this.rootBone.position.add(b.sub(a));
      this.moved = true;
      this.root.updateMatrixWorld(true);
    }
    return true;
  }

  // ------------------------------------------------------------------------------------------ inside

  /** Her hip joints' middle, world space. */
  private hipsMiddle(out: THREE.Vector3): THREE.Vector3 {
    const j = this.measure.joints;
    this.bones[j.hipL].getWorldPosition(out);
    return out.add(this.bones[j.hipR].getWorldPosition(this.axis)).multiplyScalar(0.5);
  }

  /** A pose (or id) as a target, mirrored if asked; null for none. */
  private poseTarget(pose: PoseSpec | string | null, mirror: boolean): Target {
    if (pose === null) return null;
    const spec = typeof pose === 'string' ? this.lookupPose(pose) : pose;
    if (!spec) { console.warn(`[poses] no pose "${String(pose)}"`); return null; }
    return { kind: 'pose', spec: mirror ? mirrorPose(spec) : spec };
  }

  /** Begin easing from what she shows now to `target` over `seconds`. */
  private go(target: Target, seconds: number): void {
    // (what she shows now is frozen as the start: a mix, a clip's moment, or the game's own)
    const now = this.now();
    this.from = { spec: now.spec, w: now.w };
    this.target = target;
    this.blendT = 0;
    this.blendSeconds = Math.max(0, seconds);
  }

  /** The target's pose at this moment (a clip's at its time), or null. */
  private targetSpec(): PoseSpec | null {
    const t = this.target;
    if (!t) return null;
    if (t.kind === 'pose') return t.spec;
    const at = sampleClip({ ...t.clip, loop: t.loop }, t.t, this.lookupPose, this.bump);
    if (!at) return null;
    const spec = sampleAsPose(t.clip, at);
    return t.mirror ? mirrorPose(spec) : spec;
  }

  /** What she shows now: the pose, and how much of it over the game's own (before `weight`). */
  private now(): { spec: PoseSpec | null; w: number } {
    const target = this.targetSpec();
    const e = this.blendSeconds > 0 ? smooth(clamp01(this.blendT / this.blendSeconds)) : 1;
    const w = this.from.w + ((target ? 1 : 0) - this.from.w) * e;
    if (e >= 1) return { spec: target ?? (w > 0 ? this.from.spec : null), w };
    const spec = this.from.spec && target ? mixPoses(this.from.spec, target, e, this.bump) : (target ?? this.from.spec);
    return { spec, w };
  }

  /** Time goes on: the easing, a clip's time, a held step and the next one. */
  private advance(dt: number): void {
    if (dt <= 0) return;
    this.blendT += dt;
    const t = this.target;
    if (t?.kind === 'clip' && t.playing) {
      t.t += dt * t.speed;
      const length = clipLength(t.clip);
      if (!t.loop && t.t >= length) { t.t = length; t.playing = false; }
    }
    // (easing done and nothing showing: forget the old start)
    if (this.blendT >= this.blendSeconds && !this.target) this.from = { spec: null, w: 0 };
    if (this.stepping && this.blendT >= this.blendSeconds) {
      this.holdLeft -= dt;
      if (this.holdLeft <= 0) this.nextStep();
    }
  }

  /** The next step of the sequence under way (or its end). */
  private nextStep(): void {
    const step = this.steps.shift();
    if (!step) { this.endSequence(true); return; }
    const to = step.to;
    const clip = typeof to === 'string' ? this.lookupClip(to) : to && 'keys' in to ? to : undefined;
    if (clip) {
      const loop = step.loop ?? clip.loop === true;
      this.go({ kind: 'clip', clip, t: 0, playing: true, loop, speed: step.speed ?? 1, mirror: step.mirror === true }, step.blend ?? 0.6);
      this.holdLeft = step.hold ?? (loop ? 0 : clipLength(clip) / Math.max(1e-3, step.speed ?? 1));
    } else {
      this.go(this.poseTarget(to as PoseSpec | string | null, step.mirror === true), step.blend ?? 0.6);
      this.holdLeft = step.hold ?? 0;
    }
  }

  private endSequence(finished: boolean): void {
    if (!this.stepping) return;
    this.stepping = false;
    this.steps = [];
    const done = this.done;
    this.done = null;
    done?.(finished);
  }

  /** A pose's turns on this body at her belly: worked out again only when the pose or her belly changes. */
  private turnsFor(spec: PoseSpec): { turns: readonly JointTurn[]; root: THREE.Quaternion } {
    const bump = Math.round(this.bump * 100) / 100;
    const c = this.cached;
    if (c.spec !== spec || c.bump !== bump) {
      const placed = posePose(this.measure, this.bind, spec, { bump, unitsPerMetre: this.unitsPerMetre }, this.turnsOut);
      c.spec = spec; c.bump = bump; c.turns = placed.turns;
      c.root.set(placed.root[0], placed.root[1], placed.root[2], placed.root[3]).normalize();
    }
    return c;
  }
}
