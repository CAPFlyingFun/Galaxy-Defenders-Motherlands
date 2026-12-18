// ============================================================================
// bakeLook.ts -- THE BAKE PAGE (bake.html). A DEV TOOL, never part of play.
//
// WHAT IT IS FOR. The game's fast heroine (src/heroine/fast/) does not run the
// Character Builder. It draws the builder's body file with a "baked look": a
// picture of her finished skin and outfit, and a file of her finished shape
// (src/heroine/fast/bakedLook.ts). This page MAKES those files.
//
// HOW. It opens the builder's own room out of sight (the same way the game's
// "Visual" body does: src/heroine/builderRoom.ts), dresses her in the look, and
// then uses the builder's OWN story-bake machinery (Char_B/src/sarahlab/
// storyBake.ts, written for Joshua's story player) to read back what the
// builder's shaders worked out:
//   bakeSkinnedUV   her skin's colour, shine and surface detail, each as a picture in her texture layout
//                   (skinnedUvBake.ts: the builder's `bakeUV`, ported with one change explained there)
//   captureVertices where the builder finally put every point of her skin (the builder's own, called as it is)
// Nothing of the builder's rules is copied or re-made here: the graphics card
// runs her real materials and this page keeps the answer.
//
// TO RE-BAKE A LOOK (after changing it in src/heroine/looks/, or after Char_B is refreshed):
//   1. cd Game && npm run dev
//   2. either   python3 scripts/bake_heroine.py blazeSuit        (writes public/heroines/blazeSuit/ for you)
//      or       open http://localhost:5173/bake.html?look=blazeSuit in a desktop browser, wait for "Baked",
//               press each download button, and move the files into Game/public/heroines/blazeSuit/
//   3. look at her in /heroine-lab.html?heroine=fast&look=blazeSuit beside ?heroine=room
//
// For scripts: when the bake is done `window.gdmBake` holds `{ done: true, files: { name: base64 } }`, and
// `window.gdmBakeError` holds the message if it failed.
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { captureVertices, restSkinMatrix, toBase64 } from '@charb/sarahlab/storyBake';
import { normaliseHead } from '@charb/sarahlab/headLook';
import { herWeek } from '@charb/sarahlab/baby';
import { readPregnancy } from '@charb/sarahlab/pregnancy';
import { HAIR_STYLE_NONE } from '@charb/sarahlab/hairStyles';
import { ROOM_UNITS, openBuilderRoom } from '../heroine/builderRoom';
import { findPaintedSkin, finishMask, measureSkin } from '../heroine/paintMask';
import { LOOKS, lookKey } from '../heroine/looks';
import { bodyFileFor, findBodySkin } from '../heroine/fast/bodyFile';
import type { BakedLookManifest } from '../heroine/fast/bakedLook';
import { packShape } from '../heroine/fast/shapeFile';
import { bakeSkinnedUV } from './skinnedUvBake';
import { layFaceBeyond } from './faceBeyond';
import { DRAPE_NAME, capturePieces, shirtColourFrom } from './capturePieces';
import { repackUv } from './repackUv';
import { packPieces } from '../heroine/fast/piecesFile';
import { measureBand, packBand, type BandPoints } from '../heroine/liveBand';
import { bakedWaist, measureWaist, packWaist, trunkPoints, type WaistJoints, type WaistPoints } from '../heroine/liveWaist';
import { mapBody } from '@charb/sarahlab/bodyRegions';
import { hoopInside, limbSkin, lowFrame, lowSpec } from '@charb/sarahlab/bottomCut';
import { followedAt, wornParams, type CoverageParams } from '@charb/sarahlab/paintTemplates';
import { SARAH_LAB_FIELD } from '@charb/sarahlab/sarahLabTool';
import { HEM_PAINT_ROWS } from '@charb/sarahlab/tunicDrape';
import { AUX_ATTRIBUTE } from '@charb/sarahlab/fabricMaterial';
import { PAINT_LAYER_COUNT } from '@charb/sarahlab/bodyPaint';
import { hemKnitOf, shirtWearOf, type HemKnit } from '../heroine/shirtHem';
import { packHem, HEM_FAR, type ShirtHemLook } from '../heroine/liveHem';
import { drawnShirtOf, hemHeights, shirtHemLook, withoutPaintedHemBand } from './shirtHemBake';
import { fabricFamily, pickHex, type FabricPick } from '@charb/sarahlab/fabricLibrary';
import { UNITS_PER_METRE as ROOM_UNITS_PER_METRE } from '@charb/sarahlab/units';
import { readBindJoints } from '@charb/view/HumanRig';
import { measureHuman } from '@charb/actor/humanSkeleton';
import { MOTION_SHAPES } from '../heroine/fast/shapedBody';

/** The pictures' sizes, in pixels a side. Her colour is what the eye reads; her shine needs far less. */
const ALBEDO_SIZE = 4096, NORMAL_SIZE = 2048, SURFACE_SIZE = 1024;
/** How hard each picture is squeezed (WebP quality, 0-1). The colour and detail pictures are kept nearly whole. */
/** The gap left round every island of the baked pictures' layout, in texels of the colour picture. */
const ISLAND_GAP_TEXELS = 10;
const ALBEDO_QUALITY = 0.95, NORMAL_QUALITY = 0.95, SURFACE_QUALITY = 0.9;

const status = document.getElementById('status')!;
const say = (text: string): void => { status.textContent = text; console.log(`[bake] ${text}`); };

/** RGBA bytes (row 0 first) as a WebP picture. */
async function toWebp(rgba: Uint8Array, size: number, quality: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { colorSpace: 'srgb' });
  if (!context) throw new Error('this browser gave no 2D canvas to write a picture with');
  // (every texel is opaque: a see-through texel's colour would be thrown away by the picture format)
  const opaque = new Uint8ClampedArray(rgba);
  for (let i = 3; i < opaque.length; i += 4) opaque[i] = 255;
  context.putImageData(new ImageData(opaque, size, size), 0, 0);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('the picture could not be written'))), 'image/webp', quality));
}

/**
 * THE BUILDER'S HOOP FOR EACH OF HIS LINES (liveWaist.ts: under her belly a waistband is a tilted ring in the builder,
 * not a line along her skin). Made as the builder's own room makes it: her body map (SarahLabScene.ts `regions`), her
 * measures for a drawn bottom (fabricPanel.ts `lowFrameNow`), the leggings' numbers at each of his bellies as its room
 * lays them following her belly (paintTemplates.ts `followedAt`, v0.9.74), its spec (`lowSpec`: a hoop when it has a
 * hinge) and how far inside the hoop each point of her skin is (`hoopInside`), told on HER SHAPE AT THAT BELLY: the
 * room's belly slider set to it and her skin captured unposed, as for her shape as baked. The last line is the baked
 * one, at the baked numbers (`baked`: never following), on her shape as baked. Lists in trunk lengths, + inside (as
 * `measureWaist` writes them); null for a line that is no hoop. Her belly is put back as it was.
 */
async function builderHoops(
  room: Awaited<ReturnType<typeof openBuilderRoom>>, renderer: THREE.WebGLRenderer, camera: THREE.Camera, restMatrix: THREE.Matrix4,
  skin: THREE.SkinnedMesh, file: { scene: THREE.Object3D }, fileSkin: THREE.SkinnedMesh, triangles: ArrayLike<number>,
  restPoints: Float32Array, baked: ArrayLike<number>, template: { id: string; params: unknown } | null, bellies: readonly number[],
  bakedBelly: number, progress: (belly: number) => void,
): Promise<(Float32Array | null)[]> {
  if (!template) throw new Error('a live waistband on a layer with no template');
  // her body map, as the builder's room makes it: the room's own bones and weights for her (it corrects some of the
  // file's), on the body file's rest points and normals in its bind space
  const bind = readBindJoints(file.scene), named = measureHuman(bind).joints;
  const g = skin.geometry, n = g.getAttribute('position').count;
  const four = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => Float32Array.from({ length: n * 4 }, (_, i) => a.getComponent(Math.floor(i / 4), i % 4));
  const fileNormal = fileSkin.geometry.getAttribute('normal'), normalMatrix = new THREE.Matrix3().getNormalMatrix(fileSkin.bindMatrix), at = new THREE.Vector3();
  const restNormal = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) at.fromBufferAttribute(fileNormal, i).applyMatrix3(normalMatrix).toArray(restNormal, i * 3);
  const jointAt = Object.fromEntries(Object.entries(named).map(([k, j]) => [k, [bind[j].x, bind[j].y, bind[j].z]])) as unknown as Parameters<typeof mapBody>[0]['jointAt'];
  const map = mapBody({ skinIndex: four(g.getAttribute('skinIndex')), skinWeight: four(g.getAttribute('skinWeight')), parents: bind.map((j) => j.parent), joints: named, restNormal, restPosition: restPoints, jointAt });
  const limb = limbSkin(map), J = map.joints ?? jointAt;
  // her units per metre: her skeleton's bind scale, as the room's rig reads it (HumanRig.ts `bindScale`)
  const scale = new THREE.Vector3();
  new THREE.Matrix4().copy(fileSkin.skeleton.boneInverses[0]).invert().decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
  const frame = lowFrame({
    unitsPerMetre: scale.x, facing: map.facing,
    joints: { pelvis: J.pelvis, spine: J.spine, chest: J.chest, neck: J.neck, hipL: J.hipL, kneeL: J.kneeL, ankleL: J.ankleL, hipR: J.hipR, kneeR: J.kneeR, ankleR: J.ankleR },
    skin: { rest: map.rest ?? restPoints, limb, index: triangles },
  });
  // (metres inside, as `hoopInside` tells it, in trunk lengths)
  const toTrunk = frame.unitsPerMetre / frame.trunk;
  const told = (params: CoverageParams, shaped: ArrayLike<number>): Float32Array | null => {
    const spec = lowSpec(params, frame);
    if (!spec.hinge) return null;
    const inside = hoopInside(frame, spec, limb, shaped);
    if (!inside) return null;
    for (let v = 0; v < inside.length; v++) inside[v] *= toTrunk;
    return inside;
  };
  const worn = wornParams(template.id, template.params as CoverageParams);
  const lists: (Float32Array | null)[] = [];
  for (const belly of bellies) {
    // (builder v0.9.75: a follow is read by the template's id, its offsets by each dial's own id)
    const params = followedAt(template.id, { ...worn, follow: { rise: 0, riseBack: 0 } }, belly);
    // (is it a hoop at all? his 0% is not: no need to reshape her for it)
    if (!lowSpec(params, frame).hinge) { lists.push(null); continue; }
    progress(belly);
    room.setSlider(SARAH_LAB_FIELD.bump, belly);
    for (let k = 0; k < 45; k++) room.step(1 / 30);
    lists.push(told(params, captureVertices(renderer, skin, camera, { matrix: restMatrix }).position));
  }
  // (her belly back as it was baked, and settled)
  room.setSlider(SARAH_LAB_FIELD.bump, bakedBelly);
  for (let k = 0; k < 45; k++) room.step(1 / 30);
  lists.push(told({ ...worn, follow: null }, baked));
  return lists;
}

