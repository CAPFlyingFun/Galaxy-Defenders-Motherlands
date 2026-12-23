// ============================================================================
// rockNoise.ts -- THE SHAPE OF BROKEN ROCK, as numbers: repeatable noise, and how far a rock face stands back from the smooth
// wall it was cut from (the passage's walls, the cliff over the drop). The same place always gives the same rock.
// ============================================================================

/** A repeatable 0..1 number for a whole-numbered spot in space. */
export function hash3(x: number, y: number, z: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth "value noise", 0..1: the hashed numbers at the corners round (x, y, z), blended smoothly. */
export function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const face = (dz: number): number => {
    const a = hash3(xi, yi, zi + dz), b = hash3(xi + 1, yi, zi + dz), c = hash3(xi, yi + 1, zi + dz), d = hash3(xi + 1, yi + 1, zi + dz);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const near = face(0);
  return near + (face(1) - near) * w;
}

/** Three layers of it, big lumps to small (0..1). */
export function rock(x: number, y: number, z: number): number {
  return 0.55 * noise3(x * 0.7, y * 0.7, z * 0.7) + 0.3 * noise3(x * 1.9, y * 1.9, z * 1.9) + 0.15 * noise3(x * 4.3, y * 4.3, z * 4.3);
}

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** What `beds` works out: how far back the face stands (0..1), and which bed it is in (for its colour). */
export interface Bed { back: number; id: number }
/**
 * BEDDED ROCK, as it breaks: level layers of uneven thickness, each split along it into lengths, each length standing back by its own
 * amount, its upper edge a small shelf. `s` along the face, `y` up it (metres); `thick` about how thick a bed is.
 */
export function beds(s: number, y: number, thick: number, seed: number, out: Bed): Bed {
  // (the beds are not quite level: they roll slowly along the face)
  const up = y / thick + 1.3 * (noise3(s * 0.16, 3.1, seed) - 0.5) + 0.35 * (noise3(s * 0.9, y * 0.9, seed + 5) - 0.5);
  const k = Math.floor(up), f = up - k;
  const at = (bed: number): number => {
    // (broken along it every couple of metres, each bed in its own places)
    const along = s / (thick * 4.6) + hash3(bed, seed, 3) * 9 + 0.2 * noise3(s * 1.7, bed, seed);
    const part = Math.floor(along), g = along - part;
    const here = hash3(bed, part, seed), next = hash3(bed, part + 1, seed);
    return here + (next - here) * smooth(0.86, 0.98, g);
  };
  const mine = at(k), under = at(k - 1);
  out.back = under + (mine - under) * smooth(0, 0.2, f);
  out.id = hash3(k, seed, 11);
  return out;
}
