// ============================================================================
// beltRack.ts -- MARY'S BELT AND GUNS OFF AT A.R.C.H. HEADQUARTERS, HANGING ON A RACK BY HER DESK.
//
// Joshua (2026-12-23), of the prologue's Scene 4: "Let's remove the guns and belt and could add like on a hanging rack
// similar to the house". So she is in the office without them: they hang on a wooden rack on the wall by her desk
// (world/hungBelt.ts: her own belt, holsters, guns and pouches, laid out over two pegs), and, as at the house's
// nightstand, she can put them on there and take them off again: at the rack the prompt says PUT ON BELT, or TAKE OFF
// BELT (story/chapters/maryHeadquarters.ts). Her hands go up to it, it changes places, her hands come back.
//
// Nothing of it is saved: each start of the chapter finds it on the rack.
// ============================================================================
import * as THREE from 'three';
import type { BeltGear } from '../../heroine/fast/beltGear';
import { GearShown, type GearWearer } from '../gearShown';
import { HANG, hangBelt, hangLine, type HungBelt } from '../hungBelt';
import { BELT } from '../../heroine/fast/beltGear';

/** GAME TUNING: the board (metres), how high the belt's middle hangs, and the seconds: she is
 *  given `turn` to face it, her hands `reach` (no more than `most`) to get there, and `back` to come away. */
const RACK = Object.freeze({ wide: 1.12, tall: 0.11, thick: 0.022, height: 1.5, turn: 1.5, reach: 0.55, most: 1.4, back: 0.35 });

/** What it needs of her body. */
export type RackBody = Omit<GearWearer, 'gear'> & { readonly gear?: BeltGear };

export class BeltRack {
  /** The rack on its wall: its frame's x along the wall, y up from the floor, z out into the room. */
  readonly group = new THREE.Group();
  /** Her belt and guns are off her, on the rack. */
  off = true;
  /** What else of the place moves her hands (the mug: hqMug.ts `steady`): told each frame with her body, just before it is posed. */
  alsoStep: ((dt: number, body: RackBody) => void) | null = null;
  private readonly shown = new GearShown();
  private hung: HungBelt | null = null;
  /** The gear the hung copy was made from (another outfit's: made again). */
  private of: BeltGear | null = null;
  private act: { wait: number; t: number; changed: boolean; done: () => void } | null = null;
  private readonly own: { dispose(): void }[] = [];
  private readonly pose = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly into = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.group.name = 'belt rack';
    const wood = new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.7 }), metal = new THREE.MeshStandardMaterial({ color: 0x50545a, roughness: 0.35, metalness: 0.7 });
    // the board: the pegs' line runs along its middle
    const peg = { x: 0, y: 0, slope: 0 };
    hangLine(HANG.peg, peg);
    // (each peg just under the belt where it goes over)
    const pegY = peg.y - (BELT.width / 2 + HANG.pegRadius) * Math.cos(peg.slope), pegX = peg.x + (BELT.width / 2 + HANG.pegRadius) * Math.sin(peg.slope);
    const board = new THREE.BoxGeometry(RACK.wide, RACK.tall, RACK.thick).translate(0, RACK.height + pegY, RACK.thick / 2);
    const boardMesh = new THREE.Mesh(board, wood);
    boardMesh.castShadow = boardMesh.receiveShadow = true;
    this.group.add(boardMesh);
    // the two pegs, each with a round end
    const stick = new THREE.CylinderGeometry(HANG.pegRadius, HANG.pegRadius, 0.075, 12).rotateX(Math.PI / 2).translate(0, 0, RACK.thick + 0.0375);
    const knob = new THREE.SphereGeometry(HANG.pegRadius * 1.6, 12, 8).translate(0, 0, RACK.thick + 0.078);
    for (const x of [-pegX, pegX]) for (const g of [stick, knob]) {
      const m = new THREE.Mesh(g, metal);
      m.position.set(x, RACK.height + pegY, 0);
      m.castShadow = true;
      this.group.add(m);
    }
    this.own.push(wood, metal, board, stick, knob);
  }

  /** Her hands are at it (she stands still meanwhile). */
  get busy(): boolean { return this.act !== null; }

  /** Her belt is known to the rack (the simple stand-in body has none: nothing hangs there, nothing to put on). */
  get ready(): boolean { return this.of !== null; }

  /** PUT ON BELT, or TAKE OFF BELT: done when her hands are back. */
  toggle(): Promise<void> {
    if (this.act || !this.ready) return Promise.resolve();
    return new Promise((done) => { this.act = { wait: 0, t: 0, changed: false, done }; });
  }

  /** Once a frame, before her body is posed. `facing`: she is turned toward the rack. */
  step(dt: number, body: RackBody, facing: boolean): void {
    this.alsoStep?.(dt, body);
    const gear = body.gear, hands = body.hands;
    if (!gear || !hands) return;   // (the simple stand-in body has none)
    if (this.of !== gear) {
      this.hung?.dispose();
      this.of = gear;
      this.shown.set(body, true);
      this.hung = hangBelt(gear, hands);
      this.hung.group.position.set(0, RACK.height, RACK.thick);
      this.group.add(this.hung.group);
    }
    const a = this.act;
    if (a) {
      // (turned to it first; then both hands up to the belt either side of its middle, palms to it, fingers up)
      if (facing || a.wait > RACK.turn || a.t > 0) a.t += dt; else a.wait += dt;
      if (!a.changed) {
        if (hands.flatPose && facing) for (const hand of ['left', 'right'] as const) {
          if (hands.hasGun(hand)) continue;
          // (facing the wall, her right is the rack's +x)
          hangLine(hand === 'right' ? 0.06 : -0.06, line);
          this.at.set(line.x, RACK.height + line.y, RACK.thick + HANG.beltOff + 0.02).applyMatrix4(this.group.matrixWorld);
          this.into.set(0, 0, -1).transformDirection(this.group.matrixWorld);
          hands.flatPose(hand, this.at, this.into, this.up, this.pose);
          if (this.reaching) hands.moveReach(hand, this.pose); else hands.reach(hand, this.pose, undefined, true);
        }
        if (facing) this.reaching = true;
        if ((a.t >= RACK.reach && Math.min(hands.reached('left'), hands.reached('right')) > 0.95) || a.t >= RACK.most) {
          this.off = !this.off;
          a.changed = true; a.t = 0;
          if (this.reaching) for (const hand of ['left', 'right'] as const) if (!hands.hasGun(hand)) hands.reach(hand, null);
          this.reaching = false;
        }
      } else if (a.t >= RACK.back) { this.act = null; a.done(); }
    }
    this.hung!.group.visible = this.off;
    this.shown.set(body, !this.off);
  }
  private reaching = false;

  dispose(): void {
    this.group.removeFromParent();
    this.hung?.dispose();
    for (const d of this.own) d.dispose();
  }
}
const line = { x: 0, y: 0, slope: 0 };
