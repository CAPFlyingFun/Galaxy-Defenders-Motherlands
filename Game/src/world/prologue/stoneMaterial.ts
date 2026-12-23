// ============================================================================
// stoneMaterial.ts -- THE STONE BENEATH THE ISLAND: one small shader for the passage, the chamber, the cliff over the drop,
// everything carved, and the plain things standing in it (crates, the work lamp).
//
// WHAT MAKES IT LOOK LIKE ROCK. The shapes are big (tunnel.ts, chamberRoom.ts); the surface is two little pictures worked
// out in code (stoneTiles.ts) laid on FROM THREE SIDES ("triplanar"): from the left, from the front and from above, each
// showing where the stone faces that way. So no shape needs a picture layout of its own, nothing stretches, and two pieces
// that meet carry the same grain across the join. The pictures lean the surface this way and that, so the torch, held low
// in his hand, rakes across it.
//
// EVERY POINT OF A SHAPE CARRIES (stoneKit.ts writes them):
//   tint   its colour, and how much light finds its way in there (corners and deep cracks are dark: "ambient occlusion")
//   info   detail   0 plain (paint, metal) .. 1 rough rock
//          gloss    0 dry .. 1 wet or polished
//          dressed  0 as it broke .. 1 cut and laid by hand: joints between blocks, `uv` in metres along and up them
//          glow     0 none; up to 0.5 it glows with the structure's energy; over 0.5 with the expedition's own lamps
//
// WHAT LIGHTS IT (caveLight.ts): the flashlight; a SECOND light (in the passage the beam's own bounce, in the chamber the
// expedition's work lamp, whose shadow of the column falls across the room); and a LINE of light (in the passage the
// chamber's blue along the crack, in the chamber the column itself, the leaning fins throwing soft shadows from it, over the
// drop the glow along the floor of the deep). Never more than those three, and a faint light from everywhere.
//
// KINDS (each a shader of its own, all built before the first picture, none while playing):
//   passage   the rock of Scene 1.         chamber   the room: the line of light has fins; the frieze lights the wall.
//   floor     the chamber's floor: paving, and grooves cut in it that fill with light from the middle outward.
//   carved    symbols cut into a face, from a picture of them (carvings.ts): real depth, worn edges, and the glow.
//   cliff     the rock over the drop: hazed by its distance, lit from far below.
//   loose     falling stones (many copies in one draw).
// ============================================================================

import * as THREE from 'three';
import { CAVE, CAVE_GLSL } from './caveLight';
import { stoneTiles, TILE } from './stoneTiles';

/** THE TWO LIGHTS OF A PLACE (besides the flashlight), as shader numbers: its owner writes them, every stone of it reads them. */
export interface PlaceLight {
  /** The second light: where, the way it points, its colour times strength. */
  uSecondAt: { value: THREE.Vector3 };
  uSecondWay: { value: THREE.Vector3 };
  uSecondColour: { value: THREE.Color };
  /** ...the cosines of its cone's edge and of where it is full, its reach, its decay. (-2, -1: shines every way.) */
  uSecondShape: { value: THREE.Vector4 };
  /** The line of light: its two ends, its colour times strength at the second end. */
  uLineFrom: { value: THREE.Vector3 };
  uLineTo: { value: THREE.Vector3 };
  uLineColour: { value: THREE.Color };
  /** ...its reach, its decay, its strength at the first end (a share of the second's). */
  uLineShape: { value: THREE.Vector3 };
  /** The chamber's: its middle (x, z), the way of the doorway from it, the way of its first fin from there. */
  uMiddle: { value: THREE.Vector4 };
  /** The grooves in the floor: how far out the light has run (metres), how bright. */
  uFlow: { value: THREE.Vector2 };
  /** How each symbol of the frieze is lit, round the room (a picture one point high). */
  uFrieze: { value: THREE.Texture | null };
  /** What glows of itself: with the structure's energy, and with the expedition's lamps. */
  uOwnGlow: { value: THREE.Vector2 };
}

