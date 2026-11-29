// ============================================================================
// abyss.ts -- BEYOND THE NEW ARCHWAY: AN ENORMOUS TUNNEL INTO THE DARK (the prologue's Scene 3, a BLOCKOUT).
//
// Joshua's opening demo, Draft 1, Scene 3: "Through a new archway, an enormous tunnel into the dark, bridges and
// structures far below. 'What is this place?'" Seen once, from a ledge, before the lights go out; so it is made as
// CHEAPLY as it can be (the plan: "silhouettes and fog"), and only when the arch opens:
//
//   THE LEDGE       a stone shelf out from the arch (he walks out on it), and the CLIFF the chamber is cut into: a
//                   rough rock face round the arch, lit by his flashlight like the rest of the rock.
//   THE TUNNEL      a vast hollow running left and right past the cliff, 110 m across and 150 m deep: its far wall in
//                   faint bands of light, a glow far below, BRIDGES spanning it at different depths, TOWERS rising from
//                   the deep, and hundreds of tiny lights on them for scale. All of it unlit, flat colours that get
//                   paler and bluer the further off they are (as a haze would), so it reads in the dark: no fog
//                   maths, no lights, five draws.
//
// It goes dark with the chamber (`setLights`): the tiny lights die in a wave, the glow below fades.
// ============================================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seeded } from '../../story/glyphs';
import { rock } from './tunnel';

/** The enormous tunnel's size (metres): how far across to its far wall, how deep its floor, how long it shows. */
const ACROSS = 110;
const DEEP = 150;
const LONG = 700;

/** The ledge: how far it reaches out from the cliff, how wide, how thick. */
export const LEDGE = { out: 6.5, half: 2.3, thick: 1.4 } as const;

/** A colour between near (dark) and far (a pale, blue haze), by how far a thing is from the ledge. */
function hazed(distance: number, base: THREE.Color, out: THREE.Color): THREE.Color {
  const k = Math.min(1, distance / 380);
  return out.copy(base).lerp(new THREE.Color(0x2a3d55), 0.15 + 0.6 * k);
}

export class Abyss {
  readonly group = new THREE.Group();
  private readonly lightsMaterial: THREE.PointsMaterial;
  private readonly glowMaterial: THREE.MeshBasicMaterial;
  private readonly wallMaterial: THREE.MeshBasicMaterial;
  private readonly lightFade: Float32Array;
  private readonly lightBase: Float32Array;
  private readonly lightColour: THREE.BufferAttribute;
  private readonly disposables: { dispose(): void }[] = [];
  private lit = 1;
  private time = 0;

