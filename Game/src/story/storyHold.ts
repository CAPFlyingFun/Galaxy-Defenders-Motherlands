// ============================================================================
// storyHold.ts -- WHAT THE STORY PUTS IN THE PLAYED CHARACTER'S HAND: the scanner John checks a wall with, a mug of coffee
// (contracts.ts `StoryPlayer.hold`).
//
// It is held the way the house holds a glass (world/home/homeLife.ts `gripIn`, `drive`): the hand's own grip of the thing
// is worked out once (fingerTouch.ts `gripPose`: her palm on its far side, her fingers round it), then the THING is asked to
// be somewhere, and the hand is sent where it must be to hold it there, its fingers closing until they touch.
//
// WHERE IT IS: with `StoryPlayer.reach(side, point)` its grip goes to that point (so a script says where the mug goes, not
// where a wrist goes); with no point it is held before the chest, on that hand's side. A scanner's screen is tipped up
// toward the eyes; a mug stays upright. Both follow the way the body faces.
//
// Each thing is a few plain shapes in the house props' own frame (homeProps.ts): +Y its top, -Z the side toward whoever
// holds it.
// ============================================================================
import * as THREE from 'three';
import type { Hand, HeroineHands } from '../core/contracts';
import { shapeIn } from '../world/home/homeProps';
import type { GripShape } from '@charb/actor/handGrip';
import type { CastProp } from './contracts';

interface Thing {
  readonly object: THREE.Group;
  /** Where a hand holds it (its own frame), how thick it is there, and the shape its fingers close onto. */
  readonly at: THREE.Vector3; readonly radius: number; readonly shape: GripShape;
  /** How far its top is tipped away from the holder, degrees (a screen seen from above). */
  readonly tip: number;
}

/** GAME TUNING: where a thing is held with nowhere asked (down from the eyes, ahead, to the hand's side), and how it follows. */
const REST = { down: 0.36, ahead: 0.3, side: 0.1 } as const;
const FOLLOW = 0.08;

const matte = (color: number, more: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...more });
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
const flatBox = (w: number, h: number, d: number): GripShape => ({ kind: 'box', centre: [0, h / 2, 0], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], half: [w / 2, h / 2, d / 2] });

/** THE FIELD SCANNER (and, wider, a tablet): a dark rounded slab with a lit screen toward its holder and a sensor on its top. */
function makeSlab(w: number, h: number, d: number, sensor: boolean): Thing {
  const g = new THREE.Group();
  g.add(box(w, h, d, matte(0x1c2126), 0, h / 2, 0));
  g.add(box(w * 0.82, h * 0.66, 0.002, new THREE.MeshStandardMaterial({ color: 0x0b2b2c, emissive: 0x35e0d2, emissiveIntensity: 0.9, roughness: 0.3 }), 0, h * 0.57, -d / 2 - 0.0005));
  if (sensor) {
    g.add(box(w * 0.7, 0.016, d * 1.5, matte(0x343b42, { metalness: 0.4 }), 0, h + 0.006, 0));
    g.add(box(w * 0.5, 0.008, 0.002, new THREE.MeshStandardMaterial({ color: 0x223, emissive: 0xffa726, emissiveIntensity: 1.2 }), 0, h + 0.006, d * 0.75 + 0.001));
  }
  return { object: g, at: new THREE.Vector3(0, h * 0.34, 0), radius: d / 2, shape: flatBox(w, h, d), tip: 32 };
}

/** A MUG OF COFFEE: 9 cm tall, its handle to the side away from the fingers. */
function makeMug(): Thing {
  const g = new THREE.Group(), r = 0.041, h = 0.092, china = matte(0xe9e6de, { roughness: 0.35 });
  const wall = [[0, 0], [r * 0.9, 0], [r, 0.008], [r, h], [r - 0.004, h], [r - 0.004, 0.01], [0, 0.01]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(wall, 24), china));
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(r - 0.004, 20), matte(0x2b1609, { roughness: 0.15 }));
  coffee.rotation.x = -Math.PI / 2; coffee.position.y = h - 0.014;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 8, 18, Math.PI), china);
  handle.rotation.set(0, Math.PI / 2, -Math.PI / 2); handle.position.set(0, h * 0.5, r - 0.002);
  g.add(coffee, handle);
  return { object: g, at: new THREE.Vector3(0, h * 0.5, 0), radius: r, shape: { kind: 'cylinder', a: [0, 0, 0], b: [0, h, 0], radius: r }, tip: 0 };
}

const MAKERS: Record<Exclude<CastProp, 'none'>, () => Thing> = {
  scanner: () => makeSlab(0.078, 0.165, 0.022, true),
  tablet: () => makeSlab(0.16, 0.22, 0.012, false),
  mug: makeMug,
};

