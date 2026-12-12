// ============================================================================
// bodyBuild.ts -- HER BUILD (height, width, shape) laid on the fast body AS IT IS MADE, and her skeleton bound to it.
//
// Joshua, 2026-12-12 (TOTL card 02.01): "Basic height, body width and general body build controls... Ensure the
// customizations work with existing outfits, animations, pregnancy, live and frozen models, body contact, furniture
// interactions and cameras." (looks/appearance.ts says what each control asks for.)
//
// THE BUILDER'S OWN BUILD. Char_B's BUILD sliders (actor/bodyBuild.ts turns height, lengths, widths and sizes into
// amounts; view/bodyBuild.ts lays them on a skinned body) move two things that agree: each bone's REST place takes an
// offset (a longer thigh moves the knee and all below it down), and every point of her skin takes a matching REST-SPACE
// stretch, so the skin between two joints stretches evenly instead of tearing at its weight blends; her waist and hips
// widen her skin alone. It works on her body file and on his (the male base model), each measured by its own skeleton.
//
// WHY IT IS LAID ON ONCE AND HER SKELETON BOUND TO IT. In the builder's room the offsets stay on the bones and the rest
// is as the file made it. The fast body is read by a great deal that measures her REST through her skeleton's bind
// (`measureHuman(readBindJoints(...))`: her walk's legs, her feet's planting, her hands and arms, her seat, her lie, the
// posing player) and her SHAPED skin (her belly's egg, her breasts', her belt, her gear, her emblem, her hand pads). So
// here the build is laid on her points and her bones once, before any of that is made, and then her skeleton is BOUND
// AGAIN where her bones now stand: each point moved to where the builder's room would draw it standing (its bones'
// offsets and its stretch), and each bone's bind matrix set to its new rest. From then on she is simply a body with
// that build: everything after measures her as it would any body, and nothing has to know.
//
// A CHANGE OF BUILD MAKES HER AGAIN (main.ts `changeOutfit`: a few seconds, as an outfit changes).
//
// WHAT IS LEFT AS IT WAS: her body shapes' moves (her belly, bust and navel sizes, her four motion shapes) stay as the
// file has them: they lie on her trunk, whose bones a build only shifts (a longer torso moves her chest up, it does not
// turn it), so a move of her belly is the same move on a taller body. Her hair hangs on her skeleton with its own file's
// bind (fastHair.ts), so it rides her head's offset with no change. Her outfit's extra pieces (her sneakers, the strip
// across her cleavage) are bound to HER bind, so they are moved by the same rule as her skin (`moveOther`).
// ============================================================================
import * as THREE from 'three';
import { applyBuildToBones, applyBuildToMesh, buildMeshFields, prepareBuildRig } from '@charb/view/bodyBuild';
import { buildAmounts, isApprovedBuild, standingHeight, type BuildAmounts } from '@charb/actor/bodyBuild';
import { clampShape, defaultBodyShape } from '@charb/actor/bodyShape';
import { measureHuman } from '@charb/actor/humanSkeleton';
import { readBindJoints } from '@charb/view/HumanRig';
import { FACE_REST_SCALE } from '@charb/sarahlab/faceRig';
import { BELLY_TARGET } from '@charb/sarahlab/sarahLabTool';

/** The builder's build controls asked for (actor/bodyShape.ts keys: height cm, shoulders cm, waist %, hips %). */
export type BuildControls = Readonly<Record<string, number>>;

/** What laying a build did: how her height changed, and how to move anything else bound to her old bind. */
export interface LaidBuild {
  readonly amounts: BuildAmounts;
  /** Her standing height with the build over her height without it (1 for none). */
  readonly heightRatio: number;
  /** Her standing height with the build, metres (the builder's measure of her). */
  readonly height: number;
  /**
   * Move a geometry bound to her OLD bind (her skeleton's bones, her bind matrix) to where the build has it, in place:
   * each point by its own bones' moves. For her outfit's extra pieces.
   */
  moveOther(position: Float32Array, normal: Float32Array | null, skinIndex: ArrayLike<number>, skinWeight: ArrayLike<number>, bindMatrix?: THREE.Matrix4): void;
}

