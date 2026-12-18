// ============================================================================
// bakedLook.ts -- a BAKED LOOK: one heroine's outfit and shape, written down
// ahead of time so the fast heroine does not need the Character Builder's room.
//
// A baked look is a small folder under Game/public/heroines/<look>/ :
//   look.json     this file's `BakedLookManifest`: what was baked, from what, and the names of the files below
//   albedo.webp   her skin's final COLOUR as the builder draws it (her skin, face, and every painted garment),
//                 laid out in her own texture layout (the body file's UVs)
//   normal.webp   her fine surface detail as the builder lights it (pores on bare skin, laid flat under cloth)
//   surface.webp  how shiny each spot is (green = roughness, blue = metalness: the layout three.js reads)
//   shape.bin     where each point of her skin is for this look (shapeFile.ts)
//   pieces.bin    the outfit's few extra pieces that are not skin: the fabric across her cleavage, her sneakers
//                 (piecesFile.ts), with a small picture for the sneakers (sneaker.webp)
//
// They are made by the bake page (Game/bake.html, src/bake/bakeLook.ts), which opens the builder's own room
// once and reads back what the builder's own shaders worked out. To change a look: change it in the
// Character Room, paste the export into src/heroine/looks/, and bake again (the steps are in bakeLook.ts).
//
// WHAT A BAKE FREEZES. The painted edges are drawn for the belly she was baked at. `setBelly` still reshapes
// her skin (the builder's own belly shapes), and the picture stretches with it, but an edge the builder would
// have re-drawn for the new belly (the waistband under her bump) stays where it was baked.
// ============================================================================
import { BAKED_AS } from '../looks/bakedAs';
import * as THREE from 'three';
import { applyShapeChanges, isGzip, isShapeChanges, unpackShape, type BakedShape } from './shapeFile';
import { unpackBand } from '../liveBand';
import { unpackWaist } from '../liveWaist';
import { unpackHem, unpackHemSpan, type ShirtHemLook } from '../liveHem';
import { unpackPieces, type BakedPiece } from './piecesFile';
import { loadPackedSized, packedPicturesOn } from './packedPictures';
import { decodeSized, keepSized, textureCap } from '../../core/textureSizes';
import type { HemKnit } from '../shirtHem';

