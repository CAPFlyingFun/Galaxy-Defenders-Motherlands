// ============================================================================
// homeLife.ts -- MARY'S AND JOHN'S HOME LIFE, DONE WITH THEIR BODIES (Joshua, 2026-11-26: "Let's prioritize making John
// and Mary feel alive"; "I want you to do the poses and animations as it's game specific"). Their minds already choose
// what to do (src/mind/) and walk, sit and lie them there (homeMindBody.ts); this plays what their hands and bodies do
// while they are at it: one HomeLife for each character, stepped each frame just before their body is (main.ts).
//
// It READS their mind (what activity runs, which step of its plan, the item they took out of the fridge, how much of it
// is gone) and their mind's body (the prop the step holds, the chair they use, whether they sit) and DRIVES their body's
// hands (handReach.ts through the body's `hands`: a hand sent to a pose and kept moving with it; fingerTouch.ts closing
// the fingers round what it holds, each until it touches) with the props made in homeProps.ts.
//
// EATING AND DRINKING (step 1 of the home-life plan):
//   FETCHED  at the fridge or the pantry, as the mind takes the item out ("getting a sandwich out"), a hand reaches in
//            and comes back holding it.
//   CARRIED  a full meal's plate is carried, flat on a palm, in the hand that will not pull the chair out.
//   PLACED   seated at the table, that hand lays the plate on the table in front of her, and the other takes the fork.
//   FILLED   at a sink, a glass is held under the tap while it fills.
//   EATEN    in CYCLES at a natural pace while the mind eats: up to her lips (0.9 s), a bite (0.6 s) or a sip (two
//            seconds, tipped back more as it empties) or through a straw, back down (0.8 s), chewing a few seconds
//            between. A meal with the fork: scooped from the plate or bowl, up to her lips, back. Her head looks at the
//            food between bites (main.ts `thingLook` asks `lookPoint`).
//   SET DOWN done, the fork is laid on the plate, a glass or what is left put down; the plate stays on the table until
//            she gets up.
// Every pose is worked out from HER: her lips' front where her head has them (fastHeroine.ts `mouth`), her eyes, the way
// her body faces, her belly's reach (a held thing is kept in front of it), so it fits Mary at any belly and John.
// ============================================================================
import * as THREE from 'three';
import type { GripShape } from '@charb/actor/handGrip';
import type { Hand, HeroineHands } from '../../core/contracts';
import type { ActivityId, SmartObject } from '../../mind/types';
import type { Mind } from '../../mind/mind';
import type { HomeLayout } from './homeLayout';
import type { HomeMindBody } from './homeMindBody';
import type { HomeChairs } from './homeChairs';
import { isMeal, makeForkProp, makeProp, makeTapStream, type Prop } from './homeProps';
import { EXERCISE, ROUTINES, type ExerciseKind } from '../../heroine/fast/exercisePose';
import { Cover, type CoverBody } from './homeCover';
import { NIGHTSTAND } from './homeLayout';
import { SHOWER_HEAD_OUT, SHOWER_HEAD_Y } from './homeScene';

/** What home life needs of a body (the fast heroine has all of it; a body without hands plays nothing). */
export interface LifeBody {
  readonly root: THREE.Object3D;
  readonly hands?: HeroineHands;
  eye(out: THREE.Vector3): THREE.Vector3;
  mouth?(out: THREE.Vector3, forward?: THREE.Vector3, up?: THREE.Vector3): THREE.Vector3;
  faceGap?(point: THREE.Vector3): number;
  bellyGap?(point: THREE.Vector3): number;
  sitShare?(): number;
  setExercise?(now: { kind: ExerciseKind; phase: number; weight: number; late: boolean } | null): void;
  lieInfo?(): number;
  lieSideNow?(): number;
  skinPoints?(out: Float32Array, every: number, noHands?: boolean): number;
  /** her skin at points spread evenly over her (fastHeroine.ts `skinSample`), for the duvet */
  skinSample?(out: Float32Array | null): number;
  neck?(out: THREE.Vector3): THREE.Vector3;
  /** her pelvis's place now (world) */
  hipsAt?(out: THREE.Vector3): THREE.Vector3;
  /** lying, her body lifted this far (fastHeroine.ts), so her belly rests on what she lies on */
  setLieLift?(metres: number): void;
  /** her joints now, world (fastHeroine.ts): her ankles and toes, for her shoes under the duvet */
  jointsNow?(): Record<string, [number, number, number]>;
  /** soaked all over at once (the shower: skinShine.ts, wet two minutes after and drying over 30 s) */
  soakSkin?(): void;
  /** her belt gear (beltGear.ts): what is drawn of it, and a painted shirt's hem band drawn in the belt's own mesh */
  readonly gear?: { readonly meshes: readonly THREE.Object3D[]; readonly hem: { readonly material: THREE.Material } | null };
}

/** What the game hands one character's home life. */
export interface LifeHooks {
  readonly mind: Mind;
  readonly mb: HomeMindBody;
  readonly layout: HomeLayout;
  readonly chairs: HomeChairs;
  /** where things laid down go (the home's group) */
  readonly scene: THREE.Object3D;
  /** the way their body faces now (compass yaw) */
  facing(): number;
  /** how many weeks pregnant they are (0: not): gentler exercise from 28 */
  weeks(): number;
}

/** GAME TUNING: the pace of a meal, seconds (real), and where things are held, metres. */
export const EAT = {
  /** a hand into the fridge or the pantry, and the item in it from then */
  fetchIn: 0.9, fetchHold: 1.3,
  /** up to her lips, held there (a bite, a sip, through the straw), and back down */
  up: 0.9, bite: 0.6, sip: 2.2, straw: 2.0, down: 0.8,
  /** between bites (chewing) and between sips, least and most */
  chew: [2.5, 4.5] as const, pause: [2.0, 3.5] as const,
  /** the fork in the plate before it goes up */
  scoop: 0.5,
  /** the first bite after this long */
  first: 1.0,
  /** a glass held under the tap this long (the water running from `pourFrom` to `pourTo` of it) */
  fill: 2.2, pourFrom: 0.3, pourTo: 1.9,
  /** laying the plate on the table: at most this long, then it is put there */
  placeMost: 1.6,
  /** done: back down to rest, then put away */
  away: 0.7,
  /** held in front of her chest between bites: down from her eyes, out in front (and her belly's reach past `bellyFrom`),
   *  and out to the side of the hand holding it */
  restDown: 0.38, restAhead: 0.16, restSide: 0.08, bellyFrom: 0.14,
  /** a plate carried: down from her eyes, out in front, to the side */
  carryDown: 0.6, carryAhead: 0.26, carrySide: 0.12,
  /** a plate held on her lap on the sofa: down from her eyes, out in front */
  lapDown: 0.55, lapAhead: 0.34,
  /** a bite or sip stops this far in front of her lips */
  lipGap: 0.003,
  /** the path up to her lips bows up and out by this much at its middle (over her belly), and comes the last of the way
   *  straight in to them from `approach` in front of them (from below, it went into her nose on the way) */
  liftUp: 0.05, liftOut: 0.05, approach: 0.07, approachFrom: 0.7,
  /** the fork's handle up from level at the plate (its tines down in the food), and down from level at her lips (its tines
   *  to them), degrees. Between, the fork is turned the long way over (its tines up out of the food first, as a forkful is
   *  lifted), not the short way (its tines swept down through the plate) */
  forkAtPlate: 35, forkAtMouth: 20,
  /** the fork hovers this far over the food between bites */
  hover: 0.04,
  /** the plate laid on the table this far past the edge in front of her chair, its own rim counted (its near rim just
   *  inside the edge: further in, out of her reach seated, her hand fell 10 cm short of the fork's place) */
  plateIn: -0.02,
  /** the eased hand: how quickly its target follows the pose asked (seconds), and on the way from one step to the next */
  follow: 0.06, settle: 0.3,
} as const;

/** The activities that eat or drink. */
const EATING: ReadonlySet<ActivityId> = new Set(['eatMeal', 'snack', 'eatItem', 'drink']);

const smooth = (t: number): number => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
const between = (a: readonly [number, number]): number => a[0] + Math.random() * (a[1] - a[0]);
const handIndex = (h: Hand): 0 | 1 => (h === 'left' ? 0 : 1);
const other = (h: Hand): Hand => (h === 'left' ? 'right' : 'left');
const UP = new THREE.Vector3(0, 1, 0);

/**
 * ONE HAND HOLDING ONE PROP: where the prop sits in the hand (`inHand`, worked out once from the hand's own grip of it:
 * fingerTouch.ts `gripPose`), and where the prop is asked to be now (eased, so a hand never jumps between steps).
 */
class Held {
  readonly inHand = new THREE.Matrix4();
  /** the prop's pose asked for (world), eased toward what each step wants */
  readonly at = new THREE.Vector3();
  readonly q = new THREE.Quaternion();
  /** the prop is in the hand (shown, fingers round it); before, the hand only goes as if it were */
  attached = false;
  /** the hand has its job */
  started = false;
  placed = false;
  constructor(readonly prop: Prop, readonly hand: Hand) {}
}

/** Something eaten or drunk, from the fridge to the last bite. */
interface EatAct {
  readonly activity: ActivityId;
  readonly item: string | null;
  readonly prop: Prop;
  fork: Prop | null;
  readonly meal: boolean;
  holdHand: Hand;
  forkHand: Hand;
  phase: 'fetch' | 'carry' | 'place' | 'fill' | 'eat' | 'away';
  t: number;
  /** the bite cycle: seconds into it, and its rest (chewing) */
  cyc: number;
  rest: number;
  bites: number;
  /** the plate on the table (not in a hand), its pose there */
  onTable: boolean;
  readonly tablePose: THREE.Matrix4;
  /** the glass's water at a sink: 0 empty .. 1 full (its own, before the mind's share counts) */
  filled: number;
  sips: number;
  readonly held: Held[];
  /** where the fridge or the pantry is, for the hand to reach in */
  readonly source: SmartObject | null;
  readonly sink: SmartObject | null;
}

export class HomeLife {
  private eat: EatAct | null = null;
  /** a plate (and its fork) left on the table, until they get up or do something else */
  private leftovers: { props: Prop[]; activity: ActivityId } | null = null;
  private stream: THREE.Mesh | null = null;
  private readonly lookAt = new THREE.Vector3();
  private looking = false;
  /** (for the tests: how far up to her lips the last cycle had it, 0..1) */
  private lastU = 0;
  /** FOR TEST PAGES: hold every cycle here (0 at rest .. 1 at her lips), to picture it; null: as it plays */
  testHold: number | null = null;
  // (scratch, made once)
  private readonly eyeAt = new THREE.Vector3();
  private readonly lips = new THREE.Vector3();
  private readonly headF = new THREE.Vector3();
  private readonly headU = new THREE.Vector3();
  private readonly F = new THREE.Vector3();
  private readonly L = new THREE.Vector3();
  private readonly p0 = new THREE.Vector3();
  private readonly p1 = new THREE.Vector3();
  private readonly q0 = new THREE.Quaternion();
  private readonly q1 = new THREE.Quaternion();
  private readonly m0 = new THREE.Matrix4();
  private readonly m1 = new THREE.Matrix4();
  private readonly basis = new THREE.Matrix4();
  private readonly vx = new THREE.Vector3();
  private readonly vy = new THREE.Vector3();
  private readonly vz = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  // (each of these only ever written by the one method named: `poseOf`, `gripIn`, `drive`, `foodPoint`)
  private readonly bx = new THREE.Vector3();
  private readonly by = new THREE.Vector3();
  private readonly bz = new THREE.Vector3();
  private readonly gripHand = new THREE.Matrix4();
  private readonly gAt = new THREE.Vector3();
  private readonly gAxis = new THREE.Vector3();
  private readonly gPalm = new THREE.Vector3();
  private readonly gWrap = new THREE.Vector3();
  private readonly gQ = new THREE.Quaternion();
  private readonly gS = new THREE.Vector3();
  private readonly dAt = new THREE.Vector3();
  private readonly dQ = new THREE.Quaternion();
  private readonly dS = new THREE.Vector3();
  private readonly dTarget = new THREE.Matrix4();
  private readonly dInv = new THREE.Matrix4();
  private readonly dHand = new THREE.Matrix4();
  private readonly foodAt = new THREE.Vector3();
  private readonly gF = new THREE.Vector3();
  private readonly gU = new THREE.Vector3();
  private readonly gZ = new THREE.Vector3();
  private readonly gY = new THREE.Vector3();
  private readonly gM = new THREE.Matrix4();
  private readonly tip = new THREE.Vector3();

