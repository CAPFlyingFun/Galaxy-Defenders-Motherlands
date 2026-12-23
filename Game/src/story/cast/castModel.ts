// ============================================================================
// castModel.ts -- A LIGHT CHARACTER'S MODEL, FROM ITS FILE TO THE FEWEST DRAWS (Game/public/cast/<name>.glb).
//
// The files are made as Mary and John for TOTL: Legacy are (exports/totl-legacy/README.md): a body with its pictures, hair,
// boots, the A.R.C.H. emblem, a skeleton with every bone named, and the clips. A newer export of a character is put in the
// file's place and nothing here, in the story or in the animation changes (Joshua, 2026-12-23).
//
// WHAT IS DONE AS IT LOADS. The file's pieces are many small ones (four boot pieces a foot, each colour apart): every piece
// is a DRAW, and a phone feels draws. So they are sorted into four groups, each one mesh moved by the one skeleton:
//   body    its pictures (colour, roughness, normal);
//   kit     everything in a plain colour (boots, trims, soles), the colours written on its points;
//   hair    its cards;
//   emblem  the badge's mark and letters, their two pictures put side by side in one.
// The file keeps its points as small whole numbers (gltfpack), each piece with its own scale and shift, and each piece's own
// list of how a bone's skin is measured from that bone (its inverses). The body's list is kept, put into metres; every other
// piece's points are moved into the body's own space through a bone they share, so all of them ride one skeleton exactly,
// whatever pose the file's bones happen to lie in.
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CastRig } from './castRig';
import { ClipSet, clipPose } from './castClips';
import { lightBody, lightHair, type Lighten } from './castLight';

export interface CastModel {
  /** The skeleton and the meshes, feet at its origin, facing +Z. */
  readonly figure: THREE.Group;
  readonly rig: CastRig;
  readonly clips: ClipSet;
  /** How tall it is standing, metres (without the hair). */
  readonly height: number;
  /** A shoe's sole, from the ankle of a foot flat on the floor: how far under it, how far ahead the tip, how far behind the heel. */
  readonly sole: { readonly under: number; readonly tip: number; readonly heel: number };
  /** The body (its `onBeforeRender` tells how far the real camera is), and the small things not worth drawing far off. */
  readonly body: THREE.SkinnedMesh;
  readonly small: readonly THREE.Object3D[];
  /** Drawn light (far off) or in full. */
  readonly light: Lighten;
  readonly triangles: number;
  dispose(): void;
}

type Group = 'body' | 'kit' | 'hair' | 'emblem';
/** Points gathered for one group, piece by piece. */
interface Heap { mark: number[]; position: number[]; normal: number[]; uv: number[]; color: number[]; joints: number[]; weights: number[]; index: number[]; material: THREE.MeshStandardMaterial | null }
const heap = (): Heap => ({ mark: [], position: [], normal: [], uv: [], color: [], joints: [], weights: [], index: [], material: null });

