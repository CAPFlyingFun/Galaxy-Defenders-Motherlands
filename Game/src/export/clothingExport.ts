// ============================================================================
// clothingExport.ts -- ONE OUTFIT FOR THE CLOTHING LIBRARY (exports/clothing-library; Joshua, 2026-12-15: "establish
// a reusable clothing library for GDM, TOTL and my other games... Avoid exporting an entire duplicate character for
// every outfit"; then "why are you baking when TOTL can use and render exactly what's already done?").
//
// NOTHING IS BAKED AGAIN. Every outfit's pictures are already in her one texture layout, the layout TOTL's max model
// (`mary-hd.glb`, `john-hd.glb`) uses too, so an outfit is its pictures and its 3D pieces laid on that one model.
// Run by scripts/make_clothing_library.py through the heroine lab (heroineLab `exportClothing`), one outfit a page.
//
// WHAT IT WRITES
//   1. HER COLOUR AS GDM DRAWS IT (totlExport.ts `renderUv`): her material's own colour, texel for texel, with what
//      GDM draws live on top of the baked picture flattened into it (her side bands, the under-belly waistband, front
//      panels, the A.R.C.H. emblem, two tones, prints, knit tints), at her belly as baked. So another game shows the
//      outfit exactly as GDM does without GDM's shader. With a palette, drawn a second time with her accent swapped for
//      a far-off KEY colour: the script works out, from the two, how much of each texel is her accent (the palette mask).
//   2. HER ROUGHNESS AND METAL as GDM's material reads them (the knit's and the flat cloth's shine swapped in).
//   3. HER OUTFIT'S 3D PIECES as one GLB on her skeleton, every bone named as the TOTL export names them:
//      - rigid pieces on the bone they hang from: GDM's suit gear (boots, gloves, collars, shoulder plates, bracers,
//        knee guards, hip panels and capes: suitGear.ts) and the belt's holsters and pouches (beltGear.ts);
//      - pieces on her skin, skinned to her bones: the belt and its straps (beltGear.ts), the builder's sneakers and
//        other extra pieces (extraPieces.ts). The belt is laid on her skin, so it is read at EVERY BELLY KEY (0-200 %,
//        TOTL's own keys) and written as morph targets `belly_N` with the body's names: set them as the body's are and
//        it rides her belly as it does in GDM.
//      Not her hair (the character's), her guns or clips (the game's).
//      WITH A PALETTE each piece's points carry `accent` (1 where GDM paints her accent) and `accentSole` (1 where it
//      paints a dark shade of it, John's soles): a game recolours a piece by moving those points' colours by the change
//      of accent, which is exactly what GDM does when it makes its gear again in a new colour.
//   4. TWO TONES (the two-tone catsuits) are NOT flattened: drawn into a picture, the line rides her skin, which the
//      builder pulls down unevenly over a big belly (Joshua, 2026-12-15: "the top comes into the bottom color and not a
//      straight line"). So their colour is their one-colour bake, and the rule goes with it (`tone`): the suit's own
//      colour, the top colour, the LINE as a plane in her hips' bind space (level on her shape as it is now) and her arms'
//      bones by name, for a game to draw as GDM does (clothingLibrary.ts).
// ============================================================================
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { ACCENT_SOLE, asPng, bindTo, buildSkeleton, renderUv, shadeHex, type ExportLab } from './totlExport';

/** What the script asks for. */
export interface ClothingSpec {
  /** Her colour picture's side (her bake's own: 4096). */
  readonly size: number;
  /** Her roughness and metal picture's side (2048). */
  readonly surfaceSize: number;
  /** The belly keys her skin pieces are read at (TOTL's: 0, 25 ... 200); none for a body with no belly keys (John). */
  readonly bellies: readonly number[];
}

/** One 3D piece in the GLB. */
export interface ClothingPart {
  readonly name: string;
  /** outfit: the outfit's own piece; belt: the belt and its straps; holster, pouches: what hangs on the belt. */
  readonly kind: 'outfit' | 'belt' | 'holster' | 'pouches';
  /** The bone a rigid piece hangs from (null: skinned to her bones). */
  readonly bone: string | null;
  readonly triangles: number;
  /** Morph targets `belly_N` (it rides her belly), and how far the most-moved point moves from 0 % to 200 %, mm. */
  readonly bellyTargets: boolean;
  readonly bellyMostMm: number;
  /** It carries the `accent` (and `accentSole`) marks for a palette. */
  readonly accent: boolean;
}