  constructor(private readonly body: LifeBody, private readonly hooks: LifeHooks) {}

  /**
   * WHERE THEIR HEAD LOOKS NOW for what they are doing (the food in their hand, the plate), if anywhere: main.ts turns
   * their head there (third person) and first person the view (`thingLook`).
   */
  lookPoint(out: THREE.Vector3): boolean {
    if (!this.looking) return false;
    out.copy(this.lookAt);
    return true;
  }

  /** Once a frame, after their mind has moved on and before their body is posed. */
  step(dt: number): void {
    this.looking = false;
    const hands = this.body.hands;
    if (!hands) return;
    this.frame();
    this.stepEat(dt, hands);
    this.stepExercise(dt);
    this.stepCover(dt);
    this.stepGear(dt, hands);
    this.stepShower(dt, hands);
    this.stepLieLift(dt, hands);
    // (the plate left on the table goes once they are up, or doing something else)
    const lo = this.leftovers;
    if (lo && (this.hooks.mind.activity !== lo.activity || (this.body.sitShare?.() ?? 0) <= 0.05)) {
      for (const p of lo.props) { p.object.removeFromParent(); p.dispose(); }
      this.leftovers = null;
    }
  }

  /** Let go of everything (the map is left, the character made again). */
  dispose(): void {
    this.cover?.dispose();
    this.cover = null;
    const hands = this.body.hands;
    if (this.eat && hands) this.endEat(hands, true);
    if (this.leftovers) for (const p of this.leftovers.props) { p.object.removeFromParent(); p.dispose(); }
    this.leftovers = null;
    this.stream?.removeFromParent();
    this.stream?.geometry.dispose();
    this.stream = null;
    this.dropBundle();
    this.setGear(true);
    this.water?.removeFromParent();
    this.water?.geometry.dispose();
    (this.water?.material as THREE.Material | undefined)?.dispose();
    this.water = null;
  }

  // ---- their frame this frame -----------------------------------------------------------------------------------------

  /** The way their body faces (F), their left (L), their eyes, and their lips and head's own forward and up. */
  private frame(): void {
    const yaw = this.hooks.facing();
    this.F.set(Math.sin(yaw), 0, Math.cos(yaw));
    this.L.set(Math.cos(yaw), 0, -Math.sin(yaw));
    this.body.eye(this.eyeAt);
    if (this.body.mouth) this.body.mouth(this.lips, this.headF, this.headU);
    else { this.lips.copy(this.eyeAt).addScaledVector(UP, -0.07).addScaledVector(this.F, 0.08); this.headF.copy(this.F); this.headU.copy(UP); }
  }

  /** A prop's pose (world) from its middle, its own up (+Y) and its own away-from-her (+Z), squared up. */
  private poseOf(out: THREE.Matrix4, at: THREE.Vector3, up: THREE.Vector3, away: THREE.Vector3): THREE.Matrix4 {
    this.bz.copy(away).addScaledVector(up, -away.dot(up)).normalize();
    this.by.copy(up).normalize();
    this.bx.crossVectors(this.by, this.bz).normalize();
    return out.makeBasis(this.bx, this.by, this.bz).setPosition(at);
  }

  /** Moves a pose so that a point of the prop (its own frame) lands on `to`. */
  private placePoint(pose: THREE.Matrix4, local: THREE.Vector3, to: THREE.Vector3): THREE.Matrix4 {
    this.p1.copy(local).applyMatrix4(pose);
    const e = pose.elements;
    e[12] += to.x - this.p1.x; e[13] += to.y - this.p1.y; e[14] += to.z - this.p1.z;
    return pose;
  }

  /** How far out in front a held thing must be for her belly (past a flat front's reach), metres. */
  private bellyMore(hands: HeroineHands): number {
    return Math.max(0, hands.bellyAhead() - EAT.bellyFrom) * 0.85;
  }

  /** HELD AT REST in front of her chest, upright, on the side of the hand that holds it (its grip there). */
  private restPose(out: THREE.Matrix4, h: Held, hands: HeroineHands): THREE.Matrix4 {
    const side = h.hand === 'left' ? 1 : -1, more = this.bellyMore(hands);
    // (a bigger belly: held higher over it, and a little further out, not straight out at arm's length)
    this.p0.copy(this.eyeAt).addScaledVector(UP, -EAT.restDown + more * 0.5).addScaledVector(this.F, EAT.restAhead + more * 0.5).addScaledVector(this.L, side * EAT.restSide);
    this.poseOf(out, this.p0, UP, this.F);
    return this.placePoint(out, h.prop.grip.at, this.p0);
  }

  /** A PLATE CARRIED, flat, at her waist in front of her (or on her lap, seated), on its hand's side. */
  private carryPose(out: THREE.Matrix4, h: Held, hands: HeroineHands, seated: boolean): THREE.Matrix4 {
    const side = h.hand === 'left' ? 1 : -1;
    this.p0.copy(this.eyeAt).addScaledVector(UP, -(seated ? EAT.lapDown : EAT.carryDown))
      .addScaledVector(this.F, (seated ? EAT.lapAhead : EAT.carryAhead) + this.bellyMore(hands)).addScaledVector(this.L, side * (seated ? 0.02 : EAT.carrySide));
    return this.poseOf(out, this.p0, UP, this.F);
  }

