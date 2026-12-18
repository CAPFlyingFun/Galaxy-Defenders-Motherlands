// ============================================================================
// liveHem.ts -- A PAINTED SHIRT'S HEM, DRAWN BY THE GAME AS THE BUILDER DRAWS IT
// (v0.2.213; Joshua, 2026-12-17: "did you grab the latest CCBS? If so, can you
// update all the painted shirts for both of them with the bottom hem?")
//
// WHAT THE BUILDER DRAWS (builder v0.9.95, Char_B hemBand.ts `HemBand`): over a
// painted shirt's hem, a band of her own skin's triangles, a hair off her, whose
// every part is drawn FOR EACH PIXEL from one number: how far over the hem that
// pixel is (her rest height plus her slip off her frame, less the hem's height:
// fabricMaterial.ts `fabricCutAt`, a painted shirt's). From that number it draws
//   * its STITCHED BAND, 2 cm, the shirt's own colour a shade darker (BAND_SHADE);
//   * the SEAM along the band's top, a darker line half a millimetre either side,
//     but never thinner than a pixel (its edge is laid over three quarters of the
//     number's change from one pixel to the next);
//   * its FOLD: over its bottom 2.5 mm it is lit as turning under, its facing tipped
//     down along her by up to 0.6 radians.
// That is what makes the builder's hem read at any distance, black on black too.
//
// WHY THE GAME DRAWS IT ITSELF. A bake is a picture: it can keep the paint under
// the band (the builder's level line and its stitched band), but its seam is a
// millimetre wide, and from a few metres off the picture's smaller copies blur it
// away. John's black tee over his black tights showed no hem at all (pictured
// beside the builder's room, 2026-12-17). So now, for a look that asks for it
// (heroineLook.ts `liveHem`):
//   * THE BAKE leaves the stitched band and its seam out of her picture (the
//     shirt's template baked with `band.hem` 0: its hem's edge exactly where it
//     was), and writes for every point of her skin HOW FAR OVER THE HEM IT IS, in
//     metres, by the builder's own numbers on her skin as the room drew her
//     (`hem.bin`; bake/shirtHemBake.ts). Points of her arms, whose paint the
//     builder cuts by its sleeves and not its hem, are written as far over it;
//   * THE GAME blends those numbers over each triangle as the builder's shader
//     blends its own, and draws the band, the seam and the fold with the builder's
//     numbers (outfitMaterial.ts `SHIRT_HEM_GLSL`). The number is the builder's own
//     on every point, blended the same way, so the drawn hem lies on the baked
//     hem's edge; and as her belly grows it rides her skin as the baked paint does.
// ITS SPAN ACROSS THE GROOVE OF HER SEAT (Joshua, 2026-12-17: "Fix the last 3
// things you mentioned"; the builder's HEM_SPAN): the builder lays its band flat
// across a groove of hers, as cloth spans it, so behind her the shirt's hem goes
// straight across the top of her cleft. The game drew it on her skin, which went
// down into the groove: a dark line down through the band. Now the bake page reads
// the builder's own band with its span and without it, and writes, for each of her
// points it lifts, the MOVE across the groove and the facing the band is lit with
// there (`span.bin`; bake/bakeLook.ts `bakeHemSpan`, scripts/make_hem_span.py).
// The game moves her own points by it (outfitMaterial.ts `shirtHemSpan`) as far
// as she stands on her feet, as the builder does: seated, none.
// What is NOT drawn: the 0.8 mm the band stands off her.
// ============================================================================

/** The hem as the game draws it (look.json `shirtHem`; the builder's own numbers, metres and radians). */
export interface ShirtHemLook {
  /** Its stitched band's depth over the hem (0: none, as the builder's ringer: its fold alone). */
  readonly band: number;
  /** How much darker the band is drawn (a share). */
  readonly shade: number;
  /** Its seam: how much darker, and its half width. */
  readonly seam: readonly [number, number];
  /** Its fold: over this much of its bottom, turned under by at most this many radians. */
  readonly roll: readonly [number, number];
  /**
   * A CROP TOP'S HEM (no length), LAID OFF HER SKIN'S SLIP as the builder lays it (Char_B skinSlip.ts): the builder draws
   * a painted top's hem where her points would be had her skin moved smoothly, so over a big belly, which it shapes
   * unevenly point to point, the edge stays a clean line. The game moves each point's height over the hem by how far it
   * has moved up or down since the bake that her skin round it has not (shapedBody.ts `hemSlipAt`), and reads her picture
   * across the baked edge to the line's side (outfitMaterial.ts `shirtHemSlip`). A shirt with a length rides her skin
   * as baked, as before (the builder's is the higher of a level line and her skin's at a big belly).
   */
  readonly slip?: boolean;
}

/** Her model's units a metre, as the bake measured them for the hem (look.json `facts.liveHem`), else her own (1.11142 hers). */
export function hemUnits(facts: Readonly<Record<string, unknown>> | undefined): number | null {
  const u = (facts?.liveHem as { bindUnitsPerMetre?: unknown } | undefined)?.bindUnitsPerMetre;
  return typeof u === 'number' && u > 0 ? u : null;
}

/**
 * Points not on her trunk -- her arms, whose paint the builder cuts by its sleeves -- are written this far over the
 * hem: nothing of the hem is drawn on them. Every number is held to it either way (metres).
 */
export const HEM_FAR = 0.3;
/** hem.bin: one signed 16-bit number a point, in these steps (metres): +-0.33 m. */
export const HEM_STEP = 1e-5;

/** hem.bin from each point's height over the hem (metres; held to +-HEM_FAR). */
export function packHem(over: Float32Array): Uint8Array {
  const out = new Int16Array(over.length);
  for (let i = 0; i < over.length; i++) out[i] = Math.round(Math.max(-HEM_FAR, Math.min(HEM_FAR, over[i])) / HEM_STEP);
  return new Uint8Array(out.buffer);
}

/** Each point's height over the hem (metres) from hem.bin, or null if it is not one for this many points. */
export function unpackHem(bytes: ArrayBuffer, count: number): Float32Array | null {
  if (bytes.byteLength !== count * 2) return null;
  const raw = new Int16Array(bytes), out = new Float32Array(count);
  for (let i = 0; i < count; i++) out[i] = raw[i] * HEM_STEP;
  return out;
}

/**
 * span.bin -> each of her points' move across a groove (three numbers) and the facing the spanned band is lit with
 * there (three more), six a point in her model's own units, 0 where nothing is moved; or null if it is not one for
 * this many points. The file: a count, then for each moved point its number (Uint32) and its six numbers (Float32).
 */
export function unpackHemSpan(bytes: ArrayBuffer, count: number): Float32Array | null {
  if (bytes.byteLength < 4) return null;
  const view = new DataView(bytes), n = view.getUint32(0, true);
  if (bytes.byteLength !== 4 + n * 28) return null;
  const out = new Float32Array(count * 6);
  for (let k = 0; k < n; k++) {
    const o = 4 + k * 28, v = view.getUint32(o, true);
    if (v >= count) return null;
    for (let c = 0; c < 6; c++) out[v * 6 + c] = view.getFloat32(o + 4 + c * 4, true);
  }
  return out;
}
