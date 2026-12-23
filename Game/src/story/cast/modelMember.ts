// ============================================================================
// modelMember.ts -- A CAST MEMBER AS A REAL CHARACTER (contracts.ts `CastMember`), over a light exported model.
//
// The story tells them what to do (walk there, look at that, talk, hold this, take up a pose); this makes a body do it. The
// story never knows which model it is, and this never knows which story: any character of castList.ts, in any chapter.
//
// ONE FRAME, in order, each step laid over the one before:
//   1. WHERE THEY ARE    along a path (speeding up, slowing down, turning into it), going with a moving spot, or standing and
//                        turning; and how fast that really was, which is what turns their legs (castClips.ts: no sliding).
//   2. THE CLIP          standing, walking, jogging, running, mixed for that speed.
//   3. THE GOALS         where the hips, the feet and the hands are to be: the clip's own, then the way THIS person stands
//                        (castManners.ts), what they hold, a gesture, talking, and a pose (castPoses.ts) over all of it.
//   4. THE BODY          the hips, the back, the legs and arms bent to their goals (castRig.ts), nothing under the floor.
//   5. THE HEAD          on what they look at, within a neck's reach, going with their words.
//
// CHEAP: nothing is made while playing; three to five draws; a character the camera did not see last frame, or far off, is
// worked out only every few frames (they still move where they go).
//
// (The exports have no jaw and no eye bones: a line is carried by the head, the brow of the whole body and the hands.)
// ============================================================================
import * as THREE from 'three';
import type { CastMember, CastPace, CastPose, CastProp, CharacterId, Gesture, GroundSpot, StandSpot, StoryPoint } from '../contracts';
import type { CastModel } from './castModel';
import type { CastRig, Side } from './castRig';
import { Goals, POSES, type PoseWorld } from './castPoses';
import { MANNERS, PLAIN, carry, stand, type Manner } from './castManners';
import { PROP_HOLD, type PropParts } from './castProps';
import { NameTag } from './nameTag';

/** How fast each pace goes (metres a second), how quickly they get to it, and how quickly they turn on the way (radians/s). */
const PACE: Readonly<Record<CastPace, number>> = { walk: 1.25, jog: 2.7, run: 4.4 };
const SPEED_UP = 5.5, SLOW_DOWN = 7;
const TURN_GOING = 7, TURN_STANDING = 2.9;
/** A turn on the spot is stepped from this fast (radians/s). */
const STEP_TURN = 0.5;
/** How far a head goes from the way the chest faces (radians): aside, up, down. */
const NECK = { aside: 1.2, up: 0.75, down: 0.8 } as const;
/** How long each gesture lasts (seconds). */
const GESTURE_SECONDS: Readonly<Record<Gesture, number>> = { talk: 1.6, point: 2.2, shrug: 1.5, nod: 1.0, shakeHead: 1.2, handOut: 3.2, wave: 1.9, examine: 3 };
/** Further than this from the camera (metres) the badge is not drawn, and the body is drawn light (castLight.ts; in full again a
 *  little nearer, so it never flickers between the two); and the body is worked out every 2nd, 3rd frame. */
const SMALL_WITHIN = 7, LIGHT_FROM = 6.5, FULL_AGAIN = 5.6, HALF_FROM = 11, THIRD_FROM = 20;
/** In the player's way (metres round), standing or down. */
const ROOM = 0.3;

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp;
/** The share of the way there in this much time, going 63 % of it every `seconds`. */
const ease = (dt: number, seconds: number): number => 1 - Math.exp(-dt / seconds);

export interface ModelSpec {
  readonly id: CharacterId;
  readonly name: string;
  /** How tall they are, metres: the model is scaled to it. */
  readonly height: number;
  readonly accent: number;
  readonly holds: CastProp;
  /** Everyone on the set, them too: some of them keep an eye on the others. */
  readonly others: readonly CastMember[];
}

export class ModelMember implements CastMember {
  readonly id: CharacterId;
  readonly root = new THREE.Group();
  x = 0; z = 0; yaw = 0;
  private readonly rig: CastRig;
  private readonly manner: Manner;
  private readonly tag: NameTag;
  private readonly scale: number;
  /** Hip to ankle, in the model's metres (castPoses.ts measures in it). */
  private readonly leg: number;
  private readonly j: Readonly<Record<'spine' | 'spine2' | 'chest' | 'neck' | 'neck2' | 'head', number>>;
  private readonly foot: Readonly<Record<Side, number>>;
  private readonly collar: Readonly<Record<Side, number>>;
  private readonly headRest = new THREE.Quaternion();