export interface BakedLookManifest {
  readonly version: 1;
  /** The look's key (its folder name, and its name in `?look=`). */
  readonly look: string;
  /** When it was baked, and from which version of the Character Builder. */
  readonly bakedAt: string;
  readonly builderVersion: string;
  /** Her belly when she was baked, 0-200 %. */
  readonly belly: number;
  /** How many points her skin has (the body file's: 115,710). */
  readonly vertexCount: number;
  /** How tall her bare body stands in the builder's room, the soles of her feet to the top of her head, metres. */
  readonly barefootHeightMetres: number;
  /** Her NAVEL control's setting in the builder (-100 deepest innie .. +100 fullest outie): needed when her belly is changed. */
  readonly navel: number;
  /** The builder's setting for how strongly her surface-detail picture is read (x, y): the baked picture is read back with it. */
  readonly normalScale: readonly [number, number];
  /**
   * How much she moves as she walks, from her look's body settings (the builder's WALK Bob and Sway and her breasts'
   * Bounce, percent: 100 is the builder's own tuning). Left out of a look baked before 2026-11-17: 100 each.
   */
  readonly motion?: { readonly walkBob: number; readonly walkSway: number; readonly breastBounce: number };
  /** The week of pregnancy her belly stands for, off her own chart (the builder's `herWeek`); 0 if she is not pregnant. */
  readonly weeks?: number;
  /** Her hair: the builder's style id, its colour ('#rrggbb', or null for the file's own copper) and length (0 shortest - 1). Null: no hair. */
  readonly hair: { readonly style: string; readonly colour: string | null; readonly length: number } | null;
  /**
   * Which of the builder's bodies the look is on: 'v2-body' hers, 'male-base' his (John, 2026-11-21). Left out of a look
   * baked before then: hers.
   */
  readonly body?: 'v2-body' | 'male-base';
  /** File names, beside look.json. */
  readonly files: { readonly albedo: string; readonly normal: string; readonly surface: string; readonly shape: string; readonly pieces: string | null; readonly band?: string; readonly waist?: string; readonly drape?: string; readonly palette?: string; readonly tone?: string; readonly hemOver?: string; readonly hemSpan?: string };
  /**
   * ITS PALETTE MASK (scripts/make_palette_mask.py; looks/palettes.ts): where its accent colour is (`files.palette`, one
   * gray, laid out as her colour picture), the accent as baked, the colour it was swapped for to find it, the mask's size
   * and how many of its texels hold any of the accent.
   */
  readonly palette?: { readonly accent: string; readonly key: string; readonly size: number; readonly covered: number; readonly madeAt?: string };
  /**
   * ITS TONE MASK (scripts/make_tone_mask.py; a two-tone catsuit's bake: looks/bakedAs.ts): along the edges where the suit
   * meets her skin, the suit's share of each texel (red) and where that band is (green), laid out as her colour picture;
   * `on` the suit's colour it was worked out for.
   */
  readonly tone?: { readonly on: string; readonly madeAt: string };
  /** A LIVE BAND the game draws on her (liveBand.ts; its numbers in `files.band`): its colour, '#rrggbb'. */
  readonly band?: { readonly colour: string };
  /**
   * A LIVE WAISTBAND the game draws (liveWaist.ts; its numbers in `files.waist`): the leggings' colour ('#rrggbb') and
   * roughness as baked just under their baked line, and the bellies (%) each of its lines is for.
   */
  readonly waist?: { readonly colour: string; readonly roughness: number; readonly bellies: readonly number[] };
  /**
   * A PAINTED SHIRT'S HEM BAND the game draws as a belt-like band (beltGear.ts `hem`): where the shirt's paint ends,
   * metres over her hip joints (level all round her), the shirt's colour just above there ('#rrggbb'), and its knit
   * (shirtHem.ts `HemKnit`: the band is dressed in the shirt's own swatch, at the size the room lays it on her).
   */
  readonly hem?: { readonly aboveHips: number; readonly colour: string; readonly knit?: HemKnit };
  /**
   * A PAINTED SHIRT'S HEM DRAWN LIVE, AS THE BUILDER DRAWS IT (liveHem.ts; its numbers, each point's height over the hem,
   * in `files.hemOver`): its stitched band's depth, how much darker, its seam and its fold (outfitMaterial.ts
   * `SHIRT_HEM_GLSL`).
   */
  readonly shirtHem?: ShirtHemLook;
  /** Its span across the groove of her seat (liveHem.ts; the moves in `files.hemSpan`): how many points, the most moved. */
  readonly hemSpan?: { readonly points: number; readonly mostCm: number; readonly madeAt?: string };
  /**
   * A PAINTED SHIRT'S HEM RUN LIVE (liveDrape.ts): which paint layer is the shirt (its paint at each of her points in
   * `files.drape`), its template's length (its hem, the builder's `shirtHem`), its knit, and what is under it where the
   * drape takes its paint off (outfitMaterial.ts HEM_GLSL): the colour ('#rrggbb') and roughness of the leggings' fabric.
   */
  readonly drape?: { readonly layer: number; readonly length: number; readonly knit: HemKnit; readonly under: string; readonly underRoughness: number };
  /**
   * HER BIG PICTURES PACKED for the graphics chip (scripts/make_ktx2.py; packedPictures.ts), when the look has them:
   * the .ktx2 files, her colour at 1024 for the CPU (the belt's waistband), and when they were made (a mark on their
   * addresses, as `bakedAt` is on the others).
   */
  readonly packed?: {
    readonly albedo: string; readonly normal?: string; readonly surface: string; readonly skinHeight?: string;
    readonly albedoSmall: string; readonly packedAt: string;
  };
  /**
   * WHAT EVERY OUTFIT OF HER BODY SHARES (v0.2.212; scripts/share_body_files.py): one copy for the body in
   * public/bodies/<folder>/, not one in each outfit's folder: her skin's relief (`normal`, packed, and its WebP for when
   * the packed one fails; the game lays it flat under cloth itself: outfitMaterial.ts `flatUnderCloth`), her skin's
   * depth (skinTexture.ts) and her body's shape, which this outfit's `files.shape` (its changes) is added to
   * (shapeFile.ts `applyShapeChanges`). `madeAt`: when they were made (a mark on their addresses).
   */
  readonly bodyFiles?: {
    readonly folder: string; readonly normal: string; readonly normalWebp: string; readonly skinHeight: string;
    readonly skinHeightWebp: string; readonly shape: string; readonly madeAt: string;
  };
  /** Anything the bake measured that a person may want to read later (never used by the game). */
  readonly facts?: Readonly<Record<string, unknown>>;
}