  /** AT HER LIPS: its bite point just in front of them, tipped back toward her by `tilt` degrees (from her head's up). */
  private mouthPose(out: THREE.Matrix4, prop: Prop, tilt: number): THREE.Matrix4 {
    const a = (tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    this.p0.copy(this.headU).multiplyScalar(c).addScaledVector(this.headF, -s);   // its up, its top toward her
    this.p1.copy(this.headF).multiplyScalar(c).addScaledVector(this.headU, s);    // its away
    this.poseOf(out, this.lips, this.p0, this.p1);
    this.tip.copy(this.lips).addScaledVector(this.headF, EAT.lipGap);
    return this.placePoint(out, prop.bite, this.tip);
  }

  /** THE FORK AT THE FOOD: its tines on `food`, its handle up toward her by `EAT.forkAtPlate`, `over` above it. */
  private scoopPose(out: THREE.Matrix4, fork: Prop, food: THREE.Vector3, over: number): THREE.Matrix4 {
    const a = (EAT.forkAtPlate * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    // (its away (+Z) runs from its tines up its handle, toward her and up; its up is turned with it, so its own left stays
    //  hers, as at her lips: the fork pitches between the two, never twists in her hand)
    this.p1.copy(this.F).multiplyScalar(-c).addScaledVector(UP, s);
    this.p0.copy(UP).multiplyScalar(-c).addScaledVector(this.F, -s);
    this.tip.copy(food).addScaledVector(UP, over);
    this.poseOf(out, this.tip, this.p0, this.p1);
    return this.placePoint(out, fork.bite, this.tip);
  }

  /**
   * THE HAND'S POSE IN THE PROP (`inHand`), from her own grip of it where it is asked to be (`pose`): her palm on its side
   * (the right hand's on its right, the left's on its left), her fingers round its far side (a fork's underneath); a plate
   * flat on her palm, fingers ahead.
   */
  private gripIn(h: Held, hands: HeroineHands, pose: THREE.Matrix4): void {
    const g = h.prop.grip;
    pose.decompose(this.gAt, this.gQ, this.gS);
    const at = this.gAt.copy(g.at).applyMatrix4(pose);
    const axis = this.gAxis.copy(g.axis).applyQuaternion(this.gQ).normalize();
    const palmTo = this.gPalm, wrap = this.gWrap;
    // (a held thing: her palm on its FAR side, facing her, her fingers round it across her (the right hand's toward her
    //  left), her wrist out to that hand's side: at her lips her hand is in front of her face, beside it, never in it.
    //  First tried with her palm on its side and her fingers round its far side: her wrist was then on HER side of it, 9 cm
    //  under her lips and inside her chin. The fork, an apple, a cookie: palm up under it, fingers round it, as a spoon is
    //  held (an apple held from its far side put her hand over her mouth))
    const across = h.hand === 'right' ? 1 : -1;
    if (h.prop.id === 'gear') { palmTo.set(0, -1, 0); wrap.set(0, 0, 1); }   // (the belt and guns: taken up from above, fingers over its far side)
    else if (!g.shape || h.prop.use === 'fork' && h.prop.id !== 'fork') { palmTo.set(0, 1, 0); wrap.set(0, 0, 1); }   // (a plate: under it, fingers ahead)
    else if (h.prop.use === 'fork' || g.shape.kind === 'sphere' || h.prop.id === 'cookies') { palmTo.set(0, 1, 0); wrap.set(across, 0, 0); }
    else { palmTo.set(0, 0, -1); wrap.set(across, 0, 0); }
    palmTo.applyQuaternion(this.gQ); wrap.applyQuaternion(this.gQ);
    hands.gripPose(h.hand, at, axis, palmTo, wrap, g.radius, this.gripHand);
    h.inHand.copy(this.gripHand).invert().multiply(pose);
  }

  /** Into her hand (shown, held at `inHand`). */
  private attach(h: Held, hands: HeroineHands): void {
    if (h.attached) return;
    const o = h.prop.object;
    o.removeFromParent();
    o.matrixAutoUpdate = false;
    o.matrix.copy(h.inHand);
    hands.handBone(h.hand).add(o);
    o.updateMatrixWorld(true);
    h.attached = true;
  }

  /** Out of her hand, left where it is now in the world (on the table, the plate), or let go of. */
  private detach(h: Held, to: THREE.Object3D | null, pose?: THREE.Matrix4): void {
    const o = h.prop.object;
    if (to) {
      o.updateWorldMatrix(true, false);
      const world = pose ? this.m0.copy(pose) : this.m0.copy(o.matrixWorld);
      to.updateWorldMatrix(true, false);
      o.matrix.copy(to.matrixWorld).invert().multiply(world);
      to.add(o);
      o.updateMatrixWorld(true);
    } else o.removeFromParent();
    h.attached = false;
  }

  /**
   * DRIVE ONE HAND: the prop asked to be at `pose` (world); its eased target follows it (`ease` seconds), and the hand is
   * sent where it must be to hold it there (its job: given once, moved after), its fingers closed round it once it is in
   * the hand.
   */
  private drive(h: Held, hands: HeroineHands, pose: THREE.Matrix4, dt: number, ease: number = EAT.follow, lean = false): void {
    pose.decompose(this.dAt, this.dQ, this.dS);
    if (!h.started) { h.at.copy(this.dAt); h.q.copy(this.dQ); }
    else {
      const k = 1 - Math.exp(-Math.max(0, dt) / Math.max(1e-3, ease));
      h.at.lerp(this.dAt, k);
      h.q.slerp(this.dQ, k);
    }
    this.dTarget.compose(h.at, h.q, this.one);
    const handPose = this.dHand.copy(this.dTarget).multiply(this.dInv.copy(h.inHand).invert());
    // (her body stays up; `lean`: she may lean in to it, as over the sink)
    if (!h.started) { hands.reach(h.hand, handPose, undefined, !lean); h.started = true; }
    else hands.moveReach(h.hand, handPose);
    // (her fingers round it: its shape where it is now; a plate on her open palm, her fingers resting)
    if (h.attached && h.prop.grip.shape) hands.hold(h.hand, shapeIn(h.prop.grip.shape, h.prop.object.matrixWorld), true);
    else hands.hold(h.hand, null);
    // (her thumb round it too, not standing up off it; a plate's under her open palm)
    hands.wrapThumb?.(h.hand, h.attached && h.prop.use !== 'fork' || h.prop.id === 'fork');
  }

  /** Let go of a hand's job (back to her own pose). */
  private letGo(h: Held, hands: HeroineHands): void {
    if (h.started) { hands.reach(h.hand, null); hands.hold(h.hand, null); hands.wrapThumb?.(h.hand, false); }
    h.started = false;
  }

  // ---- EATING AND DRINKING -------------------------------------------------------------------------------------------

  private stepEat(dt: number, hands: HeroineHands): void {
    const { mind, mb } = this.hooks;
    const activity = mind.activity;
    const eating = activity !== null && EATING.has(activity);
    const item = eating ? (mind.mealItem ?? mind.choice?.item?.id ?? null) : null;
    // (the work step that eats or drinks holds its prop; before it, the item is in their hands once taken out)
    const inStep = eating && mb.prop !== null;
    const taken = eating && mind.mealItem !== null;
    let a = this.eat;
    if (a && (!eating || a.activity !== activity) && a.phase !== 'away') this.toAway(a, hands);
    if (!a && (inStep || taken)) a = this.eat = this.startEat(activity!, item, inStep, hands);
    if (!a) return;
    a.t += dt;
    const seated = (this.body.sitShare?.() ?? 0) > 0.5;
    switch (a.phase) {
      case 'fetch': {
        // (a hand into the fridge or the pantry; the item in it after `fetchIn`, then carried)
        const h = a.held[0];
        this.fetchPose(this.m0, a, h, hands);
        if (!h.started) this.gripIn(h, hands, this.m0);
        if (a.t >= EAT.fetchIn) this.attach(h, hands);
        if (a.t >= EAT.fetchHold) { a.phase = inStep ? this.eatPhase(a, seated) : 'carry'; a.t = 0; }
        this.drive(h, hands, this.m0, dt, EAT.settle);
        this.look(h.prop.object);
        break;
      }
      case 'carry': {
        const h = a.held[0];
        if (a.meal) this.carryPose(this.m0, h, hands, seated); else this.restPose(this.m0, h, hands);
        if (!h.started) { this.gripIn(h, hands, this.m0); this.attach(h, hands); }
        this.drive(h, hands, this.m0, dt, EAT.settle);
        if (inStep) { a.phase = this.eatPhase(a, seated); a.t = 0; }
        break;
      }
      case 'place': this.stepPlace(a, hands, dt); break;
      case 'fill': this.stepFill(a, hands, dt); break;
      case 'eat': {
        if (!inStep) { this.toAway(a, hands); break; }
        this.stepBites(a, hands, dt, seated);
        break;
      }
      case 'away': this.stepAway(a, hands, dt); break;
    }
    // (how much is gone shows: a glass's level, a bar shorter)
    if (a.item !== null && this.eat) a.prop.eaten(mind.mealShare);
  }

  /** A new act: what is held, in which hand, from where. */
  private startEat(activity: ActivityId, item: string | null, inStep: boolean, hands: HeroineHands): EatAct {
    const { mind, mb } = this.hooks;
    const meal = isMeal(item);
    const prop = makeProp(item);
    // (the hand that eats: her right, unless it holds a gun; a full meal's plate in the other, or, for a chair she will
    //  pull out, in the hand that does not pull it)
    let eatHand: Hand = hands.hasGun('right') && !hands.hasGun('left') ? 'left' : 'right';
    const seat = mind.choice?.pick?.object;
    const pullHand = seat?.pullsOut ? chairHandFor(seat) : mb.chairHand;
    let holdHand: Hand = meal ? (pullHand ? other(pullHand) : other(eatHand)) : eatHand;
    if (meal && holdHand === eatHand) eatHand = other(holdHand);
    const source = mind.choice?.via?.object ?? (mind.choice?.pick?.object.type === 'cabinet' || mind.choice?.pick?.object.type === 'fridge' ? mind.choice.pick.object : null);
    const sink = activity === 'drink' ? mind.choice?.pick?.object ?? null : null;
    const a: EatAct = {
      activity, item, prop, fork: null, meal, holdHand, forkHand: eatHand,
      phase: activity === 'drink' ? 'fill' : inStep ? 'carry' : 'fetch', t: 0, cyc: 0, rest: EAT.first, bites: 0,
      onTable: false, tablePose: new THREE.Matrix4(), filled: activity === 'drink' ? 0 : 1, sips: 0,
      held: [new Held(prop, holdHand)], source: source ?? null, sink: sink && sink.type === 'sink' ? sink : null,
    };
    return a;
  }

  /** Which phase eating starts in: a meal at a table is laid on it first; a glass at a sink is filled. */
  private eatPhase(a: EatAct, seated: boolean): EatAct['phase'] {
    if (a.meal && seated && this.hooks.mb.chairNow) return 'place';
    return 'eat';
  }

  /** THE HAND INTO THE FRIDGE OR THE PANTRY: at its door's height just in front of it, or on the pantry's top. */
  private fetchPose(out: THREE.Matrix4, a: EatAct, h: Held, hands: HeroineHands): THREE.Matrix4 {
    const o = a.source;
    if (!o) return a.meal ? this.carryPose(out, h, hands, false) : this.restPose(out, h, hands);
    const fx = Math.sin(o.facing), fz = Math.cos(o.facing);
    const fridge = o.type === 'fridge';
    const out1 = fridge ? o.size.d / 2 + 0.04 : o.size.d / 2 - 0.16;
    this.p0.set(o.at.x + fx * out1, fridge ? 1.08 : 0.93, o.at.z + fz * out1);
    // (beside where she stands, on her hand's side: her arm reaches a little across)
    const side = h.hand === 'left' ? 1 : -1;
    this.p0.addScaledVector(this.L, side * 0.12);
    this.poseOf(out, this.p0, UP, this.F);
    return this.placePoint(out, h.prop.grip.at, this.p0);
  }

  /** SEATED AT THE TABLE: the plate laid on it in front of her (the hand carrying it goes there, then lets go). */
  private stepPlace(a: EatAct, hands: HeroineHands, dt: number): void {
    const h = a.held[0];
    const chair = this.hooks.mb.chairNow ? this.hooks.chairs.get(this.hooks.mb.chairNow.object.id) : undefined;
    if (!chair) { a.phase = 'eat'; a.t = 0; return; }
    // (the table's edge in front of the chair, as tucked in; the plate's middle its rim and a little more past it)
    const along = chair.edge + a.prop.wide + EAT.plateIn;
    this.p0.set(chair.home.x + chair.fwd.x * along, TABLE_TOP, chair.home.z + chair.fwd.z * along);
    this.vz.set(chair.fwd.x, 0, chair.fwd.z);
    this.poseOf(a.tablePose, this.p0, UP, this.vz);
    // (lowered onto it from above, to just over it: her hand is UNDER the plate, so it lets go there and the plate is
    //  set down the last few millimetres, her fingers never in the table)
    this.m0.copy(a.tablePose);
    this.m0.elements[13] += PLACE_OVER + 0.06 * (1 - smooth(a.t / (EAT.placeMost * 0.6)));
    this.drive(h, hands, this.m0, dt, EAT.settle * 0.8);
    this.look(h.prop.object);
    h.prop.object.getWorldPosition(this.p1);
    if (a.t >= EAT.placeMost || (a.t > 0.6 && this.p1.distanceTo(this.p0) < PLACE_OVER + 0.015)) {
      // (on the table: out of her hand, exactly where it was to go; the hand back to her lap)
      this.detach(h, this.hooks.scene, a.tablePose);
      this.letGo(h, hands);
      a.onTable = true;
      a.held.length = 0;
      a.phase = 'eat'; a.t = 0;
    }
  }

  /** AT A SINK: the glass held under the tap while it fills, the water running into it. */
  private stepFill(a: EatAct, hands: HeroineHands, dt: number): void {
    const h = a.held[0];
    const sink = a.sink;
    if (!sink) { a.filled = 1; a.prop.eaten(0); a.phase = 'eat'; a.t = 0; return; }
    const fx = Math.sin(sink.facing), fz = Math.cos(sink.facing);
    // (under the spout's end: homeScene.ts draws it SPOUT_REACH from the sink's back, its water falling from SPOUT_Y)
    const back = -sink.size.d / 2 + SPOUT_REACH;
    const spout = this.p1.set(sink.at.x + fx * back, SPOUT_Y, sink.at.z + fz * back);
    this.p0.set(spout.x, SPOUT_Y - 0.15, spout.z);
    this.poseOf(this.m0, this.p0, UP, this.F);
    this.placePoint(this.m0, new THREE.Vector3(0, 0, 0), this.p0);
    if (!h.started) { this.gripIn(h, hands, this.m0); this.attach(h, hands); a.prop.eaten(1); }
    this.drive(h, hands, this.m0, dt, EAT.settle, true);
    this.look(h.prop.object);
    // (the water from the spout down into the glass, while it runs; the level rising)
    const pouring = a.t >= EAT.pourFrom && a.t <= EAT.pourTo;
    if (pouring) {
      a.filled = Math.min(1, (a.t - EAT.pourFrom) / (EAT.pourTo - EAT.pourFrom));
      a.prop.eaten(1 - a.filled * 0.85);
      const s = this.stream ??= makeTapStream();
      if (!s.parent) this.hooks.scene.add(s);
      h.prop.object.getWorldPosition(this.p0);
      const top = SPOUT_Y - 0.01, bottom = this.p0.y + 0.02 + 0.09 * a.filled;
      s.position.set(spout.x, (top + bottom) / 2, spout.z);
      s.scale.set(1, Math.max(0.01, top - bottom), 1);
      s.visible = true;
    } else if (this.stream) this.stream.visible = false;
    if (a.t >= EAT.fill) { if (this.stream) this.stream.visible = false; a.phase = 'eat'; a.t = 0; a.rest = 0.4; }
  }

  /**
   * THE BITES (or sips): each cycle up to her lips, a bite or a sip, down, a rest. A meal: the fork in her other hand,
   * from the plate (on the table, or in her hand on her lap) or the bowl, scooped, up, back.
   */
  private stepBites(a: EatAct, hands: HeroineHands, dt: number, seated: boolean): void {
    const prop = a.prop;
    // (a meal: the plate or bowl stays in its hand, unless it is on the table; the fork comes into the eating hand)
    if (a.meal && !a.fork) {
      a.fork = makeForkProp();
      a.held.push(new Held(a.fork, a.forkHand));
    }
    const holder = a.held.find((h) => h.prop === prop) ?? null;
    if (holder) {
      // (the plate or bowl held: on her lap seated, at her waist standing; a held item: at rest)
      if (a.meal) this.carryPose(this.m0, holder, hands, seated); else this.restPose(this.m0, holder, hands);
      if (!holder.started) { this.gripIn(holder, hands, this.m0); this.attach(holder, hands); }
    }
    const forkHeld = a.fork ? a.held.find((h) => h.prop === a.fork)! : null;
    // THE CYCLE: rest (chewing) -> [scoop] -> up -> at her lips -> down -> rest
    const hold = prop.use === 'sip' ? EAT.sip : prop.use === 'straw' ? EAT.straw : EAT.bite;
    const scoop = a.meal ? EAT.scoop : 0;
    const t = a.cyc;
    const tScoop = a.rest, tUp = tScoop + scoop, tLips = tUp + EAT.up, tDown = tLips + hold, tEnd = tDown + EAT.down;
    let u = 0;                     // 0 at rest .. 1 at her lips
    if (t >= tUp && t < tLips) u = smooth((t - tUp) / EAT.up);
    else if (t >= tLips && t < tDown) u = 1;
    else if (t >= tDown && t < tEnd) u = 1 - smooth((t - tDown) / EAT.down);
    // (sipping: tipped back more the further it is drunk; and through its hold, a little more as it goes)
    const gone = a.item === null ? Math.min(1, a.sips * 0.3) : this.hooks.mind.mealShare;
    const tiltAt = prop.tilt[0] + (prop.tilt[1] - prop.tilt[0]) * gone + (t >= tLips && t < tDown && prop.use === 'sip' ? 8 * smooth((t - tLips) / hold) : 0);
    if (this.testHold !== null) { u = this.testHold; a.cyc = Math.min(a.cyc, tUp); }
    this.lastU = u;
    const mover = a.meal ? forkHeld! : holder!;
    const moving = mover.prop;
    // REST: a held item in front of her chest; the fork hovering over the food (scooping: down onto it)
    if (a.meal) {
      const food = this.foodPoint(a, holder);
      const over = t < tScoop ? EAT.hover : t < tUp ? EAT.hover * (1 - Math.sin(Math.PI * (t - tScoop) / scoop)) : EAT.hover;
      this.scoopPose(this.m1, moving, food, over * 0.6);
      if (u < LOOK_UP_FROM) this.look(null, food);
      // (the bite on the fork: from the scoop to her lips)
      const bite = moving.object.getObjectByName('bite');
      if (bite) bite.visible = t >= tScoop + scoop * 0.5 && t < tLips + hold * 0.5 && (a.item === null || this.hooks.mind.mealShare < 0.98);
    } else {
      this.restPose(this.m1, mover, hands);
      if (u < LOOK_UP_FROM) this.look(moving.object);
    }
    // (on its way up and at her lips her head comes up, looking ahead over it: bowed to look at it, the bite came up
    //  under her chin)
    if (u >= LOOK_UP_FROM) this.look(null, this.vz.copy(this.eyeAt).addScaledVector(this.F, 1.5).addScaledVector(UP, -0.25));
    // AT HER LIPS
    this.mouthPose(this.m0, moving, a.meal ? -EAT.forkAtMouth : tiltAt);
    // (between them: from rest along a path bowed up and out over her belly to just in front of her lips, turned on the
    //  way, then the last few centimetres straight in along her head's own forward)
    if (u > 0 && u < 1) {
      this.m1.decompose(this.p0, this.q0, this.vy);
      this.m0.decompose(this.p1, this.q1, this.vy);
      const k = EAT.approachFrom;
      this.vz.copy(this.p1).addScaledVector(this.headF, EAT.approach);   // (in front of her lips)
      const w = Math.min(1, u / k);
      if (u < k) {
        const bow = Math.sin(Math.PI * w);
        this.p0.lerp(this.vz, w).addScaledVector(UP, EAT.liftUp * bow).addScaledVector(this.F, EAT.liftOut * bow);
        this.q0.slerp(this.q1, smooth(w));
      } else {
        this.p0.copy(this.vz).lerp(this.p1, (u - k) / (1 - k));
        this.q0.copy(this.q1);
      }
      // (THE FORK turned about her left-right line the long way over, from its tines down in the food to its tines at
      //  her lips: worked out as an angle, not a slerp, which takes the short way and swept its tines down through the
      //  plate. Its bite point (its tines' tip) is its own middle, so it turns about them)
      if (a.meal) this.forkTurn(this.q0, smooth(w));
      this.m0.compose(this.p0, this.q0, this.one);
    } else if (u <= 0) this.m0.copy(this.m1);
    if (!mover.started) this.gripIn(mover, hands, this.m1);
    this.attach(mover, hands);
    this.drive(mover, hands, this.m0, dt);
    if (holder && holder !== mover) this.drive(holder, hands, this.carryPose(this.m1, holder, hands, seated), dt, EAT.settle);
    // (the cycle on; a new one with a new rest)
    a.cyc += dt;
    if (a.cyc >= tEnd) {
      a.cyc = 0; a.bites++;
      if (prop.use === 'sip' || prop.use === 'straw') a.sips++;
      a.rest = between(prop.use === 'bite' || a.meal ? EAT.chew : EAT.pause);
    }
  }

  /**
   * THE FORK'S TURN `w` of the way from the plate (its handle `forkAtPlate` up toward her) to her lips (its handle
   * `forkAtMouth` down away from her), about her left-right line, the long way: its handle's angle in the plane of her
   * forward and up (her body's at the plate, her head's at her lips, mixed by `w`), from back-and-up round past down to
   * forward-and-down. Its own left stays hers throughout, so it never twists in her hand.
   */
  private forkTurn(out: THREE.Quaternion, w: number): void {
    const from = Math.PI - (EAT.forkAtPlate * Math.PI) / 180, to = 2 * Math.PI - (EAT.forkAtMouth * Math.PI) / 180;
    const phi = from + (to - from) * w;
    const f = this.gF.copy(this.F).lerp(this.headF, w).normalize(), up = this.gU.copy(UP).lerp(this.headU, w);
    up.addScaledVector(f, -up.dot(f)).normalize();
    const away = this.gZ.copy(f).multiplyScalar(Math.cos(phi)).addScaledVector(up, Math.sin(phi));
    const own = this.gY.copy(f).multiplyScalar(-Math.sin(phi)).addScaledVector(up, Math.cos(phi));
    this.poseOf(this.gM, this.dS.set(0, 0, 0), own, away);
    out.setFromRotationMatrix(this.gM);
  }

  /** Where the fork takes food from: the plate's or the bowl's middle, its food's top, a little off it each bite. */
  private foodPoint(a: EatAct, holder: Held | null): THREE.Vector3 {
    const o = a.prop.object;
    o.updateWorldMatrix(true, false);
    const k = a.bites * 2.399;   // (round the plate, a golden angle each bite)
    const r = Math.min(0.03, a.prop.wide * 0.3);
    this.foodAt.set(Math.cos(k) * r, a.prop.bite.y * (1 - 0.5 * this.hooks.mind.mealShare), Math.sin(k) * r).applyMatrix4(o.matrixWorld);
    void holder;
    return this.foodAt;
  }

  /** The act is over (eaten, drunk, or interrupted): back down, then put away (`stepAway`). */
  private toAway(a: EatAct, _hands: HeroineHands): void {
    if (a.phase === 'away') return;
    a.phase = 'away'; a.t = 0;
    if (this.stream) this.stream.visible = false;
  }

  /** Put away: the fork onto the plate on the table (it stays there with it), anything held lowered and gone. */
  private stepAway(a: EatAct, hands: HeroineHands, dt: number): void {
    for (const h of a.held) {
      if (!h.started) continue;
      if (a.onTable && h.prop === a.fork) {
        // (the fork back to the plate, and laid on it)
        this.scoopPose(this.m0, h.prop, this.foodPoint(a, null), 0.005);
        this.drive(h, hands, this.m0, dt, EAT.settle);
        if (a.t >= EAT.away && h.attached) { this.detach(h, this.hooks.scene); this.letGo(h, hands); }
      } else {
        // (lowered to rest, then gone: eaten, or put down out of sight)
        if (h.prop === a.prop && a.meal) this.carryPose(this.m0, h, hands, (this.body.sitShare?.() ?? 0) > 0.5);
        else this.restPose(this.m0, h, hands);
        this.drive(h, hands, this.m0, dt, EAT.settle);
        if (a.t >= EAT.away) this.letGo(h, hands);
      }
    }
    if (a.t >= EAT.away) this.endEat(hands, false);
  }

  /** The act ended: the plate (and fork) on the table stays as leftovers; everything else let go of. */
  private endEat(hands: HeroineHands, all: boolean): void {
    const a = this.eat;
    if (!a) return;
    for (const h of a.held) this.letGo(h, hands);
    const keep: Prop[] = [];
    if (a.onTable && !all) keep.push(a.prop);
    if (a.fork && a.onTable && !all && !(a.fork.object.parent as THREE.Bone | null)?.isBone) keep.push(a.fork);
    for (const p of [a.prop, a.fork]) {
      if (!p || keep.includes(p)) continue;
      p.object.removeFromParent();
      p.dispose();
    }
    if (keep.length) this.leftovers = { props: keep, activity: a.activity };
    if (this.stream) this.stream.visible = false;
    this.eat = null;
  }

  /** Their head looks at this (a prop's middle, or a point). */
  private look(o: THREE.Object3D | null, at?: THREE.Vector3): void {
    if (o) { o.updateWorldMatrix(true, false); this.lookAt.setFromMatrixPosition(o.matrixWorld); }
    else if (at) this.lookAt.copy(at);
    else return;
    this.looking = true;
  }

  // ---- UNDER THE DUVET (step 3) -----------------------------------------------------------------------------------------

  private cover: Cover | null = null;
  private coverBed: SmartObject | null = null;
  private coverHips = { x: 0, z: 0 };
  private lastLie = 0;
  private lastSide = 0;

  /**
   * THE DUVET OVER THEM IN BED (homeCover.ts): from sitting on its edge to lie down until they are up again, on their half
   * of the bed (all of a single one), turned back while they lie down, drawn up once they lie, thrown back as they get up.
   */
  private stepCover(dt: number): void {
    const b = this.hooks.mb.bedNow;
    const lie = this.body.lieInfo?.() ?? 0, sit = this.body.sitShare?.() ?? 0;
    if (b) { this.coverBed = b.object; this.coverHips = { x: b.hips.x, z: b.hips.z }; }
    // (still getting up from it, once their mind has let go of the bed)
    const bed = b?.object ?? (lie > 0 || sit > 0 ? this.coverBed : null);
    const side = this.body.lieSideNow?.() ?? 0;
    const turning = Math.abs(side - this.lastSide) > 1e-4;
    // (getting up: their mind has let go of the bed, or asks them to stand; not a dip in how far they lie as they turn
    //  over, which threw the cover back halfway through every turn)
    const step = this.hooks.mind.step;
    const gettingUp = !b || step?.kind === 'pose' && step.motion === 'stand';
    this.lastLie = lie; this.lastSide = side;
    if (!bed || !this.body.neck) { if (this.cover) this.cover.group.visible = false; return; }
    if (!this.cover || this.cover.group.name !== `cover ${bed.id}`) {
      this.cover?.dispose();
      const c = Math.cos(bed.facing), s = Math.sin(bed.facing);
      const lx = (this.coverHips.x - bed.at.x) * c - (this.coverHips.z - bed.at.z) * s;
      const double = !!bed.tags?.includes('double');
      this.cover = new Cover(bed, double ? (lx >= 0 ? 1 : -1) : 0, duvetColour(this.hooks.layout, bed));
      this.hooks.scene.add(this.cover.group);
    }
    // (shown the whole time they lie there: a turn over dipped how far she lies, and the cover was made again from
    //  thrown back halfway through each turn)
    const show = !!b || lie > 0 || sit > 0;
    this.cover.update(dt, show, lie, gettingUp, turning, this.coverBody(), this.coverHips);
  }

  // ---- A BIG BELLY LYING ON ITS SIDE (steps 3 and 4) --------------------------------------------------------------------

  private liftIn = 0;
  private liftNow = 0;
  private liftBuf: Float32Array | null = null;
  /** (for the tests: the lowest of their skin over what they lie on, under its top (+) or over it (-), mm, as last measured) */
  liftInfo: { lowestMm: number; liftMm: number } | null = null;

  /**
   * LYING WITH A BIG BELLY (on the bed or dozing on the sofa): on her side her belly hangs below her hips' side, and went
   * up to 16 cm into the sofa's cushions at 200 %. Every LIE_LIFT.every seconds while she lies, the lowest of her skin's
   * points over what she lies on is found (her own skin, posed as now), and she is lifted (fastHeroine.ts `setLieLift`)
   * until it is no more than LIE_LIFT.sink into it (the give of a mattress or a cushion). Only for a belly that stands out
   * (LIE_LIFT.from .. full ahead): a flat front lies as its pose was measured (v0.2.179).
   */
  private stepLieLift(dt: number, hands: HeroineHands): void {
    const lie = this.body.lieInfo?.() ?? 0;
    const on = this.hooks.mb.lyingOn;
    // (on the sofa for any belly: lying raised on its arm tips her feet down into its cushions)
    const big = on?.object.type === 'sofa' ? 1 : Math.max(0, Math.min(1, (hands.bellyAhead() - LIE_LIFT.from) / (LIE_LIFT.full - LIE_LIFT.from)));
    // (only once she is nearly laid out: on the way down her legs swing over the bed's edge, and measured then they
    //  asked for the most lift, floating her for a while once she lay)
    if (lie < LIE_LIFT.fromLying || !on || big <= 0 || !this.body.skinPoints || !this.body.setLieLift) {
      if (this.liftNow !== 0) { this.liftNow = 0; this.body.setLieLift?.(0); }
      this.liftIn = 0;
      return;
    }
    this.liftIn -= dt;
    if (this.liftIn > 0) return;
    this.liftIn = LIE_LIFT.every;
    const o = on.object, c = Math.cos(o.facing), s = Math.sin(o.facing);
    const count = this.body.skinPoints(this.liftBuf ?? new Float32Array(3), 0);
    const need = Math.ceil(count / LIE_LIFT.sampleEvery) * 3 + 3;
    if (!this.liftBuf || this.liftBuf.length < need) this.liftBuf = new Float32Array(need);
    const n = this.body.skinPoints(this.liftBuf, LIE_LIFT.sampleEvery);
    const p = this.liftBuf;
    let lowest = Infinity;
    for (let i = 0; i < n; i++) {
      const dx = p[i * 3] - o.at.x, dz = p[i * 3 + 2] - o.at.z;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      // (over its top only: not its sides or ends, where a hand or a foot may hang past it)
      if (Math.abs(lx) > o.size.w / 2 - 0.05 || Math.abs(lz) > o.size.d / 2 - 0.05) continue;
      lowest = Math.min(lowest, p[i * 3 + 1]);
    }
    if (!Number.isFinite(lowest)) return;
    // (held to the most her body is lifted, fastHeroine.ts LIE_LIFT_MOST: asked past it, it kept adding up, 59 cm at a
    //  200 % belly, and took seconds to come back down once she lay, floating her 20 cm over the bed meanwhile)
    const want = Math.min(LIE_LIFT.most, Math.max(0, this.liftNow + (on.under - LIE_LIFT.sink) - lowest) * big);
    this.liftNow = want;
    this.body.setLieLift(want);
    this.liftInfo = { lowestMm: +((on.under - lowest) * 1000).toFixed(1), liftMm: +(want * 1000).toFixed(1) };
  }

  // ---- EXERCISE (step 2) ------------------------------------------------------------------------------------------------

  /** Seconds into this session, how far into the routine's loop, how much of it is on (eased in and out). */
  private exT = 0;
  private exPhase = 0;
  private exWeight = 0;
  private exKind: ExerciseKind | null = null;
  /** FOR TEST PAGES: one routine only (its kind), or null: each in turn */
  testRoutine: ExerciseKind | null = null;

  /**
   * ON THE MAT, WHILE THEIR MIND HAS THEM EXERCISE: the routines in turn (exercisePose.ts ROUTINES), each for
   * EXERCISE.routineSeconds, eased out and the next eased in over EXERCISE.changeSeconds; each one's own pace and work
   * (their vitals feel it as the walk or jog whose work it is: main.ts reads `workload`). Gentler from 28 weeks pregnant.
   */
  private stepExercise(dt: number): void {
    const { mind, mb } = this.hooks;
    const step = mind.step;
    const on = mind.activity === 'exercise' && step?.kind === 'work' && mb.workload > 0 && (this.body.sitShare?.() ?? 0) <= 0;
    if (!on) {
      if (this.exWeight > 0) {
        this.exWeight = Math.max(0, this.exWeight - dt / EXERCISE.changeSeconds);
        this.exPhase += dt / this.loopOf(this.exKind ?? 'march');
        this.body.setExercise?.(this.exWeight > 0 ? { kind: this.exKind ?? 'march', phase: this.exPhase % 1, weight: smooth(this.exWeight), late: this.late() } : null);
      } else if (this.exKind) { this.body.setExercise?.(null); this.exKind = null; this.exT = 0; }
      return;
    }
    this.exT += dt;
    const which = this.testRoutine ?? ROUTINES[Math.floor(this.exT / EXERCISE.routineSeconds) % ROUTINES.length].kind;
    // (a new routine: the last one eased out first, then this one eased in from the start of its loop)
    if (which !== this.exKind && this.exWeight > 0 && this.exKind) this.exWeight = Math.max(0, this.exWeight - dt / (EXERCISE.changeSeconds / 2));
    else {
      if (which !== this.exKind) { this.exKind = which; this.exPhase = 0; }
      this.exWeight = Math.min(1, this.exWeight + dt / (EXERCISE.changeSeconds / 2));
    }
    const kind = this.exKind ?? which;
    this.exPhase += dt / this.loopOf(kind);
    if (this.testHold !== null) this.exPhase = this.testHold;
    const r = ROUTINES.find((x) => x.kind === kind) ?? ROUTINES[0];
    mb.workload = this.late() ? r.workLate : r.work;
    // (looking ahead, level, not down at the mat)
    this.look(null, this.vz.copy(this.eyeAt).addScaledVector(this.F, 3));
    this.body.setExercise?.({ kind, phase: this.exPhase % 1, weight: smooth(this.exWeight), late: this.late() });
  }

  /** From 28 weeks pregnant: gentler. */
  private late(): boolean { return this.hooks.weeks() >= 28; }

  /** A routine's loop, seconds. */
  private loopOf(kind: ExerciseKind): number {
    const r = ROUTINES.find((x) => x.kind === kind) ?? ROUTINES[0];
    return this.late() ? r.loopLate : r.loop;
  }

  // ---- BELT AND GUNS OFF FOR THE NIGHT (step 6) ------------------------------------------------------------------------

  /** Their belt and guns are off (on their nightstand): their mind's body tells their mind (main.ts `wearing`). Kept for
   *  each character while the game runs (one HomeLife each, through a swap). */
  beltOff = false;
  /** The nightstand their belt lies on (null: worn, or not laid anywhere yet). */
  get beltStand(): SmartObject | null { return this.bundleOn; }
  /** What was shown of the gear before it came off (an outfit with no pouches keeps them hidden when it goes back on). */
  private readonly gearWas = new Map<THREE.Object3D, boolean>();
  /** The belt coiled with the guns on it: in a hand, on a nightstand, or not made. */
  private bundle: Prop | null = null;
  private bundleOn: SmartObject | null = null;
  /** The act under way: off or on, its seconds, the hand with the bundle, the nightstand, the buckle (world). */
  private gearAct: { kind: 'gearOff' | 'gearOn'; t: number; held: Held | null; stand: SmartObject; buckle: THREE.Vector3; done: boolean } | null = null;
  /** After it is on: both hands at the buckle a moment more (doing it up), seconds left. */
  private buckleTail = 0;
  private readonly gk0 = new THREE.Vector3();
  private readonly gk1 = new THREE.Vector3();
  private readonly gkM = new THREE.Matrix4();
  private readonly gkPose = new THREE.Matrix4();

  /**
   * THEIR BELT AND GUNS OFF BEFORE BED, ON AGAIN AFTER (mind/activities.ts `gearSteps`: a work step with `act` 'gearOff'
   * or 'gearOn', at their own nightstand). OFF: both hands to the buckle, the belt and holstered guns gathered (the gear
   * on her hidden, a coiled belt with the guns on it in her right hand), carried down onto the nightstand's top and let
   * go: `beltOff`, and the mind's step ends. ON: the reverse, her right hand down to the bundle, up to her front, the
   * gear on her again and both hands at the buckle a moment.
   */
  private stepGear(dt: number, hands: HeroineHands): void {
    const step = this.hooks.mind.step;
    const want = step?.kind === 'work' && (step.act === 'gearOff' || step.act === 'gearOn') ? step.act : null;
    let a = this.gearAct;
    // (the step over, or another, before it was done: what is in hand is put back on her (never left floating), the
    //  hands let go)
    if (a && a.kind !== want) {
      if (a.held) {
        if (a.held.attached) { this.detach(a.held, null); this.beltOff = false; this.dropBundle(); this.setGear(true); }
        this.letGo(a.held, hands);
      }
      if (!a.done) this.buckleHands(hands, null);
      this.gearAct = a = null;
    }
    // (the gear hidden while it is off, or in her hand on its way: every frame, so a body made again, an outfit changed,
    //  a gun drawn and put back are hidden too)
    this.setGear(!this.beltOff && !(a?.kind === 'gearOff' && a.held));
    if (this.buckleTail > 0) {
      this.buckleTail -= dt;
      if (this.buckleTail <= 0) this.buckleHands(hands, null);
    }
    if (!want) return;
    if (!a) {
      const stand = this.nearest('nightstand');
      if (!stand) return;
      a = this.gearAct = { kind: want, t: 0, held: null, stand, buckle: this.buckleAt(new THREE.Vector3()), done: (want === 'gearOff') === this.beltOff };
      // (already so: nothing to do, the mind's step ends at once)
    }
    if (a.done) return;
    // (taking it off: her guns into their holsters first, the buckle after: main.ts holsters a gun in her hand)
    if (a.kind === 'gearOff' && !a.held && (hands.hasGun('left') || hands.hasGun('right'))) { a.t = 0; return; }
    a.t += dt;
    if (a.kind === 'gearOff') {
      if (a.t < GEAR.buckle) { this.buckleHands(hands, a.buckle); this.look(null, a.buckle); return; }
      if (!a.held) {
        // (gathered: the gear off her, the bundle in her right hand in front of the buckle)
        this.buckleHands(hands, null);
        const b = this.makeBundle(hands);
        a.held = new Held(b, 'right');
        this.gk0.copy(a.buckle).addScaledVector(this.F, 0.08 + this.bellyMore(hands) * 0.5).addScaledVector(UP, -0.02);
        this.poseOf(this.gkPose, this.gk0, UP, this.F);
        this.gripIn(a.held, hands, this.gkPose);
        this.attach(a.held, hands);
        this.setGear(false);
      }
      // (down onto the nightstand's top, let go just over it, then set on it)
      this.standPose(this.gkPose, a.stand);
      const k = smooth((a.t - GEAR.buckle) / GEAR.carry);
      this.gkM.copy(this.gkPose);
      this.gkM.elements[13] += PLACE_OVER + 0.25 * (1 - k);
      this.drive(a.held, hands, this.gkM, dt, EAT.settle, true);
      this.look(a.held.prop.object);
      a.held.prop.object.getWorldPosition(this.gk1);
      this.gk0.setFromMatrixPosition(this.gkPose);
      if (a.t >= GEAR.buckle + GEAR.carry + GEAR.placeMost || (k >= 1 && this.gk1.distanceTo(this.gk0) < PLACE_OVER + 0.03)) {
        this.detach(a.held, this.hooks.scene, this.gkPose);
        this.letGo(a.held, hands);
        this.bundleOn = a.stand;
        // (off: only now is the mind told, and its step ends)
        this.beltOff = true;
        a.held = null;
        a.done = true;
      }
      return;
    }
    // ON: the bundle where it lies (made on this nightstand if it is not on it: a night in the other bed)
    if (!this.bundle || this.bundleOn !== a.stand && !a.held) {
      this.dropBundle();
      const b = this.makeBundle(hands);
      this.standPose(this.gkPose, a.stand);
      this.hooks.scene.add(b.object);
      b.object.matrixAutoUpdate = false;
      b.object.matrix.copy(this.gkPose);
      b.object.updateMatrixWorld(true);
      this.bundleOn = a.stand;
    }
    const b = this.bundle!;
    if (!a.held) {
      a.held = new Held(b, 'right');
      b.object.updateWorldMatrix(true, false);
      this.gkPose.copy(b.object.matrixWorld);
      this.gripIn(a.held, hands, this.gkPose);
    }
    const h = a.held;
    if (a.t < GEAR.reachIn) {
      // (her hand down to it where it lies, bending to it)
      b.object.updateWorldMatrix(true, false);
      this.gkPose.copy(b.object.matrixWorld);
      this.drive(h, hands, this.gkPose, dt, EAT.settle, true);
      this.look(b.object);
      return;
    }
    if (!h.attached) { this.attach(h, hands); this.bundleOn = null; }
    if (a.t < GEAR.reachIn + GEAR.bring) {
      // (up to her front, at her belt)
      this.gk0.copy(a.buckle).addScaledVector(this.F, 0.1 + this.bellyMore(hands) * 0.5);
      this.poseOf(this.gkPose, this.gk0, UP, this.F);
      this.drive(h, hands, this.gkPose, dt, EAT.settle, false);
      this.look(b.object);
      return;
    }
    // (on her again; both hands at the buckle a moment, doing it up)
    this.detach(h, null);
    this.letGo(h, hands);
    this.dropBundle();
    this.beltOff = false;
    this.setGear(true);
    a.held = null;
    a.done = true;
    this.buckleTail = GEAR.buckleUp;
    this.buckleHands(hands, a.buckle);
  }

  /** The bundle's pose on a nightstand's top: in its middle, a little toward its front, lying flat, its far side away. */
  private standPose(out: THREE.Matrix4, stand: SmartObject): THREE.Matrix4 {
    const fx = Math.sin(stand.facing), fz = Math.cos(stand.facing);
    this.gk0.set(stand.at.x + fx * 0.03, NIGHTSTAND.top, stand.at.z + fz * 0.03);
    this.gk1.set(-fx, 0, -fz);
    return this.poseOf(out, this.gk0, UP, this.gk1);
  }

  /** The nearest thing of a type to them. */
  private nearest(type: SmartObject['type']): SmartObject | null {
    const at = this.body.root.position;
    let best: SmartObject | null = null, bestD = Infinity;
    for (const o of this.hooks.layout.objects) {
      if (o.type !== type) continue;
      const d = Math.hypot(o.at.x - at.x, o.at.z - at.z);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  /**
   * THE BELT'S BUCKLE NOW (world): the middle of the front of her belt, measured off the belt itself (its points in front
   * of her and within 4 cm of her middle, skinned as she stands), a little in front of it. Without a belt, in front of her
   * hips.
   */
  private buckleAt(out: THREE.Vector3): THREE.Vector3 {
    const belt = this.body.gear?.meshes[0] as THREE.SkinnedMesh | undefined;
    const hips = this.body.hipsAt?.(this.gk1) ?? this.gk1.copy(this.body.root.position).setY(this.body.root.position.y + 0.95);
    out.copy(hips).addScaledVector(this.F, 0.17).addScaledVector(UP, 0.05);
    if (!belt || !(belt as THREE.SkinnedMesh).isSkinnedMesh) return out;
    const pos = belt.geometry.getAttribute('position');
    const v = new THREE.Vector3(), sum = new THREE.Vector3();
    let n = 0, ahead = 0;
    belt.updateMatrixWorld(true);
    for (let i = 0; i < pos.count; i += 2) {
      belt.getVertexPosition(i, v).applyMatrix4(belt.matrixWorld);
      this.gk0.copy(v).sub(hips);
      const f = this.gk0.dot(this.F), side = this.gk0.dot(this.L);
      if (f <= 0.03 || Math.abs(side) > 0.04 || this.gk0.y < -0.2) continue;
      sum.add(v); n++; ahead = Math.max(ahead, f);
    }
    if (n === 0) return out;
    out.copy(sum.multiplyScalar(1 / n));
    // (on its front face: as far out as its points reach, and a hand's breadth of room for the palm)
    this.gk0.copy(out).sub(hips);
    return out.addScaledVector(this.F, ahead - this.gk0.dot(this.F) + 0.008);
  }

  /** Both hands flat on the front of the belt either side of the buckle (null: let go). */
  private buckleHands(hands: HeroineHands, at: THREE.Vector3 | null): void {
    for (const hand of ['left', 'right'] as const) {
      if (!at || !hands.flatPose) { if (this.buckling[handIndex(hand)]) { hands.reach(hand, null); this.buckling[handIndex(hand)] = false; } continue; }
      if (hands.hasGun(hand)) continue;
      const s = hand === 'left' ? 1 : -1;
      this.gk0.copy(at).addScaledVector(this.L, s * 0.055);
      this.gk1.copy(this.L).multiplyScalar(-s).addScaledVector(UP, -0.5);   // (fingers in toward the buckle and down)
      this.vx.copy(this.F).negate();                                           // (her palms facing into her)
      hands.flatPose(hand, this.gk0, this.vx, this.gk1, this.gkM);
      if (!this.buckling[handIndex(hand)]) { hands.reach(hand, this.gkM, undefined, true); this.buckling[handIndex(hand)] = true; }
      else hands.moveReach(hand, this.gkM);
    }
  }
  private readonly buckling: [boolean, boolean] = [false, false];

  /**
   * THE GEAR SHOWN ON HER, OR NOT: her belt, holsters, pouches and their clips (beltGear.ts `meshes`; a painted shirt's
   * hem band in the belt's own mesh stays), and the guns in their holsters. What was hidden by the outfit stays hidden.
   */
  private setGear(shown: boolean): void {
    const g = this.body.gear, hands = this.body.hands;
    if (!g) return;
    const hem = g.hem?.material ?? null;
    for (const m of g.meshes) {
      if (!this.gearWas.has(m)) { if (shown) continue; this.gearWas.set(m, m.visible); }
      const mesh = m as THREE.Mesh;
      if (hem && Array.isArray(mesh.material)) {
        // (the belt and the shirt's hem band are one mesh: only the belt's own material is hidden)
        for (const mat of mesh.material) if (mat !== hem) mat.visible = shown;
      } else m.visible = shown ? this.gearWas.get(m)! : false;
    }
    if (shown) this.gearWas.clear();
    if (!hands) return;
    for (const hand of ['left', 'right'] as const) {
      const holster = hands.holster(hand);
      const gun = hands.gun(hand);
      if (!holster) continue;
      if (!shown) { if (gun.parent === holster.bone) gun.visible = false; else if (!gun.visible && gun.parent !== holster.bone) gun.visible = true; }
      else if (gun.parent === holster.bone && !gun.visible && this.gunsHidden) gun.visible = true;
    }
    this.gunsHidden = !shown;
  }
  private gunsHidden = false;

  /** THE BUNDLE: her belt coiled, with her holstered guns laid on it (copies: the guns themselves stay in her holsters). */
  private makeBundle(hands: HeroineHands): Prop {
    this.dropBundle();
    const group = new THREE.Group();
    group.name = 'belt and guns';
    const coilMat = new THREE.MeshStandardMaterial({ color: this.beltColour(), roughness: 0.7, metalness: 0.05 });
    const coilGeo = new THREE.TorusGeometry(0.075, 0.016, 8, 28);
    const coil = new THREE.Mesh(coilGeo, coilMat);
    coil.rotation.x = Math.PI / 2;
    coil.scale.set(1, 1, 0.55);
    coil.position.y = 0.009;
    coil.castShadow = true;
    group.add(coil);
    // (the guns that were in her holsters, laid flat across it side by side, barrels away)
    let k = 0;
    for (const hand of ['left', 'right'] as const) {
      const holster = hands.holster(hand);
      const gun = hands.gun(hand);
      if (!holster || gun.parent !== holster.bone) continue;
      const copy = gun.clone(true);
      gun.updateWorldMatrix(true, true);
      this.gkM.copy(gun.matrixWorld);
      this.gkM.decompose(this.gk0, this.gQ, this.gS);
      // (a gun in its holster is placed by its matrix alone: its copy is placed by its position, turn and size again)
      copy.matrixAutoUpdate = true;
      copy.position.set(0, 0, 0); copy.quaternion.identity(); copy.scale.copy(this.gS);
      copy.visible = true;
      copy.traverse((o) => { o.visible = true; });
      layFlat(copy);
      const box = new THREE.Box3().setFromObject(copy);
      const c = box.getCenter(this.gk0);
      copy.position.set(-c.x + (k === 0 ? -0.035 : 0.035), 0.018 - box.min.y, -c.z);
      group.add(copy);
      k++;
    }
    const top = new THREE.Box3().setFromObject(group).max.y;
    const prop: Prop = {
      id: 'gear', object: group, use: 'bite',
      grip: { at: new THREE.Vector3(0, top - 0.012, 0), axis: new THREE.Vector3(1, 0, 0), radius: 0.012, shape: { kind: 'box', centre: [0, top / 2, 0], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], half: [0.095, top / 2, 0.09] } },
      bite: new THREE.Vector3(), tilt: [0, 0], wide: 0.1,
      eaten: () => {},
      dispose: () => { coilGeo.dispose(); coilMat.dispose(); },
    };
    this.bundle = prop;
    return prop;
  }

  /** The bundle gone (its copies of the guns share the guns' own geometry: only the coil is let go of). */
  private dropBundle(): void {
    if (!this.bundle) return;
    this.bundle.object.removeFromParent();
    this.bundle.dispose();
    this.bundle = null;
    this.bundleOn = null;
  }

  /** The belt's colour (its points' own colours, or its material's). */
  private beltColour(): number {
    const belt = this.body.gear?.meshes[0] as THREE.Mesh | undefined;
    const col = belt?.geometry.getAttribute('color');
    if (col && col.count > 0) {
      let r = 0, g = 0, b = 0;
      const n = Math.min(col.count, 400);
      for (let i = 0; i < n; i++) { r += col.getX(i); g += col.getY(i); b += col.getZ(i); }
      return new THREE.Color(r / n, g / n, b / n).getHex();
    }
    const m = belt && (Array.isArray(belt.material) ? belt.material[0] : belt.material) as THREE.MeshStandardMaterial | undefined;
    return m?.color ? m.color.getHex() : 0x2b2522;
  }

  // ---- A SHOWER (step 5) -------------------------------------------------------------------------------------------------

  /** The water from the shower's head, falling streaks (made once, shown while it runs). */
  private water: THREE.LineSegments | null = null;
  private drops: Float32Array | null = null;
  /** The shower now, the seconds under it, the washing spot, when they next look up into the water. */
  private wash: { shower: SmartObject; t: number; spot: WashSpot | null; spotT: number; spotFor: number; lookUpAt: number; last: WashKind | null } | null = null;
  private skinBuf: Float32Array | null = null;
  private readonly wv0 = new THREE.Vector3();
  private readonly wv1 = new THREE.Vector3();
  private readonly wv2 = new THREE.Vector3();
  private readonly wHead = new THREE.Vector3();
  private readonly wM = new THREE.Matrix4();

  /**
   * IN THE SHOWER, WHILE THEIR MIND HAS THEM SHOWER (activities.ts `shower`: a work step with `act` 'shower'): the water
   * running from its head onto them (each streak stops where it meets their head or shoulders), their skin soaked (it
   * stays wet two minutes after and dries over 30 s: skinShine.ts), and washing: hands in their hair, over their face,
   * circling on their belly, down each arm, a few seconds each, now and then looking up into the water. Clothes stay on.
   */
  private stepShower(dt: number, hands: HeroineHands): void {
    const step = this.hooks.mind.step;
    const on = step?.kind === 'work' && step.act === 'shower';
    if (!on) {
      if (this.wash) { this.washHands(hands, null); this.wash = null; }
      if (this.water) this.water.visible = false;
      return;
    }
    let w = this.wash;
    if (!w) {
      const shower = this.nearest('shower');
      if (!shower) return;
      w = this.wash = { shower, t: 0, spot: null, spotT: 0, spotFor: 0, lookUpAt: between(SHOWER.lookUpEvery), last: null };
    }
    w.t += dt;
    this.body.soakSkin?.();
    this.stepWater(dt, w.shower);
    // (a new washing spot every few seconds, never the same twice running; a hand going on to it glides there from
    //  where it is, one not in it goes back to her own pose)
    w.spotT += dt;
    if (!w.spot || w.spotT >= w.spotFor) {
      const kind = pickWash(w.last);
      w.spot = this.washSpot(kind, hands);
      w.last = kind; w.spotT = 0; w.spotFor = between(SHOWER.spotSeconds);
      for (const hand of ['left', 'right'] as const) {
        const i = handIndex(hand);
        if (this.washing[i] && !w.spot.hands.includes(hand)) { hands.reach(hand, null); hands.hold(hand, null); }
        this.washing[i] = false;
      }
    }
    this.washHands(hands, w.spot, w.t);
    // (where they look: up into the water now and then, else at what they wash)
    if (w.t >= w.lookUpAt && w.t < w.lookUpAt + SHOWER.lookUpFor && w.spot.kind !== 'face') {
      this.look(null, this.wv0.copy(this.eyeAt).addScaledVector(this.F, 0.5).addScaledVector(UP, 1.2));
    } else {
      if (w.t >= w.lookUpAt + SHOWER.lookUpFor) w.lookUpAt = w.t + between(SHOWER.lookUpEvery);
      if (w.spot.kind === 'hair' || w.spot.kind === 'face') this.look(null, this.wv0.copy(this.eyeAt).addScaledVector(this.F, 2).addScaledVector(UP, w.spot.kind === 'hair' ? 0.4 : 0));
      else this.look(null, w.spot.at[0]);
    }
  }

  /** The streaks falling from the head, each a little apart, starting again where it meets them or the tray. */
  private stepWater(dt: number, shower: SmartObject): void {
    const n = SHOWER.drops;
    if (!this.water) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.55, depthWrite: false });
      this.water = new THREE.LineSegments(geo, mat);
      this.water.frustumCulled = false;
      this.water.name = 'shower water';
      this.drops = new Float32Array(n * 5);   // x, y, z, its speed, how far it spreads a metre fallen (signed per axis below)
      for (let i = 0; i < n; i++) this.respawnDrop(i, shower, Math.random());
    }
    if (!this.water.parent) this.hooks.scene.add(this.water);
    this.water.visible = true;
    const d = this.drops!, pos = this.water.geometry.getAttribute('position') as THREE.BufferAttribute;
    const head = this.showerHead(shower, this.wHead);
    // (where they are: their head's middle and top, their shoulders' height, their middle)
    this.wv1.copy(this.eyeAt).addScaledVector(this.F, -0.075);
    const headTop = this.eyeAt.y + 0.1;
    const shoulders = this.body.neck ? this.body.neck(this.wv2).y - 0.02 : this.eyeAt.y - 0.2;
    const mx = this.body.root.position.x, mz = this.body.root.position.z;
    for (let i = 0; i < n; i++) {
      const o = i * 5;
      const fall = d[o + 3] * dt;
      // (spreading out from the head as it falls)
      const sx = d[o] - head.x, sz = d[o + 2] - head.z, r = Math.hypot(sx, sz) || 1e-4;
      d[o] += (sx / r) * fall * d[o + 4];
      d[o + 2] += (sz / r) * fall * d[o + 4];
      d[o + 1] -= fall;
      const onHead = Math.hypot(d[o] - this.wv1.x, d[o + 2] - this.wv1.z) < 0.1;
      const onShoulders = Math.hypot(d[o] - mx, d[o + 2] - mz) < 0.21;
      const stop = onHead ? headTop : onShoulders ? shoulders : 0.065;
      // (past where it stops: again from the head, as far down as it went past (so at any frame rate the streaks stay
      //  spread along the fall, never all back at the head together))
      if (d[o + 1] - SHOWER.streak < stop) {
        const past = stop - (d[o + 1] - SHOWER.streak), span = Math.max(0.2, head.y - stop);
        this.respawnDrop(i, shower, 0);
        d[o + 1] -= past % span;
      }
      pos.setXYZ(i * 2, d[o], d[o + 1], d[o + 2]);
      pos.setXYZ(i * 2 + 1, d[o], Math.max(stop, d[o + 1] - SHOWER.streak), d[o + 2]);
    }
    pos.needsUpdate = true;
  }

