// ============================================================================
// flashlight.ts -- JOHN'S FLASHLIGHT (the prologue's only real light).
//
// Joshua's opening demo, Draft 1, Scene 1: "Black screen. Water drips somewhere in the darkness. A radio crackles...
// A flashlight flickers on. Ancient passageways stretch ahead." The scene is built to "introduce movement,
// flashlight, and inspect/scan controls", so the player has a 🔦 LIGHT button to switch it off and on again.
//
// DONE THE WAY BEYOND EXTINCTION DOES SARAH'S FLASHLIGHT IN THE LAB'S POWER OUTAGE (Joshua, 2026-11-22: "Check Beyond
// Extinction to see how that agent did the flashing beam during the power outage in the lab"; its
// src/scenes/PrologueCafeteriaScene.ts, `buildFlashlight`, `grabFlashlight`, and the cone in `update`):
//
//   ONE SPOT LIGHT, made at the start and always "visible", only its strength 0 while it is off. (BE: a light hidden
//                 and then shown makes every material's shader be built again, "a multi-second hitch on mobile"; one
//                 counted from the start never does.)
//   NO SHADOWS from it. (My first try started the beam at his eyes AND cast shadows: his own head shadowed everything
//                 it lit, and the passage stayed black. BE's casts none, which is also one less picture to draw a frame.)
//   FROM THE LENS OF THE LIGHT IN HIS HAND (Joshua's handoff, 2026-11-23: "The actual spotlight should originate at the
//                 flashlight lens, not at the camera or character head. Aim it toward the camera/look target so
//                 first-person exploration remains intuitive"; flashlightProp.ts, FastHeroine `holdLight`): the beam
//                 starts at the lens and points at the spot HIS EYES LOOK AT (the rock where the line from his eyes
//                 meets it, at most AIM_AHEAD on), and his right arm points the lamp at that same spot. First person
//                 his eyes are the camera, so the spot under the crosshair is lit, as before; third person it is
//                 where he looks (not the camera: from the side views the camera looks across him).
//                 (v0.2.153-163: from the camera in first person and his head in third, Beyond Extinction's way.)
//   A LENS IN THE ROCK: his hand can reach into a wall; a light inside the rock lights nothing in the passage (no rock
//                 face faces it). So the beam starts no further out along the line from his eyes to the lens than the
//                 rock lets it, a few centimetres short of it.
//   BE'S BEAM:    a warm white (0xfff4de), a cone of pi/7 with a soft edge (penumbra 0.35), and a gentle fall-off
//                 (decay 1, not the physical 2), so it carries down the passage. And BE's tone mapping (ACES filmic,
//                 exposure 1.15: main.ts, the prologue only), which keeps a bright beam from going flat white.
//
// CLOSE TO THE ROCK IT DIMS (like an eye, or a camera's exposure, adjusting): with that gentle fall-off a wall a couple
// of metres away was still a white disc at any strength that lit the passage further on (pictured at 20, 30 and 45).
// So its strength follows how far the beam goes before it meets rock (tunnel.ts `rayLength`): full from NEAR_FULL
// metres away (looking down the passage, where its light falls along the walls), less and less nearer, in step with
// the distance, so rock it meets square on, near or far, is lit about as brightly as the walls down the passage;
// eased so it never jumps.
//
// ...AND CLOSE TO A FACE: somebody standing in the beam counts as rock does, however far off the wall behind them is
// (`people`): lit as brightly as a wall at that distance, a face kept its shape; at the wall's strength it burnt flat white
// (Theo and Lena, talked to with the torch on them).
//
// THE SPILL: a faint warm light hanging over him, as the beam's light bouncing back off the rock (BE keeps a dim
// coloured wash in its lab for the same reason: the room is never pure black). It goes off with the beam.
//
// THE STONE'S OWN LIGHT (2026-12-23): the rock is drawn by our own shader (stoneMaterial.ts), which reads the beam from a
// table (caveLight.ts `CAVE`), written here once a frame: a hot middle, a softer ring, a little stray light past its edge,
// and ITS BOUNCE, the lit spot throwing a little warm light back on the rock round it. The spot light and the spill in the
// scene are for John and the team, whose bodies use three.js's own materials.
//
// THE BEAM IN THE AIR: a very faint cone (seen from outside it: third person, the shots), the motes that drift through it,
// and, from far off, the torch as one small bright dot (dust.ts `createMotes`).
//
// It can FLICKER (coming on at the start, or when the passage shakes): a pattern of on and off moments.
// ============================================================================

