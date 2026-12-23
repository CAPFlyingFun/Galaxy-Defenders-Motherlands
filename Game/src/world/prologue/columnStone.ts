// ============================================================================
// columnStone.ts -- THE COLUMN IN THE MIDDLE OF THE CHAMBER: dark, polished stone with blue light moving under its surface.
//
// The heart of the picture, so it has a shader of its own. The light is not painted ON the stone but seen IN it: for each
// pixel the shader works out where the eye's line would have got to a few centimetres, and again a hand's depth, under the
// surface, and looks up the light there. Walking round it, the deep light slides against the shallow, as in thick ice.
//
// THE LIGHT ITSELF is two sheets of slow noise sliding up past each other; where the two happen to be equal a thread shines.
// So the threads branch, meet and part for ever without repeating, and nothing is animated but the clock. Broad pulses run up
// through them, quicker as the structure's energy rises.
// ============================================================================

import * as THREE from 'three';
import { CAVE, CAVE_GLSL } from './caveLight';
import type { PlaceLight } from './stoneMaterial';
import { StonePile, look } from './stoneKit';
import { stoneTiles } from './stoneTiles';

/** Its foot, its top, and how wide it is at each (metres, across its corners). */
export const COLUMN = { foot: 0.25, top: 6.45, wideFoot: 1.16, wideTop: 0.94 } as const;

/** Half its width, to the middle of a face, at a height. */
export function columnFace(y: number): number {
  const t = (y - COLUMN.foot) / (COLUMN.top - COLUMN.foot);
  return (COLUMN.wideFoot + (COLUMN.wideTop - COLUMN.wideFoot) * t) * Math.cos(Math.PI / 8);
}

export class ColumnStone {
  readonly mesh: THREE.Mesh;
  /** How strongly it glows, how far its light has flowed (metres up), how quick its pulses. */
  private readonly life = { value: new THREE.Vector3(0.4, 0, 0) };
  private readonly material: THREE.ShaderMaterial;

