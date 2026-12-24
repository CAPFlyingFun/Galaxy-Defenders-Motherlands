// ============================================================================
// stage.ts -- THE STORY JOINED TO THE GAME: the place a chapter is played in, and the few things the game loop asks of it.
//
// Joshua's brief for the opening demo (2026-12-23): five agents build at once and "do not independently rewrite the same
// existing systems". Until then the prologue's parts were spread through main.ts; now main.ts knows ONE thing about the
// story, a `StoryStage`, and the rest is here and in story/stages/ (the place beneath the island, headquarters).
//
//   main.ts                      what it asks
//   makes the world              `openStage(...)`: the place built, its story made, black from the first picture
//   lights, camera, walls        `light`, `limitCamera`, `walls`, `startAt`, `realShadows`
//   makes the played one         `who` (John or Mary), `outfit`, `pregnancy` (story/chapters/chapterData.ts)
//   has everything               `join(game)`: the body, the camera rig, the HUD; `beforeFirstPicture`; `begin` starts the script
//   each frame                   `hold` (what the player may do now), `player` (the story moving the body), `beforeBody`,
//                                `beforeCamera`, `afterCamera`
//   the prompt, LIGHT            `promptWord`, `act`, `toggleLight`
//
// WHAT IS THE SAME IN EVERY PLACE is this class: the director, the shots over the game's camera, the way to the objective
// (arrows, minimap, distance), the cast stepped, the buttons faded while the story has the player. What a place has of its
// own it says in the methods marked "the place's own".
// ============================================================================

import * as THREE from 'three';
import type { Walls } from '../input/playerMotion';
import type { CameraRig } from '../camera/cameraRig';
import type { Hud } from '../ui/hud';
import type { MiniMap } from '../ui/miniMap';
import type { GroundArrows } from '../world/prologue/groundArrows';
import type { CaveSounds } from '../world/prologue/caveSounds';
import type { HeroineBody } from '../core/contracts';
import type { CastMember, CharacterId, ChapterStep, ControlMode, StandSpot } from './contracts';
import { StoryDirector } from './engine/storyDirector';
import { clearStory, dropSceneFromAddress, saveChapterStart, type StoryStart } from './engine/checkpoints';
import { runChapter } from './engine/chapterRunner';
import { ShotCamera } from './cinema/storyCamera';
import { StoryVoices } from './cinema/voices';
import { bodiesOf } from './cinema/shotBodies';
import { Cast } from './cast/castList';
import { StagePlayer, type StageBody } from './stagePlayer';
import { CHAPTERS, chapterPregnancy, type ChapterData, type StoryPregnancy } from './chapters/chapterData';

/** What a stage is made with (before there is a body or a camera). */
export interface StageParts {
  readonly scene: THREE.Scene;
  readonly renderer: THREE.WebGLRenderer;
  readonly uiHost: HTMLElement;
  readonly sounds: CaveSounds;
  readonly start: StoryStart;
}

/** What the game gives it once everything is made. */
export interface StageGame {
  readonly rig: CameraRig;
  readonly hud: Hud;
  /** The played one's body (always the body worn now: main.ts's stand-in). */
  readonly body: HeroineBody & StageBody;
  /** Where the played one stands and which way they face (their kit's, read each frame; written to place them). */
  readonly feet: { x: number; z: number };
  readonly facing: { readonly base: number; reset(yaw: number): void };
  /** Start the game again (another chapter, or this one from its beginning). */
  restart(): void;
  /** The view to third person, as the player's own button does. */
  thirdPerson(): void;
}

export abstract class StoryStage {
  readonly chapter: ChapterData;
  readonly start: StoryStart;
  readonly story: StoryDirector;
  readonly shots = new ShotCamera();
  readonly player: StagePlayer;
  readonly sounds: CaveSounds;
  /** Everyone's voices (Settings -> SOUND -> Story voices). */
  readonly voices: StoryVoices;
  protected readonly castMaker = new Cast();
  protected game: StageGame | null = null;
  protected arrows: GroundArrows | null = null;
  protected miniMap: MiniMap | null = null;
  protected readonly parts: StageParts;
  /** Where the camera looks, and where the played one stands (worked out once a frame). */
  protected readonly look = new THREE.Vector3(0, 0, 1);
  protected readonly at = new THREE.Vector3();
  private readonly shakeBy = new THREE.Vector3();
  private fadedFor: ControlMode = 'free';
  /** The slowest moment of film so far, frames a second over all of it (the full readout: a phone works hardest on a face close
   *  up, when its own FPS line is faded out with the buttons). */
  slowestFilm: { fps: number; what: string } | null = null;
  private readonly film = { seconds: 0, frames: 0, what: '' };
  /** The game's camera has been turned to the player's way already (a shot gliding back lands on it). */
  private viewGiven = false;

