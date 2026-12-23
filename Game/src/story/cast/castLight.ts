// ============================================================================
// castLight.ts -- A LIGHTER BODY FOR FAR OFF: fewer triangles over the same points, once, as a character loads.
//
// Three people and John in one picture of the chamber are over the picture's budget if each is drawn in full, and from the
// doorway each is a few centimetres tall. So a mesh's list of triangles is kept twice in one buffer, the full one and a
// light one after it, and which stretch is drawn is chosen by how far the camera is (`lit`): nothing is made while playing.
//
//   THE BODY   lightened by the "meshoptimizer" library's simplifier (as the game does John: heroine/fast/detailWorker.ts).
//   THE HAIR   is cards, and a card cannot be made simpler: every other one is left out, the biggest always kept.
// ============================================================================
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

/** GAME TUNING: the share of its triangles a far body keeps, how far its shape may move for that (a share of its size); a far head of hair's share. */
const BODY = { share: 0.3, error: 0.02 } as const;
const HAIR_SHARE = 0.5;

/** One mesh's two lists: call it with true for the light one. */
export type Lighten = (light: boolean) => void;

function twoLists(geometry: THREE.BufferGeometry, light: ArrayLike<number>): Lighten {
  const full = geometry.index!.array, both = new Uint16Array(full.length + light.length);
  both.set(full); both.set(light, full.length);
  geometry.setIndex(new THREE.BufferAttribute(both, 1));
  const lit: Lighten = (on) => geometry.setDrawRange(on ? full.length : 0, on ? light.length : full.length);
  lit(false);
  return lit;
}

/** The body, simplified. */
export async function lightBody(geometry: THREE.BufferGeometry): Promise<Lighten> {
  await MeshoptSimplifier.ready;
  const index = Uint32Array.from(geometry.index!.array), target = Math.floor((index.length / 3) * BODY.share) * 3;
  const [light] = MeshoptSimplifier.simplify(index, geometry.getAttribute('position').array as Float32Array, 3, target, BODY.error, []);
  return twoLists(geometry, light);
}

/** The hair, its smaller cards every other one. */
export function lightHair(geometry: THREE.BufferGeometry): Lighten {
  const index = geometry.index!.array, count = geometry.getAttribute('position').count;
  // WHICH CARD each point is on: points joined by a triangle are one card
  const card = Int32Array.from({ length: count }, (_, i) => i);
  const of = (i: number): number => { while (card[i] !== i) { card[i] = card[card[i]]; i = card[i]; } return i; };
  for (let i = 0; i < index.length; i += 3) { const a = of(index[i]); card[of(index[i + 1])] = a; card[of(index[i + 2])] = a; }
  const cards = new Map<number, number[]>();
  for (let i = 0; i < index.length; i += 3) { const c = of(index[i]), list = cards.get(c) ?? []; list.push(index[i], index[i + 1], index[i + 2]); cards.set(c, list); }
  // (the biggest first, so the cap over the skull is always there; then every so many of the rest)
  const sorted = [...cards.values()].sort((a, b) => b.length - a.length), light: number[] = [];
  let owed = 1;
  for (const list of sorted) { owed += HAIR_SHARE; if (owed >= 1) { owed -= 1; light.push(...list); } }
  return twoLists(geometry, light);
}
