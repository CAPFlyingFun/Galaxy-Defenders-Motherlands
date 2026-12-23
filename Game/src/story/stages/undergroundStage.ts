// ============================================================================
// undergroundStage.ts -- JOHN'S STAGE: the place beneath the island (world/prologue/underground.ts), Scenes 1 to 3.
//
// Its own small scene: no island, no town, no Blaze. In the dark: a black background and black fog, his flashlight in his
// right hand the only light but the chamber's; BEYOND EXTINCTION'S TONE MAPPING (ACES filmic, exposure 1.15: a torch close to
// the rock is far brighter than one down the passage; without it the wall in front of him went flat white).
// ============================================================================
import * as THREE from 'three';
import type { CameraRig } from '../../camera/cameraRig';
import type { CharacterId, ChapterStep, StandSpot } from '../contracts';
import { StoryStage, type StageParts } from '../stage';
import { Underground } from '../../world/prologue/underground';
import { Flashlight } from '../../world/prologue/flashlight';
import { createFlashlightProp, type FlashlightProp } from '../../world/prologue/flashlightProp';
import { GroundArrows } from '../../world/prologue/groundArrows';
import { MiniMap } from '../../ui/miniMap';

/** The team in the chamber, in the order of its spots (chamber.ts `spots`). */
const TEAM: readonly CharacterId[] = ['marcus', 'lena', 'theo'];

export class UndergroundStage extends StoryStage {
  readonly place = new Underground();
  readonly flashlight: Flashlight;
  /** The lamp in his right hand, whose lens the beam leaves (Joshua's handoff, 2026-11-23). */
  readonly lamp: FlashlightProp;
  readonly walls = this.place.walls;
  readonly startAt: StandSpot;
  readonly realShadows = false;
  /** How far along the passage he is (metres), worked out once a frame. */
  progress = 0;
  private wayTo: { x: number; z: number } | null = null;
  private wayS: number | null = null;
  private readonly eye = new THREE.Vector3();
  private readonly eyeTurn = new THREE.Quaternion();
  private readonly eyeLook = new THREE.Vector3();
  private readonly lens = new THREE.Vector3();
  private readonly someone = new THREE.Vector3();
  /** The flashlight is in his hand (false: dropped, lying where the story put it). */
  lampHeld = true;

  static async open(parts: StageParts): Promise<UndergroundStage> {
    const stage = new UndergroundStage(parts);
    const ch = stage.place.chamber;
    for (const [k, id] of TEAM.entries()) {
      const member = await stage.bring(id, ch.spots[k]);
      const up = new THREE.Vector3(ch.centre.x, id === 'lena' ? 1.7 : 3.2, ch.centre.z);
      member.lookAt(up);
    }
    stage.place.crowd = stage.crowd;
    stage.place.teamOut = () => TEAM.every((id) => !stage.story.cast.get(id)?.shown);
    stage.place.lampsOf = (on) => stage.castMaker.setLamps(on);
    return stage;
  }

  private constructor(parts: StageParts) {
    super(parts);
    const { scene, renderer } = parts;
    scene.add(this.place.group);
    scene.background = new THREE.Color(0x000000);
    scene.fog = this.place.fog = new THREE.FogExp2(0x000000, 0.045);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    this.flashlight = new Flashlight(scene);
    this.flashlight.people = this.inTheBeam;
    this.lamp = createFlashlightProp();
    // (its own walls know the floor, and the ledge's pull-back may go below it)
    this.shots.lowest = -Infinity;
    const from = this.start.from;
    this.startAt = from && from.step && from.player.x !== 0 ? from.player : this.place.startFor(this.start.scene ?? 1);
    this.arrows = new GroundArrows(this.place.tunnel);
    scene.add(this.arrows.group);
    this.miniMap = new MiniMap(this.story.overlay.top, this.place.tunnel.outline(), this.place.mapAreas());
    this.miniMap.setShown(false);
  }

  /** The team, for the torch: their heads and their chests (flashlight.ts `people`). */
  private readonly inTheBeam = (each: (at: THREE.Vector3) => void): void => {
    for (const member of this.story.cast.values()) {
      if (!member.shown) continue;
      each(member.head(this.someone));
      each(this.someone.setY(this.someone.y - 0.45));
    }
  };

  /** No sky and no sun: only the faintest light, so he is never quite lost in the black; the chamber's air raises it. */
  light(sky: THREE.HemisphereLight, key: THREE.DirectionalLight): void {
    sky.color.set(0x8a9bb5); sky.groundColor.set(0x1a140e); sky.intensity = 0.07;
    // (none of the sun down here: left out altogether, every body's shader has one light less to work out)
    key.intensity = 0; key.visible = false;
    this.place.ambient = sky;
  }

  limitCamera(rig: CameraRig): void {
    rig.keepClear = (from, to) => this.place.keepClear(from, to);
    rig.faceAtOnce(this.startAt.yaw);
  }