/** What comes back (pictures RGBA, rows as baked: the first row is v = 0, as the bake's own pictures are). */
export interface ClothingResult {
  readonly colour: Uint8Array;
  readonly keyed: Uint8Array | null;
  readonly surface: Uint8Array;
  readonly size: number;
  readonly surfaceSize: number;
  readonly belly: number;
  readonly accent: string | null;
  readonly glb: ArrayBuffer | null;
  readonly parts: ClothingPart[];
  readonly bones: string[];
  /** Her two tones (null: none): colours as '#rrggbb', the line as a plane [nx, ny, nz, d] in the export's space (above
   *  it, nx x + ny y + nz z > d, the top colour) in the bind space of the bone `frame`, at her belly as baked, and its `d`
   *  at each belly key ([belly %, d]: the line rises as her bump fills in under her bust, gear.ts TWO_TONE_LIFT), and her
   *  arms' bones by name (the top colour all down them). */
  readonly tone: { readonly on: string; readonly top: string; readonly frame: string; readonly plane: readonly number[]; readonly arms: readonly string[]; readonly lineByBelly: readonly (readonly [number, number])[] } | null;
}

/** The bone whose bind space the two tones' line is written in (any bone would do; her hips are nearest it). */
const TONE_FRAME = 'hips';

/** Rigid pieces left out: her guns and their clips (the game's), the clips in her pouches. */
const NOT_CLOTHES = /gun|^clip$|pouch-clips/i;

/** A colour within this of another (summed over R, G, B in sRGB, 0-1 each) is the same colour (as totlExport.ts `near`). */
const SAME_COLOUR = 0.06;

