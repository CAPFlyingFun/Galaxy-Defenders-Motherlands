// ============================================================================
// flashlightProp.ts -- THE FLASHLIGHT HE HOLDS (the prologue: John's light).
//
// Joshua's handoff, 2026-11-23: "Attach a visible flashlight prop to the character's right hand using the appropriate
// rig/bone; maintain sensible grip and wrist orientation. The actual spotlight should originate at the flashlight lens,
// not at the camera or character head."
//
// A REAL FLASHLIGHT, HELD IN HIS FIST (Joshua, 2026-11-28, of the pistol-grip lamp of v0.2.164: "that's not how you hold
// a flashlight 🔦 haha… I thought in BE, it actually holds it in the hands 🙌 with grip… we already have holding a
// railing and pole, so holding a flashlight is no problem"). A tube light, as expedition torches are: a long body
// 3.7 cm across that his fist closes round, a knurled grip, a rubber tail cap with its button, and a wider head with a
// steel bezel and the lens. His hand holds it as it holds a bar or a pole (heroine/fast/fastHeroine.ts `holdLight`,
// fingerTouch.ts): the tube laid in his palm, each finger closed round it until it touches, by his own measured finger
// pads (handPads.ts); the lens out past his index finger, the head just ahead of his fist.
//
// ITS OWN SPACE: +Z along the tube toward the lens; its origin on the tube's axis where his fist holds it (the middle of
// the grip). Metres. `grip` says which part of the tube his fingers close round (the heroine lays a round bar there for
// them); `lens` where the beam starts.
//
// Four materials in one mesh (four draws): an expedition YELLOW body (a dark one was lost against the passage's rock,
// pictured), black rubber (the tail cap, the grip's knurled bands), a steel bezel round the lens, and the lens itself,
// which glows warm while the light is on (the beam's own colour) and is dark glass while it is off.
//
// DROPPED (`rollTo`, Scene 3: "The flashlight rolls to a stop on the floor and lights a solid wall of stone"): it falls from
// where his hand had it, lens first, bounces twice, each time lower, and rolls: its head is wider than its tail, so it rolls
// round in a curve, the beam sweeping the room with it, past where it is going and back, and settles there. Every part of it is
// worked out from the clock, not simulated, so it always ends exactly where the story wants it.
// ============================================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Its sizes, metres. GAME TUNING (a hand torch: 21.5 cm tail to lens, 3.7 cm across, a 5.6 cm head). */
export const TORCH = {
  /** The body: a tube from just in front of the tail cap to the head. */
  radius: 0.0185,
  bodyFrom: -0.093,
  bodyTo: 0.058,
  /** The tail cap (rubber) behind the body, its button at the very back. */
  tailFrom: -0.105,
  /** The head flares out from the body to the bezel; the lens sits just inside the bezel. */
  headRadius: 0.028,
  headTo: 0.098,
  bezelTo: 0.11,
  /** The knurled rubber bands round the grip (where his fingers are), along it. */
  bands: [-0.062, -0.037, -0.012, 0.013] as readonly number[],
  bandWidth: 0.008,
} as const;

/**
 * The part of the tube his fist closes round: its axis from `from` to `to` (its own z), and how thick it is. And the
 * WHOLE torch's outline, tail to lens, as [z, radius] pairs along it (`outline`): his fingers and thumb are kept off all
 * of it (the wider head too: his thumb along the top would otherwise run into the head's flare).
 */
export interface TorchGrip {
  readonly radius: number;
  readonly from: number;
  readonly to: number;
  readonly outline: readonly (readonly [number, number])[];
}

/**
 * THE FALL AND THE ROLL, seconds (of the whole time given: they are scaled to it) and metres. It falls, bounces so high for so
 * long, then only rolls; the beam swings `swing` past its place and back; it turns over `turns` times as it goes. GAME TUNING.
 */
const DROP = { fall: 0.46, bounces: [[0.3, 0.11], [0.17, 0.035], [0.09, 0.01]], roll: 0.95, swing: 1.15, turns: 2.6, nose: 1.0 } as const;

/** The lens's glow while the light is on, and its dark glass while it is off. */
const LENS_LIT = 0xfff4de;
const LENS_OFF = 0x2c3038;