export async function loadCastModel(url: string): Promise<CastModel> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);

  // THE SKELETON: the body's own bones, and how its skin is measured from each, in metres (`binds`)
  const skinned: THREE.SkinnedMesh[] = [], rigid: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(o as THREE.SkinnedMesh);
    else if ((o as THREE.Mesh).isMesh) rigid.push(o as THREE.Mesh);
  });
  const own = skinned.find((m) => (m.material as THREE.Material).name === 'body');
  if (!own) throw new Error('The model has no body');
  const bones = own.skeleton.bones;
  const toMetres = new THREE.Matrix4().multiplyMatrices(bones[0].matrixWorld, own.skeleton.boneInverses[0]), fromMetres = toMetres.clone().invert();
  const binds = own.skeleton.boneInverses.map((inverse) => new THREE.Matrix4().multiplyMatrices(inverse, fromMetres));
  const number = new Map(bones.map((bone, i) => [bone.name, i]));

  // EVERY PIECE into its group, in the character's own metres
  const heaps: Record<Group, Heap> = { body: heap(), kit: heap(), hair: heap(), emblem: heap() };
  const marks: { map: CanvasImageSource; colour: THREE.Color }[] = [];
  const p = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Matrix4(), fromBone = new THREE.Matrix4(), turn = new THREE.Matrix3();
  const put = (mesh: THREE.Mesh, bone: number | null): void => {
    const material = mesh.material as THREE.MeshStandardMaterial, g = mesh.geometry;
    const kind: Group = material.name === 'body' ? 'body' : material.name === 'hair' ? 'hair' : material.name.startsWith('emblem') ? 'emblem' : 'kit';
    const to = heaps[kind], first = to.position.length / 3;
    to.material ??= material;
    // (INTO THE BODY'S SPACE by a bone both know: how the piece lies from that bone, then how the body does. A skin's first
    //  bone will do, they were all laid on at once; a boot has the one bone it hangs on)
    const skin = (mesh as THREE.SkinnedMesh).skeleton as THREE.Skeleton | undefined;
    const shared = skin ? number.get(skin.bones[0].name) ?? 0 : bone ?? 0;
    if (skin) fromBone.copy(skin.boneInverses[0]); else fromBone.copy(bones[shared].matrixWorld).invert().multiply(mesh.matrixWorld);
    m.copy(binds[shared]).invert().multiply(fromBone);
    turn.getNormalMatrix(m);
    const at = g.getAttribute('position'), facing = g.getAttribute('normal'), uv = g.getAttribute('uv'), colour = g.getAttribute('color'), joints = g.getAttribute('skinIndex'), weights = g.getAttribute('skinWeight');
    // (the badge's pieces: each its half of one picture, `badge`)
    let half = 0;
    // (a piece's skin may list the bones in its own order: by name, onto the body's)
    const mine = skin?.bones.map((b) => number.get(b.name) ?? 0) ?? [];
    if (kind === 'emblem' && material.map) { half = marks.length; marks.push({ map: material.map.image as CanvasImageSource, colour: material.color.clone() }); }
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).applyMatrix4(m);
      n.fromBufferAttribute(facing, i).applyMatrix3(turn).normalize();
      to.position.push(p.x, p.y, p.z);
      to.normal.push(n.x, n.y, n.z);
      if (kind !== 'kit') to.uv.push(uv.getX(i), uv.getY(i));
      if (kind === 'emblem') to.mark.push(half);
      if (kind === 'kit') { const c = material.color; to.color.push(c.r * (colour ? colour.getX(i) : 1), c.g * (colour ? colour.getY(i) : 1), c.b * (colour ? colour.getZ(i) : 1)); }
      // (a hair's fourth number is how much of it is there: the hairline is cut by it)
      if (kind === 'hair') to.color.push(colour ? colour.getX(i) : 1, colour ? colour.getY(i) : 1, colour ? colour.getZ(i) : 1, colour && colour.itemSize > 3 ? colour.getW(i) : 1);
      if (bone !== null) { to.joints.push(bone, 0, 0, 0); to.weights.push(1, 0, 0, 0); }
      else {
        to.joints.push(mine[joints.getX(i)], mine[joints.getY(i)], mine[joints.getZ(i)], mine[joints.getW(i)]);
        const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i) || 1;
        to.weights.push(weights.getX(i) / sum, weights.getY(i) / sum, weights.getZ(i) / sum, weights.getW(i) / sum);
      }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) to.index.push(first + g.index.getX(i));
    else for (let i = 0; i < at.count; i++) to.index.push(first + i);
  };
  for (const mesh of skinned) put(mesh, null);
  for (const mesh of rigid) {
    let over: THREE.Object3D | null = mesh.parent;
    while (over && !number.has(over.name)) over = over.parent;
    if (over) put(mesh, number.get(over.name)!);
  }

  // THE FIGURE: the bones alone out of the file's own tree, and one mesh a group
  const figure = new THREE.Group();
  figure.name = 'cast figure';
  const top = bones.find((b) => !(b.parent as THREE.Bone | null)?.isBone)!;
  for (const mesh of [...skinned, ...rigid]) { mesh.removeFromParent(); mesh.geometry.dispose(); }
  figure.add(top);
  const idle = gltf.animations.find((c) => c.name === 'idle'), run = gltf.animations.find((c) => c.name === 'run');
  if (!idle || !run) throw new Error('The model has no idle or run clip');
  // THEIR OWN BUILD, as the clips hold it: each bone's place on the one before it, and their size (which goes into the places
  // and the binds, so no bone is scaled and a metre is a metre all the way down to a fingertip)
  const byName = new Map(bones.map((bone) => [bone.name, bone])), open = new Map(bones.map((bone) => [bone.name, bone.quaternion.clone()]));
  const stand = clipPose(idle, 0), size = stand.size ?? top.scale.x, sized = new THREE.Matrix4().makeScale(size, size, size);
  for (const [name, by] of stand.turns) byName.get(name)?.quaternion.copy(by);
  for (const [name, at] of stand.places) byName.get(name)?.position.copy(at);
  for (const bone of bones) if (bone !== top) bone.position.multiplyScalar(size);
  top.scale.setScalar(1);
  const skeleton = new THREE.Skeleton(bones, binds.map((bind) => bind.premultiply(sized)));
  const made: { dispose(): void }[] = [skeleton];
  const mesh = (kind: Group, material: THREE.Material): THREE.SkinnedMesh | null => {
    const h = heaps[kind];
    if (h.index.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(h.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(h.normal, 3));
    if (h.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(h.uv, 2));
    if (h.mark.length) g.setAttribute('mark', new THREE.Float32BufferAttribute(h.mark, 1));
    if (h.color.length) g.setAttribute('color', new THREE.Float32BufferAttribute(h.color, kind === 'hair' ? 4 : 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(h.joints, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(h.weights, 4));
    g.setIndex(h.index);
    const out = new THREE.SkinnedMesh(g, material);
    out.name = `cast ${kind}`;
    figure.add(out);
    out.bind(skeleton, new THREE.Matrix4());
    // (outside the picture it is not drawn: one ball that holds them standing, sitting on the floor or reaching out)
    out.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.45);
    out.castShadow = false;
    made.push(g, material);
    return out;
  };
  const bodyMaterial = heaps.body.material!;
  softened(bodyMaterial, 'body');
  const body = mesh('body', bodyMaterial)!, lists: Lighten[] = [];
  for (const map of [bodyMaterial.map, bodyMaterial.normalMap, bodyMaterial.roughnessMap]) if (map) made.push(map);
  mesh('kit', softened(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }), 'kit'));
  if (heaps.hair.material) {
    // (the file has every card twice, once for each side, so that any game lights both sides alike. Here each is kept once
    //  and drawn from both sides, its shine worked out from the same way up: half the triangles, the same hair)
    oneOfEach(heaps.hair);
    const hair = heaps.hair.material;
    hair.vertexColors = true;
    hair.side = THREE.DoubleSide;
    const cards = mesh('hair', softened(hair, 'hair', (shader) => { shader.fragmentShader = `#undef DOUBLE_SIDED\n${shader.fragmentShader}`; }));
    if (cards) lists.push(lightHair(cards.geometry));
    if (hair.map) made.push(hair.map);
  }
  const small: THREE.Object3D[] = [];
  if (marks.length) {
    const picture = badge(marks);
    const badgeMesh = mesh('emblem', softened(new THREE.MeshStandardMaterial({ map: picture, transparent: true, depthWrite: false, roughness: 0.4, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 'emblem', oneMarkOnly));
    if (badgeMesh) small.push(badgeMesh);
    made.push(picture);
  }

  // HOW TALL THEY STAND, AND THE FLOOR UNDER THEM, by the points that are really drawn (a file may keep some that no triangle
  // uses). A file's clips may hold a character a little off the floor (its soles are thicker than the feet the clip was
  // made on): everything is brought down by that, so 0 is the floor for every one of them.
  figure.updateMatrixWorld(true);
  let height = 0, floor = Infinity, tip = -Infinity, heel = Infinity;
  const ankle = byName.get('foot_L')!.getWorldPosition(new THREE.Vector3());
  figure.traverse((part) => {
    const skin = part as THREE.SkinnedMesh;
    if (!skin.isSkinnedMesh || (skin !== body && skin.name !== 'cast kit')) return;
    for (const i of new Set(skin.geometry.index!.array)) {
      const { x, y, z } = skin.getVertexPosition(i, p);
      if (skin === body) height = Math.max(height, y);
      floor = Math.min(floor, y);
      if (y < ankle.y && x > 0) { tip = Math.max(tip, z - ankle.z); heel = Math.min(heel, z - ankle.z); }
    }
  });
  height -= floor;
  top.position.y -= floor;
  const sole = { under: ankle.y - floor, tip, heel };
  // THE JOINTS: standing as the idle's first moment (its loose hands), the elbows and knees read off the run
  const rig = new CastRig(byName, clipPose(run, 0.25).turns, open);
  // (the two lists last: what is measured above is measured on the full one)
  lists.push(await lightBody(body.geometry));
  let triangles = 0;
  for (const h of Object.values(heaps)) triangles += h.index.length / 3;
  return { figure, rig, clips: new ClipSet(rig, gltf.animations, floor), height, sole, body, small, light: (on) => { for (const lit of lists) lit(on); }, triangles, dispose: () => { figure.removeFromParent(); for (const d of made) d.dispose(); } };
}

/** HOW BRIGHT A PERSON CAN GET: light over `from` counts less and less, and never comes to more than `from` + `more`. */
const BRIGHT = { from: 0.28, more: 0.42 } as const;
type Compiled = Parameters<THREE.Material['onBeforeCompile']>[0];

/**
 * NO FACE BURNT WHITE: John's torch, made to light a wall fifteen metres off, is on their face at one metre whenever he looks
 * at them. An eye (and a good camera) would close to it: their brightest light is eased down here, its colour kept.
 */
function softened<M extends THREE.Material>(material: M, name: string, more?: (shader: Compiled) => void): M {
  material.onBeforeCompile = (shader) => {
    more?.(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `{
      float top = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
      if (top > ${BRIGHT.from}) outgoingLight *= (${BRIGHT.from} + (1.0 - exp(-(top - ${BRIGHT.from}) / ${BRIGHT.more})) * ${BRIGHT.more}) / top;
    }
    #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `cast ${name}`;
  return material;
}

/** THE BADGE: each piece shows its own half of the picture (`mark`), and nothing where it runs on past the edge of it. */
function oneMarkOnly(shader: Compiled): void {
  shader.vertexShader = `attribute float mark;\nvarying float vMark;\n${shader.vertexShader}`.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMark = mark;');
  shader.fragmentShader = `varying float vMark;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `{
      vec2 on = step(vec2(0.0), vMapUv) * step(vMapUv, vec2(1.0)), at = clamp(vMapUv, 0.0, 1.0);
      vec4 shown = texture2D(map, vec2((at.x + vMark) * 0.5, at.y));
      diffuseColor *= vec4(shown.rgb, shown.a * on.x * on.y);
    }`);
}

/** Triangles on the same three places as one before are left out (a card's other side). */
function oneOfEach(h: Heap): void {
  const place = (i: number): string => `${h.position[i * 3].toFixed(4)},${h.position[i * 3 + 1].toFixed(4)},${h.position[i * 3 + 2].toFixed(4)}`;
  const seen = new Set<string>(), kept: number[] = [];
  for (let i = 0; i < h.index.length; i += 3) {
    const [a, b, c] = [h.index[i], h.index[i + 1], h.index[i + 2]], key = [place(a), place(b), place(c)].sort().join(' ');
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(a, b, c);
  }
  h.index = kept;
}

/** The badge's pictures side by side in one, each in its own colour (so the badge is one draw). */
function badge(marks: readonly { map: CanvasImageSource; colour: THREE.Color }[]): THREE.CanvasTexture {
  const size = 256, canvas = document.createElement('canvas');
  canvas.width = size * 2; canvas.height = size;
  const g = canvas.getContext('2d');
  marks.slice(0, 2).forEach((mark, k) => {
    if (!g) return;
    const one = document.createElement('canvas');
    one.width = one.height = size;
    const o = one.getContext('2d')!;
    // (the shape from the picture's own cover, filled with the colour)
    o.drawImage(mark.map, 0, 0, size, size);
    o.globalCompositeOperation = 'source-in';
    o.fillStyle = `#${mark.colour.getHexString()}`;
    o.fillRect(0, 0, size, size);
    g.drawImage(one, k * size, 0);
  });
  const picture = new THREE.CanvasTexture(canvas);
  picture.flipY = false;
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}