  // ---- the place's own ------------------------------------------------------------------------------------------------
  /** Where the played one can step. */
  abstract readonly walls: Walls;
  /** Where the played one stands as it is made (behind the black), and the way they face. */
  abstract readonly startAt: StandSpot;
  /** Real shadows fall here (Settings may still turn them off). */
  abstract readonly realShadows: boolean;
  /** Its lights: the sky's, the sun's, and the sun's way. */
  abstract light(sky: THREE.HemisphereLight, key: THREE.DirectionalLight, keyDir: THREE.Vector3): void;
  /** Where the camera may go. */
  abstract limitCamera(rig: CameraRig): void;
  /** Everything of the place moved on a frame, once the camera is placed. */
  protected abstract stepPlace(dt: number): void;
  /** The way to the objective: the arrows on the floor, how far it is, and the minimap's points. */
  protected abstract stepWay(dt: number): void;
  /** The chapter's script, its steps in order, and what they work with. */
  protected abstract script(): Promise<{ steps: readonly ChapterStep<never>[]; world: unknown }>;
  /** For the test pages (`gdm.*`). */
  abstract debug(): Record<string, unknown>;

  constructor(parts: StageParts) {
    this.parts = parts;
    this.start = parts.start;
    this.chapter = CHAPTERS[parts.start.chapter];
    this.sounds = parts.sounds;
    this.player = new StagePlayer(this.chapter.who);
    this.voices = new StoryVoices(parts.sounds, this.shots.now);
    this.story = new StoryDirector({ host: parts.uiHost, sounds: parts.sounds, voices: this.voices, camera: this.shots, player: this.player });
    // (black from the very first picture: every chapter opens in the dark)
    this.story.overlay.fade(1, 0);
    this.shots.onActive = (on) => this.game?.body.setFirstPerson(!on && this.game.rig.mode === 'first');
    // (the game's camera is turned to the player's way BEFORE the picture glides to it, or the view jumps as they get it)
    this.shots.onHandBack = () => { this.player.giveBackView(); this.viewGiven = true; };
    this.story.control.onMode = (mode, before) => this.onControl(mode, before);
  }

  get who(): 'john' | 'mary' { return this.chapter.who; }
  /** What the played one wears in this chapter (a look's name), or null: as Settings say. */
  get outfit(): string | null { return this.chapter.outfit ?? null; }
  /** Mary's pregnancy as the chapter has it (null: she is not played in it). */
  get pregnancy(): StoryPregnancy | null { return this.who === 'mary' ? chapterPregnancy(this.chapter) : null; }

  /** Everyone of the cast this place has, made and put in the scene (behind the splash). */
  protected async bring(id: CharacterId, at: StandSpot): Promise<CastMember> {
    const member = await this.castMaker.make(id);
    member.place(at);
    this.story.cast.set(id, member);
    this.parts.scene.add(member.root);
    return member;
  }

  /** The circles the cast stand in, for the walls. */
  protected readonly crowd = (out: { x: number; z: number; r: number }[]): void => {
    out.length = 0;
    for (const m of this.story.cast.values()) if (m.radius > 0) out.push({ x: m.x, z: m.z, r: m.radius });
  };

  // ---- for the game ---------------------------------------------------------------------------------------------------

  join(game: StageGame): void {
    this.game = game;
    this.player.join(game);
    game.hud.setStoryMode(true);
    game.hud.setLight(this.lightOn);
    this.story.overlay.liftAbove();
    this.shots.keepClear = (from, to) => game.rig.keepClear?.(from, to);
    // (who the story's camera keeps out of, a big belly too; and the ceiling)
    this.shots.bodies = bodiesOf(this.player, this.story.cast, () => game.body.hands?.bellyAhead() ?? 0);
    this.shots.highest = game.rig.cameraCeiling ?? Infinity;
  }

  /** Every voice of the story in, before play (a step of the load): nothing is waited for as it is spoken. */
  loadVoices(each?: (done: number, of: number) => void): Promise<void> {
    return this.voices.prepare(this.start.scene ?? (this.chapter.id === 'maryHeadquarters' ? 4 : 1), each);
  }

  beforeFirstPicture(): void { /* (a place's own: what must go up to the graphics chip with the first picture) */ }

  /** The first frame of play: the chapter's script begins (or carries on from its checkpoint). */
  begin(): void {
    void this.script()
      .then(({ steps, world }) => runChapter(this.chapter.id, steps as readonly ChapterStep<unknown>[], this.story, world, this.start, {
        flags: (from) => { if (from) { this.story.flags.fill(from.flags); this.story.quest.done = [...from.done]; } },
      }))
      // (a script that stops must never leave the player held in the dark)
      .catch((error) => { console.error('The story stopped:', error); this.story.control.releaseAll(); this.story.overlay.fade(0, 0.5); void this.shots.handBack(0); });
  }