/** A unit's length in metres for a mesh, by its rest frame (the builder's own `metresPerUnitOf`, SarahLabScene.ts). */
function metresPerUnitOf(mesh: THREE.SkinnedMesh, root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  const sk = mesh.skeleton, bone = sk.bones[0];
  const skin = new THREE.Matrix4().copy(mesh.bindMatrix).invert().multiply(bone.matrixWorld).multiply(sk.boneInverses[0]).multiply(mesh.bindMatrix);
  const rest = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld).multiply(skin);
  return new THREE.Vector3().setFromMatrixColumn(rest, 1).length();
}

/**
 * Lay a build on her, in place: her shaped points and directions (`shape.position`, `shape.normal`, in her bind's space),
 * her skeleton's bones and its bind. Null (and nothing touched) for no build, or a build that comes out as none.
 *
 * @param skin      her skin as the body file made it (its geometry still the file's: its rest points and body shapes)
 * @param root      the body file's scene (her skeleton's root, not yet under the game's)
 * @param controls  the builder's build controls asked for
 * @param shape     her baked look's points, directions and bones (what the fast body is made from)
 * @param male      his body (the male base model): his units by his rest frame, as the builder measures them
 */
export function layBuild(
  skin: THREE.SkinnedMesh, root: THREE.Object3D, controls: BuildControls | null,
  shape: { position: Float32Array; normal: Float32Array; skinIndex: ArrayLike<number>; skinWeight: ArrayLike<number> },
  male: boolean,
): LaidBuild | null {
  if (!controls) return null;
  const geometry = skin.geometry;
  // her bones at her bind exactly (the build's rest is captured from where they stand)
  skin.skeleton.pose();
  root.updateMatrixWorld(true);
  const joints = measureHuman(readBindJoints(skin)).joints;
  // (her rest points UNPACKED: the body file stores them packed as whole numbers, which three.js reads back through
  //  getX; its raw array is the packed numbers, in the thousands -- read as points, her hips' field was 3 m long)
  const filePosition = geometry.getAttribute('position');
  const basePos = new Float32Array(filePosition.count * 3);
  for (let i = 0; i < filePosition.count; i++) { basePos[i * 3] = filePosition.getX(i); basePos[i * 3 + 1] = filePosition.getY(i); basePos[i * 3 + 2] = filePosition.getZ(i); }
  const metres = male ? metresPerUnitOf(skin, root) : FACE_REST_SCALE;
  const rig = prepareBuildRig(skin, basePos, joints, metres);
  const amounts = buildAmounts(clampShape({ ...defaultBodyShape(), ...controls }), rig.measure);
  if (isApprovedBuild(amounts)) return null;
  // (her waist and hips widen from her rest at a 0 % belly, as the builder's room does: `slimRest`)
  const bellyAt = skin.morphTargetDictionary?.[BELLY_TARGET];
  const bellyMove = bellyAt === undefined ? undefined : geometry.morphAttributes.position?.[bellyAt];
  let girthRef: Float32Array | undefined;
  if (bellyMove && geometry.morphTargetsRelative) {
    girthRef = basePos.slice();
    for (let i = 0; i < Math.min(bellyMove.count, girthRef.length / 3); i++) { girthRef[i * 3] += bellyMove.getX(i); girthRef[i * 3 + 1] += bellyMove.getY(i); girthRef[i * 3 + 2] += bellyMove.getZ(i); }
  }
  const fields = buildMeshFields(rig, skin, basePos, girthRef);

  // 1. her points stretched in her rest's space (the builder's field, on her look's shaped points)
  applyBuildToMesh(fields, amounts, shape.position, shape.normal, true);

  // 2. her bones offset (and her head, hands and feet sized), and what each bone's move is at rest: the matrix three.js
  //    would skin a point with on that bone, standing, with her old bind
  const bindMatrix = skin.bindMatrix.clone();
  const bones = skin.skeleton.bones, inverses = skin.skeleton.boneInverses;
  applyBuildToBones(rig, amounts);
  root.updateMatrixWorld(true);
  // (each bone's move in the skeleton's own space: its offset rest times its OLD bind; a mesh bound with another bind
  //  matrix, an extra piece, sees it through its own)
  const worldMoves = bones.map((bone, k) => new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, inverses[k]));
  const movesFor = (bind: THREE.Matrix4): { moves: THREE.Matrix4[]; turns: THREE.Matrix3[] } => {
    const inverse = bind.clone().invert();
    const moves = worldMoves.map((m) => new THREE.Matrix4().multiplyMatrices(inverse, m).multiply(bind));
    return { moves, turns: moves.map((m) => new THREE.Matrix3().setFromMatrix4(m)) };
  };
  const own = movesFor(bindMatrix);

  // 3. every point to where those moves carry it (each by its own four bones), its direction with it
  const moveOther = (position: Float32Array, normal: Float32Array | null, skinIndex: ArrayLike<number>, skinWeight: ArrayLike<number>, bind?: THREE.Matrix4): void => {
    const { moves, turns } = bind ? movesFor(bind) : own;
    const p = new THREE.Vector3(), q = new THREE.Vector3(), out = new THREE.Vector3(), n = new THREE.Vector3(), nOut = new THREE.Vector3(), r = new THREE.Vector3();
    const count = position.length / 3;
    for (let v = 0; v < count; v++) {
      p.fromArray(position, v * 3);
      out.set(0, 0, 0); nOut.set(0, 0, 0);
      if (normal) n.fromArray(normal, v * 3);
      let total = 0;
      for (let j = 0; j < 4; j++) {
        const w = skinWeight[v * 4 + j];
        if (!(w > 0)) continue;
        const k = skinIndex[v * 4 + j];
        total += w;
        out.addScaledVector(q.copy(p).applyMatrix4(moves[k]), w);
        if (normal) nOut.addScaledVector(r.copy(n).applyMatrix3(turns[k]), w);
      }
      if (!(total > 0)) continue;
      out.divideScalar(total).toArray(position, v * 3);
      if (normal) nOut.normalize().toArray(normal, v * 3);
    }
  };
  moveOther(shape.position, shape.normal, shape.skinIndex, shape.skinWeight);

  // 4. her skeleton bound again where her bones now stand: each bone's bind its new rest (so a point at its new place,
  //    skinned standing, stays there: inverse(bindMatrix) x bone x boneInverse x bindMatrix = identity)
  for (let k = 0; k < bones.length; k++) inverses[k].copy(bones[k].matrixWorld).invert();
  // (her body file's own rest points follow too, for anything that still reads them before the file is let go)
  {
    const fileIdx = geometry.getAttribute('skinIndex'), fileW = geometry.getAttribute('skinWeight');
    if (fileIdx && fileW) {
      const fp = basePos.slice();
      applyBuildToMesh(fields, amounts, fp, null, true);
      // (with the moves of the OLD bind, captured above, before the bones' binds were changed; its bones and weights read
      //  unpacked as its points are)
      const n = fileIdx.count, idx = new Float32Array(n * 4), w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { idx[i * 4 + j] = fileIdx.getComponent(i, j); w[i * 4 + j] = fileW.getComponent(i, j); }
      moveOther(fp, null, idx, w);
      for (let i = 0; i < filePosition.count; i++) filePosition.setXYZ(i, fp[i * 3], fp[i * 3 + 1], fp[i * 3 + 2]);
      filePosition.needsUpdate = true;
    }
  }
  const height = standingHeight(amounts, rig.measure);
  return { amounts, height, heightRatio: height / Math.max(1e-6, rig.measure.height), moveOther };
}