/** A place's lights, all out: its owner sets them. */
export function placeLight(): PlaceLight {
  return {
    uSecondAt: { value: new THREE.Vector3(0, -100, 0) }, uSecondWay: { value: new THREE.Vector3(0, -1, 0) },
    uSecondColour: { value: new THREE.Color(0, 0, 0) }, uSecondShape: { value: new THREE.Vector4(-2, -1, 7, 1.5) },
    uLineFrom: { value: new THREE.Vector3(0, -100, 0) }, uLineTo: { value: new THREE.Vector3(0, -101, 0) },
    uLineColour: { value: new THREE.Color(0, 0, 0) }, uLineShape: { value: new THREE.Vector3(14, 1.6, 1) },
    uMiddle: { value: new THREE.Vector4(0, 0, 0, 0) }, uFlow: { value: new THREE.Vector2(0, 0) },
    uFrieze: { value: null }, uOwnGlow: { value: new THREE.Vector2(0, 0) },
  };
}

export type StoneKind = 'passage' | 'chamber' | 'floor' | 'carved' | 'cliff' | 'loose';

export interface StoneOptions {
  /** The carvings' picture (kind 'carved'). */
  carvings?: THREE.Texture;
  /** Points above this height are held down to it (a slab sliding up into its slot in the lintel). */
  topAt?: { value: number };
  /** How far a sliding slab has moved, so its grain moves with it. */
  slid?: { value: THREE.Vector3 };
  /** This stone's own air (what its distance fades to, how thick), whatever the air is where the camera stands. */
  air?: { uAirColour: { value: THREE.Color }; uAirDensity: { value: number } };
  /** How each carving glows: (how much, how far the scan has swept across it 0..1), by its number. */
  glows?: { value: THREE.Vector2[] };
}
/** How many carvings one 'carved' material can light on their own. */
export const MOST_GLOWS = 12;

