// ============================================================================
// dust.ts -- WHAT FALLS AND HANGS IN THE AIR BENEATH THE ISLAND: grit from the roof in a tremor, the cloud a slab throws up as
// it lands, splinters of stone; and the motes that drift through the torch's beam.
//
// EVERY GRAIN IS A POINT, all of them one thing to draw. The phone's graphics chip moves them: a grain is written down once,
// as it is thrown (where from, how fast, when, how long it lasts), and the shader works out where it has got to from the
// clock. So a cloud of hundreds costs the game nothing each frame; only throwing new ones writes anything.
//
//   GRIT     falls as things fall, bright for a moment as it crosses the beam, and is gone where it lands.
//   DUST     a soft puff that slows, spreads and sinks. (Few and big: a big soft point covers much of the screen.)
//   MOTES    always there, drifting; seen only where the beam lights them. They hang in the WORLD, not on the lamp: the beam
//            sweeps across them. (A box of them round the beam that wraps: walking on, those left behind come in ahead.)
//   THE DOT  one more point, at the lens: from far off the torch is a small bright dot, however small the lamp is drawn
//            (Scene 3's last shot pulls back until that is all that is left of him).
// ============================================================================

import * as THREE from 'three';
import { CAVE, CAVE_GLSL, measureScreen } from './caveLight';
import type { PlaceLight } from './stoneMaterial';
import { stoneTiles } from './stoneTiles';

/** How many grains can be in the air at once (the oldest is thrown again when they run out). */
const GRAINS = 900;
/** The biggest a puff is ever drawn, pixels: covering the screen with soft layers is what slows a phone. */
const BIGGEST = 150;

const chance = Math.random;

export class CaveDust {
  readonly points: THREE.Points;
  private readonly from = new THREE.BufferAttribute(new Float32Array(GRAINS * 3), 3);
  /** (how fast it is thrown, and when) */
  private readonly throwAt = new THREE.BufferAttribute(new Float32Array(GRAINS * 4), 4);
  /** (how long it lasts, how big, how thick, what it is: 0 grit, 1 dust) */
  private readonly kind = new THREE.BufferAttribute(new Float32Array(GRAINS * 4), 4);
  private next = 0;
  /** When the last of them is gone (the clock): nothing is drawn after it. */
  private until = 0;
  private readonly material: THREE.ShaderMaterial;