/**
 * A PAINTED SHIRT'S PAINT ENDS ON ITS HEM BAND'S OWN LEVEL LINE (Joshua, 2026-11-23, of the casual tees and tops in the
 * game: "why does the bottom of the shirt look weird compared to mine... It looks all ragged"). The builder takes the
 * shirt's paint off her skin under its drape (tunicDrape.ts `hang`, her skin's `fabricAux` x, cut where it is over a
 * half): below the band's bottom edge, on a level line, AND wherever the drape hangs clear of her by more than 6 mm
 * (`HANG_FROM`) -- in patches round her groin and seat, which in its room the drape always covers, being built again
 * on her as she stands. The game's drape is baked once and moved on her bones in the game's own stance, and the patches
 * showed round its edge as black bites out of the shirt. So before her colour is baked her skin is given only the level
 * line: how far each point of her stands under the band's bottom row, over HEM_PAINT_ROWS of its rows either side,
 * as the builder lays it (0.5 on the line; rows measured on the drape itself as it stands in the room). Her shirt's paint
 * then ends there all round her, level, as the band does. Null when she wears no drape.
 */
const DRAPE_COLUMNS = 80;       // (tunicDrape.ts COLUMNS: its points round her in each row)
function levelShirtHem(scene: THREE.Object3D, skin: THREE.SkinnedMesh): { note: string; edge: number } | null {
  let drape: THREE.SkinnedMesh | null = null;
  scene.traverseVisible((node) => { if (!drape && node.name === DRAPE_NAME && (node as THREE.SkinnedMesh).isSkinnedMesh) drape = node as THREE.SkinnedMesh; });
  const aux = skin.geometry.getAttribute(AUX_ATTRIBUTE) as THREE.BufferAttribute | undefined;
  if (!drape || !aux) return null;
  const d = drape as THREE.SkinnedMesh, g = d.geometry, index = g.index;
  // its rows drawn: (rows - 1) strips of DRAPE_COLUMNS quads, two triangles each
  const drawn = Math.min(index ? index.count : 0, g.drawRange.count), rows = Math.round(drawn / (DRAPE_COLUMNS * 6)) + 1;
  if (rows < 2 || g.getAttribute('position').count < rows * DRAPE_COLUMNS) return null;
  d.skeleton.update(); skin.skeleton.update();
  const at = new THREE.Vector3(), heightOf = (i: number) => d.getVertexPosition(i, at).applyMatrix4(d.matrixWorld).y;
  const bottom: number[] = [], steps: number[] = [];
  for (let c = 0; c < DRAPE_COLUMNS; c++) {
    const low = heightOf((rows - 1) * DRAPE_COLUMNS + c), above = heightOf((rows - 2) * DRAPE_COLUMNS + c);
    bottom.push(low); steps.push(above - low);
  }
  const middle = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
  const edge = middle(bottom), step = middle(steps);
  if (!(step > 0)) return null;
  for (let v = 0; v < aux.count; v++) {
    const y = skin.getVertexPosition(v, at).applyMatrix4(skin.matrixWorld).y;
    aux.setX(v, Math.max(0, Math.min(1, 0.5 + (edge - y) / (2 * HEM_PAINT_ROWS * step))));
  }
  aux.needsUpdate = true;
  return { note: `${rows} rows, its bottom ${(Math.max(...bottom) - Math.min(...bottom)).toFixed(2)} room units from level`, edge };
}

// ============================================================================
// THE PALETTE MASK (?palette_mask=1; scripts/make_palette_mask.py; looks/palettes.ts; Joshua, 2026-12-09: matching
// colour options for Mary and John). A look with a `palette` has ONE accent colour that a palette changes. Here its colour
// picture is baked twice in one go: as it is, and with that accent swapped for a KEY colour far from it (the farthest
// corner of the colour cube). Nothing else differs, so wherever the two pictures differ is where the accent is, and how
// much they differ is how much of the texel it covers (its soft edges included): in linear light, the difference is
// that share times (key - accent). Written as palette.png (2048 px, one gray: 255 all accent, 0 none), which the game's
// shader reads to move that share of the colour to the palette's (outfitMaterial.ts `palette`).
// ============================================================================

/**
 * The look with its accent colour swapped for `keyHex` wherever a paint layer's cloth or trim is in it, and wherever one
 * of the BUILDER'S ACCENTS on a layer (builder v0.9.94, Char_B accents.ts: its stripes, rings and panels, kept with the
 * layer's choice as `accents`) is in it, its colour or its border (John's outfits of 2026-12-16 are drawn so).
 */
function keyedLook(look: (typeof LOOKS)[string], accent: string, keyHex: string): (typeof LOOKS)[string] {
  const same = (tint: unknown) => typeof tint === 'string' && tint.toLowerCase() === accent.toLowerCase();
  const swap = (fabric: unknown) => (fabric && typeof fabric === 'object' && same((fabric as { tint?: unknown }).tint) ? { ...(fabric as object), tint: keyHex } : fabric);
  const swapAccent = (a: unknown) => {
    if (!a || typeof a !== 'object') return a;
    const o = a as { colour?: unknown; border?: unknown };
    return { ...o, ...(same(o.colour) ? { colour: keyHex } : {}), ...(same(o.border) ? { border: keyHex } : {}) };
  };
  const clothes = look.clothes as { layers?: unknown[] } | null;
  const layers = (clothes?.layers ?? []).map((layer) => {
    const l = layer as { choice?: { fabric?: unknown; trim?: unknown; accents?: unknown } } | null;
    if (!l?.choice) return layer;
    const accents = Array.isArray(l.choice.accents) ? { accents: l.choice.accents.map(swapAccent) } : {};
    return { ...l, choice: { ...l.choice, fabric: swap(l.choice.fabric), trim: swap(l.choice.trim), ...accents } };
  });
  return { ...look, clothes: { ...(clothes as object), layers } };
}

/** The corner of the colour cube farthest from a colour: the key it is swapped for (as far from it as can be). */
function farCorner(hex: string): string {
  const c = new THREE.Color(hex);
  let best = '#000000', most = -1;
  for (let k = 0; k < 8; k++) {
    const r = k & 1, g = (k >> 1) & 1, b = (k >> 2) & 1;
    const d = (r - c.r) ** 2 + (g - c.g) ** 2 + (b - c.b) ** 2;
    if (d > most) { most = d; best = '#' + [r, g, b].map((x) => (x ? 'ff' : '00')).join(''); }
  }
  return best;
}

/** How big the palette mask is (the colour picture's half: on a phone both are held to 1024 anyway). */
const PALETTE_MASK_SIZE = 2048;

async function bakePaletteMask(key: string, look: (typeof LOOKS)[string]): Promise<void> {
  const accent = look.palette?.accent;
  if (!accent) throw new Error(`"${key}" has no palette accent (heroineLook.ts \`palette\`)`);
  const keyHex = farCorner(accent);
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(16, 16, false);
  document.getElementById('app')!.appendChild(renderer.domElement);
  // her body file's triangles and the baked pictures' layout (as the full bake has them)
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const file = await loader.loadAsync(`${import.meta.env.BASE_URL}${bodyFileFor(look.body.model)}`);
  const fileSkin = findBodySkin(file.scene);
  const fileTriangles = fileSkin?.geometry.index?.array;
  if (!fileSkin || !fileTriangles) throw new Error('the body file has no skin or no triangle list');
  const fileLayout = fileSkin.geometry.getAttribute('uv');
  const layout = repackUv(Float32Array.from({ length: fileLayout.count * 2 }, (_, k) => fileLayout.getComponent(k >> 1, k & 1)), fileTriangles, ISLAND_GAP_TEXELS / ALBEDO_SIZE);
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 2000);
  camera.position.set(0, 1.0 * ROOM_UNITS, 3.2 * ROOM_UNITS);
  camera.lookAt(0, 1.0 * ROOM_UNITS, 0);
  camera.updateMatrixWorld(true);
  // her colour picture, dressed as `dressed` (the room opened, settled, baked, let go)
  const albedoOf = async (dressed: (typeof LOOKS)[string], what: string): Promise<Uint8Array> => {
    say(`Palette mask for "${key}": ${what}: opening the Character Builder's room…`);
    const room = await openBuilderRoom({ renderer, look: dressed, lightSkin: false, leaveOutLiveBand: true, onProgress: (stage) => say(`Palette mask for "${key}": ${what}: ${stage}…`) });
    for (let k = 0; k < 30; k++) room.step(1 / 30);
    const skin = findPaintedSkin(room.model);
    if (!skin) throw new Error('the room has no painted skin to bake');
    room.scene.updateMatrixWorld(true);
    say(`Palette mask for "${key}": ${what}: her colour (${ALBEDO_SIZE} px)…`);
    const picture = bakeSkinnedUV(renderer, skin, ALBEDO_SIZE, camera, 'albedo', fileTriangles, layout.uv, look.skinMarks, look.bakedFace?.upperLids ?? 0);
    room.dispose();
    return picture.rgba;
  };
  const plain = await albedoOf(look, 'as it is');
  const keyed = await albedoOf(keyedLook(look, accent, keyHex), `its ${accent} as ${keyHex}`);
  // the share of each texel that is the accent, in linear light, and half the picture's size (each mask texel the
  // average of four)
  say(`Palette mask for "${key}": where the two differ…`);
  const linear = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const a = new THREE.Color(accent), k = new THREE.Color(keyHex);
  const dr = k.r - a.r, dg = k.g - a.g, db = k.b - a.b, dd = dr * dr + dg * dg + db * db;
  const half = PALETTE_MASK_SIZE, step = ALBEDO_SIZE / half;
  const mask = new Uint8Array(half * half * 4);
  let covered = 0;
  for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) {
    let sum = 0;
    for (let j = 0; j < step; j++) for (let i = 0; i < step; i++) {
      const o = ((y * step + j) * ALBEDO_SIZE + (x * step + i)) * 4;
      const share = ((linear[keyed[o]] - linear[plain[o]]) * dr + (linear[keyed[o + 1]] - linear[plain[o + 1]]) * dg + (linear[keyed[o + 2]] - linear[plain[o + 2]]) * db) / dd;
      sum += Math.min(1, Math.max(0, share));
    }
    const share = sum / (step * step);
    // (a few hundredths either way of none or all is the picture's own rounding)
    const v = share < 0.03 ? 0 : share > 0.97 ? 255 : Math.round(share * 255);
    if (v) covered++;
    const o = (y * half + x) * 4;
    mask[o] = mask[o + 1] = mask[o + 2] = v;
    mask[o + 3] = 255;
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = half;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(half, half);
  image.data.set(mask);
  context.putImageData(image, 0, 0);
  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('no PNG'))), 'image/png'));
  const files = { 'palette.png': toBase64(new Uint8Array(await blob.arrayBuffer())) };
  say(`Palette mask for "${key}": ${covered.toLocaleString()} of ${(half * half).toLocaleString()} texels are its accent ${accent} (keyed as ${keyHex}), ${(blob.size / 1024).toFixed(0)} KB.`);
  (window as unknown as Record<string, unknown>).gdmBake = { done: true, look: key, palette: { accent, key: keyHex, size: half, covered }, files };
}

