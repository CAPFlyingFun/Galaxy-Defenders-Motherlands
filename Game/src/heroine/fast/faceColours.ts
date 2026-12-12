// ============================================================================
// faceColours.ts -- HER EYES, BROWS AND SKIN in the colours chosen, on any outfit, with nothing baked again.
//
// Joshua, 2026-12-12 (TOTL card 02.01): "Eye colors. Eyebrow and skin colors, if straightforward... without needing to
// rebake every outfit." (looks/appearance.ts says what is chosen.)
//
// EYES AND BROWS: her head's FACE MASK (public/faces/<head>.png, made by scripts/make_face_mask.py from the builder's own
// face layer: bake/bakeLook.ts `bakeFaceMask`) says, for the few patches of her pictures' layout her eyes and brows lie on,
// how much of each texel is her iris's outer colour (red), its inner ring (green) and her brows (blue). The layout is the same for every
// outfit on her body and her head is the same in all of them, so one mask serves them all. Right after her colour is
// read, each share of the texel is moved from the colour baked to the one chosen: in linear light, a texel that is part
// iris and part eye white comes out part new iris and part eye white, its soft edges right, the iris's own pattern (its
// fibres, its darker rim, the pupil) kept in proportion.
//
// SKIN: where her surface picture reads BARE SKIN (as her shine tells it: skinShine.ts), her face mask leaves out (her
// irises, her brows) and the colour is not nearly grey (her eye whites), her colour is taken from her skin as baked
// (public/faces/<head>.json `skin`) to the tone chosen, channel by channel: her lips, freckles, rosy cheeks, nipples,
// navel and the shade in her creases go with it in proportion. (A first try kept to texels near her skin's own hue:
// her rosy cheeks, the pink skin round her eyes and her lips stayed pale on a tan face.)
//
// Nothing chosen: the shifts are zero and the ratio one (a few lines of shader that change nothing).
// ============================================================================
import * as THREE from 'three';
import { fetchOk } from './bakedLook';
import type { AppearanceColours } from '../looks/appearance';
import { VERSION_NUMBER } from '../../ui/versionTag';

/**
 * Her bare skin as the roughness picture tells it: skin reads 0.40-0.50, her knit from 0.62 (outfitMaterial.ts
 * CLOTH_FROM); the few texels between are the soft edges where skin meets cloth, counted in as skin fading out (so the
 * edge of a collar takes the new tone and leaves no line of the old: whole up to 0.62, none past 0.74, where only the
 * knit's own soft edges are; her knit reads 0.9 and her smooth trim 0.85 and up, so no cloth is ever tinted).
 */
const SKIN_BARE = [0.62, 0.74] as const;
/**
 * Her EYE WHITES are not her skin: they are nearly grey (saturation, (max - min) / max in linear light, under 0.12),
 * her skin far from it (about 0.5, her pinkest and palest places over 0.3). Whole from the second.
 */
const SKIN_SATURATED = [0.12, 0.25] as const;
/** The most patches a face mask may have (Mary's and John's have four). */
const FACE_PATCHES = 6;

/** A head's face mask as the script wrote it (public/faces/<head>.json). */
export interface FaceMaskInfo {
  readonly body: string;
  readonly baked: { readonly outer: string; readonly inner: string; readonly brows: string };
  /**
   * Its patches (her irises and brows lie on separate islands of her layout: Mary's two eyes and two brows), each a box
   * in her layout (`rect`, 0-1: u, v from the picture's first row, width, height) and where it was packed in the small
   * picture (`atlas`, 0-1).
   */
  readonly patches: readonly { readonly rect: readonly [number, number, number, number]; readonly atlas: readonly [number, number, number, number] }[];
  /** Her bare skin's colour as baked ('#rrggbb'). */
  readonly skin: string;
  readonly madeAt: string;
}

/** The face mask a head has, and what it was made from. */
export interface FaceMask { readonly texture: THREE.Texture; readonly info: FaceMaskInfo }

/** The uniforms her skin's shader reads (shared by both her skin materials). */
export interface FaceUniforms {
  faceMask: { value: THREE.Texture | null };
  faceRects: { value: THREE.Vector4[] };
  faceAtlas: { value: THREE.Vector4[] };
  faceEyeShift: { value: THREE.Vector3 };
  faceInnerShift: { value: THREE.Vector3 };
  faceBrowBaked: { value: THREE.Vector3 };
  faceBrowNew: { value: THREE.Vector3 };
  faceSkinBase: { value: THREE.Vector3 };
  faceSkinRatio: { value: THREE.Vector3 };
}

/** The face mask of a head ('mary', 'john'), or null if it has none yet (her own colours). */
export async function loadFaceMask(head: string): Promise<FaceMask | null> {
  const folder = `${import.meta.env.BASE_URL}faces/`;
  try {
    const info = await (await fetchOk(`${folder}${head}.json?v=${encodeURIComponent(VERSION_NUMBER)}`)).json() as FaceMaskInfo;
    const blob = await (await fetchOk(`${folder}${head}.png?made=${encodeURIComponent(info.madeAt)}`)).blob();
    // (never flipped, as her baked pictures are not: each patch's first row is its box's first row in her layout)
    const picture = await createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const texture = new THREE.Texture(picture as unknown as HTMLImageElement);
    texture.flipY = false;
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    // (no mipmaps: a smaller copy would mix one patch into the next across the small picture's gaps)
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    return { texture, info };
  } catch (error) {
    console.warn(`[appearance] no face mask for ${head} (scripts/make_face_mask.py): eyes, brows and skin stay as baked`, error);
    return null;
  }
}