import * as THREE from 'three';
import { CAVE, CAVE_GLSL } from './caveLight';
import { createMotes } from './dust';

/** The beam: BE's colour, cone, soft edge and gentle fall-off; its strength for metres. GAME TUNING. */
const BEAM = { colour: 0xfff4de, strength: 30, reach: 30, cone: Math.PI / 7, softEdge: 0.35, falloff: 1 } as const;
/** From this far from the rock the beam is at full strength (metres); nearer, it dims in step, down to DIM_MOST. */
const NEAR_FULL = 25;
const DIM_MOST = 0.05;
/** How quickly it follows (seconds, about two thirds of the way). */
const DIM_SECONDS = 0.18;
/** How far ahead the beam is aimed at most (metres, along where he looks: BE's 16 units, in metres), and at least (so
 *  rock right in front of him does not swing his arm in to his chest). */
const AIM_AHEAD = 16;
const AIM_NEAREST = 1.5;
/** A lens inside the rock: the beam starts this far short of the rock, metres, on the line from his eyes to the lens. */
const LENS_CLEAR = 0.05;
/** The spill's strength, and how far it reaches (metres). It hangs behind him and above, toward the camera, so his
 *  back is not black in third person. */
const SPILL = 1.6;
const SPILL_REACH = 4.5;
const SPILL_COLOUR = 0xffd9b0;
/** The bounce: the share of the beam the lit rock throws back, its colour (warm: off brown rock), how far off the rock it hangs, and the furthest ahead of the lens. */
const BOUNCE = { share: 1.3, colour: new THREE.Color(1, 0.86, 0.7), off: 0.7, ahead: 2.4 } as const;
/** The beam in the air: how long the cone is drawn at most (metres), and how bright. */
const CONE = { long: 9, strength: 0.034 } as const;

export class Flashlight {
  /** On, as the player last set it (a flicker plays over this). */
  on = false;
  readonly beam: THREE.SpotLight;
  private readonly spill: THREE.PointLight;
  /** A flicker running: moments (seconds from its start) at which the light swaps between off and on. */
  private flickerAt: number[] = [];
  private flickerTime = 0;
  private flickerLit = false;
  /** The beam seen in the air, and the motes in it (with the far dot at the lens). */
  private readonly cone: THREE.Mesh;
  private readonly motes: THREE.Points;
  private readonly lensAt = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly toLens = new THREE.Vector3();
  /** Where he looks (world): the spot the beam points at and his arm points the lamp at (`aimAt`). */
  readonly spot = new THREE.Vector3();
  /** Everyone who may stand in the beam (their heads and chests, world), asked once a frame (the stage's). */
  people: ((each: (at: THREE.Vector3) => void) => void) | null = null;
  /** How much of its strength it has now, for the rock's nearness (1 far, less close; eased). */
  private nearness = 1;
  /** The spill lent to something else (`lendSpill`): where that is, asked each frame, and how strong. */
  private lent: { readonly at: () => THREE.Vector3; readonly strength: number } | null = null;

  constructor(parent: THREE.Object3D) {
    // (made "visible" with strength 0: BE's way, so turning it on never rebuilds a shader; and no shadows)
    this.beam = new THREE.SpotLight(BEAM.colour, 0, BEAM.reach, BEAM.cone, BEAM.softEdge, BEAM.falloff);
    this.beam.castShadow = false;
    this.beam.name = 'flashlight';
    parent.add(this.beam, this.beam.target);
    this.spill = new THREE.PointLight(SPILL_COLOUR, 0, SPILL_REACH, 2);
    parent.add(this.spill);
    this.cone = beamInAir();
    this.motes = createMotes(this.lensAt);
    parent.add(this.cone, this.motes);
    CAVE.uBeamCone.value.set(Math.cos(BEAM.cone), BEAM.reach);
  }

  /** Turn it on or off (the LIGHT button), with a click of a flicker when it comes on. */
  set(on: boolean): void {
    this.on = on;
    this.flickerAt = on ? [0.04, 0.09, 0.15] : [];
    this.flickerTime = 0;
    this.flickerLit = false;
    if (!on) this.show(false);
  }

