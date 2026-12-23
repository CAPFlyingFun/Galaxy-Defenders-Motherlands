// ============================================================================
// hqMug.ts -- THE MUG OF COFFEE MARY TAKES AND PUTS DOWN AGAIN (A.R.C.H. headquarters, Scene 4).
//
// `makeMug` is the prop itself, made in code to the same pattern as the house's cups and food (world/home/homeProps.ts):
// its own frame (+Y its rim, -Z the side toward whoever holds it), where a hand goes round it, and the spot that goes to
// lips. So whatever holds things for the story can hold it (contracts.ts `StoryPlayer.hold('mug')`).
//
// `CounterMug` is the one in the scene: it stands under the coffee machine, steams, is taken, and stands on the counter
// where she puts it down.
//
// HER HAND ROUND IT: `steady` (called by the belt's rack step, which is given her body each frame) brings her right hand to
// the mug where it stands, her palm and fingers already as they will hold it, and from then on the mug rides her hand
// wherever the chapter asks it to be. NEVER TWO MUGS: if the story's own hold has put a mug in that hand
// (`StoryPlayer.hold('mug')` in story/storyHold.ts names it 'mug'), that one is the one seen, and this only leaves the
// counter while it is held.
// ============================================================================
import * as THREE from 'three';
import type { HeroineHands } from '../../core/contracts';
import type { Prop } from '../home/homeProps';
import { Steam } from './hqAir';
import { cupOutline } from './hqFurniture';

const RADIUS = 0.042, TALL = 0.096;
/** How far round the mug from her side her palm lies (radians): her palm on its right, a little on its far side. */
const PALM_ROUND = 0.55;
/** How softly her hand follows where it is asked to bring the mug (seconds for about two thirds of the way). */
const EASE = 0.3;

/** THE MUG: off-white, teal inside and round its foot, coffee in it. One mesh, about 560 triangles. */
export function makeMug(): Prop {
  const parts: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, colour: (x: number, y: number, z: number, facing: number) => number): void => {
    const flat = g.index ? g.toNonIndexed() : g, p = flat.getAttribute('position'), n = flat.getAttribute('normal'), c = new Float32Array(p.count * 3), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) { t.set(colour(p.getX(i), p.getY(i), p.getZ(i), p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i))); c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b; }
    flat.setAttribute('color', new THREE.BufferAttribute(c, 3)); flat.deleteAttribute('uv');
    parts.push(flat);
  };
  const outline = cupOutline(RADIUS, TALL).map(([r, y]) => new THREE.Vector2(r, y));
  // (a band of teal low round it: two more rings in its outline, so the band has its own edges)
  outline.splice(4, 0, new THREE.Vector2(RADIUS * 0.965, TALL * 0.42), new THREE.Vector2(RADIUS * 0.966, TALL * 0.421));
  paint(new THREE.LatheGeometry(outline, 28), (_x, y, _z, facing) => (facing < 0 && y > TALL * 0.15 ? 0x2a8d92 : y <= TALL * 0.4205 && facing >= 0 ? 0x1f8f96 : 0xf3efe6));
  const curve = new THREE.CatmullRomCurve3([[0.038, 0.078], [0.062, 0.077], [0.071, 0.052], [0.06, 0.026], [0.036, 0.022]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  paint(new THREE.TubeGeometry(curve, 12, 0.0058, 7), () => 0xf3efe6);
  paint(new THREE.CircleGeometry(RADIUS * 0.9, 20).rotateX(-Math.PI / 2).translate(0, TALL * 0.8, 0), () => 0x2b170d);
  const count = parts.reduce((k, g) => k + g.getAttribute('position').count, 0), whole = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const all = new Float32Array(count * 3);
    let o = 0;
    for (const g of parts) { all.set(g.getAttribute(name).array as Float32Array, o); o += g.getAttribute(name).array.length; }
    whole.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  for (const g of parts) g.dispose();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 });
  const mesh = new THREE.Mesh(whole, material);
  mesh.castShadow = mesh.receiveShadow = true;
  const object = new THREE.Group();
  object.name = 'prop mug';
  object.add(mesh);
  return {
    id: 'mug', object, use: 'sip',
    grip: { at: new THREE.Vector3(0, TALL * 0.5, 0), axis: new THREE.Vector3(0, 1, 0), radius: RADIUS, shape: { kind: 'cylinder', a: [0, 0, 0], b: [0, TALL, 0], radius: RADIUS } },
    bite: new THREE.Vector3(0, TALL, -RADIUS), tilt: [14, 40], wide: 0.07,
    eaten: () => undefined,
    dispose: () => { whole.dispose(); material.dispose(); },
  };
}

