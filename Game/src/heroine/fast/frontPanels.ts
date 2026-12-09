// ============================================================================
// frontPanels.ts -- PANELS DRAWN LIVE ON THE FRONT OF HER SUIT from a small
// picture, so their edges are clean at any texture size (the green and gold
// catsuit's gold bodice, belly shield and copper straps: looks/greenGoldSuit.ts).
//
// WHY NOT PAINT. A shape painted on her by the builder is only as fine as her
// skin's points: the bronze catsuit's painted sweetheart, cups and seams had
// "rough, wandering edges" (Joshua, 2026-11-20) and were taken off; and baked
// into her outfit picture, which the phone draws at 1024 pixels a side, a curve
// steps on the picture's pixels. So, as her live band and her emblem are, these
// panels are drawn by her skin's shader for every pixel.
//
// HOW. The panels are a picture seen FROM HER FRONT, as on a design sheet: its
// width runs across her (metres to her left and right of her middle), its height
// up her trunk (0 her hip joints, 1 the base of her neck: the same measure her
// painted suits use, paintMask.ts `trunkPlace`). Each of its three channels is a
// SIGNED DISTANCE (scripts/make_green_gold_stencil.py): not "is this pixel inside
// the shape" but "how far inside (or outside) the shape's edge it is", 128 on the
// edge. Blended between its pixels that distance still crosses the edge on a
// smooth line, so the edge drawn is a clean curve even far finer than the
// picture's own pixels, and it is drawn over about one screen pixel (sharp, never
// stepped) whatever the distance.
//   red    the main panels (gold); a band just OUTSIDE their edge is the outline (copper)
//   green  more panels in the outline's colour (the copper straps)
//   blue   thin lines drawn over the main panels (the green seam and ribs)
// It is laid on by WHERE HER SKIN WAS AS BAKED (shapedBody.ts `knitRest`), so it
// rides her skin as she moves and stretches with her belly, as her painted suit
// does; and only on her suit's cloth that faces forward (never her skin, her
// back, or an arm: the points her arms' bones carry are left out, as two tones
// find them, outfitMaterial.ts `setToneArms`).
// ============================================================================
import * as THREE from 'three';

/** One look's front panels (looks/gear.ts `clothShine.frontPanels`). */
export interface FrontPanelStyle {
  /** The picture (in public/), made by its script. */
  readonly file: string;
  /** How far across her the picture reaches each side of her middle (metres), and the trunk heights at its bottom and top. */
  readonly halfWidth: number;
  readonly bottom: number;
  readonly top: number;
  /** How many millimetres one step of a channel's value is (the script's `MM_PER_STEP`). */
  readonly mmPerStep: number;
  /** The main panels' colour (red), the outline's and the second panels' (green), and the lines' (blue) ('#rrggbb'). */
  readonly main: string;
  readonly outline: string;
  readonly lines: string;
  /** How wide the outline round the main panels is (metres). */
  readonly outlineWidth: number;
  /** The main panels' and outline's roughness and metalness (they are armour-like: their own shine). */
  readonly roughness: number;
  readonly metalness: number;
  /**
   * DRAWN OVER HER BARE SKIN TOO (2026-12-08, the crop jacket's hem band, Joshua: "check under the breasts... it gets off
   * with a larger belly"): left out, panels are drawn only on her suit's cloth. With it, a panel's edge may lie on bare
   * skin as baked (the jacket's live hem band reaches below the jacket's baked edge and hides it), and her skin's own
   * pores, shine and wet look are left off under it (skinTexture.ts, skinShine.ts: `GDM_PANELS_SKIN`).
   */
  readonly onSkin?: boolean;
  /**
   * LAID ON HER SHAPE AS IT IS NOW, NOT AS BAKED (2026-12-08, the crop jacket's hem under her bust). Left out, panels
   * ride her skin (laid on where it was as baked) and stretch with her belly, as paint does. But over a big belly the
   * builder's belly shape moves the skin under her bust unevenly (measured at 200 %: each point up to a centimetre off
   * its neighbours, and the skin just under the hem pushed out over it), so anything laid on her skin there, paint or
   * panel, came out in teeth. With this the panels are a picture on her shape as it is NOW (her points before her
   * bones move them): their edges are level cuts across her, clean at any belly. At her baked belly the two are the same.
   */
  readonly onShapeNow?: boolean;
}

/** Where the panels lie on her skin as baked (her model's units): see `frontPanelFrame`. */
export interface FrontPanelFrame {
  /** Her hip joints' middle (the picture's 0 height, its middle across). */
  readonly origin: THREE.Vector3;
  /** Her left (unit), her up (unit), the way she faces (unit). */
  readonly left: THREE.Vector3;
  readonly up: THREE.Vector3;
  readonly forward: THREE.Vector3;
  /** Her model's units in a metre, and her trunk's length (hip joints to the base of her neck) in her model's units. */
  readonly unitsPerMetre: number;
  readonly trunk: number;
}