export interface FlashlightProp {
  /** Add this to his hand (FastHeroine `holdLight`): its matrix is set there. */
  readonly object: THREE.Mesh;
  /** The middle of the lens, in its own space: where the beam starts. */
  readonly lens: THREE.Vector3;
  /** Where his fist closes round it (also kept on `object.userData.grip`, for the heroine). */
  readonly grip: TorchGrip;
  /** Light the lens (on) or show it as dark glass (off). */
  setLit(on: boolean): void;
  /** Out of his hand: it falls from where it is and rolls to a stop at `to`, its lens turned that way; resolves there. */
  rollTo(scene: THREE.Object3D, to: { readonly x: number; readonly z: number; readonly yaw: number }, seconds: number): Promise<void>;
  /** Once a frame while it is out of his hand. */
  update(dt: number): void;
  dispose(): void;
}

export function createFlashlightProp(): FlashlightProp {
  const t = TORCH;
  // (a tube along +Z: three's cylinders stand along Y, so each is turned onto its side)
  const along = (rBack: number, rFront: number, from: number, to: number, sides = 20) =>
    new THREE.CylinderGeometry(rFront, rBack, to - from, sides).rotateX(Math.PI / 2).translate(0, 0, (from + to) / 2);
  // The yellow body and its head flaring out to the bezel.
  const body = along(t.radius, t.radius, t.bodyFrom, t.bodyTo);
  const head = along(t.radius, t.headRadius, t.bodyTo, t.headTo);
  // The rubber: the tail cap and its button, and thin knurled bands round the grip, a hair proud of the body.
  const tail = along(t.radius * 1.06, t.radius * 1.06, t.tailFrom, t.bodyFrom);
  const button = along(t.radius * 0.55, t.radius * 0.55, t.tailFrom - 0.004, t.tailFrom);
  const bands = t.bands.map((z) => along(t.radius * 1.025, t.radius * 1.025, z - t.bandWidth / 2, z + t.bandWidth / 2));
  const rubber = mergeGeometries([tail, button, ...bands]);
  // The bezel: a short steel ring at the front of the head.
  const bezel = along(t.headRadius, t.headRadius * 1.03, t.headTo, t.bezelTo);
  // The lens: a disc just inside the bezel, facing ahead.
  const lensAt = t.bezelTo - 0.002;
  const lensDisc = new THREE.CircleGeometry(t.headRadius * 0.86, 24).translate(0, 0, lensAt);
  const shell = mergeGeometries([body, head]);
  const geometry = mergeGeometries([shell, rubber, bezel, lensDisc], true);
  for (const part of [body, head, tail, button, ...bands, rubber, bezel, lensDisc, shell]) part.dispose();

  const materials = [
    new THREE.MeshStandardMaterial({ color: 0xe0a21c, roughness: 0.5, metalness: 0.1 }),
    new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.85, metalness: 0 }),
    new THREE.MeshStandardMaterial({ color: 0xa7adb6, roughness: 0.3, metalness: 0.85 }),
    // (a plain colour, unlit by the scene: it IS the light)
    new THREE.MeshBasicMaterial({ color: LENS_OFF }),
  ];
  const object = new THREE.Mesh(geometry, materials);
  object.name = 'flashlight-prop';
  object.matrixAutoUpdate = false;
  // (his hand moves it every frame and it is small: testing it against the camera's view costs more than drawing it)
  object.frustumCulled = false;
  // (no shadow of its own: the prologue's only shadows are the passage's, and a torch this small would only flicker)
  object.castShadow = false;
  // (his fist closes round the body, behind the head and in front of the tail cap)
  const grip: TorchGrip = {
    radius: t.radius, from: t.bodyFrom, to: t.bodyTo - 0.004,
    outline: [[t.tailFrom - 0.004, t.radius * 1.06], [t.bodyFrom, t.radius * 1.06], [t.bodyTo, t.radius], [t.headTo, t.headRadius], [t.bezelTo, t.headRadius * 1.03]],
  };
  object.userData.grip = grip;
  const lensMaterial = materials[3] as THREE.MeshBasicMaterial;
  let lit = false;
  let rolling: { t: number; seconds: number; from: THREE.Vector3; fromTurn: THREE.Quaternion; to: { x: number; z: number; yaw: number }; yaw0: number; done: () => void } | null = null;
  // (lying: its head's rim and its tail cap both on the floor, so its lens looks up a hair)
  const rimR = t.headRadius * 1.03, tailR = t.radius * 1.06, lies = Math.asin((rimR - tailR) / (t.bezelTo - t.tailFrom));
  /** How high its middle is with its lowest point on the floor, its nose tipped up by `nose` (radians). */
  const height = (nose: number): number => Math.max(rimR - t.bezelTo * Math.sin(nose), tailR - t.tailFrom * Math.sin(nose));
  const at = new THREE.Vector3(), turn = new THREE.Quaternion(), way = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1);
  const ease = (k: number): number => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
  /** Where it is `seconds` of its own time into the drop (its own time: DROP's), and the way it lies. */
  const lay = (r: NonNullable<typeof rolling>): void => {
    const whole = DROP.fall + DROP.bounces.reduce((s, b) => s + b[0], 0) + DROP.roll, now = Math.min(1, r.t / r.seconds) * whole, k = now / whole;
    // (how high over the floor: the fall, then each bounce, a smaller hop)
    const start = r.from.y - height(lies);
    let hop = 0, from: number = DROP.fall;
    if (now < DROP.fall) hop = start * (1 - (now / DROP.fall) ** 2);
    else for (const [long, high] of DROP.bounces) { const b = (now - from) / long; if (b >= 0 && b < 1) hop = high * 4 * b * (1 - b); from += long; }
    // (its nose drops as it falls, kicks up at each bounce, lies down)
    const calm = ease((now - DROP.fall) / 0.75), nose = now < DROP.fall ? -DROP.nose * ease(now / DROP.fall) : lies * calm - (1 - calm) * (DROP.nose * 0.75 - 6 * hop);
    // (along: quick at first, slowing to a stop; round: swinging past its place and back)
    const along = 1 - (1 - k) ** 2.3, swing = Math.sin(k * Math.PI * 2.2) * (1 - k) ** 1.4 * DROP.swing;
    const yaw = r.to.yaw + r.yaw0 * (1 - ease(k / 0.8)) + swing;
    way.set(-nose, yaw, (1 - k) ** 2 * DROP.turns * Math.PI * 2);
    turn.setFromEuler(way);
    if (now < DROP.fall) turn.slerpQuaternions(r.fromTurn, turn, ease(now / (DROP.fall * 0.8)));
    at.set(r.from.x + (r.to.x - r.from.x) * along, height(nose) + hop, r.from.z + (r.to.z - r.from.z) * along);
    object.matrix.compose(at, turn, one);
    object.updateMatrixWorld(true);
  };

  return {
    object,
    lens: new THREE.Vector3(0, 0, lensAt + 0.004),
    grip,
    setLit(on: boolean): void {
      if (on === lit) return;
      lit = on;
      lensMaterial.color.setHex(on ? LENS_LIT : LENS_OFF);
    },
    rollTo(scene, to, seconds): Promise<void> {
      rolling?.done();
      // (from where it was last drawn: his hand has let go of it already, so its own matrix is still the hand's)
      const from = new THREE.Vector3(), fromTurn = new THREE.Quaternion();
      object.matrixWorld.decompose(from, fromTurn, one);
      one.set(1, 1, 1);
      scene.add(object);
      const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(fromTurn), apart = Math.atan2(ahead.x, ahead.z) - to.yaw;
      const r = { t: 0, seconds: Math.max(0.3, seconds), from, fromTurn, to: { x: to.x, z: to.z, yaw: to.yaw }, yaw0: Math.atan2(Math.sin(apart), Math.cos(apart)), done: () => undefined as void };
      rolling = r;
      lay(r);
      return new Promise((done) => { r.done = done; });
    },
    update(dt): void {
      if (!rolling) return;
      const r = rolling;
      r.t += dt;
      lay(r);
      if (r.t >= r.seconds) { rolling = null; r.done(); }
    },
    dispose(): void {
      object.removeFromParent();
      geometry.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