/** What `steady` needs of her body. */
interface Holder { readonly hands?: HeroineHands }

export class CounterMug {
  readonly prop = makeMug();
  readonly steam: Steam;
  /** Where it stands when nobody has it: a spot on the counter (its foot), and the way its handle points. */
  private readonly rest = new THREE.Vector3();
  private restTurn = 0;
  /** In somebody's hand: it is not drawn on the counter. */
  taken = false;
  /** Where the chapter has asked her right hand to bring the mug's middle, or null: her hand is her own. */
  asked: (() => THREE.Vector3) | null = null;
  /** The way she faces (the chapter says how to ask). */
  facing: () => number = () => 0;
  private readonly home: THREE.Object3D;
  private inHand = false;
  private driven = false;
  private cool = 0;
  // (kept, so nothing is made each frame)
  private readonly at = new THREE.Vector3();
  private readonly now = new THREE.Vector3();
  private readonly palmTo = new THREE.Vector3();
  private readonly wrap = new THREE.Vector3();
  private readonly pose = new THREE.Matrix4();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(parent: THREE.Object3D, time: { value: number }) {
    this.home = parent;
    this.steam = new Steam(time);
    this.steam.mesh.position.y = TALL * 0.84;
    this.prop.object.add(this.steam.mesh);
    parent.add(this.prop.object);
  }

  /** Stand it here, its foot on this spot. */
  stand(at: THREE.Vector3, turn: number): void { this.rest.copy(at); this.restTurn = turn; this.taken = false; this.putBack(); }
  /** The middle of it where it stands (where a hand goes to take it). */
  middle(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.rest).add(this.prop.grip.at); }

  private putBack(): void {
    const o = this.prop.object;
    this.home.add(o);
    o.matrixAutoUpdate = true;
    o.position.copy(this.rest); o.rotation.set(0, this.restTurn, 0); o.scale.set(1, 1, 1);
    this.inHand = false;
  }

  /** Once a frame: it cools, slowly. */
  update(dt: number): void { this.cool += dt; this.steam.heat = 0.25 + 0.75 * Math.exp(-this.cool / 90); this.steam.update(); }

  /** HER HAND ROUND IT (see the top of this file), after the story's own hand calls and before she is posed. */
  steady(dt: number, body: Holder): void {
    const hands = body.hands;
    if (!hands) return;
    if (hands.handBone('right').children.some((o) => o.name === 'mug')) { this.prop.object.visible = !this.taken; this.driven = false; return; }
    this.prop.object.visible = true;
    if (!this.asked) { if (this.driven) { this.driven = false; hands.hold('right', null); hands.wrapThumb?.('right', false); } if (!this.taken && this.inHand) this.putBack(); return; }
    const to = this.asked(), k = this.driven ? 1 - Math.exp(-Math.max(0, dt) / EASE) : 1;
    this.at.lerp(to, k);
    // (her palm on its right side, a little round its far side; her fingers on round it)
    const yaw = this.facing(), s = Math.sin(yaw), c = Math.cos(yaw), a = Math.cos(PALM_ROUND), b = Math.sin(PALM_ROUND);
    this.palmTo.set(c * a - s * b, 0, -s * a - c * b);
    this.wrap.set(s * a + c * b, 0, c * a - s * b);
    hands.gripPose('right', this.at, this.up, this.palmTo, this.wrap, RADIUS, this.pose);
    if (this.driven) hands.moveReach('right', this.pose); else hands.reach('right', this.pose, undefined, true);
    this.driven = true;
    if (this.taken && !this.inHand) {
      // (into her hand as it stands: upright, its handle out to her left)
      this.m.compose(this.at.clone().sub(this.prop.grip.at), this.q.setFromAxisAngle(this.up, yaw), this.one);
      const o = this.prop.object;
      o.matrixAutoUpdate = false;
      o.matrix.copy(this.pose).invert().multiply(this.m);
      hands.handBone('right').add(o);
      o.updateMatrixWorld(true);
      this.inHand = true;
    } else if (!this.taken && this.inHand) this.putBack();
    // (what her fingers close on: the mug where it is this frame)
    const e = this.prop.object.matrixWorld.elements, w = this.now;
    if (this.inHand) w.set(e[12], e[13], e[14]).add(this.prop.grip.at); else w.copy(this.at);
    hands.hold('right', { kind: 'cylinder', a: [w.x, w.y - TALL / 2, w.z], b: [w.x, w.y + TALL / 2, w.z], radius: RADIUS }, this.inHand);
    hands.wrapThumb?.('right', this.inHand);
  }

  dispose(): void { this.steam.dispose(); this.prop.object.removeFromParent(); this.prop.dispose(); }
}