/** A baked look, loaded and ready to put on the fast body. */
export interface BakedLook {
  readonly manifest: BakedLookManifest;
  readonly albedo: THREE.Texture;
  readonly normal: THREE.Texture;
  readonly surface: THREE.Texture;
  readonly shape: BakedShape;
  /**
   * Her LIVE BAND's numbers for every point of her skin (two each: how far across from its middle line, half its width;
   * liveBand.ts `unpackBand`), or null when the look has none.
   */
  readonly band: Float32Array | null;
  /** Her live waistband's numbers, six a point (under each of its lines, then its baked one: liveWaist.ts), or null. */
  readonly waist: Int16Array | null;
  /** How much of her painted shirt covers each of her points, 0-255 (liveDrape.ts), or null when her hem is not live. */
  readonly drapeCover: Uint8Array | null;
  /** How far over her shirt's hem each of her points is, metres (liveHem.ts), or null when the look draws none. */
  readonly hemOver: Float32Array | null;
  /** Its hem's span across the groove of her seat, six numbers a point (liveHem.ts `unpackHemSpan`), or null. */
  readonly hemSpan: Float32Array | null;
  /** The outfit's extra pieces (empty when it has none), and their pictures by file name. */
  readonly pieces: readonly BakedPiece[];
  readonly piecePictures: ReadonlyMap<string, THREE.Texture>;
  /**
   * HER COLOUR AS PIXELS THE PAGE CAN READ (the belt finds her waistband's trim in it: beltGear.ts). With packed
   * pictures, her colour at 1024 (a packed picture cannot be read back); otherwise her colour picture itself.
   */
  readonly cpuPicture: CanvasImageSource | null;
  /** Whether her big pictures came packed (for the readout and the skin height: skinTexture.ts). */
  readonly isPacked: boolean;
  /** How many megabytes were downloaded for the look. */
  readonly megabytes: number;
  dispose(): void;
}

/** The looks that have a baked folder. `?look=` names one of these; anything else has no fast version yet. */
export const BAKED_LOOKS: readonly string[] = ['blazeSuit'];

/** The folder a look's baked files are in (beside the game's page). */
export const bakedLookFolder = (look: string): string => `${import.meta.env.BASE_URL}heroines/${BAKED_AS[look] ?? look}/`;

/** The address of one of the files a look's body shares (look.json `bodyFiles`), marked with when it was made. */
export function bodyFileUrl(files: NonNullable<BakedLookManifest['bodyFiles']>, name: string): string {
  return `${import.meta.env.BASE_URL}bodies/${files.folder}/${name}?made=${encodeURIComponent(files.madeAt)}`;
}

/**
 * Bytes packed with gzip, unpacked (an outfit's shape changes: shapeFile.ts). The browser's own unpacker where it has
 * one (every phone the game runs on), else three.js's small one. Bytes not packed come back as they are (a server
 * that unpacked them on the way already).
 */
