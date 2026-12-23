// ============================================================================
// castRig.ts -- A LIGHT CHARACTER'S SKELETON, AS NUMBERS: where each joint is now, and the few ways to move one.
//
// The team (Marcus, Lena, Theo) and Dana are light exported models with a handful of clips (idle, walk, jog, run). All the
// rest they do (look at someone, point, sit on the floor, reach under a slab of stone) is worked out here on top of a clip,
// a few joints at a time, every frame.
//
// HOW IT WORKS. A bone only knows its turn RELATIVE to its parent (`local`). To aim a hand at something we need to know where
// everything is in one common space: the character's own (`p` where a joint is, `q` the way it is turned; feet on the floor
// at 0, +Z ahead, +X its left). `forward` works that out from the root down, one multiplication a joint. Then:
//
//   turn(joint, axis, angle)     turn a joint about an axis of the character's space; everything below it goes with it
//   reach(limb, goal, pole)      a two-bone reach (shoulder, elbow, wrist, or hip, knee, ankle): the elbow or knee bends as
//                                far as the distance asks, toward the `pole`, and the end lands on the goal
//   aim(joint, along, normal)    a hand turned so its fingers point `along` and its palm faces `normal`
//
// and `write` hands the result to the bones. No object is made while playing: everything is a scratch kept in the file.
// ============================================================================
import * as THREE from 'three';

/** The joints it works with, by the names every export gives them (exports/totl-legacy/README.md). Fingers are apart. */
export type Joint =
  | 'root' | 'hips' | 'hips2' | 'spine' | 'spine2' | 'chest' | 'neck' | 'neck2' | 'head'
  | 'shoulder_L' | 'upperArm_L' | 'lowerArm_L' | 'hand_L' | 'palm_L' | 'shoulder_R' | 'upperArm_R' | 'lowerArm_R' | 'hand_R' | 'palm_R'
  | 'upperLeg_L' | 'lowerLeg_L' | 'foot_L' | 'toes_L' | 'upperLeg_R' | 'lowerLeg_R' | 'foot_R' | 'toes_R';

/** Every joint, parents before children (so one pass down the list works out the whole body). */
const ORDER: readonly Joint[] = [
  'root', 'hips', 'hips2', 'spine', 'spine2', 'chest', 'neck', 'neck2', 'head',
  'shoulder_L', 'upperArm_L', 'lowerArm_L', 'hand_L', 'palm_L', 'shoulder_R', 'upperArm_R', 'lowerArm_R', 'hand_R', 'palm_R',
  'upperLeg_L', 'lowerLeg_L', 'foot_L', 'toes_L', 'upperLeg_R', 'lowerLeg_R', 'foot_R', 'toes_R',
];
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'little'] as const;

/** Their left (+1, the character's +X) or right (-1) side, as the contracts say it. */
export type Side = 1 | -1;
export type Limb = 'arm' | 'leg';
const letter = (side: Side): 'L' | 'R' => (side === 1 ? 'L' : 'R');

/** A finger bone: its turn as the hand hangs loose, laid open flat, and the axis (in its parent's space) it curls about. */
interface FingerBone { readonly bone: THREE.Bone; readonly rest: THREE.Quaternion; readonly open: THREE.Quaternion; readonly axis: THREE.Vector3 }

/** A limb's three joints, their lengths, and the hinge its elbow or knee bends about (in the upper bone's own space). */
interface LimbBones { readonly a: number; readonly b: number; readonly c: number; readonly upper: number; readonly lower: number; readonly hinge: THREE.Vector3 }

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), v6 = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
const m1 = new THREE.Matrix4();

/** The turn whose X, Y, Z axes are: `y` (exactly), `x` (as near as it can be, square to y), and what is left. */
export function basis(y: THREE.Vector3, x: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  const ey = v4.copy(y).normalize();
  const ex = v5.copy(x).addScaledVector(ey, -x.dot(ey));
  if (ex.lengthSq() < 1e-8) ex.set(Math.abs(ey.x) < 0.9 ? 1 : 0, 0, Math.abs(ey.x) < 0.9 ? 0 : 1).addScaledVector(ey, -ey.x);
  ex.normalize();
  return out.setFromRotationMatrix(m1.makeBasis(ex, ey, v6.crossVectors(ex, ey)));
}

