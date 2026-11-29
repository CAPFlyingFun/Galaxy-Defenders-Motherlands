// ============================================================================
// poseLibrary.ts -- EVERY POSE AND CLIP THE GAME KNOWS, IN THE BUILDER'S OWN FORMAT.
// (Joshua, 2026-11-26: "copy and import Beyond Extinction's animation/pose
// builder in the game so I can save my own poses and animations and upload to
// you to save in the game, then you can just do animations between different
// poses".)
//
// THERE IS ONE FORMAT, THE CHARACTER BUILDER'S (Char_B, since v0.9.79): a pose is
// a `PoseSpec` (Char_B actor/poseLibrary.ts: its joints' angles in a clinician's
// degrees by what each joint IS, actor/bodyAngles.ts), a clip is a `PoseClip`
// (actor/poseClip.ts: poses at times, eased), and a file is `ccbs-poses.json`
// (sarahlab/poseStore.ts: `{ format: 'ccbs-poses', version: 1, poses, clips }`).
// Nothing here is a copy of it: the game reads the builder's own code through the
// @charb alias, so a pose made in CCBS plays in the game and one made in the
// game's pose builder (pose-lab.html) opens in CCBS.
//
// WHERE THEY COME FROM, in this order (a later one with the same id wins):
//   1. THE BUILDER'S LIBRARY (Char_B data/poses: the core sixteen today, his
//      other sheets as its agent adds them): comes with every builder copy.
//   2. FILES SHIPPED WITH THE GAME: every `ccbs-poses.json` file in
//      `Game/src/heroine/poses/library/` (a pose file Joshua sends is saved there
//      under a name of its own, and is in the next build). Read strictly, by the
//      builder's own readers, as a file from a phone is.
//   3. HIS OWN, ON THIS DEVICE: the builder's own store (`createPoseStore`), under
//      its own key in this site's local storage. The game and CCBS are on the same
//      site, so a pose he saves in either is in the other's list too.
// ============================================================================
import { POSES } from '@charb/data/poses';
import type { PoseClip } from '@charb/actor/poseClip';
import type { PoseSpec } from '@charb/actor/poseLibrary';
import { POSE_FILE_FORMAT, createPoseStore, readClip, readPose, type PoseStore } from '@charb/sarahlab/poseStore';

// ---------------------------------------------------------------------------- 2. the files shipped with the game

/** Every JSON file in ./library/, read at build time (Vite puts their contents in the game's code: a few KB each). */
const FILES = import.meta.glob('./library/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

/** What a shipped file held, and what could not be read in it (a refused pose is said in the console, never thrown). */
function readShipped(): { poses: PoseSpec[]; clips: PoseClip[] } {
  const poses: PoseSpec[] = [], clips: PoseClip[] = [];
  for (const [path, data] of Object.entries(FILES)) {
    const file = data as { format?: unknown; poses?: unknown; clips?: unknown };
    if (!file || file.format !== POSE_FILE_FORMAT) { console.warn(`[poses] ${path} is not a ccbs-poses file: left out`); continue; }
    (Array.isArray(file.poses) ? file.poses : []).forEach((raw, i) => {
      const pose = readPose(raw);
      if (pose) poses.push(pose); else console.warn(`[poses] ${path}: pose ${i + 1} refused (the builder's reader: poseStore.ts readPose)`);
    });
    (Array.isArray(file.clips) ? file.clips : []).forEach((raw, i) => {
      const clip = readClip(raw);
      if (clip) clips.push(clip); else console.warn(`[poses] ${path}: clip ${i + 1} refused (poseStore.ts readClip)`);
    });
  }
  return { poses, clips };
}
const SHIPPED = readShipped();
/** The poses and clips shipped with the game (Game/src/heroine/poses/library/*.json). */
export const SHIPPED_POSES: readonly PoseSpec[] = Object.freeze(SHIPPED.poses);
export const SHIPPED_CLIPS: readonly PoseClip[] = Object.freeze(SHIPPED.clips);

// ---------------------------------------------------------------------------- 3. his own, on this device

let store: PoseStore | null = null;
/** The builder's own store of his poses and clips on this device (made the first time it is asked for). */
export function deviceStore(): PoseStore {
  store ??= createPoseStore();
  return store;
}

// ---------------------------------------------------------------------------- all of them

/** The builder's library and the poses shipped with the game (not his own): what the pose builder drops in as keys. */
export function libraryPoses(): readonly PoseSpec[] {
  return [...POSES, ...SHIPPED_POSES];
}
/** Every pose: the builder's library, the game's shipped ones, his own on this device. */
export function allPoses(): readonly PoseSpec[] {
  return [...POSES, ...SHIPPED_POSES, ...deviceStore().poses()];
}
/** Every clip: the game's shipped ones and his own on this device (the builder ships none: "animations are the game's"). */
export function allClips(): readonly PoseClip[] {
  return [...SHIPPED_CLIPS, ...deviceStore().clips()];
}
/** A pose by its id (the last one of that id: his own over the game's over the builder's). */
export function findPose(id: string): PoseSpec | undefined {
  const all = allPoses();
  for (let i = all.length - 1; i >= 0; i--) if (all[i].id === id) return all[i];
  return undefined;
}
/** A clip by its id. */
export function findClip(id: string): PoseClip | undefined {
  const all = allClips();
  for (let i = all.length - 1; i >= 0; i--) if (all[i].id === id) return all[i];
  return undefined;
}