async function gunzip(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  if (!isGzip(buffer)) return buffer;
  if (typeof DecompressionStream !== 'undefined') {
    return new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const { gunzipSync } = await import('three/examples/jsm/libs/fflate.module.js');
  const out = gunzipSync(new Uint8Array(buffer));
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer;
}

/** Each body's shared shape, fetched once while the game runs (every outfit of the body is its changes from it). */
const bodyShapes = new Map<string, Promise<ArrayBuffer>>();

/** Megabytes fetched so far for the look being loaded (added up by `fetchOk`'s callers). */
let fetchedBytes = 0;

export async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} did not load (${response.status})`);
  return response;
}

/**
 * Load one picture as a texture, set up the way the body file's own textures are (not flipped, repeating), no larger
 * than the CHARACTER texture setting and kept so when it changes (core/textureSizes.ts, v0.2.148).
 */
async function loadPicture(url: string, colour: boolean): Promise<THREE.Texture> {
  // (decoded off the main thread; rows in the order the bake wrote them, her own colours, straight from her file)
  const decode = async (cap: number): Promise<ImageBitmap> => {
    const blob = await (await fetchOk(url)).blob();
    fetchedBytes += blob.size;
    return decodeSized(blob, cap, { flipY: false, colour: false });
  };
  const texture = new THREE.Texture(await decode(textureCap('character')));
  keepSized(texture, 'character', async (cap) => {
    const picture = await decode(cap), before = texture.image as ImageBitmap;
    texture.dispose();
    texture.image = picture;
    texture.needsUpdate = true;
    before.close?.();
  });
  texture.flipY = false;
  texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Load one PACKED picture (a .ktx2 file) as a texture the graphics chip keeps packed (packedPictures.ts), no larger
 * than the CHARACTER texture setting, and kept so when it changes (core/textureSizes.ts, v0.2.148).
 */
async function loadPackedPicture(url: string, colour: boolean, renderer: THREE.WebGLRenderer): Promise<THREE.Texture> {
  return loadPackedSized(url, colour, renderer, 'character', (bytes) => { fetchedBytes += bytes; });
}

/** A small picture decoded for the page to read (not a texture). */
async function loadBitmap(url: string): Promise<ImageBitmap> {
  const blob = await (await fetchOk(url)).blob();
  fetchedBytes += blob.size;
  return createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

/**
 * Fetch a baked look's files (all at once) and unpack them. With a `renderer`, a look whose big pictures are packed
 * (look.json `packed`) has them loaded packed (packedPictures.ts; `?packed=off` loads the WebP pictures instead).
 */
export async function loadBakedLook(look: string, renderer?: THREE.WebGLRenderer): Promise<BakedLook> {
  const folder = bakedLookFolder(look);
  fetchedBytes = 0;
  // NEVER AN OLD COPY (Joshua, 2026-11-21: the Shadow Operative suit, re-baked in v0.2.123, still showed its old specks on
  // his iPhone in v0.2.124). Every file is asked for with a mark of WHICH bake it is: look.json with the game's version,
  // the rest with the bake's own time. A re-baked look's files then have new addresses, so neither Safari's own cache
  // nor any other copy on the way can hand back the old picture. (The game's offline store ignores the mark: it keeps
  // each file by a fingerprint of its contents, so a re-baked file is a different entry: vite.config.ts `pwa`.)
  const manifest = (await (await fetchOk(`${folder}look.json?v=${encodeURIComponent(__APP_VERSION__)}`)).json()) as BakedLookManifest;
  const bake = `?bake=${encodeURIComponent(manifest.bakedAt)}`;
  if (manifest.version !== 1) throw new Error(`baked look "${look}" is version ${String(manifest.version)}, which this game does not read`);
  const bytesOf = (name: string): Promise<ArrayBuffer> => fetchOk(folder + name + bake).then((r) => r.arrayBuffer()).then((b) => { fetchedBytes += b.byteLength; return b; });
  // HER BIG PICTURES: packed when the look has them (a quarter of the graphics memory), else the WebP pictures
  const packed = renderer && manifest.packed && packedPicturesOn() ? manifest.packed : null;
  const packedMark = packed ? `?bake=${encodeURIComponent(packed.packedAt)}` : '';
  // (a packed picture that fails or is too slow falls back to its WebP one: packedPictures.ts, NEVER STUCK)
  let fellBack = false;
  /** A picture from `ktx2` packed (when packed pictures are on), else from `webp`; either failing, from `rescue`. */
  const picture = (webp: string, ktx2: string | null, colour: boolean, rescue?: string): Promise<THREE.Texture> => {
    const plain = (): Promise<THREE.Texture> => loadPicture(webp, colour).catch((error: unknown) => {
      if (!rescue) throw error;
      console.warn(`[baked look] ${look}: ${webp} did not load (${String(error)}); ${rescue} is used`);
      return loadPicture(rescue, colour);
    });
    return packed && ktx2 && renderer
      ? loadPackedPicture(ktx2, colour, renderer).catch((error: unknown) => {
        console.warn(`[packed pictures] ${look}'s ${ktx2} did not load packed (${String(error)}); its WebP picture is used`);
        fellBack = true;
        return plain();
      })
      : plain();
  };
  const shared = manifest.bodyFiles;
  // ONE AT A TIME (v0.2.151; Joshua, 2026-11-22: "split up the loading process"): each picture is fetched, unpacked
  // and sent up to the graphics chip before the next is asked for (they used to be all at once), so the page never
  // holds several unpacking pictures together.
  // HER COLOUR: its full WebP is the bake's own picture and is NOT on the site (v0.2.212: the build leaves it out; the
  // scripts read it), so if the packed one fails, or `?packed=off` asks for WebP pictures off the site, her colour at
  // 1024 is used.
  const small1024 = packed?.albedoSmall ?? 'albedo-small.webp';
  const albedo = await picture(folder + manifest.files.albedo + bake, packed ? folder + packed.albedo + packedMark : null, true, folder + small1024 + (packed ? packedMark : bake));
  // HER SKIN'S RELIEF: her body's (bodyFiles), shared by every outfit of it; a look not sharing yet, its own
  const normal = shared
    ? await picture(bodyFileUrl(shared, shared.normalWebp), packed ? bodyFileUrl(shared, shared.normal) : null, false)
    : await picture(folder + manifest.files.normal + bake, packed?.normal ? folder + packed.normal + packedMark : null, false);
  const surface = await picture(folder + manifest.files.surface + bake, packed ? folder + packed.surface + packedMark : null, false);
  // HER SHAPE: the outfit's changes added to her body's shape (shapeFile.ts version 2), or a full shape of its own
  let shapeBytes = await gunzip(await bytesOf(manifest.files.shape));
  if (isShapeChanges(shapeBytes)) {
    if (!shared) throw new Error(`baked look "${look}": its shape is changes, but look.json names no body shape`);
    const url = bodyFileUrl(shared, shared.shape);
    let base = bodyShapes.get(url);
    if (!base) {
      base = fetchOk(url).then((r) => r.arrayBuffer()).then((b) => { fetchedBytes += b.byteLength; return b; });
      bodyShapes.set(url, base);
      base.catch(() => bodyShapes.delete(url));   // (a failed fetch is tried again next time)
    }
    shapeBytes = applyShapeChanges(await base, shapeBytes);
  }
  const pieceBytes = manifest.files.pieces ? await bytesOf(manifest.files.pieces) : null;
  const bandBytes = manifest.files.band ? await bytesOf(manifest.files.band) : null;
  const waistBytes = manifest.files.waist ? await bytesOf(manifest.files.waist) : null;
  const drapeBytes = manifest.files.drape ? await bytesOf(manifest.files.drape) : null;
  const hemBytes = manifest.files.hemOver && manifest.shirtHem ? await bytesOf(manifest.files.hemOver) : null;
  // (asked for with when it was made: a span made again is never an old copy)
  const spanBytes = hemBytes && manifest.files.hemSpan
    ? await fetchOk(folder + manifest.files.hemSpan + bake + `&span=${encodeURIComponent(manifest.hemSpan?.madeAt ?? '')}`).then((r) => r.arrayBuffer()).then((b) => { fetchedBytes += b.byteLength; return b; })
    : null;
  // (her colour for the page to read: the small copy when the big one is packed)
  const small = packed ? await loadBitmap(folder + packed.albedoSmall + packedMark) : null;
  const shape = unpackShape(shapeBytes);
  const pieces = pieceBytes ? unpackPieces(pieceBytes) : [];
  const band = bandBytes ? unpackBand(bandBytes, manifest.vertexCount) : null;
  const waist = waistBytes ? unpackWaist(waistBytes, manifest.vertexCount) : null;
  // (one byte a point, as the bake wrote it)
  const drapeCover = drapeBytes && drapeBytes.byteLength === manifest.vertexCount ? new Uint8Array(drapeBytes) : null;
  // (two bytes a point, as the bake wrote it: liveHem.ts `packHem`)
  const hemOver = hemBytes ? unpackHem(hemBytes, manifest.vertexCount) : null;
  const hemSpan = hemOver && spanBytes ? unpackHemSpan(spanBytes, manifest.vertexCount) : null;
  // the pieces' own pictures (her two sneakers share one)
  const piecePictures = new Map<string, THREE.Texture>();
  for (const name of new Set(pieces.map((p) => p.map).filter((m): m is string => !!m))) piecePictures.set(name, await loadPicture(folder + name + bake, true));
  return {
    manifest, albedo, normal, surface, shape, band, waist, drapeCover, hemOver, hemSpan, pieces, piecePictures,
    cpuPicture: small ?? ((albedo.image as CanvasImageSource | undefined) ?? null),
    isPacked: !!packed && !fellBack,
    megabytes: fetchedBytes / 1048576,
    dispose(): void {
      // (a packed texture's `image` is only its size: nothing to close)
      for (const t of [albedo, normal, surface, ...piecePictures.values()]) { (t.image as ImageBitmap | undefined)?.close?.(); t.dispose(); }
      small?.close();
    },
  };
}

