// ============================================================================
// hqRoom.ts -- A.R.C.H. HEADQUARTERS: THE ROOM'S MEASURES, ITS WINDOWS AND THE MORNING SUN, in one place.
//
// Everything that has to agree about the room reads it here: the walls that stop Mary (headquarters.ts), the light worked
// out once as the room is made (hqLight.ts), the shader that draws it (hqMaterial.ts), and what stands in it (hqFurniture.ts).
//
// THE AXES: +X is east (the windows), -X west (the door), +Z north (the wall display, her belt's rack), -Z south (the coffee
// counter). Metres, the floor at y = 0.
//
// THE SUN comes in low from the east and a little north, so its light falls through the tall windows in long bars that run
// west across the floor and rake along the south wall, where the coffee is made.
// ============================================================================
import * as THREE from 'three';

export const ROOM = Object.freeze({ west: -6, east: 8, south: -5.5, north: 5.5, ceiling: 3.5 });

/**
 * THE WINDOWS, along the east wall: five bays of glass between dark posts. `heads`: how high each bay is open to, south to
 * north: some have their roller shade part way down, as an office has them (Mary's, the last, against the glare on her
 * screen). `rail` is the bar across each window.
 */
export const WINDOWS = Object.freeze({ bay: 2.2, sill: 0.42, head: 3.22, post: 0.055, rail: 2.32, railHalf: 0.025, heads: [2.6, 3.22, 3.22, 2.75, 1.95] as readonly number[] });

/** THE WAY TO THE SUN (a unit way): about 11 degrees up. GAME TUNING. */
export const SUN = Object.freeze(new THREE.Vector3(1, 0.21, 0.36).normalize());
/**
 * Its colour and strength (three.js's units: pi lights a white wall fully). `onPeople`: the scene's own sun light, what falls
 * on Mary and Dana, softer than on the room, or a face turned to the windows burns out. GAME TUNING.
 */
export const SUN_LIGHT = Object.freeze({ colour: 0xffd09a, strength: 4.3, onPeople: 2.9 });

/** How soft the edge of the sun's light is, metres for each metre it has come from the window. */
export const SUN_SOFT = 0.011;

const smoothstep = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * HOW MUCH LIGHT GETS FROM A SPOT OUT OF THE WINDOWS ALONG A WAY, 0..1: the ray followed to the window wall, and where it
 * goes through it: glass, or a post, a shade, the wall. `soft`: how blurred, metres a metre. The shader has the same
 * function (`HQ_WINDOW_GLSL`): change both.
 */
export function throughWindow(x: number, y: number, z: number, dx: number, dy: number, dz: number, soft: number): number {
  if (dx <= 1e-4) return 0;
  const t = (ROOM.east - x) / dx;
  if (t < 0) return 1;
  const wz = z + dz * t - ROOM.south, wy = y + dy * t, s = soft * t + 0.004;
  const wide = ROOM.north - ROOM.south;
  if (wz < -s || wz > wide + s) return 0;
  const k = Math.max(0, Math.min(WINDOWS.heads.length - 1, Math.floor(wz / WINDOWS.bay))), f = wz - k * WINDOWS.bay, p = WINDOWS.post;
  const across = smoothstep(p - s, p + s, f) * smoothstep(p - s, p + s, WINDOWS.bay - f);
  const up = smoothstep(WINDOWS.sill - s, WINDOWS.sill + s, wy) * (1 - smoothstep(WINDOWS.heads[k] - s, WINDOWS.heads[k] + s, wy));
  const rail = 1 - smoothstep(WINDOWS.railHalf + s, WINDOWS.railHalf - s, Math.abs(wy - WINDOWS.rail)) * Math.min(1, (WINDOWS.railHalf * 2) / (2 * s));
  return across * up * rail;
}

const f = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));
/** The same in the shader: `hqWindow(at, way, soft)`; and `hqGlow`, the sky seen through the windows in a shiny surface. */
export const HQ_WINDOW_GLSL = `
const float HQ_HEADS[5] = float[5](${WINDOWS.heads.map(f).join(', ')});
float hqWindow(vec3 p, vec3 d, float soft) {
  if (d.x <= 1e-4) return 0.0;
  float t = (${f(ROOM.east)} - p.x) / d.x;
  if (t < 0.0) return 1.0;
  float wz = p.z + d.z * t - ${f(ROOM.south)}, wy = p.y + d.y * t, s = soft * t + 0.004;
  if (wz < -s || wz > ${f(ROOM.north - ROOM.south)} + s) return 0.0;
  int k = int(clamp(floor(wz / ${f(WINDOWS.bay)}), 0.0, 4.0));
  float q = wz - float(k) * ${f(WINDOWS.bay)};
  float across = smoothstep(${f(WINDOWS.post)} - s, ${f(WINDOWS.post)} + s, q) * smoothstep(${f(WINDOWS.post)} - s, ${f(WINDOWS.post)} + s, ${f(WINDOWS.bay)} - q);
  float up = smoothstep(${f(WINDOWS.sill)} - s, ${f(WINDOWS.sill)} + s, wy) * (1.0 - smoothstep(HQ_HEADS[k] - s, HQ_HEADS[k] + s, wy));
  float rail = 1.0 - (1.0 - smoothstep(${f(WINDOWS.railHalf)} - s, ${f(WINDOWS.railHalf)} + s, abs(wy - ${f(WINDOWS.rail)}))) * min(1.0, ${f(WINDOWS.railHalf)} / s);
  return across * up * rail;
}
// THE WINDOWS IN A SHINY SURFACE: where the mirrored way goes out through the whole row of them, blurred by \`soft\` (past
// about half a bay the posts are gone in the blur, so the row is one long light)
float hqGlow(vec3 p, vec3 d, float soft) {
  if (d.x <= 1e-3) return 0.0;
  float t = (${f(ROOM.east)} - p.x) / d.x;
  if (t < 0.0) return 0.0;
  float wz = p.z + d.z * t, wy = p.y + d.y * t, s = soft * t + 0.02;
  float row = smoothstep(${f(ROOM.south)} - s, ${f(ROOM.south)} + s, wz) * (1.0 - smoothstep(${f(ROOM.north)} - s, ${f(ROOM.north)} + s, wz))
    * smoothstep(${f(WINDOWS.sill)} - s, ${f(WINDOWS.sill)} + s, wy) * (1.0 - smoothstep(2.9 - s, 2.9 + s, wy));
  float q = abs(mod(wz - ${f(ROOM.south)} + ${f(WINDOWS.bay / 2)}, ${f(WINDOWS.bay)}) - ${f(WINDOWS.bay / 2)});
  float posts = mix(smoothstep(0.03, 0.03 + s, q), 0.9, smoothstep(0.1, 0.5, s));
  return row * posts;
}
`;
