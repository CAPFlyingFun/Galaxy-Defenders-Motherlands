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
    // (the plate left on the table goes once they are up, or doing something else)
    const lo = this.leftovers;
    if (lo && (this.hooks.mind.activity !== lo.activity || (this.body.sitShare?.() ?? 0) <= 0.05)) {
      for (const p of lo.props) { p.object.removeFromParent(); p.dispose(); }
      this.leftovers = null;
    }
  }

  /** Let go of everything (the map is left, the character made again). */
  dispose(): void {
    const hands = this.body.hands;
    if (this.eat && hands) this.endEat(hands, true);
    if (this.leftovers) for (const p of this.leftovers.props) { p.object.removeFromParent(); p.dispose(); }
    this.leftovers = null;
    this.stream?.removeFromParent();
    this.stream?.geometry.dispose();
    this.stream = null;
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
    if (!g.shape || h.prop.use === 'fork' && h.prop.id !== 'fork') { palmTo.set(0, 1, 0); wrap.set(0, 0, 1); }   // (a plate: under it, fingers ahead)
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

  // ---- FOR THE TESTS ---------------------------------------------------------------------------------------------------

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
      exercise: this.exKind ? { kind: this.exKind, phase: +(this.exPhase % 1).toFixed(2), weight: +this.exWeight.toFixed(2), work: this.hooks.mb.workload } : null,
    };
  }
}

/** A plate is let go this far over the table (her hand under it would be in the table any lower), metres. */
const PLACE_OVER = 0.03;
/** Past this far up to her lips (0..1), she looks ahead over what comes to them, not at it. */
const LOOK_UP_FROM = 0.3;
/** The dining table's top over the floor, metres (homeScene.ts draws it so: 0.74 + 0.02). */
const TABLE_TOP = 0.76;
/** A sink's spout (homeScene.ts): its water falls from this height, this far in from the sink's back, metres. */
export const SPOUT_Y = 1.03, SPOUT_REACH = 0.24;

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
