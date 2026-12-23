// ============================================================================
// hqMaterial.ts -- HOW THE OFFICE IS DRAWN (A.R.C.H. headquarters, Scene 4): one shader for the room and one for its floor.
//
// It is three.js's plainest lit material (MeshLambertMaterial), so the scene's own sun and Mary's shadow fall on it as on
// anything else, with four things of its own:
//
//   THE SUN THROUGH THE WINDOWS  for every pixel the way to the sun is followed to the window wall and it is seen whether it
//                                goes through glass (hqRoom.ts `hqWindow`): long bars of light with sharp edges near the
//                                windows and soft ones far from them, at no size of any picture. What furniture keeps off is
//                                read from one small picture (hqLight.ts `sunShadows`).
//   THE SOFT LIGHT               worked out once at every point, and for the floor in a picture (hqLight.ts).
//   SHINE                        a shiny thing shows the row of bright windows where they really are, mirrored: on the
//                                floor's boards, a desk's edge, the coffee machine. Worked out, not a picture.
//   NOTHING BURNT OUT            the brightest light is bent over gently to white instead of being cut off flat.
//
// `dim` (0..1) takes the room down round a face lit by a screen (the last shot of the scene); `feet` darkens the floor a
// little under whoever stands on it, so nobody floats.
// ============================================================================
import * as THREE from 'three';
import { LIGHT_SCALE } from './hqBuild';
import { HQ_WINDOW_GLSL, ROOM, SUN, SUN_LIGHT, SUN_SOFT } from './hqRoom';

export const FEET = 3;

/** What every part of the room's drawing shares. */
export interface HqUniforms {
  readonly hqSunShadows: { value: THREE.Texture | null };
  readonly hqFloorLight: { value: THREE.Texture | null };
  readonly hqTime: { value: number };
  /** how much of the room's light is left: 1 all of it */
  readonly hqLit: { value: number };
  /** where people stand (x, z) and how much each darkens the floor under them */
  readonly hqFeet: { value: THREE.Vector3[] };
}
export const hqUniforms = (): HqUniforms => ({
  hqSunShadows: { value: null }, hqFloorLight: { value: null }, hqTime: { value: 0 }, hqLit: { value: 1 },
  hqFeet: { value: Array.from({ length: FEET }, () => new THREE.Vector3(0, 0, 0)) },
});

const n = (v: number): string => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const SUN_WAY = `vec3(${SUN.x.toFixed(5)}, ${SUN.y.toFixed(5)}, ${SUN.z.toFixed(5)})`;

/** The brightest light bent over gently: up to 0.5 as it is, then easing toward a white that is never quite reached. */
export const HQ_ROLL_GLSL = `vec3 hqRoll(vec3 c) { vec3 over = max(c - 0.5, 0.0); return min(c, 0.5) + 0.46 * (1.0 - exp(-over / 0.46)); }`;

const VERTEX_HEAD = `
varying vec3 vHqAt; varying vec3 vHqUp; varying vec3 vHqSoft; varying vec3 vHqKind;
#ifndef HQ_FLOOR
attribute vec3 hqSoft; attribute vec3 hqKind;
#endif
`;
const VERTEX_BODY = `
vHqAt = (modelMatrix * vec4(position, 1.0)).xyz; vHqUp = normalize(mat3(modelMatrix) * normal);
#ifdef HQ_FLOOR
vHqSoft = vec3(0.0); vHqKind = vec3(0.6, 0.0, 0.0);
#else
vHqSoft = hqSoft; vHqKind = hqKind;
#endif
`;

const FRAGMENT_HEAD = `
#define HQ_SUN_MORE ${(SUN_LIGHT.strength / SUN_LIGHT.onPeople).toFixed(3)}
varying vec3 vHqAt; varying vec3 vHqUp; varying vec3 vHqSoft; varying vec3 vHqKind;
uniform sampler2D hqSunShadows; uniform sampler2D hqFloorLight; uniform float hqTime; uniform float hqLit; uniform vec3 hqFeet[${FEET}];
${HQ_WINDOW_GLSL}
${HQ_ROLL_GLSL}
// THE SUN AT THIS SPOT, 0..1: through the glass, past the furniture, through the trees outside (a slow stir of leaves)
float hqSunAt(vec3 at, vec3 up) {
  // (what is turned away from it has none: most of the room, and nothing more to work out there)
  if (dot(up, ${SUN_WAY}) <= 0.0 && vHqKind.z < 0.5) return 0.0;
  float sun = hqWindow(at + up * 0.004, ${SUN_WAY}, ${n(SUN_SOFT)});
  if (sun <= 0.001) return 0.0;
  vec2 across = vec2((at.x - ${n(ROOM.west)}) / ${n(ROOM.east - ROOM.west)}, (at.z - ${n(ROOM.south)}) / ${n(ROOM.north - ROOM.south)});
  if (up.y > 0.5) {
    vec4 off = texture2D(hqSunShadows, across);
    sun *= 1.0 - (at.y < 0.06 ? off.r : abs(at.y - 0.745) < 0.03 ? off.g : abs(at.y - 0.925) < 0.03 ? off.b : 0.0);
  } else if (up.z > 0.7 && at.z < ${n(ROOM.south + 0.12)}) sun *= 1.0 - texture2D(hqSunShadows, vec2(across.x, at.y / ${n(ROOM.ceiling)})).a;
  float t = (${n(ROOM.east)} - at.x) / ${SUN.x.toFixed(5)};
  vec2 w = vec2(at.z + ${SUN.z.toFixed(5)} * t, at.y + ${SUN.y.toFixed(5)} * t);
  float leaves = sin(w.x * 5.1 + 1.7 * sin(w.y * 3.3 + hqTime * 0.22)) * sin(w.y * 6.7 + w.x * 1.9);
  return sun * (0.86 + 0.14 * smoothstep(-0.35, 0.25, leaves));
}
`;