export async function exportClothing(lab: ExportLab, spec: ClothingSpec, say: (text: string) => void): Promise<ClothingResult> {
  const heroine = lab.heroine, renderer = lab.renderer;
  const src = heroine.exportSource();
  const materials = src.materials;
  if (!materials) throw new Error('the clothing export needs her baked look');
  if (src.skin.geometry.getAttribute('position').count !== src.count) throw new Error('the clothing export needs her at 100 % detail (?detail=100)');
  const manifest = src.look.manifest as { belly?: number; palette?: { accent: string } };
  const accent = manifest.palette?.accent ?? null;
  const key = accent ? lab.key : '';
  if (accent && !/^#[0-9a-f]{6}$/i.test(key)) throw new Error('a look with a palette is exported with ?palette=<key colour> (the script gives it)');
  const belly = manifest.belly ?? 10;

  // HER AT THE BELLY SHE WAS BAKED AT, standing still, not pregnant: her live waistband and side bands are drawn for it
  lab.setSpeed(0);
  heroine.setPregnant?.(false);
  heroine.setBelly(belly);
  lab.step(120, 1 / 30);
  await lab.settle?.();

  // 1-2. THE PICTURES, drawn by GDM's own material: as she is, with her accent as the key, her roughness and metal (her
  //      two tones left off: they go as a rule, 4 below)
  say('drawing her colour');
  materials.setPaletteNow(null);
  const toneNow = materials.toneNow();
  materials.setToneShown(false);
  const colour = renderUv(renderer, src.skin, materials.fine, 'albedo', spec.size);
  let keyed: Uint8Array | null = null;
  if (accent) {
    say('drawing her colour with her accent as the key');
    materials.setPaletteNow(key);
    keyed = renderUv(renderer, src.skin, materials.fine, 'albedo', spec.size);
    materials.setPaletteNow(null);
  }
  say('drawing her roughness and metal');
  const surface = renderUv(renderer, src.skin, materials.fine, 'orm', spec.surfaceSize);
  materials.setToneShown(true);

  // 3. THE 3D PIECES on her skeleton
  say('her outfit\'s 3D pieces');
  const rig = await buildSkeleton(src, heroine.root);
  const root = new THREE.Group();
  root.name = 'outfit';
  root.add(rig.bones[rig.rootIndex]);
  const recolour = accent ? accentRecolour(key, accent) : null;
  const parts: ClothingPart[] = [];

  // 3a. RIGID PIECES: every mesh hung on one of her bones (not a bone itself), shown, not a gun or a clip
  const bones = src.skin.skeleton.bones;
  const isBone = new Set<THREE.Object3D>(bones);
  bones.forEach((bone, r) => {
    for (const child of bone.children) {
      if (isBone.has(child)) continue;
      child.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || !shown(mesh) || NOT_CLOTHES.test(mesh.name)) return;
        // (a piece with no name of its own, the hip panels and capes: named for the bone it hangs from)
        const name = mesh.name || `${rig.bones[r].name}-panel-${parts.filter((p) => p.name.includes('-panel-')).length + 1}`;
        const kind: ClothingPart['kind'] = /^holster/.test(name) ? 'holster' : /pouch/.test(name) ? 'pouches' : 'outfit';
        const geometry = mesh.geometry.clone();
        const marked = recolour ? recolour.mark(geometry) : false;
        const piece = new THREE.Mesh(geometry, copyMaterial(mesh.material, recolour));
        piece.name = name;
        // (its place on its bone as it hangs in GDM: the same on the export's bone of that number)
        bone.matrixWorld.clone().invert().multiply(mesh.matrixWorld).decompose(piece.position, piece.quaternion, piece.scale);
        piece.userData = { kind, accent: marked };
        rig.bones[r].add(piece);
        parts.push({ name, kind, bone: rig.bones[r].name, triangles: triangleCount(geometry), bellyTargets: false, bellyMostMm: 0, accent: marked });
      });
    }
  });

  // 3b. PIECES ON HER SKIN: skinned beside her body on her skeleton (not her hair), read at every belly key
  const skinnedNow = (): THREE.SkinnedMesh[] => (src.skin.parent?.children ?? []).filter((o): o is THREE.SkinnedMesh => {
    const m = o as THREE.SkinnedMesh;
    return !!m.isSkinnedMesh && m !== src.skin && m.skeleton === src.skin.skeleton && shown(m) && !/hair/i.test(m.name);
  });
  const names = skinnedNow().map((m) => m.name);
  // (each piece's points at each belly, in the space her body's points are written in: as GDM lays them, through the
  //  bind matrix it was skinned with)
  const read = (m: THREE.SkinnedMesh): { position: Float32Array; normal: Float32Array } => {
    const g = m.geometry, count = g.getAttribute('position').count;
    const position = new Float32Array(count * 3), normal = new Float32Array(count * 3);
    const p = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m.bindMatrix);
    for (let v = 0; v < count; v++) {
      p.fromBufferAttribute(g.getAttribute('position'), v).applyMatrix4(m.bindMatrix).toArray(position, v * 3);
      p.fromBufferAttribute(g.getAttribute('normal'), v).applyMatrix3(nm).normalize().toArray(normal, v * 3);
    }
    return { position, normal };
  };
  const shapes = new Map<string, { position: Float32Array; normal: Float32Array }[]>(names.map((n) => [n, []]));
  const keys = src.male ? [] : spec.bellies;
  for (const b of keys) {
    say(`her belt and skin pieces at a ${b} % belly`);
    heroine.setBelly(b);
    lab.step(150, 1 / 30);
    await lab.settle?.();
    for (const m of skinnedNow()) shapes.get(m.name)?.push(read(m));
  }
  if (keys.length) { heroine.setBelly(belly); lab.step(150, 1 / 30); await lab.settle?.(); }
  for (const m of skinnedNow()) {
    const kind: ClothingPart['kind'] = /belt/.test(m.name) ? 'belt' : 'outfit';
    const read0 = shapes.get(m.name) ?? [];
    // (the base is her 0 % belly, as TOTL's body: its first key; with no keys, as she stands now)
    const base = read0.length === keys.length && keys.length ? read0[0] : read(m);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(base.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(base.normal, 3));
    for (const name of ['uv', 'color', 'skinIndex', 'skinWeight']) { const a = m.geometry.getAttribute(name); if (a) geometry.setAttribute(name, a.clone()); }
    const full = (m.userData.fullIndex as THREE.BufferAttribute | undefined) ?? m.geometry.index;
    if (full) geometry.setIndex(full.clone());
    for (const group of m.geometry.groups) geometry.addGroup(group.start, group.count, group.materialIndex);
    // BELLY TARGETS: kept only if the piece really moves with her belly (the sneakers do not)
    let most = 0;
    if (keys.length > 1 && read0.length === keys.length && read0.every((s) => s.position.length === base.position.length)) {
      for (const s of read0) for (let i = 0; i < s.position.length; i += 3) most = Math.max(most, Math.hypot(s.position[i] - base.position[i], s.position[i + 1] - base.position[i + 1], s.position[i + 2] - base.position[i + 2]));
    }
    // (in the export's units: her body's, metres as GDM stands her)
    const mostMm = most * 1000;
    const targets = mostMm >= 0.5;
    if (targets) {
      geometry.morphAttributes.position = read0.slice(1).map((s) => new THREE.BufferAttribute(s.position, 3));
      geometry.morphAttributes.normal = read0.slice(1).map((s) => new THREE.BufferAttribute(s.normal, 3));
      geometry.morphTargetsRelative = false;
    }
    const marked = recolour ? recolour.mark(geometry) : false;
    const piece = new THREE.SkinnedMesh(geometry, copyMaterial(m.material, recolour));
    piece.name = m.name;
    if (targets) {
      piece.morphTargetDictionary = Object.fromEntries(keys.slice(1).map((b, i) => [`belly_${b}`, i]));
      piece.morphTargetInfluences = keys.slice(1).map(() => 0);
    }
    piece.userData = { kind, accent: marked, belly: targets ? { base: keys[0], keys, targets: keys.slice(1).map((b) => `belly_${b}`) } : null };
    bindTo(piece, rig, null);
    root.add(piece);
    parts.push({ name: m.name, kind, bone: null, triangles: triangleCount(geometry), bellyTargets: targets, bellyMostMm: Math.round(mostMm * 10) / 10, accent: marked });
  }

  root.updateMatrixWorld(true);
  const glb = parts.length ? await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: false }) as ArrayBuffer : null;

  // 4. TWO TONES as a rule: her line (a level plane in her model's own units) carried into the export's space, as her
  //    points are (through her skin's bind matrix: shapeAt in totlExport.ts), then into her HIPS' bind space: a game's
  //    copy of her body may keep its points in a space of its own (gltfpack's quantized points), but a point's place in a
  //    bone's bind space is the same in every copy (its inverse bind matrix times its bind matrix: clothingLibrary.ts)
  let tone: ClothingResult['tone'] = null;
  if (toneNow) {
    const toExport = src.skin.bindMatrix;
    const up = new THREE.Vector3(0, 1, 0).applyMatrix3(new THREE.Matrix3().getNormalMatrix(toExport)).normalize();
    const hips = rig.bones.findIndex((b) => b.name === TONE_FRAME);
    if (hips < 0) throw new Error(`no ${TONE_FRAME} bone for the two tones' line`);
    // (a plane n . e = d, with e = B l for a point l in the bone's bind space B: (Bᵀ n) . l = d - n . t)
    const frame = rig.bind[hips];
    const normal = up.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(frame).transpose());
    const length = normal.length();
    const round = (v: number) => Math.round(v * 1e6) / 1e6;
    /** The plane's `d` (in the frame's bind space) for the line at a height in her model's own units. */
    const dOf = (lineY: number): number => {
      const onLine = new THREE.Vector3(0, lineY, 0).applyMatrix4(toExport);
      return round((up.dot(onLine) - up.dot(new THREE.Vector3().setFromMatrixPosition(frame))) / length);
    };
    tone = {
      on: `#${toneNow.on.getHexString()}`, top: `#${toneNow.top.getHexString()}`,
      frame: TONE_FRAME,
      plane: [round(normal.x / length), round(normal.y / length), round(normal.z / length), dOf(toneNow.lineAt(belly))],
      arms: toneNow.armBones.map((i) => rig.bones[i].name),
      // (every belly key the body's own targets have, and her belly as baked's 0)
      lineByBelly: [0, ...spec.bellies.filter((b) => b > 0)].map((b) => [b, dOf(toneNow.lineAt(b))] as const),
    };
  }
  return { colour, keyed, surface, size: spec.size, surfaceSize: spec.surfaceSize, belly, accent, glb, parts, bones: rig.bones.map((b) => b.name), tone };
}

