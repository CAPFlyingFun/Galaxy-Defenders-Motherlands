// ============================================================================
// hungBelt.ts -- HER OWN BELT, HOLSTERS, GUNS AND POUCHES, HUNG UP ON A WALL.
//
// Joshua (2026-12-23), of Mary at A.R.C.H. headquarters: "Let's remove the guns and belt and could add like on a hanging
// rack similar to the house". At the house the belt lies coiled on the nightstand (homeLife.ts); here it HANGS OPEN over
// two pegs, as a gun belt does on a rack, so all of it can be seen: her back's middle in the middle, the buckle at one
// end, a holster with its gun hanging each side, the clip pouches between.
//
// NOTHING NEW IS MODELLED: it is what she wears, laid out another way, whatever the outfit.
//   * THE BELT AND BUCKLE: the belt's own points (beltGear.ts `layout` says where on the belt each is), moved from round
//     her to along a line on the wall: a gentle sag between the pegs, its two ends falling over them.
//   * EACH HOLSTER AND ITS GUN, moved as one solid piece: barrel straight down, its back to the wall, its drop strap up to
//     the belt. The thigh straps, loops in the air without her, are pressed flat behind the holster.
//   * THE POUCHES AND THEIR CLIPS, each a solid piece on the belt where it is worn.
// The copies share her gear's own colours and materials, so an outfit colour picked in Settings changes both at once.
//
// The rack's frame: x along the wall, y up, z out from it into the room; the belt's middle at the frame's origin.
// ============================================================================
import * as THREE from 'three';
import type { Hand, HeroineHands } from '../core/contracts';
import type { BeltGear } from '../heroine/fast/beltGear';
import { BELT } from '../heroine/fast/beltGear';

/** GAME TUNING (metres, radians). */
export const HANG = Object.freeze({
  /** Each peg's place along the belt from its middle (just outside the holsters), and its thickness (radius). */
  peg: 0.3, pegRadius: 0.009,
  /** The belt's slope as it comes up to a peg (its sag between them), and as its end falls away past it. */
  slopeIn: 0.15, slopeOut: -1.25,
  /** How much of the belt it turns over the peg in. */
  turn: 0.13,
  /** The belt's back off the board, a holster's back off it, and how flat the thigh straps are pressed (1: as worn). */
  beltOff: 0.012, holsterOff: 0.006, strapFlat: 0.05,
});

const smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** The line the hung belt lies along: its place and slope at `s` metres from its middle (positive toward +x). */
export function hangLine(s: number, out: { x: number; y: number; slope: number }): void {
  const step = 0.004, side = Math.sign(s) || 1, end = Math.abs(s);
  const slopeAt = (d: number): number => (d < HANG.peg - 0.02 ? HANG.slopeIn * (d / HANG.peg) : HANG.slopeIn + (HANG.slopeOut - HANG.slopeIn) * smooth((d - HANG.peg + 0.02) / HANG.turn));
  let x = 0, y = 0;
  for (let d = 0; d < end; d += step) {
    const h = Math.min(step, end - d), a = slopeAt(d + h / 2);
    x += Math.cos(a) * h; y += Math.sin(a) * h;
  }
  out.x = x * side; out.y = y; out.slope = slopeAt(end) * side;
}

export interface HungBelt {
  readonly group: THREE.Group;
  /** Its own copies let go of (what it shares with her gear stays hers). */
  dispose(): void;
}

/**
 * Her gear as she wears it now (standing, everything on), hung up. Made once: shown or hidden after that.
 */