  /** The demo again from its beginning: nothing kept. */
  readonly playAgain = (): void => { clearStory(); dropSceneFromAddress(); this.game?.restart(); };
  /** On to another chapter, kept, and the game started again into it (another body, another place). */
  readonly goTo = (chapter: ChapterData['id']): void => {
    saveChapterStart(chapter, this.story.flags.all(), this.story.quest.done);
    dropSceneFromAddress();
    this.game?.restart();
  };

  /** WHAT THE PLAYER MAY DO NOW: `still` no step of their own, `view` they may turn the view, `most` how fast. */
  get still(): boolean { const m = this.story.control.mode; return m === 'held' || m === 'cinematic' || this.busyHands; }
  /** (theirs again as soon as the picture is on its way back: their head follows it, so the eyes are where it lands) */
  get viewFree(): boolean { return this.story.control.mode !== 'cinematic' || this.shots.handingBack; }
  get speedMost(): number { return this.story.control.speedMost; }
  /** No running, crouching or anything but walking about (HELP LENA). */
  get walkOnly(): boolean { return this.story.control.mode === 'walk'; }
  /** Something of the place has their hands (Mary at her belt's rack): they stand still for it. */
  protected get busyHands(): boolean { return false; }
  /** The way the story has the body face now, or null (theirs). */
  faceYaw(): number | null { return this.player.faceYaw(); }

  promptWord(): string | null { return this.story.promptWord(); }
  act(): void { this.story.act(); }
  /** 🔦 LIGHT: on, off, or null (none here). */
  get lightOn(): boolean | null { return null; }
  toggleLight(): void { /* (a place with a flashlight) */ }

  /** Before the played one's body is posed. */
  beforeBody(dt: number): void { this.player.step(dt); }

  /** Before the game's camera is placed. */
  beforeCamera(): void { if (this.game) this.shots.restore(this.game.rig.camera); }

  /** Once the game's camera is placed: the story's over it, the place, the script, the way to go. */
  afterCamera(realDt: number): void {
    const game = this.game;
    if (!game) return;
    // (the story's own clock: as the game's, but for test pages that speed it up: StoryDirector `timeScale`)
    const dt = realDt * this.story.timeScale;
    const camera = game.rig.camera, mode = this.story.control.mode, film = this.film;
    if (this.shots.active) { film.seconds += realDt; film.frames++; film.what ||= this.story.control.owners()[0]?.split(':')[0] ?? ''; }
    else if (film.frames) {
      const fps = film.frames / film.seconds;
      if (film.seconds > 1.5 && fps < (this.slowestFilm?.fps ?? Infinity)) this.slowestFilm = { fps, what: film.what };
      film.seconds = film.frames = 0; film.what = '';
    }
    game.rig.camera.getWorldDirection(this.look);
    this.player.see(game.rig);
    this.at.set(game.feet.x, 0, game.feet.z);
    for (const m of this.story.cast.values()) m.update(dt, this.player.eye, camera.position);
    this.stepPlace(dt);
    this.sounds.update(dt);
    this.story.update(realDt, game.feet.x, game.feet.z, camera.position, this.look);
    this.stepWay(dt);
    this.shots.apply(camera, dt);
    const shake = this.story.shakeNow;
    if (shake > 0) camera.position.add(this.shakeBy.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2).multiplyScalar(shake));
    game.hud.setLight(this.lightOn);
    if (this.miniMap) {
      this.miniMap.setShown(mode === 'free' || mode === 'walk');
      this.miniMap.setPlayer(game.feet.x, game.feet.z, Math.atan2(this.look.x, this.look.z));
      this.miniMap.setTarget(this.story.waypoint);
      this.miniMap.render(dt);
    }
  }

  /** The control changed hands: the buttons fade out for a cinematic moment and back in, and the view is where he faces. */
  private onControl(mode: ControlMode, _before: ControlMode): void {
    const cinematic = mode === 'cinematic', was = this.fadedFor === 'cinematic';
    this.fadedFor = mode;
    if (cinematic === was) return;
    this.game?.hud.setCinematic(cinematic);
    this.story.overlay.setCinematic(cinematic);
    this.castMaker.setNames(!cinematic);
    if (!cinematic) { if (!this.viewGiven) this.player.giveBackView(); this.viewGiven = false; }
  }

  dispose(): void {
    for (const m of this.story.cast.values()) m.dispose();
    this.castMaker.dispose();
    this.arrows?.dispose();
    this.story.dispose();
    this.sounds.dispose();
  }
}

/** THE STAGE for this start of the story: its place fetched and built. */
export async function openStage(parts: StageParts): Promise<StoryStage> {
  if (parts.start.chapter === 'maryHeadquarters') return (await import('./stages/headquartersStage')).HeadquartersStage.open(parts);
  return (await import('./stages/undergroundStage')).UndergroundStage.open(parts);
}
