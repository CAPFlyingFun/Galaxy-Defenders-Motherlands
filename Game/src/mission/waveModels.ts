// ============================================================================
// waveModels.ts -- THE SHAPES OF THE WAVE, MADE IN CODE (nothing downloaded).
//
// Each shape is ONE geometry with a colour on every corner (`paint`, as the
// turret pads in city.ts), so a whole kind is one draw: the enemies are drawn
// as copies of these (InstancedMesh, waveView.ts), the turrets' moving parts
// as one mesh each. Every enemy shape is made one metre round (its radius in
// waveTuning.ts scales it), facing +Z (the way it flies).
//
// Two pieces for each enemy: its BODY (lit by the scene's lights, so it has a
// shape) and its GLOW (drawn adding light, the game's neon look; its colour is
// set per enemy, so a hit flashes it and the one she aims at turns gold).
// ============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../world/config';
import { WAVE_COLOURS } from './waveTuning';

/** Give every corner of `geometry` one colour (times `brightness`) and make it the kind that merges with the rest. */
function paint(geometry: THREE.BufferGeometry, hex: string, brightness = 1): THREE.BufferGeometry {
  const colour = new THREE.Color(hex).multiplyScalar(brightness);
  const shape = geometry.index ? geometry.toNonIndexed() : geometry;
  if (shape !== geometry) geometry.dispose();
  const count = shape.getAttribute('position').count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([colour.r, colour.g, colour.b], i * 3);
  shape.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  // (only position, normal and colour: shapes with and without UVs cannot be merged)
  shape.deleteAttribute('uv');
  return shape;
}

/** Merge painted parts into one geometry (and let the parts go). */
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/** A flat triangle (both faces), for fins and shards. */
function triangle(a: [number, number, number], b: [number, number, number], c: [number, number, number]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...b], 3));
  g.computeVertexNormals();
  return g;
}

// ---- Enemies ----------------------------------------------------------------------------------------------------

/**
 * THE WISP (the fast small flyer): a dart of a body, long and pointed, with two swept fins like a manta's, and a hot
 * pink core and tail. The reference drew it a dark plum with a pink glow.
 */
export function wispShapes(): { body: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const body = merge([
    paint(new THREE.OctahedronGeometry(1, 0).scale(0.55, 0.38, 1.25), WAVE_COLOURS.wispBody, 1.4),
    paint(triangle([0.25, 0, 0.35], [1.35, -0.05, -0.55], [0.3, 0, -0.55]), WAVE_COLOURS.wispBody, 1.1),
    paint(triangle([-0.25, 0, 0.35], [-1.35, -0.05, -0.55], [-0.3, 0, -0.55]), WAVE_COLOURS.wispBody, 1.1),
  ]);
  const glow = merge([
    paint(new THREE.IcosahedronGeometry(0.42, 1).translate(0, 0.05, 0.25), '#ffffff'),
    paint(new THREE.ConeGeometry(0.28, 1.5, 8).rotateX(-Math.PI / 2).translate(0, 0, -1.3), '#ffffff', 0.7),
    // (the fins' leading edges, thin glowing bars)
    paint(new THREE.BoxGeometry(1.15, 0.06, 0.08).rotateY(-0.72).translate(0.78, -0.02, -0.12), '#ffffff', 0.55),
    paint(new THREE.BoxGeometry(1.15, 0.06, 0.08).rotateY(0.72).translate(-0.78, -0.02, -0.12), '#ffffff', 0.55),
  ]);
  return { body, glow };
}

/**
 * THE TANK (the slow tough one): an armoured pod, broad and squat, plated, with a glowing green belt round it and one
 * glowing eye in front. The reference: dark green with a green glow.
 */
