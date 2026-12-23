// ============================================================================
// storyDirector.ts -- THE STORY A CHAPTER'S SCRIPT TALKS TO (contracts.ts `Story`), moved on by the game's own frames.
//
// A chapter is written as small scripts that read like the draft itself (story/chapters/johnPrologue.ts):
//
//     await story.play(THE_WALL);
//     story.quest.line('Scan the markings on the wall');
//     await story.until(scanned(story, 'markingA'));
//
// Each `await` waits for something in the GAME: a line to be heard, some seconds of play, the player to get somewhere. The
// director looks at what is waited for once a frame (`update`), on the game's own time: while the game is paused, or frozen
// changing an outfit, the story waits too, and nothing is missed.
//
// THE PARTS, each its own file, all of them of use to any chapter:
//   conversations.ts   who is speaking, never two at once; the optional talks' cameras and faces
//   scanner.ts         SCAN: near a marking and looking at it, a couple of seconds' reading, then its report
//   interactions.ts    TALK, EXAMINE, HELP LENA: a word on the prompt, and what a tap does
//   questLog.ts        the objective, those done, and where to go
//   playerControl.ts   who has the player: nobody (free), or the strictest of those who claimed them
//   flags.ts           what the story remembers, kept with each checkpoint (checkpoints.ts, chapterRunner.ts)
//   triggers.ts        the usual tests to wait for
// Here they are joined, with the story's clock, the camera's shake, and the moments of film (`cinematic`).
//
// WHAT CAN NEVER HAPPEN, whatever a script does wrong: the player left held, in the dark, without buttons, or looking
// through a camera the story forgot (`cinematic`, `letGo`, `update`'s last lines; the runner goes on with the next step).
// ============================================================================

import * as THREE from 'three';
import { StoryOverlay } from '../../ui/storyOverlay';
import { SPEAKERS } from '../data/speakers';
import type {
  CastMember, CharacterId, ControlClaim, ControlMode, Conversation, GroundSpot, Interaction, Line, Scannable, ScanReport, Shot, Story,
  StoryCamera, StoryPlayer, Trigger, Voices,
} from '../contracts';
import { Conversations, type PlayOptions } from './conversations';
import { Flags } from './flags';
import { Interactions } from './interactions';
import { Control } from './playerControl';
import { Quests } from './questLog';
import { FieldScanner, scannedFlag } from './scanner';
import type { StoryScreen, StorySounds } from './screen';
import { Waits } from './waits';

/** The picture gliding back to the game's camera after a moment of film, seconds, if the moment does not say. */
const BACK_SECONDS = 0.6;
/** ...and waited for at most this much longer (a camera that breaks must not keep the player). */
const BACK_GRACE = 1;
/** A shot still up this long after the player was let go was forgotten: the picture goes back by itself (seconds). */
const FORGOTTEN_SECONDS = 3;
/** Out of the black, coming back to a checkpoint (seconds). */
const COME_BACK_SECONDS = 0.8;

/** What the stage gives it: where to draw, the sounds, and who has the picture and the body. */
export interface StoryParts {
  readonly host: HTMLElement;
  /** The screen, if not the game's own overlay (scripts/sim_story.ts plays the story with none). */
  readonly overlay?: StoryScreen;
  readonly sounds: StorySounds;
  readonly voices: Voices;
  readonly camera: StoryCamera;
  readonly player: StoryPlayer;
}

