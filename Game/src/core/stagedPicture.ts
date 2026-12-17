// =====================================================================================================================
// stagedPicture.ts -- THE FIRST PICTURE DRAWN IN STAGES, A PAUSE BETWEEN EACH.
//
// Joshua, 2026-12-10 (v0.2.197 on his iPhone, the Homestead Lab, a test map taken out in v0.2.212: one start of three was closed by the phone at "Drawing
// the first picture…", 24.7 s in, ~44 MB on the graphics chip so far; it started fine after): "maybe the fix is also a
// slight pause when loading each item like a house, texture, furniture, etc…. Just add maybe a 1s pause between each
// item but don't have to show the pause visually each time… just have it hold on that one until next item starts to
// load".
//
// WHY THE FIRST PICTURE: everything the game made while it loaded is only sent to the graphics chip when it is first
// drawn. three.js uploads a mesh's points, its pictures and its shader the first time a frame draws it, so the game's
// first frame sent EVERYTHING at once: on the Homestead Lab the house's 66 pieces (174,000 points, 23 pictures), Mary
// (104,000 points and her packed pictures) and John (42,000) in one go. That one frame is the moment memory jumps the
// most, and the moment the phone closed it.
//
// NOW the scene is drawn several times behind the splash before the game starts, ONE ITEM MORE EACH TIME: each
// character on their own, and the house (or the island, or the town) in parts of about 60,000 points (whole meshes; on
// the homes each mesh is one material, so its pictures go up with it). After each picture a pause of a second
// (loadPace.ts `loadBreak`), so the page can settle before the next item goes up. The splash keeps one line, "Drawing
// the first picture (2 of 6)…" (the start log keeps it too, so a start the phone closes here says which item).
//
// Things out of the camera's view are sent up too (their view test is turned off for these pictures, then put back),
// so the game's own first frame has nothing left to send. Things hidden at the start (the pop-up toilets, her light
// hair) stay hidden and go up the first time they are shown, as before: they are small.
// =====================================================================================================================
import * as THREE from 'three';
import { loadBreak } from './loadPace';

/** About how many points one stage sends up (a character is always a stage of its own, whatever her size). */
export const STAGE_POINTS = 60000;

/** One stage: what is shown for it, and how many points it holds. */
interface Stage { readonly objects: THREE.Object3D[]; points: number }

/** How many points an object and everything under it holds (its meshes', lines' and points' own), counting only the visible. */
function pointsIn(root: THREE.Object3D): number {
  let points = 0;
  root.traverseVisible((o) => {
    const geometry = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (geometry?.getAttribute) points += geometry.getAttribute('position')?.count ?? 0;
  });
  return points;
}

/** Whether an object holds a skinned mesh (a character): such a thing is drawn whole, never split. */
function holdsSkin(root: THREE.Object3D): boolean {
  let skinned = false;
  root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned = true; });
  return skinned;
}

/**
 * THE STAGES for a scene: its visible top-level things, a big one with no character in it split into its own parts (one
 * level down), each character a stage of its own, the rest packed in order into stages of about STAGE_POINTS points.
 * Lights and empty groups are not staged (they hold no points: they stay as they are).
 */
export function stagesOf(scene: THREE.Scene, most = STAGE_POINTS): Stage[] {
  // (the units: whole things, or the parts of a big one)
  const units: { object: THREE.Object3D; points: number; whole: boolean }[] = [];
  for (const child of scene.children) {
    if (!child.visible) continue;
    const points = pointsIn(child);
    if (points === 0) continue;
    if (holdsSkin(child)) { units.push({ object: child, points, whole: true }); continue; }
    if (points > most * 1.5 && child.children.length > 1) {
      for (const part of child.children) {
        if (!part.visible) continue;
        const partPoints = pointsIn(part);
        if (partPoints > 0) units.push({ object: part, points: partPoints, whole: false });
      }
      // (anything drawn by the big thing itself, not its parts: a mesh with parts under it)
      const own = (child as THREE.Mesh).geometry?.getAttribute?.('position')?.count ?? 0;
      if (own > 0) units.push({ object: child, points: own, whole: false });
      continue;
    }
    units.push({ object: child, points, whole: false });
  }
  // (packed in order: a character alone; the rest together up to `most` points a stage)
  const stages: Stage[] = [];
  let open: Stage | null = null;
  for (const unit of units) {
    if (unit.whole) { stages.push({ objects: [unit.object], points: unit.points }); open = null; continue; }
    if (!open || open.points + unit.points > most) { open = { objects: [], points: 0 }; stages.push(open); }
    open.objects.push(unit.object);
    open.points += unit.points;
  }
  return stages;
}

/**
 * Draw the scene's first picture in stages behind the splash: every staged thing hidden, then shown back one stage at a
 * time, the scene drawn after each (sending that stage up to the graphics chip) and a second's pause before the next.
 * Everything is left exactly as it was (shown, hidden, its view test). `told(n, of)` before each stage, for the splash.
 */
export async function drawInStages(
  renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera,
  told?: (stage: number, of: number) => void, pause: () => Promise<void> = () => loadBreak(),
): Promise<number> {
  const stages = stagesOf(scene);
  if (stages.length <= 1) return stages.length;
  // (each staged thing hidden first; every mesh under it drawn whatever the camera sees, to be put back after)
  const culled: { mesh: THREE.Object3D; was: boolean }[] = [];
  for (const stage of stages) {
    for (const object of stage.objects) {
      object.visible = false;
      object.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints) { culled.push({ mesh: o, was: o.frustumCulled }); o.frustumCulled = false; } });
    }
  }
  try {
    for (let i = 0; i < stages.length; i++) {
      told?.(i + 1, stages.length);
      for (const object of stages[i].objects) object.visible = true;
      renderer.render(scene, camera);
      // (the pause after the last one too: the game's own first frame comes next, and it should find the page settled)
      await pause();
    }
  } finally {
    // (whatever happened, everything shown again and its view test as it was)
    for (const stage of stages) for (const object of stage.objects) object.visible = true;
    for (const { mesh, was } of culled) mesh.frustumCulled = was;
  }
  return stages.length;
}