export class CastRig {
  readonly joints: readonly Joint[];
  /** Where each joint is and how it is turned, in the character's space. */
  readonly p: THREE.Vector3[] = [];
  readonly q: THREE.Quaternion[] = [];
  /** Each joint's turn relative to its parent now, and at rest. */
  readonly local: THREE.Quaternion[] = [];
  readonly rest: THREE.Quaternion[] = [];
  /** How each joint is turned in the character's space when they simply stand. */
  readonly standing: THREE.Quaternion[] = [];
  /** Where the root joint is now (the clips move it: the bob of a walk). */
  readonly at = new THREE.Vector3();
  readonly restAt = new THREE.Vector3();
  private readonly bones: THREE.Bone[] = [];
  private readonly parent: number[] = [];
  private readonly offset: THREE.Vector3[] = [];
  private readonly index = new Map<Joint, number>();
  private readonly limbs = new Map<string, LimbBones>();
  private readonly fingers: Record<Side, FingerBone[][]>;
  /** Each hand's own frame: along the fingers, and out of the palm (in the hand bone's space); and its middle. */
  private readonly palm: Record<Side, { along: THREE.Vector3; normal: THREE.Vector3; middle: THREE.Vector3; turn: THREE.Quaternion }>;

  /**
   * `bones`: by name, standing. `bent`: a pose with elbows and knees well bent (a key of the run), which shows which way each
   * bends. `open`: the hands laid open (the pose the skin was made in).
   */
  constructor(bones: ReadonlyMap<string, THREE.Bone>, bent: ReadonlyMap<string, THREE.Quaternion>, open: ReadonlyMap<string, THREE.Quaternion>) {
    this.joints = ORDER.filter((name) => bones.has(name));
    this.joints.forEach((name, i) => {
      const bone = bones.get(name)!;
      this.index.set(name, i);
      this.bones.push(bone);
      this.parent.push(this.index.get(bone.parent?.name as Joint) ?? -1);
      this.offset.push(bone.position.clone());
      this.rest.push(bone.quaternion.clone());
      this.local.push(bone.quaternion.clone());
      this.p.push(new THREE.Vector3());
      this.q.push(new THREE.Quaternion());
    });
    this.restAt.copy(this.offset[0]);
    this.at.copy(this.restAt);
    // WHICH WAY ELBOWS AND KNEES BEND: from the bent pose, the axis square to the upper and lower bone
    for (const [name, turn] of bent) { const i = this.index.get(name as Joint); if (i !== undefined) this.local[i].copy(turn); }
    this.forward();
    for (const side of [1, -1] as const) {
      const s = letter(side);
      for (const [limb, names] of [['arm', [`upperArm_${s}`, `lowerArm_${s}`, `hand_${s}`]], ['leg', [`upperLeg_${s}`, `lowerLeg_${s}`, `foot_${s}`]]] as const) {
        const [a, b, c] = names.map((n) => this.i(n as Joint));
        const u = v1.subVectors(this.p[b], this.p[a]), l = v2.subVectors(this.p[c], this.p[b]);
        const hinge = new THREE.Vector3().crossVectors(u, l).normalize().applyQuaternion(q1.copy(this.q[a]).invert());
        this.limbs.set(limb + side, { a, b, c, upper: u.length(), lower: l.length(), hinge });
      }
    }
    this.rest.forEach((turn, i) => this.local[i].copy(turn));
    this.forward();
    for (const turn of this.q) this.standing.push(turn.clone());
    const hand = (side: Side): { frame: { along: THREE.Vector3; normal: THREE.Vector3; middle: THREE.Vector3; turn: THREE.Quaternion }; fingers: FingerBone[][] } => {
      const s = letter(side), at = this.p[this.i(`palm_${s}` as Joint)], turn = this.q[this.i(`palm_${s}` as Joint)];
      const knuckle = (f: string): THREE.Vector3 => bones.get(`${f}1_${s}`)!.position.clone().applyQuaternion(turn).add(at);
      const along = knuckle('middle').sub(at).normalize(), across = knuckle('index').sub(knuckle('little'));
      // (the palm of a hanging hand faces the body: the character's middle)
      const normal = new THREE.Vector3().crossVectors(along, across).normalize();
      if (normal.x * side > 0) normal.negate();
      const back = this.q[this.i(`hand_${s}` as Joint)].clone().invert();
      const middle = at.clone().lerp(knuckle('middle'), 0.62).sub(this.p[this.i(`hand_${s}` as Joint)]).applyQuaternion(back);
      const fingers = FINGERS.map((f) => {
        const chain: FingerBone[] = [];
        const down = turn.clone();
        for (let k = 1; k <= 3; k++) {
          const bone = bones.get(`${f}${k}_${s}`);
          if (!bone) break;
          // (it curls about the axis that takes the finger's own line toward the palm; the thumb across the palm)
          const own = down.clone().multiply(bone.quaternion), line = new THREE.Vector3(0, 1, 0).applyQuaternion(own);
          const toward = f === 'thumb' ? normal.clone().addScaledVector(across, -0.9 / Math.max(1e-3, across.length())) : normal;
          const axis = new THREE.Vector3().crossVectors(line, toward).normalize().applyQuaternion(down.clone().invert());
          chain.push({ bone, rest: bone.quaternion.clone(), open: open.get(bone.name) ?? bone.quaternion.clone(), axis });
          down.copy(own);
        }
        return chain;
      });
      return {
        frame: { along: along.clone().applyQuaternion(back), normal: normal.clone().applyQuaternion(back), middle, turn: basis(along.clone().applyQuaternion(back), normal.clone().applyQuaternion(back), new THREE.Quaternion()).invert() },
        fingers,
      };
    };
    const left = hand(1), right = hand(-1);
    this.fingers = { 1: left.fingers, [-1]: right.fingers } as Record<Side, FingerBone[][]>;
    this.palm = { 1: left.frame, [-1]: right.frame } as Record<Side, typeof left.frame>;
  }