export class StoryDirector implements Story {
  readonly overlay: StoryScreen;
  readonly flags = new Flags();
  readonly control = new Control();
  readonly quest: Quests;
  readonly camera: StoryCamera;
  readonly player: StoryPlayer;
  readonly voices: Voices;
  /** Everyone on the set who is not played, by name (the stage puts them in). */
  readonly cast = new Map<CharacterId, CastMember>();
  readonly talk: Conversations;
  readonly scanner: FieldScanner;
  private readonly things = new Interactions();
  private readonly waits = new Waits();
  /** A chapter's own panel is open (the puzzle): the prompt says nothing meanwhile. */
  panelOpen = false;
  /** FOR THE TEST PAGES ONLY: the story's clock runs this many times faster (a slow test browser draws 2 frames a second). */
  timeScale = 1;
  private time = 0;
  private frame = 0;
  private quiet = false;
  private forgotten = 0;
  private shakeNowAmount = 0;
  private shaking: { strength: number; seconds: number; t: number } | null = null;
  private readonly look = new THREE.Vector3();

  constructor(parts: StoryParts) {
    this.overlay = parts.overlay ?? new StoryOverlay(parts.host);
    this.quest = new Quests(this.overlay);
    this.voices = parts.voices;
    this.camera = parts.camera;
    this.player = parts.player;
    this.scanner = new FieldScanner({ screen: this.overlay, sounds: parts.sounds, flags: this.flags });
    this.talk = new Conversations({
      screen: this.overlay, sounds: parts.sounds, voices: parts.voices, camera: parts.camera, player: parts.player,
      cast: this.cast, control: this.control, flags: this.flags, now: () => this.time,
    });
  }

  // ---- TIME AND EVENTS -------------------------------------------------------------------------------------------------

  /** The story's own clock: seconds of PLAY (not paused) since it began. */
  get now(): number { return this.time; }

  until(test: Trigger): Promise<void> { return this.waits.until(test); }

  wait(seconds: number): Promise<void> {
    const at = this.time + seconds;
    return this.until(() => this.time >= at);
  }

  /** Until the next frame of play. */
  nextFrame(): Promise<void> {
    const now = this.frame;
    return this.until(() => this.frame > now);
  }

  when(test: Trigger, act: () => void): () => void {
    let on = true;
    this.until(() => !on || test())
      // (what happens may be a small script of its own: an error in it is told here too)
      .then(() => { if (on) { on = false; return act(); } })
      .catch((error) => console.error('An event of the story stopped:', error));
    return () => { on = false; };
  }

  // ---- WHAT IS SAID (conversations.ts has the rules) ---------------------------------------------------------------------

  play(conversation: Conversation, shots: Readonly<Record<string, Shot>> = {}, options: PlayOptions = {}): Promise<void> {
    return this.talk.say(conversation, shots, options);
  }

  speak(line: Line): Promise<void> { return this.talk.say({ id: '', lines: [line], repeat: true }); }

  /** These will be said soon: their voices fetched now, in the background (nothing waits for them). */
  expect(...soon: (readonly Conversation[] | undefined)[]): void {
    const ids = soon.flatMap((some) => some ?? []).flatMap((conversation) => conversation.lines.map((line) => line.id));
    if (ids.length) void this.voices.load(ids).catch(() => undefined);
  }

  // ---- WHAT TO DO --------------------------------------------------------------------------------------------------------

  offer(interaction: Interaction): void { this.things.offer(interaction); }
  withdraw(id: string): void { this.things.withdraw(id); }
  /** How a control works, under the objective for a few seconds. */
  hint(text: string, seconds = 6): void { if (!this.quiet) this.overlay.showHint(text, seconds); }

  /** Things that can be scanned from now on, and what the scanner's display says of each. */
  addScannables(items: readonly Scannable[], reports: Readonly<Record<string, ScanReport>> = {}): void { this.scanner.add(items, reports); }
  isScanned(id: string): boolean { return this.scanner.isScanned(id); }
  markScanned(id: string): void { this.flags.set(scannedFlag(id)); }
  scannedOf(ids: readonly string[]): number { return ids.filter((id) => this.isScanned(id)).length; }
  scanned(id: string): Promise<void> { return this.until(() => this.isScanned(id) && !this.overlay.displayOpen); }

  // ---- WHO HAS THE PLAYER AND THE PICTURE ----------------------------------------------------------------------------------