const VERTEX = /* glsl */ `
attribute vec4 tint;
attribute vec4 info;
uniform float uTopAt;
uniform vec3 uSlid;
varying vec3 vAt, vOn, vFacing;
varying vec4 vTint, vInfo;
varying vec2 vUv2;
#ifdef CARVED
attribute vec3 panel;      // across it and up it, 0..1; its number, or (the frieze) how lit it is, less one
varying vec3 vPanel;
#endif
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = modelMatrix * instanceMatrix;
  #endif
  vec4 at = m * vec4(position, 1.0);
  vFacing = mat3(m) * normal;
  #ifdef USE_INSTANCING
  vOn = position * 1.7;
  #else
  vOn = at.xyz - uSlid;
  #endif
  at.y = min(at.y, uTopAt);
  vAt = at.xyz;
  vTint = tint; vInfo = info; vUv2 = uv;
  #ifdef CARVED
  vPanel = panel;
  #endif
  gl_Position = projectionMatrix * viewMatrix * at;
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uWall, uGround;
uniform vec3 uSecondAt, uSecondWay, uSecondColour;
uniform vec4 uSecondShape;
uniform vec3 uLineFrom, uLineTo, uLineColour, uLineShape;
uniform vec4 uMiddle;
uniform vec2 uFlow, uOwnGlow;
varying vec3 vAt, vOn, vFacing;
varying vec4 vTint, vInfo;
varying vec2 vUv2;
#ifdef CARVED
uniform sampler2D uCarvings;
uniform vec2 uGlows[${MOST_GLOWS}];
varying vec3 vPanel;
#endif
#ifdef ROOM
uniform sampler2D uFrieze;
#endif
${CAVE_GLSL}

const vec3 ENERGY = vec3(0.16, 0.5, 1.0);        // the structure's blue
const vec3 SCAN = vec3(0.12, 0.8, 0.6);          // the scanner's and the symbols' teal

float chance(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }

// THE WAY SOMETHING GROWS across the surface (a vector along it, how much a metre), from how much it changes from this pixel
// to its neighbours: how a height drawn on the stone (a joint, a carving) becomes a lean of it.
vec3 acrossDx, acrossDy; float acrossDet;
void readAcross(vec3 n) { vec3 dx = dFdx(vAt), dy = dFdy(vAt); acrossDx = cross(dy, n); acrossDy = cross(n, dx); acrossDet = dot(dx, acrossDx); if (abs(acrossDet) < 1e-10) acrossDet = 1e-10; }
vec3 growing(float ddx, float ddy) { return (ddx * acrossDx + ddy * acrossDy) / acrossDet; }
// A CUT in the surface at distance j from its middle line: how open its bottom lies (0..1), and how steeply its side falls
float cutSide(float j, float from, float to) { float k = clamp((j - from) / (to - from), 0.0, 1.0); return 6.0 * k * (1.0 - k) / (to - from); }

void main() {
  vec3 n0 = normalize(vFacing);
  vec3 toEye = cameraPosition - vAt;
  float far = length(toEye);
  vec3 eye = toEye / far;
  vec3 n = n0;
  vec3 colour = vTint.rgb;
  float open = vTint.a;
  float detail = vInfo.x;
  float gloss = vInfo.y;

  // ---- THE SURFACE, laid on from three sides
  vec3 w = pow(abs(n0), vec3(5.0));
  w /= w.x + w.y + w.z;
  vec3 q = vOn / ${TILE.toFixed(2)};
  // (what faces up is packed ground, what faces down is rock again: the roof)
  vec2 qa = q.xz, qx = dFdx(qa), qy = dFdy(qa);
  vec4 sx = texture2D(uWall, q.zy), sz = texture2D(uWall, q.xy + vec2(0.37, 0.0)), sy;
  if (n0.y > 0.0) sy = textureGrad(uGround, qa, qx, qy); else sy = textureGrad(uWall, qa.yx + 0.61, qx.yx, qy.yx);
  #ifdef CLIFF
  // (seen from far off as well: the same rock again, eight times the size, taking over as the fine grain goes)
  float broad = smoothstep(6.0, 40.0, far);
  sx = mix(sx, texture2D(uWall, q.zy * 0.121), 0.4 + 0.6 * broad);
  sz = mix(sz, texture2D(uWall, q.xy * 0.121 + 0.2), 0.4 + 0.6 * broad);
  sy = mix(sy, texture2D(uGround, q.xz * 0.121), broad);
  #endif
  vec4 s = sx * w.x + sy * w.y + sz * w.z;
  vec2 lx = sx.xy * 2.0 - 1.0, ly = sy.xy * 2.0 - 1.0, lz = sz.xy * 2.0 - 1.0;
  vec3 lean = w.x * vec3(0.0, lx.y, lx.x) + w.y * vec3(ly.x, 0.0, ly.y) + w.z * vec3(lz.x, lz.y, 0.0);

  // ---- CUT AND LAID BY HAND: blocks and the joints between them, each block its own tone. (Where a joint is thinner than a
  // pixel its lean is let go: it would only sparkle)
  readAcross(n0);
  float pixel = max(length(dFdx(vAt)), length(dFdy(vAt)));
  float dressed = vInfo.z;
  vec3 down = vec3(0.0);
  #ifdef FLOOR
  vec2 off = vAt.xz - uMiddle.xy;
  float r = length(off), around = atan(off.x, off.y) - uMiddle.z;
  vec3 outward = vec3(off.x / r, 0.0, off.y / r), onward = vec3(outward.z, 0.0, -outward.x);
  // (rings of paving, each a course 1.13 m deep, its stones about 1.6 m long)
  float course = floor(r / 1.13), stones = max(6.0, floor(6.2831853 * (course + 0.5) * 1.13 / 1.6));
  float along = (around / 6.2831853 + 2.0) * stones + 0.5 * mod(course, 2.0);
  float inC = fract(r / 1.13) * 1.13, inS = fract(along) * 1.6, tall = 1.13, wide = 1.6;
  float block = chance(vec2(course, mod(floor(along), stones)));
  dressed = 1.0;
  #else
  vec2 laid = vec2(vUv2.x, vUv2.y / 0.86);
  float course = floor(laid.y);
  laid.x = laid.x / 1.72 + chance(vec2(course, 7.0));
  float inC = (laid.y - course) * 0.86, inS = fract(laid.x) * 1.72, tall = 0.86, wide = 1.72;
  float block = chance(vec2(floor(laid.x), course));
  vec3 outward = growing(dFdx(vUv2.y), dFdy(vUv2.y)), onward = growing(dFdx(vUv2.x), dFdy(vUv2.x));
  #endif
  if (dressed > 0.01) {
    float toC = min(inC, tall - inC), toS = min(inS, wide - inS), joint = min(toC, toS), worn = 0.006 + 0.02 * s.b;
    vec3 way = toC < toS ? outward * (inC < tall * 0.5 ? 1.0 : -1.0) : onward * (inS < wide * 0.5 ? 1.0 : -1.0);
    down += way * (dressed * 0.013 * cutSide(joint, worn, worn + 0.02) * (1.0 - smoothstep(0.007, 0.022, pixel)));
    colour *= 1.0 + dressed * (0.34 * block - 0.17);
    open *= 1.0 - dressed * 0.6 * (1.0 - smoothstep(worn * 0.6, worn + 0.014 + pixel, joint)) * (1.0 - smoothstep(0.02, 0.07, pixel));
    lean *= 1.0 - 0.55 * dressed;
  }
  #ifdef FLOOR
  // the grooves: three rings and twelve spokes, about 10 cm across
  float ringAt = r < 5.9 ? 4.2 : r < 9.4 ? 7.6 : 11.2, ring = abs(r - ringAt);
  float turn = mod(around + 6.2831853, 0.52359878) - 0.26179939;
  float spoke = r > 2.6 && r < 11.2 ? abs(turn) * r : 9.0;
  float groove = min(ring, spoke), cut = 1.0 - smoothstep(0.03, 0.055 + pixel * 0.5, groove);
  { vec3 way = ring < spoke ? outward * sign(r - ringAt) : onward * sign(turn);
    down += way * (0.045 * cutSide(groove, 0.03, 0.06) * (1.0 - smoothstep(0.012, 0.04, pixel))); }
  open *= 1.0 - 0.6 * cut;
  #endif

  // ---- CARVED: the symbols, from their picture (red how deep, green the symbol sharp, blue its halo)
  #ifdef CARVED
  vec4 c0 = texture2D(uCarvings, vUv2);
  float cx = texture2D(uCarvings, vUv2 + dFdx(vUv2)).r, cy = texture2D(uCarvings, vUv2 + dFdy(vUv2)).r;
  down -= growing(cx - c0.r, cy - c0.r) * 0.03;
  float mark = c0.g, halo = c0.b;
  // (dirt lies in the cut; its edges are worn pale)
  colour *= 1.0 - 0.62 * c0.r;
  colour += vTint.rgb * 0.55 * smoothstep(0.1, 0.3, c0.r) * (1.0 - smoothstep(0.3, 0.62, c0.r));
  open *= 1.0 - 0.3 * c0.r;
  #endif
  n = normalize(n - down);

  // ---- ROUGH: the picture's lean, its hollows dark, its grains of tone
  n = normalize(n + lean * (detail * 1.25));
  float hollow = mix(1.0, smoothstep(-0.12, 0.62, s.b), detail * 0.85);
  colour *= mix(1.0, 0.5 + 1.05 * s.a, detail);
  // WET: it darkens, and shines; where it stands in the hollows it lies flat as glass
  float rocky = step(0.05, detail);
  float wet = gloss * mix(1.0, smoothstep(0.62, 0.28, s.b - gloss * 0.35), rocky);
  float pool = rocky * smoothstep(0.62, 0.9, wet) * smoothstep(0.8, 0.98, n0.y);
  n = normalize(mix(n, n0, pool * 0.93));
  colour *= 1.0 - 0.42 * wet * rocky;
  float rough = mix(mix(0.93, 0.42, wet), 0.1, pool);

  // ---- THE LIGHT: at most three, and the faint one from everywhere
  vec3 lit = mix(uGroundLight, uSkyLight, 0.5 + 0.5 * n.y) * open * hollow;
  vec3 shine = vec3(0.0);
  float a2 = rough * rough; a2 *= a2;
  vec3 l, light;
  #define SHINE(L, C) { vec3 h = normalize(L + eye); float nh = clamp(dot(n, h), 0.0, 1.0), lh = clamp(dot(L, h), 0.0, 1.0); float d = nh * nh * (a2 - 1.0) + 1.0; shine += C * (a2 / max(1e-5, d * d * max(0.1, lh * lh) * (rough * 4.0 + 2.0))); }
  float shade = mix(1.0, open, 0.7) * mix(1.0, hollow, 0.8);
  // the flashlight
  light = beamAt(vAt, l) * (clamp(dot(n, l), 0.0, 1.0) * shade);
  lit += light; SHINE(l, light)
  // the second light
  vec3 to = uSecondAt - vAt;
  float d2 = length(to);
  l = to / max(d2, 1e-4);
  light = uSecondColour * (smoothstep(uSecondShape.x, uSecondShape.y, dot(-l, uSecondWay)) * fallOff(d2, uSecondShape.z, uSecondShape.w));
  #ifdef ROOM
  // (the column's shadow of the work lamp: does the line from the lamp to here pass through it?)
  { vec2 a = uSecondAt.xz, b = vAt.xz - a, c = uMiddle.xy - a;
    float t = dot(c, b) / max(1e-4, dot(b, b));
    if (t > 0.02 && t < 0.985) {
      float near = length(c - b * t), tall = mix(uSecondAt.y, vAt.y, t), soft = 0.03 + 0.5 * (1.0 - t);
      light *= 1.0 - (1.0 - smoothstep(1.06 - soft, 1.06 + soft, near)) * (1.0 - smoothstep(6.3, 6.9, tall));
    } }
  #endif
  light *= clamp(dot(n, l), 0.0, 1.0) * shade;
  lit += light; SHINE(l, light)
  // the line of light: from the nearest place along it, wrapped a little round the shape (it is long, not a point)
  vec3 line = uLineTo - uLineFrom;
  float t = clamp(dot(vAt - uLineFrom, line) / max(1e-4, dot(line, line)), 0.0, 1.0);
  to = uLineFrom + line * t - vAt;
  d2 = length(to);
  #if !defined(ROOM) && !defined(CLIFF)
  // (the crack's light comes IN, from the chamber's end: it rakes along the walls, and every edge of them stands out)
  to += normalize(line) * (1.6 * (1.0 - t * t));
  #endif
  l = to / max(length(to), 1e-4);
  light = uLineColour * (mix(uLineShape.z, 1.0, t) * fallOff(max(d2, 1.3), uLineShape.x, uLineShape.y));
  #ifdef ROOM
  // (the three fins stand in its way: soft dark rays out across the floor and up the wall)
  { vec2 o = vAt.xz - uMiddle.xy; float away = length(o); o /= max(away, 1e-3);
    float c3 = o.y * (4.0 * o.y * o.y - 3.0), s3 = o.x * (3.0 - 4.0 * o.x * o.x), a3 = 3.0 * (uMiddle.z + uMiddle.w);
    light *= 1.0 - 0.72 * smoothstep(0.78, 0.99, c3 * cos(a3) + s3 * sin(a3)) * smoothstep(2.3, 3.2, away); }
  #endif
  light *= clamp(dot(n, l) * 0.85 + 0.15, 0.0, 1.0) * shade;
  lit += light; SHINE(l, light)

  // ---- WHAT GLOWS OF ITSELF
  vec3 glow = vec3(0.0);
  float own = vInfo.w;
  if (own > 0.01) glow += vTint.rgb * (own < 0.55 ? own * 2.0 * uOwnGlow.x : (own - 0.5) * 2.0 * uOwnGlow.y);
  #ifdef ROOM
  // (the frieze's symbols light the wall round them)
  { vec2 o = vAt.xz - uMiddle.xy;
    float band = texture2D(uFrieze, vec2((atan(o.x, o.y) - uMiddle.z) / 6.2831853 + 0.5, 0.5)).r;
    lit += SCAN * band * (1.5 * exp(-abs(vAt.y - 6.2) * 1.25) * smoothstep(11.0, 15.0, length(o)) + 0.07); }
  #endif
  #ifdef FLOOR
  // (the light runs out along the grooves from the middle, brighter where it has just come)
  { float run = smoothstep(uFlow.x + 0.4, uFlow.x - 0.6, r) * uFlow.y;
    float move = 0.78 + 0.22 * sin(r * 1.4 - uTime * 2.6) + 0.5 * exp(-abs(r - uFlow.x) * 1.2);
    glow += ENERGY * run * move * (0.95 * cut + colour * 2.6 * exp(-groove * 5.5) * (1.0 - cut)); }
  #endif
  #ifdef CARVED
  { float amount, swept;
    if (vPanel.z < 0.0) { amount = vPanel.z + 1.0; swept = 2.0; }
    else { vec2 g = uGlows[int(vPanel.z + 0.5)]; amount = g.x; swept = g.y; }
    // (as the scanner passes: lit behind it, a bright line where it reads now, dark ahead)
    float behind = smoothstep(swept + 0.01, swept - 0.05, vPanel.x), reading = exp(-abs(vPanel.x - swept) * 46.0);
    float inside = smoothstep(0.0, 0.03, vPanel.y) * smoothstep(1.0, 0.97, vPanel.y);
    glow += SCAN * amount * (behind * (2.1 * mark + 0.42 * halo) + reading * inside * (0.5 + 2.4 * mark)); }
  #endif

  vec3 result = (colour * lit + 0.04 * (1.0 + gloss) * shine) * 0.3183099 + glow;

  // ---- THE AIR between it and the eye
  vec3 air = uAirColour;
  #ifdef CLIFF
  // (brighter toward the glow in the deep, darker under the vault)
  air *= mix(0.35, 1.9, smoothstep(60.0, -130.0, vAt.y));
  #endif
  result = mix(air, result, throughAir(far));
  // (a grain of noise under one step of the screen's brightness: dark slopes of light would show as bands)
  result += (chance(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.0016;
  gl_FragColor = vec4(max(result, 0.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** A stone of this kind, lit by this place's lights. */
export function stoneMaterial(kind: StoneKind, light: PlaceLight, options: StoneOptions = {}): THREE.ShaderMaterial {
  const tiles = stoneTiles();
  const defines: Record<string, string> = {};
  if (kind === 'chamber' || kind === 'floor' || kind === 'loose') defines.ROOM = '';
  if (kind === 'floor') defines.FLOOR = '';
  if (kind === 'carved') defines.CARVED = '';
  if (kind === 'cliff') defines.CLIFF = '';
  return new THREE.ShaderMaterial({
    name: `stone ${kind}`, defines, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: {
      ...CAVE, ...light, ...options.air, uWall: { value: tiles.wall }, uGround: { value: tiles.ground },
      uTopAt: options.topAt ?? { value: 1e6 }, uSlid: options.slid ?? { value: new THREE.Vector3() },
      ...(kind === 'carved' ? { uCarvings: { value: options.carvings ?? null }, uGlows: options.glows ?? { value: Array.from({ length: MOST_GLOWS }, () => new THREE.Vector2(0, 2)) } } : {}),
    },
  });
}