export function tankShapes(): { body: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const body = merge([
    paint(new THREE.DodecahedronGeometry(1, 0).scale(1, 0.62, 1.12), WAVE_COLOURS.tankBody, 1.5),
    // (armour plates: a raised spine and two cheek plates)
    paint(new THREE.BoxGeometry(0.35, 0.3, 1.5).translate(0, 0.55, -0.05), '#2c3d31', 1.3),
    paint(new THREE.BoxGeometry(0.22, 0.55, 1.1).translate(0.92, 0, -0.05), '#2c3d31', 1.2),
    paint(new THREE.BoxGeometry(0.22, 0.55, 1.1).translate(-0.92, 0, -0.05), '#2c3d31', 1.2),
    // (its thrusters behind)
    paint(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 8).rotateX(Math.PI / 2).translate(0.42, -0.1, -1.1), '#151c17', 1.4),
    paint(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 8).rotateX(Math.PI / 2).translate(-0.42, -0.1, -1.1), '#151c17', 1.4),
  ]);
  const glow = merge([
    paint(new THREE.TorusGeometry(1.02, 0.07, 6, 28).rotateX(Math.PI / 2).scale(1, 1, 1.1), '#ffffff', 0.85),
    paint(new THREE.IcosahedronGeometry(0.26, 1).translate(0, 0.08, 1.08), '#ffffff'),
    paint(new THREE.CircleGeometry(0.2, 10).rotateY(Math.PI).translate(0.42, -0.1, -1.36), '#ffffff', 0.8),
    paint(new THREE.CircleGeometry(0.2, 10).rotateY(Math.PI).translate(-0.42, -0.1, -1.36), '#ffffff', 0.8),
  ]);
  return { body, glow };
}

// ---- The rooftop turrets ----------------------------------------------------------------------------------------

/**
 * A turret's three moving parts (each its own mesh, nested in the view): its BASE fixed on the roof, its HEAD that turns
 * left and right (yaw), and its GUN that tips up and down (pitch), the gun pointing along +Z from the head's pivot.
 * `glow` is the gun's lit parts (a basic, glowing material).
 */
export interface TurretShapes {
  base: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  gun: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  /** Where the muzzles are on the gun, metres along +Z (and to the sides). */
  muzzles: THREE.Vector3[];
  /** The gun's pivot above the roof (waveTuning TURRETS.gunHeight). */
  pivot: number;
}

/**
 * THE FLAK TURRET: a squat armoured mount with twin long barrels and muzzle brakes, steel blue with the game's gold
 * bands; it throws bursts of shells that burst in the air among the enemies.
 */
export function flakShapes(pivot: number): TurretShapes {
  const steel = PALETTE.steel, dark = '#18263c';
  const base = merge([
    paint(new THREE.CylinderGeometry(2.0, 2.4, 0.6, 16).translate(0, 0.3, 0), dark, 1.2),
    paint(new THREE.CylinderGeometry(1.5, 1.7, pivot - 1.0, 14).translate(0, 0.6 + (pivot - 1.0) / 2, 0), steel, 0.9),
    paint(new THREE.TorusGeometry(2.05, 0.08, 6, 28).rotateX(Math.PI / 2).translate(0, 0.62, 0), PALETTE.gold, 0.9),
  ]);
  const head = merge([
    paint(new THREE.BoxGeometry(2.4, 1.3, 2.4).translate(0, 0.1, -0.2), steel, 1.1),
    paint(new THREE.BoxGeometry(2.5, 0.16, 2.5).translate(0, 0.8, -0.2), dark, 1.3),
    paint(new THREE.BoxGeometry(0.5, 1.0, 1.6).translate(1.4, 0.1, -0.4), dark, 1.3),
    paint(new THREE.BoxGeometry(0.5, 1.0, 1.6).translate(-1.4, 0.1, -0.4), dark, 1.3),
  ]);
  const muzzles = [new THREE.Vector3(0.42, 0, 3.7), new THREE.Vector3(-0.42, 0, 3.7)];
  const barrel = (x: number): THREE.BufferGeometry[] => [
    paint(new THREE.CylinderGeometry(0.15, 0.17, 3.0, 10).rotateX(Math.PI / 2).translate(x, 0, 2.1), '#2a3547', 1.3),
    paint(new THREE.CylinderGeometry(0.24, 0.24, 0.45, 10).rotateX(Math.PI / 2).translate(x, 0, 3.5), dark, 1.5),
  ];
  const gun = merge([
    paint(new THREE.BoxGeometry(1.3, 0.8, 1.2).translate(0, 0, 0.5), steel, 1.25),
    ...barrel(0.42), ...barrel(-0.42),
  ]);
  const glow = merge([
    paint(new THREE.BoxGeometry(1.32, 0.12, 0.2).translate(0, 0.2, 1.02), PALETTE.gold),
    paint(new THREE.TorusGeometry(0.2, 0.04, 5, 14).translate(0.42, 0, 3.74), PALETTE.gold, 0.9),
    paint(new THREE.TorusGeometry(0.2, 0.04, 5, 14).translate(-0.42, 0, 3.74), PALETTE.gold, 0.9),
  ]);
  return { base, head, gun, glow, muzzles, pivot };
}

/**
 * THE LASER LANCE: a tall mount with two prongs holding a long emitter, its crystal tip glowing green; it holds one
 * beam on one enemy and burns it, harder the longer it holds (the reference's lance).
 */