  /** A streak starting again at the head (`down`: already this share of the way down, so the first ones are spread). */
  private respawnDrop(i: number, shower: SmartObject, down: number): void {
    const d = this.drops!, o = i * 5;
    const head = this.showerHead(shower, this.wv0);
    const a = Math.random() * Math.PI * 2, r = SHOWER.headRadius * Math.sqrt(Math.random());
    d[o] = head.x + Math.cos(a) * r;
    d[o + 1] = head.y - down * (head.y - 0.1);
    d[o + 2] = head.z + Math.sin(a) * r;
    d[o + 3] = between(SHOWER.fall);
    d[o + 4] = SHOWER.spread * (0.5 + Math.random());
  }

  /** The shower's head (homeScene.ts draws it so: SHOWER_HEAD_OUT from its back wall, at SHOWER_HEAD_Y). */
  private showerHead(shower: SmartObject, out: THREE.Vector3): THREE.Vector3 {
    const fx = Math.sin(shower.facing), fz = Math.cos(shower.facing);
    const back = -shower.size.d / 2 + SHOWER_HEAD_OUT;
    return out.set(shower.at.x + fx * back, SHOWER_HEAD_Y - 0.03, shower.at.z + fz * back);
  }

  /**
   * WHERE A WASHING SPOT LIES ON THEM NOW: for each hand, the place on their skin (measured: the furthest of their skin
   * points out along the way from a middle inside them, within a palm's reach of that line, so a flat palm laid there
   * never goes into them), which way it faces, and how the hand moves on it.
   */
  private washSpot(kind: WashKind, hands: HeroineHands): WashSpot {
    const head = this.wv0.copy(this.eyeAt).addScaledVector(this.F, -0.075).addScaledVector(UP, 0.01);
    const spot: WashSpot = { kind, hands: [], at: [], out: [], fingers: [], move: [], size: 0, circle: false };
    const add = (hand: Hand, from: THREE.Vector3, out: THREE.Vector3, reach: number, pad: number, fingers: THREE.Vector3, move: THREE.Vector3): void => {
      if (hands.hasGun(hand)) return;
      out.normalize();
      const at = this.surface(from, out, reach, new THREE.Vector3()).addScaledVector(out, pad);
      spot.hands.push(hand); spot.at.push(at); spot.out.push(out.clone()); spot.fingers.push(fingers.clone().normalize()); spot.move.push(move.clone().normalize());
    };
    const hips = this.body.hipsAt?.(new THREE.Vector3()) ?? new THREE.Vector3().copy(this.eyeAt).addScaledVector(UP, -0.7);
    switch (kind) {
      case 'hair':
        // (both hands on the sides of the top of their head, fingers back over it; through their hair, 2 cm off the skin)
        for (const s of [1, -1]) add(s > 0 ? 'left' : 'right', head, this.wv1.copy(UP).multiplyScalar(0.75).addScaledVector(this.L, s * 0.6).addScaledVector(this.F, -0.15), 0.04, 0.022, this.wv2.copy(this.F).multiplyScalar(-0.6).addScaledVector(UP, 0.4), this.F);
        spot.size = 0.025; spot.circle = true;
        break;
      case 'face':
        // (both palms over their face, fingers up, wiping down and up; laid in front of the nose's tip)
        // (the palms' middles at her nose and mouth, so her fingers lie over her eyes and the heels of her hands by her chin)
        for (const s of [1, -1]) add(s > 0 ? 'left' : 'right', this.wv1.copy(head).addScaledVector(this.L, s * 0.035).addScaledVector(UP, -0.05), this.wv2.copy(this.F), 0.05, 0.01, UP, UP);
        spot.size = 0.03;
        break;
      case 'belly': {
        // (both palms circling on their belly, either side of its middle, fingers in and down. A big belly's front at her
        //  navel is out of her arms' reach (at 200 % her hands stopped on its top, fingers curled): higher up it and on
        //  its upper face as it grows)
        const big = Math.max(0, Math.min(1, (hands.bellyAhead() - 0.2) / 0.12));
        for (const s of [1, -1]) add(s > 0 ? 'left' : 'right', this.wv1.copy(hips).addScaledVector(UP, 0.1 + 0.14 * big).addScaledVector(this.L, s * 0.07), this.wv2.copy(this.F).addScaledVector(UP, 0.45 * big), 0.045, 0.006, this.vy.copy(this.L).multiplyScalar(-s).addScaledVector(UP, -0.4), this.L);
        spot.size = 0.03; spot.circle = true;
        break;
      }
      case 'neck': {
        // (both hands round the back of their neck, either side, fingers in toward its middle, rubbing up and down)
        const neck = this.body.neck ? this.body.neck(new THREE.Vector3()) : new THREE.Vector3().copy(head).addScaledVector(UP, -0.12);
        neck.addScaledVector(UP, 0.03);
        for (const s of [1, -1]) add(s > 0 ? 'left' : 'right', neck, this.wv2.copy(this.F).multiplyScalar(-1).addScaledVector(this.L, s * 0.7), 0.03, 0.008, this.vy.copy(this.L).multiplyScalar(-s).addScaledVector(this.F, -0.4), UP);
        spot.size = 0.02;
        break;
      }
    }
    return spot;
  }