export function hangBelt(gear: BeltGear, hands: HeroineHands): HungBelt {
  const group = new THREE.Group();
  group.name = 'belt on the rack';
  const mine: { dispose(): void }[] = [];
  const belt = gear.meshes[0] as THREE.SkinnedMesh;
  const { around: N, rows, belt: beltEntries, leg } = gear.layout;
  // (her whole skeleton where it is now: a body just made, or just moved, has not been drawn there yet)
  belt.updateWorldMatrix(true, false);
  let whole: THREE.Object3D = belt;
  while (whole.parent && !(whole.parent as THREE.Scene).isScene) whole = whole.parent;
  whole.updateMatrixWorld(true);
  belt.skeleton.update();
  const at = new THREE.Vector3(), v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  /** A point of the belt's mesh as she stands now (world, metres). */
  const worn = (i: number, out: THREE.Vector3): THREE.Vector3 => belt.getVertexPosition(i, out).applyMatrix4(belt.matrixWorld);

  // ---- ALONG THE BELT: where each of its places round her comes, measured from her back's middle -----------------------
  // (its first points are its outer face's top edge, then its bottom edge, place by place)
  const middle = Array.from({ length: N }, (_, k) => worn(k, new THREE.Vector3()).add(worn(N + k, v)).multiplyScalar(0.5));
  // (opened just past the buckle, so the buckle is whole, at one end: its widest is 4 places each side of straight ahead)
  const cut = N - 4;
  const order = (k: number): number => (k - cut + N) % N;
  const along = new Float32Array(N);
  for (let o = 1; o < N; o++) along[(cut + o) % N] = along[(cut + o - 1) % N] + middle[(cut + o) % N].distanceTo(middle[(cut + o - 1) % N]);
  const back = along[N / 2];
  for (let k = 0; k < N; k++) along[k] -= back;
  /** The belt's place nearest a point of her (seen from above). */
  const nearest = (p: THREE.Vector3): number => {
    let best = 0, d = Infinity;
    middle.forEach((m, k) => { const q = (m.x - p.x) ** 2 + (m.z - p.z) ** 2; if (q < d) { d = q; best = k; } });
    return best;
  };
  const line = { x: 0, y: 0, slope: 0 };
  /** A place on the wall: `s` along the belt, `h` over its middle line, `z` out from the board. */
  const onWall = (s: number, h: number, z: number, out: THREE.Vector3): THREE.Vector3 => {
    hangLine(s, line);
    return out.set(line.x - Math.sin(line.slope) * h, line.y + Math.cos(line.slope) * h, z);
  };

  // ---- THE BELT AND ITS BUCKLE, and room for the leg straps, which are in the same mesh --------------------------------
  const source = belt.geometry, count = source.getAttribute('position').count;
  const place = new Float32Array(count * 3);
  for (let i = 0; i < rows.length / 3; i++) onWall(along[rows[i * 3]], (0.5 - rows[i * 3 + 1]) * BELT.width, HANG.beltOff + rows[i * 3 + 2], at).toArray(place, i * 3);
  const from = source.getIndex()!, index: number[] = [];
  for (let t = 0; t < beltEntries; t += 3) {
    const tri = [from.getX(t), from.getX(t + 1), from.getX(t + 2)], o = tri.map((i) => order(rows[i * 3]));
    if (Math.max(...o) - Math.min(...o) <= 1) index.push(...tri);   // (not across the cut)
  }

  // ---- EACH HOLSTER AND ITS GUN, one solid piece: barrel down, the top of its slide toward the belt's end --------------
  const G = new THREE.Matrix4(), T = new THREE.Matrix4(), A = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), size = new THREE.Vector3(), turn = new THREE.Quaternion();
  (['left', 'right'] as const).forEach((hand: Hand, h) => {
    const mesh = gear.meshes[1 + h] as THREE.Mesh, holster = hands.holster(hand);
    if (!mesh.visible || !holster) return;   // (an outfit with no holster on this side)
    mesh.updateWorldMatrix(true, false);
    holster.bone.updateWorldMatrix(true, false);
    G.multiplyMatrices(holster.bone.matrixWorld, holster.seat).decompose(at, turn, size);
    G.compose(at, turn, one).invert();
    const box = new THREE.Box3().setFromObject(mesh), centre = box.getCenter(new THREE.Vector3());
    const s = along[nearest(centre)], side = Math.sign(s) || 1;
    // (the gun's own axes on the wall: its slide's top out along the belt, its barrel down, so its grip points inward)
    T.makeBasis(new THREE.Vector3(0, 0, -side), new THREE.Vector3(side, 0, 0), new THREE.Vector3(0, -1, 0));
    A.multiplyMatrices(T, G);
    // where that puts the holster and the straps, then moved: under its place on the belt, its back on the board, the
    // drop strap's top behind the belt
    const pos = mesh.geometry.getAttribute('position'), held = new THREE.Box3();
    for (let i = 0; i < pos.count; i++) held.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(A));
    const straps = new Set<number>();
    for (let t = leg[hand][0]; t < leg[hand][1]; t++) straps.add(from.getX(t));
    let top = held.max.y, deep = Infinity;
    for (const i of straps) { worn(i, v).applyMatrix4(A); top = Math.max(top, v.y); deep = Math.min(deep, v.z); }
    onWall(s, 0, 0, at);
    const move = new THREE.Vector3(at.x - (held.min.x + held.max.x) / 2, at.y - top, HANG.holsterOff - held.min.z);
    A.premultiply(new THREE.Matrix4().makeTranslation(move));
    for (const i of straps) {
      worn(i, v).applyMatrix4(A);
      v.z = 0.001 + (v.z - move.z - deep) * HANG.strapFlat;   // (pressed flat against the board)
      v.toArray(place, i * 3);
    }
    for (let t = leg[hand][0]; t < leg[hand][1]; t++) index.push(from.getX(t));
    const copy = new THREE.Mesh(mesh.geometry, mesh.material);
    copy.matrixAutoUpdate = false;
    copy.matrix.multiplyMatrices(A, mesh.matrixWorld);
    copy.castShadow = true;
    group.add(copy);
    // (her gun, if it is in there: its place in the holster, whatever its own matrix says while it is put away)
    const gun = hands.gun(hand);
    if (gun.parent === holster.bone) {
      gun.updateWorldMatrix(true, false);
      const gunCopy = gun.clone(true);
      gunCopy.traverse((o) => { o.visible = true; });
      gunCopy.matrixAutoUpdate = false;
      gunCopy.matrix.multiplyMatrices(A, gun.matrixWorld);
      group.add(gunCopy);
    }
  });

  const flat = new THREE.BufferGeometry();
  flat.setAttribute('position', new THREE.BufferAttribute(place, 3));
  flat.setAttribute('color', source.getAttribute('color'));   // (hers: a new outfit colour reaches this one too)
  flat.setIndex(index);
  flat.computeVertexNormals();
  const cloth = (Array.isArray(belt.material) ? belt.material[0] : belt.material).clone();
  cloth.visible = true;
  const strap = new THREE.Mesh(flat, cloth);
  strap.castShadow = true;
  group.add(strap);
  mine.push(flat, cloth);

  // ---- THE POUCHES AND THE CLIPS IN THEM, each where it is on the belt --------------------------------------------------
  const pouchMesh = gear.meshes[3] as THREE.Mesh, clipMesh = gear.meshes[4] as THREE.InstancedMesh;
  if (pouchMesh.visible) {
    pouchMesh.updateWorldMatrix(true, false);
    const pos = pouchMesh.geometry.getAttribute('position'), each = pos.count / gear.pouches;
    const spots = new Float32Array(pos.count * 3);
    const clips = new THREE.InstancedMesh(clipMesh.geometry, clipMesh.material, gear.pouches);
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
    for (let p = 0; p < gear.pouches; p++) {
      // (a clip stands upside down in its pouch, its x out from her: that frame, hers, laid on the belt on the wall)
      gear.pouchClip(p, G).decompose(at, turn, size);
      const k = nearest(at);
      const rise = v.copy(at).sub(middle[k]).dot(UP), out = v.dot(X.set(1, 0, 0).applyQuaternion(turn));
      G.compose(at, turn, one).invert();
      hangLine(along[k], line);
      const slope = line.slope;
      T.makeBasis(Z, Y.set(Math.sin(slope), -Math.cos(slope), 0), X.set(Math.cos(slope), Math.sin(slope), 0));
      T.setPosition(onWall(along[k], rise, HANG.beltOff + BELT.standOff + BELT.thick + out, at));
      A.multiplyMatrices(T, G);
      for (let i = p * each; i < (p + 1) * each; i++) v.fromBufferAttribute(pos, i).applyMatrix4(pouchMesh.matrixWorld).applyMatrix4(A).toArray(spots, i * 3);
      gear.pouchClip(p, G);
      clips.setMatrixAt(p, gear.pouchState(p) === 'full' ? T.multiplyMatrices(A, G) : T.makeScale(0, 0, 0));
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(spots, 3));
    shape.setAttribute('color', pouchMesh.geometry.getAttribute('color'));
    shape.setIndex(pouchMesh.geometry.getIndex());
    shape.computeVertexNormals();
    const pouches = new THREE.Mesh(shape, pouchMesh.material);
    pouches.castShadow = true;
    group.add(pouches, clips);
    mine.push(shape, clips);
  }
  return { group, dispose: () => { group.removeFromParent(); for (const d of mine) d.dispose(); } };
}