export function lanceShapes(pivot: number): TurretShapes {
  const steel = '#24384f', dark = '#152234';
  const base = merge([
    paint(new THREE.CylinderGeometry(1.8, 2.2, 0.6, 16).translate(0, 0.3, 0), dark, 1.2),
    paint(new THREE.CylinderGeometry(0.9, 1.3, pivot - 0.9, 12).translate(0, 0.6 + (pivot - 0.9) / 2, 0), steel, 1.0),
    paint(new THREE.TorusGeometry(1.85, 0.08, 6, 28).rotateX(Math.PI / 2).translate(0, 0.62, 0), WAVE_COLOURS.lanceBeam, 0.7),
  ]);
  const head = merge([
    paint(new THREE.CylinderGeometry(1.1, 1.1, 0.5, 14).translate(0, -0.45, 0), steel, 1.2),
    paint(new THREE.BoxGeometry(0.3, 1.6, 0.8).translate(0.75, 0.1, 0), dark, 1.4),
    paint(new THREE.BoxGeometry(0.3, 1.6, 0.8).translate(-0.75, 0.1, 0), dark, 1.4),
  ]);
  const muzzles = [new THREE.Vector3(0, 0, 4.1)];
  const gun = merge([
    paint(new THREE.CylinderGeometry(0.42, 0.42, 1.4, 12).rotateX(Math.PI / 2).translate(0, 0, -0.1), steel, 1.3),
    paint(new THREE.CylinderGeometry(0.22, 0.32, 3.4, 12).rotateX(Math.PI / 2).translate(0, 0, 2.2), '#2b3e55', 1.3),
    // (three cooling rings along it)
    ...[1.2, 2.0, 2.8].map((z) => paint(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 12).rotateX(Math.PI / 2).translate(0, 0, z), dark, 1.5)),
  ]);
  const glow = merge([
    paint(new THREE.OctahedronGeometry(0.34, 0).scale(1, 1, 1.6).translate(0, 0, 4.0), WAVE_COLOURS.lanceBeam),
    ...[1.2, 2.0, 2.8].map((z) => paint(new THREE.TorusGeometry(0.37, 0.03, 4, 14).translate(0, 0, z + 0.07), WAVE_COLOURS.lanceBeam, 0.7)),
  ]);
  return { base, head, gun, glow, muzzles, pivot };
}

// ---- The city core ----------------------------------------------------------------------------------------------

/**
 * THE CITY CORE: a long crystal floating over the plaza, two rings turning round it, and a column of light down to a
 * ring on the plaza. All glowing (no lights needed): its colour is set as it is hurt.
 */
export function coreShapes(height: number): { crystal: THREE.BufferGeometry; rings: THREE.BufferGeometry; column: THREE.BufferGeometry } {
  const crystal = merge([
    paint(new THREE.OctahedronGeometry(2.2, 0).scale(1, 1.9, 1), '#ffffff'),
    paint(new THREE.OctahedronGeometry(1.3, 0).scale(1, 1.6, 1).rotateY(Math.PI / 4), '#ffffff', 0.6),
  ]);
  const rings = merge([
    paint(new THREE.TorusGeometry(4.6, 0.12, 6, 48).rotateX(Math.PI / 2), '#ffffff', 0.9),
    paint(new THREE.TorusGeometry(3.6, 0.09, 6, 40).rotateX(Math.PI / 2 + 0.5), '#ffffff', 0.6),
  ]);
  // (the column: from the plaza's floor up to the crystal, and a ring on the floor where it stands)
  const column = merge([
    paint(new THREE.CylinderGeometry(0.35, 0.6, height - 4, 12, 1, true).translate(0, (height - 4) / 2, 0), '#ffffff', 0.25),
    paint(new THREE.TorusGeometry(2.2, 0.08, 4, 40).rotateX(Math.PI / 2).translate(0, 0.06, 0), '#ffffff', 0.7),
    paint(new THREE.TorusGeometry(1.2, 0.06, 4, 32).rotateX(Math.PI / 2).translate(0, 0.06, 0), '#ffffff', 0.5),
  ]);
  return { crystal, rings, column };
}

// ---- Effects --------------------------------------------------------------------------------------------------

/** A shard of broken glass: a thin sliver of a triangle, about 1.2 m long. */
export function shardShape(): THREE.BufferGeometry {
  return triangle([0, 0, 0.7], [0.32, 0, -0.5], [-0.26, 0.02, -0.4]);
}
