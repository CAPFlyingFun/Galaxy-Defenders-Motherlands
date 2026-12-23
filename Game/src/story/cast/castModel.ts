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
// The file keeps its points as small whole numbers (gltfpack), each piece with its own scale and shift. As it stands in the
// file, the skeleton is in the pose the skin was laid on: so where each piece is drawn THERE is where its points belong,
// and they are written down in metres in the character's space, all the pieces sharing one skeleton and one bind.
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CastRig } from './castRig';
import { ClipSet, clipPose } from './castClips';

export interface CastModel {
  /** The skeleton and the meshes, feet at its origin, facing +Z. */
  readonly figure: THREE.Group;
  readonly rig: CastRig;
  readonly clips: ClipSet;
  /** How tall it is, metres. */
  readonly height: number;
  /** The body (its `onBeforeRender` tells how far the real camera is), and the small things not worth drawing far off. */
  readonly body: THREE.SkinnedMesh;
  readonly small: readonly THREE.Object3D[];
  readonly triangles: number;
  dispose(): void;
}

type Group = 'body' | 'kit' | 'hair' | 'emblem';
/** Points gathered for one group, piece by piece. */
interface Heap { position: number[]; normal: number[]; uv: number[]; color: number[]; joints: number[]; weights: number[]; index: number[]; material: THREE.MeshStandardMaterial | null }
const heap = (): Heap => ({ position: [], normal: [], uv: [], color: [], joints: [], weights: [], index: [], material: null });

export async function loadCastModel(url: string): Promise<CastModel> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);

  // THE SKELETON: the body's own bones, and where each is as the skin was laid on it (its inverse, `binds`)
  const skinned: THREE.SkinnedMesh[] = [], rigid: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(o as THREE.SkinnedMesh);
    else if ((o as THREE.Mesh).isMesh) rigid.push(o as THREE.Mesh);
  });
  const own = skinned.find((m) => (m.material as THREE.Material).name === 'body');
  if (!own) throw new Error('The model has no body');
  const bones = own.skeleton.bones;
  const binds = bones.map((bone) => bone.matrixWorld.clone().invert());
  const number = new Map(bones.map((bone, i) => [bone.name, i]));

  // EVERY PIECE into its group, in the character's own metres
  const heaps: Record<Group, Heap> = { body: heap(), kit: heap(), hair: heap(), emblem: heap() };
  const marks: { map: CanvasImageSource; colour: THREE.Color }[] = [];
  const p = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Matrix4(), turn = new THREE.Matrix3();
  const put = (mesh: THREE.Mesh, bone: number | null): void => {
    const material = mesh.material as THREE.MeshStandardMaterial, g = mesh.geometry;
    const kind: Group = material.name === 'body' ? 'body' : material.name === 'hair' ? 'hair' : material.name.startsWith('emblem') ? 'emblem' : 'kit';
    const to = heaps[kind], first = to.position.length / 3;
    to.material ??= material;
    // (a boot hangs on its foot's bone: where it is; a skin goes where its bones carry it, any one of them says how)
    const skin = (mesh as THREE.SkinnedMesh).skeleton as THREE.Skeleton | undefined;
    if (skin) m.multiplyMatrices(skin.bones[0].matrixWorld, skin.boneInverses[0]); else m.copy(mesh.matrixWorld);
    turn.getNormalMatrix(m);
    const at = g.getAttribute('position'), facing = g.getAttribute('normal'), uv = g.getAttribute('uv'), colour = g.getAttribute('color'), joints = g.getAttribute('skinIndex'), weights = g.getAttribute('skinWeight');
    // (the badge's pieces: each its half of one picture)
    let half = 0;
    // (a piece's skin may list the bones in its own order: by name, onto the body's)
    const mine = skin?.bones.map((b) => number.get(b.name) ?? 0) ?? [];
    if (kind === 'emblem' && material.map) { half = marks.length; marks.push({ map: material.map.image as CanvasImageSource, colour: material.color.clone() }); }
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).applyMatrix4(m);
      n.fromBufferAttribute(facing, i).applyMatrix3(turn).normalize();
      to.position.push(p.x, p.y, p.z);
      to.normal.push(n.x, n.y, n.z);
      if (kind !== 'kit') to.uv.push(kind === 'emblem' ? (uv.getX(i) + half) / 2 : uv.getX(i), uv.getY(i));
      if (kind === 'kit') { const c = material.color; to.color.push(c.r * (colour ? colour.getX(i) : 1), c.g * (colour ? colour.getY(i) : 1), c.b * (colour ? colour.getZ(i) : 1)); }
      if (kind === 'hair') to.color.push(colour ? colour.getX(i) : 1, colour ? colour.getY(i) : 1, colour ? colour.getZ(i) : 1);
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
  const skeleton = new THREE.Skeleton(bones, binds);
  const made: { dispose(): void }[] = [skeleton];
  const mesh = (kind: Group, material: THREE.Material): THREE.SkinnedMesh | null => {
    const h = heaps[kind];
    if (h.index.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(h.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(h.normal, 3));
    if (h.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(h.uv, 2));
    if (h.color.length) g.setAttribute('color', new THREE.Float32BufferAttribute(h.color, 3));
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
  const body = mesh('body', bodyMaterial)!;
  for (const map of [bodyMaterial.map, bodyMaterial.normalMap, bodyMaterial.roughnessMap]) if (map) made.push(map);
  mesh('kit', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }));
  if (heaps.hair.material) {
    const hair = heaps.hair.material;
    hair.vertexColors = true;
    mesh('hair', hair);
    if (hair.map) made.push(hair.map);
  }
  const small: THREE.Object3D[] = [];
  if (marks.length) {
    const picture = badge(marks);
    const badgeMesh = mesh('emblem', new THREE.MeshStandardMaterial({ map: picture, transparent: true, depthWrite: false, roughness: 0.4, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    if (badgeMesh) small.push(badgeMesh);
    made.push(picture);
  }

  // THE JOINTS AND THE CLIPS: standing as the idle's first moment (its loose hands), the elbows and knees read off the run
  const byName = new Map(bones.map((bone) => [bone.name, bone]));
  const idle = gltf.animations.find((c) => c.name === 'idle'), run = gltf.animations.find((c) => c.name === 'run');
  if (!idle || !run) throw new Error('The model has no idle or run clip');
  const open = new Map(bones.map((bone) => [bone.name, bone.quaternion.clone()]));
  const stand = clipPose(idle, 0);
  for (const [name, by] of stand.turns) byName.get(name)?.quaternion.copy(by);
  if (stand.root) top.position.copy(stand.root);
  const rig = new CastRig(byName, clipPose(run, 0.25).turns, open);
  let height = 0;
  for (let i = 1; i < heaps.body.position.length; i += 3) height = Math.max(height, heaps.body.position[i]);
  let triangles = 0;
  for (const h of Object.values(heaps)) triangles += h.index.length / 3;
  return { figure, rig, clips: new ClipSet(rig, gltf.animations), height, body, small, triangles, dispose: () => { figure.removeFromParent(); for (const d of made) d.dispose(); } };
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
