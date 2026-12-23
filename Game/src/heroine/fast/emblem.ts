// ============================================================================
// emblem.ts -- THE A.R.C.H. EMBLEM ON A SUIT'S CHEST, drawn LIVE by her skin's
// shader (outfitMaterial.ts), never baked into her picture.
//
// WHY LIVE. Her outfit is a baked picture of her skin (bakedLook.ts), and on
// Joshua's phone it is drawn at 1024 pixels a side (core/textureSizes.ts). The
// board's emblem is about 6 cm across on her chest: in that picture it would be
// about 20 pixels wide, a smudge with its letters gone. Painted by the builder
// as a mask it came out ragged too (v0.2.159: "a small painted shape comes out
// ragged"; a painted shape is only as fine as her skin's points). So the
// emblem is its OWN small picture (public/emblems/arch-emblem.png, 512 x 512,
// made by scripts/make_arch_emblem.py) laid on her chest by her shader for
// every pixel, as a sticker would be: sharp at any texture size and any
// distance (the picture's own smaller copies keep it calm far off).
//
// HOW IT IS LAID ON. Like the live knit and the prints, by WHERE HER SKIN WAS
// AS BAKED (shapedBody.ts `knitRest`: every point's place in her baked shape,
// which rides her skin as she moves and as her belly grows). A FRAME is found
// once, when she is made (`emblemFrame`, below): a point on the front of her
// upper chest, the way her skin faces there, her up and her left. Each pixel's
// baked place is measured from that point along her left (the picture's
// across) and her up (its height), divided by the emblem's width: that is where
// in the picture it reads. Only skin that faces the same way as the frame, and
// lies within a few centimetres of it front to back, takes it (so it never
// shows through on her back or on an arm in front of her).
//
// WHERE (GAME TUNING, per look in looks/gear.ts `clothShine.emblem`): `down`
// metres under the base of her neck, `left` metres to her left (as she faces:
// on the board it is on the wearer's left chest), `width` metres across.
// ============================================================================
import * as THREE from 'three';

/** The emblem's picture (in public/): the mark in its red channel, the letters in its green (make_arch_emblem.py). */
export const EMBLEM_PICTURE = 'emblems/arch-emblem.png';

/** One suit's emblem: its colours and where it sits (looks/gear.ts). */
export interface EmblemStyle {
  /** The mark's colour (the suit's accent) and the letters' ('#rrggbb'). */
  readonly mark: string;
  readonly text: string;
  /** How wide it is (metres), how far under the base of her neck its middle is, and how far to her left. */
  readonly width: number;
  readonly down: number;
  readonly left: number;
}

/** Where the emblem lies on her skin as baked (her skin model's own units): see `emblemFrame`. */
export interface EmblemFrame {
  /** The middle of the emblem, on the front of her skin. */
  readonly centre: THREE.Vector3;
  /** Her left and her up along her skin there, each divided by the emblem's width (one width = 1 across the picture). */
  readonly across: THREE.Vector3;
  readonly up: THREE.Vector3;
  /** The way her skin faces there (unit length). */
  readonly facing: THREE.Vector3;
  /** How far in front of or behind the middle her skin may be and still take it (her model's units). */
  readonly depth: number;
}

/** GAME TUNING: how near the line out of her chest a point must be to count as on it, and how far round the middle her skin's facing is averaged (metres). */
const FIND = Object.freeze({ nearLine: 0.012, facingRound: 0.02, depth: 0.03 });

/**
 * THE EMBLEM'S FRAME, worked out once from her baked shape and her bones' places as she was bound.
 *
 * @param rest     her skin's points as baked (her model's units; x y z in a row), as `knitRest` holds them
 * @param normal   the way each of those points faces, as baked
 * @param neck     the base of her neck, and her two shoulder joints, in the same space (`jointAtBind`)
 * @param unitsPerMetre  her model's units in a metre
 * @returns null if no skin was found in front of her chest (then there is no emblem)
 */
