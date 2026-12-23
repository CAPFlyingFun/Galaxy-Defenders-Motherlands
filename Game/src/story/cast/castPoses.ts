// ============================================================================
// castPoses.ts -- HOW A LIGHT CHARACTER HOLDS THEMSELF: on the floor after a fall, helped along, crouched, sitting, an arm
// under a slab of stone (contracts.ts `CastPose`).
//
// A pose is not a list of bone turns. It says where the HIPS are and how they lean, how the back bends, and where each FOOT
// and HAND goes; castRig.ts bends the knees and elbows to get there. So a pose is the same for a tall Marcus and a small
// Lena, and going from one to another (on the floor -> up on one foot) is a plain blend of those few places: nothing passes
// through the floor on the way, and no in-between has to be drawn.
//
// Places are in the character's own space (feet on the floor at 0, +Z ahead, +X their left), in lengths of THEIR LEG (hip to
// ankle, about 0.78 m), so they fit anyone.
// ============================================================================
import * as THREE from 'three';
import type { CastPose } from '../contracts';
import type { Side } from './castRig';

/** Where one foot goes: its ankle, which way its toes point and tip, which way its knee goes; `share` how much of it is the pose's. */
export interface FootGoal { readonly at: THREE.Vector3; readonly turn: THREE.Quaternion; readonly knee: THREE.Vector3; share: number }
/** Where one hand goes: its wrist, along the fingers, out of the palm, the elbow's way; how much, and how far its
 *  fingers close (0 as they hang, 1 a fist, -1 laid open). */
export interface HandGoal { readonly at: THREE.Vector3; readonly along: THREE.Vector3; readonly palm: THREE.Vector3; readonly elbow: THREE.Vector3; share: number; fingers: number }

/** The few numbers a body is held by. Angles in radians: `lean` forward, `roll` to the left, `turn` to the left. */
export class Goals {
  readonly hips = new THREE.Vector3();
  lean = 0; roll = 0; turn = 0;
  /** The back over the hips (all of it shared by the spine's joints), and the head's own tip where it looks at nothing. */
  backLean = 0; backRoll = 0; backTurn = 0;
  readonly feet: Record<Side, FootGoal> = { 1: foot(), [-1]: foot() } as Record<Side, FootGoal>;
  readonly hands: Record<Side, HandGoal> = { 1: hand(), [-1]: hand() } as Record<Side, HandGoal>;

  copy(o: Goals): this {
    this.hips.copy(o.hips);
    this.lean = o.lean; this.roll = o.roll; this.turn = o.turn; this.backLean = o.backLean; this.backRoll = o.backRoll; this.backTurn = o.backTurn;
    for (const s of [1, -1] as const) {
      const f = this.feet[s], g = o.feet[s]; f.at.copy(g.at); f.turn.copy(g.turn); f.knee.copy(g.knee); f.share = g.share;
      const h = this.hands[s], k = o.hands[s]; h.at.copy(k.at); h.along.copy(k.along); h.palm.copy(k.palm); h.elbow.copy(k.elbow); h.share = k.share; h.fingers = k.fingers;
    }
    return this;
  }

  /** This much of the way (0 .. 1) toward `o`. */
  toward(o: Goals, k: number): this {
    if (k <= 0) return this;
    const mix = (a: number, b: number): number => a + (b - a) * k;
    this.hips.lerp(o.hips, k);
    this.lean = mix(this.lean, o.lean); this.roll = mix(this.roll, o.roll); this.turn = mix(this.turn, o.turn);
    this.backLean = mix(this.backLean, o.backLean); this.backRoll = mix(this.backRoll, o.backRoll); this.backTurn = mix(this.backTurn, o.backTurn);
    for (const s of [1, -1] as const) {
      const f = this.feet[s], g = o.feet[s];
      f.at.lerp(g.at, k); f.turn.slerp(g.turn, k); f.knee.lerp(g.knee, k); f.share = mix(f.share, g.share);
      const h = this.hands[s], n = o.hands[s];
      // (a hand that was the clip's own goes straight to the pose's place, only more and more of it)
      const j = h.share < 0.01 ? 1 : n.share < 0.01 ? 0 : k;
      h.at.lerp(n.at, j); h.along.lerp(n.along, j); h.palm.lerp(n.palm, j); h.elbow.lerp(n.elbow, j);
      h.share = mix(h.share, n.share); h.fingers = mix(h.fingers, n.fingers);
    }
    return this;
  }
}
function foot(): FootGoal { return { at: new THREE.Vector3(), turn: new THREE.Quaternion(), knee: new THREE.Vector3(0, 0, 1), share: 0 }; }
function hand(): HandGoal { return { at: new THREE.Vector3(), along: new THREE.Vector3(0, -1, 0), palm: new THREE.Vector3(1, 0, 0), elbow: new THREE.Vector3(0, 0, -1), share: 0, fingers: 0 }; }