/** The frame, from where her hip joints, the base of her neck and her shoulders were bound (emblem.ts `jointAtBind`). */
export function frontPanelFrame(hipL: THREE.Vector3, hipR: THREE.Vector3, neck: THREE.Vector3, shoulderL: THREE.Vector3, shoulderR: THREE.Vector3, unitsPerMetre: number): FrontPanelFrame {
  const up = new THREE.Vector3(0, 1, 0);
  const left = new THREE.Vector3().subVectors(shoulderL, shoulderR).setY(0).normalize();
  // (her left turned about her up: the way she faces, whichever way her model was made facing)
  const forward = new THREE.Vector3().crossVectors(left, up).normalize();
  const origin = new THREE.Vector3().addVectors(hipL, hipR).multiplyScalar(0.5);
  return { origin, left, up, forward, unitsPerMetre, trunk: Math.max(1e-6, neck.y - origin.y) };
}

/**
 * THE PANELS IN HER SHADER (outfitMaterial.ts puts it right after her colour is read, before the prints, so a print
 * laid on the main panels' colour -- the gold glitter -- covers them too). `panelsMain` and `panelsOutline` (0..1) say
 * how much of each is here, for her shine. `panelsCloth` is whether her cloth is here (her roughness picture).
 */
export const FRONT_PANELS_GLSL = `
#ifdef GDM_PANELS_NOW
#define PANELS_AT vKnitPos
#else
#define PANELS_AT vKnitRest
#endif
vec3 panelsD = PANELS_AT - panelsOrigin;
vec2 panelsUv = vec2(dot(panelsD, panelsLeft) / panelsUnits / (2.0 * panelsHalfWidth) + 0.5,
  (dot(panelsD, panelsUp) / panelsTrunk - panelsBottom) / (panelsTop - panelsBottom));
// (which way her skin faced AS BAKED, from how her baked place changes from this pixel to the next: on her front, not
//  her back. Not the way it faces now: over a big bump the sides of the shield face sideways now, and a test on that
//  faded the gold out across her bump, where paint would have stayed; laid on her shape now, \`onShapeNow\`, as it is now)
vec3 panelsRestN = cross(dFdx(PANELS_AT), dFdy(PANELS_AT));
panelsRestN *= sign(dot(panelsRestN, vKnitNormal)) / max(length(panelsRestN), 1e-20);
float panelsHere = step(0.0, panelsUv.x) * step(panelsUv.x, 1.0) * step(0.0, panelsUv.y) * step(panelsUv.y, 1.0)
  * smoothstep(0.0, 0.12, dot(panelsRestN, panelsForward))
  * max(panelsOnSkin, smoothstep(0.58, 0.62, texture2D(roughnessMap, vRoughnessMapUv).g))
  * (1.0 - clamp(vToneArm * 1.6 - 0.3, 0.0, 1.0));
vec3 panelsRead = texture2D(panelsMap, clamp(panelsUv, 0.0, 1.0)).rgb;
// (each channel's distance in metres: 0.5 its edge, as the script wrote it)
vec3 panelsDist = (panelsRead - 0.50196) * 255.0 * panelsMetresPerStep;
// (a metre of her skin seen on screen: how many metres one screen pixel spans here, to draw each edge over one pixel)
float panelsPixel = max(length(fwidth(PANELS_AT)) / panelsUnits, 1e-5);
float panelsMain = clamp(panelsDist.r / panelsPixel + 0.5, 0.0, 1.0) * panelsHere;
float panelsOutline = max(clamp((panelsDist.r + panelsOutlineWidth) / panelsPixel + 0.5, 0.0, 1.0) * panelsHere - panelsMain,
  clamp(panelsDist.g / panelsPixel + 0.5, 0.0, 1.0) * panelsHere * (1.0 - panelsMain));
float panelsLine = clamp(panelsDist.b / panelsPixel + 0.5, 0.0, 1.0) * panelsMain;
diffuseColor.rgb = mix(diffuseColor.rgb, panelsOutlineColour, panelsOutline);
diffuseColor.rgb = mix(diffuseColor.rgb, panelsMainColour, panelsMain);
diffuseColor.rgb = mix(diffuseColor.rgb, panelsLineColour, panelsLine);
float panelsArmour = max(panelsMain - panelsLine, panelsOutline);
// (how much of a panel is drawn here over her BARE skin as baked: her skin's own normal is let go of there)
float panelsOverSkin = max(panelsMain, panelsOutline) * panelsOnSkin * (1.0 - smoothstep(0.58, 0.62, texture2D(roughnessMap, vRoughnessMapUv).g));
`;
