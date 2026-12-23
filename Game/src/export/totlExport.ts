// ============================================================================
// totlExport.ts -- MARY AND JOHN AS LIGHT, PLAIN glTF CHARACTERS FOR TOTL: LEGACY.
//
// Joshua, 2026-12-09: "lightweight character exports for TOTL: Legacy: male and female character models, existing
// skeletons and finger bones, one compatible athletic suit for each, shared color masks and palette definitions,
// existing movement animations, female belly morph support from 0-200%, materials, textures and required metadata...
// Prefer reusable GLB/glTF assets rather than requiring TOTL to import the entire CCBS builder or GDM engine. Please
// preserve the A.R.C.H. emblem... Keep everything mobile-friendly."
//
// WHAT COMES OUT (one GLB a character, and a few plain files beside it; exports/totl-legacy/README.md says how to use
// them): her body, lighter than in GDM, on her own skeleton (every bone, her fingers too, named by what they are); her
// hair; her suit's boots; the A.R.C.H. emblem as a small sticker on her chest; her movement as looping clips; Mary's belly
// as morph targets 0-200 %. Her suit's colour, normal and roughness/metal pictures at phone size, and its PALETTE MASK
// (where its accent is) as a picture beside the GLB, so TOTL can wear any palette exactly as GDM does (two lines of
// shader: exports/totl-legacy/totlCharacters.ts).
//
// HOW. It runs in the heroine lab (heroineLab.ts `exportTotl`), on a fast heroine made with her palette's KEY colour
// (looks/palettes.ts: her mask loaded), skin depth and hair strands off. Nothing of GDM is needed to USE the files:
//   - HER BODY: her baked points lightened by GDM's own lightening (detailLevels.ts), her head, hands, bust and belly kept
//     finer; only the points it keeps, renumbered.
//   - HER BELLY: her shape read at each belly as GDM shapes her (the builder's own weights through her hidden live
//     body), and each one's change from 0 % kept as a morph target, so 0-200 % is a blend of the two keys either side.
//   - HER PICTURES: GDM's own material drawn into her texture layout (the vertex shader puts each point at its place in
//     the picture), so her live side band is in them as GDM draws it; drawn twice, her accent as baked and as a far-off
//     key colour, and where the two differ is her palette mask.
//   - HER CLIPS: her procedural walk at each pace sampled 30 times a second over one whole stride, in place.
// ============================================================================
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { DetailMaker } from '../heroine/fast/detailLevels';
import { VERSION_NUMBER } from '../ui/versionTag';
import type { FastHeroine, HeroineExportSource } from '../heroine/fast/fastHeroine';
import { bakedLookFolder } from '../heroine/fast/bakedLook';
import { bodyFileFor, loadBodyFile } from '../heroine/fast/bodyFile';
import { EMBLEM_PICTURE } from '../heroine/fast/emblem';
import { hairColourAt, hairRamp, hairTone } from '@charb/sarahlab/hairColours';

// ------------------------------------------------------------------ what is asked for

/** One character's export (GAME TUNING for TOTL's phones: see exports/totl-legacy/README.md for the sizes it gives). */
export interface TotlSpec {
  readonly id: string;
  /**
   * Her body's detail, percent of her full triangles: the rest of her, her bust and belly, her head, her hands; and her
   * NAVEL (optional, a woman's: her body file's navel and a ring round it, `NAVEL_RING`), which TOTL's pregnant Mary
   * pushes out as the builder does (v0.2.203: at her belly's 35 % the outie kept a quarter of its points and came out a
   * few flat facets).
   */
  readonly lod: { readonly body: number; readonly sharp: number; readonly head: number; readonly hands: number; readonly navel?: number };
  /** Belly keys, percent: the first is her base shape, each other one a morph target (none: no belly). */
  readonly bellies: readonly number[];
  /** Her pictures' size in the files, and the size they are drawn at first (then shrunk, for clean edges). */
  readonly textureSize: number;
  /** The normal and roughness pictures' own size, where they may be smaller than her colour (left out: `textureSize`). */
  readonly fineSize?: number;
  readonly renderSize: number;
  /** The clips: a name and her ground speed, metres a second (0: standing). */
  readonly paces: readonly { readonly name: string; readonly speed: number }[];
  /** The bellies her clips are taken at (Mary: 0, 100, 200; none: her base belly). */
  readonly clipBellies?: readonly number[];
  /** Her hair: GDM's light hair (far off) or its full hair. */
  readonly hair: 'light' | 'full';
  /** Her boots' share of their triangles, 0..1 (left out: whole, about 5,600; the opening demo's cast 0.3: scripts/make_cast.py). */
  readonly gear?: number;
  /**
   * A FAR VERSION (TOTL's zoomed-out camera; Joshua, 2026-12-09: "Consider lower-detail character versions for the
   * zoomed-out tactical camera"): geometry only, on the same skeleton and texture layout as the full one, so a game draws
   * it with the full one's materials (its pictures, palette and all) and its skeleton. No pictures, no emblem (a few pixels
   * across far off), its hair cards once (not twice), no clips. Written as `<id>-far.glb`.
   */
  readonly far?: boolean;
  /**
   * Shape her with her LIVE BODY attached (the lab opens it): the builder's own belly shape and navel at every key, as
   * the game draws her with Live body on. Without it the fast heroine has only the bake's few size shapes.
   */
  readonly live?: boolean;
  /**
   * PREGNANCY ON as well as off (Joshua, 2026-12-09: "preserve the separate Pregnancy ON/OFF setting from CCBS/GDM, not
   * just the 0-200% belly morph slider"): her shape is read at every belly key with Pregnancy off (the `belly_N` targets)
   * and with it on; where on differs from off by more than `PREGNANT_LEAST` a target `pregnant_N` holds the difference.
   */
  readonly pregnancy?: boolean;
  /**
   * THE LIVE VERSION (v0.2.201; Joshua, 2026-12-10: TOTL runs "the real live model" for a woman with pregnancy on, the
   * light one with it off; "add all the points"): a second GLB, `<id>-live.glb`, the same character with EVERY ONE of
   * her body file's own body shapes as well (morph targets `body:<name>`, all at 0: not linked to anything) and each
   * point's number in the builder's body file (TEXCOORD_1, split: x + 1024 y), so a game running the builder's live body beside her can
   * shape her as GDM does (totlCharacters.ts `takeBodyShapes`, README "The live version").
   */
  readonly bodyShapes?: boolean;
}

/** A pregnancy-on target is kept where her shape differs from pregnancy off by more than this (metres) anywhere. */
const PREGNANT_LEAST = 0.0005;

/** What the lab gives the export: her, and its clock. */
export interface ExportLab {
  readonly heroine: FastHeroine;
  readonly renderer: THREE.WebGLRenderer;
  /** Run frames of the lab (her update), drawing none. */
  step(frames: number, dt: number): void;
  /** Her ground speed, metres a second (the lab moves her along the way she faces). */
  setSpeed(speed: number): void;
  /** The palette's key colour she was made with (her accent as the far-off colour), and her accent as baked. */
  readonly key: string;
  /** With her live body: wait until its shape has settled (the builder's worker done) and read it again. */
  readonly settle?: () => Promise<void>;
}

/** What comes out: the GLB, the files beside it (by name), and what is written in its metadata file. */
export interface TotlResult {
  readonly glb: ArrayBuffer;
  readonly files: Record<string, Blob>;
  readonly meta: Record<string, unknown>;
}

// ------------------------------------------------------------------ the whole export