  /**
   * `origin` is where the arch's passage comes out through the cliff (on the floor), `out` the way out from it (across
   * the enormous tunnel), `side` across the arch; `stone` the chamber's rock material (the cliff and ledge are rock).
   */
  constructor(origin: THREE.Vector3, out: THREE.Vector3, side: THREE.Vector3, stone: THREE.Material, arch: { half: number; height: number }) {
    // (a place in the tunnel's own terms: `a` metres out across it, `t` along it, `y` up)
    const at = (a: number, t: number, y: number): THREE.Vector3 => new THREE.Vector3(origin.x + out.x * a + side.x * t, y, origin.z + out.z * a + side.z * t);
    const turn = Math.atan2(out.x, out.z);
    const parts: THREE.BufferGeometry[] = [];

    // ---- THE CLIFF AND THE LEDGE (lit rock, as the chamber's) ------------------------------------------------------
    {
      const CELL = 2, W = 44, TOP = 34, BOTTOM = -70;
      const positions: number[] = [], colours: number[] = [];
      const colour = new THREE.Color();
      const point = (t: number, y: number): number[] => {
        // (pushed out over the drop by the rock's roughness: lumps, ledges; nearly flat round the arch, so the arch's
        //  passage meets it)
        const n = rock(t * 0.35 + 40, y * 0.35, 3);
        const off = Math.max(0, Math.abs(t) - arch.half - 1, -2 - y, y - arch.height - 1);
        const rough = Math.min(1, off / 4);
        const p = at(0.15 + n * (0.25 + 1.95 * rough) + (y < -3 ? 1.2 * rock(t * 0.08, y * 0.08, 9) : 0), t, y);
        return [p.x, p.y, p.z];
      };
      for (let y = BOTTOM; y < TOP; y += CELL) {
        for (let t = -W; t < W; t += CELL) {
          // (the arch's hole through the cliff)
          if (Math.abs(t + CELL / 2) < arch.half + 0.9 && y + CELL / 2 > -0.5 && y + CELL / 2 < arch.height + 0.6) continue;
          const a = point(t, y), b = point(t + CELL, y), c = point(t, y + CELL), d = point(t + CELL, y + CELL);
          positions.push(...a, ...b, ...c, ...b, ...d, ...c);
        }
      }
      for (let i = 0; i < positions.length; i += 3) {
        const v = 0.13 + 0.12 * rock(positions[i] * 0.3, positions[i + 1] * 0.3, positions[i + 2] * 0.3);
        colour.setRGB(v * 1.05, v, v * 0.93);
        colours.push(colour.r, colour.g, colour.b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
      parts.push(g);
      // the ledge: a slab out from the arch, its far edge broken
      const ledge = new THREE.BoxGeometry(LEDGE.half * 2 + 0.6, LEDGE.thick, LEDGE.out + 1.2, 4, 1, 6);
      const lp = ledge.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < lp.count; i++) {
        // (its underside rough, its far end ragged)
        if (lp.getY(i) < 0) lp.setY(i, lp.getY(i) - rock(lp.getX(i) * 2, 0, lp.getZ(i) * 2) * 0.8);
        if (lp.getZ(i) > (LEDGE.out + 1.2) / 2 - 0.01) lp.setZ(i, lp.getZ(i) - rock(lp.getX(i) * 3, lp.getY(i) * 3, 5) * 0.7);
      }
      ledge.applyMatrix4(new THREE.Matrix4().makeRotationY(turn));
      const mid = at((LEDGE.out + 1.2) / 2 - 1.2, 0, -LEDGE.thick / 2);
      ledge.translate(mid.x, mid.y, mid.z);
      const ledgeFlat = ledge.toNonIndexed();
      ledge.dispose();
      ledgeFlat.deleteAttribute('uv');
      ledgeFlat.deleteAttribute('normal');
      const n = (ledgeFlat.attributes.position as THREE.BufferAttribute).count;
      const lc = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { lc[i * 3] = 0.24; lc[i * 3 + 1] = 0.22; lc[i * 3 + 2] = 0.2; }
      ledgeFlat.setAttribute('color', new THREE.BufferAttribute(lc, 3));
      parts.push(ledgeFlat);
      // the arch's passage through the wall: its two sides and its roof
      for (const s of [-1, 1]) {
        const wall = new THREE.BoxGeometry(0.6, arch.height + 0.6, 1.8);
        wall.applyMatrix4(new THREE.Matrix4().makeRotationY(turn));
        const p = at(-0.4, s * (arch.half + 0.3), (arch.height + 0.6) / 2);
        wall.translate(p.x, p.y, p.z);
        const flat = wall.toNonIndexed(); wall.dispose();
        flat.deleteAttribute('uv'); flat.deleteAttribute('normal');
        const k = (flat.attributes.position as THREE.BufferAttribute).count;
        flat.setAttribute('color', new THREE.BufferAttribute(new Float32Array(k * 3).fill(0.27), 3));
        parts.push(flat);
      }
    }
    const rockMesh = new THREE.Mesh(mergeGeometries(parts), stone);
    for (const p of parts) p.dispose();
    rockMesh.geometry.computeVertexNormals();
    rockMesh.name = 'abyss cliff and ledge';
    this.group.add(rockMesh);
    this.disposables.push(rockMesh.geometry);

    // ---- THE ENORMOUS TUNNEL: silhouettes in flat, hazed colours (no lights, no fog: one draw) ---------------------
    const random = seeded(2026);
    const shapes: THREE.BufferGeometry[] = [];
    const block = (w: number, h: number, d: number, centre: THREE.Vector3, base: number, twist = 0): void => {
      const box = new THREE.BoxGeometry(w, h, d).toNonIndexed();
      box.deleteAttribute('uv'); box.deleteAttribute('normal');
      box.applyMatrix4(new THREE.Matrix4().makeRotationY(turn + twist));
      box.translate(centre.x, centre.y, centre.z);
      const k = (box.attributes.position as THREE.BufferAttribute).count;
      const c = new Float32Array(k * 3), colour = new THREE.Color();
      const pos = box.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < k; i++) {
        // (the top faces a touch lighter, the undersides darker: shape without lights)
        hazed(centre.distanceTo(origin), new THREE.Color(base), colour);
        const up = pos.getY(i) > centre.y ? 1.18 : 0.8;
        c[i * 3] = colour.r * up; c[i * 3 + 1] = colour.g * up; c[i * 3 + 2] = colour.b * up;
      }
      box.setAttribute('color', new THREE.BufferAttribute(c, 3));
      shapes.push(box);
    };
    const dots: number[] = [], dotColours: number[] = [];
    const dot = (p: THREE.Vector3, warm: boolean): void => {
      dots.push(p.x, p.y, p.z);
      if (warm) dotColours.push(1, 0.72, 0.38); else dotColours.push(0.45, 0.9, 1);
    };
    // BRIDGES spanning it at different depths, each with a support arch under it and lights along its edges
    const bridges = [
      { t: -36, y: -13, w: 3.2 }, { t: 24, y: -34, w: 2.6 }, { t: -96, y: -58, w: 4.2 },
      { t: 128, y: -88, w: 3 }, { t: -215, y: -112, w: 5 }, { t: 290, y: -42, w: 3.4 }, { t: -340, y: -70, w: 4 },
    ];
    for (const b of bridges) {
      block(b.w, 1.6, ACROSS, at(ACROSS / 2, b.t, b.y), 0x10161e);
      // (rails, and a pier halfway, down into the dark)
      block(0.25, 1.0, ACROSS, at(ACROSS / 2, b.t + b.w / 2, b.y + 1.2), 0x141b24);
      block(0.25, 1.0, ACROSS, at(ACROSS / 2, b.t - b.w / 2, b.y + 1.2), 0x141b24);
      block(b.w * 1.6, DEEP + b.y, b.w * 1.4, at(ACROSS * (0.3 + random() * 0.4), b.t, (b.y - DEEP) / 2), 0x0c1118);
      for (let a = 3; a < ACROSS; a += 6) { dot(at(a, b.t + b.w / 2 + 0.2, b.y + 1.1), random() < 0.7); dot(at(a, b.t - b.w / 2 - 0.2, b.y + 1.1), random() < 0.7); }
    }
    // TOWERS rising from the deep, stepped toward their tops, lit windows up their faces
    for (let k = 0; k < 22; k++) {
      const t = (random() - 0.5) * LONG * 0.95, a = 14 + random() * (ACROSS - 22);
      if (Math.abs(t) < 34 && a < 70) continue;   // (none right in front of the ledge: the view out and down stays open)
      const w = 6 + random() * 14, top = -70 + random() * 95;
      const h = top + DEEP;
      block(w, h, w * (0.7 + random() * 0.6), at(a, t, -DEEP + h / 2), 0x0b1017, random() * 0.6);
      block(w * 0.6, 8 + random() * 10, w * 0.5, at(a, t, top + 5), 0x0d131b, random() * 0.6);
      // (lit windows in rows and columns on the face toward the ledge: lights in order read as built, scattered ones
      //  read as rain)
      const warm = random() < 0.5, cols = 1 + Math.floor(random() * 3), rows = 3 + Math.floor(random() * 8);
      const fromY = -DEEP + h * (0.2 + random() * 0.3);
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        if (random() < 0.3) continue;
        dot(at(a - w / 2 - 0.3, t + (c - (cols - 1) / 2) * Math.min(3, w / 4), fromY + r * 4.5), warm);
      }
      dot(at(a, t, top + 14), false);
    }
    const shapeMesh = new THREE.Mesh(mergeGeometries(shapes), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    for (const s of shapes) s.dispose();
    shapeMesh.name = 'abyss structures';
    this.group.add(shapeMesh);
    this.disposables.push(shapeMesh.geometry, shapeMesh.material as THREE.Material);

    // ---- ITS FAR WALL: faint bands of light (a picture made in code, repeated along it) ---------------------------
    {
      const canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = 256;
      const g = canvas.getContext('2d');
      if (g) {
        const grad = g.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, '#05080d'); grad.addColorStop(0.6, '#0c1726'); grad.addColorStop(1, '#16314a');
        g.fillStyle = grad;
        g.fillRect(0, 0, 512, 256);
        for (let k = 0; k < 7; k++) {
          const y = 40 + k * 30 + random() * 10;
          g.fillStyle = `rgba(90, 170, 230, ${0.05 + random() * 0.12})`;
          g.fillRect(0, y, 512, 1 + random() * 2);
        }
        // (lit openings in the far wall: short rows along its bands, not scattered)
        for (let k = 0; k < 14; k++) {
          const y = 70 + Math.floor(random() * 7) * 26, x0 = random() * 470, n = 3 + Math.floor(random() * 7);
          g.fillStyle = random() < 0.5 ? 'rgba(255, 190, 110, 0.55)' : 'rgba(130, 220, 255, 0.5)';
          for (let i = 0; i < n; i++) g.fillRect(x0 + i * 5, y, 2, 2);
        }
      }
      const picture = new THREE.CanvasTexture(canvas);
      picture.colorSpace = THREE.SRGBColorSpace;
      picture.wrapS = THREE.RepeatWrapping;
      picture.repeat.set(6, 1);
      this.wallMaterial = new THREE.MeshBasicMaterial({ map: picture, fog: false });
      const wall = new THREE.PlaneGeometry(LONG * 1.4, DEEP + 110);
      wall.applyMatrix4(new THREE.Matrix4().makeRotationY(turn + Math.PI));
      const p = at(ACROSS, 0, -DEEP + (DEEP + 110) / 2);
      wall.translate(p.x, p.y, p.z);
      const mesh = new THREE.Mesh(wall, this.wallMaterial);
      mesh.name = 'abyss far wall';
      this.group.add(mesh);
      this.disposables.push(wall, picture, this.wallMaterial);
    }