// ============================================================================
// THE FACE MASK (?face_mask=1; scripts/make_face_mask.py; looks/appearance.ts; Joshua, 2026-12-12: "Expand our existing
// in-game character customization... Eye colors. Eyebrow and skin colors... without needing to rebake every outfit").
//
// Her irises and brows are drawn by the builder's face layer onto her skin, so every outfit's colour picture has her
// eyes and brows baked in. They are in the SAME texels in every outfit on one body with one head: the pictures' layout is
// made from the body file alone (repackUv.ts), and every look of Mary's wears MARY_HEAD (maryHead.ts `asMary`), every look
// of John's JOHN_HEAD. So ONE mask a head says where they are for all her outfits, as the palette mask does for an accent:
// her colour picture is baked as it is, then with her irises' OUTER colour swapped for a far-off key, then their INNER
// ring's, then her brows'; where each differs from the first, and by how much, is how much of each texel that part is.
// Written as one picture (red the iris's outer colour, green its inner ring, blue her brows), cropped to the box round
// her face where any of them are, with that box's place in her layout (`rect`). The game's shader moves each share of a
// texel's colour from the colour baked to the one chosen (faceColours.ts), so an eye or brow colour is chosen live.
// ============================================================================

/** A look with one part of its head in another colour (a head the builder reads: headLook.ts `HeadLook`). */
function headKeyed(look: (typeof LOOKS)[string], part: 'outer' | 'inner' | 'brows', keyHex: string): (typeof LOOKS)[string] {
  const head = (look.body.head ?? {}) as { eyes?: Record<string, unknown>; brows?: Record<string, unknown> };
  const next = part === 'brows'
    ? { ...head, brows: { ...(head.brows ?? {}), colour: keyHex } }
    : { ...head, eyes: { ...(head.eyes ?? {}), [part === 'outer' ? 'colour' : 'inner']: keyHex } };
  return { ...look, body: { ...look.body, head: next } };
}

async function bakeFaceMask(key: string, look: (typeof LOOKS)[string]): Promise<void> {
  const head = (look.body.head ?? {}) as { eyes?: { colour?: string | null; inner?: string | null }; brows?: { colour?: string | null } };
  // (the colours as baked: each must be a colour of its own to be swapped and measured)
  const baked = { outer: head.eyes?.colour ?? null, inner: head.eyes?.inner ?? null, brows: head.brows?.colour ?? null };
  if (!baked.outer || !baked.inner || !baked.brows) throw new Error(`"${key}"'s head has no eye colour, inner ring or brow colour of its own to measure (looks/maryHead.ts, johnHead.ts)`);
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(16, 16, false);
  document.getElementById('app')!.appendChild(renderer.domElement);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const file = await loader.loadAsync(`${import.meta.env.BASE_URL}${bodyFileFor(look.body.model)}`);
  const fileSkin = findBodySkin(file.scene);
  const fileTriangles = fileSkin?.geometry.index?.array;
  if (!fileSkin || !fileTriangles) throw new Error('the body file has no skin or no triangle list');
  const fileLayout = fileSkin.geometry.getAttribute('uv');
  const layout = repackUv(Float32Array.from({ length: fileLayout.count * 2 }, (_, k) => fileLayout.getComponent(k >> 1, k & 1)), fileTriangles, ISLAND_GAP_TEXELS / ALBEDO_SIZE);
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 2000);
  camera.position.set(0, 1.0 * ROOM_UNITS, 3.2 * ROOM_UNITS);
  camera.lookAt(0, 1.0 * ROOM_UNITS, 0);
  camera.updateMatrixWorld(true);
  const albedoOf = async (dressed: (typeof LOOKS)[string], what: string): Promise<Uint8Array> => {
    say(`Face mask for "${key}": ${what}: opening the Character Builder's room…`);
    const room = await openBuilderRoom({ renderer, look: dressed, lightSkin: false, leaveOutLiveBand: true, onProgress: (stage) => say(`Face mask for "${key}": ${what}: ${stage}…`) });
    for (let k = 0; k < 30; k++) room.step(1 / 30);
    const skin = findPaintedSkin(room.model);
    if (!skin) throw new Error('the room has no painted skin to bake');
    room.scene.updateMatrixWorld(true);
    const picture = bakeSkinnedUV(renderer, skin, ALBEDO_SIZE, camera, 'albedo', fileTriangles, layout.uv, look.skinMarks, look.bakedFace?.upperLids ?? 0);
    room.dispose();
    return picture.rgba;
  };
  const plain = await albedoOf(look, 'as it is');
  const parts = ['outer', 'inner', 'brows'] as const;
  const keys = { outer: farCorner(baked.outer), inner: farCorner(baked.inner), brows: farCorner(baked.brows) };
  const keyed: Record<(typeof parts)[number], Uint8Array> = {} as never;
  for (const part of parts) keyed[part] = await albedoOf(headKeyed(look, part, keys[part]), `its ${part === 'brows' ? 'brows' : `iris ${part === 'outer' ? 'colour' : 'inner ring'}`} as ${keys[part]}`);
  say(`Face mask for "${key}": where they differ…`);
  const linear = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  // each part's share of every texel, in linear light (as the palette mask's: the difference over (key - as baked))
  const N = ALBEDO_SIZE, share = new Uint8Array(N * N * 3);
  let x0 = N, y0 = N, x1 = -1, y1 = -1;
  parts.forEach((part, c) => {
    const a = new THREE.Color(baked[part]!), k = new THREE.Color(keys[part]);
    const dr = k.r - a.r, dg = k.g - a.g, db = k.b - a.b, dd = dr * dr + dg * dg + db * db;
    const next = keyed[part];
    for (let i = 0; i < N * N; i++) {
      const o = i * 4;
      const s = ((linear[next[o]] - linear[plain[o]]) * dr + (linear[next[o + 1]] - linear[plain[o + 1]]) * dg + (linear[next[o + 2]] - linear[plain[o + 2]]) * db) / dd;
      // (a few hundredths of none is the picture's own rounding)
      const v = s < 0.03 ? 0 : Math.round(Math.min(1, s) * 255);
      share[i * 3 + c] = v;
      if (v) { const x = i % N, y = (i / N) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  });
  if (x1 < 0) throw new Error('nothing differed: the face layer drew no iris or brow');
  // the box round them, with a margin of 4 texels (so a blurred read at its edge still reads none outside)
  x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(N - 1, x1 + 4); y1 = Math.min(N - 1, y1 + 4);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(w, h);
  const counts = { outer: 0, inner: 0, brows: 0 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const from = ((y + y0) * N + (x + x0)) * 3, to = (y * w + x) * 4;
    image.data[to] = share[from]; image.data[to + 1] = share[from + 1]; image.data[to + 2] = share[from + 2]; image.data[to + 3] = 255;
    if (share[from]) counts.outer++; if (share[from + 1]) counts.inner++; if (share[from + 2]) counts.brows++;
  }
  context.putImageData(image, 0, 0);
  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('no PNG'))), 'image/png'));
  // (its place in her layout, 0-1: u from the left, v from the picture's first row, as her baked pictures are read --
  //  never flipped: bakedLook.ts `flipY = false`)
  const rect = [x0 / N, y0 / N, w / N, h / N];
  say(`Face mask for "${key}": ${w} x ${h} texels (${(blob.size / 1024).toFixed(0)} KB): iris ${counts.outer.toLocaleString()}, inner ring ${counts.inner.toLocaleString()}, brows ${counts.brows.toLocaleString()} texels.`);
  (window as unknown as Record<string, unknown>).gdmBake = {
    done: true, look: key,
    face: { body: look.body.model, baked, keys, rect, size: [w, h], counts, picture: N },
    files: { 'face.png': toBase64(new Uint8Array(await blob.arrayBuffer())) },
  };
}

// ============================================================================
// WHAT A RE-BAKE WOULD CHANGE (?paint_diff=1; scripts/paint_diff.py; Joshua, 2026-12-09: "document which older outfit
// recipes could be affected when they are re-baked"). Since v0.2.189 a code-painted look is measured on her skin where
// the room draws her, her body shapes laid on (paintMask.ts `drawnPoints`); a look baked before it was measured on her
// shaped skin alone. Here every painted layer of the look, its live band and its waistband's trunk are worked out BOTH
// ways on the same room, nothing baked, and the points whose paint differs are counted.
// ============================================================================