  /** `x, z` its middle, `turn` the way one of its faces looks. */
  constructor(x: number, z: number, turn: number, light: PlaceLight) {
    const pile = new StonePile(), dark = look([0.032, 0.036, 0.043], 0.5);
    // (eight faces, their corners taken off; two rings cut round it, over and under the symbols, one near the top)
    const cuts = [0.98, 2.4, 5.4], heights = [COLUMN.foot, 0.6, ...cuts.flatMap((c) => [c - 0.05, c - 0.03, c + 0.03, c + 0.05]), 3.4, 4.4, 5.9, COLUMN.top].sort((a, b) => a - b);
    pile.sheet(16, heights.length - 1, (i, j, out, uv) => {
      const y = heights[j], face = columnFace(y) - (cuts.some((c) => Math.abs(c - y) < 0.04) ? 0.045 : 0), k = Math.floor(i / 2), side = i % 2 ? 1 : -1;
      const a = turn + (k * Math.PI) / 4, half = face * Math.tan(Math.PI / 8) - 0.035;
      out.set(x + Math.sin(a) * face + Math.cos(a) * half * side, y, z + Math.cos(a) * face - Math.sin(a) * half * side);
      uv.set(k * 0.86 + side * half, y);
    }, dark, { wrap: true });
    this.material = new THREE.ShaderMaterial({
      name: 'column', uniforms: { ...CAVE, ...light, uStone: { value: stoneTiles().wall }, uLife: this.life },
      vertexShader: /* glsl */ `
        attribute vec4 tint;
        varying vec3 vAt, vFacing;
        varying vec2 vUv2;
        varying vec3 vTone;
        void main() {
          vec4 at = modelMatrix * vec4(position, 1.0);
          vAt = at.xyz; vFacing = mat3(modelMatrix) * normal; vUv2 = uv; vTone = tint.rgb;
          gl_Position = projectionMatrix * viewMatrix * at;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uStone;
        uniform vec3 uSecondAt, uSecondWay, uSecondColour, uLife;
        uniform vec4 uSecondShape;
        varying vec3 vAt, vFacing, vTone;
        varying vec2 vUv2;
        ${CAVE_GLSL}
        // the threads of light at a place in the stone: where two sliding sheets of noise are equal
        float threads(vec2 p, float thin, float speed) {
          float a = texture2D(uStone, p * vec2(0.21, 0.105) + vec2(0.0, -uLife.y * 0.03 * speed)).a;
          float b = texture2D(uStone, p * vec2(0.29, 0.145) + vec2(0.37, 0.5 - uLife.y * 0.052 * speed)).a;
          // (across the room a thread is thinner than a pixel: drawn a pixel wide and fainter, or it would glitter)
          float d = a - b, wide = fwidth(d);
          return (1.0 - smoothstep(0.0, thin + wide, abs(d))) * thin / (thin + 0.6 * wide);
        }
        void main() {
          vec3 n = normalize(vFacing), toEye = cameraPosition - vAt;
          float far = length(toEye);
          vec3 eye = toEye / far;
          vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), n)), up = cross(n, side);
          vec3 in3 = vec3(dot(eye, side), dot(eye, up), max(0.22, dot(eye, n)));
          vec2 slide = -in3.xy / in3.z;
          // ---- the light in it, at three depths
          float pulse = 0.5 + 0.5 * sin(vAt.y * 1.5 - uLife.y * 1.5 + 0.7 * sin(vUv2.x * 2.0));
          float quick = pow(0.5 + 0.5 * sin(vAt.y * 0.9 - uLife.y * 2.6), 6.0) * uLife.z;
          vec2 p1 = vUv2 + slide * 0.035, p2 = vUv2 + slide * 0.16, p3 = vUv2 + slide * 0.34;
          float near = threads(p1, 0.034, 1.0), mid = threads(p2 * 0.8 + 3.1, 0.06, 0.7), deep = threads(p3 * 0.55 + 7.7, 0.2, 0.45);
          float amount = near * (0.25 + 1.3 * pulse + 1.4 * quick) + mid * (0.12 + 0.5 * pulse) + deep * (0.05 + 0.13 * pulse) + 0.02;
          vec3 light0 = mix(vec3(0.03, 0.2, 1.0), vec3(0.42, 0.85, 1.0), clamp(near * (0.35 + pulse * 0.6), 0.0, 1.0)) * amount;
          // (seen through the skin of the stone: less at a slant, and grain in it)
          vec4 grain = texture2D(uStone, vUv2 * 0.9);
          light0 *= (0.4 + 0.6 * in3.z) * (0.62 + 0.55 * grain.a) * smoothstep(0.25, 0.9, vAt.y) * uLife.x;
          // ---- the skin: dark, polished, a little out of true
          n = normalize(n + side * (grain.x - 0.5) * 0.16 + up * (grain.y - 0.5) * 0.16);
          float a2 = 0.02;
          vec3 lit = mix(uGroundLight, uSkyLight, 0.5 + 0.5 * n.y), shine = vec3(0.0), l, light;
          #define SHINE(L, C) { vec3 h = normalize(L + eye); float nh = clamp(dot(n, h), 0.0, 1.0), lh = clamp(dot(L, h), 0.0, 1.0); float d = nh * nh * (a2 - 1.0) + 1.0; shine += C * (a2 / max(1e-5, d * d * max(0.1, lh * lh) * 3.5)); }
          light = beamAt(vAt, l) * clamp(dot(n, l), 0.0, 1.0);
          lit += light; SHINE(l, light)
          vec3 to = uSecondAt - vAt; float d2 = length(to); l = to / d2;
          light = uSecondColour * (smoothstep(uSecondShape.x, uSecondShape.y, dot(-l, uSecondWay)) * fallOff(d2, uSecondShape.z, uSecondShape.w) * clamp(dot(n, l), 0.0, 1.0));
          lit += light; SHINE(l, light)
          float edge = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 4.0);
          vec3 result = (vTone * (0.6 + 0.8 * grain.a) * lit + 0.05 * shine + edge * 0.12 * lit) * 0.3183099 + light0;
          result = mix(uAirColour, result, throughAir(far));
          gl_FragColor = vec4(result, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(pile.build(), this.material);
    this.mesh.name = 'chamber column';
  }

  /** Once a frame: `glow` how strongly it shines, `energy` 0..1 how quick it is. */
  update(dt: number, glow: number, energy: number): void {
    this.life.value.set(glow, this.life.value.y + dt * (0.55 + 1.9 * energy), 0.25 + energy);
  }

  dispose(): void { this.mesh.geometry.dispose(); this.material.dispose(); }
}