  // ---- where they go
  private path: GroundSpot[] = [];
  private pace = PACE.walk;
  private arrive: ((there: boolean) => void) | null = null;
  private withSpot: (() => StandSpot) | null = null;
  private faceTo: number | null = null;
  private speed = 0;
  private stepping = 0;
  /** (what has not been worked out yet: the time and the way gone since the last whole frame) */
  private owed = 0; private went = 0; private skipped = 0;

  // ---- what they do
  private look: StoryPoint | null = null;
  private talking = 0;
  private gesturing: { kind: Gesture; t: number; seconds: number } | null = null;
  private prop: CastProp = 'none';
  private propSide: Side = -1;
  private propThing: THREE.Group | null = null;
  private readonly weights: Record<Exclude<CastPose, 'stand'>, number> = { fallen: 0, helped: 0, crouch: 0, sit: 0, reachThrough: 0 };
  private poseNow: CastPose = 'stand';
  private posing: { t: number; seconds: number; from: Record<string, number>; done: () => void } | null = null;

  // ---- how they are this moment
  private time = Math.random() * 60;
  private readonly clipGoals = new Goals();
  private readonly goals = new Goals();
  private readonly poseGoals = new Goals();
  private readonly world: { -readonly [K in keyof PoseWorld]: PoseWorld[K] };
  private readonly headNow = new THREE.Vector3(0, 1.6, 0);
  private readonly hands: Record<Side, THREE.Vector3> = { 1: new THREE.Vector3(0.3, 0.9, 0), [-1]: new THREE.Vector3(-0.3, 0.9, 0) } as Record<Side, THREE.Vector3>;
  private aside = 0; private up = 0;
  /** Their own next look: at the player, at what they hold, at one of the others, or a way off ahead (`aside`, `up`), until it runs out. */
  private glance = { at: 'way' as 'way' | 'player' | 'prop' | 'other', other: null as CastMember | null, aside: 0, up: 0, left: 0 };
  /** The beat of their words: how far it is now, where it goes, and when the next one comes; one for each hand. */
  private beat = { now: 0, to: 0, side: 0, sideTo: 0, tilt: 0, tiltTo: 0, left: 0 };
  /** How much each thing is on now, eased (0 .. 1). */
  private talkOn = 0; private readOn = 0; private holdOn = 0;
  private seen = 0; private drawn = true; private light = false;
  private readonly player = new THREE.Vector3();

  constructor(private readonly spec: ModelSpec, private readonly model: CastModel, private readonly parts: PropParts) {
    this.id = spec.id;
    this.rig = model.rig;
    this.manner = MANNERS[spec.id] ?? PLAIN;
    this.scale = spec.height / model.height;
    model.figure.scale.setScalar(this.scale);
    this.root.name = `cast ${spec.id}`;
    this.root.add(model.figure);
    this.tag = new NameTag(spec.name);
    this.root.add(this.tag.sprite);
    const r = this.rig;
    this.j = { spine: r.i('spine'), spine2: r.i('spine2'), chest: r.i('chest'), neck: r.i('neck'), neck2: r.i('neck2'), head: r.i('head') };
    this.foot = { 1: r.i('foot_L'), [-1]: r.i('foot_R') } as Record<Side, number>;
    this.collar = { 1: r.i('shoulder_L'), [-1]: r.i('shoulder_R') } as Record<Side, number>;
    const leg = r.limb('leg', 1);
    this.leg = leg.upper + leg.lower;
    this.headRest.copy(r.q[this.j.head]);
    this.world = { leg: this.leg, clip: this.clipGoals, time: 0, friend: new THREE.Vector3(0, 9, 0), going: 0, stride: 0 };
    // (how far the camera that really draws them is: a shot's, not the player's; and that they were drawn at all)
    const at = new THREE.Vector3();
    model.body.onBeforeRender = (_r, _s, camera) => { this.seen = at.setFromMatrixPosition(camera.matrixWorld).distanceTo(this.root.position); this.drawn = true; };
    this.hold(spec.holds);
    this.holdOn = 1;
    this.work(0.016);
  }

  get shown(): boolean { return this.root.visible; }
  set shown(on: boolean) { this.root.visible = on; }
  get radius(): number { return this.shown && !this.path.length && !this.withSpot ? ROOM : 0; }

  // ---- WHAT THE STORY ASKS ----------------------------------------------------------------------------------------------

  place(at: StandSpot): void {
    this.stop();
    this.withSpot = null;
    this.x = at.x; this.z = at.z; this.yaw = at.yaw;
    this.faceTo = null;
    this.speed = 0;
    this.lay();
  }