  async withControl<T>(owner: string, mode: ControlMode, act: () => Promise<T>, options: { readonly speedMost?: number } = {}): Promise<T> {
    const claim = this.control.claim(owner, mode, options);
    try { return await act(); } finally { claim.release(); }
  }

  /**
   * A MOMENT OF FILM: while `act` runs the story has the player and may show its own shots (`camera.play`). However it
   * ends, their body and head are their own again, the picture glides back to the game's camera, looking the way they face
   * (or `view`), and only then does the player have them back. `keepPicture`: the last shot stays up, because the next step
   * carries straight on from it (the runner gives it back if that step does not).
   */
  async cinematic<T>(owner: string, act: () => Promise<T>, options: { readonly back?: number; readonly keepPicture?: boolean; readonly view?: () => { yaw: number; pitch: number } } = {}): Promise<T> {
    const claim = this.control.claim(owner, 'cinematic');
    let keep = false;
    try {
      const result = await act();
      keep = options.keepPicture ?? false;
      return result;
    } finally {
      try {
        this.player.face(null);
        this.player.lookAt(null);
        // (inside another such moment, that one keeps the picture)
        if (this.control.modeWithout(claim) !== 'cinematic') {
          const view = options.view?.();
          this.player.setView(view?.yaw ?? this.player.yaw, view?.pitch);
          if (!keep) await this.handBack(options.back ?? BACK_SECONDS);
        }
      } finally { claim.release(); }
    }
  }

  private async handBack(seconds: number): Promise<void> {
    if (this.camera.active) await Promise.race([this.camera.handBack(seconds), this.wait(seconds + BACK_GRACE)]);
  }

  /** The camera shakes (the stone vibrating): how much (metres, at its strongest) and for how long. */
  shake(strength: number, seconds: number): void { this.shaking = { strength, seconds, t: 0 }; }

  // ---- FOR THE CHAPTER'S RUNNER (chapterRunner.ts) ---------------------------------------------------------------------------

  /** Leave the world as some steps leave it, with nothing shown or said. */
  async quietly(act: () => Promise<void>): Promise<void> {
    this.quiet = this.quest.quiet = true;
    try { await act(); } finally { this.quiet = this.quest.quiet = false; }
  }

  /** The world is as it was: the objective on the screen, and up out of the black. */
  comeBack(): void {
    this.quest.show();
    this.overlay.fade(0, COME_BACK_SECONDS);
  }

  /** A step has begun: a picture the step before left up is the game's again (a cut), unless this one took it over at once. */
  async settle(): Promise<void> {
    if (!this.camera.active) return;
    await this.nextFrame();
    if (this.playing) await this.handBack(0);
  }

  /** EVERYTHING GIVEN BACK (a script stopped by an error): the player, the picture, the prompt; nobody mid-sentence. */
  letGo(): void {
    this.talk.silence();
    this.scanner.stop();
    this.panelOpen = false;
    this.player.face(null);
    this.player.lookAt(null);
    this.player.pose(null);
    this.player.reach(1, null);
    this.player.reach(-1, null);
    if (this.camera.active) void this.camera.handBack(0);
    this.control.releaseAll();
    this.overlay.showTimeCard(null);
    this.overlay.fade(0, COME_BACK_SECONDS);
  }

  // ---- FOR THE GAME, EACH FRAME ------------------------------------------------------------------------------------------------

  /** How much the camera shakes this frame (metres). */
  get shakeNow(): number { return this.shakeNowAmount; }
  /** Where to go now (null: nowhere): the arrows, the minimap, the distance. */
  get waypoint(): GroundSpot | null { return this.quest.place; }

  /** The player has the stick (free, or walking only): nothing of the story's is in their hands or in front of their eyes. */
  private get playing(): boolean { const mode = this.control.mode; return mode === 'free' || mode === 'walk'; }

