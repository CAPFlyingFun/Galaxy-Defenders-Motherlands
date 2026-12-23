// ============================================================================
// castProps.ts -- WHAT THE TEAM HOLD: Marcus's tablet, Lena's field scanner, a mug (contracts.ts `CastProp`).
//
// Made in code, a few boxes and a tube each, about a hundred triangles. Each lies in the PALM'S OWN FRAME: +Y along the
// fingers, +Z out of the palm, the origin in the middle of the palm. So the same prop sits right in any character's hand,
// and castManners.ts only has to say where the hand goes and how far its fingers close (`PROP_HOLD`).
// Two draws a prop: what it is made of (the colours written on its points) and its lit screen, dimmed with the chamber's
// lights (`setLamps`).
// ============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CastProp } from '../contracts';

type Colour = readonly [number, number, number];
const DARK: Colour = [0.055, 0.06, 0.068], RUBBER: Colour = [0.03, 0.03, 0.034], CHINA: Colour = [0.72, 0.74, 0.76];

/** How far each finger closes round it: thumb, index, middle, ring, little (castRig.ts `curl`). */
export const PROP_HOLD: Readonly<Record<CastProp, readonly number[]>> = {
  none: [0, 0, 0, 0, 0],
  tablet: [0.35, -0.75, -0.75, -0.7, -0.65],
  scanner: [0.55, 0.35, 0.7, 0.75, 0.75],
  mug: [0.7, 0.85, 0.85, 0.85, 0.85],
};

/** A shape with one colour written on all its points (no picture coordinates: it has no picture). */
function solid(g: THREE.BufferGeometry, colour: Colour, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  g.translate(x, y, z);
  g.deleteAttribute('uv');
  const n = g.getAttribute('position').count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(colour, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** The props' shared stuff: one matte material, one for screens (every one of them dims together). */
export class PropParts {
  readonly shell = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
  readonly screen = new THREE.MeshBasicMaterial({ color: 0x8fe6ff });
  private readonly made: THREE.BufferGeometry[] = [];

  /** The lamps and screens they carry: 0 out .. 1 on. */
  setLamps(on: number): void { this.screen.color.setRGB(0.27 * on, 0.79 * on, 1 * on); }

  /** A new one of this prop for their left (+1) or right (-1) hand, trimmed in their own colour (null: nothing in the hand). */
  make(prop: CastProp, accent: number, side: 1 | -1): THREE.Group | null {
    if (prop === 'none') return null;
    const c = new THREE.Color(accent), trim: Colour = [c.r, c.g, c.b];
    const shell: THREE.BufferGeometry[] = [], lit: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number): THREE.BoxGeometry => new THREE.BoxGeometry(w, h, d);
    if (prop === 'tablet') {
      // (lying on the palm and forearm: across the hand its long side, its face away from the palm)
      shell.push(solid(box(0.25, 0.18, 0.012), DARK, 0, 0.03, 0.028));
      for (const x of [-0.121, 0.121]) shell.push(solid(box(0.012, 0.184, 0.017), trim, x, 0.03, 0.028));
      const face = new THREE.PlaneGeometry(0.215, 0.15);
      face.translate(0, 0.03, 0.0348);
      lit.push(face);
    } else if (prop === 'scanner') {
      // (held like a torch: a body along the fingers, a wider head past them, its small screen up out of the palm)
      shell.push(solid(box(0.044, 0.15, 0.026), DARK, 0, -0.035, 0.022), solid(box(0.066, 0.062, 0.036), DARK, 0, 0.065, 0.026));
      shell.push(solid(box(0.07, 0.009, 0.04), trim, 0, 0.036, 0.026), solid(box(0.048, 0.05, 0.029), RUBBER, 0, -0.08, 0.022));
      const face = new THREE.PlaneGeometry(0.047, 0.04);
      face.translate(0, 0.067, 0.0445);
      const eye = new THREE.PlaneGeometry(0.052, 0.018);
      eye.rotateX(-Math.PI / 2);
      eye.translate(0, 0.0963, 0.026);
      lit.push(face, eye);
    } else {
      // (the fist round it, upright when the thumb is up: that is along the palm's X, one way in a right hand, the other in a left)
      const cup = new THREE.CylinderGeometry(0.041, 0.037, 0.095, 16, 1, true), base = new THREE.CircleGeometry(0.037, 16), coffee = new THREE.CircleGeometry(0.039, 16);
      base.rotateX(Math.PI / 2); base.translate(0, -0.0475, 0);
      coffee.rotateX(-Math.PI / 2); coffee.translate(0, 0.034, 0);
      const inside = new THREE.CylinderGeometry(0.039, 0.035, 0.092, 16, 1, true);
      inside.scale(-1, 1, 1);
      for (const [g, colour] of [[cup, CHINA], [base, CHINA], [inside, CHINA], [coffee, [0.05, 0.026, 0.014] as Colour]] as const) { g.rotateZ((side * Math.PI) / 2); shell.push(solid(g, colour, 0, 0.004, 0.047)); }
    }
    const group = new THREE.Group();
    group.name = `prop ${prop}`;
    const add = (parts: THREE.BufferGeometry[], material: THREE.Material): void => {
      if (!parts.length) return;
      const g = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));
      for (const part of parts) part.dispose();
      this.made.push(g);
      const mesh = new THREE.Mesh(g, material);
      mesh.castShadow = false;
      group.add(mesh);
    };
    add(shell, this.shell);
    add(lit, this.screen);
    return group;
  }

  dispose(): void { this.shell.dispose(); this.screen.dispose(); for (const g of this.made) g.dispose(); }
}