/** THE SHADER'S CHANGES, laid on three.js's own (as every material of the game's that needs one is). */
function patch(shader: THREE.WebGLProgramParametersWithUniforms, uniforms: HqUniforms): void {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_BODY}`);
  const lights = THREE.ShaderChunk.lights_fragment_begin
    // (the scene's sun, let in only where it comes through a window; it lies so low that a floor would hardly show it, and
    //  an eye used to the room would see it bright: what faces up takes more of it)
    .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color *= hqSun * HQ_SUN_MORE * mix(1.0, 1.55, smoothstep(0.6, 1.0, vHqUp.y));');
  shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader
    .replace('#include <lights_fragment_begin>', `
      vec3 hqUp = normalize(vHqUp);
      vec3 hqSee = normalize(cameraPosition - vHqAt);
      float hqSun = hqSunAt(vHqAt, hqUp);
      ${lights}
      #ifdef HQ_FLOOR
        vec3 hqSoftNow = texture2D(hqFloorLight, vec2((vHqAt.x - ${n(ROOM.west)}) / ${n(ROOM.east - ROOM.west)}, (vHqAt.z - ${n(ROOM.south)}) / ${n(ROOM.north - ROOM.south)})).rgb;
        float hqUnder = 1.0;
        for (int k = 0; k < ${FEET}; k++) hqUnder *= 1.0 - hqFeet[k].z * smoothstep(0.42, 0.06, distance(vHqAt.xz, hqFeet[k].xy));
        hqSoftNow *= sqrt(hqUnder);
      #else
        vec3 hqSoftNow = vHqSoft;
      #endif
      hqSoftNow *= hqSoftNow * ${n(LIGHT_SCALE)};
      irradiance = hqSoftNow;`)
    .replace('#include <opaque_fragment>', `
      // A LEAF LETS THE SUN THROUGH: lit from behind it glows, yellower
      #if NUM_DIR_LIGHTS > 0
        outgoingLight += vHqKind.z * diffuseColor.rgb * vec3(1.25, 1.2, 0.5) * directionalLights[0].color * HQ_SUN_MORE * hqSun * max(0.0, dot(-hqUp, ${SUN_WAY}) * 0.5 + 0.18) * 0.45;
      #endif
      // SHINE: the windows, and the sun itself, mirrored; more at a glancing look; a metal in its own colour
      {
        float gloss = vHqKind.x * HQ_GLOSS;
        vec3 way = reflect(-hqSee, hqUp);
        float graze = pow(1.0 - clamp(dot(hqSee, hqUp), 0.0, 1.0), 5.0);
        vec3 back = mix(vec3(0.035 + 0.75 * graze * gloss), diffuseColor.rgb * (0.65 + 0.35 * graze), vHqKind.y);
        float soft = mix(0.75, 0.03, gloss);
        float seen = gloss > 0.03 ? hqGlow(vHqAt + hqUp * 0.02, way, soft) : 0.0;
        vec3 sky = mix(vec3(1.25, 1.3, 1.25), vec3(1.5, 1.65, 1.85), smoothstep(-0.05, 0.25, way.y));
        vec3 round = hqSoftNow * (0.16 + 0.1 * way.y);
        outgoingLight += back * (sky * seen * gloss + round * mix(gloss, 1.6, vHqKind.y));
        #if NUM_DIR_LIGHTS > 0
          float glint = hqSun > 0.01 ? pow(max(dot(way, ${SUN_WAY}), 0.0), mix(24.0, 420.0, gloss)) : 0.0;
          outgoingLight += back * directionalLights[0].color * HQ_SUN_MORE * hqSun * glint * mix(0.5, 3.5, gloss) * gloss;
        #endif
      }
      outgoingLight = hqRoll(outgoingLight * hqLit);
      #include <opaque_fragment>`)
    // (its picture's fourth number is a board's own shine, not see-through)
    .replace('void main() {', 'float HQ_GLOSS = 1.0;\nvoid main() {')
    .replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef HQ_FLOOR\n HQ_GLOSS = diffuseColor.a; diffuseColor.a = 1.0;\n#endif');
}

/** The room and everything in it: colours at its points, one sheet of pictures. */
export function roomMaterial(uniforms: HqUniforms, sheet: THREE.Texture): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map: sheet, vertexColors: true });
  m.onBeforeCompile = (shader) => patch(shader, uniforms);
  m.customProgramCacheKey = () => 'hq room';
  return m;
}
/** Its floor: boards, and the soft light from a picture. */
export function floorMaterial(uniforms: HqUniforms, boards: THREE.Texture): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map: boards });
  m.defines = { ...(m.defines ?? {}), HQ_FLOOR: '' };
  m.onBeforeCompile = (shader) => patch(shader, uniforms);
  m.customProgramCacheKey = () => 'hq floor';
  return m;
}
