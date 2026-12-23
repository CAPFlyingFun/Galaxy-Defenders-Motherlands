// ============================================================================
// caveLight.ts -- THE LIGHT AND THE AIR BENEATH THE ISLAND, as one set of numbers every shader down there reads.
//
// The stone (stoneMaterial.ts), the dust (dust.ts) and the enormous tunnel (abyss.ts) are drawn by small shaders of our
// own, not three.js's standard material, for three reasons:
//
//   COST        three.js works out EVERY light of the scene for EVERY pixel of rock, even one turned down to nothing. Here a
//               pixel of rock is lit by at most THREE lights (the flashlight, and two of its place's own) and a faint light
//               from everywhere. Fewer sums a pixel is what a phone feels most: the rock fills the whole screen.
//   LOOK        a real torch's beam has a hot middle, a softer ring round it and a little stray light past its edge; a
//               standard spot light is one flat disc.
//   DUST        grit falling through the beam must know where the beam is.
//
// The THREE lights themselves are still in the scene, for John and the team, whose bodies use three.js's own materials.
// This file keeps the shaders' copies: `CAVE`, a table of shader "uniforms" (numbers a shader reads, the same for every
// pixel). They are SHARED OBJECTS: every material holds the same ones, so writing `CAVE.time.value` once a frame reaches
// them all, and nothing is made while playing.
//
//   Who writes them:  flashlight.ts (the beam and its bounce), underground.ts (the air, the faint light, the clock).
//
// There is only ever one place beneath the island at a time, so one table is enough.
// ============================================================================

import * as THREE from 'three';

export const CAVE = {
  /** Seconds of play (the story's clock), for everything that moves by itself. */
  uTime: { value: 0 },
  /** THE FLASHLIGHT: where the beam starts, the way it points (one long), and its colour times its strength now. */
  uBeamAt: { value: new THREE.Vector3(0, -100, 0) },
  uBeamWay: { value: new THREE.Vector3(0, 0, 1) },
  uBeamColour: { value: new THREE.Color(0, 0, 0) },
  /** ...the cosine of its cone's half angle, and how far it reaches (metres). */
  uBeamCone: { value: new THREE.Vector2(Math.cos(Math.PI / 7), 30) },
  /** ITS BOUNCE: the lit spot of rock throws a little light back round itself. */
  uBounceAt: { value: new THREE.Vector3(0, -100, 0) },
  uBounceColour: { value: new THREE.Color(0, 0, 0) },
  /** THE FAINT LIGHT FROM EVERYWHERE: from above and from below (colour times strength). */
  uSkyLight: { value: new THREE.Color(0, 0, 0) },
  uGroundLight: { value: new THREE.Color(0, 0, 0) },
  /** THE AIR: what the distance fades to, and how thick it is (as three.js's FogExp2 density). */
  uAirColour: { value: new THREE.Color(0, 0, 0) },
  uAirDensity: { value: 0.045 },
  /** Pixels a metre covers at one metre away: what a point (a grain of dust) needs to be the right size on any screen. */
  uPixels: { value: 500 },
};

/** What a shader needs at its top to read the table. */
export const CAVE_GLSL = /* glsl */ `
uniform float uTime;
uniform vec3 uBeamAt, uBeamWay, uBeamColour;
uniform vec2 uBeamCone;
uniform vec3 uBounceAt, uBounceColour;
uniform vec3 uSkyLight, uGroundLight;
uniform vec3 uAirColour;
uniform float uAirDensity;

// how a light fades with distance: one over the distance to the power "decay", down to nothing at "reach" (three.js's own)
float fallOff(float d, float reach, float decay) {
  float k = d / reach; k *= k; k = clamp(1.0 - k * k, 0.0, 1.0);
  return k * k / max(pow(d, decay), 0.01);
}
// THE TORCH'S BEAM at a point: a hot middle, a softer ring round it, its edge, and a little stray light past it
vec3 beamAt(vec3 at, out vec3 toLight) {
  vec3 l = uBeamAt - at;
  float d = length(l);
  toLight = l / max(d, 1e-4);
  float c = dot(-toLight, uBeamWay);
  float k = (c - uBeamCone.x) / (1.0 - uBeamCone.x);                  // 0 at the edge of the cone, 1 in its middle
  float profile = 0.62 * smoothstep(0.0, 0.16, k) + 0.75 * smoothstep(0.5, 1.0, k) + 0.12 * smoothstep(0.0, 0.03, k) * (1.0 - smoothstep(0.03, 0.12, k));
  profile += 0.05 * smoothstep(-2.2, 0.0, k);
  return uBeamColour * (profile * fallOff(d, uBeamCone.y, 1.0));
}
// the air between: how much of what is there still reaches the eye, this far away
float throughAir(float d) { float k = d * uAirDensity; return exp(-k * k); }
`;

const drawn = new THREE.Vector2();

/** Before a mesh of points is drawn (its `onBeforeRender`): how many pixels a metre is on this screen, through this lens. */
export function measureScreen(renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.Camera): void {
  renderer.getDrawingBufferSize(drawn);
  CAVE.uPixels.value = 0.5 * drawn.y * camera.projectionMatrix.elements[5];
}