/** What a pose may need to know: how long a leg is, the clip's own feet this moment, the time, and who helps them (their space). */
export interface PoseWorld {
  readonly leg: number;
  /** The clip's goals this frame (standing or walking). */
  readonly clip: Goals;
  readonly time: number;
  /** The player's eyes, in the character's space. */
  readonly friend: THREE.Vector3;
  /** How much of a step they are taking (0 standing .. 1 walking), and where in it (0 .. 1). */
  readonly going: number;
  readonly stride: number;
}

const D = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const a = new THREE.Quaternion();
/** A foot's turn: the clip's flat foot, turned `out` (to the left), its toes tipped down by `tip`. */
function sole(f: FootGoal, flat: THREE.Quaternion, out: number, tip: number): void {
  f.turn.copy(flat).premultiply(a.setFromAxisAngle(X, tip)).premultiply(a.setFromAxisAngle(Y, out));
}

/** ON THE FLOOR AFTER A FALL: down on her front, up on her hands, looking to the way out; her right foot straight back under
 *  the rubble, her left knee drawn up. She breathes hard. */
function fallen(g: Goals, w: PoseWorld): void {
  const L = w.leg, pant = Math.sin(w.time * 5.2) * 0.012 * L;
  g.hips.set(0.02 * L, 0.23 * L, -0.55 * L);
  g.lean = 74 * D; g.roll = -9 * D; g.turn = 8 * D;
  g.backLean = -42 * D + pant * 1.2; g.backRoll = 6 * D; g.backTurn = 10 * D;
  const [l, r] = [g.feet[1], g.feet[-1]];
  r.at.set(-0.15 * L, 0.14 * L, -1.5 * L); sole(r, w.clip.feet[-1].turn, -14 * D, 82 * D); r.knee.set(-0.25, -1, -0.1); r.share = 1;
  l.at.set(0.42 * L, 0.12 * L, -1.0 * L); sole(l, w.clip.feet[1].turn, 40 * D, 70 * D); l.knee.set(1, 0.05, 0.5); l.share = 1;
  const [hl, hr] = [g.hands[1], g.hands[-1]];
  hl.at.set(0.34 * L, 0.085 * L, 0.22 * L); hl.along.set(0.35, -0.12, 1); hl.palm.set(0, -1, -0.1); hl.elbow.set(0.8, 0.1, -0.6); hl.share = 1; hl.fingers = -1;
  hr.at.set(-0.3 * L, 0.085 * L, 0.26 * L); hr.along.set(-0.25, -0.12, 1); hr.palm.set(0, -1, -0.1); hr.elbow.set(-0.8, 0.1, -0.6); hr.share = 1; hr.fingers = -1;
}

/** HELPED ALONG: up on her left foot, her right arm over his shoulders (he is at her right), her weight on him, her right
 *  foot barely down. Walking, the left foot does the work: her hips drop and rise a little with each step. */
function helped(g: Goals, w: PoseWorld): void {
  const L = w.leg, step = Math.sin(w.stride * Math.PI * 2) * w.going;
  g.copy(w.clip);
  g.hips.x -= 0.05 * L; g.hips.y -= (0.055 + 0.03 * Math.abs(step)) * L;
  g.roll = -7 * D; g.lean = 9 * D; g.backLean = 7 * D; g.backRoll = -3 * D; g.backTurn = -6 * D;
  const [l, r] = [g.feet[1], g.feet[-1]];
  l.share = r.share = 1;
  l.at.x -= 0.02 * L;
  // (the hurt foot: held up, a shorter swing, its toes hanging)
  r.at.set(r.at.x * 0.8, r.at.y * 0.55 + 0.11 * L, r.at.z * 0.45 - 0.07 * L);
  r.turn.premultiply(a.setFromAxisAngle(X, 24 * D)); r.knee.set(-0.1, 0, 1);
  const him = Math.hypot(w.friend.x, w.friend.z) / L, near = THREE.MathUtils.clamp((1.6 - him) / 0.4, 0, 1);
  // (over his neck to his far shoulder, the hand hanging in front of it: his eyes say where that is)
  const h = g.hands[-1];
  h.at.set(w.friend.x - 0.17 * L, w.friend.y - 0.33 * L, w.friend.z + 0.06 * L);
  h.along.set(-0.45, -0.75, 0.55); h.palm.set(0.35, -0.35, -0.85); h.elbow.set(0.1, 0.55, -1); h.share = near; h.fingers = 0.1;
  const o = g.hands[1];
  o.at.set(0.36 * L, 1.12 * L, 0.2 * L); o.along.set(0.15, -0.25, 1); o.palm.set(-0.8, -0.6, 0); o.elbow.set(0.6, -0.2, -1); o.share = 0.7; o.fingers = 0.4;
}