  /** HIS FLASHLIGHT OUT OF HIS HAND (the barrier slams): it rolls to a stop at `to`, still lit; resolves there. */
  dropLamp(to: StandSpot, seconds = 1.4): Promise<void> {
    this.lampHeld = false;
    this.game?.body.holdLight?.(null);
    return this.lamp.rollTo(this.parts.scene, to, seconds);
  }
  /** ...and in his hand again. */
  pickUpLamp(): void { this.lampHeld = true; }

  override get lightOn(): boolean | null { return this.lampHeld ? this.flashlight.on : null; }
  override toggleLight(): void {
    if (this.still || !this.lampHeld) return;
    this.flashlight.set(!this.flashlight.on);
    this.sounds.click();
  }

  override beforeCamera(): void {
    super.beforeCamera();
    // (how far along the passage he is also tells the passage where to look first for him, for his steps, the camera and
    //  the flashlight's beam)
    if (this.game) this.progress = this.place.tunnel.progressAt(this.game.feet.x, this.game.feet.z);
  }

  protected stepPlace(dt: number): void {
    const body = this.game!.body, camera = this.game!.rig.camera;
    // THE FLASHLIGHT IN HIS RIGHT HAND, its beam from its lens to the spot his eyes look at, his arm pointing it there
    // (where his eyes look: his head's own way; without a head camera, from his eyes along the camera's look)
    if (body.eyeView) { body.eyeView(this.eye, this.eyeTurn); this.eyeLook.set(0, 0, -1).applyQuaternion(this.eyeTurn); }
    else { this.eye.copy(this.player.eye); this.eyeLook.copy(this.look); }
    const rockAt = (from: THREE.Vector3, dir: THREE.Vector3, most: number): number => this.place.rayLength(from, dir, most);
    const lamp = this.lamp.object;
    // (held: asked every frame, so a body made again takes it up again)
    body.holdLight?.(this.lampHeld ? lamp : null);
    if (lamp.parent) { lamp.updateWorldMatrix(true, false); this.lens.copy(this.lamp.lens).applyMatrix4(lamp.matrixWorld); } else this.lens.copy(this.player.eye);
    if (this.lampHeld) {
      body.lightAt?.(this.flashlight.aimAt(this.eye, this.eyeLook, rockAt));
      this.flashlight.update(dt, this.lens, this.eye, this.eyeLook, rockAt);
    } else {
      // (lying on the floor: from its lens, the way it points)
      body.lightAt?.(null);
      this.eyeLook.set(0, 0, 1).transformDirection(lamp.matrixWorld);
      this.flashlight.update(dt, this.lens, this.lens, this.eyeLook, rockAt);
    }
    if (!this.lampHeld) this.lamp.update(dt);
    this.lamp.setLit(this.flashlight.lit);
    this.place.update(dt, this.at, camera.position);
    // (which place he is heard in: its air and its echo)
    const { x, z } = this.game!.feet, c = this.place.chamber, past = (x - c.centre.x) * c.archOut.x + (z - c.centre.z) * c.archOut.z;
    this.sounds.setPlace(c.archOpen && past > c.radius + 0.5 ? 'ledge' : c.inRealm(x, z) ? 'chamber' : 'passage');
  }

  /** The arrows along the passage while he is in it (to the doorway, for a place in the chamber), then straight across. */
  protected stepWay(dt: number): void {
    const { x, z } = this.game!.feet, wp = this.story.waypoint, hide = this.still || !wp;
    if (wp !== this.wayTo) { this.wayTo = wp; this.wayS = this.place.passageTarget(x, z, wp); }
    const along = this.place.passageTarget(x, z, wp);
    if (along !== null || !wp) this.arrows?.update(dt, this.progress, along ?? this.wayS, hide);
    else this.arrows?.updateToward(dt, x, z, wp, hide);
    this.story.overlay.setDistance(this.place.distanceTo(x, z, this.progress, wp));
    this.miniMap?.setPoints([...this.place.tunnel.markings.filter((m) => m.scannable), ...this.place.chamber.symbols].map((m) => ({ x: m.at.x, z: m.at.z, done: this.story.isScanned(m.id) })));
  }

  protected async script(): Promise<{ steps: readonly ChapterStep<never>[]; world: unknown }> {
    const { JOHN_PROLOGUE } = await import('../chapters/johnPrologue');
    const stage = this;
    const world: import('../chapters/johnPrologue').PrologueWorld = {
      stage, tunnel: this.place.tunnel, underground: this.place, flashlight: this.flashlight, sounds: this.sounds,
      progress: () => this.progress, john: () => ({ x: this.player.x, z: this.player.z }),
      playAgain: this.playAgain, toHeadquarters: () => this.goTo('maryHeadquarters'),
    };
    return { steps: JOHN_PROLOGUE as readonly ChapterStep<never>[], world };
  }

  debug(): Record<string, unknown> {
    return { tunnel: this.place.tunnel, underground: this.place, flashlight: this.flashlight, flashProp: this.lamp, groundArrows: this.arrows, miniMap: this.miniMap };
  }
}