export async function exportCharacter(lab: ExportLab, spec: TotlSpec, say: (text: string) => void): Promise<TotlResult> {
  const src = lab.heroine.exportSource();
  const accent = src.look.manifest.palette?.accent ?? null;
  const t0 = performance.now();

  // 1. HER SKELETON in its bind pose, every bone named by what it is
  say('her skeleton');
  const rig = await buildSkeleton(src, lab.heroine.root);

  // 2. HER BODY, lighter, its points renumbered
  say('her body, lighter');
  const level = await lightBody(src, spec);

  // 3. HER SHAPE at each belly key (the first is her base), as GDM shapes her, pregnancy off; then pregnancy on.
  //    MEASURED (2026-12-09, Mary with her live body): her first reading after the live body opens has a dent of up to
  //    18 mm on one side of her waist that is gone after pregnancy has been on and off once, and never comes back (read
  //    again 12 s later and after another on and off: 0 mm). So pregnancy goes on and off once before anything is read.
  if (spec.live && spec.bellies.length) {
    say('settling her live body (pregnancy on, then off)');
    await shapeAt(lab, src, spec.bellies[0], level.order, true);
    await shapeAt(lab, src, spec.bellies[0], level.order, false);
  }
  const shapes: { belly: number; position: Float32Array; normal: Float32Array }[] = [];
  // (THE LIVE VERSION: every body shape's weight at each belly key, pregnancy off and on, as GDM had them)
  const keyWeights: Record<string, Record<string, number>> = {};
  // (and the points the builder moved itself there, every point: for THE CHECK below)
  const keyPointMoves: Record<string, Float32Array | null> = {};
  const weightsHere = (key: string): void => {
    if (!spec.bodyShapes || spec.far) return;
    keyWeights[key] = src.bodyShapes.weightsNow();
    const moves = src.bodyShapes.pointMovesNow();
    keyPointMoves[key] = moves ? Float32Array.from(moves) : null;
  };
  for (const belly of spec.bellies.length ? spec.bellies : [null]) {
    say(belly === null ? 'her shape' : `her shape at ${belly} %, pregnancy off`);
    shapes.push({ belly: belly ?? -1, ...(await shapeAt(lab, src, belly, level.order, false)) });
    if (belly !== null) weightsHere(`${belly}`);
  }
  // (each pregnancy-on key as its difference from pregnancy off at the same belly, kept where there is one)
  const pregnant: { belly: number; position: Float32Array; normal: Float32Array }[] = [];
  const pregnantFacts: Record<string, number> = {}, pregnantWhere: Record<string, number[]> = {};
  if (spec.pregnancy && spec.bellies.length) {
    for (const [i, belly] of spec.bellies.entries()) {
      say(`her shape at ${belly} %, pregnancy on`);
      const on = await shapeAt(lab, src, belly, level.order, true), off = shapes[i];
      weightsHere(`pregnant_${belly}`);
      const position = on.position.map((x, k) => x - off.position[k]), normal = on.normal.map((x, k) => x - off.normal[k]);
      let most = 0, at = 0;
      for (let k = 0; k < position.length; k += 3) { const d = Math.hypot(position[k], position[k + 1], position[k + 2]); if (d > most) { most = d; at = k; } }
      pregnantFacts[`${belly}`] = +(most * 1000).toFixed(2);
      pregnantWhere[`${belly}`] = [off.position[at], off.position[at + 1], off.position[at + 2]].map((v) => +v.toFixed(3));
      if (most > PREGNANT_LEAST) pregnant.push({ belly, position, normal });
    }
    lab.heroine.setPregnant?.(false);
  }

  // 4. HER PICTURES: colour, roughness and metal, normal, and the palette mask (none for a far version: it wears the full
  //    one's). Drawn at her BASE shape: her live side band is drawn by how her skin has stretched, and drawn after the
  //    last belly key (200 %) it went into the picture a third narrower, for every belly.
  //    Her base read AGAIN here, and how far it is from the first reading kept in the metadata (`repeatMm`): the check
  //    that her shapes are steady (0 when they are).
  say(spec.far ? 'no pictures (a far version)' : 'her pictures');
  let repeatMm: number | null = null;
  if (spec.bellies.length) {
    const again = await shapeAt(lab, src, spec.bellies[0], level.order, false), first = shapes[0].position;
    let most = 0;
    for (let k = 0; k < first.length; k += 3) most = Math.max(most, Math.hypot(again.position[k] - first[k], again.position[k + 1] - first[k + 1], again.position[k + 2] - first[k + 2]));
    repeatMm = +(most * 1000).toFixed(2);
  }
  // (THE LIVE VERSION: every body shape's weight at her base, as just read: what each target's change is measured from)
  const baseWeights = spec.bodyShapes && !spec.far ? src.bodyShapes.weightsNow() : null;
  const pictures = spec.far ? null : await renderPictures(lab, src, spec, accent);

  // 5. THE MESHES on her skeleton: body, hair, emblem, boots
  say('her meshes');
  const root = new THREE.Group();
  root.name = spec.id;
  root.add(rig.bones[rig.rootIndex]);
  const body = bodyMesh(src, rig, level, shapes, pregnant, pictures, spec.id, accent);
  root.add(body);
  const hair = hairMesh(src, rig, spec);
  if (hair) root.add(hair);
  const emblem = spec.far ? { meshes: [] as THREE.SkinnedMesh[], facts: null } : await emblemMeshes(src, rig, level, shapes, spec.id, accent);
  for (const m of emblem.meshes) root.add(m);
  // (a far version's boots simplified to a fifth: drawn whole they were more triangles than her far body)
  const boots = await gearMeshes(src, rig, lab.key, accent, spec.far ? FAR_GEAR_SHARE : spec.gear ?? null);

  // 6. HER CLIPS, at each of `clipBellies` (GDM walks a big belly with a shorter stride, her knees round it: a set of clips
  //    for each; the first set has the plain names, the others `walk@100`...). Her belly is set first: the first exports
  //    took the clips as her last belly key had left her, at 200 % (found in the tests: her 200 % walk's stride is
  //    0.77 m, her 0 % one's 1.17).
  const clips: THREE.AnimationClip[] = [];
  const clipFacts: Record<string, unknown>[] = [];
  const clipBellies = spec.far ? [] : spec.clipBellies?.length ? spec.clipBellies : [spec.bellies[0] ?? null];
  for (const belly of clipBellies) {
    if (belly !== null) {
      lab.setSpeed(0);
      lab.heroine.setPregnant?.(false);
      lab.heroine.setBelly(belly);
      lab.step(150, 1 / 30);
    }
    const suffix = belly === clipBellies[0] ? '' : `@${belly}`;
    for (const pace of spec.paces) {
      say(`her ${pace.name}${suffix}`);
      const { clip, facts } = await recordClip(lab, src, rig, { name: pace.name + suffix, speed: pace.speed });
      clips.push(clip);
      clipFacts.push({ ...facts, belly });
    }
  }
  lab.setSpeed(0);

  // 7. THE GLB
  say('writing the GLB');
  root.updateMatrixWorld(true);
  const glb = await new GLTFExporter().parseAsync(root, { binary: true, animations: clips, onlyVisible: false }) as ArrayBuffer;
  // 7b. THE LIVE VERSION: the same, with every body shape and each point's number in the body file (see `bodyShapes`)
  const live = baseWeights ? addBodyShapes(src, body, level.order) : null;
  // (THE CHECK: each belly key's shape made again from the body shapes and the weights alone, against her shape as read:
  //  what is left is what the live body moves itself (her navel, mostly), which a game adds from the live body's points)
  const liveCheck: Record<string, { shapesOnlyMm: number; withPointMovesMm: number }> = {};
  const toExport = new THREE.Matrix3().setFromMatrix4(src.skin.bindMatrix).elements;
  if (live && baseWeights) {
    const position = body.geometry.morphAttributes.position ?? [], first = Object.keys(body.morphTargetDictionary ?? {}).length - live.names.length;
    for (const [i, belly] of spec.bellies.entries()) {
      const w = keyWeights[`${belly}`];
      if (!w || i === 0) continue;
      const made = Float32Array.from(shapes[0].position);
      live.names.forEach((name, s) => {
        if (src.bodyShapes.motion.includes(name)) return;
        const change = (w[name] ?? 0) - (baseWeights[name] ?? 0);
        if (Math.abs(change) < 1e-5) return;
        const target = position[first + s].array as Float32Array;
        for (let k = 0; k < made.length; k++) made[k] += target[k] * change;
      });
      let most = 0, mostWith = 0;
      const now = keyPointMoves[`${belly}`], atBase = keyPointMoves[`${spec.bellies[0]}`];
      for (let v = 0, k = 0; k < made.length; v++, k += 3) {
        const want = shapes[i].position;
        most = Math.max(most, Math.hypot(made[k] - want[k], made[k + 1] - want[k + 1], made[k + 2] - want[k + 2]));
        // (and with the builder's own point moves added, as a game does from the live body's points: `apply`)
        if (now && atBase) {
          const s = level.order[v] * 3, dx = now[s] - atBase[s], dy = now[s + 1] - atBase[s + 1], dz = now[s + 2] - atBase[s + 2];
          const m = toExport;
          mostWith = Math.max(mostWith, Math.hypot(made[k] + m[0] * dx + m[3] * dy + m[6] * dz - want[k], made[k + 1] + m[1] * dx + m[4] * dy + m[7] * dz - want[k + 1], made[k + 2] + m[2] * dx + m[5] * dy + m[8] * dz - want[k + 2]));
        }
      }
      liveCheck[`${belly}`] = { shapesOnlyMm: +(most * 1000).toFixed(2), withPointMovesMm: now && atBase ? +(mostWith * 1000).toFixed(2) : -1 };
    }
  }
  const liveGlb = live ? await new GLTFExporter().parseAsync(root, { binary: true, animations: clips, onlyVisible: false }) as ArrayBuffer : null;

  // 8. WHAT IS SAID ABOUT IT
  const triangles = (m: THREE.Mesh | null): number => (m ? (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3 : 0);
  const meta: Record<string, unknown> = {
    id: spec.id,
    madeAt: new Date().toISOString(),
    from: { game: 'Galaxy Defenders: Motherlands', version: VERSION_NUMBER.slice(1), look: src.look.manifest.look, builder: src.look.manifest.builderVersion },
    units: 'metres, Y up, facing +Z',
    // (with a height or build laid on her as she was made, hers now: fast/bodyBuild.ts)
    heightMetres: +(rig.height * lab.heroine.buildRatio).toFixed(3),
    triangles: { body: triangles(body), hair: triangles(hair), emblem: emblem.meshes.reduce((n, m) => n + triangles(m), 0), boots: boots.triangles },
    points: { body: level.order.length },
    lod: spec.lod,
    textures: spec.far ? 'none: drawn with the full version\'s materials' : { size: spec.textureSize, colour: `${spec.id}-colour.jpg (inside the GLB)`, normal: 'inside the GLB', roughnessMetal: 'inside the GLB (green roughness, blue metal)', paletteMask: `${spec.id}-palette-mask.png` },
    far: !!spec.far,
    palette: accent ? { accent, mask: `${spec.id}-palette-mask.png`, key: lab.key, accentMaterials: ['accent'], soleMaterials: { names: ['accent-sole'], shadeOfAccent: ACCENT_SOLE }, emblemMark: 'emblem-mark' } : null,
    belly: spec.bellies.length ? { base: spec.bellies[0], keys: spec.bellies, targets: spec.bellies.slice(1).map((b) => `belly_${b}`), rule: 'piecewise linear between the two keys either side (totlCharacters.ts setBelly)' } : null,
    repeatMm,
    pregnancy: spec.pregnancy ? { targets: pregnant.map((p) => `pregnant_${p.belly}`), mostMmOnAgainstOff: pregnantFacts, mostAtPoint: pregnantWhere, liveBody: !!spec.live, rule: 'pregnancy on: the same weights as the belly targets, on the pregnant_N targets too' } : null,
    live: live && baseWeights ? {
      file: `${spec.id}-live.glb`,
      targets: live.names.map((n) => `${BODY_SHAPE_PREFIX}${n}`),
      // (each body shape's weight at her base shape, pregnancy off, as GDM had it: a target's change is from this)
      baseWeights: Object.fromEntries(live.names.map((n) => [n, +(baseWeights[n] ?? 0).toFixed(5)])),
      motion: src.bodyShapes.motion,
      left: live.left,
      mostMm: live.mostMm,
      // (each belly key's weights, pregnancy off and on ("pregnant_N"): a game without the live body can lay any key)
      keyWeights: Object.fromEntries(Object.entries(keyWeights).map(([key, w]) => [key, Object.fromEntries(live.names.map((n) => [n, +(w[n] ?? 0).toFixed(5)]))])),
      // (THE CHECK, mm: each key made from the body shapes and its weights alone against her shape as read; the rest is
      //  what the live body moves itself)
      checkMm: liveCheck,
      sourceIndex: `TEXCOORD_1: each point's number in the builder's body file (as its live body numbers them) = x + ${SOURCE_SPLIT} y (split so packing keeps it exact; v0.2.201's files had it in x alone, rounded by the packing)`,
      sourceSplit: SOURCE_SPLIT,
      // (the builder's own point moves, in its body file's space, into this file's: multiply by this 3x3, column-major)
      toExport: live.toExport,
      normalToExport: live.normalToExport,
      rule: 'position = base + sum over body shapes of target x (weight now - weight open) + toExport x (builder point now - builder point open)[sourceIndex]; GDM leaves out the motion shapes (its own motion moves them). Mixed on the CPU when the body changes, never as live GPU targets (totlCharacters.ts takeBodyShapes).',
    } : null,
    bones: rig.bones.map((b) => ({ name: b.name, parent: b.parent && (b.parent as THREE.Bone).isBone ? b.parent.name : null, role: rig.roles.get(b) ?? null })),
    clips: clipFacts,
    emblem: emblem.facts,
    seconds: +((performance.now() - t0) / 1000).toFixed(1),
  };
  const files: Record<string, Blob> = pictures ? { [`${spec.id}-palette-mask.png`]: pictures.maskPng } : {};
  if (liveGlb) files[`${spec.id}-live.glb`] = new Blob([liveGlb]);
  return { glb, files, meta };
}

// ------------------------------------------------------------------ 1. her skeleton

export interface Rig {
  /** Her bones, as her skeleton numbers them, posed as bound (export space: GDM's world as she was made). */
  readonly bones: THREE.Bone[];
  readonly rootIndex: number;
  /** Each bone's bind place, export space, and its inverse (the skin's inverse bind matrices). */
  readonly bind: THREE.Matrix4[];
  readonly inverse: THREE.Matrix4[];
  /** What each named bone is (the builder's role, or her finger). */
  readonly roles: Map<THREE.Bone, string>;
  readonly height: number;
}

/** BONE NAMES (Unity-style humanoid names, `_L`/`_R`; three.js's animation names cannot hold a dot). */
const ROLE_NAMES: Record<string, string> = {
  pelvis: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head',
  shoulderL: 'upperArm_L', elbowL: 'lowerArm_L', wristL: 'hand_L', shoulderR: 'upperArm_R', elbowR: 'lowerArm_R', wristR: 'hand_R',
  hipL: 'upperLeg_L', kneeL: 'lowerLeg_L', ankleL: 'foot_L', hipR: 'upperLeg_R', kneeR: 'lowerLeg_R', ankleR: 'foot_R',
};
const FINGER_NAMES = ['index', 'middle', 'ring', 'little'];

export async function buildSkeleton(src: HeroineExportSource, heroineRoot: THREE.Object3D): Promise<Rig> {
  const old = src.skin.skeleton.bones;
  // her skin's inverse bind matrices, as GDM's (her points are written in the space they bind in: `shapeAt`)
  const bind = src.skin.skeleton.boneInverses.map((m) => m.clone().invert());
  const inverse = src.skin.skeleton.boneInverses.map((m) => m.clone());
  // HER REST POSE: each bone's own place on its parent as the body FILE has it (not her bind: the file's rest is a
  // different size and place from the space her points are bound in, and only the rest is a pose she stands in), her
  // root bone carried into her own space (her feet on the floor) as GDM carries it
  const file = await loadBodyFile(undefined, bodyFileFor(src.male ? 'male-base' : 'v2-body'));
  const rest = file.skin.skeleton.bones;
  if (rest.length !== old.length) throw new Error(`the body file has ${rest.length} bones, her skeleton ${old.length}`);
  const bones = old.map((b) => { const n = new THREE.Bone(); n.name = b.name; return n; });
  const indexOf = new Map(old.map((b, i) => [b, i]));
  heroineRoot.updateMatrixWorld(true);
  const toHer = heroineRoot.matrixWorld.clone().invert();
  let rootIndex = 0;
  old.forEach((b, i) => {
    const p = b.parent && (b.parent as THREE.Bone).isBone ? indexOf.get(b.parent as THREE.Bone) : undefined;
    bones[i].position.copy(rest[i].position);
    bones[i].quaternion.copy(rest[i].quaternion);
    bones[i].scale.copy(rest[i].scale);
    if (p === undefined) {
      rootIndex = i;
      // (what she hangs from in GDM, in her own space: her fit, the file's scene and armature, as she stands now)
      const chain = toHer.clone().multiply(b.parent!.matrixWorld);
      chain.multiply(new THREE.Matrix4().compose(rest[i].position, rest[i].quaternion, rest[i].scale)).decompose(bones[i].position, bones[i].quaternion, bones[i].scale);
    } else bones[p].add(bones[i]);
  });
  file.skin.geometry.dispose();
  // names: the builder's roles, her fingers, and the rest by the named bone they hang from
  const roles = new Map<THREE.Bone, string>();
  for (const [role, index] of Object.entries(src.joints)) { const name = ROLE_NAMES[role]; if (name && bones[index]) { bones[index].name = name; roles.set(bones[index], role); } }
  for (const hand of [0, 1]) {
    const fingers = src.fingers.filter((f) => f.hand === hand);
    const thumb = fingers.find((f) => f.thumb);
    const side = hand === 0 ? (src.joints.wristL !== undefined ? '' : '') : '';
    void side;
    // which side this hand is: the wrist it hangs from
    const first = fingers[0]?.bones[0];
    let up: THREE.Object3D | null = first ?? null;
    while (up && indexOf.get(up as THREE.Bone) !== src.joints.wristL && indexOf.get(up as THREE.Bone) !== src.joints.wristR) up = up.parent;
    const suffix = up && indexOf.get(up as THREE.Bone) === src.joints.wristL ? '_L' : '_R';
    const at = (b: THREE.Bone): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(bind[indexOf.get(b)!]);
    const others = fingers.filter((f) => !f.thumb);
    if (thumb) {
      const t = at(thumb.bones[0]);
      others.sort((a, b) => at(a.bones[0]).distanceTo(t) - at(b.bones[0]).distanceTo(t));
      thumb.bones.forEach((b, k) => { const n = bones[indexOf.get(b)!]; n.name = `thumb${k + 1}${suffix}`; roles.set(n, 'thumb'); });
    }
    others.forEach((f, i) => f.bones.forEach((b, k) => { const n = bones[indexOf.get(b)!]; n.name = `${FINGER_NAMES[i] ?? `finger${i}`}${k + 1}${suffix}`; roles.set(n, FINGER_NAMES[i] ?? 'finger'); }));
  }
  // (the bones the builder gives no role, named by where they are: what a game reaches for -- her palm for a grip, her
  //  clavicle for a shoulder -- by a plain name; any other after the nearest named bone above it, and its number)
  const used = new Set<string>(bones.filter((b) => roles.has(b)).map((b) => b.name));
  const unnamed = bones.filter((b) => !roles.has(b));
  const kids = (b: THREE.Bone): THREE.Bone[] => b.children.filter((c): c is THREE.Bone => (c as THREE.Bone).isBone);
  const side = (name: string): string => (name.endsWith('_L') ? '_L' : name.endsWith('_R') ? '_R' : '');
  const give = (b: THREE.Bone, name: string, role: string): void => {
    let n = name;
    while (used.has(n)) n += 'x';
    b.name = n; used.add(n); roles.set(b, role);
  };
  // in order down from her root, so a toe's end can be named after its toe
  const down: THREE.Bone[] = [];
  const walk = (b: THREE.Bone): void => { down.push(b); kids(b).forEach(walk); };
  walk(bones[rootIndex]);
  for (const b of down) {
    if (!unnamed.includes(b)) continue;
    const i = bones.indexOf(b);
    if (i === rootIndex) { give(b, 'root', 'root'); continue; }
    const parent = b.parent as THREE.Bone, below = kids(b).map((c) => c.name), up = parent.name;
    const upperArm = below.find((n) => n.startsWith('upperArm_'));
    if (upperArm) give(b, `shoulder${side(upperArm)}`, 'clavicle');
    else if (below.some((n) => n.startsWith('thumb1_'))) give(b, `palm${side(up)}`, 'palm');
    else if (up.startsWith('foot_')) give(b, `toes${side(up)}`, 'toes');
    else if (up.startsWith('toes_')) give(b, `toesEnd${side(up)}`, 'toes end');
    else if (/^(thumb|index|middle|ring|little)3_/.test(up)) give(b, `${up.slice(0, up.indexOf('3_'))}Tip${side(up)}`, 'finger tip');
    else if (below.length === 1 && ['hips', 'spine', 'neck'].includes(up)) give(b, `${up}2`, `${roles.get(parent)} 2`);
    else give(b, `${up}_extra${String(i).padStart(2, '0')}`, 'extra');
  }
  // her height, barefoot, as the bake measured her
  return { bones, rootIndex, bind, inverse, roles, height: src.look.manifest.barefootHeightMetres };
}

// ------------------------------------------------------------------ 2. her body, lighter

/** Her navel's part reaches this much further out than the points her body file's navel shape moves (a share of its reach). */
const NAVEL_RING = 0.5;

/**
 * HER NAVEL'S POINTS (TotlSpec `lod.navel`): the points her body file's `navelFlat` shape moves (her full body's point
 * numbers ARE the body file's), and every point within NAVEL_RING more of their reach from her navel's middle (the point
 * it moves most), measured on her points as baked. MEASURED (v0.9.79's body file): 527 points move, 2.4 cm from the
 * middle at most; the part is about 630.
 */
function navelPoints(src: HeroineExportSource): Uint8Array | null {
  const moves = src.bodyShapes.moves('navelFlat');
  if (!moves) return null;
  const n = src.count, b = src.baked;
  let middle = -1, most = 0;
  for (let v = 0; v < n; v++) {
    const m = Math.hypot(moves.getX(v), moves.getY(v), moves.getZ(v));
    if (m > most) { most = m; middle = v; }
  }
  if (middle < 0) return null;
  const mx = b[middle * 3], my = b[middle * 3 + 1], mz = b[middle * 3 + 2];
  const far = (v: number): number => Math.hypot(b[v * 3] - mx, b[v * 3 + 1] - my, b[v * 3 + 2] - mz);
  // (how far the moved points reach from the middle, as baked)
  let reach = 0;
  for (let v = 0; v < n; v++) if (Math.hypot(moves.getX(v), moves.getY(v), moves.getZ(v)) > most * 1e-4) reach = Math.max(reach, far(v));
  const marks = new Uint8Array(n);
  let count = 0;
  for (let v = 0; v < n; v++) if (far(v) <= reach * (1 + NAVEL_RING)) { marks[v] = 1; count++; }
  console.log(`[totl export] navel part: ${count} points, ${(reach * 100).toFixed(1)} cm moved + ${NAVEL_RING * 100} %`);
  return marks;
}

interface BodyLevel {
  /** `order[k]`: the number in her full body of the light body's point k; and its triangles in the new numbers. */
  readonly order: Uint32Array;
  readonly triangles: Uint32Array;
}

async function lightBody(src: HeroineExportSource, spec: TotlSpec): Promise<BodyLevel> {
  const n = src.count;
  // her parts at their own detail (detailWorker.ts): her navel (if asked), her bust and belly (her sharp parts but her
  // head, hands and navel), her head, her hands; the rest of her at the body's
  const navel = spec.lod.navel !== undefined && !src.male ? navelPoints(src) : null;
  const bellyAndBust = new Uint8Array(n), head = src.head, hands = src.hands;
  for (let v = 0; v < n; v++) bellyAndBust[v] = src.sharp[v] && !head[v] && !hands[v] && !(navel && navel[v]) ? 1 : 0;
  const parts = [
    ...(navel ? [{ points: navel, detail: spec.lod.navel! }] : []),
    ...(src.male ? [] : [{ points: bellyAndBust, detail: spec.lod.sharp }]),
    { points: head, detail: spec.lod.head },
    { points: hands, detail: spec.lod.hands },
  ];
  const maker = new DetailMaker();
  maker.setMesh(0, src.baked, src.triangles, src.box, src.uv, src.importance, null, parts);
  const index = await maker.make(0, spec.lod.body);
  maker.dispose();
  const remap = new Int32Array(n).fill(-1);
  const order: number[] = [];
  const triangles = new Uint32Array(index.length);
  for (let i = 0; i < index.length; i++) {
    const v = index[i];
    if (remap[v] < 0) { remap[v] = order.length; order.push(v); }
    triangles[i] = remap[v];
  }
  return { order: Uint32Array.from(order), triangles };
}

// ------------------------------------------------------------------ 3. her shape at a belly

/** Her points and directions (the light body's, export space) at a belly, read once GDM has shaped her to it. */
async function shapeAt(lab: ExportLab, src: HeroineExportSource, belly: number | null, order: Uint32Array, pregnant: boolean): Promise<{ position: Float32Array; normal: Float32Array }> {
  if (belly !== null) {
    lab.heroine.setPregnant?.(pregnant);
    lab.heroine.setBelly(belly);
    // (her hidden live body follows once her belly has held still a moment; its shape reaches her a moment after)
    lab.step(150, 1 / 30);
    // (pregnant, her baby kicks, and a kick is a bump on her skin for a few seconds: wait until none shows)
    for (let k = 0; pregnant && k < 40 && (lab.heroine.liveInfo?.()?.kicks ?? 0) > 0; k++) lab.step(15, 1 / 30);
    // (her live body's shape once it has settled: MEASURED 2026-12-09, the builder's smoothing of the fold under her
    // breasts lands seconds later, up to 18 mm on her side; read before it, two readings of one shape differed by that)
    await lab.settle?.();
  }
  const now = src.shapeNow();
  const m = src.skin.bindMatrix, nm = new THREE.Matrix3().getNormalMatrix(m);
  const position = new Float32Array(order.length * 3), normal = new Float32Array(order.length * 3);
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  order.forEach((v, k) => {
    p.fromArray(now.position, v * 3).applyMatrix4(m).toArray(position, k * 3);
    q.fromArray(now.normal, v * 3).applyMatrix3(nm).normalize().toArray(normal, k * 3);
  });
  return { position, normal };
}

// ------------------------------------------------------------------ 4. her pictures

interface Pictures {
  readonly colour: THREE.Texture;
  readonly roughnessMetal: THREE.Texture;
  readonly normal: THREE.Texture;
  readonly maskPng: Blob;
}

/**
 * GDM'S OWN MATERIAL DRAWN INTO HER TEXTURE LAYOUT: every point put at its place in the picture (its map's coordinates)
 * instead of on the screen, both sides drawn, and what is written is her colour (`albedo`: after every change GDM makes
 * to it, her side band, her palette) or her roughness and metal (`orm`), not her lit colour. Returns RGBA, rows as the
 * bake writes them (the first row is the picture's v = 0, as her baked pictures are).
 */
export function renderUv(renderer: THREE.WebGLRenderer, skin: THREE.SkinnedMesh, base: THREE.MeshStandardMaterial, out: 'albedo' | 'orm', size: number): Uint8Array {
  const geometry = skin.geometry;
  const material = base.clone();
  const original = base.onBeforeCompile.bind(base);
  material.onBeforeCompile = (shader, r) => {
    original(shader, r);
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position = vec4(vMapUv * 2.0 - 1.0, 0.0, 1.0);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      out === 'albedo' ? 'gl_FragColor = vec4(diffuseColor.rgb, 1.0);' : 'gl_FragColor = vec4(1.0, roughnessFactor, metalnessFactor, 1.0);');
  };
  const key = base.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key}|uv-${out}`;
  material.side = THREE.DoubleSide;
  material.toneMapped = false;
  material.depthTest = false;
  material.depthWrite = false;
  // (a skinned mesh on her own skeleton, as GDM draws her: her shader's patches read her bones' weights)
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.bind(skin.skeleton, skin.bindMatrix);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const target = new THREE.WebGLRenderTarget(size, size, { colorSpace: out === 'albedo' ? THREE.SRGBColorSpace : THREE.NoColorSpace, depthBuffer: false });
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const clear = renderer.getClearColor(new THREE.Color()), clearAlpha = renderer.getClearAlpha(), was = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  const rgba = new Uint8Array(size * size * 4);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, rgba);
  renderer.setRenderTarget(was);
  renderer.setClearColor(clear, clearAlpha);
  target.dispose();
  material.dispose();
  return rgba;
}

/** Shrink an RGBA picture by a whole factor, each texel the average of the covered ones under it (alpha: how many were). */
function shrink(rgba: Uint8Array, size: number, factor: number): Uint8Array {
  const s = size / factor, out = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let j = 0; j < factor; j++) for (let i = 0; i < factor; i++) {
      const o = ((y * factor + j) * size + (x * factor + i)) * 4;
      if (rgba[o + 3] < 128) continue;
      r += rgba[o]; g += rgba[o + 1]; b += rgba[o + 2]; n++;
    }
    const o = (y * s + x) * 4;
    if (n) { out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255; }
  }
  return out;
}

/** Grow every island's edge outward into the empty texels round it (`passes` texels), so its smaller copies never bleed the gaps in. */
function dilate(rgba: Uint8Array, size: number, passes: number): void {
  for (let pass = 0; pass < passes; pass++) {
    const was = rgba.slice();
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      if (was[o + 3]) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue;
        const k = (yy * size + xx) * 4;
        if (!was[k + 3]) continue;
        r += was[k]; g += was[k + 1]; b += was[k + 2]; n++;
      }
      if (n) { rgba[o] = r / n; rgba[o + 1] = g / n; rgba[o + 2] = b / n; rgba[o + 3] = 255; }
    }
  }
}

/** An RGBA picture (rows as the bake writes them) on a canvas, as a texture the exporter can write. */
function canvasTexture(rgba: Uint8Array, size: number, colour: boolean, mime: 'image/jpeg' | 'image/png'): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const opaque = new Uint8ClampedArray(rgba);
  for (let i = 3; i < opaque.length; i += 4) opaque[i] = 255;
  context.putImageData(new ImageData(opaque, size, size), 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.userData.mimeType = mime;
  return texture;
}

async function renderPictures(lab: ExportLab, src: HeroineExportSource, spec: TotlSpec, accent: string | null): Promise<Pictures> {
  const materials = src.materials;
  if (!materials) throw new Error('the export needs her baked look (not the DEV Room\'s painted one)');
  const geometry = src.skin.geometry;
  if (geometry.getAttribute('position').count !== src.count) throw new Error('the export needs her at 100 % detail (?detail=100)');
  const r = spec.renderSize, factor = r / spec.textureSize, size = spec.textureSize;
  // (the emblem is its own sticker in the export: left off her pictures, then put back)
  const emblem = src.emblem;
  materials.setEmblem(null);
  materials.setPaletteNow(null);
  const plainHigh = renderUv(lab.renderer, src.skin, materials.fine, 'albedo', r);
  let keyedHigh: Uint8Array | null = null;
  if (accent) {
    materials.setPaletteNow(lab.key);
    keyedHigh = renderUv(lab.renderer, src.skin, materials.fine, 'albedo', r);
    materials.setPaletteNow(null);
  }
  const ormHigh = renderUv(lab.renderer, src.skin, materials.fine, 'orm', r);
  if (emblem) materials.setEmblem(emblem.frame);
  const fine = spec.fineSize ?? size;
  const plain = shrink(plainHigh, r, factor), orm = shrink(ormHigh, r, r / fine);
  dilate(plain, size, 6);
  dilate(orm, fine, 6);
  const maskPng = accent && keyedHigh ? await paletteMask(plainHigh, keyedHigh, r, factor, accent, lab.key, plain) : await blankPng(size);
  // her normal map: her baked one, shrunk (it has its own padding)
  const normal = await pictureAt(`${bakedLookFolder(src.look.manifest.look)}${src.look.manifest.files.normal}?bake=${encodeURIComponent(src.look.manifest.bakedAt)}`, fine);
  return {
    colour: canvasTexture(plain, size, true, 'image/jpeg'),
    roughnessMetal: canvasTexture(orm, fine, false, 'image/png'),
    // (JPEG: a quarter of a PNG's size, and a normal map's gentle slopes keep well in it)
    normal: canvasTexture(normal, fine, false, 'image/jpeg'),
    maskPng,
  };
}

/** A picture file shrunk to `size` (RGBA, rows as in the file). */
async function pictureAt(url: string, size: number): Promise<Uint8Array> {
  const bitmap = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext('2d')!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Uint8Array(context.getImageData(0, 0, size, size).data.buffer);
}

/**
 * THE PALETTE MASK (as bakeLook.ts `bakePaletteMask`): where the plain and keyed pictures differ, in linear light, the
 * share of each texel that is the accent; shrunk by `factor` and padded as the colour picture is. One gray, PNG.
 *
 * THEN MEASURED AGAIN ON HER COLOUR PICTURE AS STORED. The colour picture is a JPEG, which keeps colour at half the
 * picture's size: a stripe's colour runs a texel or two past its edge and is thinner just inside it. A mask measured on
 * the render then said "all accent" over texels the JPEG had left nearly black, and adding the whole shift there
 * (new - accent) drew a red line along every stripe in Bright Orange (MEASURED in the test page: teal to orange takes green
 * and blue away). So the picture is put through the same JPEG the exporter writes (its quality, `JPEG_QUALITY`), and near
 * the accent (`NEAR_ACCENT` texels) each texel's share is read off it: what is left of it once the rest of the texel (its
 * render less its accent share) is taken away, along the accent. The two agree, and a palette is clean to the edge.
 */
async function paletteMask(plain: Uint8Array, keyed: Uint8Array, size: number, factor: number, accent: string, key: string, colourPicture: Uint8Array): Promise<Blob> {
  const linear = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const a = new THREE.Color(accent), k = new THREE.Color(key);
  const dr = k.r - a.r, dg = k.g - a.g, db = k.b - a.b, dd = dr * dr + dg * dg + db * db;
  const share = new Uint8Array(size * size * 4);
  for (let o = 0; o < share.length; o += 4) {
    if (plain[o + 3] < 128) continue;
    const c = ((linear[keyed[o]] - linear[plain[o]]) * dr + (linear[keyed[o + 1]] - linear[plain[o + 1]]) * dg + (linear[keyed[o + 2]] - linear[plain[o + 2]]) * db) / dd;
    const v = c < 0.03 ? 0 : c > 0.97 ? 255 : Math.round(c * 255);
    share[o] = share[o + 1] = share[o + 2] = v;
    share[o + 3] = 255;
  }
  const s = size / factor, small = shrink(share, size, factor);
  dilate(small, s, 6);
  // (the colour picture as the GLB will hold it)
  const stored = await asJpeg(colourPicture, s);
  // (near the accent: within NEAR_ACCENT texels of any share of it)
  const near = new Uint8Array(s * s);
  for (let i = 0; i < s * s; i++) near[i] = small[i * 4] > 0 ? 1 : 0;
  for (let pass = 0; pass < NEAR_ACCENT; pass++) {
    const was = near.slice();
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const i = y * s + x;
      if (was[i]) continue;
      if ((x > 0 && was[i - 1]) || (x < s - 1 && was[i + 1]) || (y > 0 && was[i - s]) || (y < s - 1 && was[i + s])) near[i] = 1;
    }
  }
  const aa = a.r * a.r + a.g * a.g + a.b * a.b;
  const image = new ImageData(s, s);
  let moved = 0;
  for (let i = 0; i < s * s; i++) {
    let v = 0;
    if (near[i]) {
      const o = i * 4, m = small[o] / 255;
      // the rest of the texel (its render less its accent), and what of the stored texel is accent beyond that
      const rest = [linear[colourPicture[o]] - m * a.r, linear[colourPicture[o + 1]] - m * a.g, linear[colourPicture[o + 2]] - m * a.b].map((x) => Math.max(0, x));
      const c = ((linear[stored[o]] - rest[0]) * a.r + (linear[stored[o + 1]] - rest[1]) * a.g + (linear[stored[o + 2]] - rest[2]) * a.b) / aa;
      v = c < 0.03 ? 0 : c > 0.97 ? 255 : Math.round(c * 255);
      if (Math.abs(v - small[o]) > 25) moved++;
    }
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = v;
    image.data[i * 4 + 3] = 255;
  }
  console.log(`[totl] palette mask measured on the stored colour picture: ${moved} texels moved by over 10 %`);
  const canvas = new OffscreenCanvas(s, s);
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas.convertToBlob({ type: 'image/png' });
}

/** GLTFExporter's own JPEG quality (it asks the browser for 0.92), and how far from the accent its share is read again. */
const JPEG_QUALITY = 0.92;
const NEAR_ACCENT = 8;

/** An RGBA picture through the JPEG the exporter will write, and back (opaque, rows as given). */
async function asJpeg(rgba: Uint8Array, size: number): Promise<Uint8Array> {
  const canvas = new OffscreenCanvas(size, size);
  const opaque = new Uint8ClampedArray(rgba);
  for (let i = 3; i < opaque.length; i += 4) opaque[i] = 255;
  canvas.getContext('2d')!.putImageData(new ImageData(opaque, size, size), 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: JPEG_QUALITY });
  const bitmap = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const back = new OffscreenCanvas(size, size);
  const context = back.getContext('2d')!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Uint8Array(context.getImageData(0, 0, size, size).data.buffer);
}

async function blankPng(size: number): Promise<Blob> {
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#000';
  context.fillRect(0, 0, size, size);
  return canvas.convertToBlob({ type: 'image/png' });
}

// ------------------------------------------------------------------ 5. the meshes

function bodyMesh(src: HeroineExportSource, rig: Rig, level: BodyLevel, shapes: { belly: number; position: Float32Array; normal: Float32Array }[], pregnant: { belly: number; position: Float32Array; normal: Float32Array }[], pictures: Pictures | null, id: string, accent: string | null): THREE.SkinnedMesh {
  const geometry = new THREE.BufferGeometry();
  const n = level.order.length;
  const uv = new Float32Array(n * 2), skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4);
  level.order.forEach((v, k) => {
    uv[k * 2] = src.uv[v * 2]; uv[k * 2 + 1] = src.uv[v * 2 + 1];
    for (let j = 0; j < 4; j++) { skinIndex[k * 4 + j] = src.skinIndex[v * 4 + j]; skinWeight[k * 4 + j] = src.skinWeight[v * 4 + j]; }
  });
  const base = shapes[0];
  geometry.setAttribute('position', new THREE.BufferAttribute(base.position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(base.normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geometry.setIndex(new THREE.BufferAttribute(level.triangles, 1));
  // HER BELLY: each other key's change from her base, as a morph target (relative: only the change is kept)
  // and with PREGNANCY ON, each key's difference from pregnancy off at the same belly (`pregnant_N`)
  if (shapes.length > 1) {
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = [
      ...shapes.slice(1).map((s) => new THREE.BufferAttribute(s.position.map((x, i) => x - base.position[i]), 3)),
      ...pregnant.map((p) => new THREE.BufferAttribute(p.position, 3)),
    ];
    geometry.morphAttributes.normal = [
      ...shapes.slice(1).map((s) => new THREE.BufferAttribute(s.normal.map((x, i) => x - base.normal[i]), 3)),
      ...pregnant.map((p) => new THREE.BufferAttribute(p.normal, 3)),
    ];
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({
    name: 'body',
    map: pictures?.colour ?? null,
    normalMap: pictures?.normal ?? null,
    roughnessMap: pictures?.roughnessMetal ?? null,
    metalnessMap: pictures?.roughnessMetal ?? null,
    roughness: pictures ? 1 : 0.5, metalness: pictures ? 1 : 0,
  });
  // (as GDM reads her normal map: the exporter writes it the glTF way)
  material.normalScale.set(src.look.manifest.normalScale[0], src.look.manifest.normalScale[1]);
  // (glTF extras: how to wear her in a palette)
  material.userData = accent ? { paletteMask: `${id}-palette-mask.png`, accent } : {};
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = `${id}-body`;
  if (shapes.length > 1) {
    const names = [...shapes.slice(1).map((s) => `belly_${s.belly}`), ...pregnant.map((p) => `pregnant_${p.belly}`)];
    mesh.morphTargetDictionary = Object.fromEntries(names.map((n, i) => [n, i]));
    mesh.morphTargetInfluences = names.map(() => 0);
  }
  bindTo(mesh, rig, null);
  return mesh;
}

// ------------------------------------------------------------------ 5b. the live version's body shapes

/** The live version's body shape targets are named this, then the shape's own name. */
const BODY_SHAPE_PREFIX = 'body:';
/** A body shape that moves none of her kept points more than this (metres) is left out. */
const BODY_SHAPE_LEAST = 0.00001;

/** Each point's number in the body file is kept as TEXCOORD_1 = (number % SOURCE_SPLIT, floor(number / SOURCE_SPLIT)). */
export const SOURCE_SPLIT = 1024;

/**
 * THE LIVE VERSION (TotlSpec `bodyShapes`): onto her body mesh, after the plain GLB is written, EVERY body shape of her
 * body file as a morph target (relative, export space: her body file's own moves through her bind, as `shapeAt` reads her
 * points), at 0 and linked to nothing; and each point's number in the body file as TEXCOORD_1 (split in two, `SOURCE_SPLIT`). Returns what was added.
 */
function addBodyShapes(src: HeroineExportSource, body: THREE.SkinnedMesh, order: Uint32Array): { names: string[]; left: string[]; mostMm: Record<string, number>; toExport: number[]; normalToExport: number[] } {
  const geometry = body.geometry;
  const m = src.skin.bindMatrix;
  const linear = new THREE.Matrix3().setFromMatrix4(m), normalMatrix = new THREE.Matrix3().getNormalMatrix(m);
  const names: string[] = [], left: string[] = [], mostMm: Record<string, number> = {};
  const positions: THREE.BufferAttribute[] = [], normals: THREE.BufferAttribute[] = [];
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (const name of src.bodyShapes.names) {
    const moves = src.bodyShapes.moves(name), turns = src.bodyShapes.turns(name);
    if (!moves) continue;
    const position = new Float32Array(order.length * 3), normal = new Float32Array(order.length * 3);
    let most = 0;
    order.forEach((v, k) => {
      p.set(moves.getX(v), moves.getY(v), moves.getZ(v)).applyMatrix3(linear).toArray(position, k * 3);
      most = Math.max(most, p.length());
      if (turns) q.set(turns.getX(v), turns.getY(v), turns.getZ(v)).applyMatrix3(normalMatrix).toArray(normal, k * 3);
    });
    if (most <= BODY_SHAPE_LEAST) { left.push(name); continue; }
    names.push(name);
    mostMm[name] = +(most * 1000).toFixed(2);
    positions.push(new THREE.BufferAttribute(position, 3));
    normals.push(new THREE.BufferAttribute(normal, 3));
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [...(geometry.morphAttributes.position ?? []), ...positions];
  geometry.morphAttributes.normal = [...(geometry.morphAttributes.normal ?? []), ...normals];
  const before = Object.keys(body.morphTargetDictionary ?? {}).sort((a, b) => body.morphTargetDictionary![a] - body.morphTargetDictionary![b]);
  const all = [...before, ...names.map((n) => `${BODY_SHAPE_PREFIX}${n}`)];
  body.morphTargetDictionary = Object.fromEntries(all.map((n, i) => [n, i]));
  body.morphTargetInfluences = all.map(() => 0);
  // (each point's number in the body file, SPLIT IN TWO: x the number's last ten bits (0-1023), y the rest (0-113), so
  //  number = x + 1024 y. v0.2.201 wrote the whole number in x, and gltfpack, even with -vtf, keeps a texture layout's
  //  floats to about 12 bits: numbers over 4096 came back rounded to steps, 86 % of her points the wrong builder point
  //  (TOTL's flat navel). Both halves are small whole numbers, which it keeps exactly; export_totl.py checks every one.)
  const index = new Float32Array(order.length * 2);
  order.forEach((v, k) => { index[k * 2] = v % SOURCE_SPLIT; index[k * 2 + 1] = Math.floor(v / SOURCE_SPLIT); });
  geometry.setAttribute('uv1', new THREE.BufferAttribute(index, 2));
  return { names, left, mostMm, toExport: linear.toArray().map((x) => +x.toFixed(7)), normalToExport: normalMatrix.toArray().map((x) => +x.toFixed(7)) };
}

/** A texture's picture copied onto a canvas, written as PNG (same layout and colour space). */
export function asPng(texture: THREE.Texture, size?: number): THREE.Texture {
  const image = texture.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = size ?? image.width;
  canvas.height = size ?? image.height;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const copy = new THREE.CanvasTexture(canvas);
  copy.flipY = texture.flipY;
  copy.colorSpace = texture.colorSpace;
  copy.wrapS = texture.wrapS;
  copy.wrapT = texture.wrapT;
  copy.userData.mimeType = 'image/png';
  return copy;
}

/**
 * HER HAIR'S PICTURE IN HER COLOUR, baked in. The builder's hair picture is its strands in one copper ramp, and GDM
 * draws each texel's place on that ramp in the chosen colour's own ramp (the builder's `setHairColour`, hairColours.ts);
 * here the same sums are done once into the picture, so a plain material draws it as GDM does. `null`: her own copper.
 */
function hairPicture(texture: THREE.Texture, colour: string | null): THREE.Texture {
  // (half GDM's size: her light hair is what GDM draws far off, and the PNG it keeps its strands' edges in is the GLB's biggest picture)
  const copy = asPng(texture, HAIR_PICTURE);
  if (!colour) return copy;
  const canvas = copy.image as HTMLCanvasElement;
  const context = canvas.getContext('2d')!;
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const ramp = hairRamp(colour);
  const toSrgb = (c: number): number => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
  for (let i = 0; i < image.data.length; i += 4) {
    const tone = hairTone([image.data[i] / 255, image.data[i + 1] / 255, image.data[i + 2] / 255]);
    const c = hairColourAt(tone, ramp);
    image.data[i] = toSrgb(c[0]); image.data[i + 1] = toSrgb(c[1]); image.data[i + 2] = toSrgb(c[2]);
  }
  context.putImageData(image, 0, 0);
  copy.needsUpdate = true;
  return copy;
}

/** Her hair's picture in the GLB, texels a side (GDM's is 1024; MEASURED: 1024 was 0.99 MB of PNG). */
const HAIR_PICTURE = 512;

/** Bind a mesh in export space to her skeleton (its own inverse bind matrices: hers, unless `inverses` are given). */
export function bindTo(mesh: THREE.SkinnedMesh, rig: Rig, inverses: THREE.Matrix4[] | null): void {
  mesh.bind(new THREE.Skeleton(rig.bones, (inverses ?? rig.inverse).map((m) => m.clone())), new THREE.Matrix4());
}

/**
 * HER HAIR on her skeleton: GDM's light (or full) hair, its length as she wears it laid into its points, put where it
 * sits on her bound skeleton (its own bind turned into hers), in a plain material: its picture in her hair's colour.
 */
function hairMesh(src: HeroineExportSource, rig: Rig, spec: TotlSpec): THREE.SkinnedMesh | null {
  const from = spec.hair === 'light' ? (src.hair?.light ?? src.hair?.full) : src.hair?.full;
  if (!from) return null;
  const g = from.geometry;
  const count = g.getAttribute('position').count;
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3);
  // (its length shape at its weight, laid in)
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
  const morphs = g.morphAttributes.position ?? [], influences = from.morphTargetInfluences ?? [];
  const idx = g.getAttribute('skinIndex'), wt = g.getAttribute('skinWeight');
  const hairBones = from.skeleton.bones, hairInverse = from.skeleton.boneInverses;
  const toRig = new Map(src.skin.skeleton.bones.map((b, i) => [b, i]));
  const m = new THREE.Matrix4(), sum = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Vector3();
  const newIndex = new Uint16Array(count * 4), newWeight = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    p.fromBufferAttribute(pos, v);
    morphs.forEach((t, k) => { const w = influences[k] ?? 0; if (w) p.add(new THREE.Vector3().fromBufferAttribute(t, v).multiplyScalar(w)); });
    q.fromBufferAttribute(nor, v);
    // where it sits on her bound skeleton: sum of weight x (her bind x its inverse x its bind) (see the file's notes)
    sum.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (let j = 0; j < 4; j++) {
      const w = wt.getComponent(v, j);
      const hb = idx.getComponent(v, j);
      const r = toRig.get(hairBones[hb]) ?? rig.rootIndex;
      newIndex[v * 4 + j] = r; newWeight[v * 4 + j] = w;
      if (!w) continue;
      m.copy(rig.bind[r]).multiply(hairInverse[hb]).multiply(from.bindMatrix);
      for (let e = 0; e < 16; e++) sum.elements[e] += m.elements[e] * w;
    }
    p.applyMatrix4(sum).toArray(position, v * 3);
    q.applyMatrix3(new THREE.Matrix3().getNormalMatrix(sum)).normalize().toArray(normal, v * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (g.getAttribute('uv')) geometry.setAttribute('uv', g.getAttribute('uv').clone());
  // (its points' own colour: the elastic round her ponytail is dark through it)
  const was = (Array.isArray(from.material) ? from.material[0] : from.material) as THREE.MeshStandardMaterial;
  if (g.getAttribute('color') && was.vertexColors) geometry.setAttribute('color', g.getAttribute('color').clone());
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(newIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(newWeight, 4));
  // EACH CARD TWICE, the second wound the other way with the SAME normals, drawn one-sided. Her hair is cards of strands;
  // in GDM they are drawn from both sides with the normal NOT turned for the back (the builder's `patchHairMaterial`:
  // each lock lit as one round thing). A plain double-sided glTF material turns it, and a card seen from behind went
  // dark (MEASURED in the test page: dark locks over her cheek from her side). Two copies need no shader of TOTL's own.
  // (a far version keeps each card once: from far off and above the cards seen are the ones facing out)
  const one = g.index ? Array.from(g.index.array as ArrayLike<number>) : Array.from({ length: count }, (_, i) => i);
  const both = one.slice();
  if (!spec.far) for (let t = 0; t < one.length; t += 3) both.push(one[t], one[t + 2], one[t + 1]);
  geometry.setIndex(both);
  // (its picture as a PNG -- the hair file's own is WebP, which plain glTF does not read -- in her colour; a far version
  //  wears the full one's)
  const colour = src.look.manifest.hair?.colour ?? null;
  const hairMap = was.map && !spec.far ? hairPicture(was.map, colour) : null;
  const material = new THREE.MeshStandardMaterial({
    name: 'hair', map: hairMap, color: 0xffffff, roughness: 0.7, metalness: 0, vertexColors: !!geometry.getAttribute('color'),
    side: THREE.FrontSide, alphaTest: was.alphaTest || (was.map ? 0.4 : 0), transparent: false,
  });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = `${spec.id}-hair`;
  bindTo(mesh, rig, null);
  return mesh;
}

/**
 * THE A.R.C.H. EMBLEM AS A STICKER (Joshua, 2026-12-09: "preserve the A.R.C.H. emblem... Agricultural Research and
 * Competitive Harvesting... both teams can wear the same badge with their respective colors"). On her phone-size
 * colour picture it would be a 20-pixel smudge, so as in GDM it is its own picture: the triangles of her light body
 * under it, copied, lifted 0.8 mm off her and laid out by the emblem's place on her (emblem.ts), in two plain materials
 * that read its picture: `emblem-mark` (her accent: set its colour to the palette's) and `emblem-letters` (light gray).
 * They are skinned and carry her belly's morph targets as her body does.
 */
async function emblemMeshes(src: HeroineExportSource, rig: Rig, level: BodyLevel, shapes: { belly: number; position: Float32Array; normal: Float32Array }[], id: string, accent: string | null): Promise<{ meshes: THREE.SkinnedMesh[]; facts: Record<string, unknown> | null }> {
  const e = src.emblem;
  if (!e) return { meshes: [], facts: null };
  const f = e.frame;
  const n = level.order.length;
  // each light point's place in the emblem (from where it was as baked, as GDM's shader reads it)
  const at = new Float32Array(n * 2), ok = new Uint8Array(n);
  const d = new THREE.Vector3(), normal = new THREE.Vector3(), rest = new THREE.Vector3();
  level.order.forEach((v, k) => {
    rest.fromArray(src.baked, v * 3);
    d.subVectors(rest, f.centre);
    at[k * 2] = d.dot(f.across) + 0.5;
    at[k * 2 + 1] = d.dot(f.up) + 0.5;
    normal.fromArray(src.look.shape.normal, v * 3);
    ok[k] = Math.abs(d.dot(f.facing)) <= f.depth && normal.dot(f.facing) > 0.35 ? 1 : 0;
  });
  // the triangles any part of which is on it
  const tris: number[] = [];
  const inside = (k: number): boolean => ok[k] === 1 && at[k * 2] > -0.05 && at[k * 2] < 1.05 && at[k * 2 + 1] > -0.05 && at[k * 2 + 1] < 1.05;
  for (let t = 0; t < level.triangles.length; t += 3) {
    const a = level.triangles[t], b = level.triangles[t + 1], c = level.triangles[t + 2];
    if ((inside(a) || inside(b) || inside(c)) && ok[a] && ok[b] && ok[c]) tris.push(a, b, c);
  }
  // its points: copies of those, renumbered, lifted 0.8 mm along her skin's facing (export space)
  const remap = new Map<number, number>(), keep: number[] = [];
  const index = tris.map((k) => { let r = remap.get(k); if (r === undefined) { r = keep.length; remap.set(k, r); keep.push(k); } return r; });
  const LIFT = 0.0008;
  const lifted = (s: { position: Float32Array; normal: Float32Array }): Float32Array => {
    const out = new Float32Array(keep.length * 3);
    keep.forEach((k, i) => { for (let c = 0; c < 3; c++) out[i * 3 + c] = s.position[k * 3 + c] + s.normal[k * 3 + c] * LIFT; });
    return out;
  };
  const make = async (channel: 0 | 1, colour: string, name: string): Promise<THREE.SkinnedMesh> => {
    const geometry = new THREE.BufferGeometry();
    const base = lifted(shapes[0]);
    geometry.setAttribute('position', new THREE.BufferAttribute(base, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(keep.flatMap((k) => [shapes[0].normal[k * 3], shapes[0].normal[k * 3 + 1], shapes[0].normal[k * 3 + 2]])), 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(keep.flatMap((k) => [at[k * 2], at[k * 2 + 1]])), 2));
    const skinIndex = new Uint16Array(keep.length * 4), skinWeight = new Float32Array(keep.length * 4);
    keep.forEach((k, i) => { const v = level.order[k]; for (let j = 0; j < 4; j++) { skinIndex[i * 4 + j] = src.skinIndex[v * 4 + j]; skinWeight[i * 4 + j] = src.skinWeight[v * 4 + j]; } });
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
    geometry.setIndex(index);
    if (shapes.length > 1) {
      geometry.morphTargetsRelative = true;
      geometry.morphAttributes.position = shapes.slice(1).map((s) => { const l = lifted(s); return new THREE.BufferAttribute(l.map((x, i) => x - base[i]), 3); });
      geometry.morphAttributes.normal = shapes.slice(1).map((s) => new THREE.BufferAttribute(Float32Array.from(keep.flatMap((k) => [0, 1, 2].map((c) => s.normal[k * 3 + c] - shapes[0].normal[k * 3 + c]))), 3));
    }
    const material = new THREE.MeshStandardMaterial({ name, color: new THREE.Color(colour), map: await emblemPicture(channel), transparent: true, depthWrite: false, roughness: 0.35, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.name = `${id}-${name}`;
    mesh.renderOrder = 1;
    if (shapes.length > 1) {
      mesh.morphTargetDictionary = Object.fromEntries(shapes.slice(1).map((s, i) => [`belly_${s.belly}`, i]));
      mesh.morphTargetInfluences = shapes.slice(1).map(() => 0);
    }
    bindTo(mesh, rig, null);
    return mesh;
  };
  // (the mark in her own accent: she was made in the key colour, which its style took)
  const mark = accent ?? e.style.mark;
  const meshes = [await make(0, mark, 'emblem-mark'), await make(1, e.style.text, 'emblem-letters')];
  return { meshes, facts: { meaning: 'Agricultural Research and Competitive Harvesting', widthMetres: e.style.width, mark, letters: e.style.text, triangles: index.length / 3 } };
}

/** The emblem's picture, one of its two parts (0 the mark, 1 the letters) as white with that part's alpha, 256 a side. */
async function emblemPicture(channel: 0 | 1): Promise<THREE.Texture> {
  const SIZE = 256;
  const bitmap = await createImageBitmap(await (await fetch(import.meta.env.BASE_URL + EMBLEM_PICTURE)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: SIZE, resizeHeight: SIZE, resizeQuality: 'high' });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d')!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const image = context.getImageData(0, 0, SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const a = image.data[i * 4 + channel];
    // (its outer ring of texels clear, so a read past its edge is clear too)
    const x = i % SIZE, y = Math.floor(i / SIZE);
    const edge = x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1;
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = 255;
    image.data[i * 4 + 3] = edge ? 0 : a;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  // (the emblem's picture reads with its first row at the top: as GDM's shader reads it, v up the picture)
  texture.flipY = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.userData.mimeType = 'image/png';
  return texture;
}

/**
 * HER SUIT'S 3D PIECES (suitGear.ts: the boots) on the bone each hangs from, at its place on it. Their colours are the
 * points' own; the triangles in her accent are a mesh of their own in a material named `accent`, its colour her accent,
 * so a palette is worn by setting that material's colour (she was made with the key colour: that is what is looked for).
 */
/** A sole's shade of her accent (gear.ts `shadeOf(accent, 0.3)`: John's boots), each channel of the colour's sRGB times it. */
export const ACCENT_SOLE = 0.3;
export const shadeHex = (hex: string, share: number): string => '#' + [16, 8, 0].map((b) => Math.round(((parseInt(hex.slice(1), 16) >> b) & 255) * share).toString(16).padStart(2, '0')).join('');

/** A far version's boots: this share of their triangles (meshoptimizer's simplifier, holding its error to 2 % of a piece). */
const FAR_GEAR_SHARE = 0.2;

export async function gearMeshes(src: HeroineExportSource, rig: Rig, key: string, accent: string | null, simplifyTo: number | null): Promise<{ triangles: number }> {
  if (simplifyTo) await MeshoptSimplifier.ready;
  let triangles = 0;
  if (!src.suit) return { triangles };
  const toRig = new Map(src.skin.skeleton.bones.map((b, i) => [b, i]));
  const keyColour = new THREE.Color(key);
  const plateMaterial = new THREE.MeshStandardMaterial({ name: 'gear', vertexColors: true, roughness: 0.42, metalness: 0.25 });
  const accentMaterial = new THREE.MeshStandardMaterial({ name: 'accent', color: new THREE.Color(accent ?? key), roughness: 0.42, metalness: 0.25 });
  // (a sole in a dark shade of her accent, as gear.ts gives John's boots: `accent-sole`, its colour that shade of the palette's)
  const keySole = new THREE.Color(shadeHex(key, ACCENT_SOLE));
  const soleMaterial = new THREE.MeshStandardMaterial({ name: 'accent-sole', color: new THREE.Color(shadeHex(accent ?? key, ACCENT_SOLE)), roughness: 0.42, metalness: 0.25 });
  src.skin.parent?.updateMatrixWorld(true);
  for (const piece of src.suit.meshes) {
    piece.updateWorldMatrix(true, true);
    piece.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.visible) return;
      // its bone: the nearest bone it hangs from
      let up: THREE.Object3D | null = mesh.parent;
      while (up && !((up as THREE.Bone).isBone && toRig.has(up as THREE.Bone))) up = up.parent;
      if (!up) return;
      const bone = up as THREE.Bone, r = toRig.get(bone)!;
      const local = bone.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
      let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      if (simplifyTo) g = simplified(g, simplifyTo);
      const colour = g.getAttribute('color');
      const material = mesh.material as THREE.MeshStandardMaterial;
      // SPLIT BY HER ACCENT, CUT WHERE GDM'S COLOUR IS HALF-WAY. Her accent is painted on the boots' points (the key colour
      // here), and across a triangle with some corners in it GDM blends from her accent to the boot's colour. Each such
      // triangle is cut through its edges' middles -- where that blend is half-way -- into the part in her accent (its
      // own mesh, material `accent`) and the part in the boot's colours. (Sorted whole by their corners first, a band's
      // edge zigzagged along the triangles and corners left in the key showed red or magenta: MEASURED in the test page.)
      // Then the same again for a SOLE in a dark shade of her accent (John's: `ACCENT_SOLE` of it; material `accent-sole`).
      interface Corner { readonly p: number[]; readonly n: number[]; readonly u: number[] | null; readonly cv: number }
      const P = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv');
      const at = (v: number): Corner => ({ p: [P.getX(v), P.getY(v), P.getZ(v)], n: [N.getX(v), N.getY(v), N.getZ(v)], u: U ? [U.getX(v), U.getY(v)] : null, cv: v });
      const half = (x: number[], y: number[]): number[] => x.map((xi, i) => (xi + y[i]) / 2);
      const mid = (a: Corner, b: Corner, cv: number): Corner => ({ p: half(a.p, b.p), n: half(a.n, b.n), u: a.u && b.u ? half(a.u, b.u) : null, cv });
      const c = new THREE.Color();
      // (compared in sRGB, as the colours were written: in linear light a dark boot and a dark sole are a hair apart)
      const mine = { r: 0, g: 0, b: 0 }, theirs = { r: 0, g: 0, b: 0 };
      const near = (v: number, target: THREE.Color): boolean => {
        c.fromBufferAttribute(colour as THREE.BufferAttribute, v).getRGB(mine, THREE.SRGBColorSpace);
        target.getRGB(theirs, THREE.SRGBColorSpace);
        return Math.abs(mine.r - theirs.r) + Math.abs(mine.g - theirs.g) + Math.abs(mine.b - theirs.b) <= 0.06;
      };
      /** Triangles cut into those whose colour is `isIn`'s and the rest, through the middles of the edges between. */
      const cut = (tris: Corner[], isIn: (cv: number) => boolean): { inside: Corner[]; outside: Corner[] } => {
        const inside: Corner[] = [], outside: Corner[] = [];
        for (let t = 0; t < tris.length; t += 3) {
          const k = [tris[t], tris[t + 1], tris[t + 2]];
          const flags = k.map((x) => !!colour && isIn(x.cv));
          const n = flags.filter(Boolean).length;
          if (n === 0) { outside.push(...k); continue; }
          if (n === 3) { inside.push(...k); continue; }
          // the corner unlike the other two first, the winding kept
          const odd = n === 1 ? flags.indexOf(true) : flags.indexOf(false);
          const o = k[odd], p1 = k[(odd + 1) % 3], p2 = k[(odd + 2) % 3];
          // (a middle takes the colour of the side it is drawn on: the outside's colour is its own corner's)
          const outCv1 = n === 1 ? p1.cv : o.cv, outCv2 = n === 1 ? p2.cv : o.cv;
          const m1In = mid(o, p1, o.cv), m2In = mid(o, p2, o.cv), m1Out = mid(o, p1, outCv1), m2Out = mid(o, p2, outCv2);
          if (n === 1) { inside.push(o, m1In, m2In); outside.push(m1Out, p1, p2, m1Out, p2, m2Out); }
          else { outside.push(o, m1Out, m2Out); inside.push(mid(o, p1, p1.cv), p1, p2, mid(o, p1, p1.cv), p2, mid(o, p2, p2.cv)); }
        }
        return { inside, outside };
      };
      const all: Corner[] = [];
      for (let v = 0; v < g.getAttribute('position').count; v++) all.push(at(v));
      const byAccent = cut(all, (v) => near(v, keyColour));
      const bySole = cut(byAccent.outside, (v) => near(v, keySole));
      const parts = { keep: bySole.outside, acc: byAccent.inside, sole: bySole.inside };
      const sub = (list: Corner[], withColour: boolean): THREE.BufferGeometry => {
        const out = new THREE.BufferGeometry();
        const position = new Float32Array(list.length * 3), normal = new Float32Array(list.length * 3);
        list.forEach((k, i) => { position.set(k.p, i * 3); const l = Math.hypot(k.n[0], k.n[1], k.n[2]) || 1; normal.set([k.n[0] / l, k.n[1] / l, k.n[2] / l], i * 3); });
        out.setAttribute('position', new THREE.BufferAttribute(position, 3));
        out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
        if (U && list.every((k) => k.u)) out.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(list.flatMap((k) => k.u!)), 2));
        if (withColour && colour) out.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(list.flatMap((k) => Array.from({ length: colour.itemSize }, (_, s) => colour.getComponent(k.cv, s)))), colour.itemSize));
        return out;
      };
      const add = (list: Corner[], mat: THREE.Material, name: string, withColour: boolean): void => {
        if (!list.length) return;
        const m = new THREE.Mesh(sub(list, withColour), mat);
        m.name = name;
        local.decompose(m.position, m.quaternion, m.scale);
        rig.bones[r].add(m);
        triangles += list.length / 3;
      };
      add(parts.keep, material.vertexColors ? plateMaterial : material.clone(), `${mesh.name || 'gear'}`, true);
      add(parts.acc, accentMaterial, `${mesh.name || 'gear'}-accent`, false);
      add(parts.sole, soleMaterial, `${mesh.name || 'gear'}-accent-sole`, false);
    });
  }
  return { triangles };
}

/**
 * A piece simplified to `share` of its triangles: its points merged where they are the same (colour and all, so a colour's
 * edge stays a seam), meshoptimizer's simplifier, and back to one point a corner as the boots' split wants it.
 */
function simplified(g: THREE.BufferGeometry, share: number): THREE.BufferGeometry {
  const merged = mergeVertices(g);
  const index = merged.index!.array as ArrayLike<number>;
  const positions = merged.getAttribute('position').array as Float32Array;
  const target = Math.max(3, Math.floor((index.length / 3) * share) * 3);
  const [kept] = MeshoptSimplifier.simplify(Uint32Array.from(index), positions, 3, target, 0.02, []);
  merged.setIndex(new THREE.BufferAttribute(kept, 1));
  return merged.toNonIndexed();
}

// ------------------------------------------------------------------ 6. her clips

/**
 * ONE CLIP: her procedural movement at a pace, sampled at 30 a second over one whole stride (standing: 4 s), each bone's
 * turn (and her root bone's place, with her bob and sway), IN PLACE (where she walks to is TOTL's). Its end is eased
 * onto its start so it loops without a jump (her arms never swing quite the same twice in GDM).
 */
async function recordClip(lab: ExportLab, src: HeroineExportSource, rig: Rig, pace: { name: string; speed: number }): Promise<{ clip: THREE.AnimationClip; facts: Record<string, unknown> }> {
  const h = lab.heroine;
  h.setFacing?.(null);
  h.aimAt(null);
  lab.setSpeed(pace.speed);
  const DT = 1 / 60;
  // (settle into the pace)
  lab.step(240, DT);
  const bones = src.skin.skeleton.bones, root = h.root;
  const frames: { q: THREE.Quaternion[]; p: THREE.Vector3[]; s: THREE.Vector3; phase: number }[] = [];
  const inv = new THREE.Matrix4(), m = new THREE.Matrix4();
  const sample = (): void => {
    root.updateMatrixWorld(true);
    inv.copy(root.matrixWorld).invert();
    const q: THREE.Quaternion[] = [], p: THREE.Vector3[] = [];
    const rootScale = new THREE.Vector3(1, 1, 1);
    bones.forEach((b, i) => {
      if (i === rig.rootIndex) {
        // her root bone in her own space (her root's place and turn taken out): her bob and sway, in place
        m.multiplyMatrices(inv, b.matrixWorld);
        const pp = new THREE.Vector3(), qq = new THREE.Quaternion();
        m.decompose(pp, qq, rootScale);
        q.push(qq); p.push(pp);
      } else { q.push(b.quaternion.clone()); p.push(b.position.clone()); }
    });
    frames.push({ q, p, s: rootScale, phase: h.feetInfo().phase });
  };
  const SECONDS = pace.speed > 0 ? 4 : 4;
  for (let k = 0; k < SECONDS / DT; k++) { lab.step(1, DT); sample(); }
  // one whole stride: between two passes of her stride's phase through 0 (standing: all 4 s)
  let from = 0, to = frames.length - 1;
  if (pace.speed > 0) {
    const wraps: number[] = [];
    for (let k = 1; k < frames.length; k++) if (frames[k].phase < frames[k - 1].phase - 0.5) wraps.push(k);
    if (wraps.length >= 2) { from = wraps[0]; to = wraps[1]; }
  }
  // keep every other frame (30 a second), the last one the stride's end
  const picked: number[] = [];
  for (let k = from; k < to; k += 2) picked.push(k);
  picked.push(to);
  const times = picked.map((k) => (k - from) * DT);
  const duration = times[times.length - 1];
  const tracks: THREE.KeyframeTrack[] = [];
  bones.forEach((b, i) => {
    const qs = picked.map((k) => frames[k].q[i].clone());
    // (each the same hemisphere as the one before, then the loop's mismatch eased out over the clip)
    for (let k = 1; k < qs.length; k++) if (qs[k].dot(qs[k - 1]) < 0) qs[k].set(-qs[k].x, -qs[k].y, -qs[k].z, -qs[k].w);
    const last = qs[qs.length - 1], first = qs[0];
    const miss = first.clone().multiply(last.clone().invert());
    qs.forEach((q, k) => { const w = times[k] / duration; q.premultiply(new THREE.Quaternion().slerp(miss, w)).normalize(); });
    const flat = qs.flatMap((q) => [q.x, q.y, q.z, q.w]);
    const rest = rig.bones[i].quaternion;
    const moves = qs.some((q) => 1 - Math.abs(q.dot(rest)) > 1e-6);
    if (moves) tracks.push(new THREE.QuaternionKeyframeTrack(`${rig.bones[i].name}.quaternion`, times, flat));
    // places: her root bone's always (her bob); others only if they move off their rest
    const ps = picked.map((k) => frames[k].p[i].clone());
    const pMiss = ps[0].clone().sub(ps[ps.length - 1]);
    ps.forEach((p, k) => p.addScaledVector(pMiss, times[k] / duration));
    const restP = rig.bones[i].position;
    if (i === rig.rootIndex || ps.some((p) => p.distanceTo(restP) > 1e-5)) tracks.push(new THREE.VectorKeyframeTrack(`${rig.bones[i].name}.position`, times, ps.flatMap((p) => [p.x, p.y, p.z])));
    // (her root bone's size, if GDM has it other than at rest)
    if (i === rig.rootIndex) {
      const sc = picked.map((k) => frames[k].s);
      if (sc.some((v) => v.distanceTo(rig.bones[i].scale) > 1e-4)) tracks.push(new THREE.VectorKeyframeTrack(`${rig.bones[i].name}.scale`, times, sc.flatMap((v) => [v.x, v.y, v.z])));
    }
  });
  const clip = new THREE.AnimationClip(pace.name, duration, tracks);
  return { clip, facts: { name: pace.name, speedMetresPerSecond: pace.speed, seconds: +duration.toFixed(3), strideMetres: +(pace.speed * duration).toFixed(3), keys: picked.length, tracks: tracks.length, loops: true, inPlace: true } };
}
