// ============================================================================
// castManners.ts -- WHAT MAKES EACH OF THEM THEMSELF while nothing is asked of them: how they stand, what they look at, how
// they talk with their hands. One entry a person; the models can be the same and you would still know who is who.
//
//   MARCUS  calm and square: both feet planted, his tablet on his arm, looking from one of his people to the next, then down
//           at the tablet. One hand moves when he talks, not much.
//   LENA    quick: her weight on one leg, leaning in to what she looks at, the scanner up, her eyes never on one thing for
//           two seconds. Talks with both hands.
//   THEO    still: feet close, hands down, his head slowly along the rock. Talks with nothing but a lift of the chin.
//   DANA    easy: her weight on one hip, in no hurry.
//
// All of it is laid over the idle clip (its breathing) while they stand, and fades out as they walk. Lengths are in lengths
// of their own leg (as castPoses.ts), angles in degrees here because they are easier to picture.
// ============================================================================
import * as THREE from 'three';
import type { CastProp, CharacterId } from '../contracts';
import type { Goals } from './castPoses';
import type { Side } from './castRig';

export interface Manner {
  /** Each foot this much further out, the left this much ahead; the toes turned out (degrees). */
  readonly apart: number; readonly ahead: number; readonly toes: number;
  /** Their weight goes from foot to foot this far, about once in so many seconds; and rests this far to one side. */
  readonly shift: number; readonly shiftSeconds: number; readonly rests: number;
  /** Leaning in from the hips, and the back over it (degrees). */
  readonly lean: number; readonly back: number;
  /** A look lasts this long (seconds, shortest and longest), goes this far aside, and this far up and down (degrees). */
  readonly look: { readonly from: number; readonly to: number; readonly aside: number; readonly up: number; readonly down: number };
  /** How quickly the head gets there (bigger is quicker), how often it goes to the player when he is near, to what they hold, and
   *  to one of the others, wherever they are in the room. */
  readonly quick: number; readonly notices: number; readonly reads: number; readonly minds: number;
  /** Talking: how big the hands' beats are (0: none), how quick, and how much the head goes with it (degrees). */
  readonly talk: { readonly hands: number; readonly quick: number; readonly head: number };
}

export const MANNERS: Readonly<Partial<Record<CharacterId, Manner>>> = {
  marcus: { apart: 0.05, ahead: 0, toes: 6, shift: 0.02, shiftSeconds: 11, rests: 0, lean: 0, back: -2, look: { from: 2.6, to: 4.8, aside: 55, up: 6, down: 8 }, quick: 4.5, notices: 0.45, reads: 0.4, minds: 0.7, talk: { hands: 0.6, quick: 0.9, head: 3.2 } },
  lena: { apart: 0.0, ahead: 0.16, toes: 3, shift: 0.05, shiftSeconds: 5, rests: 0.04, lean: 7, back: 6, look: { from: 0.6, to: 1.7, aside: 42, up: 28, down: 22 }, quick: 9, notices: 0.25, reads: 0.3, minds: 0.06, talk: { hands: 1, quick: 1.5, head: 5 } },
  theo: { apart: -0.06, ahead: 0, toes: 2, shift: 0.008, shiftSeconds: 17, rests: 0, lean: 0, back: 1, look: { from: 4, to: 7.5, aside: 38, up: 26, down: 4 }, quick: 1.9, notices: 0.2, reads: 0, minds: 0.05, talk: { hands: 0, quick: 0.7, head: 2 } },
  dana: { apart: 0.0, ahead: 0.05, toes: 5, shift: 0.045, shiftSeconds: 8, rests: 0.05, lean: 0, back: 0, look: { from: 1.8, to: 3.8, aside: 45, up: 6, down: 10 }, quick: 5.5, notices: 0.6, reads: 0.25, minds: 0.3, talk: { hands: 0.7, quick: 1.1, head: 4 } },
};
/** Anyone without an entry of their own. */
export const PLAIN: Manner = MANNERS.dana!;

const D = Math.PI / 180;
const turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

/** STANDING THEIR WAY: laid over the clip's goals, by `share` (0 walking .. 1 standing). */
export function stand(g: Goals, m: Manner, L: number, time: number, share: number): void {
  if (share <= 0.001) return;
  // (from one foot to the other, resting on each a while: a slow wave with its top and bottom flattened)
  const wave = Math.tanh(2.4 * Math.sin((time / m.shiftSeconds) * Math.PI * 2) + 0.8 * Math.sin((time / m.shiftSeconds) * 2.3 + 1));
  const aside = (m.rests + m.shift * wave) * L * share;
  g.hips.x += aside;
  g.hips.y -= (Math.abs(aside) * 0.22 + (Math.abs(m.ahead) * 0.06 + Math.max(0, m.apart) * 0.05) * L * share);
  g.roll -= (aside / L) * 0.95;
  g.backRoll += (aside / L) * 1.25;
  g.lean += m.lean * D * share;
  g.hips.z -= Math.sin(m.lean * D) * 0.3 * L * share;
  g.backLean += m.back * D * share;
  for (const s of [1, -1] as const) {
    const f = g.feet[s];
    f.share = 1;
    f.at.x += m.apart * L * s * share;
    f.at.z += (m.ahead * L * (s === 1 ? 0.6 : -0.4)) * share;
    f.turn.premultiply(turn.setFromAxisAngle(UP, m.toes * D * s * share));
    f.knee.set(0.1 * s, 0, 1);
  }
}

/** WHERE THE HAND GOES for what it holds; `up` 0 (at ease) .. 1 (reading it, or pointing it at what they look at: `way`). */
export function carry(g: Goals, prop: CastProp, side: Side, L: number, up: number, way: THREE.Vector3, share: number): void {
  if (prop === 'none' || share <= 0.001) return;
  const h = g.hands[side], s = side;
  if (prop === 'tablet') {
    h.at.set(0.2 * s, 1.3 + 0.08 * up, 0.27 + 0.05 * up).multiplyScalar(L);
    h.along.set(-0.8 * s, 0.05, 0.62); h.palm.set(-0.12 * s, 0.86, -0.5 - 0.15 * up); h.elbow.set(0.55 * s, -1, -0.45); h.fingers = 1;
  } else if (prop === 'scanner') {
    h.at.set(0.25 * s - 0.07 * s * up, 1.2 + 0.3 * up, 0.36 + 0.14 * up).multiplyScalar(L);
    h.along.set(-0.12 * s, -0.1, 1).lerp(way, up * 0.85); h.palm.set(-0.45 * s, 0.9, 0); h.elbow.set(0.55 * s, -1, -0.35); h.fingers = 1;
  } else {
    h.at.set(0.2 * s, 1.36 + 0.06 * up, 0.33).multiplyScalar(L);
    h.along.set(-0.35 * s, 0.12, 1); h.palm.set(-1, 0, 0).multiplyScalar(s); h.elbow.set(0.4 * s, -1, -0.4); h.fingers = 1;
  }
  h.share = share;
}