async function paintDiff(key: string, look: (typeof LOOKS)[string]): Promise<void> {
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setSize(16, 16, false);
  document.getElementById('app')!.appendChild(renderer.domElement);
  say(`Paint measures for "${key}": opening the Character Builder's room…`);
  const room = await openBuilderRoom({ renderer, look, lightSkin: false, leaveOutLiveBand: true, onProgress: (stage) => say(`Paint measures for "${key}": ${stage}…`) });
  for (let k = 0; k < 30; k++) room.step(1 / 30);
  const skin = findPaintedSkin(room.model);
  if (!skin) throw new Error('the room has no painted skin');
  const now = measureSkin(skin, true), before = measureSkin(skin, false);
  const layers: { layer: number; painted: number; changed: number; flipped: number }[] = [];
  (look.maskPainters ?? []).forEach((painter, i) => {
    if (!painter) return;
    const a = finishMask(painter(now)), b = finishMask(painter(before));
    let painted = 0, changed = 0, flipped = 0;
    for (let v = 0; v < a.length; v++) {
      if (a[v] > 127 || b[v] > 127) painted++;
      if (Math.abs(a[v] - b[v]) > 32) changed++;
      if ((a[v] > 127) !== (b[v] > 127)) flipped++;
    }
    layers.push({ layer: i + 1, painted, changed, flipped });
  });
  // (the live band: a point inside it one way and outside the other)
  let band: { points: number; flipped: number } | null = null;
  if (look.liveBand) {
    const inside = (p: BandPoints): Map<number, boolean> => { const m = new Map<number, boolean>(); p.index.forEach((v, i) => m.set(v, Math.abs(p.across[i]) < p.half[i])); return m; };
    const a = inside(measureBand(look.liveBand, now)), b = inside(measureBand(look.liveBand, before));
    let flipped = 0, points = 0;
    for (const v of new Set([...a.keys(), ...b.keys()])) { const x = a.get(v) ?? false, y = b.get(v) ?? false; if (x || y) points++; if (x !== y) flipped++; }
    band = { points, flipped };
  }
  room.dispose();
  const result = { look: key, keptAsApproved: !!look.paintWithoutShapes, points: now.count, layers, band };
  say(JSON.stringify(result, null, 1));
  (window as unknown as Record<string, unknown>).gdmBake = { done: true, look: key, paintDiff: result, files: {} };
}

// ============================================================================
// THE BUILDER'S ROOM AS IT DRAWS A LOOK (?room_view=1; a dev tool, Joshua, 2026-12-17: "update all the painted shirts
// for both of them with the bottom hem"). Nothing is baked: the room is opened for the look as a bake opens it, lit
// plainly, and `window.gdmRoomView.shot(view, belly)` draws it from her front, three-quarter, side or back at her hem's
// height and gives the picture back, so what the builder itself draws (its live hem band among it) can be set beside
// what the game draws of the bake.
// ============================================================================
async function roomView(key: string, look: (typeof LOOKS)[string]): Promise<void> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(420, 420, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('app')!.appendChild(renderer.domElement);
  const room = await openBuilderRoom({
    renderer, look, lightSkin: false,
    prepareScene: (scene) => {
      // (plain lights, about as the heroine lab's: a sky light and a key light from the front and above)
      scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3530, 1.4));
      const key = new THREE.DirectionalLight(0xffffff, 2.2);
      key.position.set(1.5, 4, 3);
      scene.add(key);
    },
    onProgress: (stage) => say(`The room for "${key}": ${stage}…`),
  });
  for (let k = 0; k < 30; k++) room.step(1 / 30);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01 * ROOM_UNITS, 50 * ROOM_UNITS);
  const turns: Record<string, number> = { front: 0, three: 0.7, side: Math.PI / 2, back: Math.PI };
  (window as unknown as Record<string, unknown>).gdmRoomView = {
    shot(view: string, belly: number, distance = 1.25, height = 0.95): string {
      room.setSlider(SARAH_LAB_FIELD.bump, belly);
      for (let k = 0; k < 45; k++) room.step(1 / 30);
      const a = turns[view] ?? 0, r = distance * ROOM_UNITS;
      // (her feet at the room's origin, facing +Z: the camera `distance` metres off, aimed at `height` (her hips'))
      camera.position.set(Math.sin(a) * r, (height + 0.05) * ROOM_UNITS, Math.cos(a) * r);
      camera.lookAt(0, height * ROOM_UNITS, 0);
      renderer.setClearColor(0x1c2230);
      renderer.render(room.scene, camera);
      return renderer.domElement.toDataURL('image/png');
    },
  };
  say(`The room for "${key}" is open`);
}

// ============================================================================
// HER SHIRT'S HEM SPANNING THE GROOVE OF HER SEAT (?hem_span=1; scripts/make_hem_span.py; liveHem.ts; Joshua,
// 2026-12-17: "Fix the last 3 things you mentioned"). The builder lays its painted shirt's hem band (Char_B hemBand.ts)
// FLAT across a groove of hers, as cloth spans it: at each height along the hem, the taut outline round her, and each
// point under it moved out to it. The game draws that band on her own skin (outfitMaterial.ts SHIRT_HEM_*), so her skin
// followed the groove down through it, a dark line at the top of her cleft. Here nothing is baked: the room is opened as
// a bake opens it (standing), the band laid with its span and then without (its lift along her facing set to 0, so the
// only difference is the span), and for each of her points the band carries, its MOVE across the groove and the facing
// the band is lit with there. The game lifts her own points by that move while she stands (shapedBody.ts `hemLift`).
// ============================================================================

/** A band point lifted under this (her units) is not lifted (the builder's own: hemBand.ts `SPAN_SHOWN`). */
const SPAN_SHOWN = 1e-4;

async function bakeHemSpan(key: string, look: (typeof LOOKS)[string]): Promise<void> {
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(16, 16, false);
  document.getElementById('app')!.appendChild(renderer.domElement);
  const room = await openBuilderRoom({ renderer, look, lightSkin: false, leaveOutLiveBand: true, onProgress: (stage) => say(`Hem span for "${key}": ${stage}…`) });
  for (let k = 0; k < 30; k++) room.step(1 / 30);
  type Laid = { positions: number[]; spans: number[]; source: number[] };
  const probe = (globalThis as unknown as { __sarahLabCloth?: { hemBand?: (patch?: Record<string, unknown>) => Record<string, unknown> | null } }).__sarahLabCloth;
  if (!probe?.hemBand) throw new Error('the room has no probe for its hem band (the page address must ask for it: bakeroom)');
  const band = room.scene.getObjectByName('hemBand') as THREE.SkinnedMesh | undefined;
  // (laid as asked, a few of the room's frames to lay it -- it is laid at most every 200 ms of the page's clock -- then read)
  const lay = async (spanOn: boolean): Promise<{ laid: Laid; normals: Float32Array }> => {
    probe.hemBand!({ lift: 0, span: { on: spanOn } });
    for (let k = 0; k < 4; k++) { await new Promise((done) => setTimeout(done, 260)); room.step(1 / 30); }
    const got = probe.hemBand!({ points: true }) as { worn?: boolean; laid?: Laid } | null;
    if (!got?.worn || !got.laid) throw new Error(`"${key}" wears no painted shirt hem band in the room`);
    const N = band?.geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
    const normals = new Float32Array(got.laid.source.length * 3);
    if (N) for (let i = 0; i < got.laid.source.length; i++) { normals[i * 3] = N.getX(i); normals[i * 3 + 1] = N.getY(i); normals[i * 3 + 2] = N.getZ(i); }
    return { laid: got.laid, normals };
  };
  const off = await lay(false), on = await lay(true);
  // her point for each of the band's, without its span: its place as her shapes put it (lift 0)
  const plain = new Map<number, [number, number, number]>();
  off.laid.source.forEach((v, i) => plain.set(v, [off.laid.positions[i * 3], off.laid.positions[i * 3 + 1], off.laid.positions[i * 3 + 2]]));
  // (and for one the band takes only with its span on, above its stitched band: her shaped point, the band's own sum)
  const skin = findPaintedSkin(room.model);
  if (!skin) throw new Error('the room has no painted skin');
  const g = skin.geometry, P = g.getAttribute('position'), morphs = g.morphAttributes.position ?? [], W = skin.morphTargetInfluences ?? [];
  const shapedAt = (v: number): [number, number, number] => {
    let x = P.getX(v), y = P.getY(v), z = P.getZ(v);
    for (let k = 0; k < morphs.length; k++) {
      const w = W[k];
      if (!w) continue;
      if (g.morphTargetsRelative) { x += w * morphs[k].getX(v); y += w * morphs[k].getY(v); z += w * morphs[k].getZ(v); }
      else { x += w * (morphs[k].getX(v) - P.getX(v)); y += w * (morphs[k].getY(v) - P.getY(v)); z += w * (morphs[k].getZ(v) - P.getZ(v)); }
    }
    return [x, y, z];
  };
  // HER POINTS IN ONE PLACE: where her picture's pieces meet (a seam of her texture layout, as down the middle of her
  // back, along the groove itself), one place on her is two or more points. The band takes only those of its own
  // triangles; a twin it left out stayed in the groove while the other was moved, and the triangles between them tore
  // open (a hole at the top of her cleft). Every twin of a moved point is moved with it.
  const placeKey = (p: [number, number, number]): string => `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)},${Math.round(p[2] * 1e5)}`;
  const samePlace = new Map<string, number[]>();
  for (let v = 0; v < P.count; v++) { const k = placeKey(shapedAt(v)); const at = samePlace.get(k); if (at) at.push(v); else samePlace.set(k, [v]); }
  // each lifted point: her point's number, its move and the facing it is lit with, all in her skin's own space and units
  const rows: number[] = [], moved = new Set<number>();
  let most = 0, fromShape = 0, twins = 0;
  on.laid.source.forEach((v, i) => {
    if (!(on.laid.spans[i] > SPAN_SHOWN) || moved.has(v)) return;
    let base = plain.get(v);
    if (!base) { base = shapedAt(v); fromShape++; }
    const dx = on.laid.positions[i * 3] - base[0], dy = on.laid.positions[i * 3 + 1] - base[1], dz = on.laid.positions[i * 3 + 2] - base[2];
    most = Math.max(most, Math.hypot(dx, dy, dz));
    for (const w of samePlace.get(placeKey(base)) ?? [v]) {
      if (moved.has(w)) continue;
      moved.add(w);
      if (w !== v) twins++;
      rows.push(w, dx, dy, dz, on.normals[i * 3], on.normals[i * 3 + 1], on.normals[i * 3 + 2]);
    }
  });
  // (THE FRAME CHECKED: the band's own points without the span, against her own shaped points by the same numbers. The
  //  game's shape is her skin's points in this frame, so the two should be the same but for the band's own small moves)
  const gaps: number[] = [];
  off.laid.source.forEach((v, i) => { const b = shapedAt(v); gaps.push(Math.hypot(off.laid.positions[i * 3] - b[0], off.laid.positions[i * 3 + 1] - b[1], off.laid.positions[i * 3 + 2] - b[2])); });
  gaps.sort((a, b) => a - b);
  room.dispose();
  // span.bin: a count, then for each point its number (Uint32) and six Float32s (the move, the facing)
  const n = rows.length / 7, bytes = new ArrayBuffer(4 + n * 28), view = new DataView(bytes);
  view.setUint32(0, n, true);
  for (let k = 0; k < n; k++) {
    const o = 4 + k * 28;
    view.setUint32(o, rows[k * 7], true);
    for (let c = 0; c < 6; c++) view.setFloat32(o + 4 + c * 4, rows[k * 7 + 1 + c], true);
  }
  // (her units a metre, to say the most in centimetres: her skeleton's bind scale, as the room's own)
  const bindScale = new THREE.Vector3();
  new THREE.Matrix4().copy(skin.skeleton.boneInverses[0]).invert().decompose(new THREE.Vector3(), new THREE.Quaternion(), bindScale);
  const cm = (u: number) => +((u / bindScale.x) * 100).toFixed(3);
  const facts = { points: n, mostCm: cm(most), fromShape, twins, frameGapCm: { median: cm(gaps[gaps.length >> 1] ?? 0), most: cm(gaps[gaps.length - 1] ?? 0) } };
  say(`Hem span for "${key}": ${n.toLocaleString()} of her points lifted across a groove, ${facts.mostCm} cm at the most.`);
  (window as unknown as Record<string, unknown>).gdmBake = { done: true, look: key, hemSpan: facts, files: n ? { 'span.bin': toBase64(new Uint8Array(bytes)) } : {} };
}