const linearOf = (hex: string): THREE.Vector3 => new THREE.Vector3().setFromColor(new THREE.Color(hex));

/** Uniforms for a head's mask (or none: nothing changes). */
export function faceUniforms(mask: FaceMask | null): FaceUniforms {
  const patches = (mask?.info.patches ?? []).slice(0, FACE_PATCHES);
  return {
    faceMask: { value: mask?.texture ?? null },
    // (a patch not used: a box off her layout, so nothing is ever inside it)
    faceRects: { value: Array.from({ length: FACE_PATCHES }, (_, i) => (patches[i] ? new THREE.Vector4(...patches[i].rect) : new THREE.Vector4(2, 2, 1, 1))) },
    faceAtlas: { value: Array.from({ length: FACE_PATCHES }, (_, i) => (patches[i] ? new THREE.Vector4(...patches[i].atlas) : new THREE.Vector4(0, 0, 1, 1))) },
    faceEyeShift: { value: new THREE.Vector3() },
    faceInnerShift: { value: new THREE.Vector3() },
    faceBrowBaked: { value: mask ? linearOf(mask.info.baked.brows) : new THREE.Vector3() },
    faceBrowNew: { value: mask ? linearOf(mask.info.baked.brows) : new THREE.Vector3() },
    faceSkinBase: { value: mask ? linearOf(mask.info.skin) : new THREE.Vector3(1, 1, 1) },
    faceSkinRatio: { value: new THREE.Vector3(1, 1, 1) },
  };
}

/** Set the colours chosen (null parts: as baked). Live: nothing is rebuilt. */
export function setFaceColours(u: FaceUniforms, mask: FaceMask | null, c: AppearanceColours | null): void {
  const baked = mask?.info.baked;
  const shift = (target: THREE.Vector3, to: string | null | undefined, from: string | undefined): void => {
    if (!to || !from) { target.set(0, 0, 0); return; }
    target.subVectors(linearOf(to), linearOf(from));
  };
  shift(u.faceEyeShift.value, c?.eyesOuter, baked?.outer);
  shift(u.faceInnerShift.value, c?.eyesInner, baked?.inner);
  // (brows: their colour as baked or the one chosen; her skin under them is taken to her tone apart from them, below)
  if (baked) u.faceBrowNew.value.copy(linearOf(c?.brows ?? baked.brows));
  if (c?.skin && mask) {
    const to = linearOf(c.skin), from = u.faceSkinBase.value;
    u.faceSkinRatio.value.set(to.x / Math.max(1e-4, from.x), to.y / Math.max(1e-4, from.y), to.z / Math.max(1e-4, from.z));
  } else u.faceSkinRatio.value.set(1, 1, 1);
}

/** Add the face colours to one of her skin materials (chained after anything already patched in, its own cache key). */
export function addFaceColours(material: THREE.MeshStandardMaterial, uniforms: FaceUniforms): void {
  if (!uniforms.faceMask.value) return;
  const previous = material.onBeforeCompile, cacheKey = material.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D faceMask;
uniform vec4 faceRects[${FACE_PATCHES}];
uniform vec4 faceAtlas[${FACE_PATCHES}];
uniform vec3 faceEyeShift, faceInnerShift, faceBrowBaked, faceBrowNew, faceSkinBase, faceSkinRatio;`)
      // (right after her colour is read: before anything the game draws on her cloth, which reads that colour)
      .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  {
    // her irises and brows: the mask's shares of this texel, from the patch it is in (if any)
    vec3 faceShare = vec3(0.0);
    for (int i = 0; i < ${FACE_PATCHES}; i++) {
      vec2 faceAt = (vMapUv - faceRects[i].xy) / faceRects[i].zw;
      if (faceAt.x >= 0.0 && faceAt.y >= 0.0 && faceAt.x <= 1.0 && faceAt.y <= 1.0) faceShare = texture2D(faceMask, faceAtlas[i].xy + faceAt * faceAtlas[i].zw).rgb;
    }
    diffuseColor.rgb = max(diffuseColor.rgb + faceShare.r * faceEyeShift + faceShare.g * faceInnerShift, vec3(0.0));
    // (her brows are painted over her skin, part brow and part skin: the brow's part taken off here, her skin's part
    //  toned below with the rest of her skin, and the brow's part put back in its colour now. Without it her skin under
    //  her brows kept its old tone: a pale halo round them on a deep skin)
    diffuseColor.rgb = max(diffuseColor.rgb - faceShare.b * faceBrowBaked, vec3(0.0));
#ifdef USE_ROUGHNESSMAP
    // her skin: bare (the roughness picture), not her irises or brows (the mask), not her eye whites (nearly grey)
    float faceBare = 1.0 - smoothstep(${SKIN_BARE[0].toFixed(3)}, ${SKIN_BARE[1].toFixed(3)}, texture2D(roughnessMap, vRoughnessMapUv).g);
    float faceTop = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
    float faceSaturation = (faceTop - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) / max(faceTop, 1e-4);
    float faceSkin = faceBare * (1.0 - max(faceShare.r, faceShare.g)) * smoothstep(${SKIN_SATURATED[0].toFixed(3)}, ${SKIN_SATURATED[1].toFixed(3)}, faceSaturation);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * faceSkinRatio, faceSkin);
#endif
    diffuseColor.rgb += faceShare.b * faceBrowNew;
  }
#endif`);
  };
  material.customProgramCacheKey = function () { return `${cacheKey.call(this)}|gdm-face-colours-v3`; };
  material.needsUpdate = true;
}