  /** A joint's number. */
  i(name: Joint): number {
    const i = this.index.get(name);
    if (i === undefined) throw new Error(`No joint "${name}" in this character`);
    return i;
  }
  has(name: Joint): boolean { return this.index.has(name); }
  limb(limb: Limb, side: Side): LimbBones { return this.limbs.get(limb + side)!; }

  /** Work out where everything is, from joint number `from` down (0: all of it). */
  forward(from = 0): void {
    for (let i = from; i < this.joints.length; i++) {
      const up = this.parent[i];
      if (up < 0) { this.p[i].copy(this.at); this.q[i].copy(this.local[i]); continue; }
      this.p[i].copy(this.offset[i]).applyQuaternion(this.q[up]).add(this.p[up]);
      this.q[i].copy(this.q[up]).multiply(this.local[i]);
    }
  }

  /** Give a joint this turn (the character's space); everything below goes with it. */
  setTurn(i: number, turn: THREE.Quaternion): void {
    const up = this.parent[i];
    this.q[i].copy(turn);
    if (up < 0) this.local[i].copy(turn); else this.local[i].copy(q3.copy(this.q[up]).invert()).multiply(turn);
    this.forward(i + 1);
  }
  /** Turn a joint BY this much more (the character's space). */
  turnBy(i: number, by: THREE.Quaternion): void { this.setTurn(i, q2.copy(by).multiply(this.q[i])); }
  /** ...about one axis. */
  turn(i: number, axis: THREE.Vector3, angle: number): void { if (Math.abs(angle) > 1e-5) this.turnBy(i, q1.setFromAxisAngle(axis, angle)); }

