// ============================================================================
// check_totl_live.mjs -- after packing, is every point of <id>-live.glb still tied to the RIGHT builder point?
//
// (GDM v0.2.203: v0.2.201's mary-live.glb kept each point's number in the builder's body file as one float in
// TEXCOORD_1.x, and gltfpack keeps a texture layout's floats to about 12 bits, so every number over 4096 came back
// rounded to a step: 86 % of her points followed the wrong builder point and TOTL's pregnant navel came out flat. Its own
// check ran BEFORE the packing. Now the number is split in two (x + 1024 y) and this reads the PACKED file as a game does
// and compares it with the plain one three.js wrote.)
//
//   node scripts/check_totl_live.mjs <unpacked/mary-live.glb> <mary-live.glb> [split=1024] [count=115710]
//
// For each point of the packed body: its number must be whole, in the body file's range, and a point of the plain file
// with THAT number must be where it is (gltfpack reorders points and moves them by up to about 0.06 mm: within DRIFT).
// Exits 1 if any is not. (Matching the other way, by place, mistook two builder points 0.06 mm apart on her hand.)
// ============================================================================
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

globalThis.self = globalThis;   // (the loader's helpers look for a browser's `self`)

const [plainFile, packedFile, splitText = '1024', countText = '115710'] = process.argv.slice(2);
const SPLIT = Number(splitText), COUNT = Number(countText);

/** The body mesh's points and TEXCOORD_1 (the mesh whose material is named 'body'), its pictures skipped. */
async function bodyOf(file) {
  const bytes = readFileSync(file);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: 'no_textures', loadTexture: () => Promise.resolve(null) }));
  const gltf = await new Promise((done, fail) => loader.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '', done, fail));
  let body = null;
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh && o.material?.name === 'body') body = o; });
  if (!body) throw new Error(`${file}: no body mesh`);
  return { position: body.geometry.getAttribute('position'), number: body.geometry.getAttribute('uv1') };
}
const numberAt = (u, i) => u.getX(i) + SPLIT * u.getY(i);

const plain = await bodyOf(plainFile), packed = await bodyOf(packedFile);
if (!packed.number) { console.log('FAIL: the packed body has no TEXCOORD_1'); process.exit(1); }

// the plain file's points by number (a number may have more than one point: seam twins)
const DRIFT = 0.0001;   // metres
const byNumber = new Map();
const P = plain.position;
for (let i = 0; i < P.count; i++) {
  const n = Math.round(numberAt(plain.number, i));
  if (!byNumber.has(n)) byNumber.set(n, []);
  byNumber.get(n).push(i);
}

const Q = packed.position, U = packed.number;
let notWhole = 0, outOfRange = 0, wrong = 0, worst = 0, drift = 0;
for (let i = 0; i < Q.count; i++) {
  const u = numberAt(U, i), n = Math.round(u);
  worst = Math.max(worst, Math.abs(u - n));
  if (Math.abs(u - n) > 1e-3) notWhole++;
  if (n < 0 || n >= COUNT) outOfRange++;
  // the nearest plain point with this number
  let nearest = Infinity;
  for (const j of byNumber.get(n) ?? []) nearest = Math.min(nearest, Math.hypot(P.getX(j) - Q.getX(i), P.getY(j) - Q.getY(i), P.getZ(j) - Q.getZ(i)));
  if (nearest > DRIFT) {
    wrong++;
    if (wrong <= 3) console.log(`  point ${i}: number ${n}, ${Number.isFinite(nearest) ? `its plain point is ${(nearest * 1000).toFixed(2)} mm away` : 'no plain point has it'}`);
  } else drift = Math.max(drift, nearest);
}
const bad = notWhole + outOfRange + wrong;
console.log(`${packedFile.split('/').pop()}: ${Q.count} points; not whole ${notWhole} (worst ${worst.toFixed(4)}), out of range ${outOfRange}, not where its builder point is ${wrong} (packing moved the rest ${(drift * 1000).toFixed(3)} mm at most): ${bad ? 'FAIL' : 'all exact'}`);
process.exit(bad ? 1 : 0);