/**
 * A LOOK'S PALETTE MASK (looks/palettes.ts; scripts/make_palette_mask.py): how much of each texel of her colour picture
 * is the look's accent, one number a texel (a red-only texture: a quarter of the memory of a colour one), at the size
 * her other pictures are drawn (Character textures) and kept so. Rows as her colour picture's. Null when the look has
 * none (its folder never made one: it then wears its own colours).
 */
export async function loadPaletteMask(look: BakedLook): Promise<THREE.DataTexture | null> {
  const name = look.manifest.files.palette;
  if (!name || !look.manifest.palette) return null;
  return loadMask(look, name, look.manifest.palette.madeAt ?? look.manifest.bakedAt, 1);
}

/**
 * A TWO-TONE CATSUIT'S TONE MASK (scripts/make_tone_mask.py): along the edges where the suit meets her skin, the suit's
 * share of each texel (red) and the band it is worked out in (green), two numbers a texel (a red-green texture), at the
 * size her other pictures are drawn, as the palette mask. Null when the bake has none (her two tones then by the old
 * rule alone).
 */
export async function loadToneMask(look: BakedLook): Promise<THREE.DataTexture | null> {
  const name = look.manifest.files.tone;
  if (!name || !look.manifest.tone) return null;
  return loadMask(look, name, look.manifest.tone.madeAt, 2);
}

