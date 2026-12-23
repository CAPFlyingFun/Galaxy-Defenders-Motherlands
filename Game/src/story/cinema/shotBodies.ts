// ============================================================================
// shotBodies.ts -- WHO THE STORY'S CAMERA MUST NOT GO THROUGH: everyone on the set, as three simple shapes each.
//
//   HEAD    a ball a little bigger than a head and its hair
//   TRUNK   an upright post from the floor to just under the shoulders (over a shoulder the camera may go)
//   BELLY   a ball in front, as big as she is now (Joshua, 2026-12-23: Mary may be pregnant in later chapters; a two-shot
//           frames a big belly, it never goes through it)
//
// A camera place too near one of them is moved straight out from it. SOFTLY: the nearer it is the more it is moved, with no
// edge where the moving begins, so a camera travelling past somebody slides round them and never kinks.
// ============================================================================
import * as THREE from 'three';
import type { CastMember, StoryPlayer } from '../contracts';
import { clamp, ramp } from './picture';

/** Somebody the camera keeps out of, as they are this frame. */
export interface ShotBody {
  /** Where they stand, and the way their body faces. */
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** The middle of their head now (world). */
  readonly head: THREE.Vector3;
  /** How far their belly stands out in front of their middle now, metres (heroine `hands.bellyAhead()`); 0: not asked. */
  readonly belly?: number;
}

/** Everyone on the set as shot bodies, the played one first: for `ShotCamera.bodies` (asked each frame, nothing new made). */
export function bodiesOf(player: StoryPlayer, cast: ReadonlyMap<string, CastMember>, belly: () => number): () => readonly ShotBody[] {
  const all: ShotBody[] = [], known = new Map<CastMember, ShotBody>();
  const me: ShotBody = { get x() { return player.x; }, get z() { return player.z; }, get yaw() { return player.yaw; }, head: player.eye, get belly() { return belly(); } };
  return () => {
    all.length = 0;
    all.push(me);
    for (const m of cast.values()) {
      if (!m.shown) continue;
      let b = known.get(m);
      if (!b) { b = { get x() { return m.x; }, get z() { return m.z; }, get yaw() { return m.yaw; }, head: new THREE.Vector3() }; known.set(m, b); }
      m.head(b.head);
      all.push(b);
    }
    return all;
  };
}

/** GAME TUNING: how near the lens may come to each shape's middle (metres). */
const KEEP = {
  head: 0.24, trunk: 0.36,
  /** The trunk's post ends this far under the head's middle, faded over the next `fade`. */
  shoulders: 0.2, fade: 0.18,
  /** Past the front of a belly. */
  belly: 0.14,
  /** A flat front: under this a belly needs no ball of its own. */
  flat: 0.2,
} as const;
/** How suddenly a shape begins to push (bigger: nearer to a hard edge). */
const HARD = 6;

/** A distance kept at `least` or more, with no edge where it begins. */
export function soft(distance: number, least: number): number {
  if (least <= 0) return distance;
  return Math.pow(Math.pow(distance, HARD) + Math.pow(least, HARD), 1 / HARD);
}

const c = new THREE.Vector3();

/** Move `at` out of everyone here (in place). Returns how far it was moved. */
export function clearOfBodies(at: THREE.Vector3, bodies: readonly ShotBody[]): number {
  const x0 = at.x, y0 = at.y, z0 = at.z;
  for (const b of bodies) {
    const right = c.set(-Math.cos(b.yaw), 0, Math.sin(b.yaw));
    // the trunk: pushed out along the floor
    const tall = 1 - ramp(b.head.y - KEEP.shoulders - KEEP.fade, b.head.y - KEEP.shoulders, at.y);
    if (tall > 0) {
      let dx = at.x - b.x, dz = at.z - b.z, d = Math.hypot(dx, dz);
      if (d < 1e-4) { dx = right.x; dz = right.z; d = 1e-4; at.x = b.x; at.z = b.z; }
      const n = Math.hypot(dx, dz), to = soft(d, KEEP.trunk * tall);
      at.x = b.x + (dx / n) * to; at.z = b.z + (dz / n) * to;
    }
    // the belly, and the head: pushed out any way
    const belly = b.belly ?? 0;
    if (belly > KEEP.flat) {
      const round = clamp(belly * 0.45, 0.12, 0.26), ahead = belly - round;
      push(at, b.x + Math.sin(b.yaw) * ahead, b.head.y * 0.64, b.z + Math.cos(b.yaw) * ahead, round + KEEP.belly, right);
    }
    push(at, b.head.x, b.head.y, b.head.z, KEEP.head, right);
  }
  return Math.hypot(at.x - x0, at.y - y0, at.z - z0);
}

function push(at: THREE.Vector3, x: number, y: number, z: number, least: number, aside: THREE.Vector3): void {
  let dx = at.x - x, dy = at.y - y, dz = at.z - z, d = Math.hypot(dx, dy, dz);
  if (d > least * 3) return;
  if (d < 1e-4) { dx = aside.x; dy = 0; dz = aside.z; d = 1; at.set(x + dx * least, y, z + dz * least); return; }
  const k = soft(d, least) / d;
  at.set(x + dx * k, y + dy * k, z + dz * k);
}

/** Is anyone here (but these two heads) in the way of the line from the lens to what it looks at? How much, 0 .. 1. */
export function inTheWay(from: THREE.Vector3, to: THREE.Vector3, bodies: readonly ShotBody[], but: readonly THREE.Vector3[]): number {
  let worst = 0;
  const dx = to.x - from.x, dz = to.z - from.z, long = dx * dx + dz * dz;
  for (const b of bodies) {
    if (but.some((h) => Math.hypot(h.x - b.head.x, h.z - b.head.z) < 0.35)) continue;
    const k = long > 1e-6 ? clamp(((b.x - from.x) * dx + (b.z - from.z) * dz) / long) : 0;
    const d = Math.hypot(from.x + dx * k - b.x, from.z + dz * k - b.z);
    worst = Math.max(worst, 1 - ramp(0.3, 0.8, d));
  }
  return worst;
}
