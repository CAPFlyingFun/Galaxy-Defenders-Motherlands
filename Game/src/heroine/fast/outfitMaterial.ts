// ============================================================================
// outfitMaterial.ts -- the fast heroine's skin material: ONE ordinary three.js
// material wearing her baked look.
//
// In the builder's room her skin's material is the file's material with a long
// chain of shader patches on it (paint layers, fabric swatches, her face, her
// breathing, softening under cloth...). All of that work was done once by the
// bake (src/bake/), so here her skin is the plainest material three.js has for
// a lit surface, reading three pictures:
//   map           her finished colour (skin, face and painted outfit)
//   normalMap     her fine surface detail as the builder lit it
//   roughnessMap  \  how shiny each spot is (one picture: green = roughness,
//   metalnessMap  /  blue = metalness)
//
// PORTED FROM Anthill Airways' DEV Room (devRoom.ts `paintedMaterial`): only
// the idea of keeping TWO versions, "fine" with the surface-detail picture and
// "plain" without. On a much lighter body the detail picture no longer lines
// up with the big triangles and shows as dark blotches, so levels under 25 %
// wear the plain one. The DEV Room's own stand-in outfit (a tee and leggings
// coloured by height in the shader) is NOT used: her outfit is the builder's
// real one, from the bake.
// ============================================================================
import * as THREE from 'three';
import type { BakedLook } from './bakedLook';
import { freeMaterial } from './bodyFile';
import { hemUnits } from '../liveHem';
import { sizedPicture } from '../../core/textureSizes';
import { WAIST_RANGE, WAIST_SOFTEST, WAIST_UNDER, waistWeights } from '../liveWaist';
import { EMBLEM_GLSL, EMBLEM_PICTURE, type EmblemFrame, type EmblemStyle } from './emblem';
import { FRONT_PANELS_GLSL, type FrontPanelFrame, type FrontPanelStyle } from './frontPanels';

export interface SkinMaterials {
  /** For levels of 25 % and over: with her fine surface detail. */
  readonly fine: THREE.MeshStandardMaterial;
  /** For lighter levels: the same without it. */
  readonly plain: THREE.MeshStandardMaterial;
  /** The live knit's stitch size (see ClothShine `knit`); nothing when the look has no live knit. */
  setKnitStitch(stitch: number): void;
  /**
   * TWO TONES (ClothShine `twoTone`): which of her skeleton's bones are her arms (by their number in her skeleton: every
   * bone from each shoulder joint out to her fingertips), and her feet's height in her model's own units, as baked. Told
   * once her skeleton is measured; until then the top colour is only above the line on her trunk.
   */
  setToneArms(armBones: readonly number[], floorY: number): void;
  /**
   * Her belly now (0-200 %): where her live waistband's top is drawn (liveWaist.ts) and how high her two tones' line is
   * (ClothShine `twoTone.lift`); nothing when the look has neither.
   */
  setWaistBelly(belly: number): void;
  /**
   * THE EMBLEM (ClothShine `emblem`, emblem.ts): where it lies on her skin as baked, found once her skeleton is measured
   * (`emblemFrame`). Until it is told, none is drawn; nothing when the look has none.
   */
  setEmblem(frame: EmblemFrame | null): void;
  /** THE FRONT PANELS (ClothShine `frontPanels`, frontPanels.ts): where they lie on her, found once (`frontPanelFrame`). */
  setFrontPanels(frame: FrontPanelFrame | null): void;
  /**
   * HER ACCENT MOVED TO ANOTHER COLOUR NOW ('#rrggbb'; null: as baked), on her skin only: the palette's shift, her live band
   * when it is the accent, and the emblem's mark. Only for a look made with a palette (its mask loaded); her 3D gear keeps
   * the colour it was made in. For the TOTL export's renders (export/totlExport.ts).
   */
  setPaletteNow(to: string | null): void;
  /**
   * HER TWO TONES AS DRAWN (ClothShine `twoTone`; null: none): the suit's own colour, the top colour (both linear), the
   * line's height in her model's own units (level on her shape as it is now) and her arms' bones (by their number in her
   * skeleton). For the clothing library's export (export/clothingExport.ts), which carries the line as a rule.
   */
  toneNow(): { readonly on: THREE.Color; readonly top: THREE.Color; readonly lineY: number; readonly armBones: readonly number[]; readonly lineAt: (belly: number) => number } | null;
  /** Her two tones drawn or left off (the clothing library's export draws her colour without them); drawn by default. */
  setToneShown(shown: boolean): void;
  /**
   * HER SHIRT'S HEM SPANNING THE GROOVE OF HER SEAT (liveHem.ts): how far she stands on her feet, 0..1 (seated, none), as
   * the builder spans it; nothing when the look has no span.
   */
  setHemSpan(standing: number): void;
  dispose(): void;
}

/** TWO TONES: how many of her skeleton's bones the shader can tell apart (she has 67). */
const TONE_BONES = 96;

/** Below this detail her skin wears the plain material (the DEV Room's number). */
export const FINE_FROM_DETAIL = 25;

/**
 * Make her skin's two materials from the body file's own skin material (its settings are kept: which side is
 * drawn, how the detail picture is read) and a baked look. The file's own pictures are freed: nothing reads them.
 */
/** Roughness at and above this in her surface picture is cloth (the builder's knits are 0.72 to 0.97; her skin is under 0.6). */
const CLOTH_FROM = 0.62;
/**
 * ...and at and above this, the SMOOTH cloth: the builder's Flat family (0.92), which a look uses for glossy trim. (The
 * athletic knit is 0.72, well under it. Jersey, rib and sweater knits are up here too: a look that wants its trim to
 * shine does not use them.)
 */
const TRIM_FROM = 0.85;

/**
 * HER SKIN'S RELIEF, LAID FLAT UNDER CLOTH (v0.2.212; scripts/share_body_files.py). Her relief picture is now her
 * BODY's, one for every outfit of it: her skin's relief everywhere she is ever bare. Each outfit's own picture had the
 * same skin relief on her bare skin (99.3 % of texels within 3 of 255) and was FLAT under its cloth (99.5 % within 3 of
 * 255 of flat), so the shader lays it flat wherever this outfit's own surface picture reads as cloth, which gives back
 * what each outfit's own picture had, from one shared picture. Its cloth's live detail (knits, prints) is added after,
 * as before. One more read of the surface picture, which three.js reads there anyway.
 */
