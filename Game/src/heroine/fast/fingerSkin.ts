// ============================================================================
// fingerSkin.ts -- EACH FINGER'S SKIN BACK ON ITS OWN BONES (the male body only).
//
// Joshua, 2026-12-23, of John holding his torch: "making the hand look weird". Part of that was his wrist (fastHeroine.ts
// TORCH_HOLD). The rest was in his body file: in the builder's male base model most of the skin of every finger hangs
// partly on its NEIGHBOURS' bones (measured: 7,200 of his right hand's 7,400 finger points more than 5 %, up to half; the
// tip of his thumb 13-40 % on his ring and middle fingers). With the hand open they move together and nothing shows. Closed
// round a torch, his fingers curl and his thumb does not: they dragged pieces of it along, and it was drawn as a flat strip
// with a spike standing out of it.
//
// So, once, as he is made: which finger each point really belongs to is worked out, and what it has of another finger's
// bones is taken off. The points that are SURE begin it: held most by a finger's bones, and nearest to that same finger's
// line of bones. Every other point is the finger's whose sure points are nearest ALONG THE SKIN: a finger is one piece of
// skin, so the way over it to the next finger is long, however close the two lie. (The weights alone, smoothed along the
// skin, left whole patches wrong; the nearest bone alone is wrong for one point in six, his bones lying off the middle of
// his fingers.) Kept: between two fingers' BASES, where the skin of the hand is one web and both do pull it. The bones of
// the hand and the wrist are never touched.
//
// (BUILDER BUG, for its agent: it is the weights of `male-base.glb`. With a corrected file this finds nothing to do.)
// ============================================================================
import * as THREE from 'three';

/** A point is sure of its finger with this much of its weight on it. */
const SURE = 0.5;
/** A point with less than this share of its fingers' weight on its own finger has nothing worth keeping: as those beside it. */
const OWN_LEAST = 0.4;

/** For each bone: which finger it is of (0..9, -1 none) and how far out along it (0: its first bone). */
function fingersOf(bones: readonly THREE.Bone[]): { finger: Int8Array; joint: Int8Array; lines: number[][] } {
  const finger = new Int8Array(bones.length).fill(-1), joint = new Int8Array(bones.length);
  const kids = (b: THREE.Object3D): THREE.Bone[] => b.children.filter((c): c is THREE.Bone => (c as THREE.Bone).isBone === true);
  // (a hand is a bone that branches five ways, each branch one line of bones: a finger)
  const line = (b: THREE.Bone): THREE.Bone[] | null => { const out = [b]; for (let k = kids(b); k.length; k = kids(k[0])) { if (k.length > 1) return null; out.push(k[0]); } return out; };
  const all: number[][] = [];
  for (const hand of bones) {
    const branches = kids(hand);
    if (branches.length !== 5) continue;
    const lines = branches.map(line);
    if (lines.some((l) => l === null || l.length < 3)) continue;
    for (const l of lines) {
      const line = l!.map((b) => bones.indexOf(b)).filter((i) => i >= 0);
      line.forEach((i, k) => { finger[i] = all.length; joint[i] = k; });
      all.push(line);
    }
  }
  return { finger, joint, lines: all };
}

/**
 * Give every finger's skin back to its own bones, in place. `index`, `weight`: four bones a point; `triangles`, `points`:
 * his skin (which points lie next to which); `skeleton` and `bind`: where his bones lie in it. Says how many points changed.
 */
