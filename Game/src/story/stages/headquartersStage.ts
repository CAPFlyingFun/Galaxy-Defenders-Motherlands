// ============================================================================
// headquartersStage.ts -- MARY'S STAGE: A.R.C.H. headquarters in the morning (world/prologue/headquarters.ts), Scene 4.
// Its own small scene, made in code; only Mary is made, and Dana.
// ============================================================================
import * as THREE from 'three';
import type { CameraRig } from '../../camera/cameraRig';
import type { ChapterStep, StandSpot } from '../contracts';
import { StoryStage, type StageParts } from '../stage';
import { Headquarters } from '../../world/prologue/headquarters';
import type { RackBody } from '../../world/prologue/beltRack';
import { GroundArrows } from '../../world/prologue/groundArrows';
import { MiniMap } from '../../ui/miniMap';

export class HeadquartersStage extends StoryStage {
  readonly hq = new Headquarters();
  readonly walls = this.hq.walls;
  readonly startAt: StandSpot = this.hq.start;
  readonly realShadows = true;

  static async open(parts: StageParts): Promise<HeadquartersStage> {
    const stage = new HeadquartersStage(parts);
    const dana = await stage.bring('dana', stage.hq.colleagueStand);
    dana.lookAt(stage.hq.colleagueLook);
    stage.hq.crowd = stage.crowd;
    return stage;
  }

  private constructor(parts: StageParts) {
    super(parts);
    const { scene } = parts;
    scene.add(this.hq.group);
    scene.background = new THREE.Color(0xbcd3e6);
    scene.fog = new THREE.Fog(0xbcd3e6, 30, 90);
    this.sounds.drips = false;
    this.arrows = new GroundArrows({ length: 0, pointAt: (_s, out) => out });
    scene.add(this.arrows.group);
    this.miniMap = new MiniMap(this.story.overlay.top, { left: [], right: [] }, this.hq.mapAreas());
    this.miniMap.setShown(false);
  }

  light(sky: THREE.HemisphereLight, key: THREE.DirectionalLight, keyDir: THREE.Vector3): void { this.hq.light(sky, key, keyDir); }

  /** Kept inside its walls and under its ceiling. */
  limitCamera(rig: CameraRig): void {
    rig.keepClear = (from, to) => this.hq.keepClear(from, to);
    rig.pivotCeiling = this.hq.ceiling - 0.6;
    rig.cameraCeiling = this.hq.ceiling - 0.12;
    rig.faceAtOnce(this.startAt.yaw);
  }

  private get rackBody(): RackBody { return this.game!.body as unknown as RackBody; }
  /** (her belt and guns off her and on their rack before the first picture, so both go up with it) */
  override beforeFirstPicture(): void { this.hq.rack.step(0, this.rackBody, false); }
  protected override get busyHands(): boolean { return this.hq.rack.busy; }

  /** Putting her belt on or hanging it up, she turns to the rack. */
  override faceYaw(): number | null {
    if (!this.hq.rack.busy) return super.faceYaw();
    return Math.atan2(this.hq.rackAt.x - this.player.x, this.hq.rackAt.z - this.player.z);
  }

  override beforeBody(dt: number): void {
    super.beforeBody(dt);
    const yaw = this.hq.rack.busy ? this.faceYaw() : null, off = yaw === null ? 0 : yaw - this.player.yaw;
    this.hq.rack.step(dt, this.rackBody, yaw !== null && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.5);
  }

  protected stepPlace(dt: number): void { this.hq.update(dt); this.sounds.setPlace('office'); }

  protected stepWay(dt: number): void {
    const { x, z } = this.game!.feet, wp = this.story.waypoint;
    this.arrows?.updateToward(dt, x, z, wp, this.still);
    this.story.overlay.setDistance(wp ? Math.hypot(wp.x - x, wp.z - z) : null);
    this.miniMap?.setPoints(this.hq.mapPoints());
  }

  protected async script(): Promise<{ steps: readonly ChapterStep<never>[]; world: unknown }> {
    const { MARY_HEADQUARTERS } = await import('../chapters/maryHeadquarters');
    const world: import('../chapters/maryHeadquarters').HeadquartersWorld = {
      stage: this, hq: this.hq, sounds: this.sounds, playAgain: this.playAgain,
      behindHer: () => this.game?.thirdPerson(),
    };
    return { steps: MARY_HEADQUARTERS as readonly ChapterStep<never>[], world };
  }

  debug(): Record<string, unknown> { return { hq: this.hq, groundArrows: this.arrows, miniMap: this.miniMap }; }
}