/** Whether a piece is drawn: it and everything it hangs from shown (a look with one holster hides the other). */
function shown(o: THREE.Object3D): boolean {
  for (let up: THREE.Object3D | null = o; up; up = up.parent) if (!up.visible) return false;
  return true;
}

function triangleCount(g: THREE.BufferGeometry): number {
  return ((g.index?.count ?? g.getAttribute('position').count) / 3) | 0;
}

/**
 * THE PALETTE'S MARKS. The lab made her gear with her accent as the KEY colour (?palette=<key>), so a point painted in
 * her accent is exactly the key, and one painted the dark shade of it (John's soles) exactly that shade of the key:
 * `mark` writes those points' marks (`accent`, `accentSole`: 1 or 0 a point) and moves their colours back to her own
 * accent. A game recolours with `colour + accent x (new - accent) + accentSole x (shade(new) - shade(accent))` in
 * linear light, a point at a time: GDM's colours blend between points the same way, so this is GDM's own result.
 * A material whose colour (or glow) is the key is set to her accent and marked in its extras (`accentColour`,
 * `accentGlow`).
 */
function accentRecolour(key: string, accent: string) {
  const keyColour = new THREE.Color(key), soleKey = new THREE.Color(shadeHex(key, ACCENT_SOLE));
  const own = new THREE.Color(accent), ownSole = new THREE.Color(shadeHex(accent, ACCENT_SOLE));
  const near = (c: THREE.Color, target: THREE.Color): boolean => {
    const a = c.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace), b = target.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) <= SAME_COLOUR;
  };
  return {
    own,
    near: (c: THREE.Color) => near(c, keyColour),
    /** Mark a geometry's points (its colours moved back to her accent); whether any point is hers. */
    mark(geometry: THREE.BufferGeometry): boolean {
      const colour = geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
      if (!colour) return false;
      const count = colour.count;
      const mark = new Float32Array(count), sole = new Float32Array(count);
      const c = new THREE.Color();
      let any = false, anySole = false;
      const out = new Float32Array(count * colour.itemSize);
      for (let v = 0; v < count; v++) {
        c.fromBufferAttribute(colour, v);
        if (near(c, keyColour)) { mark[v] = 1; any = true; c.copy(own); }
        else if (near(c, soleKey)) { sole[v] = 1; anySole = true; c.copy(ownSole); }
        out[v * colour.itemSize] = c.r; out[v * colour.itemSize + 1] = c.g; out[v * colour.itemSize + 2] = c.b;
        if (colour.itemSize === 4) out[v * 4 + 3] = colour.getW(v);
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(out, colour.itemSize));
      if (any) geometry.setAttribute('accent', new THREE.BufferAttribute(mark, 1));
      if (anySole) geometry.setAttribute('accentSole', new THREE.BufferAttribute(sole, 1));
      return any || anySole;
    },
  };
}

