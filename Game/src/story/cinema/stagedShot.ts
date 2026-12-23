// ============================================================================
// stagedShot.ts -- A SHOT WORKED OUT AS IT RUNS, and how a face is placed in the picture.
//
// contracts.ts `Shot` says two places and a straight move between them. That is enough for most; a camera swinging round
// somebody, rising while it turns, or pulling back for sixty metres is not a straight line. A STAGED shot works its picture
// out each frame from people as they stand now. It is still a `Shot` (a `from` and a `look`, true at its beginning), so a
// script or a later camera that knows nothing of this can play it.
//
// PLACING A FACE (`place`). The picture is 932 x 430 on Joshua's phone: very wide, with the subtitle along its bottom fifth.
// So a face goes a little ABOVE the middle, and to one side with room in front of it. Places are shares of the picture: x -1
// (left edge) .. 1 (right), y -1 (bottom) .. 1 (top).
// ============================================================================
import * as THREE from 'three';
import type { Shot, StoryPoint } from '../contracts';
import { clamp, ease, type Picture } from './picture';

/** What a staged shot is told each frame. */
export interface Take {
  /** How far through its move it is, 0 .. 1 (eased already; always 1 if it has no `seconds`). */
  readonly k: number;
  /** Seconds since it began. */
  readonly t: number;
  /** The picture's shape: width / height. */
  readonly aspect: number;
}

export interface StagedShot extends Shot {
  /** The picture now: `out` holds what it was a frame ago (its place, its way, its lens), to be written over. */
  readonly stage: (out: Picture, take: Take) => void;
  /**
   * A point that is always in the open (a head), for keeping the camera out of the walls: it is brought in along the line
   * from here. Without it, what the shot looks at is used.
   */
  readonly anchor?: StoryPoint;
}
export const isStaged = (shot: Shot): shot is StagedShot => 'stage' in shot;

/** Where a face sits in the picture: right or left of the middle, and above it. */
export interface Placing { readonly x: number; readonly y: number }
/** The usual height for a pair of eyes: over the middle, clear of the subtitle. */
export const EYES_UP = 0.24;

/** The lens (degrees, up and down) that shows `metres` of height at this distance. */
export const lensFor = (metres: number, distance: number, narrowest = 16, widest = 58): number =>
  clamp(THREE.MathUtils.radToDeg(2 * Math.atan(metres / 2 / Math.max(0.05, distance))), narrowest, widest);

/** Half the picture's width at one metre, for a lens. */
export const halfWide = (fov: number, aspect: number): number => Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect;

/** Turn the picture (from where it is) so this point sits at that place in it. */
export function place(out: Picture, point: THREE.Vector3, at: Placing, aspect: number): void {
  out.aimAt(point);
  const tall = Math.tan(THREE.MathUtils.degToRad(out.fov) / 2);
  // (a point right of the middle: the camera turned left of it; yaw grows to the LEFT, as +X is on her left)
  out.yaw += Math.atan(at.x * tall * aspect);
  out.pitch -= Math.atan(at.y * tall);
}

/** Make a staged shot; `from` and `look` are read off its first picture. */
export function staged(make: () => Picture, stage: StagedShot['stage'], more: Omit<Shot, 'from' | 'look'> & { anchor?: StoryPoint } = {}): StagedShot {
  const first = make(), at = new THREE.Vector3(), look = new THREE.Vector3();
  const begin = (): void => stage(first, { k: more.seconds ? 0 : 1, t: 0, aspect: 2.17 });
  return {
    ...more, stage,
    from: () => { begin(); return at.copy(first.at); },
    look: () => { begin(); return first.way(look).multiplyScalar(3).add(first.at); },
  };
}

/** How far through its move a shot is, eased. */
export const through = (shot: Shot, t: number): number => (shot.seconds ? ease(t / shot.seconds) : 1);