export function fingersOwnSkin(index: Uint16Array, weight: Float32Array, triangles: Uint32Array, points: Float32Array, skeleton: THREE.Skeleton, bind: THREE.Matrix4): number {
  const { finger, joint, lines } = fingersOf(skeleton.bones), count = lines.length;
  if (!count) return 0;
  const n = points.length / 3;
  // THE PLACES of his fingers' skin: a point on a seam of his texture layout is there twice, in one place
  const place = new Int32Array(n).fill(-1), at = new Map<string, number>(), members: number[][] = [];
  for (let v = 0; v < n; v++) {
    let has = 0;
    for (let k = 0; k < 4; k++) if (finger[index[v * 4 + k]] >= 0) has += weight[v * 4 + k];
    if (has < 0.02) continue;
    const key = `${points[v * 3].toFixed(5)},${points[v * 3 + 1].toFixed(5)},${points[v * 3 + 2].toFixed(5)}`;
    let p = at.get(key);
    if (p === undefined) { p = members.length; at.set(key, p); members.push([]); }
    members[p].push(v); place[v] = p;
  }
  const beside: Set<number>[] = members.map(() => new Set<number>());
  for (let t = 0; t < triangles.length; t += 3) {
    const a = place[triangles[t]], b = place[triangles[t + 1]], c = place[triangles[t + 2]];
    if (a >= 0 && b >= 0) { beside[a].add(b); beside[b].add(a); }
    if (b >= 0 && c >= 0) { beside[b].add(c); beside[c].add(b); }
    if (c >= 0 && a >= 0) { beside[c].add(a); beside[a].add(c); }
  }
  const near = beside.map((s, p) => { s.delete(p); return [...s]; });
  // WHERE HIS FINGERS' BONES LIE in the space his points are in
  const unbind = bind.clone().invert();
  const heads = lines.map((line) => line.map((i) => new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[i].clone().invert()).applyMatrix4(unbind)));
  const spot = members.map(([v]) => new THREE.Vector3().fromArray(points, v * 3)), bone = new THREE.Line3(), on = new THREE.Vector3();
  const nearestFinger = (p: THREE.Vector3): number => {
    let best = 0, least = Infinity;
    heads.forEach((line, f) => { for (let k = 0; k + 1 < line.length; k++) { const d = bone.set(line[k], line[k + 1]).closestPointToPoint(p, true, on).distanceToSquared(p); if (d < least) { least = d; best = f; } } });
    return best;
  };
  // WHOSE IT IS: the sure ones, then the rest by the shortest way along the skin from one of them
  const whose = new Int8Array(members.length).fill(-1), away = new Float32Array(members.length).fill(Infinity);
  members.forEach(([v], p) => {
    const held = new Float32Array(count);
    for (let k = 0; k < 4; k++) { const f = finger[index[v * 4 + k]]; if (f >= 0) held[f] += weight[v * 4 + k]; }
    const f = held.indexOf(Math.max(...held));
    if (held[f] >= SURE && nearestFinger(spot[p]) === f) { whose[p] = f; away[p] = 0; }
  });
  for (let round = 0, moved = true; moved && round < 80; round++) {
    moved = false;
    for (let p = 0; p < near.length; p++) for (const q of near[p]) {
      const d = away[q] + spot[p].distanceTo(spot[q]);
      if (d < away[p] - 1e-7) { away[p] = d; whose[p] = whose[q]; moved = true; }
    }
  }
  // WHAT IS ANOTHER FINGER'S TAKEN OFF
  let changed = 0;
  const lost: number[] = [];
  for (let p = 0; p < members.length; p++) {
    const own = whose[p];
    if (own < 0) continue;
    for (const v of members[p]) {
      let mine = 0, base = 0;
      for (let k = 0; k < 4; k++) { const b = index[v * 4 + k]; if (finger[b] === own) { mine += weight[v * 4 + k]; if (joint[b] === 0) base += weight[v * 4 + k]; } }
      const web = mine > 0 && base >= mine * 0.5;
      let kept = 0, off = 0;
      for (let k = 0; k < 4; k++) {
        const b = index[v * 4 + k], w = weight[v * 4 + k];
        if (finger[b] >= 0 && finger[b] !== own && !(web && joint[b] === 0)) { off += w; weight[v * 4 + k] = 0; } else kept += w;
      }
      if (off > 1e-4) changed++;
      if (off <= 1e-4) continue;
      if (kept > 0.05 && mine >= OWN_LEAST * (mine + off)) for (let k = 0; k < 4; k++) weight[v * 4 + k] /= kept;
      else lost.push(v);
    }
  }
  // (one that had next to nothing of its own finger: as the points beside it that do, from the edge of such a patch inward)
  const isLost = new Set(lost);
  for (let round = 0; round < 40 && isLost.size; round++) {
    const done: number[] = [];
    for (const v of isLost) {
      const sum = new Map<number, number>();
      for (const q of near[place[v]]) { const u = members[q][0]; if (isLost.has(u)) continue; for (let k = 0; k < 4; k++) { const w = weight[u * 4 + k]; if (w > 0) sum.set(index[u * 4 + k], (sum.get(index[u * 4 + k]) ?? 0) + w); } }
      if (!sum.size) continue;
      const most = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), all = most.reduce((s, m) => s + m[1], 0);
      for (let k = 0; k < 4; k++) { index[v * 4 + k] = most[k]?.[0] ?? most[0][0]; weight[v * 4 + k] = (most[k]?.[1] ?? 0) / all; }
      done.push(v);
    }
    if (!done.length) break;
    for (const v of done) isLost.delete(v);
  }
  return changed;
}