/**
 * A plain glTF copy of a piece's material(s): its colour, glow, roughness, metal, sides and see-through, its pictures
 * as PNG (plain glTF does not read WebP), its points' own colours. GDM's shader patches on a piece (a glow's pulse) are
 * not carried: the piece is as it stands still.
 */
function copyMaterial(material: THREE.Material | THREE.Material[], recolour: ReturnType<typeof accentRecolour> | null): THREE.Material | THREE.Material[] {
  if (Array.isArray(material)) return material.map((m) => copyMaterial(m, recolour) as THREE.Material);
  const was = material as THREE.MeshStandardMaterial;
  const copy = new THREE.MeshStandardMaterial({
    name: was.name, vertexColors: was.vertexColors, color: was.color?.clone() ?? new THREE.Color(0xffffff),
    emissive: was.emissive?.clone() ?? new THREE.Color(0), emissiveIntensity: was.emissiveIntensity ?? 1,
    roughness: was.roughness ?? 0.6, metalness: was.metalness ?? 0, side: was.side,
    transparent: was.transparent, opacity: was.opacity, alphaTest: was.alphaTest,
    map: was.map?.image ? asPng(was.map) : null, normalMap: was.normalMap?.image ? asPng(was.normalMap) : null,
  });
  if (recolour) {
    if (recolour.near(copy.color)) { copy.color.copy(recolour.own); copy.userData.accentColour = true; }
    if (copy.emissive.getHex() !== 0 && recolour.near(copy.emissive)) { copy.emissive.copy(recolour.own); copy.userData.accentGlow = true; }
  }
  return copy;
}