  /**
   * THE SKIN OUT ALONG A LINE (world): of their skin points within `reach` of the line from `from` along `out`, the one
   * furthest along it; the point on the line that far out (no skin there: 12 cm out).
   */
  private surface(from: THREE.Vector3, out: THREE.Vector3, reach: number, to: THREE.Vector3): THREE.Vector3 {
    let most = -Infinity;
    if (this.body.skinPoints) {
      const count = this.body.skinPoints(this.skinBuf ?? new Float32Array(3), 0);
      const every = 2;
      const need = Math.ceil(count / every) * 3 + 3;
      if (!this.skinBuf || this.skinBuf.length < need) this.skinBuf = new Float32Array(need);
      // (her hands' own skin left out: a hand already near the spot would otherwise count as the skin there)
      const n = this.body.skinPoints(this.skinBuf, every, true);
      const p = this.skinBuf, r2 = reach * reach;
      for (let i = 0; i < n; i++) {
        const x = p[i * 3] - from.x, y = p[i * 3 + 1] - from.y, z = p[i * 3 + 2] - from.z;
        const along = x * out.x + y * out.y + z * out.z;
        // (out to 70 cm: a 200 % belly's front stands 40 cm and more in front of her pelvis)
        if (along <= 0 || along > 0.7) continue;
        if (x * x + y * y + z * z - along * along < r2 && along > most) most = along;
      }
    }
    return to.copy(from).addScaledVector(out, Number.isFinite(most) ? most : 0.12);
  }