  /** The prompt bubble's word now: SCAN near something to scan, or the word of what he is at (null: nothing for the story). */
  promptWord(): string | null {
    if (!this.playing || this.scanner.reading || this.overlay.displayOpen || this.panelOpen) return null;
    return this.scanner.near ? 'SCAN' : this.things.near?.word ?? null;
  }

  /** The prompt bubble was tapped: scan what he is near, or do the thing he is at. */
  act(): void {
    if (this.promptWord() === null) return;
    if (this.scanner.near) this.scanner.start(); else this.things.act();
  }

  /** Once a frame of PLAY: where he stands, where the camera is and the way it looks. */
  update(dt: number, x: number, z: number, camera: THREE.Vector3, look: THREE.Vector3): void {
    dt *= this.timeScale;
    this.time += dt;
    this.frame++;
    this.look.copy(look).normalize();
    this.scanner.step(dt, this.time, x, z, camera, this.look);
    this.things.step(x, z, camera, this.look);

    // THE SHAKE: rising and falling over its time
    const k = this.shaking;
    if (k) k.t += dt;
    this.shakeNowAmount = k && k.t < k.seconds ? k.strength * Math.sin(Math.PI * (k.t / k.seconds)) : 0;
    if (k && k.t >= k.seconds) this.shaking = null;

    this.talk.step();
    this.waits.step();

    // (a shot the story forgot to take down)
    this.forgotten = this.camera.active && this.playing ? this.forgotten + dt : 0;
    if (this.forgotten > FORGOTTEN_SECONDS) { this.forgotten = 0; void this.camera.handBack(BACK_SECONDS); }
  }

  dispose(): void {
    this.waits.clear();
    this.things.clear();
    this.talk.silence();
    this.overlay.dispose();
  }

  // ======================================================================================================================
  // OLDER CALLS, TO GO ONCE EVERY CHAPTER IS MOVED (johnChamber.ts and maryHeadquarters.ts still use them): this block, to
  // the end of the class, `StoryThing` under it, and scanner.ts `reportFor` and `onScanned`.
  // ======================================================================================================================

  /** (now: `play`, `speak`) */
  say(who: string, text: string, options: { radio?: boolean; seconds?: number } = {}): Promise<void> {
    const id = (Object.keys(SPEAKERS) as CharacterId[]).find((k) => SPEAKERS[k].name === who) ?? 'scanner';
    return this.speak({ id: '', who: id, text, via: options.radio ? 'radio' : 'person', ...(options.seconds ? { seconds: options.seconds } : {}) });
  }
  /** (now: `quest`) */
  objective(title: string, line = ''): void { this.overlay.setObjective(title, line); }
  objectiveLine(line: string): void { this.overlay.setObjectiveLine(line); }
  objectiveDone(): void { this.overlay.objectiveDone(); }
  setWaypoint(at: GroundSpot | null): void { this.quest.to(at); }
  /** (now: `offer`, `withdraw`) */
  addThing(thing: StoryThing): void { this.offer(thing); }
  removeThing(id: string): void { this.withdraw(id); }
  /** (now: `addScannables(items, reports)`, `isScanned`) */
  get reportFor(): ((id: string) => ScanReport) | null { return this.scanner.reportFor; }
  set reportFor(says: ((id: string) => ScanReport) | null) { this.scanner.reportFor = says; }
  get onScanned(): ((id: string) => void) | null { return this.scanner.onScanned; }
  set onScanned(told: ((id: string) => void) | null) { this.scanner.onScanned = told; }
  /** (now: `withControl`, `cinematic`) */
  get locked(): boolean { return this.lock !== null && this.control.stands(this.lock); }
  set locked(on: boolean) {
    if (on === this.locked) return;
    if (on) this.lock = this.control.claim('script', 'held'); else this.lock?.release();
  }
  private lock: ControlClaim | null = null;
}

/** (now: `Interaction`, and `ScanReport` of contracts.ts) */
export type StoryThing = Interaction;
export type { ScanReport } from '../contracts';