  /**
   * A TWO-BONE REACH: the wrist or ankle goes to `goal` (as far as the limb is long), the elbow or knee out toward `pole`
   * (a direction). The triangle's three sides are known (upper, lower, and how far the goal is), so the law of cosines says
   * how far out the elbow is; the upper bone is then turned to it about its own hinge, and the lower one to the goal.
   */
  reach(limb: Limb, side: Side, goal: THREE.Vector3, pole: THREE.Vector3): void {
    const { a, b, c, upper, lower, hinge } = this.limb(limb, side);
    const A = this.p[a];
    const dir = v1.subVectors(goal, A);
    const far = THREE.MathUtils.clamp(dir.length(), Math.abs(upper - lower) + 0.01, (upper + lower) * 0.997);
    if (dir.lengthSq() < 1e-8) dir.set(0, -1, 0);
    dir.normalize();
    // (square to the way to the goal, toward the pole)
    const out = v2.copy(pole).addScaledVector(dir, -pole.dot(dir));
    if (out.lengthSq() < 1e-6) out.set(0, 0, limb === 'leg' ? 1 : -1).addScaledVector(dir, -dir.z * (limb === 'leg' ? 1 : -1));
    out.normalize();
    const cos = THREE.MathUtils.clamp((upper * upper + far * far - lower * lower) / (2 * upper * far), -1, 1), sin = Math.sqrt(1 - cos * cos);
    const elbow = v3.copy(A).addScaledVector(dir, upper * cos).addScaledVector(out, upper * sin);
    const end = REACH_END.copy(A).addScaledVector(dir, far);
    // the upper bone: along to the elbow, its hinge square to the triangle (so an elbow bends as an elbow does)
    const along = REACH_A.subVectors(elbow, A), on = REACH_B.subVectors(end, elbow);
    const flat = REACH_N.crossVectors(along, on);
    if (flat.lengthSq() < 1e-9) flat.crossVectors(out, dir).negate();
    const wanted = basis(along, flat, REACH_Q);
    const now = basis(REACH_C.subVectors(this.p[b], A), REACH_H.copy(hinge).applyQuaternion(this.q[a]), REACH_Q2);
    this.turnBy(a, wanted.multiply(now.invert()));
    // the lower bone: straight to the end
    this.turnBy(b, REACH_Q.setFromUnitVectors(REACH_A.subVectors(this.p[c], this.p[b]).normalize(), REACH_B.subVectors(end, this.p[b]).normalize()));
  }

  /** A hand turned so its fingers point `along` and its palm faces `normal`, by `share` (0 as it is .. 1 all the way). */
  aim(side: Side, along: THREE.Vector3, normal: THREE.Vector3, share: number): void {
    const i = this.i(`hand_${letter(side)}` as Joint);
    const wanted = basis(along, normal, REACH_Q).multiply(this.palm[side].turn);
    this.setTurn(i, REACH_Q2.copy(this.q[i]).slerp(wanted, share));
  }

  /** The middle of the palm now (what a held thing lies in), and its frame: along the fingers, out of the palm. */
  palmAt(side: Side, out: THREE.Vector3): THREE.Vector3 {
    const i = this.i(`hand_${letter(side)}` as Joint);
    return out.copy(this.palm[side].middle).applyQuaternion(this.q[i]).add(this.p[i]);
  }
  /** The palm's middle and frame in the hand bone's own space (to hang a thing from that bone once). */
  palmFrame(side: Side): { readonly along: THREE.Vector3; readonly normal: THREE.Vector3; readonly middle: THREE.Vector3 } { return this.palm[side]; }
  handBone(side: Side): THREE.Bone { return this.bones[this.i(`hand_${letter(side)}` as Joint)]; }

  /** Close the fingers: thumb, index, middle, ring, little, each 0 as they hang .. 1 a fist, and down to -1 laid open flat. */
  curl(side: Side, amounts: readonly number[]): void {
    this.fingers[side].forEach((chain, f) => {
      const by = amounts[f];
      for (const { bone, rest, open, axis } of chain) {
        if (by < 0) bone.quaternion.copy(rest).slerp(open, Math.min(1, -by));
        else bone.quaternion.setFromAxisAngle(axis, by * (f === 0 ? 0.5 : 1.15)).multiply(rest);
      }
    });
  }

  /** Hand the result to the bones the picture is drawn with. */
  write(): void {
    this.bones[0].position.copy(this.at);
    for (let i = 0; i < this.bones.length; i++) this.bones[i].quaternion.copy(this.local[i]);
  }
}
// (`reach`'s own scratch, apart from the shared ones: it calls `turnBy` and `basis`, which use those)
const REACH_END = new THREE.Vector3(), REACH_A = new THREE.Vector3(), REACH_B = new THREE.Vector3(), REACH_C = new THREE.Vector3(), REACH_N = new THREE.Vector3(), REACH_H = new THREE.Vector3();
const REACH_Q = new THREE.Quaternion(), REACH_Q2 = new THREE.Quaternion();