/**
 * THE LOOK AS IT IS BAKED. With a live hem (heroineLook.ts `liveHem`, liveHem.ts) the stitched band of her drawn shirt
 * is left out of its paint (the game draws it, its seam and its fold): every bake of it -- her pictures, and the palette's
 * and face's masks, which are set against her pictures -- is of the same clothes. `shirt`: that shirt's layer and the
 * band the game is to draw (null for a look without a live hem, or a shirt painted by code: `hemOf`).
 */
function asBaked(key: string, look: (typeof LOOKS)[string]): { readonly look: (typeof LOOKS)[string]; readonly shirt: ReturnType<typeof drawnShirtOf> } {
  if (!look.liveHem || look.hemOf) return { look, shirt: null };
  const shirt = drawnShirtOf(look.clothes);
  if (!shirt) throw new Error(`"${key}" asks for a live hem, but wears no drawn shirt`);
  return { look: { ...look, clothes: withoutPaintedHemBand(look.clothes, shirt.layer) }, shirt };
}

async function start(): Promise<void> {
  const asked = new URLSearchParams(location.search);
  const key = lookKey(asked.get('look'));
  const asDesigned = LOOKS[key];
  // (only the builder's room as it draws the look, its own hem band and all, to picture: see above)
  if (asked.get('room_view') === '1') { await roomView(key, asDesigned); return; }
  const { look, shirt } = asBaked(key, asDesigned);
  // (a drawn shirt's live hem: the room's own probe tells the bake its hem's height, `paintCutState`. The room puts its
  //  probe on the page only when the page's address asks, Char_B SarahLabScene.ts BAKE_ROOM, and that is all the word
  //  changes in the room)
  if (shirt && !asked.has('bakeroom')) history.replaceState(null, '', `${location.pathname}${location.search}&bakeroom`);
  // (only its shirt's hem span across the groove of her seat, the room as the bake opens it: see above)
  if (asked.get('hem_span') === '1') {
    if (!asked.has('bakeroom')) history.replaceState(null, '', `${location.pathname}${location.search}&bakeroom`);
    await bakeHemSpan(key, asDesigned);
    return;
  }
  // (only its palette mask: see above)
  if (asked.get('palette_mask') === '1') { await bakePaletteMask(key, look); return; }
  // (only its head's face mask: see above)
  if (asked.get('face_mask') === '1') { await bakeFaceMask(key, look); return; }
  // (only what a re-bake would change in its paint: see above)
  if (asked.get('paint_diff') === '1') { await paintDiff(key, look); return; }
  say(`Baking "${key}": opening the Character Builder's room…`);

  // A renderer of our own. Nothing is shown on its canvas; the builder compiles and draws her materials with it.
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(16, 16, false);
  document.getElementById('app')!.appendChild(renderer.domElement);

  // ---- 1. the builder's room, with her FULL skin (every point of the body file) ----------------------------------
  const room = await openBuilderRoom({
    renderer, look, lightSkin: false,
    // (a live band is drawn by the game, not baked into her picture: liveBand.ts)
    leaveOutLiveBand: true,
    onProgress: (stage) => say(`Baking "${key}": ${stage}…`),
  });
  // a second of standing, so her springs and anything that landed late have settled
  for (let k = 0; k < 30; k++) room.step(1 / 30);

  const skin = findPaintedSkin(room.model);
  // (a painted shirt's hem: its paint on her skin ends on the drape's own level line, not in patches: `levelShirtHem`)
  // (only for a look whose shirt's hem the game draws as a band: every other keeps the builder's drape as it bakes)
  const levelled = skin && look.hemBand ? levelShirtHem(room.scene, skin) : null;
  if (levelled) say(`Baking "${key}": her shirt's paint ends level with its hem band (${levelled.note})…`);
  // (a hem run live, liveDrape.ts: her shirt's paint left WHOLE, none of it taken off by the drape as it stands in the
  //  room; the game takes it off by the drape's own numbers as it fits it on her, at any belly and stance)
  if (skin && look.liveDrape) {
    const aux = skin.geometry.getAttribute(AUX_ATTRIBUTE) as THREE.BufferAttribute | undefined;
    if (aux) { for (let v = 0; v < aux.count; v++) aux.setX(v, 0); aux.needsUpdate = true; }
    say(`Baking "${key}": her shirt's paint left whole for its live hem…`);
  }
  // A PAINTED SHIRT'S HEM BAND (builder v0.9.95, Char_B hemBand.ts `HemBand`, the mesh 'hemBand'): her own triangles
  // under the shirt's painted hem, a hair out along her facing (0.4 mm), its edges the painted hem's own, spanning the
  // groove of her seat standing, her skin under that span bare of the shirt's paint. It is laid live from her shape and
  // pose, so a bake cannot keep it: written down as a piece it came out a white, ragged sheet (its points have no colour
  // of their own: the shirt's fabric is worked out in its shader). So the bake keeps what lies under it, THE PAINTED HEM
  // (the builder's level line and its stitched band, the same edges the band draws), whole: her skin's "bare under the
  // span" values (the aux attribute's x, `fabricMaterial.setHang`) are cleared, as for a live drape above, and the band is
  // not written down as a piece (`isExtraPiece`). Seen from the front and sides the two are the same; what is not kept is
  // its span across the top of the groove behind (and its fold's few millimetres of shading).
  const hemBandShown = !!room.scene.getObjectByName('hemBand')?.visible;
  if (skin && hemBandShown && !look.liveDrape) {
    const aux = skin.geometry.getAttribute(AUX_ATTRIBUTE) as THREE.BufferAttribute | undefined;
    if (aux) { for (let v = 0; v < aux.count; v++) aux.setX(v, 0); aux.needsUpdate = true; }
    say(`Baking "${key}": a painted shirt's hem: its painted band kept, the builder's live hem band left out…`);
  }
  if (!skin) throw new Error('the room has no painted skin to bake (does this look have painted clothes?)');
  room.scene.updateMatrixWorld(true);

  // Everything the room draws for her, written down so a person can see what a bake leaves out (sneakers, for one).
  const drawn: string[] = [];
  room.scene.traverseVisible((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const g = mesh.geometry, triangles = Math.round((g.index ? Math.min(g.index.count, g.drawRange.count) : g.getAttribute('position').count) / 3);
    const std = material as THREE.MeshStandardMaterial;
    const how = `${(mesh as THREE.SkinnedMesh).isSkinnedMesh ? 'skinned' : `rigid under ${mesh.parent?.name || mesh.parent?.type}`}, ${g.getAttribute('position').count} points, attrs ${Object.keys(g.attributes).join('/')}, ${g.morphAttributes.position?.length ?? 0} shapes, map ${std.map ? 'yes' : 'no'}, vertexColors ${String(std.vertexColors)}, colour #${std.color?.getHexString?.()}, rough ${std.roughness}, side ${std.side}, patched ${material?.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile}`;
    drawn.push(`${mesh.name || '(no name)'} | ${material?.name || material?.type} | ${triangles} triangles${mesh === skin ? ' | HER SKIN' : ''} | ${how}`);
  });

  // ---- 1b. the body FILE itself: its triangles are the ones baked, and its points are checked against the room's (step 4) -------------------------------------------------
  // The fast heroine lays this shape over the file's own points, one for one. That only works while the room keeps
  // the file's points in the file's order, so it is checked here: the same count, and the same place in her texture
  // layout for every point. A bake that fails this check is refused.
  say(`Baking "${key}": checking against the body file…`);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  // (hers, or his for a look on the male body)
  const file = await loader.loadAsync(`${import.meta.env.BASE_URL}${bodyFileFor(look.body.model)}`);
  const fileSkin = findBodySkin(file.scene);
  if (!fileSkin) throw new Error('the body file has no skin mesh');
  const fileTriangles = fileSkin.geometry.index?.array;
  if (!fileTriangles) throw new Error('the body file has no triangle list');

  // ---- 2. her skin's colour, surface detail and shine, as pictures ---------------------------------------------------
  // The builder's materials are run "as seen from" this camera: in front of her, as the room's own camera stands.
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 2000);
  camera.position.set(0, 1.0 * ROOM_UNITS, 3.2 * ROOM_UNITS);
  camera.lookAt(0, 1.0 * ROOM_UNITS, 0);
  camera.updateMatrixWorld(true);

  // The baked pictures get a texture layout of their own: the file's islands moved apart, so far-away (blurred) reads
  // of the picture never mix one island's colour into the next (repackUv.ts explains what went wrong without it).
  const fileLayout = fileSkin.geometry.getAttribute('uv');
  const layout = repackUv(Float32Array.from({ length: fileLayout.count * 2 }, (_, k) => fileLayout.getComponent(k >> 1, k & 1)), fileTriangles, ISLAND_GAP_TEXELS / ALBEDO_SIZE);
  say(`Baking "${key}": her colour (${ALBEDO_SIZE} px)…`);
  // (with the look's freckles and rosy cheeks, if it has them: skinMarks.ts; Mary's, maryHead.ts)
  // (every picture with her eyes straight ahead and her upper lids as the look asks: heroineLook.ts `bakedFace`)
  const lids = look.bakedFace?.upperLids ?? 0;
  const albedo = bakeSkinnedUV(renderer, skin, ALBEDO_SIZE, camera, 'albedo', fileTriangles, layout.uv, look.skinMarks, lids);
  say(`Baking "${key}": her surface detail (${NORMAL_SIZE} px)…`);
  const normal = bakeSkinnedUV(renderer, skin, NORMAL_SIZE, camera, 'normal', fileTriangles, layout.uv, undefined, lids);
  say(`Baking "${key}": her shine (${SURFACE_SIZE} px)…`);
  const surface = bakeSkinnedUV(renderer, skin, SURFACE_SIZE, camera, 'surface', fileTriangles, layout.uv, undefined, lids);

  // ---- 3. her shape: every point of her skin where the builder finally put it -----------------------------------------
  say(`Baking "${key}": her shape…`);
  const rest = restSkinMatrix(skin);
  const capture = captureVertices(renderer, skin, camera, { matrix: rest.matrix });
  const count = capture.count;
  // A FACE SLIDER PAST THE BUILDER'S -1..+1 (faceBeyond.ts): the room laid each up to its end; the rest is laid here,
  // on the captured shape, by the builder's own field for that slider (Mary's and John's faces, 2026-11-22).
  const beyond = layFaceBeyond((look.body.head as { face?: Record<string, number> } | undefined)?.face, fileSkin, look.body.model === 'male-base', capture.position, capture.normal);
  if (beyond.points) say(`Baking "${key}": face sliders past their ends, ${Object.entries(beyond.sliders).map(([id, x]) => `${id} ${x > 0 ? '+' : ''}${x.toFixed(2)}`).join(', ')}: ${beyond.points.toLocaleString()} points, up to ${beyond.mostMm.toFixed(2)} mm…`);
  // which bones move each point, as the builder has them now (it corrects some of the file's own)
  const boneAttribute = skin.geometry.getAttribute('skinIndex'), weightAttribute = skin.geometry.getAttribute('skinWeight');
  const skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) { skinIndex[i * 4 + k] = boneAttribute.getComponent(i, k); skinWeight[i * 4 + k] = weightAttribute.getComponent(i, k); }
  // how tall her bare body stands in the room: every point of her skin as her bones hold it now (three.js's own
  // `getVertexPosition`), in the room's centimetres
  let top = -Infinity, bottom = Infinity;
  const point = new THREE.Vector3();
  const skinWorld = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    skin.getVertexPosition(i, point).applyMatrix4(skin.matrixWorld).toArray(skinWorld, i * 3);
    if (point.y > top) top = point.y;
    if (point.y < bottom) bottom = point.y;
  }

  // ---- 3a''. A PAINTED SHIRT'S LIVE HEM (liveHem.ts): how far over its hem each point of her skin is, metres --------
  // (by the builder's own numbers on her skin as the room drew her picture just now: its rest height and its slip off
  //  her frame, less the hem's height, which the room's probe tells; or, for a shirt painted by code, by its own `hemOf`)
  let hemOver: Float32Array | null = null, shirtHem: ShirtHemLook | null = null;
  const hemFacts: Record<string, number> = {};
  if (look.liveHem) {
    say(`Baking "${key}": her shirt's live hem…`);
    // (her rest places' units a metre: her skeleton's bind scale, as the room's own `unitsPerMetre` is)
    const bindScale = new THREE.Vector3();
    new THREE.Matrix4().copy(skin.skeleton.boneInverses[0]).invert().decompose(new THREE.Vector3(), new THREE.Quaternion(), bindScale);
    hemFacts.bindUnitsPerMetre = +bindScale.x.toFixed(5);
    if (look.hemOf) {
      // (a shirt painted by code: its painters' own measure, in her skin's units, made metres; none off her trunk)
      const raw = look.hemOf.over(measureSkin(skin, !look.paintWithoutShapes));
      hemOver = Float32Array.from(raw, (x) => (Number.isFinite(x) ? x / bindScale.x : HEM_FAR));
      shirtHem = shirtHemLook(look.hemOf.band);
    } else if (shirt) {
      const probe = (globalThis as unknown as { __sarahLabCloth?: { paintCutState?: () => { frame: { unitsPerMetre: number }; cut: { hemY: number | null } } | null } }).__sarahLabCloth;
      const state = probe?.paintCutState?.();
      if (!state || state.cut.hemY === null) throw new Error('the room told no hem for her drawn shirt (its probe, `paintCutState`)');
      const got = hemHeights(skin, state.cut.hemY, state.frame.unitsPerMetre);
      if (!got) throw new Error('her skin has no slip for her drawn shirt (`fabricRest`, `fabricSlip`)');
      hemOver = got.over;
      shirtHem = shirtHemLook(shirt.band, shirt.slip);
      hemFacts.hemYRestUnits = +state.cut.hemY.toFixed(5); hemFacts.unitsPerMetre = +state.frame.unitsPerMetre.toFixed(5); hemFacts.trunkPoints = got.trunk;
    }
    if (!hemOver || hemOver.length !== count) throw new Error(`her shirt's hem was measured on ${hemOver?.length ?? 0} points, her shape has ${count}`);
    // (for a person: how many of her points lie within 3 cm of it)
    let near = 0;
    for (let i = 0; i < count; i++) if (Math.abs(hemOver[i]) < 0.03 && hemOver[i] < HEM_FAR) near++;
    hemFacts.pointsWithin3cm = near;
    say(`Baking "${key}": her shirt's live hem: ${near.toLocaleString()} of her points within 3 cm of it, its band ${((shirtHem?.band ?? 0) * 100).toFixed(1)} cm…`);
  }

  // ---- 3a. her LIVE BAND, if the look has one (liveBand.ts): where each point of her skin near it is from it -----------
  // (measured on the room's own skin, as the room measures its painted layers: the same points, in the same order)
  let band: BandPoints | null = null;
  if (look.liveBand) {
    say(`Baking "${key}": her live band…`);
    band = measureBand(look.liveBand, measureSkin(skin, !look.paintWithoutShapes));
    if (band.count !== count) throw new Error(`the live band was measured on ${band.count} points, her shape has ${count}`);
  }

  // ---- 3a'. her LIVE WAISTBAND, if the look has one (liveWaist.ts): which of her points are her trunk, told now, on
  // her skin as baked (the rest of it is measured once everything else is baked: 3c)
  const waistTrunk = look.liveWaist ? trunkPoints(measureSkin(skin, !look.paintWithoutShapes)) : null;

  // ---- 3b. her extra pieces: what the room draws for this outfit that is not her skin (capturePieces.ts) --------------
  say(`Baking "${key}": her extra pieces…`);
  const fileDictionary = fileSkin.morphTargetDictionary ?? {};
  const fileMotion = MOTION_SHAPES.map((name) => {
    const moves = fileSkin.geometry.morphAttributes.position?.[fileDictionary[name]], out = new Float32Array(count * 3);
    if (moves) for (let i = 0; i < count; i++) { out[i * 3] = moves.getX(i); out[i * 3 + 1] = moves.getY(i); out[i * 3 + 2] = moves.getZ(i); }
    return out;
  });
  // (her hair comes from its own file; the two pieces between her legs are under her leggings and are never seen)
  // (a look may leave the fabric across her cleavage out: on a high-necked suit painted on her skin, graySuit.ts, the
  //  strip's edges came out in her skin's colour, and the suit's paint already runs into her cleavage)
  // (and a second copy of the body file's own mesh, 'Mesh_0', which the room keeps beside his skin on the MALE body: a
  //  plain copy of his 123,023 points that would have been baked as a 9 MB "piece" over him. John, 2026-11-21)
  // (and on the MALE body, two pieces the room lays for HER that it leaves standing on him: the strip across her cleavage,
  //  baked on him as a skin-coloured patch on his chest and a black spike down between his legs, and her tunic's drape,
  //  white flecks at his waist. John, 2026-11-21)
  const herPieceOnHim = (mesh: THREE.Mesh): boolean => look.body.model === 'male-base' && /^(cleavageBridge|tunicDrape)$/.test(mesh.name);
  // (and a painted shirt's live hem band, builder v0.9.95: see above, where her skin keeps its painted hem whole)
  const isExtraPiece = (mesh: THREE.Mesh): boolean => !/^sarah(Hair|Vulva|Vagina)$/.test(mesh.name) && mesh.name !== 'finger-fills' && mesh.name !== 'Mesh_0' && mesh.name !== 'hemBand' && !herPieceOnHim(mesh)
    && !(look.noCleavageBridge && mesh.name === 'cleavageBridge') && !(look.noTunicDrape && mesh.name === 'tunicDrape') && !(look.onlyNamedPieces && !mesh.name);
  // (a painted shirt's drape takes her shirt's own colour just above it, from her baked picture: capturePieces.ts;
  //  looked up on her UNPOSED shape, in its own units: her height in them over her height in metres)
  let lowUnposed = Infinity, highUnposed = -Infinity;
  for (let i = 0; i < count; i++) { const y = capture.position[i * 3 + 1]; if (y < lowUnposed) lowUnposed = y; if (y > highUnposed) highUnposed = y; }
  const unposedPerMetre = (highUnposed - lowUnposed) / ((top - bottom) / ROOM_UNITS);
  const extra = await capturePieces(renderer, camera, room.scene, skin, skinWorld, fileMotion, isExtraPiece, shirtColourFrom(capture.position, layout.uv, albedo, unposedPerMetre, undefined,
    // (a live side panel reaching her hem: the hem band takes its colour there)
    band && look.liveBand ? { ...band, colour: look.liveBand.colour } : null));

  // ---- 3c. her LIVE WAISTBAND (liveWaist.ts): how far under each of his lines (and the baked one) each point of her
  // trunk in the strip is -- up her trunk on her shape as baked, round her on her body file's rest points, her joints
  // as she was bound (the builder's own readers of them, as its rig reads her); then the leggings' own colour and shine
  // just under the baked line, which the game draws them in over the strip
  let waist: WaistPoints | null = null, waistLooks: { colour: string; roughness: number } | null = null;
  if (look.liveWaist && waistTrunk) {
    say(`Baking "${key}": her live waistband…`);
    const restAttr = fileSkin.geometry.getAttribute('position'), restPoint = new THREE.Vector3();
    const restPoints = new Float32Array(restAttr.count * 3);
    for (let i = 0; i < restAttr.count; i++) restPoint.fromBufferAttribute(restAttr, i).applyMatrix4(fileSkin.bindMatrix).toArray(restPoints, i * 3);
    const bind = readBindJoints(file.scene), named = measureHuman(bind).joints;
    const jointAt = (name: keyof WaistJoints) => { const j = bind[named[name]]; return [j.x, j.y, j.z] as const; };
    const joints: WaistJoints = { pelvis: jointAt('pelvis'), spine: jointAt('spine'), chest: jointAt('chest'), neck: jointAt('neck'), hipL: jointAt('hipL'), hipR: jointAt('hipR') };
    // UNDER HER BELLY, THE BUILDER'S HOOP (liveWaist.ts says why): for each of his lines that is one, and the baked one
    // if it is, how far inside it every point of her skin is, asked of the builder on her shape at that line's belly
    const live = look.liveWaist, lines = [...live.keys.map((k) => k.waist), bakedWaist(live)];
    const layers = (look.clothes as { layers: ({ template?: { id: string; params: unknown } | null } | null)[] }).layers;
    const told = await builderHoops(room, renderer, camera, rest.matrix, skin, file, fileSkin, fileTriangles, restPoints, capture.position,
      layers[live.layer]?.template ?? null, live.keys.map((k) => k.belly), look.body.bump, (b) => say(`Baking "${key}": her live waistband at ${b}%…`));
    // (the other lines up her trunk on her shape AS BAKED, round her on her rest points: liveWaist.ts says why; facing
    //  +1, her pregnant torso reaching further forward than back)
    waist = measureWaist(lines, told, waistTrunk, restPoints, capture.position, joints, 1);
    say(`Baking "${key}": her live waistband: ${told.map((t, k) => (t ? `${k < lines.length - 1 ? live.keys[k].belly + '%' : 'baked'} hoop` : null)).filter(Boolean).join(', ') || 'no hoops'}…`);
    // (the middle of what her pictures hold 0.5-6 cm under the baked line: the leggings and their edging, not a speck)
    const reds: number[] = [], greens: number[] = [], blues: number[] = [], rough: number[] = [];
    const at = (rgba: Uint8Array | Uint8ClampedArray, size: number, v: number, channel: number) =>
      rgba[(Math.min(size - 1, Math.floor(layout.uv[v * 2 + 1] * size)) * size + Math.min(size - 1, Math.floor(layout.uv[v * 2] * size))) * 4 + channel];
    const bakedUnder = waist.under[waist.under.length - 1];
    for (let k = 0; k < waist.index.length; k++) {
      if (bakedUnder[k] < 0.01 || bakedUnder[k] > 0.12) continue;
      const v = waist.index[k];
      reds.push(at(albedo.rgba, ALBEDO_SIZE, v, 0)); greens.push(at(albedo.rgba, ALBEDO_SIZE, v, 1)); blues.push(at(albedo.rgba, ALBEDO_SIZE, v, 2));
      rough.push(at(surface.rgba, SURFACE_SIZE, v, 1));
    }
    const middle = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
    const hex = (x: number) => Math.round(x).toString(16).padStart(2, '0');
    waistLooks = { colour: `#${hex(middle(reds))}${hex(middle(greens))}${hex(middle(blues))}`, roughness: +(middle(rough) / 255).toFixed(3) };
  }
  // the lowest point of anything she stands on (her sneakers' soles), over the room's floor
  let lowest = bottom;
  room.scene.traverseVisible((node) => {
    const mesh = node as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !/^sneaker/.test(mesh.name)) return;
    const points = mesh.geometry.getAttribute('position').count;
    for (let i = 0; i < points; i++) lowest = Math.min(lowest, mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld).y);
  });

  // ---- 4. the room's points against the file's, to be sure the two line up -----------------------------------------
  const fileCount = fileSkin.geometry.getAttribute('position').count;
  if (fileCount !== count) throw new Error(`the room's skin has ${count} points but the body file has ${fileCount}: the shape cannot be laid over the file`);
  const roomUv = skin.geometry.getAttribute('uv'), fileUv = fileSkin.geometry.getAttribute('uv');
  let uvOff = 0;
  for (let i = 0; i < count; i++) uvOff = Math.max(uvOff, Math.abs(roomUv.getX(i) - fileUv.getX(i)), Math.abs(roomUv.getY(i) - fileUv.getY(i)));
  if (uvOff > 1e-4) throw new Error(`the room's skin and the body file disagree about her texture layout (by ${uvOff}): the points are not in the same order`);
  // (for the record: how far the builder moved her points from the file's own, and how many points' bones it changed)
  const filePosition = fileSkin.geometry.getAttribute('position');
  let moved = 0, movedMost = 0, weightsChanged = 0;
  const fileBones = fileSkin.geometry.getAttribute('skinIndex'), fileWeights = fileSkin.geometry.getAttribute('skinWeight');
  for (let i = 0; i < count; i++) {
    const d = Math.hypot(capture.position[i * 3] - filePosition.getX(i), capture.position[i * 3 + 1] - filePosition.getY(i), capture.position[i * 3 + 2] - filePosition.getZ(i));
    if (d > 1e-5) moved++;
    if (d > movedMost) movedMost = d;
    for (let k = 0; k < 4; k++) if (fileBones.getComponent(i, k) !== skinIndex[i * 4 + k] || Math.abs(fileWeights.getComponent(i, k) - skinWeight[i * 4 + k]) > 0.01) { weightsChanged++; break; }
  }

  // ---- 4b. A PAINTED SHIRT'S HEM BAND (heroineLook.ts `hemBand`, beltGear.ts `HEM`): the shirt, by the builder's rule
  // (shirtHem.ts); where its paint ends, metres over her hip joints (as she stands in the room), and its colour just
  // above there (the middle of her picture 1-5 cm over it, where the shirt's own paint is whole)
  const shirtWear = look.hemBand ? shirtWearOf(look.clothes) : null;
  let hemBand: { aboveHips: number; colour: string; knit?: HemKnit } | null = null;
  if (shirtWear && levelled) {
    const named = measureHuman(readBindJoints(file.scene)).joints, at = new THREE.Vector3();
    skin.skeleton.update();
    const hipY = Math.min(skin.skeleton.bones[named.hipL].getWorldPosition(at).y, skin.skeleton.bones[named.hipR].getWorldPosition(at).y);
    const reds: number[] = [], greens: number[] = [], blues: number[] = [], rough: number[] = [];
    for (let v = 0; v < count; v++) {
      const y = skinWorld[v * 3 + 1] - levelled.edge;
      if (y < 0.01 * ROOM_UNITS || y > 0.05 * ROOM_UNITS) continue;
      // (her trunk only, not her hands hanging beside it: the shirt's own paint covers it)
      if ((skin.geometry.userData.paintWeights as Float32Array)[v * PAINT_LAYER_COUNT + shirtWear.layer] < 0.9) continue;
      const px = Math.min(ALBEDO_SIZE - 1, Math.floor(layout.uv[v * 2] * ALBEDO_SIZE)), py = Math.min(ALBEDO_SIZE - 1, Math.floor(layout.uv[v * 2 + 1] * ALBEDO_SIZE)), o = (py * ALBEDO_SIZE + px) * 4;
      reds.push(albedo.rgba[o]); greens.push(albedo.rgba[o + 1]); blues.push(albedo.rgba[o + 2]);
      // (and how rough her shirt is baked there: her surface picture's green, as three.js reads it)
      const sx = Math.min(SURFACE_SIZE - 1, Math.floor(layout.uv[v * 2] * SURFACE_SIZE)), sy = Math.min(SURFACE_SIZE - 1, Math.floor(layout.uv[v * 2 + 1] * SURFACE_SIZE));
      rough.push(surface.rgba[(sy * SURFACE_SIZE + sx) * 4 + 1]);
    }
    const middle = (xs: number[]) => { const q = [...xs].sort((a, b) => a - b); return q.length ? q[q.length >> 1] : 128; };
    const hex = (x: number) => Math.round(x).toString(16).padStart(2, '0');
    // its knit, one repeat as long on her as the room lays the shirt's (the room's `unitsPerCm` for her skin: its node's
    // scale; over her rest places' units a metre: her skeleton's bind scale, the room's `unitsPerMetre`)
    const nodeScale = skin.getWorldScale(new THREE.Vector3()).x || 1, bindScale = new THREE.Vector3();
    new THREE.Matrix4().copy(skin.skeleton.boneInverses[0]).invert().decompose(new THREE.Vector3(), new THREE.Quaternion(), bindScale);
    // (as matte as her shirt is BAKED, not its fabric's own number: in the game her skin's shirt is lit by her surface
    //  picture, rougher than the fabric's 0.72, and a band at 0.72 caught more light -- lighter than M1's dark tee and
    //  M2's tank, MEASURED 2026-11-23; at what was baked, 0.92 there, the two read the same)
    const knitAsFabric = hemKnitOf(shirtWear, (ROOM_UNITS_PER_METRE / 100) / nodeScale, bindScale.x);
    const knit = knitAsFabric && rough.length ? { ...knitAsFabric, roughness: +(middle(rough) / 255).toFixed(3) } : knitAsFabric;
    hemBand = { aboveHips: +((levelled.edge - hipY) / ROOM_UNITS).toFixed(4), colour: `#${hex(middle(reds))}${hex(middle(greens))}${hex(middle(blues))}`, ...(knit ? { knit } : {}) };
  }

  // ---- 4c. A HEM RUN LIVE (liveDrape.ts): how much of her painted shirt covers each of her points, as the builder's own
  // paint has it (bodyPaint.ts: its weights, kept with her geometry), one byte a point (drape.bin), for the drape to stay
  // whole over wherever the shirt's paint ends and for her shader to take it off under the drape; and the shirt's
  // length, its knit, and what is under it there: the painted layer under the shirt (her leggings), its colour as its
  // swatch is (`pickHex`) and its fabric's roughness
  const drapeWear = look.liveDrape ? shirtWearOf(look.clothes) : null;
  let drapeCover: Uint8Array | null = null;
  let drapeAs: BakedLookManifest['drape'] | null = null;
  if (drapeWear && skin) {
    const weights = skin.geometry.userData.paintWeights as Float32Array | undefined;
    if (!weights || weights.length !== count * PAINT_LAYER_COUNT) throw new Error('a live hem, but her skin carries no paint weights to read the shirt\'s cover from');
    drapeCover = new Uint8Array(count);
    for (let v = 0; v < count; v++) drapeCover[v] = Math.round(Math.max(0, Math.min(1, weights[v * PAINT_LAYER_COUNT + drapeWear.layer])) * 255);
    const nodeScale = skin.getWorldScale(new THREE.Vector3()).x || 1, bindScale = new THREE.Vector3();
    new THREE.Matrix4().copy(skin.skeleton.boneInverses[0]).invert().decompose(new THREE.Vector3(), new THREE.Quaternion(), bindScale);
    const knit = hemKnitOf(drapeWear, (ROOM_UNITS_PER_METRE / 100) / nodeScale, bindScale.x);
    const layers = (look.clothes as { layers: ({ choice?: { fabric?: FabricPick | null } | null } | null)[] }).layers;
    let under: FabricPick | null = null;
    for (let i = drapeWear.layer - 1; i >= 0 && !under; i--) under = layers[i]?.choice?.fabric ?? null;
    if (!knit || !under) throw new Error('a live hem, but its shirt has no swatch or nothing is painted under it');
    drapeAs = { layer: drapeWear.layer, length: drapeWear.length, knit, under: pickHex(under), underRoughness: fabricFamily(under.family).roughness };
  }

  // ---- 5. write the files ------------------------------------------------------------------------------------------------
  say(`Baking "${key}": writing the files…`);
  const head = normaliseHead(look.body.head);
  const male = look.body.model === 'male-base';
  // her NAVEL control's setting: one of the numbers in her look's body shape (the builder's own text)
  let navel = 0;
  let settings: Record<string, number> = {};
  try { settings = (JSON.parse(look.body.shape) as { shape?: Record<string, number> }).shape ?? {}; navel = Number(settings.navel ?? 0) || 0; } catch { /* no shape text: the defaults */ }
  const percent = (key: string): number => (Number.isFinite(settings[key]) ? Number(settings[key]) : 100);
  // the week her belly stands for, off her own chart (her look's pregnancy numbers), or 0 when she is not pregnant
  const pregnancy = readPregnancy((look.body as { pregnancy?: unknown }).pregnancy);
  const weeks = pregnancy.pregnant ? herWeek(look.body.bump, 1, pregnancy) : 0;
  const roomMaterial = (Array.isArray(skin.material) ? skin.material[0] : skin.material) as THREE.MeshStandardMaterial;
  const manifest: BakedLookManifest = {
    version: 1,
    look: key,
    bakedAt: new Date().toISOString(),
    builderVersion: __APP_VERSION__,
    belly: look.body.bump,
    vertexCount: count,
    barefootHeightMetres: (top - bottom) / ROOM_UNITS,
    navel,
    motion: { walkBob: percent('walkBob'), walkSway: percent('walkSway'), breastBounce: percent('breastBounce') },
    weeks,
    normalScale: [roomMaterial.normalScale?.x ?? 1, roomMaterial.normalScale?.y ?? 1],
    // (HIS HAIR too, since builder v0.9.71 (his twelve hairstyles, John 2026-11-21): the game hangs HIS file of that
    //  style on him, fastHair.ts. A male look with no head of its own gets none: the default head is HER ponytail.)
    hair: head.hair.style === HAIR_STYLE_NONE || (male && !look.body.head) ? null : { style: head.hair.style, colour: head.hair.colour, length: head.hair.length },
    body: look.body.model,
    files: { albedo: 'albedo.webp', normal: 'normal.webp', surface: 'surface.webp', shape: 'shape.bin', pieces: extra.pieces.length ? 'pieces.bin' : null, ...(band ? { band: 'band.bin' } : {}), ...(hemOver ? { hemOver: 'hem.bin' } : {}), ...(waist ? { waist: 'waist.bin' } : {}), ...(drapeCover ? { drape: 'drape.bin' } : {}) },
    // (the live band's colour: the game draws it, liveBand.ts)
    ...(look.liveBand ? { band: { colour: look.liveBand.colour } } : {}),
    // (the live waistband: the leggings' colour and shine as baked, and the bellies his lines are for: liveWaist.ts)
    ...(look.liveWaist && waistLooks ? { waist: { ...waistLooks, bellies: look.liveWaist.keys.map((k) => k.belly) } } : {}),
    // (a painted shirt's live hem: the builder's numbers for its band, seam and fold, liveHem.ts)
    ...(shirtHem ? { shirtHem } : {}),
    // (a painted shirt's hem band: where its paint ends over her hip joints and its colour, beltGear.ts `hem`)
    ...(hemBand ? { hem: hemBand } : {}),
    // (a hem run live: which layer the shirt is, its length and knit, and what is under it: liveDrape.ts)
    ...(drapeAs && drapeCover ? { drape: drapeAs } : {}),
    facts: {
      drawnInTheRoom: drawn,
      extraPieces: extra.notes, lowestPointOverTheFloorMetres: lowest / ROOM_UNITS,
      solesOverTheFloorMetres: bottom / ROOM_UNITS, crownOverTheFloorMetres: top / ROOM_UNITS,
      pointsTheBuilderMoved: moved, movedMostGeometryUnits: movedMost, pointsWithChangedBones: weightsChanged,
      restSkinSpread: rest.spread, captureMissing: capture.missing,
      faceSlidersPastTheirEnds: beyond, upperLidsAsBaked: lids,
      liveBandPoints: band?.index.length ?? 0,
      liveWaistPoints: waist?.index.length ?? 0,
      ...(hemOver ? { liveHem: hemFacts } : {}),
      albedoCoveredTexels: albedo.coveredCount, textureIslands: layout.islands, islandsShrunkTo: layout.scale,
    },
  };
  const blobs: Record<string, Blob> = {
    'albedo.webp': await toWebp(albedo.rgba, ALBEDO_SIZE, ALBEDO_QUALITY),
    'normal.webp': await toWebp(normal.rgba, NORMAL_SIZE, NORMAL_QUALITY),
    'surface.webp': await toWebp(surface.rgba, SURFACE_SIZE, SURFACE_QUALITY),
    'shape.bin': new Blob([packShape({ count, position: capture.position, normal: capture.normal, uv: layout.uv, skinIndex, skinWeight }) as BlobPart], { type: 'application/octet-stream' }),
    'look.json': new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }),
  };
  if (band) blobs['band.bin'] = new Blob([packBand(band) as BlobPart], { type: 'application/octet-stream' });
  if (hemOver) blobs['hem.bin'] = new Blob([packHem(hemOver) as BlobPart], { type: 'application/octet-stream' });
  if (waist) blobs['waist.bin'] = new Blob([packWaist(waist) as BlobPart], { type: 'application/octet-stream' });
  if (drapeCover) blobs['drape.bin'] = new Blob([drapeCover as BlobPart], { type: 'application/octet-stream' });
  if (extra.pieces.length) blobs['pieces.bin'] = new Blob([packPieces(extra.pieces) as BlobPart], { type: 'application/octet-stream' });
  Object.assign(blobs, extra.pictures);

  // download buttons for a person, small previews of the pictures, and base64 for a script
  const filesHost = document.getElementById('files')!, picturesHost = document.getElementById('pictures')!;
  const files: Record<string, string> = {};
  let total = 0;
  for (const [name, blob] of Object.entries(blobs)) {
    total += blob.size;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.textContent = `${name} (${(blob.size / 1024).toFixed(0)} KB)`;
    filesHost.appendChild(link);
    if (name.endsWith('.webp')) { const img = document.createElement('img'); img.src = url; img.title = name; picturesHost.appendChild(img); }
    files[name] = toBase64(new Uint8Array(await blob.arrayBuffer()));
  }
  room.dispose();
  say(`Baked "${key}": ${Object.keys(blobs).length} files, ${(total / 1048576).toFixed(2)} MB. Put them in Game/public/heroines/${key}/\n`
    + `${count.toLocaleString()} points; the builder moved ${moved.toLocaleString()} of them (by up to ${movedMost.toFixed(4)} of the file's units) and changed the bones of ${weightsChanged.toLocaleString()}.\n`
    + `Drawn in the room:\n  ${drawn.join('\n  ')}`);
  (window as unknown as Record<string, unknown>).gdmBake = { done: true, look: key, manifest, files };
}

start().catch((error: unknown) => {
  const message = String((error as Error)?.stack ?? error);
  say(`The bake failed: ${message}`);
  (window as unknown as Record<string, unknown>).gdmBakeError = message;
});