/** CROUCHED, both feet under them; on the move bent right down, to go under something low. */
function crouch(g: Goals, w: PoseWorld): void {
  const L = w.leg, low = w.going;
  g.copy(w.clip);
  g.hips.y = (0.62 - 0.08 * low) * L; g.hips.z = -0.16 * L;
  g.lean = (34 + 22 * low) * D; g.backLean = (12 + 16 * low) * D;
  for (const s of [1, -1] as const) {
    const f = g.feet[s];
    f.share = 1; f.at.z += (s === 1 ? 0.14 : -0.2) * L * (1 - low); f.at.x += 0.05 * L * s; f.knee.set(0.35 * s, 0, 1);
    if (s === -1) f.turn.premultiply(a.setFromAxisAngle(X, 26 * D * (1 - low)));
    const h = g.hands[s];
    h.at.set((0.2 + 0.06 * low) * L * s, (0.62 - 0.12 * low) * L, (0.44 + 0.12 * low) * L); h.along.set(-0.3 * s, -0.35, 1); h.palm.set(-0.5 * s, -1, 0); h.elbow.set(0.7 * s, -0.3, -0.7); h.share = 1; h.fingers = -0.4;
  }
}

/** SITTING on a chair (a seat 0.46 m up), hands on their thighs. */
function sit(g: Goals, w: PoseWorld): void {
  const L = w.leg;
  g.copy(w.clip);
  g.hips.set(0, 0.7 * L, -0.42 * L);
  g.lean = -6 * D; g.backLean = 8 * D;
  for (const s of [1, -1] as const) {
    const f = g.feet[s];
    f.share = 1; f.at.z = 0.1 * L; f.at.x = 0.17 * L * s; f.knee.set(0.12 * s, 0.4, 1);
    const h = g.hands[s];
    h.at.set(0.2 * L * s, 0.9 * L, -0.08 * L); h.along.set(-0.15 * s, -0.25, 1); h.palm.set(0, -1, -0.15); h.elbow.set(0.8 * s, 0, -0.8); h.share = 1; h.fingers = -0.7;
  }
}

/** FROM THE OTHER SIDE OF THE GAP: down on both knees, low, one hand on the floor, the right arm in under the slab. */
function reachThrough(g: Goals, w: PoseWorld): void {
  const L = w.leg, pull = Math.sin(w.time * 3.1) * 0.03 * L;
  g.hips.set(0.05 * L, 0.5 * L, -0.55 * L);
  g.lean = 66 * D; g.roll = -6 * D; g.turn = 14 * D;
  g.backLean = 14 * D; g.backRoll = -8 * D; g.backTurn = 12 * D;
  for (const s of [1, -1] as const) {
    const f = g.feet[s];
    f.at.set(0.17 * L * s, 0.13 * L, (s === 1 ? -0.98 : -1.12) * L); sole(f, w.clip.feet[s].turn, 6 * D * s, 78 * D); f.knee.set(0.1 * s, -1, 0.6); f.share = 1;
  }
  const [hl, hr] = [g.hands[1], g.hands[-1]];
  hl.at.set(0.3 * L, 0.085 * L, 0.14 * L); hl.along.set(0.2, -0.1, 1); hl.palm.set(0, -1, 0); hl.elbow.set(0.8, 0.2, -0.6); hl.share = 1; hl.fingers = -1;
  hr.at.set(-0.2 * L, 0.44 * L, 0.86 * L + pull); hr.along.set(-0.05, 0.08, 1); hr.palm.set(0.75, 0.65, 0); hr.elbow.set(-0.6, -0.6, -0.4); hr.share = 1; hr.fingers = -0.8;
}

/** Each pose, written into `g` (which starts as the last pose's numbers: every one sets all it uses). */
export const POSES: Readonly<Record<Exclude<CastPose, 'stand'>, (g: Goals, w: PoseWorld) => void>> = { fallen, helped, crouch, sit, reachThrough };