export function emblemFrame(
  rest: Float32Array, normal: Float32Array, neck: THREE.Vector3, shoulderL: THREE.Vector3, shoulderR: THREE.Vector3,
  style: EmblemStyle, unitsPerMetre: number,
): EmblemFrame | null {
  // her up is her model's +y (her feet are its lowest y: bakedLook.ts); her left, from her right shoulder to her left,
  // kept level; and so the way she faces (a left-handed turn of her left about her up: left x up)
  const up = new THREE.Vector3(0, 1, 0);
  const left = new THREE.Vector3().subVectors(shoulderL, shoulderR).setY(0).normalize();
  const forward = new THREE.Vector3().crossVectors(left, up).normalize();
  // the spot, behind her skin: under the base of her neck and to her left
  const u = unitsPerMetre;
  const spot = neck.clone().addScaledVector(left, style.left * u).addScaledVector(up, -style.down * u);
  // THE FRONT OF HER SKIN there: of the points within `nearLine` of the line out of her chest through the spot, the
  // one furthest forward (her skin's outermost layer: no arm hangs in front of her upper chest)
  const p = new THREE.Vector3(), off = new THREE.Vector3();
  let best = -1, bestAhead = -Infinity;
  const near = FIND.nearLine * u;
  for (let i = 0; i < rest.length / 3; i++) {
    p.fromArray(rest, i * 3);
    off.subVectors(p, spot);
    const ahead = off.dot(forward);
    if (ahead < 0) continue;
    // (its distance from the line: what is left of `off` once its part along the line is taken away)
    if (off.addScaledVector(forward, -ahead).lengthSq() > near * near) continue;
    if (ahead > bestAhead) { bestAhead = ahead; best = i; }
  }
  if (best < 0) return null;
  const centre = new THREE.Vector3().fromArray(rest, best * 3);
  // THE WAY HER SKIN FACES there: her baked directions averaged over a small round patch (one point's alone wobbles)
  const facing = new THREE.Vector3(), n = new THREE.Vector3();
  const round = FIND.facingRound * u;
  for (let i = 0; i < rest.length / 3; i++) {
    if (p.fromArray(rest, i * 3).distanceToSquared(centre) > round * round) continue;
    n.fromArray(normal, i * 3);
    if (n.dot(forward) > 0) facing.add(n);
  }
  if (facing.lengthSq() < 1e-12) facing.copy(forward);
  facing.normalize();
  // the picture's across and up, along her skin there (square to the way it faces), one emblem width = 1
  const acrossDir = left.clone().addScaledVector(facing, -left.dot(facing)).normalize();
  const upDir = new THREE.Vector3().crossVectors(facing, acrossDir).normalize();
  const width = style.width * u;
  return { centre, across: acrossDir.divideScalar(width), up: upDir.divideScalar(width), facing, depth: FIND.depth * u };
}

/** A joint's place as she was bound, in her skin model's own space (where `knitRest` is): from the skeleton's inverses. */
export function jointAtBind(skin: THREE.SkinnedMesh, boneIndex: number): THREE.Vector3 {
  // (a bone's inverse turns the bound world into its own space; inverted, its origin is where the bone was bound; the
  //  skin's bind matrix, inverted, takes that back into the model's own space. NOT `skin.bindMatrixInverse`: three.js
  //  sets that one to where the skin STANDS each frame. The two were the same until a height or build was laid on her
  //  (bodyBuild.ts), and then Mary's emblem was looked for 0.8 m too low and lay on her thigh, 2026-12-23.)
  const bound = new THREE.Matrix4().copy(skin.skeleton.boneInverses[boneIndex]).invert();
  return new THREE.Vector3().setFromMatrixPosition(bound).applyMatrix4(skin.bindMatrix.clone().invert());
}

/**
 * THE EMBLEM IN HER SHADER (outfitMaterial.ts puts it right after her colour is read): where this pixel's baked place
 * falls in the picture, and its mark and letters painted over her suit there in their colours. `emblemOn` (0..1) says how
 * much of it is here, for her shine (it is printed: a little glossier than the cloth).
 */
export const EMBLEM_GLSL = `
vec3 emblemD = vKnitRest - emblemCentre;
vec2 emblemUv = vec2(dot(emblemD, emblemAcross), dot(emblemD, emblemUp)) + 0.5;
float emblemHere = step(0.0, emblemUv.x) * step(emblemUv.x, 1.0) * step(0.0, emblemUv.y) * step(emblemUv.y, 1.0)
  * step(abs(dot(emblemD, emblemFacing)), emblemDepth)
  * smoothstep(0.35, 0.6, dot(normalize(vKnitNormal), emblemFacing));
vec4 emblemRead = texture2D(emblemMap, clamp(emblemUv, 0.0, 1.0));
diffuseColor.rgb = mix(diffuseColor.rgb, emblemMark, emblemRead.r * emblemHere);
diffuseColor.rgb = mix(diffuseColor.rgb, emblemText, emblemRead.g * emblemHere);
float emblemOn = max(emblemRead.r, emblemRead.g) * emblemHere;
`;