/** A mask picture beside her look (one or two channels of plain numbers, red first), kept at the Character textures size. */
async function loadMask(look: BakedLook, name: string, madeAt: string, channels: 1 | 2): Promise<THREE.DataTexture> {
  // (marked with when it was made: a mask made again, its look not re-baked, is never handed back from a cache)
  const url = `${bakedLookFolder(look.manifest.look)}${name}?made=${encodeURIComponent(madeAt)}`;
  // (decoded at the size asked for, then its first channels alone kept)
  const decode = async (cap: number): Promise<{ data: Uint8Array; size: number }> => {
    const blob = await (await fetchOk(url)).blob();
    const picture = await decodeSized(blob, cap, { flipY: false, colour: false });
    const canvas = new OffscreenCanvas(picture.width, picture.height);
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(picture, 0, 0);
    const rgba = context.getImageData(0, 0, picture.width, picture.height).data;
    picture.close();
    const data = new Uint8Array((rgba.length / 4) * channels);
    for (let i = 0, n = rgba.length / 4; i < n; i++) for (let c = 0; c < channels; c++) data[i * channels + c] = rgba[i * 4 + c];
    return { data, size: canvas.width };
  };
  const format = channels === 1 ? THREE.RedFormat : THREE.RGFormat;
  const first = await decode(textureCap('character'));
  const texture = new THREE.DataTexture(first.data, first.size, first.size, format, THREE.UnsignedByteType);
  const setUp = (): void => {
    texture.flipY = false;
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    // (rows of one or two bytes a texel: not a multiple of four wide in the smallest levels, so packed one byte at a time)
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
  };
  setUp();
  keepSized(texture, 'character', async (cap) => {
    const next = await decode(cap);
    texture.dispose();
    texture.image = { data: next.data, width: next.size, height: next.size } as unknown as typeof texture.image;
    setUp();
  });
  return texture;
}
