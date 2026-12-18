// ============================================================================
// shirtHemBake.ts -- THE BAKE'S HALF OF A PAINTED SHIRT'S LIVE HEM (liveHem.ts
// says what it is and why). Which of a look's layers is the drawn shirt, the
// look with that shirt's stitched band left out of its paint, the builder's
// numbers for the hem, and each point's height over the hem.
// ============================================================================
import * as THREE from 'three';
import { SHIRT_HEM_BAND, hasNoHem, isCutTop } from '@charb/sarahlab/topCut';
import { BAND_SHADE, type CoverageParams } from '@charb/sarahlab/paintTemplates';
import { CUT_SEAM } from '@charb/sarahlab/fabricPanel';
import { HEM_BAND } from '@charb/sarahlab/hemBand';
import { AUX_ATTRIBUTE } from '@charb/sarahlab/fabricMaterial';
import { HEM_FAR, type ShirtHemLook } from '../heroine/liveHem';

/** A layer as a look's clothes hold it (only what is read here). */
interface LayerLike {
  readonly choice?: { readonly fabric?: unknown } | null;
  readonly template?: { readonly id: string; readonly params: Partial<CoverageParams> & { readonly band?: { readonly hem?: number } } } | null;
}

/**
 * HER DRAWN SHIRT: the top-most painted layer cut as a drawn top with a hem (Char_B topCut.ts `isCutTop`, not a
 * one-piece: the catsuits end at their legs) and worn in a fabric -- the cut the builder's room draws and lays its hem
 * band on. Its layer (0 first), and the stitched band the builder gives it: its template's own, or, for a shirt with a
 * LENGTH, `SHIRT_HEM_BAND` (Char_B paintTemplates.ts `templateCut`); none for a crop tee unless it asks.
 */
export function drawnShirtOf(clothes: unknown): { readonly layer: number; readonly band: number; readonly slip: boolean } | null {
  const layers = ((clothes as { layers?: readonly (LayerLike | null)[] } | null)?.layers ?? []);
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i], p = l?.template?.params;
    if (!l?.choice?.fabric || !p) continue;
    const params = p as CoverageParams;
    if (!isCutTop(params) || hasNoHem(params)) continue;
    const own = p.band?.hem;
    const long = p.length !== null && p.length !== undefined;
    return { layer: i, band: own ?? (long ? SHIRT_HEM_BAND : 0), slip: !long };
  }
  return null;
}

/**
 * The look's clothes with that shirt's stitched band left out of its paint (`band.hem` 0: the game draws it), for the
 * bake. Its hem's edge is not moved by it (the band is drawn inside the edge: Char_B fabricMaterial.ts `band()`).
 */
export function withoutPaintedHemBand(clothes: unknown, layer: number): unknown {
  const c = clothes as { layers: (LayerLike | null)[] };
  const layers = c.layers.map((l, i) => {
    if (i !== layer || !l?.template) return l;
    const params = l.template.params;
    return { ...l, template: { ...l.template, params: { ...params, band: { ...(params.band ?? {}), hem: 0 } } } };
  });
  return { ...c, layers };
}

/** The builder's numbers for a hem whose stitched band is this deep (Char_B topCut.ts, paintTemplates.ts, fabricPanel.ts, hemBand.ts). */
export function shirtHemLook(band: number, slip = false): ShirtHemLook {
  return { band, shade: BAND_SHADE, seam: [CUT_SEAM.dark, CUT_SEAM.halfWidth], roll: [HEM_BAND.roll.m, HEM_BAND.roll.rad], ...(slip ? { slip: true } : {}) };
}

/**
 * EACH POINT'S HEIGHT OVER THE HEM, metres, as the builder's shader works it out for a painted shirt's hem at a belly
 * where it is level (Char_B fabricMaterial.ts `fabricCutAt`: its rest height, plus its slip off her frame, less the
 * hem's height), on her skin as the room has it now (`fabricRest`, `fabricSlip`). Her arms' points (the aux attribute's
 * z, the builder's "this is limb skin", over a half) are written HEM_FAR: the builder cuts their paint by its sleeves.
 * Null if her skin has not got the numbers (no drawn top worn).
 */
export function hemHeights(skin: THREE.Mesh, hemY: number, unitsPerMetre: number): { readonly over: Float32Array; readonly trunk: number } | null {
  const g = skin.geometry;
  const rest = g.getAttribute('fabricRest') as THREE.BufferAttribute | undefined, slip = g.getAttribute('fabricSlip') as THREE.BufferAttribute | undefined;
  const aux = g.getAttribute(AUX_ATTRIBUTE) as THREE.BufferAttribute | undefined;
  if (!rest || !slip) return null;
  const n = rest.count, over = new Float32Array(n);
  let trunk = 0;
  for (let v = 0; v < n; v++) {
    if (aux && aux.getZ(v) >= 0.5) { over[v] = HEM_FAR; continue; }
    over[v] = (rest.getY(v) + slip.getY(v) - hemY) / unitsPerMetre;
    trunk++;
  }
  return { over, trunk };
}