  walk(path: readonly GroundSpot[], pace: CastPace = 'walk'): Promise<boolean> {
    this.stop();
    this.withSpot = null;
    this.faceTo = null;
    this.path = path.map((p) => ({ x: p.x, z: p.z }));
    this.pace = PACE[pace];
    if (!this.path.length) return Promise.resolve(true);
    return new Promise((done) => { this.arrive = done; });
  }

  follow(spot: (() => StandSpot) | null): void { this.stop(); this.withSpot = spot; }

  stop(): void {
    this.path = [];
    const done = this.arrive;
    this.arrive = null;
    done?.(false);
  }

  face(to: number | GroundSpot): void { this.faceTo = typeof to === 'number' ? to : Math.atan2(to.x - this.x, to.z - this.z); }
  lookAt(point: StoryPoint | null): void { this.look = point; this.glance.left = 0; }
  talk(seconds: number): void { this.talking = seconds; this.beat.left = 0; }
  gesture(kind: Gesture): void { this.gesturing = { kind, t: 0, seconds: GESTURE_SECONDS[kind] }; if (kind === 'talk') this.talking = Math.max(this.talking, GESTURE_SECONDS.talk); }

  hold(prop: CastProp): void {
    if (prop === this.prop) return;
    this.propThing?.removeFromParent();
    this.prop = prop;
    // (a tablet lies on the left arm, the right hand free for it; anything else in the right)
    this.propSide = prop === 'tablet' ? 1 : -1;
    this.propThing = this.parts.make(prop, this.spec.accent, this.propSide);
    if (!this.propThing) return;
    // (hung from the hand once, in the palm's own frame: castProps.ts)
    const { along, normal, middle } = this.rig.palmFrame(this.propSide);
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(along, normal), along, normal).setPosition(middle);
    m.decompose(this.propThing.position, this.propThing.quaternion, this.propThing.scale);
    this.rig.handBone(this.propSide).add(this.propThing);
  }

  pose(name: CastPose, seconds = 0.6): Promise<void> {
    this.poseNow = name;
    this.posing?.done();
    return new Promise((done) => {
      const end = (): void => { this.posing = null; done(); };
      this.posing = { t: 0, seconds: Math.max(0.001, seconds), from: { ...this.weights }, done: end };
      if (seconds <= 0) { this.posed(1); }
    });
  }

  head(out: THREE.Vector3): THREE.Vector3 { return this.toWorld(out.copy(this.headNow)); }
  hand(side: 1 | -1, out: THREE.Vector3): THREE.Vector3 { return this.toWorld(out.copy(this.hands[side])); }

  // ---- A FRAME ------------------------------------------------------------------------------------------------------------

  update(dt: number, player: THREE.Vector3, camera: THREE.Vector3): void {
    if (!this.shown || dt <= 0) return;
    this.player.copy(player);
    this.time += dt;
    const from = { x: this.x, z: this.z };
    this.go(dt);
    // (how far they went the way they face: backwards is less than nothing)
    const dx = this.x - from.x, dz = this.z - from.z, went = Math.hypot(dx, dz), ahead = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw);
    this.went += went * (ahead < -0.5 * went ? -1 : 1);
    this.lay();
    this.owed += dt;
    this.talking = Math.max(0, this.talking - dt);
    this.tag.update(Math.hypot(camera.x - this.x, camera.z - this.z), this.poseNow === 'stand' && !this.path.length);
    if (this.posing) { const p = this.posing; p.t += dt; this.posed(clamp(p.t / p.seconds, 0, 1)); }
    if (this.gesturing && (this.gesturing.t += dt) >= this.gesturing.seconds) this.gesturing = null;
    // (not seen last frame, or far off: the body only every few frames)
    const every = !this.drawn ? 4 : this.seen > THIRD_FROM ? 3 : this.seen > HALF_FROM ? 2 : 1;
    if (++this.skipped < every) return;
    this.skipped = 0;
    this.drawn = false;
    for (const thing of this.model.small) thing.visible = this.seen < SMALL_WITHIN;
    if (this.light ? this.seen < FULL_AGAIN : this.seen > LIGHT_FROM) { this.light = !this.light; this.model.light(this.light); }
    this.work(this.owed);
    this.owed = 0; this.went = 0;
  }

  /** 1. WHERE THEY ARE. */
  private go(dt: number): void {
    const was = this.yaw;
    if (this.withSpot) {
      // GOING WITH A SPOT: just there; their legs walk as fast as it moves
      const to = this.withSpot(), gone = Math.hypot(to.x - this.x, to.z - this.z);
      this.x = to.x; this.z = to.z;
      this.yaw += wrap(to.yaw - this.yaw) * ease(dt, 0.12);
      this.speed += (Math.min(6, gone / dt) - this.speed) * ease(dt, 0.12);
      this.stepping = 0;
      return;
    }
    if (this.path.length) {
      // ALONG THE PATH: how much is left says when to slow down
      let left = 0, px = this.x, pz = this.z;
      for (const p of this.path) { left += Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z; }
      const most = Math.min(this.pace, Math.sqrt(2 * SLOW_DOWN * Math.max(0, left)) + 0.15);
      this.speed = this.speed < most ? Math.min(most, this.speed + SPEED_UP * dt) : Math.max(most, this.speed - SLOW_DOWN * dt);
      let step = this.speed * dt;
      while (this.path.length && step > 0) {
        const to = this.path[0], dx = to.x - this.x, dz = to.z - this.z, d = Math.hypot(dx, dz);
        if (d <= step) { this.x = to.x; this.z = to.z; step -= d; this.path.shift(); } else { this.x += (dx / d) * step; this.z += (dz / d) * step; step = 0; }
      }
      const to = this.path[0];
      if (to) {
        // (looking a little past the next corner, so the turn into it has begun)
        const next = this.path[1], near = Math.hypot(to.x - this.x, to.z - this.z), k = next ? clamp(1 - near / 0.9, 0, 0.6) : 0;
        const ax = to.x + ((next?.x ?? to.x) - to.x) * k - this.x, az = to.z + ((next?.z ?? to.z) - to.z) * k - this.z;
        if (Math.hypot(ax, az) > 0.05) this.turnTo(Math.atan2(ax, az), TURN_GOING, dt);
      } else { const done = this.arrive; this.arrive = null; done?.(true); }
      this.stepping = 0;
      return;
    }
    // STANDING: turned to who they talk to, or the way they were told
    this.speed = Math.max(0, this.speed - SLOW_DOWN * dt);
    let want = this.faceTo;
    if (this.talking > 0 && this.poseNow === 'stand') {
      const to = Math.atan2(this.player.x - this.x, this.player.z - this.z), off = wrap(to - (want ?? this.yaw));
      if (Math.abs(off) > 0.6) want = to - Math.sign(off) * 0.45;
    } else if (this.glance.at === 'other' && this.glance.other && !this.look && this.poseNow === 'stand') {
      // (one of the others, further round than a neck goes: half round to them, and back after)
      const to = Math.atan2(this.glance.other.x - this.x, this.glance.other.z - this.z), off = wrap(to - (want ?? this.yaw));
      if (Math.abs(off) > NECK.aside) want = to - Math.sign(off) * 0.95;
    }
    if (want !== null) this.turnTo(want, TURN_STANDING, dt);
    // (a turn on the spot is stepped, not swivelled)
    const turning = Math.abs(wrap(this.yaw - was)) / dt;
    this.stepping += ((turning > STEP_TURN ? Math.min(1, turning / 1.6) : 0) - this.stepping) * ease(dt, 0.14);
  }
  private turnTo(yaw: number, most: number, dt: number): void {
    const off = wrap(yaw - this.yaw);
    this.yaw = wrap(this.yaw + Math.sign(off) * Math.min(Math.abs(off) * ease(dt, 0.16), most * dt));
  }
  private lay(): void { this.root.position.set(this.x, 0, this.z); this.root.rotation.y = this.yaw; }

  /** The pose's share on the way there (`k` 0 .. 1), the others' out. */
  private posed(k: number): void {
    const p = this.posing;
    if (!p) return;
    const e = k * k * (3 - 2 * k);
    for (const name of POSE_NAMES) this.weights[name] = p.from[name] + ((name === this.poseNow ? 1 : 0) - p.from[name]) * e;
    if (k >= 1) p.done();
  }

  /** 2-5. THE BODY, `dt` seconds on since it was last worked out. */
  private work(dt: number): void {
    const r = this.rig, m = this.manner, L = this.leg, g = this.goals, c = this.clipGoals;
    // 2. THE CLIP
    const speed = this.speed / this.scale, bent = this.weights;
    this.model.clips.step(dt, speed, this.went / this.scale, this.stepping);
    r.forward();
    const going = THREE.MathUtils.smoothstep(speed, 0.05, 0.45), standing = 1 - Math.max(going, this.stepping * 0.8);
    // 3. THE GOALS: the clip's own first
    c.hips.copy(r.at);
    c.lean = c.roll = c.turn = c.backLean = c.backRoll = c.backTurn = 0;
    for (const s of SIDES) {
      const f = c.feet[s], h = c.hands[s];
      f.at.copy(r.p[this.foot[s]]); f.turn.copy(r.q[this.foot[s]]); f.knee.set(0.08 * s, 0, 1); f.share = 0;
      h.share = 0; h.fingers = 0;
    }
    g.copy(c);
    stand(g, m, L, this.time, standing);
    this.lookNow(dt);
    this.arms(g, L, dt, going);
    const w = this.world;
    w.time = this.time; w.going = going; w.stride = this.model.clips.stride;
    this.toOwn(w.friend.copy(this.player));
    // (the poses' shares add up to 1 at most, the rest is their own stance: laid one after another, each by its share of what
    //  is there so far, they come out exactly so much of each)
    let sum = 1;
    for (const name of POSE_NAMES) sum -= bent[name];
    sum = Math.max(0, sum);
    for (const name of POSE_NAMES) {
      const share = bent[name];
      if (share <= 0.001) continue;
      POSES[name](this.poseGoals, w);
      sum += share;
      g.toward(this.poseGoals, clamp(share / sum, 0, 1));
    }
    // 4. THE BODY: hips and back
    r.at.copy(g.hips);
    r.forward();
    r.turn(0, X, g.lean); r.turn(0, Z, -g.roll); r.turn(0, Y, g.turn);
    const side = AHEAD.set(Math.cos(g.turn), 0, -Math.sin(g.turn)), nose = OUT.set(Math.sin(g.turn), 0, Math.cos(g.turn));
    for (const [joint, share] of [[this.j.spine, 0.35], [this.j.spine2, 0.35], [this.j.chest, 0.3]] as const) {
      r.turn(joint, side, g.backLean * share); r.turn(joint, nose, -g.backRoll * share); r.turn(joint, Y, g.backTurn * share);
    }
    // (nothing under the floor: lifted by whatever would be)
    const low = Math.max(bent.fallen, bent.reachThrough, bent.crouch);
    if (low > 0.01) {
      let under = 0;
      for (const [joint, room] of [[0, 0.115], [this.j.chest, 0.13], [this.j.head, 0.05]] as const) under = Math.max(under, room - r.p[joint].y);
      if (under > 0) { r.at.y += under; r.forward(); }
    }
    for (const s of SIDES) {
      const f = g.feet[s];
      // (no sole through the floor: a shoe does not bend, so as the heel comes up behind the ankle is lifted by as much as the
      //  tip would go under; and the heel's as it lands)
      const { under, tip, heel } = this.model.sole;
      TURN.copy(f.turn).multiply(TURN2.copy(r.standing[this.foot[s]]).invert());
      const dip = -(f.at.y + Math.min(OUT.set(0, -under, tip).applyQuaternion(TURN).y, OUT.set(0, -under, heel).applyQuaternion(TURN).y));
      if (dip > 0) { f.at.y += dip; f.share = 1; }
      if (f.share <= 0.001) continue;
      r.reach('leg', s, f.at, f.knee);
      r.setTurn(this.foot[s], f.turn);
    }
    // ...the arms: from where the clip hangs them to their goals
    for (const s of SIDES) {
      const h = g.hands[s];
      if (this.shrug > 0.001) r.turn(this.collar[s], Z, 0.32 * this.shrug * s);
      if (h.share > 0.001) {
        const { a, b, c: hand } = r.limb('arm', s);
        GOAL.lerpVectors(r.p[hand], h.at, h.share);
        // (the elbow from where it is now, out from the line shoulder to wrist, round to where it should be)
        POLE.copy(r.p[b]).sub(HALF.addVectors(r.p[a], r.p[hand]).multiplyScalar(0.5)).normalize().lerp(DIR.copy(h.elbow).normalize(), h.share);
        r.reach('arm', s, GOAL, POLE);
        r.aim(s, h.along, h.palm, h.share);
      }
      const held = s === this.propSide ? PROP_HOLD[this.prop] : PROP_HOLD.none, fist = 0.35 * clamp(speed / 3, 0, 1);
      for (let k = 0; k < 5; k++) FINGERS[k] = held[k] !== 0 ? held[k] * this.holdOn : h.fingers * h.share + fist * (1 - h.share);
      if (this.pointing > 0.01 && s === this.pointSide) { FINGERS[1] = THREE.MathUtils.lerp(FINGERS[1], -1, this.pointing); for (const k of [2, 3, 4]) FINGERS[k] = THREE.MathUtils.lerp(FINGERS[k], 0.85, this.pointing); FINGERS[0] = THREE.MathUtils.lerp(FINGERS[0], 0.5, this.pointing); }
      r.curl(s, FINGERS);
    }
    // 5. THE HEAD: level (whatever the back does), turned to what they look at from the way the chest faces
    this.turnHead();
    r.write();
    this.headNow.copy(r.p[this.j.head]).add(OUT.set(0, 0.085, 0.03).applyQuaternion(TURN.copy(r.q[this.j.head]).multiply(TURN2.copy(this.headRest).invert())));
    for (const s of SIDES) r.palmAt(s, this.hands[s]);
    this.tag.sprite.position.set(this.headNow.x * this.scale, this.headNow.y * this.scale + 0.36, this.headNow.z * this.scale);
  }

  /** WHAT THEY LOOK AT NOW: how far aside and up from the way they face (`aside`, `up`), going there as quickly as they do. */
  private lookNow(dt: number): void {
    const m = this.manner, near = Math.hypot(this.player.x - this.x, this.player.z - this.z), gl = this.glance;
    let at: THREE.Vector3 | null = null, aside = 0, up = 0;
    const pointed = this.gesturing?.kind === 'point' && this.gesturing.t < 1.1;
    if (this.talking > 0 && !pointed) at = AT.copy(this.player);
    else if (this.look) at = AT.copy(typeof this.look === 'function' ? this.look() : this.look);
    else {
      // THEIR OWN LOOKS, one after another
      if ((gl.left -= dt) <= 0) {
        const any = Math.random(), wide = this.path.length || this.withSpot ? 0.25 : 1;
        gl.at = near < 3.6 && any < m.notices ? 'player' : this.prop !== 'none' && any > 1 - m.reads ? 'prop' : 'way';
        // (never the same one twice running: one person, then the next)
        if (gl.at === 'way' && wide === 1 && Math.random() < m.minds && (gl.other = this.nextOther(gl.other))) gl.at = 'other';
        gl.aside = (Math.random() * 2 - 1) * m.look.aside * RAD * wide;
        gl.up = (Math.random() * (m.look.up + m.look.down) - m.look.down) * RAD * wide;
        gl.left = m.look.from + Math.random() * (m.look.to - m.look.from);
      }
      if (gl.at === 'player') at = AT.copy(this.player);
      else if (gl.at === 'other' && gl.other?.shown) at = gl.other.head(AT);
      else if (gl.at === 'prop' && this.prop !== 'none') { this.hand(this.propSide, AT); at = AT; }
      else { aside = gl.aside; up = gl.up; }
    }
    this.readOn += ((!this.look && gl.at === 'prop' && this.talking <= 0 ? 1 : 0) - this.readOn) * ease(dt, 0.3);
    if (at) {
      const eye = this.toWorld(EYE.copy(this.headNow)), flat = Math.hypot(at.x - eye.x, at.z - eye.z);
      aside = wrap(Math.atan2(at.x - eye.x, at.z - eye.z) - this.yaw);
      up = Math.atan2(at.y - eye.y, Math.max(0.12, flat));
      // (behind them: not a neck's business, the way they face)
      if (Math.abs(aside) > 2.5) aside = up = 0;
    }
    const quick = ease(dt, 1 / m.quick);
    this.aside += (aside - this.aside) * quick;
    this.up += (up - this.up) * quick;
  }

  /** The next of the others after `last`, round and round (none if they are alone). */
  private nextOther(last: CastMember | null): CastMember | null {
    const all = this.spec.others, n = all.length, from = last ? all.indexOf(last) : -1;
    for (let k = 1; k <= n; k++) { const one = all[(from + k) % n]; if (one !== this && one.shown) return one; }
    return null;
  }

  /** THE ARMS' GOALS: what they hold, talking, a gesture. */
  private arms(g: Goals, L: number, dt: number, going: number): void {
    const m = this.manner, gesture = this.gesturing, b = this.beat;
    // the way they look, in their own space: where a scanner or a finger points
    LOOK.set(Math.sin(this.aside) * Math.cos(this.up), Math.sin(this.up), Math.cos(this.aside) * Math.cos(this.up));
    this.holdOn += ((this.prop === 'none' || this.speed > 3 ? 0 : 1) - this.holdOn) * ease(dt, 0.2);
    const reading = this.prop === 'scanner' ? (this.talking > 0 || going > 0.3 ? 0 : 1 - this.readOn * 0.6) : this.readOn;
    this.upNow += (reading - this.upNow) * ease(dt, 0.35);
    carry(g, this.prop, this.propSide, L, this.upNow, LOOK, this.holdOn);
    // TALKING: a beat now and then, never in time: each goes somewhere a little different
    const on = this.talking > 0 ? 1 : 0;
    this.talkOn += (on - this.talkOn) * ease(dt, 0.28);
    if (this.talkOn > 0.01) {
      if ((b.left -= dt) <= 0) {
        b.left = (0.24 + Math.random() * 0.62) / m.talk.quick;
        const rest = Math.random() < 0.28;
        b.to = on && !rest ? 0.35 + Math.random() * 0.65 : 0;
        b.sideTo = on ? Math.random() * 2 - 1 : 0;
        b.tiltTo = on ? (Math.random() * 2 - 1) * 0.5 : 0;
      }
      const k = ease(dt, 0.1 / m.talk.quick);
      b.now += (b.to - b.now) * k; b.side += (b.sideTo - b.side) * k * 0.6; b.tilt += (b.tiltTo - b.tilt) * k * 0.4;
    } else { b.now = b.side = b.tilt = 0; }
    const size = m.talk.hands;
    for (const s of SIDES) {
      if (size <= 0 || (this.prop !== 'none' && s === this.propSide)) continue;
      // (one hand is the talker; the other joins the bigger ones)
      const share = this.talkOn * (s === (this.prop === 'none' ? -1 : -this.propSide) ? 1 : clamp(size * 1.4 - 0.5, 0, 1) * 0.8) * (1 - going * 0.6);
      if (share <= 0.01) continue;
      const h = g.hands[s], lift = b.now * size;
      h.at.set((0.24 + 0.09 * b.side * size) * s, 1.22 + 0.16 * lift, 0.36 + 0.12 * lift).multiplyScalar(L);
      h.along.set(-0.35 * s, 0.25 + 0.35 * lift, 1); h.palm.set(-0.75 * s, 0.35 + 0.4 * b.side, 0.1); h.elbow.set(0.55 * s, -1, -0.5);
      h.share = share; h.fingers = -0.35 - 0.5 * lift;
    }
    // A GESTURE over that: up quickly, held, and away
    this.shrug = this.pointing = 0;
    if (!gesture) return;
    const on2 = THREE.MathUtils.smoothstep(Math.min(gesture.t / 0.28, (gesture.seconds - gesture.t) / 0.4), 0, 1), s: Side = this.prop !== 'none' && this.propSide === -1 && gesture.kind !== 'examine' ? 1 : -1, h = HAND;
    const over = (): void => {
      const to = g.hands[s], j = to.share < 0.01 ? 1 : on2;
      to.at.lerp(h.at, j); to.along.lerp(h.along, j); to.palm.lerp(h.palm, j); to.elbow.lerp(h.elbow, j);
      to.share = Math.max(to.share, on2); to.fingers += (h.fingers - to.fingers) * on2;
    };
    switch (gesture.kind) {
      case 'point': {
        // (out from the shoulder along the way they look, a little to that hand's side)
        h.at.set(0.22 * s, 1.72, 0.12).multiplyScalar(L).addScaledVector(LOOK, 0.62 * L); h.along.copy(LOOK); h.palm.set(-0.5 * s, -0.9, 0); h.elbow.set(0.7 * s, -0.8, -0.2); h.fingers = 0;
        this.pointing = on2; this.pointSide = s;
        over();
        break;
      }
      case 'shrug': {
        const big = 0.35 + 0.65 * Math.min(1, m.talk.hands * 1.2);
        this.shrug = on2;
        for (const k of SIDES) {
          if (this.prop !== 'none' && k === this.propSide) continue;
          const to = g.hands[k], j = to.share < 0.01 ? 1 : on2;
          to.at.lerp(GOAL.set(0.34 * k, 1.02 + 0.22 * big, 0.2 + 0.14 * big).multiplyScalar(L), j); to.along.lerp(DIR.set(0.35 * k, 0.05, 1), j); to.palm.lerp(POLE.set(-0.1 * k, 1, 0.1), j); to.elbow.lerp(HALF.set(0.4 * k, -0.6, -1), j);
          to.share = Math.max(to.share, on2 * big); to.fingers = -0.7 * on2;
        }
        break;
      }
      case 'handOut':
        h.at.set(0.16 * s, 1.36, 0.72).multiplyScalar(L); h.along.set(0, 0.12, 1); h.palm.set(-0.45 * s, 0.9, 0); h.elbow.set(0.5 * s, -1, -0.3); h.fingers = -0.8;
        over();
        break;
      case 'wave': {
        const swing = Math.sin(gesture.t * 11) * 0.28;
        h.at.set((0.42 + swing * 0.22) * s, 2.02, 0.26).multiplyScalar(L); h.along.set((0.1 + swing) * s, 1, 0.05); h.palm.set(0, 0, 1); h.elbow.set(0.9 * s, -0.5, -0.1); h.fingers = -0.9;
        over();
        break;
      }
      case 'examine':
        g.lean += 0.16 * on2; g.backLean += 0.14 * on2; g.hips.z -= 0.06 * L * on2;
        this.upNow = Math.max(this.upNow, on2);
        break;
      default: break;
    }
  }
  private upNow = 0; private shrug = 0; private pointing = 0; private pointSide: Side = -1;

  /** 5. The head: its way and tip from what they look at, the neck taking a share, with their words and a nod over it. */
  private turnHead(): void {
    const r = this.rig, b = this.beat, m = this.manner, gesture = this.gesturing;
    // (the way the chest faces, level)
    CHEST.set(0, 0, 1).applyQuaternion(TURN.copy(r.q[this.j.chest]).multiply(TURN2.copy(r.standing[this.j.chest]).invert()));
    const lying = Math.hypot(CHEST.x, CHEST.z) < 0.35, chest = lying ? this.goals.turn : Math.atan2(CHEST.x, CHEST.z);
    let aside = chest + clamp(wrap(this.aside - chest), -NECK.aside, NECK.aside), up = clamp(this.up, -NECK.down, NECK.up), tilt = b.tilt * 0.09 * this.talkOn;
    up -= b.now * m.talk.head * RAD * this.talkOn;
    aside += b.side * 0.045 * m.talk.quick * this.talkOn;
    if (gesture?.kind === 'nod') up -= 0.17 * Math.max(0, Math.sin(gesture.t * 11)) * (1 - gesture.t / gesture.seconds);
    if (gesture?.kind === 'shakeHead') aside += 0.24 * Math.sin(gesture.t * 11) * (1 - gesture.t / gesture.seconds);
    if (gesture?.kind === 'shrug') { tilt += 0.1 * this.shrug; }
    TURN.setFromAxisAngle(Y, aside).multiply(TURN2.setFromAxisAngle(X, -up)).multiply(TURN3.setFromAxisAngle(Z, tilt)).multiply(this.headRest);
    // (the neck comes a third and then two thirds of the way with it)
    TURN2.copy(r.q[this.j.head]).invert().premultiply(TURN);
    r.turnBy(this.j.neck, TURN3.identity().slerp(TURN2, 0.33));
    TURN2.copy(r.q[this.j.head]).invert().premultiply(TURN);
    r.turnBy(this.j.neck2, TURN3.identity().slerp(TURN2, 0.5));
    r.setTurn(this.j.head, TURN);
  }

  /** From their own space (feet at 0, +Z ahead, the model's metres) to the world, and back. */
  private toWorld(v: THREE.Vector3): THREE.Vector3 { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), x = v.x * this.scale, z = v.z * this.scale; return v.set(this.x + x * c + z * s, v.y * this.scale, this.z - x * s + z * c); }
  private toOwn(v: THREE.Vector3): THREE.Vector3 { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), x = v.x - this.x, z = v.z - this.z; return v.set((x * c - z * s) / this.scale, v.y / this.scale, (x * s + z * c) / this.scale); }

  dispose(): void { this.stop(); this.root.removeFromParent(); this.tag.dispose(); this.model.dispose(); }
}

const SIDES: readonly Side[] = [1, -1];
const POSE_NAMES = Object.keys(POSES) as (keyof typeof POSES)[];
const RAD = Math.PI / 180;
const FINGERS = [0, 0, 0, 0, 0];
const AT = new THREE.Vector3(), EYE = new THREE.Vector3(), LOOK = new THREE.Vector3(0, 0, 1), GOAL = new THREE.Vector3(), POLE = new THREE.Vector3(), HALF = new THREE.Vector3(), DIR = new THREE.Vector3(), CHEST = new THREE.Vector3(), OUT = new THREE.Vector3(), AHEAD = new THREE.Vector3();
const TURN = new THREE.Quaternion(), TURN2 = new THREE.Quaternion(), TURN3 = new THREE.Quaternion();
const HAND = { at: new THREE.Vector3(), along: new THREE.Vector3(), palm: new THREE.Vector3(), elbow: new THREE.Vector3(), fingers: 0 };