  /** The washing hands on their spot (moving on it as `t` goes on), or let go (null). */
  private washHands(hands: HeroineHands, spot: WashSpot | null, t = 0): void {
    if (!spot || !hands.flatPose) {
      for (const i of [0, 1] as const) if (this.washing[i]) { const h: Hand = i === 0 ? 'left' : 'right'; hands.reach(h, null); hands.hold(h, null); this.washing[i] = false; }
      return;
    }
    const w = Math.PI * 2 * SHOWER.circleHz * t;
    spot.hands.forEach((hand, k) => {
      const phase = w + k * Math.PI;   // (the two hands opposite each other)
      const at = this.wv0.copy(spot.at[k]);
      if (spot.circle) {
        // (round in the plane of the skin there: along `move`, and across it)
        this.wv1.crossVectors(spot.out[k], spot.move[k]).normalize();
        at.addScaledVector(spot.move[k], Math.cos(phase) * spot.size).addScaledVector(this.wv1, Math.sin(phase) * spot.size);
      } else at.addScaledVector(spot.move[k], Math.sin(phase * 0.7) * spot.size);
      this.wv2.copy(spot.out[k]).negate();
      hands.flatPose!(hand, at, this.wv2, spot.fingers[k], this.wM);
      const i = handIndex(hand);
      if (!this.washing[i]) { hands.reach(hand, this.wM, undefined, true); this.washing[i] = true; }
      else hands.moveReach(hand, this.wM);
      // (her fingers laid on the skin there, not curled into a fist: they close onto a thin slab lying along the skin's
      //  plane under her palm, and so stay straight on it. Holding it also keeps the hand on its job: her elbow keeps
      //  clear of her belly instead of the hand being pushed off it (armClear.ts))
      hands.hold(hand, slabUnder(at, spot.out[k], spot.move[k], WASH_PAD_GAP), true);
      hands.wrapThumb?.(hand, false);
    });
  }
  private readonly washing: [boolean, boolean] = [false, false];