  /**
   * A flicker (the start of the scene, the passage shaking): it starts lit or dark (`startLit`), and swaps at each of
   * the `moments` (seconds from now); after the last it is as the player set it.
   */
  flicker(moments: number[], startLit: boolean): void {
    this.flickerAt = moments.slice();
    this.flickerTime = 0;
    this.flickerLit = startLit;
  }

  /**
   * THE SPILL LENT OUT: while it is, this small light is at `at()` (asked every frame), in that colour and strength, whether
   * the torch is on or not (the scanner's amber on his face). null: his torch's own again. The light itself stays, only its
   * numbers change, so nothing is built again.
   */
  lendSpill(at: (() => THREE.Vector3) | null, colour = 0xffb347, strength = 1.2): void {
    this.lent = at ? { at, strength } : null;
    this.spill.color.setHex(at ? colour : SPILL_COLOUR);
  }

  /** Lit this moment (on, or lit in a flicker): the lens on the prop glows while it is. */
  get lit(): boolean { return this.beam.intensity > 0; }

  /**
   * THE SPOT HE LOOKS AT (`spot`): along `look` (the way his eyes look) from `eye`, where it meets the rock, between
   * AIM_NEAREST and AIM_AHEAD on. The game gives it to his arm (`lightAt`) before his body is posed, and to `update`.
   */
  aimAt(eye: THREE.Vector3, look: THREE.Vector3, rockAt: (from: THREE.Vector3, dir: THREE.Vector3, most: number) => number): THREE.Vector3 {
    this.dir.copy(look).normalize();
    const far = Math.max(AIM_NEAREST, Math.min(AIM_AHEAD, rockAt(eye, this.dir, AIM_AHEAD)));
    return this.spot.copy(eye).addScaledVector(this.dir, far);
  }

  /**
   * Once a frame, after the camera is placed and he is posed: the beam from the LENS (`lens`, world) toward the spot
   * he looks at (`aimAt`, worked out this frame from `eye` and `look`). `look` is the way his eyes look (the camera's
   * way in first person). `rockAt` says how far a line from a point goes before it meets rock (tunnel.ts `rayLength`).
   */
  update(dt: number, lens: THREE.Vector3, eye: THREE.Vector3, look: THREE.Vector3, rockAt: (from: THREE.Vector3, dir: THREE.Vector3, most: number) => number): void {
    // the flicker: each moment passed swaps it; when they are all past it is as the player set it
    if (this.flickerAt.length) {
      this.flickerTime += dt;
      while (this.flickerAt.length && this.flickerTime >= this.flickerAt[0]) { this.flickerAt.shift(); this.flickerLit = !this.flickerLit; }
      this.show(this.flickerAt.length ? this.flickerLit : this.on);
    } else this.show(this.on);
    this.aimAt(eye, look, rockAt);
    // (from the lens; or, with the lens in the rock, from just short of the rock on the line from his eyes to the lens)
    this.toLens.copy(lens).sub(eye);
    const reach = this.toLens.length();
    if (reach > 1e-4) {
      this.toLens.multiplyScalar(1 / reach);
      const free = rockAt(eye, this.toLens, reach);
      this.beam.position.copy(eye).addScaledVector(this.toLens, free < reach ? Math.max(0, free - LENS_CLEAR) : reach);
    } else this.beam.position.copy(eye);
    this.beam.target.position.copy(this.spot);
    this.beam.target.updateMatrixWorld();
    this.dir.copy(this.spot).sub(this.beam.position).normalize();
    // (dimmer close to the rock, eased)
    let near = rockAt(this.beam.position, this.dir, NEAR_FULL);
    this.people?.((at) => {
      // (all of it inside the beam's ring, none past its edge, so nobody walking through makes it jump)
      const away = this.toLens.copy(at).sub(this.beam.position).length(), turned = Math.acos(Math.min(1, this.toLens.dot(this.dir) / Math.max(0.01, away)));
      const within = 1 - THREE.MathUtils.smoothstep(turned, BEAM.cone * 0.55, BEAM.cone * 1.05);
      near = Math.min(near, NEAR_FULL + (away - NEAR_FULL) * within);
    });
    const want = Math.min(1, DIM_MOST + near / NEAR_FULL);
    this.nearness += (want - this.nearness) * (1 - Math.exp(-dt / DIM_SECONDS));
    this.tellStone(lens);
    if (this.lent) { this.spill.position.copy(this.lent.at()); this.spill.intensity = this.lent.strength; }
    else this.spill.position.set(eye.x - look.x * 0.9, eye.y + 0.35, eye.z - look.z * 0.9);
  }