function flatUnderCloth(material: THREE.MeshStandardMaterial): void {
  const before = material.onBeforeCompile;
  const keyBefore = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    // (put straight after three.js reads the relief picture: before any of the outfit's own lines, which come after it)
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(mix(normal, nonPerturbedNormal, smoothstep(${(CLOTH_FROM - 0.04).toFixed(3)}, ${CLOTH_FROM.toFixed(3)}, texture2D(roughnessMap, vRoughnessMapUv).g)));`);
  };
  material.customProgramCacheKey = () => `${keyBefore.call(material)}-flat-under-cloth1`;
}

/**
 * How shiny a look's cloth is: `cloth` the roughness its knits take, `trim` the roughness its smooth (Flat) cloth takes.
 * Either left out: that cloth keeps its own.
 */
export interface ClothShine {
  readonly cloth?: number;
  readonly trim?: number;
  /**
   * A METAL SHEEN on all her cloth (0 cloth, 1 all metal; Joshua, 2026-11-20: "a shiny gold... silver"): its
   * highlights take its own colour, as a metal's do, and its plain colour darkens by as much. The game has no
   * reflections of a sky to show in a full metal, so a little (about a third) reads as metallic without going dark.
   * Left out: none.
   */
  readonly metal?: number;
  /**
   * TWO TONES (Joshua, 2026-11-20: "top half above belly/at bottom of breasts one tone, and below another, but still
   * the same outfit"): wherever her cloth was baked in `on`, the cloth above `line` metres up her (as baked, from her
   * feet: the bottom of her bust is about 1.19) and all down her arms is drawn in `top` instead, keeping its shading.
   * Worked out for every pixel on her shape as it is now, so the line is clean, level and stays put on her as she moves.
   * `lift` ([belly %, metres], straight between, held past the ends): how far the line rises as her belly grows, so the
   * band under her bust keeps its width along her skin as the top of her bump fills in under it (gear.ts TWO_TONE_LIFT).
   */
  readonly twoTone?: { readonly on: string; readonly top: string; readonly line: number; readonly lift?: readonly (readonly [number, number])[] };
  /**
   * Darken the knit's GRAYS by this much (0.5 halves their light): the knit keeps its stitches, only darker (Joshua,
   * 2026-11-19: "manually darkening the image about 50%"). Coloured knit -- a red stripe -- and the smooth trim are
   * left as they are. Left out: no darkening.
   */
  readonly darken?: number;
  /**
   * A LIVE KNIT drawn over the suit's grays by the game (Joshua, 2026-11-19: "a temporary texture stitch amount from
   * 0.5-4x so I can adjust in the game in real time"): the athletic knit's Dark gray swatch from his fabric pack
   * (public/fabrics/athletic-darkgray-tile.jpg), laid on her from three sides, so it needs no seams on her skin's
   * picture and its size can change while she moves (`SkinMaterials.setKnitStitch`). Its stitch is the builder's:
   * 1 is the knit at its own size, a 5 cm repeat. Left out: none (the knit is only what the bake painted).
   */
  readonly knit?: KnitTile & { readonly stitch: number; readonly strength: number };
  /**
   * WHICH CLOTH THE LIVE KNIT COVERS: left out, the suit's grays (the catsuit); a colour (as '#rrggbb'), only the cloth
   * baked in that colour, which it REPLACES with the knit picture's own colours (Joshua, 2026-11-20, Look 2: "add this
   * for the navy blue texture" -- his navy picture on her navy, the white and gold left smooth).
   */
  readonly knitOn?: string;
  /**
   * PICTURES LAID ON ONE COLOUR EACH, in their own colours (Joshua, 2026-11-20, Look 2: his navy picture, then "Here is a
   * texture for the gold"): wherever her cloth was baked in `on`, the picture `file` (in public/) shows instead,
   * repeating every `metres`, laid on from three sides (with `depth`, metres, its light parts stand out that far: Joshua,
   * 2026-11-20, "add some depth to the blue and gold textures") as the live knit is, so it stretches with her. Up to three
   * (his navy, gold and white: "We could do this for the white... looks kind of sci-fi techy").
   */
  readonly prints?: readonly { readonly file: string; readonly on: string; readonly metres: number; readonly depth?: number }[];
  /**
   * THE A.R.C.H. EMBLEM on her chest (emblem.ts; the board of Mary's and John's suits): a small picture laid on her skin
   * by her shader for every pixel, so it is sharp at any texture size (baked into her 1024 picture it was a smudge).
   * Its colours and where it sits. Left out: none.
   */
  readonly emblem?: EmblemStyle;
  /**
   * PANELS DRAWN LIVE ON THE FRONT OF HER SUIT (frontPanels.ts; the green and gold catsuit's gold bodice, belly shield
   * and copper straps): from a picture of signed distances, so their edges are clean at any texture size. Left out: none.
   */
  readonly frontPanels?: FrontPanelStyle;
}

/**
 * A live knit's picture: its file (in public/), its middle brightness (0-255, as measured from the file), and, if it
 * has one, its HEIGHT picture (white raised, black low, the same size and lined up thread for thread) with the real
 * depth of its threads in metres: the light then catches each thread as if it stood out that far.
 */
export interface KnitTile { readonly file: string; readonly middle: number; readonly bump?: { readonly file: string; readonly depth: number } }
/** The athletic knit's Dark gray swatch, from Joshua's fabric pack. */
export const ATHLETIC_KNIT: KnitTile = Object.freeze({ file: 'fabrics/athletic-darkgray-tile.jpg', middle: 46.2 });
/**
 * THE PERFORATED MESH of Look 1's picture (Joshua, 2026-11-19: "a multi-layer breathable mesh, but where no skin
 * shows through the holes"), drawn by scripts/make_mesh_tile.py (which prints its middle brightness).
 */
export const PERFORATED_MESH: KnitTile = Object.freeze({ file: 'fabrics/perforated-mesh-tile.png', middle: 122.3 });
/**
 * JOSHUA'S WOVEN MESH PHOTO (2026-11-19: "Are you able to apply this texture to her fabric?"), made to tile by
 * scripts/make_weave_tile.py (light flattened, edges cross-faded thread on thread, glints softened; it prints the
 * middle brightness). About 40 threads to the picture.
 */
/**
 * JOSHUA'S NAVY PICTURE for Look 2 (2026-11-20: "Can you add this for the navy blue texture?"): a deep royal blue
 * knit with fine ribs and a few glints, cross-faded at its edges so it repeats (public/fabrics/navy-sparkle-tile.png).
 * Laid on in its own colours over the navy (ClothShine `knitOn`).
 */
export const NAVY_SPARKLE = Object.freeze({ file: 'fabrics/navy-sparkle-tile.png' });
/** JOSHUA'S GOLD GLITTER picture for Look 2's gold (2026-11-20: "Here is a texture for the gold"), made to repeat the same way. */
export const GOLD_GLITTER = Object.freeze({ file: 'fabrics/gold-glitter-tile.png' });
/**
 * JOSHUA'S PEBBLE PICTURE for the bronze catsuit (2026-11-20: "found this texture but looks more muddy then bronze"):
 * only its GRAIN is kept, as a gentle shading (12%) of the suit's own bronze and as depth, so it reads as a pebbled
 * metallic leather, not brown mud (public/fabrics/bronze-pebble-tile.png).
 */
export const BRONZE_PEBBLE = Object.freeze({ file: 'fabrics/bronze-pebble-tile.png' });
/** JOSHUA'S WHITE TECH picture for Look 2's white (2026-11-20: "looks kind of sci-fi techy"), made to repeat, its middle the suit's white. */
export const WHITE_TECH = Object.freeze({ file: 'fabrics/white-tech-tile.png' });
export const WOVEN_MESH: KnitTile = Object.freeze({
  file: 'fabrics/woven-mesh-tile.png', middle: 68.7,
  // (its HEIGHT, made by Joshua in his Local Texture Lab, docs/tools/Local_Texture_Lab.html, from the tile above: the
  //  lab's own seam pass touched the tile's outer edge, so the tile is the lab's Base Color, lined up with the height.
  //  Joshua, 2026-11-19: "some real 3D depth even if only like 0.5mm")
  bump: { file: 'fabrics/woven-mesh-height.png', depth: 0.0005 },
});
/** Which knit the catsuit wears (Settings -> HEROINE -> Suit fabric): the picture and the size it is drawn at. */
export const SUIT_KNITS = Object.freeze({
  // (his photo: a picture repeat of 12 cm, so a thread about every 3 mm. Joshua, 2026-11-19: finer than the 3x it was
  //  first, which read "a bit coarse" in first person; under 2.4 it blurred to plain black from the usual camera)
  weave: { ...WOVEN_MESH, stitch: 2.4, strength: 1 },
  // (the perforated mesh drawn by code, at Joshua's 1.5x)
  mesh: { ...PERFORATED_MESH, stitch: 1.5, strength: 1 },
});

/** The builder's smooth Flat cloth's own roughness (its surface picture reads 0.92): a live band's, when a look sets no trim. */
const BAND_FLAT_ROUGHNESS = 0.92;

/**
 * THE LIVE BAND, in her skin's shader (liveBand.ts). Each point carries three numbers, blended over each triangle:
 * `across` (how far from the band's middle line, square to it, on her skin AS BAKED), `half` (half the band's width
 * there) and how much her skin round her has STRETCHED there since the bake (shapedBody.ts `measureBandStretch`, worked
 * out on the CPU as her shape changes). A pixel is inside the band where |across| times that stretch -- how far it is
 * NOW -- is under `half`: the band keeps its width however her belly grows.
 * (First tried: the stretch worked out here, for each triangle, from how her skin changes from one pixel to the next.
 * Correct on average, but it jumps a little from one triangle to the next, and the band's edge, half a band from its
 * middle, moved with every jump: a notched edge with orange flecks, 2026-11-23.)
 *
 * THE EDGE is blended over about one pixel (how much the inside-ness changes from one pixel to the next), so it is sharp
 * and smooth at any distance, whatever the size of her picture.
 */
const BAND_GLSL = `
float gdmBandIn(vec3 band) {
  float inside = band.y - abs(band.x) * clamp(band.z, 0.25, 4.0);
  return clamp(inside / max(fwidth(inside), 1e-7) + 0.5, 0.0, 1.0) * step(1e-6, band.y);
}
`;

/**
 * THE LIVE WAISTBAND, in her skin's shader (liveWaist.ts). Each point carries six numbers, blended over each triangle:
 * how far under each of his lines it is (`waistKeys` the first four, `waistMore.x` the fifth) and under the baked line
 * (`waistMore.y`), minus over it, each read as -1..1 and multiplied back by WAIST_RANGE. Her belly weighs his lines
 * (`waistWeights`, `waistWeightLast`: the two either side of her belly), and the leggings are drawn wherever the pixel
 * is under the blended line -- but only down to WAIST_UNDER under the baked line, where the baked leggings take over
 * (their own black edging). Both edges are drawn over one pixel, softened over no more than WAIST_SOFTEST.
 */
const WAIST_GLSL = `
float gdmWaistIn(vec4 keys, vec2 more) {
  float inside = (dot(keys, waistWeights) + more.x * waistWeightLast) * ${WAIST_RANGE.toFixed(3)};
  float shown = clamp(inside / clamp(fwidth(inside), 1e-7, ${WAIST_SOFTEST.toFixed(3)}) + 0.5, 0.0, 1.0);
  float baked = ${WAIST_UNDER.toFixed(3)} - more.y * ${WAIST_RANGE.toFixed(3)};
  return shown * clamp(baked / clamp(fwidth(baked), 1e-7, ${WAIST_SOFTEST.toFixed(3)}) + 0.5, 0.0, 1.0);
}
`;

/**
 * HER SHIRT'S LIVE HEM, in her skin's shader (liveDrape.ts). Each point carries two numbers (shapedBody.ts `hemCut`): how
 * far it is under the builder's drape as last fitted on her (`TunicDrape.hang`) and how much of her shirt's paint is
 * there (the bake's drape.bin). Where both are over a half her shirt's paint is taken off, as the builder's room takes
 * it off (fabricMaterial.ts: the shirt layer times 1 - fabricEdge(hang)), and the leggings' colour under it shows. Each
 * edge drawn as the builder draws its edges (`fabricEdge`: over three quarters of a pixel, never under 0.002).
 */
const HEM_GLSL = `
float gdmHemEdge(float m) { float w = max(fwidth(m) * 0.75, 0.002); return smoothstep(0.5 - w, 0.5 + w, m); }
float gdmHemIn(vec2 cut) { return gdmHemEdge(cut.x) * gdmHemEdge(cut.y); }
`;

/**
 * HER PAINTED SHIRT'S HEM, DRAWN AS THE BUILDER DRAWS IT (liveHem.ts; Char_B hemBand.ts, whose shader lines these are,
 * formula for formula). Each point carries how far over the hem it is (`hemOver`, metres), blended over each triangle as
 * the builder's own number is, so its 0 is the baked hem's edge. From it: the stitched band a shade darker
 * (`shirtHemBand.x` deep, `.y` darker), its seam along the band's top (`.z` darker, `.w` either side, but never thinner
 * than three quarters of how much the number changes from one pixel to the next: a line at any distance), and the fold
 * (`shirtHemRoll`): over its bottom `x` metres its facing is tipped down along her (`vHemUp`, her model's up carried by
 * her bones) by up to `y` radians, so its edge is lit as cloth turning under. Nothing under the hem is touched.
 */
const SHIRT_HEM_COLOUR = [
  'float shirtHemA = max(fwidth(vHemOver) * 0.75, 1e-7);',
  'float shirtHemOn = smoothstep(-shirtHemA, shirtHemA, vHemOver);',
  'if (shirtHemBand.x > 0.0) {',
  '  diffuseColor.rgb *= 1.0 - shirtHemBand.y * shirtHemOn * (1.0 - smoothstep(shirtHemBand.x - shirtHemA, shirtHemBand.x + shirtHemA, vHemOver));',
  '  diffuseColor.rgb *= 1.0 - shirtHemBand.z * (1.0 - smoothstep(shirtHemBand.w, shirtHemBand.w + shirtHemA, abs(vHemOver - shirtHemBand.x)));',
  '}',
];
const SHIRT_HEM_FOLD = [
  'if (shirtHemRoll.y > 0.0) {',
  '  vec3 shirtHemUp = vHemUp - dot(vHemUp, normal) * normal;',
  '  float shirtHemUl = length(shirtHemUp), shirtHemT = clamp(1.0 - vHemOver / shirtHemRoll.x, 0.0, 1.0);',
  '  float shirtHemTurn = shirtHemRoll.y * shirtHemT * shirtHemT * shirtHemOn;',
  '  if (shirtHemUl > 0.0 && shirtHemTurn > 0.0) normal = normalize(normal * cos(shirtHemTurn) - (shirtHemUp / shirtHemUl) * sin(shirtHemTurn));',
  '}',
];

/**
 * HER SHIRT'S HEM SPAN (liveHem.ts): her points under the hem are moved across the groove of her seat fully to this far
 * under it, and none from this far (metres). Her points round there are about a centimetre apart, so every triangle the
 * hem's line crosses is moved whole.
 */
const SPAN_UNDER = [0.006, 0.016] as const;
/**
 * A CROP TOP'S HEM LAID OFF HER SKIN'S SLIP (liveHem.ts `slip`): her points near the line are drawn from her
 * picture this far (metres) to the right side of the hem's edge as baked, so they are all the shirt's or all her skin's
 * (the baked edge's own soft pixels left behind), and no further than this from where they are.
 */
const LEVEL_GAP = 0.003, LEVEL_REACH = 0.04;
/** A number as GLSL writes it (always with its point). */
const glslFloat = (x: number): string => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/**
 * Roughness under this in her surface picture is her bare skin or the soft edge of a cloth on it (her skin reads under
 * 0.58, her knits 0.72 and up): the live waistband draws only there. At skinTexture.ts's own 0.58 the edge pixels, half
 * skin and half cloth, were half drawn, and a pale hairline was left along her top's hem and the baked leggings' edge.
 */
const WAIST_BARE_BELOW = 0.7;

/** The emblem's roughness (it is printed on, a little glossier than the cloth under it: emblem.ts). */
const EMBLEM_ROUGHNESS = 0.32;

/** A live knit's repeat at stitch 1, metres (the builder's athletic knit: 5 cm). */
const KNIT = Object.freeze({ tileMetres: 0.05 });

/**
 * A LOOK IN ANOTHER COLOUR (looks/palettes.ts; Joshua, 2026-12-09: matching colour options for Mary and John): its
 * palette mask (bakedLook.ts `loadPaletteMask`: how much of each texel of her colour picture is the look's accent), the
 * accent as baked and the colour it is worn in now.
 */
export interface PaletteShift {
  readonly mask: THREE.Texture;
  readonly from: string;
  readonly to: string;
}

/**
 * @param unitsPerMetre  how many of her skin model's own units make a metre (the live knit's size is in metres)
 * @param palette        her look's accent worn in another colour (looks/palettes.ts), or none: its own colours
 * @param toneMask       a two-tone catsuit's tone mask (bakedLook.ts `loadToneMask`: the suit's share of each texel along
 *                       the edges where it meets her skin), or none: her two tones by the old rule alone
 */
/** A table of [belly %, value] read at a belly: straight between its rows, held past its ends; 0 with no table. */
export function liftAt(table: readonly (readonly [number, number])[] | undefined, belly: number): number {
  if (!table || !table.length) return 0;
  if (belly <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [b0, v0] = table[i - 1], [b1, v1] = table[i];
    if (belly <= b1) return v0 + (v1 - v0) * (belly - b0) / (b1 - b0 || 1);
  }
  return table[table.length - 1][1];
}

export function makeSkinMaterials(fileMaterial: THREE.Material, look: BakedLook, renderer: THREE.WebGLRenderer, shine?: ClothShine, unitsPerMetre = 1, palette?: PaletteShift, toneMask?: THREE.Texture): SkinMaterials {
  // THE LIVE KNIT's swatch and its numbers, shared by both materials (so the slider moves them together)
  const knitColour = shine?.knitOn ? new THREE.Color(shine.knitOn) : null;   // (in the working colours: as her colour is read)
  const knitUniforms = shine?.knit ? {
    // (her suit's fabric tiles are WORLD pictures by their size setting: core/textureSizes.ts, v0.2.148; their colour
    //  space is set below, before the picture arrives)
    knitMap: { value: sizedPicture(import.meta.env.BASE_URL + shine.knit.file, 'world') },
    knitTile: { value: KNIT.tileMetres * shine.knit.stitch * unitsPerMetre },
    knitStrength: { value: shine.knit.strength },
    knitMiddle: { value: shine.knit.middle / 255 },
    // (its height picture, if it has one; a 1 x 1 flat picture otherwise, so the shader is the same either way)
    knitHeightMap: { value: shine.knit.bump
      ? sizedPicture(import.meta.env.BASE_URL + shine.knit.bump.file, 'world')
      : new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) },
    // (the threads' real depth, metres: the same whatever size the stitch is drawn at)
    knitDepth: { value: shine.knit.bump?.depth ?? 0 },
  } : null;
  if (knitUniforms) {
    const t = knitUniforms.knitMap.value;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    // (read as plain numbers, how light each part of a stitch is; or, laid on in its own colours, as the colours it shows)
    t.colorSpace = knitColour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const h = knitUniforms.knitHeightMap.value;
    h.wrapS = h.wrapT = THREE.RepeatWrapping;
    h.colorSpace = THREE.NoColorSpace;
    h.anisotropy = t.anisotropy;
  }
  // THE PRINTS (ClothShine `prints`): each picture, its repeat and the colour it covers
  const prints = (shine?.prints ?? []).slice(0, 3).map((p) => {
    const map = sizedPicture(import.meta.env.BASE_URL + p.file, 'world');
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return { map, tile: p.metres * unitsPerMetre, on: new THREE.Color(p.on), depth: p.depth ?? 0 };
  });
  // TWO TONES: the colours, her arms' bones (1 each, told later: `setToneArms`) and the line
  const tone = shine?.twoTone;
  const toneUniforms = tone ? {
    toneOn: { value: new THREE.Color(tone.on) },
    toneTop: { value: new THREE.Color(tone.top) },
    toneLineY: { value: 1e9 },
    // (its tone mask: the edges where the suit meets her skin, made smooth; a 1-texel stand-in with none, never read)
    ...(toneMask ? { toneMap: { value: toneMask } } : {}),
  } : null;
  // HER ARMS' BONES (1 each, told later: `setToneArms`): for two tones (her arms wear the top colour) and the front
  // panels (never laid on an arm hanging in front of her suit)
  const armUniforms = tone || shine?.frontPanels ? { toneArm: { value: new Array<number>(TONE_BONES).fill(0) } } : null;
  // (her two tones while left off: their line and arms as they were, `setToneShown`)
  let toneHidden: { lineY: number; arms: number[] } | null = null;
  // (her feet's height as baked, told with her arms (until then no line: none is drawn), and her belly now: where the
  //  line is drawn, `toneLineAt`)
  let toneFloorY: number | null = null, toneBelly = 10;
  /** The two tones' line in her model's own units at a belly: `line` metres up her, risen by `lift` at that belly. */
  const toneLineAt = (belly: number): number => (toneFloorY ?? 1e9) + ((tone?.line ?? 0) + liftAt(tone?.lift, belly)) * unitsPerMetre;
  /** Sets the line's uniform for her belly now (kept aside while the tones are left off). */
  const layToneLine = (): void => {
    if (!toneUniforms || !tone || toneFloorY === null) return;
    if (toneHidden) toneHidden.lineY = toneLineAt(toneBelly); else toneUniforms.toneLineY.value = toneLineAt(toneBelly);
  };
  // THE EMBLEM (emblem.ts): its picture (two masks: the mark in red, the letters in green), its colours, and where it lies
  // on her (told once her skeleton is measured: `setEmblem`; until then it is put far away, so none shows)
  const emblem = shine?.emblem;
  const emblemUniforms = emblem ? {
    emblemMap: { value: sizedPicture(import.meta.env.BASE_URL + EMBLEM_PICTURE, 'character') },
    emblemMark: { value: new THREE.Color(emblem.mark) },
    emblemText: { value: new THREE.Color(emblem.text) },
    emblemCentre: { value: new THREE.Vector3(1e6, 1e6, 1e6) },
    emblemAcross: { value: new THREE.Vector3(1, 0, 0) },
    emblemUp: { value: new THREE.Vector3(0, 1, 0) },
    emblemFacing: { value: new THREE.Vector3(0, 0, 1) },
    emblemDepth: { value: 0 },
  } : null;
  if (emblemUniforms) {
    const t = emblemUniforms.emblemMap.value;
    // (read as plain numbers, how much of the mark and of the letters is here; never repeated past its edge)
    t.colorSpace = THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }
  // THE FRONT PANELS (frontPanels.ts): their picture of distances, their colours and sizes, and where they lie on her
  // (told once her skeleton is measured: `setFrontPanels`; until then far away, so none shows)
  const panels = shine?.frontPanels;
  const panelUniforms = panels ? {
    panelsMap: { value: sizedPicture(import.meta.env.BASE_URL + panels.file, 'character') },
    panelsOrigin: { value: new THREE.Vector3(1e6, 1e6, 1e6) },
    panelsLeft: { value: new THREE.Vector3(1, 0, 0) },
    panelsUp: { value: new THREE.Vector3(0, 1, 0) },
    panelsForward: { value: new THREE.Vector3(0, 0, 1) },
    panelsUnits: { value: unitsPerMetre },
    panelsTrunk: { value: 1 },
    panelsHalfWidth: { value: panels.halfWidth },
    panelsBottom: { value: panels.bottom },
    panelsTop: { value: panels.top },
    panelsMetresPerStep: { value: panels.mmPerStep / 1000 },
    panelsOutlineWidth: { value: panels.outlineWidth },
    panelsMainColour: { value: new THREE.Color(panels.main) },
    panelsOutlineColour: { value: new THREE.Color(panels.outline) },
    panelsLineColour: { value: new THREE.Color(panels.lines) },
    // (1: drawn over her bare skin too, frontPanels.ts `onSkin`)
    panelsOnSkin: { value: panels.onSkin ? 1 : 0 },
  } : null;
  if (panelUniforms) {
    const t = panelUniforms.panelsMap.value;
    // (distances, read as plain numbers, never repeated past the picture's edge)
    t.colorSpace = THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }
  const printUniforms: Record<string, { value: unknown }> = {};
  prints.forEach((p, i) => { printUniforms[`printMap${i}`] = { value: p.map }; printUniforms[`printTile${i}`] = { value: p.tile }; });
  // THE PALETTE (looks/palettes.ts): where her colour picture is the accent, by how much (the mask), that much of the
  // accent moved to the palette's colour. In linear light a texel that is part accent and part its neighbour is
  // c x accent + (1 - c) x neighbour, and adding c x (new - accent) leaves exactly c x new + (1 - c) x neighbour: its soft
  // edges and its mipmaps stay right, and so does any shading the cloth was baked with (it scales both alike).
  const paletteUniforms = palette ? {
    paletteMap: { value: palette.mask },
    paletteShift: { value: new THREE.Vector3().subVectors(new THREE.Vector3().setFromColor(new THREE.Color(palette.to)), new THREE.Vector3().setFromColor(new THREE.Color(palette.from))) },
  } : null;
  // THE LIVE BAND (liveBand.ts): its colour, when her look has one and its numbers came with it (in the palette's colour
  // when the band is the accent: Mary's side bands)
  const bandAccent = !!palette && !!look.manifest.band && look.manifest.band.colour.toLowerCase() === palette.from.toLowerCase();
  const bandColour = look.band && look.manifest.band ? new THREE.Color(bandAccent ? palette!.to : look.manifest.band.colour) : null;
  const bandUniforms = bandColour ? { bandColour: { value: bandColour } } : null;
  // THE LIVE WAISTBAND (liveWaist.ts): the leggings' colour and shine as baked, and where her belly has moved its top to
  const waistAs = look.waist && look.manifest.waist ? look.manifest.waist : null;
  const waistUniforms = waistAs ? {
    waistColour: { value: new THREE.Color(waistAs.colour) },
    waistWeights: { value: new THREE.Vector4(1, 0, 0, 0) }, waistWeightLast: { value: 0 },
  } : null;
  // HER SHIRT'S LIVE HEM (liveDrape.ts): what is under the shirt where the drape takes its paint off
  const hemAs = look.drapeCover && look.manifest.drape ? look.manifest.drape : null;
  const hemUniforms = hemAs ? { hemColour: { value: new THREE.Color(hemAs.under) } } : null;
  // HER PAINTED SHIRT'S HEM DRAWN LIVE (liveHem.ts): its band, seam and fold, the builder's numbers (metres, radians)
  const shirtHem = look.hemOver && look.manifest.shirtHem ? look.manifest.shirtHem : null;
  const shirtHemUniforms = shirtHem ? {
    shirtHemBand: { value: new THREE.Vector4(shirtHem.band, shirtHem.shade, shirtHem.seam[0], shirtHem.seam[1]) },
    shirtHemRoll: { value: new THREE.Vector2(shirtHem.roll[0], shirtHem.roll[1]) },
  } : null;
  // ITS SPAN ACROSS THE GROOVE OF HER SEAT (liveHem.ts): how far she stands on her feet, 0..1 (`setHemSpan`): her points
  // are moved across the groove that much, and lit as the band is there
  const shirtHemSpan = shirtHemUniforms && look.hemSpan ? { shirtHemSpanOn: { value: 1 } } : null;
  // A CROP TOP'S HEM LAID OFF HER SKIN'S SLIP (liveHem.ts `slip`): her model's units a metre, to turn how far her
  // points have slipped up or down since the bake (shapedBody.ts `hemSlipAt`) into metres over the hem
  const shirtHemSlip = shirtHemUniforms && shirtHem?.slip ? { shirtHemUnits: { value: hemUnits(look.manifest.facts) ?? unitsPerMetre } } : null;
  /** Where her skin was as baked, and which way it faced: the knit, the prints and the live band are laid on by these. */
  const laidOn = !!knitUniforms || prints.length > 0 || !!toneUniforms || !!bandUniforms || !!emblemUniforms || !!panelUniforms;
  // (DEV only: test pages set the knit's numbers by hand)
  if (import.meta.env.DEV && knitUniforms) (window as unknown as { __knit?: unknown }).__knit = knitUniforms;
  const from = fileMaterial as THREE.MeshStandardMaterial;
  // A sharper picture at a slant (the side of her leg seen along its length), at little cost.
  const sharpness = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  for (const picture of [look.albedo, look.normal, look.surface]) picture.anisotropy = sharpness;

  const make = (withDetail: boolean): THREE.MeshStandardMaterial => {
    const material = new THREE.MeshStandardMaterial({
      name: withDetail ? 'heroine-skin-fine' : 'heroine-skin-plain',
      // every number is in the pictures, so the material's own are the neutral ones
      color: 0xffffff, roughness: 1, metalness: 1,
      map: look.albedo,
      roughnessMap: look.surface, metalnessMap: look.surface,
      normalMap: withDetail ? look.normal : null,
      side: from.side,
    });
    // (the bake divided her lit direction by the builder's own setting, so reading it back with that setting gives the
    // direction the builder lit her with)
    if (withDetail) material.normalScale.set(look.manifest.normalScale[0], look.manifest.normalScale[1]);
    // A SHINIER SUIT (a look's `clothShine`): after three.js reads the roughness picture, every spot that reads as cloth
    // takes the look's roughness instead -- its knit one, or its smooth trim's -- each blended in over a short range so
    // the edges stay soft. A few lines in the shader; her skin, face and hair keep their own.
    if (paletteUniforms || bandUniforms || waistUniforms || hemUniforms || shirtHemUniforms || emblemUniforms || panelUniforms || (shine && (shine.cloth !== undefined || shine.trim !== undefined || shine.darken !== undefined || shine.metal !== undefined || shine.knit || prints.length || tone))) {
      // (a look with a live band but no shine of its own: nothing else changed)
      const own: ClothShine = shine ?? {};
      const lines: string[] = ['float ownRoughness = roughnessFactor;'];
      const band = (from: number) => `smoothstep(${(from - 0.04).toFixed(3)}, ${from.toFixed(3)}, ownRoughness)`;
      if (own.cloth !== undefined) lines.push(`roughnessFactor = mix(roughnessFactor, ${own.cloth.toFixed(3)}, ${band(CLOTH_FROM)});`);
      if (own.trim !== undefined) lines.push(`roughnessFactor = mix(roughnessFactor, ${own.trim.toFixed(3)}, ${band(TRIM_FROM)});`);
      // (the live band is the smooth cloth: its trim's roughness, or the builder's Flat cloth's own)
      if (bandUniforms) lines.push(`roughnessFactor = mix(roughnessFactor, ${(own.trim ?? BAND_FLAT_ROUGHNESS).toFixed(3)}, bandIn);`);
      // (the live waistband: the leggings' own roughness, as baked just under their baked line)
      if (waistAs) lines.push(`roughnessFactor = mix(roughnessFactor, ${waistAs.roughness.toFixed(3)}, waistIn);`);
      // (her shirt's live hem: the leggings' own roughness where it takes the shirt's paint off)
      if (hemAs) lines.push(`roughnessFactor = mix(roughnessFactor, ${hemAs.underRoughness.toFixed(3)}, hemIn);`);
      // (the emblem is printed on: a little glossier than the cloth under it)
      if (emblemUniforms) lines.push(`roughnessFactor = mix(roughnessFactor, ${EMBLEM_ROUGHNESS.toFixed(3)}, emblemOn);`);
      // (the front panels: their own shine, as armour plates)
      if (panels) lines.push(`roughnessFactor = mix(roughnessFactor, ${panels.roughness.toFixed(3)}, panelsArmour);`);
      // (a metal sheen: after three.js reads its metalness, where the roughness picture says cloth)
      const metal = own.metal !== undefined ? [`metalnessFactor = mix(metalnessFactor, ${own.metal.toFixed(3)}, smoothstep(${(CLOTH_FROM - 0.04).toFixed(3)}, ${CLOTH_FROM.toFixed(3)}, texture2D(roughnessMap, vRoughnessMapUv).g));`] : [];
      // (the front panels: a metal of their own, on them only)
      if (panels) metal.push(`metalnessFactor = mix(metalnessFactor, ${panels.metalness.toFixed(3)}, panelsArmour);`);
      // THE DARKER KNIT: right after her colour is read, where the roughness picture says knit (not skin, not the smooth
      // trim) and the colour is a gray (its channels nearly equal: a red stripe is not), the colour is darkened
      const knitSuit = [
        // where the roughness picture says knit (not skin, not the smooth trim), and the colour there is a gray
        'float knitRoughness = texture2D(roughnessMap, vRoughnessMapUv).g;',
        `float knitHere = smoothstep(${(CLOTH_FROM - 0.04).toFixed(3)}, ${CLOTH_FROM.toFixed(3)}, knitRoughness) * (1.0 - smoothstep(${(TRIM_FROM - 0.04).toFixed(3)}, ${TRIM_FROM.toFixed(3)}, knitRoughness));`,
        'float knitColourful = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));',
        knitColour
          // (a look's own colour instead: wherever her cloth, knit or smooth, was baked in that colour)
          ? `float knitGray = (1.0 - smoothstep(0.012, 0.03, distance(diffuseColor.rgb, vec3(${knitColour.r.toFixed(5)}, ${knitColour.g.toFixed(5)}, ${knitColour.b.toFixed(5)})))) * smoothstep(${(CLOTH_FROM - 0.04).toFixed(3)}, ${CLOTH_FROM.toFixed(3)}, knitRoughness);`
          : 'float knitGray = (1.0 - smoothstep(0.02, 0.06, knitColourful)) * knitHere;',
      ];
      // THE PALETTE (above), first: her baked accent in the palette's colour (the knit's gray, found above from her colour
      // as baked, is left as it was)
      if (paletteUniforms) knitSuit.push('diffuseColor.rgb = max(diffuseColor.rgb + texture2D(paletteMap, vMapUv).r * paletteShift, vec3(0.0));');
      // THE FRONT PANELS (frontPanels.ts), first of all the game draws on her cloth: a print laid on the panels' colour
      // (the gold glitter) then covers them as it covers baked cloth of that colour
      if (panelUniforms) knitSuit.push(FRONT_PANELS_GLSL);
      // TWO TONES: where her cloth is the suit's own colour, above the line on her trunk or anywhere on her arms, the
      // top colour, as light or dark as the suit's is there (its brightness kept); the line eased over about a pixel.
      // THE LINE IS LEVEL ON HER SHAPE AS IT IS NOW (vKnitPos: her points after her body shapes, before her bones turn
      // them; v0.2.208, Joshua, of the two-tone catsuits at a 200 % belly: "the top comes into the bottom color and not
      // a straight line"): laid on her skin as baked (vKnitRest), it rode skin the builder pulls down unevenly over a big
      // belly, and the top colour dripped onto her bump; at her baked belly the two are the same line.
      if (toneUniforms) knitSuit.push(
        'float toneHere = 1.0 - smoothstep(0.03, 0.07, distance(diffuseColor.rgb, toneOn));',
        'float toneEase = max(fwidth(vKnitPos.y) * 0.75, 1e-6);',
        'float toneUp = max(clamp(vToneArm * 1.6 - 0.3, 0.0, 1.0), clamp((vKnitPos.y - toneLineY) / toneEase + 0.5, 0.0, 1.0));',
        'float toneLight = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / max(dot(toneOn, vec3(0.2126, 0.7152, 0.0722)), 1e-4);',
        ...(toneMask ? [
          // THE EDGES (v0.2.208; Joshua, 2026-12-15, of the gold & black catsuit's low U: "Is the edging for the gold over
          // black rough and not a smooth line?"): where the suit meets her skin a texel is part suit and part skin. The
          // rule above left the ones too far from the suit's colour as they were (a dark mix of black and skin) and
          // drew the nearer ones in the top colour as light as the whole texel (her skin in it counted as the suit's
          // light: up to 5.8 times too light on the black suit): a dotted rim of dark and bright specks. In the band its
          // tone mask marks (green), a texel is drawn as its skin part plus its share of the suit (red) in the top
          // colour: the edge as smooth as the one-colour suits'. A texel that is all suit there comes out as the rule
          // above draws it; outside the band (the collars, the oval's ring, the rest of her) the rule above alone.
          'vec3 toneOld = mix(diffuseColor.rgb, toneTop * toneLight, toneHere * toneUp);',
          'vec2 toneEdge = texture2D(toneMap, vMapUv).rg;',
          'float tonePure = smoothstep(0.9, 1.0, toneEdge.r);',
          'float toneShade = mix(1.0, clamp(toneLight, 0.6, 1.4), tonePure);',
          'vec3 toneSuit = mix(toneOn * toneShade, diffuseColor.rgb, tonePure);',
          'vec3 toneNew = max(diffuseColor.rgb + toneEdge.r * toneUp * (toneTop * toneShade - toneSuit), vec3(0.0));',
          'diffuseColor.rgb = mix(toneOld, toneNew, toneEdge.g);',
        ] : [
          'diffuseColor.rgb = mix(diffuseColor.rgb, toneTop * toneLight, toneHere * toneUp);',
        ]),
      );
      if (own.darken !== undefined) knitSuit.push(`diffuseColor.rgb *= mix(1.0, ${(1 - own.darken).toFixed(3)}, knitGray);`);
      if (knitUniforms) knitSuit.push(
        // THE LIVE KNIT, from three sides (each side's picture weighted by how much her skin faces it), as lighter and
        // darker than its middle: the suit's own colour goes lighter where a stitch stands and darker in its holes
        'vec3 knitSide = abs(normalize(vKnitNormal)); knitSide /= (knitSide.x + knitSide.y + knitSide.z);',
        // HOW STRETCHED her suit is here (Joshua, 2026-11-19: "real stretch fabric pulls thinner and more open over the
        // fullest part of her belly"): how much bigger a patch of her skin is now than as baked, from how both change
        // from this pixel to the next; 1 unstretched. The knit is laid on by where her skin WAS (vKnitRest), so it
        // grows with her: its threads draw apart, and from about 4 % more the holes open (darker gaps, the threads a
        // touch brighter and flatter), fully from 40 % more.
        'vec3 knitRX = dFdx(vKnitRest), knitRY = dFdy(vKnitRest);',
        'float knitRestArea = length(cross(knitRX, knitRY));',
        'float knitStretch = knitRestArea > 1e-14 ? sqrt(length(cross(dFdx(vKnitPos), dFdy(vKnitPos))) / knitRestArea) : 1.0;',
        'float knitOpen = smoothstep(1.04, 1.4, knitStretch);',
        'vec3 knitAt = vKnitRest / knitTile;',
        // HOW FINE the threads are on screen: past about one thread to two pixels (far off, or where the cloth curves
        // away), their depth fades out, as on her hair; the picture's own smaller copies keep its colour calm there
        'float knitFine = 1.0 - smoothstep(0.012, 0.03, length(fwidth(knitAt)));',
        'float knitLight = texture2D(knitMap, knitAt.zy).r * knitSide.x + texture2D(knitMap, knitAt.xz).r * knitSide.y + texture2D(knitMap, vec2(knitAt.x, -knitAt.y)).r * knitSide.z;',
        ...(knitColour
          // (its own colours, the three sides blended, in place of the baked colour)
          ? ['vec3 knitShown = texture2D(knitMap, knitAt.zy).rgb * knitSide.x + texture2D(knitMap, knitAt.xz).rgb * knitSide.y + texture2D(knitMap, vec2(knitAt.x, -knitAt.y)).rgb * knitSide.z;',
             'diffuseColor.rgb = mix(diffuseColor.rgb, knitShown, knitGray * knitStrength);']
          : ['float knitRatio = pow(max(knitLight / knitMiddle, 0.0), 1.0 + 0.7 * knitOpen);',
             'diffuseColor.rgb *= mix(1.0, knitRatio, knitGray * knitStrength);']),
        // ITS HEIGHT, the same three ways, in metres (its depth times how raised each spot is): read again below,
        // where the light's directions are worked out
        'float knitHeight = knitDepth * knitGray * knitFine * (1.0 - 0.3 * knitOpen) * (texture2D(knitHeightMap, knitAt.zy).r * knitSide.x + texture2D(knitHeightMap, knitAt.xz).r * knitSide.y + texture2D(knitHeightMap, vec2(knitAt.x, -knitAt.y)).r * knitSide.z);',
      );
      // THE PRINTS: each in its own colours where her cloth was baked in its colour (`prints`)
      if (prints.length) {
        knitSuit.push('float printCloth = smoothstep(' + (CLOTH_FROM - 0.04).toFixed(3) + ', ' + CLOTH_FROM.toFixed(3) + ', texture2D(roughnessMap, vRoughnessMapUv).g);',
          'vec3 printSide = abs(normalize(vKnitNormal)); printSide /= (printSide.x + printSide.y + printSide.z);');
        prints.forEach((p, i) => knitSuit.push(
          `float printHere${i} = (1.0 - smoothstep(0.03, 0.07, distance(diffuseColor.rgb, vec3(${p.on.r.toFixed(5)}, ${p.on.g.toFixed(5)}, ${p.on.b.toFixed(5)})))) * printCloth;`,
          `vec3 printAt${i} = vKnitRest / printTile${i};`,
          `vec3 printShown${i} = texture2D(printMap${i}, printAt${i}.zy).rgb * printSide.x + texture2D(printMap${i}, printAt${i}.xz).rgb * printSide.y + texture2D(printMap${i}, vec2(printAt${i}.x, -printAt${i}.y)).rgb * printSide.z;`,
          `diffuseColor.rgb = mix(diffuseColor.rgb, printShown${i}, printHere${i});`));
        // (their depth: each picture's lightness as a height, where it is shown, faded out where its grains are finer
        //  than a pixel, as the knit's is)
        knitSuit.push('float printHeight = 0.0;');
        prints.forEach((p, i) => { if (p.depth > 0) knitSuit.push(
          `printHeight += ${p.depth.toFixed(6)} * printHere${i} * (1.0 - smoothstep(0.012, 0.03, length(fwidth(printAt${i})))) * dot(printShown${i}, vec3(0.3, 0.59, 0.11));`); });
      }
      // THE LIVE BAND (liveBand.ts), over everything else: its colour wherever this pixel is inside it, the band's
      // width held at what it was as baked however her skin has stretched since (see BAND_GLSL)
      if (bandUniforms) knitSuit.push(
        'float bandIn = gdmBandIn(vBand);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, bandColour, bandIn);',
      );
      // THE LIVE WAISTBAND (liveWaist.ts): the leggings' colour up to the line her belly has moved their top to -- ONLY
      // OVER HER BARE SKIN AS BAKED (her roughness picture under WAIST_BARE_BELOW): her top is a layer
      // over her leggings, and where his line is higher than her top's hem (M6's back at 0%, 0.37 against 0.29) they
      // were drawn over the bottom of her shirt (2026-11-23). Its `waistIn` also tells her skin's depth and shine
      // (skinTexture.ts, skinShine.ts: GDM_WAIST) it is cloth here.
      if (waistUniforms) knitSuit.push(
        // (from 1 cm over the baked line down, the cloth there is the leggings' own, and their edging: drawn over, the
        //  faint light line the builder bakes along it is hidden -- its line a few millimetres off the game's, at 0 it
        //  was half hidden, a broken dashed line; no top's hem comes within 4 cm of it: WAIST_BAKED_UNDER)
        `waistIn = gdmWaistIn(vWaistKeys, vWaistMore) * max(1.0 - smoothstep(${(WAIST_BARE_BELOW - 0.04).toFixed(3)}, ${WAIST_BARE_BELOW.toFixed(3)}, texture2D(roughnessMap, vRoughnessMapUv).g), step(-0.02, vWaistMore.y * ${WAIST_RANGE.toFixed(3)}));`,
        'diffuseColor.rgb = mix(diffuseColor.rgb, waistColour, waistIn);',
      );
      // HER SHIRT'S LIVE HEM (liveDrape.ts, HEM_GLSL), last: under the drape, where it takes her shirt's paint off, the
      // leggings' colour (her stripes on the shirt go with it, as everything painted over a shirt the builder cuts)
      if (hemUniforms) knitSuit.push(
        'hemIn = gdmHemIn(vHemCut);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, hemColour, hemIn);',
      );
      // HER SHIRT'S HEM DRAWN LIVE (liveHem.ts, SHIRT_HEM_COLOUR): its stitched band and its seam, over whatever is painted
      // there (her side panels too, as the builder's band takes the shirt's accents)
      if (shirtHemUniforms) knitSuit.push(...SHIRT_HEM_COLOUR);
      // THE EMBLEM (emblem.ts), on top of everything: its mark and letters wherever this pixel's baked place falls in
      // its picture, on the front of her chest only
      if (emblemUniforms) knitSuit.push(EMBLEM_GLSL);
      // (the prints' depth, as the knit's below)
      const printBump = prints.some((p) => p.depth > 0) ? [
        'vec3 printSigmaX = dFdx(-vViewPosition), printSigmaY = dFdy(-vViewPosition);',
        'float printLX = max(length(printSigmaX), 1e-7), printLY = max(length(printSigmaY), 1e-7);',
        'vec3 printR1 = cross(printSigmaY / printLY, normal), printR2 = cross(normal, printSigmaX / printLX);',
        'float printDet = dot(printSigmaX / printLX, printR1) * faceDirection;',
        'vec3 printBumped = abs(printDet) * normal - sign(printDet) * (dFdx(printHeight) / printLX * printR1 + dFdy(printHeight) / printLY * printR2);',
        'if (abs(printDet) > 0.02 && dot(printBumped, printBumped) > 1e-6) normal = normalize(printBumped);',
      ] : [];
      // THE THREADS' DEPTH (a "bump"): how fast the height changes from this pixel to the next, across and down the
      // screen, tilts her surface's direction the way a real raised thread would (Morten Mikkelsen's method, which
      // three.js's own bump maps use). Nothing is moved: only the light changes, so it costs almost nothing.
      const knitBump = knitUniforms ? [
        // (each pixel step made 1 long and the height's change divided by its length: the same answer, but never a
        //  vector of length nearly 0, which on cloth seen edge-on would light it a flat gray, as it did her hair)
        'vec3 knitSigmaX = dFdx(-vViewPosition), knitSigmaY = dFdy(-vViewPosition);',
        'float knitLX = max(length(knitSigmaX), 1e-7), knitLY = max(length(knitSigmaY), 1e-7);',
        'vec3 knitR1 = cross(knitSigmaY / knitLY, normal), knitR2 = cross(normal, knitSigmaX / knitLX);',
        'float knitDet = dot(knitSigmaX / knitLX, knitR1) * faceDirection;',
        'vec3 knitBumped = abs(knitDet) * normal - sign(knitDet) * (dFdx(knitHeight) / knitLX * knitR1 + dFdy(knitHeight) / knitLY * knitR2);',
        'if (abs(knitDet) > 0.02 && dot(knitBumped, knitBumped) > 1e-6) normal = normalize(knitBumped);',
      ] : [];
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, printUniforms);
        if (toneUniforms) Object.assign(shader.uniforms, toneUniforms);
        if (armUniforms) Object.assign(shader.uniforms, armUniforms);
        if (bandUniforms) Object.assign(shader.uniforms, bandUniforms);
        // (the live waistband: its numbers for each point, its colour and her belly's blend; `waistIn` is declared at
        //  the top of main so the patches chained after this one can read it)
        if (waistUniforms) {
          Object.assign(shader.uniforms, waistUniforms);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec4 waistKeys;\nattribute vec2 waistMore;\nvarying vec4 vWaistKeys;\nvarying vec2 vWaistMore;')
            .replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\nvWaistKeys = waistKeys;\nvWaistMore = waistMore;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\n#define GDM_WAIST\nuniform vec3 waistColour;\nuniform vec4 waistWeights;\nuniform float waistWeightLast;\nvarying vec4 vWaistKeys;\nvarying vec2 vWaistMore;\n' + WAIST_GLSL)
            .replace('void main() {', 'void main() {\n  float waistIn = 0.0;');
        }
        // (her shirt's live hem: its two numbers for each point and the colour under the shirt; `hemIn` at the top of main)
        if (hemUniforms) {
          Object.assign(shader.uniforms, hemUniforms);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec2 hemCut;\nvarying vec2 vHemCut;')
            .replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\nvHemCut = hemCut;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 hemColour;\nvarying vec2 vHemCut;\n' + HEM_GLSL)
            .replace('void main() {', 'void main() {\n  float hemIn = 0.0;');
        }
        // (her shirt's hem drawn live: how far over it each point is, and her model's up as her bones carry it, for its fold)
        if (shirtHemUniforms) {
          Object.assign(shader.uniforms, shirtHemUniforms);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float hemOver;\nvarying float vHemOver;\nvarying vec3 vHemUp;')
            .replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\n' + (shirtHemSlip ? 'vHemOver = hemOver + hemSlip / shirtHemUnits;\nvHemBaked = hemOver;' : 'vHemOver = hemOver;'))
            .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n{ vec3 hemUpO = vec3(0.0, 1.0, 0.0);\n#ifdef USE_SKINNING\n  hemUpO = (skinMatrix * vec4(hemUpO, 0.0)).xyz;\n#endif\n  vHemUp = normalMatrix * hemUpO; }');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec4 shirtHemBand;\nuniform vec2 shirtHemRoll;\nvarying float vHemOver;\nvarying vec3 vHemUp;');
          // (A CROP TOP'S HEM LAID OFF HER SKIN'S SLIP, as the builder draws a painted top's: Char_B fabricMaterial.ts
          //  `fabricCutAt`, her rest place plus her slip, skinSlip.ts. Her picture's hem rides each of her points as baked,
          //  and over a big belly the builder moves her points up and down unevenly (up to a centimetre apart), so its edge
          //  came out in teeth. Each point's height over the hem is told how far it has slipped up or down since the bake
          //  (shapedBody.ts `hemSlipAt`), so the line is the builder's; and her picture is read across the baked edge to
          //  that side of it: from LEVEL_GAP past the baked edge, found by how its height and the picture's place change
          //  from one pixel to the next (no further than LEVEL_REACH). Her colour, roughness and everything read by her
          //  picture's place after it are read there, so the shirt and her skin keep their own looks on either side of
          //  the line; the band, seam and fold follow it too.)
          if (shirtHemSlip) {
            Object.assign(shader.uniforms, shirtHemSlip);
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nuniform float shirtHemUnits;\nattribute float hemSlip;\nvarying float vHemBaked;');
            shader.fragmentShader = shader.fragmentShader
              .replace('#include <common>', '#include <common>\nvarying float vHemBaked;')
              .replace('void main() {', [
                'void main() {',
                '  vec2 hemPickUv = vMapUv;',
                '  {',
                '    vec2 hemG = vec2(dFdx(vHemBaked), dFdy(vHemBaked));',
                '    float hemG2 = dot(hemG, hemG);',
                '    vec2 hemUx = dFdx(vMapUv), hemUy = dFdy(vMapUv);',
                '    // (how far up or down the baked heights each side needs to be, metres: none where it is that side already)',
                '    float hemToShirt = max(vHemBaked, ' + glslFloat(LEVEL_GAP) + ') - vHemBaked, hemToSkin = min(vHemBaked, ' + glslFloat(-LEVEL_GAP) + ') - vHemBaked;',
                '    vec2 hemShirtUv = vMapUv, hemSkinUv = vMapUv;',
                '    if (hemG2 > 1e-14) {',
                '      vec2 hemS = hemG * (hemToShirt / hemG2), hemK = hemG * (hemToSkin / hemG2);',
                '      if (hemToShirt < ' + glslFloat(LEVEL_REACH) + ') hemShirtUv += hemUx * hemS.x + hemUy * hemS.y;',
                '      if (-hemToSkin < ' + glslFloat(LEVEL_REACH) + ') hemSkinUv += hemUx * hemK.x + hemUy * hemK.y;',
                '    }',
                '    // (her skin or the shirt by the live line, soft over three quarters of a pixel: her picture is read along a line',
                '    //  across the baked edge there)',
                '    float hemA = max(fwidth(vHemOver) * 0.75, 1e-7);',
                '    hemPickUv = mix(hemSkinUv, hemShirtUv, smoothstep(-hemA, hemA, vHemOver));',
                '  }',
                '#define vMapUv hemPickUv',
                '#define vRoughnessMapUv hemPickUv',
                '#define vMetalnessMapUv hemPickUv',
              ].join('\n'));
          }
          // (THE SPAN: her point moved across the groove of her seat, before her bones carry it; and its facing turned to
          //  the band's there, by how far it is moved (all of it from 4 mm), so the span is lit as flat cloth. Added after
          //  every other line on her shape, so her knit and panels keep to her skin as it is. ONLY THE SHIRT SPANS: the
          //  builder's band reaches a little under the hem (its triangles straddle it) and is cut there per pixel, her skin
          //  under it going on down into the groove; here her own skin is moved, so a point more than SPAN_UNDER[0] under
          //  the hem is moved less and less, none from SPAN_UNDER[1]: every triangle the hem crosses is moved whole (its
          //  edge straight across), and the leggings under it go down into the groove as the builder's skin does)
          if (shirtHemSpan) {
            Object.assign(shader.uniforms, shirtHemSpan);
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nattribute vec3 hemLift;\nattribute vec3 hemFace;\nuniform float shirtHemSpanOn;')
              // (after every declaration: `hemOver` is declared above)
              .replace('void main() {', 'float hemSpanAt() { return shirtHemSpanOn * smoothstep(' + glslFloat(-SPAN_UNDER[1]) + ', ' + glslFloat(-SPAN_UNDER[0]) + ', hemOver); }\nvoid main() {')
              .replace('#include <morphnormal_vertex>', '#include <morphnormal_vertex>\n{ float hemSpanW = hemSpanAt() * clamp(length(hemLift) / 0.004, 0.0, 1.0);\n  if (hemSpanW > 0.0 && dot(hemFace, hemFace) > 0.25) objectNormal = normalize(mix(objectNormal, normalize(hemFace), hemSpanW)); }')
              .replace('#include <skinning_vertex>', 'transformed += hemLift * hemSpanAt();\n#include <skinning_vertex>');
          }
        }
        // (the palette: its mask, read by her colour picture's own place, and how far the accent moves)
        if (paletteUniforms) {
          Object.assign(shader.uniforms, paletteUniforms);
          shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D paletteMap;\nuniform vec3 paletteShift;');
        }
        if (laidOn) {
          if (knitUniforms) Object.assign(shader.uniforms, knitUniforms);
          if (emblemUniforms) Object.assign(shader.uniforms, emblemUniforms);
          if (panelUniforms) Object.assign(shader.uniforms, panelUniforms);
          // (where the point is on her, before her bones move it: the knit stays put on her as she moves. After her
          //  shape's morphs, so it stretches round her belly as cloth would)
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec3 knitRest;\nvarying vec3 vKnitPos;\nvarying vec3 vKnitRest;\nvarying vec3 vKnitNormal;')
            .replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\nvKnitPos = transformed;\nvKnitRest = knitRest;\nvKnitNormal = objectNormal;');
          // (the front panels' place on her, her skin's motion SMOOTHED: shapedBody.ts `panelRest`; not when they are laid
          //  on her shape as it is now, frontPanels.ts `onShapeNow`)
          if (panels && !panels.onShapeNow) shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec4 panelRest;\nvarying vec3 vPanelRest;')
            // (and, where they are on her shape now as she moves too, her motion shapes added: as on her shape now)
            .replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\nvPanelRest = panelRest.xyz + panelRest.w * (transformed - position);');
          // (the live band's two numbers for each point: liveBand.ts)
          if (bandUniforms) shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec3 bandAt;\nvarying vec3 vBand;')
            .replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\nvBand = bandAt;');
          // (two tones and the front panels: how much of this point her arms' bones carry)
          if (armUniforms) shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\nuniform float toneArm[${TONE_BONES}];\nvarying float vToneArm;`)
            .replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvToneArm = toneArm[int(skinIndex.x)] * skinWeight.x + toneArm[int(skinIndex.y)] * skinWeight.y + toneArm[int(skinIndex.z)] * skinWeight.z + toneArm[int(skinIndex.w)] * skinWeight.w;');
          shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
            '#include <common>\nvarying vec3 vKnitPos;\nvarying vec3 vKnitRest;\nvarying vec3 vKnitNormal;' +
            (knitUniforms ? '\nuniform sampler2D knitMap;\nuniform float knitTile;\nuniform float knitStrength;\nuniform float knitMiddle;\nuniform sampler2D knitHeightMap;\nuniform float knitDepth;' : '') +
            prints.map((_, i) => `\nuniform sampler2D printMap${i};\nuniform float printTile${i};`).join('') +
            (toneUniforms ? '\nuniform vec3 toneOn;\nuniform vec3 toneTop;\nuniform float toneLineY;' + (toneMask ? '\nuniform sampler2D toneMap;' : '') : '') +
            (armUniforms ? '\nvarying float vToneArm;' : '') +
            (bandUniforms ? '\nuniform vec3 bandColour;\nvarying vec3 vBand;\n' + BAND_GLSL : '') +
            (panelUniforms ? '\nuniform sampler2D panelsMap;\nuniform vec3 panelsOrigin;\nuniform vec3 panelsLeft;\nuniform vec3 panelsUp;\nuniform vec3 panelsForward;\nuniform float panelsUnits;\nuniform float panelsTrunk;\nuniform float panelsHalfWidth;\nuniform float panelsBottom;\nuniform float panelsTop;\nuniform float panelsMetresPerStep;\nuniform float panelsOutlineWidth;\nuniform vec3 panelsMainColour;\nuniform vec3 panelsOutlineColour;\nuniform vec3 panelsLineColour;\nuniform float panelsOnSkin;' + (panels?.onSkin ? '\n#define GDM_PANELS_SKIN' : '') + (panels?.onShapeNow ? '\n#define GDM_PANELS_NOW' : '\n#define GDM_PANELS_SMOOTH\nvarying vec3 vPanelRest;') : '') +
            (emblemUniforms ? '\nuniform sampler2D emblemMap;\nuniform vec3 emblemMark;\nuniform vec3 emblemText;\nuniform vec3 emblemCentre;\nuniform vec3 emblemAcross;\nuniform vec3 emblemUp;\nuniform vec3 emblemFacing;\nuniform float emblemDepth;' : ''));
        }
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <map_fragment>', '#include <map_fragment>\n' + knitSuit.join('\n'))
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (bandUniforms ? 'normal = normalize(mix(normal, nonPerturbedNormal, bandIn));\n' : '') + (waistUniforms ? 'normal = normalize(mix(normal, nonPerturbedNormal, waistIn));\n' : '') + (hemUniforms ? 'normal = normalize(mix(normal, nonPerturbedNormal, hemIn));\n' : '') + (panels?.onSkin ? 'normal = normalize(mix(normal, nonPerturbedNormal, panelsOverSkin));\n' : '') + knitBump.join('\n') + '\n' + printBump.join('\n') + (shirtHemUniforms ? '\n' + SHIRT_HEM_FOLD.join('\n') : ''))
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + lines.join('\n'))
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + metal.join('\n'));
      };
      // (three.js keeps one compiled shader per key: this one is its own)
      material.customProgramCacheKey = () => `cloth-shine-${own.cloth}-${own.trim}-${own.darken}-${own.metal}-${tone ? (toneMask ? 'tone-edges' : 'tone') : ''}-${!!knitUniforms}-${own.knitOn ?? ''}-${(own.prints ?? []).map((p) => p.on + p.file + (p.depth ?? 0)).join('|')}-${bandUniforms ? 'band2' : ''}-${waistUniforms ? 'waist7' : ''}-${hemUniforms ? 'hem1' : ''}-${shirtHemUniforms ? `shirthem1${shirtHemSpan ? '-span1' : ''}${shirtHemSlip ? '-slip1' : ''}` : ''}-${emblemUniforms ? 'emblem1' : ''}-${panels ? `panels1-${panels.roughness}-${panels.metalness}` : ''}-${paletteUniforms ? 'palette1' : ''}-v5`;
    }
    if (withDetail && look.manifest.bodyFiles) flatUnderCloth(material);
    return material;
  };
  const fine = make(true), plain = make(false);
  freeMaterial(fileMaterial);
  return {
    fine, plain,
    setWaistBelly(belly: number): void {
      toneBelly = belly;
      layToneLine();
      if (!waistUniforms || !waistAs) return;
      const w = waistWeights(belly, waistAs.bellies);
      waistUniforms.waistWeights.value.set(w[0], w[1], w[2], w[3]);
      waistUniforms.waistWeightLast.value = w[4];
    },
    setEmblem(frame: EmblemFrame | null): void {
      if (!emblemUniforms) return;
      if (!frame) { emblemUniforms.emblemCentre.value.set(1e6, 1e6, 1e6); emblemUniforms.emblemDepth.value = 0; return; }
      emblemUniforms.emblemCentre.value.copy(frame.centre);
      emblemUniforms.emblemAcross.value.copy(frame.across);
      emblemUniforms.emblemUp.value.copy(frame.up);
      emblemUniforms.emblemFacing.value.copy(frame.facing);
      emblemUniforms.emblemDepth.value = frame.depth;
    },
    setFrontPanels(frame: FrontPanelFrame | null): void {
      if (!panelUniforms) return;
      if (!frame) { panelUniforms.panelsOrigin.value.set(1e6, 1e6, 1e6); return; }
      panelUniforms.panelsOrigin.value.copy(frame.origin);
      panelUniforms.panelsLeft.value.copy(frame.left);
      panelUniforms.panelsUp.value.copy(frame.up);
      panelUniforms.panelsForward.value.copy(frame.forward);
      panelUniforms.panelsUnits.value = frame.unitsPerMetre;
      panelUniforms.panelsTrunk.value = frame.trunk;
    },
    toneNow() {
      if (!toneUniforms || !armUniforms) return null;
      const armBones: number[] = [];
      armUniforms.toneArm.value.forEach((v, i) => { if (v > 0) armBones.push(i); });
      return { on: toneUniforms.toneOn.value.clone(), top: toneUniforms.toneTop.value.clone(), lineY: toneHidden ? toneHidden.lineY : toneUniforms.toneLineY.value, armBones, lineAt: toneLineAt };
    },
    setHemSpan(standing: number): void {
      if (shirtHemSpan) shirtHemSpan.shirtHemSpanOn.value = Math.max(0, Math.min(1, standing));
    },
    setToneShown(shown: boolean): void {
      if (!toneUniforms || !armUniforms) return;
      if (!shown && !toneHidden) {
        toneHidden = { lineY: toneUniforms.toneLineY.value, arms: armUniforms.toneArm.value.slice() };
        toneUniforms.toneLineY.value = 1e9;
        armUniforms.toneArm.value.fill(0);
      } else if (shown && toneHidden) {
        toneUniforms.toneLineY.value = toneHidden.lineY;
        armUniforms.toneArm.value.splice(0, toneHidden.arms.length, ...toneHidden.arms);
        toneHidden = null;
      }
    },
    setToneArms(armBones: readonly number[], floorY: number): void {
      if (armUniforms) {
        armUniforms.toneArm.value.fill(0);
        for (const b of armBones) if (b >= 0 && b < TONE_BONES) armUniforms.toneArm.value[b] = 1;
      }
      toneFloorY = floorY;
      layToneLine();
    },
    setKnitStitch(stitch: number): void {
      if (!knitUniforms) return;
      knitUniforms.knitTile.value = KNIT.tileMetres * stitch * unitsPerMetre;
    },
    setPaletteNow(to: string | null): void {
      if (!palette || !paletteUniforms) return;
      const want = new THREE.Color(to ?? palette.from);
      paletteUniforms.paletteShift.value.subVectors(new THREE.Vector3().setFromColor(want), new THREE.Vector3().setFromColor(new THREE.Color(palette.from)));
      if (bandAccent && bandUniforms) bandUniforms.bandColour.value.copy(want);
      if (emblemUniforms) emblemUniforms.emblemMark.value.copy(want);
    },
    dispose(): void {
      fine.dispose(); plain.dispose();
      knitUniforms?.knitMap.value.dispose(); knitUniforms?.knitHeightMap.value.dispose();
      // (the prints' pictures too: they live only in the shader's uniforms, so nothing else would find them. Found
      //  changing outfits in the game, 2026-11-20: each change left its prints on the graphics chip)
      for (const p of prints) p.map.dispose();
      emblemUniforms?.emblemMap.value.dispose();
      panelUniforms?.panelsMap.value.dispose();
      // (the palette's mask: hers alone, made for this body)
      paletteUniforms?.paletteMap.value.dispose();
      // (and a two-tone catsuit's tone mask)
      toneMask?.dispose();
    },
  };
}