  // ---- FOR THE TESTS ---------------------------------------------------------------------------------------------------

  /**
   * What the duvet needs of them: their skin, their neck, and their SHOES (pieces of their outfit, not skin: their toes
   * came through the foot of it): a lump round each ankle and over each toe, as high as a sneaker stands over them.
   */
  private coverBody(): CoverBody {
    return {
      skinPoints: this.body.skinPoints?.bind(this.body),
      skinSample: this.body.skinSample?.bind(this.body),
      neck: (o) => this.body.neck!(o),
      // HER SHOES ALONG HER FEET (Joshua, 2026-12-12, of her lying under the duvet at 200 %: her sneakers' toes stood
      // up through it, lying on her back): a chain of round lumps from her heel to just past the ball of her foot
      // (COVER_SHOE), each as high over its middle as a sneaker stands round its foot, so a foot pointing up lifts the
      // duvet over its toe. (They were two lumps straight up from her ankle and toe bones, as for a foot standing flat.)
      shoes: () => {
        const j = this.body.jointsNow?.();
        if (!j) return [];
        const out: [number, number, number, number][] = [];
        for (const [ankle, toe] of [['ankleL', 'toeL'], ['ankleR', 'toeR']] as const) {
          const a = j[ankle], t = j[toe];
          if (!a || !t) continue;
          const dx = t[0] - a[0], dy = t[1] - a[1], dz = t[2] - a[2], len = Math.hypot(dx, dy, dz) || 1;
          for (const share of COVER_SHOE.along) {
            // (share of the way from her ankle to the ball of her foot: under 0 behind her ankle, over 1 past it)
            const x = a[0] + dx * share, y = a[1] + dy * share, z = a[2] + dz * share;
            const r = COVER_SHOE.radius + (share > 1 ? (share - 1) * len * -0.25 : 0);
            out.push([x, y + r, z, r]);
          }
        }
        return out;
      },
    };
  }

  /** MEASURED, for the tests: their skin under the duvet against it (homeCover.ts `measureAll`). */
  private coverGaps(): { gapMm: number | null; through: number; under: number; at: { across: number; fromHead: number; y: number } | null } {
    if (!this.cover || !this.body.skinPoints || !this.body.neck) return { gapMm: null, through: 0, under: 0, at: null };
    const m = this.cover.measureAll(this.coverBody());
    return { gapMm: Number.isFinite(m.least) ? +(m.least * 1000).toFixed(1) : null, through: m.through, under: m.under, at: m.at };
  }