  /** The stone's copy of the beam, its bounce off the rock, and the beam in the air. */
  private tellStone(lens: THREE.Vector3): void {
    const power = this.beam.intensity, far = this.beam.position.distanceTo(this.spot);
    CAVE.uBeamAt.value.copy(this.beam.position);
    CAVE.uBeamWay.value.copy(this.dir);
    CAVE.uBeamColour.value.copy(this.beam.color).multiplyScalar(power);
    // (off the rock he points it at; down a long passage, off the floor and walls it grazes a few steps ahead of him)
    CAVE.uBounceAt.value.copy(this.beam.position).addScaledVector(this.dir, Math.min(far - Math.min(BOUNCE.off, far * 0.5), BOUNCE.ahead));
    CAVE.uBounceColour.value.copy(BOUNCE.colour).multiplyScalar((power * BOUNCE.share) / Math.max(1, far));
    this.lensAt.copy(lens);
    // (the cone from the lens, as far as the rock)
    const long = Math.min(CONE.long, far);
    this.cone.visible = power > 0;
    this.cone.position.copy(this.beam.position);
    this.cone.quaternion.setFromUnitVectors(AHEAD, this.dir);
    this.cone.scale.set(Math.tan(BEAM.cone) * long, Math.tan(BEAM.cone) * long, long);
  }

  private show(lit: boolean): void {
    this.beam.intensity = lit ? BEAM.strength * this.nearness : 0;
    this.spill.intensity = lit ? SPILL : 0;
  }

  dispose(): void {
    this.beam.removeFromParent();
    this.beam.target.removeFromParent();
    this.spill.removeFromParent();
    for (const o of [this.cone, this.motes]) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    CAVE.uBeamColour.value.setRGB(0, 0, 0);
    CAVE.uBounceColour.value.setRGB(0, 0, 0);
    this.beam.dispose();
    this.spill.dispose();
  }
}

const AHEAD = new THREE.Vector3(0, 0, 1);

/**
 * THE BEAM IN THE AIR: a cone one metre long and one across at its end, along +Z from its point, drawn as light added on:
 * fading along it and toward its outline (where the eye looks through least of it). Only its outside is drawn: with the eye
 * in the beam there is nothing (first person).
 */
function beamInAir(): THREE.Mesh {
  // (not quite a point at the lens: a point has no way out from its middle line, and would come out as a dark hole)
  const g = new THREE.CylinderGeometry(0.004, 1, 1, 28, 6, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    name: 'beam in the air', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...CAVE, uStrength: { value: CONE.strength } },
    vertexShader: /* glsl */ `
      varying vec3 vAt, vOut;
      varying float vAlong;
      uniform vec3 uBeamWay;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        vAt = at.xyz; vAlong = position.z;
        // (square to the cone's side: out from its middle line, leaning back toward its point)
        vOut = normalize(mat3(modelMatrix) * vec3(position.xy / max(0.001, length(position.xy)), 0.0)) * 0.901 - uBeamWay * 0.434;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vAt, vOut;
      varying float vAlong;
      uniform float uStrength;
      ${CAVE_GLSL}
      void main() {
        float through = abs(dot(normalize(vOut), normalize(cameraPosition - vAt)));
        // (with the eye near the lamp, in first person, it would be a grey smear across the corner of the picture: not there)
        float a = through * through * pow(1.0 - vAlong, 1.6) * smoothstep(0.0, 0.05, vAlong) * smoothstep(0.9, 2.2, distance(cameraPosition, uBeamAt));
        gl_FragColor = vec4(min(uBeamColour, vec3(9.0)) * a * uStrength * throughAir(distance(cameraPosition, vAt)), 1.0);
      }`,
  });
  const cone = new THREE.Mesh(g, material);
  cone.name = 'beam in the air';
  cone.renderOrder = 4;
  cone.frustumCulled = false;
  return cone;
}
