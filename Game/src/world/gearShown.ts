// ============================================================================
// gearShown.ts -- HER BELT, HOLSTERS, POUCHES AND HOLSTERED GUNS SHOWN ON HER, OR NOT.
//
// First made for the Fishers' home (homeLife.ts: the belt off at the nightstand for the night, on again after), used at
// A.R.C.H. headquarters too since v0.2.214 (Joshua, 2026-12-23: "remove the guns and belt and could add like on a
// hanging rack similar to the house"; world/prologue/beltRack.ts). Nothing is taken off her skeleton: the gear is only
// not drawn (nor its shadow), so it goes back on in a frame. One of these for each character, told every frame, so a
// body made again (an outfit changed) is put right too.
// ============================================================================
import * as THREE from 'three';
import type { HeroineHands } from '../core/contracts';

/** What it needs of a body. */
export interface GearWearer {
  readonly hands?: HeroineHands;
  /** her belt gear (beltGear.ts): what is drawn of it, and a painted shirt's hem band drawn in the belt's own mesh */
  readonly gear?: { readonly meshes: readonly THREE.Object3D[]; readonly hem: { readonly material: THREE.Material } | null };
}

export class GearShown {
  /** What was shown of the gear before it came off (an outfit with no pouches keeps them hidden when it goes back on). */
  private readonly was = new Map<THREE.Object3D, boolean>();
  private gunsHidden = false;

  /**
   * Her belt, holsters, pouches and their clips (beltGear.ts `meshes`; a painted shirt's hem band in the belt's own mesh
   * stays), and the guns in their holsters. What was hidden by the outfit stays hidden.
   */
  set(body: GearWearer, shown: boolean): void {
    const g = body.gear, hands = body.hands;
    if (!g) return;
    const hem = g.hem?.material ?? null;
    for (const m of g.meshes) {
      if (!this.was.has(m)) { if (shown) continue; this.was.set(m, m.visible); }
      const mesh = m as THREE.Mesh;
      if (hem && Array.isArray(mesh.material)) {
        // (the belt and the shirt's hem band are one mesh: only the belt's own material is hidden)
        for (const mat of mesh.material) if (mat !== hem) mat.visible = shown;
      } else m.visible = shown ? this.was.get(m)! : false;
    }
    if (shown) this.was.clear();
    if (!hands) return;
    for (const hand of ['left', 'right'] as const) {
      const holster = hands.holster(hand);
      const gun = hands.gun(hand);
      if (!holster) continue;
      if (!shown) { if (gun.parent === holster.bone) gun.visible = false; else if (!gun.visible && gun.parent !== holster.bone) gun.visible = true; }
      else if (gun.parent === holster.bone && !gun.visible && this.gunsHidden) gun.visible = true;
    }
    this.gunsHidden = !shown;
  }
}