    // ---- THE GLOW FAR BELOW: a long blue light along its floor (added on, so it brightens what is in front of it) --
    {
      const canvas = document.createElement('canvas');
      canvas.width = 64; canvas.height = 256;
      const g = canvas.getContext('2d');
      if (g) {
        // (brightest along its middle line, across; fading out toward both far ends, along)
        const across = g.createLinearGradient(0, 0, 64, 0);
        across.addColorStop(0, 'rgba(0, 0, 0, 0)'); across.addColorStop(0.35, 'rgba(40, 110, 200, 0.5)');
        across.addColorStop(0.5, 'rgba(110, 200, 255, 0.95)'); across.addColorStop(0.65, 'rgba(40, 110, 200, 0.5)'); across.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = across;
        g.fillRect(0, 0, 64, 256);
        g.globalCompositeOperation = 'destination-in';
        const along = g.createLinearGradient(0, 0, 0, 256);
        along.addColorStop(0, 'rgba(0, 0, 0, 0)'); along.addColorStop(0.3, 'rgba(0, 0, 0, 1)'); along.addColorStop(0.7, 'rgba(0, 0, 0, 1)'); along.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = along;
        g.fillRect(0, 0, 64, 256);
      }
      const picture = new THREE.CanvasTexture(canvas);
      picture.colorSpace = THREE.SRGBColorSpace;
      this.glowMaterial = new THREE.MeshBasicMaterial({ map: picture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const glow = new THREE.PlaneGeometry(ACROSS * 1.1, LONG);
      glow.rotateX(-Math.PI / 2);
      glow.applyMatrix4(new THREE.Matrix4().makeRotationY(turn + Math.PI / 2));
      const p = at(ACROSS * 0.55, 0, -DEEP + 1);
      glow.translate(p.x, p.y, p.z);
      const mesh = new THREE.Mesh(glow, this.glowMaterial);
      mesh.renderOrder = 1;
      this.group.add(mesh);
      this.disposables.push(glow, picture, this.glowMaterial);
    }

    // ---- THE TINY LIGHTS (for scale: each a few pixels, warm or cold) -----------------------------------------------
    {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
      this.lightBase = new Float32Array(dotColours);
      this.lightColour = new THREE.Float32BufferAttribute(dotColours.slice(), 3);
      g.setAttribute('color', this.lightColour);
      this.lightFade = new Float32Array(dots.length / 3);
      for (let i = 0; i < this.lightFade.length; i++) this.lightFade[i] = random();
      this.lightsMaterial = new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
      const points = new THREE.Points(g, this.lightsMaterial);
      points.name = 'abyss lights';
      this.group.add(points);
      this.disposables.push(g, this.lightsMaterial);
    }
  }

  /** Its lights, 0 (all out) .. 1 (on): as they go out, the tiny lights die in a wave and the glow below fades. */
  setLights(level: number): void { this.lit = Math.max(0, Math.min(1, level)); }

  update(dt: number): void {
    this.time += dt;
    const l = this.lit;
    // (each tiny light goes out at its own moment of the fade; they twinkle a little while on)
    const c = this.lightColour.array as Float32Array;
    for (let i = 0; i < this.lightFade.length; i++) {
      const on = l >= 1 ? 1 : Math.max(0, Math.min(1, (l - this.lightFade[i] * 0.9) * 8));
      const tw = 0.8 + 0.2 * Math.sin(this.time * (1 + this.lightFade[i] * 3) + i);
      for (let k = 0; k < 3; k++) c[i * 3 + k] = this.lightBase[i * 3 + k] * on * tw;
    }
    this.lightColour.needsUpdate = true;
    this.glowMaterial.opacity = 0.85 * l;
    this.wallMaterial.color.setScalar(Math.max(0.02, l));
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }
}