/** Hands that can take something (the fast heroine's; the simple stand-in body's cannot). */
type Holding = Pick<HeroineHands, 'reach' | 'moveReach' | 'hold' | 'gripPose' | 'handBone' | 'wrapThumb'>;

/** ONE HAND, AND WHAT THE STORY HAS PUT IN IT. */
export class StoryHold {
  private thing: Thing | null = null;
  private asked: CastProp = 'none';
  private started = false;
  private readonly inHand = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  // (scratch)
  private readonly want = new THREE.Matrix4();
  private readonly wantAt = new THREE.Vector3();
  private readonly wantQ = new THREE.Quaternion();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly x = new THREE.Vector3();
  private readonly y = new THREE.Vector3();
  private readonly z = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly hm = new THREE.Matrix4();

  constructor(private readonly hand: Hand) {}

  get holding(): boolean { return this.asked !== 'none'; }
  /** The thing itself while it is held (for a camera, or a light on its screen). */
  get object(): THREE.Object3D | null { return this.thing?.object ?? null; }

  /** Put something in the hand (it is there at once), or 'none' to put it away. */
  set(prop: CastProp): void { this.asked = prop; }

  /**
   * Each frame, before the body is posed: `eye` and `yaw` say where the body is and faces; `point` where the thing's grip is
   * to be (null: before the chest). True while this hand is the story's.
   */
  step(dt: number, hands: Holding, eye: THREE.Vector3, yaw: number, point: THREE.Vector3 | null, kind: CastProp = this.asked): boolean {
    if (kind === 'none') { this.away(hands); return false; }
    if (!this.thing || this.thing.object.name !== kind) {
      this.drop();
      this.thing = MAKERS[kind]();
      this.thing.object.name = kind;
      this.started = false;
    }
    const t = this.thing, tip = (t.tip * Math.PI) / 180, side = this.hand === 'left' ? 1 : -1;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    // its frame: its top up, tipped away from the holder by `tip`; its far side (+Z) the way they face
    this.y.set(sin * Math.sin(tip), Math.cos(tip), cos * Math.sin(tip));
    this.z.set(sin * Math.cos(tip), -Math.sin(tip), cos * Math.cos(tip));
    this.x.crossVectors(this.y, this.z);
    this.want.makeBasis(this.x, this.y, this.z);
    if (point) this.wantAt.copy(point);
    else this.wantAt.set(eye.x + sin * REST.ahead + cos * side * REST.side, eye.y - REST.down, eye.z + cos * REST.ahead - sin * side * REST.side);
    // (its GRIP at the place asked)
    this.s.copy(t.at).applyMatrix4(this.want);
    this.wantAt.sub(this.s);
    this.want.setPosition(this.wantAt);
    this.wantQ.setFromRotationMatrix(this.want);
    if (!this.started) {
      this.at.copy(this.wantAt); this.q.copy(this.wantQ);
      this.grip(hands, t);
      t.object.matrixAutoUpdate = false;
      t.object.matrix.copy(this.inHand);
      hands.handBone(this.hand).add(t.object);
      t.object.updateMatrixWorld(true);
    } else {
      const k = 1 - Math.exp(-Math.max(0, dt) / FOLLOW);
      this.at.lerp(this.wantAt, k); this.q.slerp(this.wantQ, k);
    }
    // the hand, where it must be for the thing to be there
    this.hm.compose(this.at, this.q, this.one).multiply(this.want.copy(this.inHand).invert());
    if (!this.started) { hands.reach(this.hand, this.hm, undefined, true); this.started = true; }
    else hands.moveReach(this.hand, this.hm);
    hands.hold(this.hand, shapeIn(t.shape, t.object.matrixWorld), true);
    hands.wrapThumb?.(this.hand, true);
    return true;
  }

  /** The hand's own grip of the thing: her palm on its far side, facing her, her fingers round it across her. */
  private grip(hands: Holding, t: Thing): void {
    const pose = this.want, across = this.hand === 'right' ? 1 : -1;
    const at = this.s.copy(t.at).applyMatrix4(pose), axis = this.y.set(0, 1, 0).applyQuaternion(this.wantQ);
    const palmTo = this.z.set(0, 0, -1).applyQuaternion(this.wantQ), wrap = this.x.set(across, 0, 0).applyQuaternion(this.wantQ);
    hands.gripPose(this.hand, at, axis, palmTo, wrap, t.radius, this.hm);
    this.inHand.copy(this.hm).invert().multiply(pose);
  }

  private away(hands: Holding): void {
    if (this.started) { hands.reach(this.hand, null); hands.hold(this.hand, null); hands.wrapThumb?.(this.hand, false); this.started = false; }
    this.drop();
  }
  private drop(): void {
    const o = this.thing?.object;
    this.thing = null;
    if (!o) return;
    o.removeFromParent();
    o.traverse((m) => { const mesh = m as THREE.Mesh; if (mesh.isMesh) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); } });
  }
  dispose(): void { this.drop(); }
}
