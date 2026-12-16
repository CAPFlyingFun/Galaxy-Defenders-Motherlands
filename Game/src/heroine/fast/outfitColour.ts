// ============================================================================
// outfitColour.ts -- AN OUTFIT'S COLOUR CHANGED IN PLACE, AT ONCE.
//
// Joshua, 2026-12-15, of Mary's M1 and John's black suit in orange, green, blue...: "can those be customized later and
// not baked maybe using like a color swap in-game?"; offered any colour and an instant change: "Yeah, can do for GDM and
// if it works well, and add to TOTL."
//
// HOW (looks/palettes.ts): her SKIN's part was live already -- her shader moves her accent's share of each texel to the
// new colour (outfitMaterial.ts `setPaletteNow`: the palette's shift, her side band, the A.R.C.H. emblem). Her 3D GEAR
// (belt fittings and buckle, holster and pouch trim, the clips, the guns' glow, the boots' band and stripes, John's
// soles) was made in the colour asked for, so until now a change made her again (a few seconds' freeze).
//
// Now a look that takes a palette has its gear made in a far-off KEY colour, one no gear is ever painted in. Right
// after, `findAccentParts` walks her gear once and writes down every place that colour landed: a material's colour or
// glow, and each point of a piece painted point by point (her boots, her belt). `set` then paints those places in any
// colour, as often as asked: a few thousand numbers, well under a millisecond. Nothing is made again.
//
// SOLES: John's boot soles are a dark shade of his trim (gear.ts `johnSuitGear`): made with the key they come out the
// key's shade, written down as a second kind, and painted the shade of the new colour (worked out by the gear's own
// rule, so his own neon's soles keep their own colour).
// ============================================================================

import * as THREE from 'three';

/**
 * THE KEY: the colour her gear is made in when its colour can change, so every place painted in her accent can be found
 * again. A far-off magenta no outfit's gear uses (the exports' keys are the colour cube's corners: this is not one).
 */
export const OUTFIT_KEY = '#fe02fc';

/**
 * How near a colour must be to the key to be the key, in sRGB steps of 255 (summed over red, green and blue): a point's
 * colour kept as 8-bit numbers is off by up to one step each.
 */
const NEAR_STEPS = 6;

/** The places one colour landed in her gear, and how to paint them again. */
export interface AccentParts {
  /** How many places were found (materials and points): for the console, and to know there is anything to do. */
  readonly found: { readonly materials: number; readonly points: number; readonly solePoints: number };
  /**
   * Paint them: her accent in `accent`, and (when her look has accent-coloured soles) her soles in `sole`. Both
   * '#rrggbb', as a look's colours are written.
   */
  set(accent: string, sole: string | null): void;
}

/** One material's colour or glow that is her accent (or her soles' shade). */
interface MaterialPlace {
  readonly material: THREE.MeshStandardMaterial;
  readonly which: 'color' | 'emissive';
  readonly sole: boolean;
}

/** One piece's points painted in her accent (or her soles' shade): its colour attribute and which of its points. */
interface PointPlace {
  readonly colours: THREE.BufferAttribute;
  readonly accent: Uint32Array;
  readonly sole: Uint32Array;
}

/** Whether two colours are the same, in sRGB steps (a colour kept in a material or a piece's points is in linear light). */
function same(a: THREE.Color, b: THREE.Color): boolean {
  const x = a.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace), y = b.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  return (Math.abs(x.r - y.r) + Math.abs(x.g - y.g) + Math.abs(x.b - y.b)) * 255 <= NEAR_STEPS;
}

/**
 * Walk her gear and write down every place painted in the key (and in the key's sole shade, if her look has one).
 *
 * @param roots    what to walk: her root (her guns hang from her hand bones, her belt and boots from her skeleton)
 * @param skip     meshes not to look at (her skin, which is coloured by her pictures, not by the key)
 * @param key      the key colour her gear was made in ('#rrggbb')
 * @param soleKey  her soles' shade of the key, or null when her soles do not follow her accent
 */
export function findAccentParts(roots: readonly THREE.Object3D[], skip: ReadonlySet<THREE.Object3D>, key: string, soleKey: string | null): AccentParts {
  const keyColour = new THREE.Color(key), soleColour = soleKey ? new THREE.Color(soleKey) : null;
  const materials: MaterialPlace[] = [];
  const points: PointPlace[] = [];
  // (a material or a colour list shared by several meshes is written down once: the clips share their materials)
  const seenMaterials = new Set<THREE.Material>(), seenColours = new Set<THREE.BufferAttribute | THREE.InterleavedBufferAttribute>();
  const c = new THREE.Color();
  for (const root of roots) {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh || skip.has(mesh)) return;
      // 1. its materials: a colour or a glow in the key
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (!m || seenMaterials.has(m)) continue;
        seenMaterials.add(m);
        const standard = m as THREE.MeshStandardMaterial;
        for (const which of ['color', 'emissive'] as const) {
          const colour = standard[which] as THREE.Color | undefined;
          if (!colour?.isColor) continue;
          if (same(colour, keyColour)) materials.push({ material: standard, which, sole: false });
          else if (soleColour && same(colour, soleColour)) materials.push({ material: standard, which, sole: true });
        }
      }
      // 2. its points' own colours (a piece painted point by point: her boots, her belt)
      const colours = mesh.geometry?.getAttribute('color') as THREE.BufferAttribute | undefined;
      if (!colours || seenColours.has(colours) || !(colours as THREE.BufferAttribute).isBufferAttribute) return;
      seenColours.add(colours);
      const accent: number[] = [], sole: number[] = [];
      for (let v = 0; v < colours.count; v++) {
        c.fromBufferAttribute(colours, v);
        if (same(c, keyColour)) accent.push(v);
        else if (soleColour && same(c, soleColour)) sole.push(v);
      }
      if (accent.length || sole.length) points.push({ colours, accent: Uint32Array.from(accent), sole: Uint32Array.from(sole) });
    });
  }
  const found = {
    materials: materials.length,
    points: points.reduce((n, p) => n + p.accent.length, 0),
    solePoints: points.reduce((n, p) => n + p.sole.length, 0),
  };
  const want = new THREE.Color(), wantSole = new THREE.Color();
  return {
    found,
    set(accent: string, sole: string | null): void {
      want.set(accent);
      wantSole.set(sole ?? accent);
      for (const place of materials) {
        if (place.sole && !sole) continue;
        place.material[place.which].copy(place.sole ? wantSole : want);
      }
      for (const place of points) {
        for (const v of place.accent) place.colours.setXYZ(v, want.r, want.g, want.b);
        if (sole) for (const v of place.sole) place.colours.setXYZ(v, wantSole.r, wantSole.g, wantSole.b);
        place.colours.needsUpdate = true;
      }
    },
  };
}