  constructor(room: PlaceLight) {
    const g = new THREE.BufferGeometry();
    (this.throwAt.array as Float32Array).fill(-1e5);
    for (const a of [this.from, this.throwAt, this.kind]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.from); g.setAttribute('thrown', this.throwAt); g.setAttribute('kind', this.kind);
    this.material = new THREE.ShaderMaterial({
      name: 'cave dust', transparent: true, depthWrite: false,
      uniforms: { ...CAVE, uLineColour: room.uLineColour, uLineFrom: room.uLineFrom, uNoise: { value: stoneTiles().ground } },
      vertexShader: /* glsl */ `
        attribute vec4 thrown, kind;
        uniform float uPixels;
        uniform vec3 uLineColour, uLineFrom;
        varying vec4 vLook;
        varying float vSoft;
        ${CAVE_GLSL}
        void main() {
          float age = uTime - thrown.w, k = age / max(kind.x, 0.01);
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vLook = vec4(0.0); vSoft = 0.0;
          if (k >= 0.0 && k < 1.0) {
            vec3 at = position;
            float size = kind.y, thick = kind.z;
            if (kind.w < 0.5) {                      // grit: it falls, and is gone soon after it lands
              at += thrown.xyz * age; at.y -= 4.6 * age * age;
              if (at.y < 0.012) { at.y = 0.012; thick *= 0.35; }
              thick *= 1.0 - smoothstep(0.8, 1.0, k);
            } else {                                 // dust: it slows, spreads, sinks
              at += thrown.xyz * (1.0 - exp(-age * 1.9)) / 1.9; at.y = max(0.05, at.y - 0.05 * age * age * 0.5);
              size *= 0.35 + 1.5 * sqrt(k);
              thick *= smoothstep(0.0, 0.08, k) * (1.0 - k) * (1.0 - k);
              vSoft = 1.0 + fract(position.x * 3.7 + position.z * 1.9);
            }
            vec4 seen = viewMatrix * vec4(at, 1.0);
            gl_Position = projectionMatrix * seen;
            float far = max(0.05, -seen.z), px = size * uPixels / far;
            // (too small to draw: drawn a pixel and a half across, and fainter; too near the eye: not at all)
            thick *= min(1.0, px * px / 2.25) * smoothstep(0.25, 0.9, far);
            gl_PointSize = clamp(px, 1.5, ${BIGGEST.toFixed(1)});
            vec3 l;
            vec3 light = beamAt(at, l) * 1.1 + uSkyLight * 2.2 + uBounceColour * fallOff(distance(uBounceAt, at), 7.0, 1.5);
            light += uLineColour * fallOff(distance(uLineFrom.xz, at.xz), 24.0, 1.4) * 0.8;
            // (a puff in the dark is not a dark puff: it is not seen)
            if (kind.w > 0.5) thick *= clamp(max(light.r, light.b) * 1.6, 0.0, 1.0);
            vLook = vec4(vec3(0.5, 0.455, 0.39) * light * 0.45 * throughAir(far), thick);
          }
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNoise;
        varying vec4 vLook;
        varying float vSoft;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float d = dot(p, p);
          // (a puff is no round ball: its edge is eaten into, each differently)
          float n = texture2D(uNoise, gl_PointCoord * 0.21 + fract(vSoft * 7.31) ).a;
          float puff = smoothstep(0.0, 0.9, (1.0 - d) * (0.35 + 1.3 * n) - 0.12);
          float a = vLook.a * (vSoft > 0.0 ? puff * step(d, 1.0) : smoothstep(1.0, 0.45, d));
          if (a < 0.003) discard;
          gl_FragColor = vec4(vLook.rgb, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.name = 'cave dust';
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.points.onBeforeRender = measureScreen;
  }

  private throwOne(x: number, y: number, z: number, vx: number, vy: number, vz: number, wait: number, life: number, size: number, thick: number, dust: boolean): void {
    const i = this.next;
    this.next = (i + 1) % GRAINS;
    const when = CAVE.uTime.value + wait;
    this.from.setXYZ(i, x, y, z);
    this.throwAt.setXYZW(i, vx, vy, vz, when);
    this.kind.setXYZW(i, life, size, thick, dust ? 1 : 0);
    this.until = Math.max(this.until, when + life);
  }
  private sent(): void { this.from.needsUpdate = this.throwAt.needsUpdate = this.kind.needsUpdate = true; this.points.visible = true; }

  /** GRIT FROM A ROOF: `many` grains over `seconds`, from about `top` metres up, within `wide` of (x, z), and a little fine dust with them. */
  sift(x: number, z: number, top: number, wide: number, seconds: number, many: number): void {
    // (it comes away in a few places, not evenly: threads of it)
    const threads = 5;
    for (let k = 0; k < many; k++) {
      const t = k % threads, a = (t / threads) * 6.28 + 1.3 * t, r = wide * (0.25 + 0.75 * ((t * 0.618) % 1));
      const stray = chance() < 0.3 ? wide : 0.16;
      const px = x + Math.sin(a) * r + (chance() - 0.5) * 2 * stray, pz = z + Math.cos(a) * r + (chance() - 0.5) * 2 * stray;
      const life = Math.sqrt(top / 4.6) + 0.25;
      this.throwOne(px, top - chance() * 0.2, pz, (chance() - 0.5) * 0.3, 0, (chance() - 0.5) * 0.3, chance() * seconds, life, 0.006 + chance() * chance() * 0.022, 0.8, false);
      if (k % 6 === 0) this.throwOne(px, top * (0.45 + 0.5 * chance()), pz, (chance() - 0.5) * 0.2, -0.5, (chance() - 0.5) * 0.2, chance() * seconds, 3 + chance() * 2, 0.55 + chance() * 0.6, 0.14, true);
    }
    this.sent();
  }

  /** SOMETHING HEAVY LANDS at (x, y, z): dust thrown out along the floor, and splinters. `size` metres across. `dirX, dirZ`: mostly that way. */
  burst(x: number, y: number, z: number, size: number, strength = 1, dirX = 0, dirZ = 0): void {
    const puffs = Math.round(34 * strength), bits = Math.round(46 * strength);
    for (let k = 0; k < puffs; k++) {
      const a = chance() * 6.28, v = (1.2 + chance() * 2.6) * (0.6 + size * 0.4);
      this.throwOne(x + Math.sin(a) * size * 0.45, y + 0.05 + chance() * 0.2, z + Math.cos(a) * size * 0.45, Math.sin(a) * v + dirX * v, 0.25 + chance() * 1.3, Math.cos(a) * v + dirZ * v, chance() * 0.08, 2.6 + chance() * 2.6, 0.7 + chance() * 0.9, 0.32, true);
    }
    for (let k = 0; k < bits; k++) {
      const a = chance() * 6.28, v = 1 + chance() * 3.2;
      this.throwOne(x + Math.sin(a) * size * 0.4, y + 0.06, z + Math.cos(a) * size * 0.4, Math.sin(a) * v + dirX, 1 + chance() * 3.2, Math.cos(a) * v + dirZ, 0, 0.9 + chance() * 0.8, 0.014 + chance() * chance() * 0.05, 1, false);
    }
    this.sent();
  }

  /** A slab grinds along a line from (ax, az) to (bx, bz) at height `y`: grit falls from it for `seconds`. */
  grind(ax: number, az: number, bx: number, bz: number, y: number, seconds: number, many: number): void {
    for (let k = 0; k < many; k++) {
      const t = chance();
      this.throwOne(ax + (bx - ax) * t, y, az + (bz - az) * t, (chance() - 0.5) * 0.5, 0, (chance() - 0.5) * 0.5, chance() * seconds, Math.sqrt(Math.max(0.05, y) / 4.6) + 0.25, 0.008 + chance() * chance() * 0.03, 0.9, false);
      if (k % 7 === 0) this.throwOne(ax + (bx - ax) * t, y * chance(), az + (bz - az) * t, (chance() - 0.5) * 0.5, -0.3, (chance() - 0.5) * 0.5, chance() * seconds, 2.5 + chance() * 2, 0.5 + chance() * 0.5, 0.12, true);
    }
    this.sent();
  }

  /** Once a frame: nothing in the air, nothing drawn. (`always`: drawn whatever, while the first picture is made ready.) */
  update(always = false): void { this.points.visible = always || CAVE.uTime.value < this.until; }

  dispose(): void { this.points.geometry.dispose(); this.material.dispose(); this.points.removeFromParent(); }
}

/** The box of motes round the beam: how big (metres), and how many hang in it. */
const BOX = new THREE.Vector3(9, 3.6, 9);
const MOTES = 260;

/** THE MOTES IN THE BEAM, AND THE TORCH AS A FAR DOT: one thing to draw (the last point is the dot). */
export function createMotes(lens: THREE.Vector3): THREE.Points {
  const at = new Float32Array((MOTES + 1) * 3), own = new Float32Array((MOTES + 1) * 2);
  for (let i = 0; i <= MOTES; i++) {
    at[i * 3] = chance() * BOX.x; at[i * 3 + 1] = chance() * BOX.y; at[i * 3 + 2] = chance() * BOX.z;
    own[i * 2] = chance(); own[i * 2 + 1] = i === MOTES ? 1 : 0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('own', new THREE.BufferAttribute(own, 2));
  const material = new THREE.ShaderMaterial({
    name: 'motes', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...CAVE, uLens: { value: lens }, uBox: { value: BOX } },
    vertexShader: /* glsl */ `
      attribute vec2 own;
      uniform float uPixels;
      uniform vec3 uLens, uBox;
      varying vec4 vLook;
      ${CAVE_GLSL}
      void main() {
        vec3 at;
        if (own.y > 0.5) {
          // THE DOT: nothing within 14 m, whole from 34; never less than a few pixels
          vec4 seen = viewMatrix * vec4(uLens, 1.0);
          float far = length(seen.xyz), on = step(0.001, uBeamColour.r);
          gl_Position = projectionMatrix * seen;
          gl_Position.z -= 0.0006 * gl_Position.w;
          gl_PointSize = clamp(0.5 * uPixels / max(far, 0.1), 7.0, 30.0) ;
          vLook = vec4(vec3(1.0, 0.93, 0.8) * 2.2, on * smoothstep(14.0, 34.0, far));
          if (vLook.a < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        vec3 middle = uBeamAt + uBeamWay * uBox.x * 0.42;
        vec3 drift = vec3(sin(uTime * 0.21 + own.x * 40.0) * 0.12, -0.035 * uTime * (0.5 + own.x), cos(uTime * 0.17 + own.x * 60.0) * 0.12);
        at = middle + mod(position + drift - middle + uBox * 0.5, uBox) - uBox * 0.5;
        vec4 seen = viewMatrix * vec4(at, 1.0);
        float far = max(0.05, -seen.z);
        gl_Position = projectionMatrix * seen;
        float px = (0.0035 + 0.0075 * own.x * own.x) * uPixels / far;
        vec3 l;
        vec3 light = beamAt(at, l);
        float seenAs = min(1.0, px * px / 2.6) * smoothstep(0.3, 0.8, far) * step(0.02, at.y);
        // (dust scatters light on: brightest looking into the beam)
        float on2 = 0.6 + 0.9 * pow(clamp(dot(l, normalize(at - cameraPosition)), 0.0, 1.0), 3.0);
        gl_PointSize = clamp(px, 1.6, 9.0);
        vLook = vec4(vec3(1.0, 0.92, 0.78) * min(light, vec3(3.0)) * on2, seenAs * (0.35 + 0.65 * own.x));
        if (light.r < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vLook;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d = dot(p, p), a = max(0.0, 1.0 - d);
        gl_FragColor = vec4(vLook.rgb, vLook.a * a * a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(g, material);
  points.name = 'motes in the beam';
  points.frustumCulled = false;
  points.renderOrder = 6;
  points.onBeforeRender = measureScreen;
  return points;
}