  /**
   * MEASURED, for the tests: each washing hand's palm (its middle, where flatPose lays it) against their skin: how far
   * it is from the nearest of their skin points (mm), and from where it was asked to be (mm).
   */
  private washGaps(): { palmMm: number[]; offMm: number[] } {
    const spot = this.wash?.spot, hands = this.body.hands;
    if (!spot || !hands || !this.body.skinPoints || !this.skinBuf) return { palmMm: [], offMm: [] };
    const n = this.body.skinPoints(this.skinBuf, 2, true), p = this.skinBuf;
    const palmMm: number[] = [], offMm: number[] = [];
    const v = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), at = new THREE.Vector3();
    spot.hands.forEach((hand, k) => {
      // (the palm's middle now: the hand bone where flatPose would put it for the asked spot, moved as the bone really is)
      hands.flatPose!(hand, spot.at[k], v.copy(spot.out[k]).negate(), spot.fingers[k], m);
      m.decompose(at, q, s);
      const bone = hands.handBone(hand);
      bone.updateWorldMatrix(true, false);
      const now = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
      const palm = new THREE.Vector3().copy(spot.at[k]).add(now).sub(at);
      let best = Infinity;
      for (let i = 0; i < n; i++) {
        const dx = p[i * 3] - palm.x, dy = p[i * 3 + 1] - palm.y, dz = p[i * 3 + 2] - palm.z;
        best = Math.min(best, dx * dx + dy * dy + dz * dz);
      }
      palmMm.push(+(Math.sqrt(best) * 1000).toFixed(1));
      offMm.push(+(now.distanceTo(at) * 1000).toFixed(1));
    });
    return { palmMm, offMm };
  }

  /**
   * What is going on, and MEASURED: the props in her hands against her face (`face`: how far in front of it the nearest
   * of their points is, mm; negative inside it) and her belly (`belly`: her hands' and wrists' nearest to its egg, mm).
   */
  info(): unknown {
    const a = this.eat, hands = this.body.hands;
    let face = Infinity, belly = Infinity, tested = 0, onFace = 0;
    const v = new THREE.Vector3();
    if (a && this.body.faceGap) {
      for (const p of [a.prop, a.fork]) {
        if (!p || !p.object.parent) continue;
        p.object.updateWorldMatrix(true, true);
        p.object.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh || !mesh.visible) return;
          const pos = mesh.geometry.getAttribute('position');
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
            const g = this.body.faceGap!(v);
            tested++;
            if (Number.isFinite(g)) { face = Math.min(face, g); onFace++; }
          }
        });
      }
    }
    if (hands && this.body.bellyGap) {
      for (const hand of (a ? a.held.filter((h) => h.started).map((h) => h.hand) : [])) {
        hands.handBone(hand).getWorldPosition(v);
        const g = this.body.bellyGap(v);
        if (Number.isFinite(g)) belly = Math.min(belly, g);
      }
    }
    // (the bite point now, against her lips)
    let lipsMm: number | null = null;
    const mover = a ? (a.fork ?? a.prop) : null;
    if (mover && mover.object.parent) {
      mover.object.updateWorldMatrix(true, false);
      v.copy(mover.bite).applyMatrix4(mover.object.matrixWorld);
      lipsMm = +(v.distanceTo(this.lips) * 1000).toFixed(1);
    }
    // (where the hand holding it was sent, and where it really is: how far short it fell)
    let shortMm: number | null = null;
    const moverHeld = a?.held.find((h) => h.prop === mover);
    if (moverHeld && hands) {
      hands.handBone(moverHeld.hand).getWorldPosition(v);
      shortMm = +(v.distanceTo(this.dHand.decompose(this.dAt, this.dQ, this.dS) && this.dAt) * 1000).toFixed(1);
    }
    return {
      lipsMm, shortMm, tested, onFace, phase: a?.phase ?? null, item: a?.item ?? null, bites: a?.bites ?? 0, cycle: a ? +a.cyc.toFixed(2) : 0, u: +this.lastU.toFixed(2),
      faceMm: Number.isFinite(face) ? +(face * 1000).toFixed(1) : null, bellyMm: Number.isFinite(belly) ? +(belly * 1000).toFixed(1) : null,
      leftovers: this.leftovers?.props.map((p) => p.id) ?? [],
      cover: this.cover && this.cover.group.visible ? { drawn: +this.cover.drawn.toFixed(2), ...this.coverGaps() } : null,
      exercise: this.exKind ? { kind: this.exKind, phase: +(this.exPhase % 1).toFixed(2), weight: +this.exWeight.toFixed(2), work: this.hooks.mb.workload } : null,
      gear: { off: this.beltOff, act: this.gearAct ? { kind: this.gearAct.kind, t: +this.gearAct.t.toFixed(2), done: this.gearAct.done, inHand: !!this.gearAct.held?.attached } : null, on: this.bundleOn?.id ?? null, bundle: this.bundle ? this.bundle.object.getWorldPosition(v).toArray().map((x) => +x.toFixed(3)) : null },
      shower: this.wash ? { t: +this.wash.t.toFixed(1), spot: this.wash.spot?.kind ?? null, hands: this.wash.spot?.hands ?? [], water: !!this.water?.visible, ...this.washGaps() } : null,
    };
  }
}

/**
 * GAME TUNING: a big belly lying on its side. Measured every `every` seconds from every `sampleEvery`th point of her skin;
 * it may sink `sink` into what she lies on (metres); her belly's reach ahead (metres) from `from`, fully from `full`.
 */
/**
 * HER SHOES UNDER THE DUVET (GAME TUNING; homeCover.ts lays the duvet over them): lumps along each foot at these shares
 * of the way from her ankle to the ball of her foot (her heel behind it; a sneaker's toe past it), each this round, in
 * metres (smaller toward the toe's tip).
 */
export const COVER_SHOE = { along: [-0.35, 0, 0.5, 1, 1.45], radius: 0.065 } as const;

export const LIE_LIFT = { every: 0.4, sampleEvery: 5, sink: 0.025, from: 0.2, full: 0.28, most: 0.25, fromLying: 0.85 } as const;

/** GAME TUNING: their belt and guns off and on, seconds (real). */
export const GEAR = {
  /** off: both hands to the buckle, then the bundle carried down onto the nightstand (let go there at most `placeMost` on) */
  buckle: 0.8, carry: 1.1, placeMost: 0.8,
  /** on: a hand down to it, brought up to her belt, both hands at the buckle after */
  reachIn: 1.0, bring: 0.9, buckleUp: 0.7,
} as const;

/** GAME TUNING: the shower. */
export const SHOWER = {
  /** the streaks of water: how many, how fast they fall (m/s), each one's length, the head's spread and how far a streak
   *  spreads out each metre it falls */
  drops: 90, fall: [3.4, 4.6] as const, streak: 0.1, headRadius: 0.07, spread: 0.09,
  /** each washing spot this long (seconds), the hands circling at this many a second */
  spotSeconds: [3, 4.5] as const, circleHz: 1.1,
  /** looking up into the water every so often, this long */
  lookUpEvery: [6, 10] as const, lookUpFor: 1.6,
} as const;

/**
 * What the hands wash: their hair, their face, their belly, the back of their neck. (Each arm by the other hand was
 * tried: reaching across her chest, her arm was kept off her breasts and stood up in the air, 19 cm short.)
 */
type WashKind = 'hair' | 'face' | 'belly' | 'neck';
/** How often each is washed, against the others. */
const WASH_WEIGHT: Readonly<Record<WashKind, number>> = { hair: 3, face: 1.5, belly: 2.5, neck: 1.5 };
/** One washing spot: the hands on it, where each lies on their skin, which way it faces out, the fingers, how it moves. */
interface WashSpot {
  readonly kind: WashKind;
  readonly hands: Hand[];
  readonly at: THREE.Vector3[];
  readonly out: THREE.Vector3[];
  readonly fingers: THREE.Vector3[];
  readonly move: THREE.Vector3[];
  /** how far the hand goes along `move` (and round, for a circle), metres */
  size: number;
  circle: boolean;
}
/** A washing palm's fingers close onto a slab this far under the palm's own place (into the skin there), metres. */
const WASH_PAD_GAP = 0.004;

/** A thin slab along the skin's plane under a washing hand (world): its face `gap` under `at`, facing `out`. */
function slabUnder(at: THREE.Vector3, out: THREE.Vector3, along: THREE.Vector3, gap: number): GripShape {
  const across = new THREE.Vector3().crossVectors(out, along).normalize();
  const a = new THREE.Vector3().crossVectors(across, out).normalize();
  const half = 0.01;
  const c = new THREE.Vector3().copy(at).addScaledVector(out, -(gap + half));
  return { kind: 'box', centre: [c.x, c.y, c.z], axes: [[a.x, a.y, a.z], [across.x, across.y, across.z], [out.x, out.y, out.z]], half: [0.12, 0.12, half] };
}

/** The next washing spot, by WASH_WEIGHT, never the last one again. */
function pickWash(last: WashKind | null): WashKind {
  const kinds = (Object.keys(WASH_WEIGHT) as WashKind[]).filter((k) => k !== last);
  let r = Math.random() * kinds.reduce((sum, k) => sum + WASH_WEIGHT[k], 0);
  for (const k of kinds) { r -= WASH_WEIGHT[k]; if (r <= 0) return k; }
  return kinds[0];
}

/**
 * A copy of a gun turned to lie flat (its thinnest side down, its longest across): its own box measured, its axes
 * swapped so (a turn, never a mirror).
 */
function layFlat(o: THREE.Object3D): void {
  o.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  const order = [0, 1, 2].sort((a, b) => size.getComponent(a) - size.getComponent(b));
  const thin = order[0], mid = order[1], long = order[2];
  const cols: THREE.Vector3[] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  cols[long].set(1, 0, 0); cols[thin].set(0, 1, 0); cols[mid].set(0, 0, 1);
  const r = new THREE.Matrix4().makeBasis(cols[0], cols[1], cols[2]);
  if (r.determinant() < 0) { cols[mid].set(0, 0, -1); r.makeBasis(cols[0], cols[1], cols[2]); }
  o.quaternion.multiplyQuaternions(new THREE.Quaternion().setFromRotationMatrix(r), o.quaternion);
  o.updateMatrixWorld(true);
}

/** A plate is let go this far over the table (her hand under it would be in the table any lower), metres. */
const PLACE_OVER = 0.03;
/** Past this far up to her lips (0..1), she looks ahead over what comes to them, not at it. */
const LOOK_UP_FROM = 0.3;
/** The dining table's top over the floor, metres (homeScene.ts draws it so: 0.74 + 0.02). */
const TABLE_TOP = 0.76;
/** A sink's spout (homeScene.ts): its water falls from this height, this far in from the sink's back, metres. */
export const SPOUT_Y = 1.03, SPOUT_REACH = 0.24;

/**
 * A bed's duvet colour, as homeScene.ts draws it: the double bed's blue, the spare beds' violet and green in turn; or the
 * bed's own, named in its tags as 'duvet:#rrggbb' (the Homestead Lab's orange blankets; the Lab was removed in v0.2.212).
 */
function duvetColour(layout: HomeLayout, bed: SmartObject): number {
  const own = bed.tags?.find((t) => t.startsWith('duvet:#'));
  if (own) return parseInt(own.slice(7), 16);
  if (bed.tags?.includes('double')) return 0x5b7fa6;
  const guests = layout.objects.filter((o) => o.type === 'bed' && !o.tags?.includes('double'));
  return guests.indexOf(bed) % 2 === 0 ? 0x7d6aa6 : 0x5f9c84;
}

/** A chair's pulling hand, as homeMindBody.ts `goToChair` chooses it: the hand on her side nearer the chair's free side. */
function chairHandFor(o: SmartObject): Hand {
  const side = o.pullsOut!.side;
  const rx = -Math.cos(o.facing), rz = Math.sin(o.facing);
  return -side.x * rx - side.z * rz > 0 ? 'right' : 'left';
}

/** A grip shape (in a prop's own frame) where the prop is now (world). */
function shapeIn(s: GripShape, m: THREE.Matrix4): GripShape {
  const p = (a: readonly number[]): [number, number, number] => { const v = new THREE.Vector3(a[0], a[1], a[2]).applyMatrix4(m); return [v.x, v.y, v.z]; };
  const scale = new THREE.Vector3().setFromMatrixScale(m).x;
  if (s.kind === 'sphere') return { kind: 'sphere', centre: p(s.centre), radius: s.radius * scale };
  if (s.kind === 'cylinder') return { kind: 'cylinder', a: p(s.a), b: p(s.b), radius: s.radius * scale };
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  const ax = s.axes.map((a) => { const v = new THREE.Vector3(a[0], a[1], a[2]).applyQuaternion(q); return [v.x, v.y, v.z] as [number, number, number]; }) as unknown as [[number, number, number], [number, number, number], [number, number, number]];
  return { kind: 'box', centre: p(s.centre), axes: ax, half: [s.half[0] * scale, s.half[1] * scale, s.half[2] * scale] };
}
