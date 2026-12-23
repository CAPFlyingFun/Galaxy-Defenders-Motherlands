// ============================================================================
// contracts.ts -- THE STORY'S SHARED INTERFACES: what the parts of the story agree on, and nothing else.
//
// Joshua's brief for the opening demo (2026-12-23, Draft 2): "establish shared interfaces and architecture for story/quest
// progression, dialogue and subtitles, character interactions, cinematic cameras, scripted events and triggers,
// checkpoints/save states, player-control transitions, scanner interactions... reusable for the entire game rather than
// hardcoding". The plan he approved is docs/plan/OPENING_DEMO_BUILD_PLAN.md; the story, docs/plan/OPENING_DEMO_DRAFT_2.md.
//
// HOW IT FITS TOGETHER (one line each; the file that does it in brackets):
//
//   A CHAPTER is a list of STEPS, each a small script that reads like the draft (story/chapters/*). The runner plays them
//   in order and saves a CHECKPOINT as each begins (story/engine/chapterRunner.ts, checkpoints.ts).
//   A script talks only to `Story` (below): say this conversation, set this objective, wait for that, add an interaction,
//   take or give back the player's control, play a camera shot (story/engine/storyDirector.ts).
//   WHAT IS SAID is data: lines and conversations (story/data/*). The same line id names its voice file.
//   WHO SAYS IT: the cast (story/cast/*), one interface for any character model, light or stand-in.
//   HOW IT IS SHOWN: shots and voices (story/cinema/*), subtitles and cards (ui/storyOverlay.ts).
//   WHERE IT HAPPENS: a stage (story/stage.ts, story/stages/*): the place, its lights and walls, joined to the game loop.
//
// RULES FOR THIS FILE: types and tiny constants only: no three.js objects made here, no DOM. Change a contract only when
// both sides change in the same commit. Distances are metres, angles radians (yaw 0 = +Z), times seconds of PLAY.
// ============================================================================

import type * as THREE from 'three';
import type { Inscription } from './glyphs';

// ---- PLACES ------------------------------------------------------------------------------------------------------------

/** A spot on the ground. */
export interface GroundSpot { readonly x: number; readonly z: number }
/** A spot on the ground and the way to face there. */
export interface StandSpot extends GroundSpot { readonly yaw: number }
/** A point in the world: fixed, or asked for each frame (someone's head, a hand, the lens of the flashlight). */
export type StoryPoint = THREE.Vector3 | (() => THREE.Vector3);

// ---- CHARACTERS --------------------------------------------------------------------------------------------------------

/** Everyone who speaks or appears, by one short name used everywhere (lines, cast, voices, cameras). */
export type CharacterId = 'john' | 'mary' | 'marcus' | 'lena' | 'theo' | 'dana' | 'scanner';

/** What a cast member can be told to do with their hands and face while they stand. */
export type Gesture = 'talk' | 'point' | 'shrug' | 'nod' | 'shakeHead' | 'handOut' | 'wave' | 'examine';
/** How a cast member holds themself: standing, on the floor after a fall, being helped along, crouched, at a desk. */
export type CastPose = 'stand' | 'fallen' | 'helped' | 'crouch' | 'sit' | 'reachThrough';
/** What a cast member may hold. */
export type CastProp = 'tablet' | 'scanner' | 'mug' | 'none';
export type CastPace = 'walk' | 'jog' | 'run';

/**
 * ONE CHARACTER ON THE SET WHO IS NOT PLAYED (Marcus, Lena, Theo, Dana). The story says what they do through this, whatever
 * the model behind it: today's simple figures, the light exported models, a newer CCBS export. Nothing in a chapter may
 * know which it is.
 */
export interface CastMember {
  readonly id: CharacterId;
  /** In the scene; the stage adds it. */
  readonly root: THREE.Object3D;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** Put them here at once. */
  place(at: StandSpot): void;
  /** Go along these spots (the last is where they stop). Resolves true there, false if told to do something else first. */
  walk(path: readonly GroundSpot[], pace?: CastPace): Promise<boolean>;
  /** Go with a moving spot, each frame just there, their legs walking as it moves (Lena on John's shoulder); null: on their own. */
  follow(spot: (() => StandSpot) | null): void;
  /** Stop where they are. */
  stop(): void;
  /** Their body turned this way (eased), or toward a spot. */
  face(to: number | GroundSpot): void;
  /** Their head (and eyes) kept on this, or null: ahead. */
  lookAt(point: StoryPoint | null): void;
  /** They are speaking for this long: mouth or hands, turned to whoever they talk to. */
  talk(seconds: number): void;
  gesture(kind: Gesture): void;
  hold(prop: CastProp): void;
  /** Take up a pose, eased over `seconds`; resolves once in it. */
  pose(name: CastPose, seconds?: number): Promise<void>;
  /** Where their head is now (world), for cameras and labels. */
  head(out: THREE.Vector3): THREE.Vector3;
  /** Where their right (-1) or left (+1) hand is now (world). */
  hand(side: 1 | -1, out: THREE.Vector3): THREE.Vector3;
  /** Shown at all; a hidden one is not drawn, stepped or in the way. */
  shown: boolean;
  /** In the player's way (a circle this wide on the floor), or 0. */
  readonly radius: number;
  /** Once a frame of play. `player`: where the player's head is. */
  update(dt: number, player: THREE.Vector3, camera: THREE.Vector3): void;
  dispose(): void;
}

/** Makes cast members by name (story/cast/castList.ts names the model file each one wears: swap it there and nowhere else). */
export interface CastFactory { make(id: CharacterId): Promise<CastMember> }

// ---- DIALOGUE ----------------------------------------------------------------------------------------------------------

/** How a line reaches the player: face to face, over the radio, a radio breaking up, a saved recording, a device's own voice. */
export type LineVia = 'person' | 'radio' | 'broken' | 'recording' | 'device';

/** ONE LINE: who says it, the words, and how. Its `id` is also its voice file's name (public/audio/voices/<id>.mp3). */
export interface Line {
  readonly id: string;
  readonly who: CharacterId;
  readonly text: string;
  readonly via?: LineVia;
  /** On screen this long; if not given, its voice file's length, or as long as it takes to read. */
  readonly seconds?: number;
  /** A pause after it (0.25 if not given). */
  readonly after?: number;
  readonly gesture?: Gesture;
  /** The shot on this line, by its name in the conversation's `shots` (only in a cinematic conversation). */
  readonly shot?: string;
}

/**
 * A CONVERSATION: lines in order. `view` is how it is played: 'play' the player keeps control and it is heard as they go;
 * 'talk' a close two-shot with the buttons away (the optional talks); 'cinematic' the shots the chapter gives it.
 */
export interface Conversation {
  readonly id: string;
  readonly lines: readonly Line[];
  readonly view?: 'play' | 'talk' | 'cinematic';
  /** Who the talk is with (for `view: 'talk'`: the other face in the two-shot). */
  readonly with?: CharacterId;
  /** Once only (the default), or again each time it is asked for. */
  readonly repeat?: boolean;
}

/** Voices, if there are any (story/cinema/voices.ts). With no file for a line, the subtitles carry it alone. */
export interface Voices {
  /** Get these lines' files in, so they start without a wait. Never throws; a missing file is a silent line. */
  load(ids: readonly string[]): Promise<void>;
  /** How long this line's voice lasts, or null (no voice for it). */
  lengthOf(id: string): number | null;
  /** Say it now, the way it is heard (`via`), from this point in the world if it has one. Returns a way to stop it. */
  play(line: Line, at: StoryPoint | null): () => void;
}

// ---- THE PLAYER'S CONTROL ----------------------------------------------------------------------------------------------

/**
 * WHAT THE PLAYER CAN DO NOW. 'free': everything. 'walk': the stick and the view, slowly, nothing else (helping Lena).
 * 'held': the view turns, the body stands still. 'cinematic': the story has the body and the camera, the buttons fade away.
 */
export type ControlMode = 'free' | 'walk' | 'held' | 'cinematic';

/** One owner's hold on the control. ALWAYS released (use `story.withControl`, which does it even if the script stops). */
export interface ControlClaim {
  readonly owner: string;
  readonly mode: ControlMode;
  release(): void;
}

/** The strictest claim standing decides; with none, the player is free. So whatever order claims end in, control comes back. */
export interface PlayerControl {
  readonly mode: ControlMode;
  /** The fastest the player may go now, m/s (Infinity: as the stick says). */
  readonly speedMost: number;
  claim(owner: string, mode: ControlMode, options?: { readonly speedMost?: number }): ControlClaim;
}

/**
 * THE PLAYED CHARACTER, AS THE STORY MOVES THEM (story/stage.ts joins it to the game). While the story walks, turns or
 * looks for them, claim 'cinematic' or 'held' first.
 */
export interface StoryPlayer {
  readonly id: 'john' | 'mary';
  readonly x: number;
  readonly z: number;
  /** The way their body faces, and the way the camera looks. */
  readonly yaw: number;
  readonly viewYaw: number;
  /** Where their eyes are (world). */
  readonly eye: THREE.Vector3;
  /** Walk to a spot by themselves (m/s; 1.1 is a walk, 2.6 a jog). Resolves there, or once held up for 2 s. */
  walkTo(to: GroundSpot, speed?: number): Promise<void>;
  /** Their body turned this way, or toward a spot; null: theirs again. */
  face(to: number | GroundSpot | null): void;
  /** Their head on this point; null: theirs again. */
  lookAt(point: StoryPoint | null): void;
  /** Put them here at once (behind a black screen, or a checkpoint). */
  place(at: StandSpot): void;
  /** A pose of the library laid over them (heroine/poses/library), eased over `seconds`; null: off. */
  pose(id: string | null, seconds?: number): void;
  /** Their right (-1) or left (+1) hand on this point (Lena's hand, a wall, their own mouth with a mug), or null: let go. */
  reach(side: 1 | -1, point: StoryPoint | null): void;
  /** A thing in that hand (default the right), or 'none'. */
  hold(prop: CastProp, side?: 1 | -1): void;
  /** Just in front of their lips now (world): where a mug is raised to. */
  readonly mouth: THREE.Vector3;
  /** The view turned this way when the player gets it back (first person: their eyes). */
  setView(yaw: number, pitch?: number): void;
}

// ---- CAMERA ------------------------------------------------------------------------------------------------------------

/** A SHOT: where the camera is and what it looks at, and, if it moves, where it ends. */
export interface Shot {
  readonly from: StoryPoint;
  readonly look: StoryPoint;
  /** It moves to here, looking there, over `seconds` (eased). */
  readonly to?: StoryPoint;
  readonly lookTo?: StoryPoint;
  /** How long it runs; a still shot holds until the next one or the hand-back. */
  readonly seconds?: number;
  /** Field of view, degrees (the game's own if not given); `fovTo` if it changes. */
  readonly fov?: number;
  readonly fovTo?: number;
  /** Seconds to glide into it from the picture before (0, the default: a cut). */
  readonly glide?: number;
  /** A hand-held camera's drift, metres (0 none; 0.01 is a calm breath, 0.04 running). */
  readonly drift?: number;
}

/** THE STORY'S CAMERA, over the game's own (camera/cameraRig.ts), which goes on underneath and gets the picture back. */
export interface StoryCamera {
  /** A shot has the picture (or is handing it back). */
  readonly active: boolean;
  /** Play this shot; resolves when its move is done (a still one: at once). */
  play(shot: Shot): Promise<void>;
  /** A close two-shot on these two, over the listener's shoulder; `on` says whose face it is on now. */
  twoShot(a: StoryPoint, b: StoryPoint, on: 'a' | 'b'): void;
  /** Give the picture back to the game's camera, gliding over `seconds` (0: a cut). */
  handBack(seconds?: number): Promise<void>;
}

// ---- THE SCANNER -------------------------------------------------------------------------------------------------------

/** Something that can be scanned: a marking on a wall, a symbol on the column. */
export interface Scannable {
  readonly id: string;
  readonly at: THREE.Vector3;
  readonly facing: THREE.Vector3;
  readonly inscription: Inscription;
  setGlow(amount: number): void;
}

/** A signal as a pattern of beats: true a pulse, false a silence, each `beat` seconds, then `rest` before it comes again. */
export interface SignalPattern { readonly beats: readonly boolean[]; readonly beat: number; readonly rest: number }

/** THE SIGNAL of the opening demo: three pulses, a gap, one pulse. John's scanner, the black, the coffee machine, Mary's screen. */
export const THE_SIGNAL: SignalPattern = { beats: [true, true, true, false, true], beat: 0.42, rest: 1.5 };

/** What the scanner's display says of a scan. */
export interface ScanReport { readonly title: string; readonly lines: readonly string[]; readonly signal?: SignalPattern; readonly warn?: boolean }

// ---- INTERACTIONS, EVENTS, FLAGS -----------------------------------------------------------------------------------------

/** SOMETHING TO DO: near it and looking at it the prompt says `word` (TALK, HELP LENA, TRACE); a tap calls `act`. */
export interface Interaction {
  readonly id: string;
  readonly at: StoryPoint;
  readonly word: string;
  /** How near (metres along the ground); 2.4 if not given. */
  readonly reach?: number;
  /** Offered only while this is true. */
  when?(): boolean;
  act(): void;
}

/** WHEN SOMETHING HAPPENS: checked once a frame of play (story/engine/triggers.ts makes the usual ones). */
export type Trigger = () => boolean;

/** WHAT THE STORY REMEMBERS: small named facts, kept with the checkpoint ('talked.theo': true, 'scans': 2). */
export interface StoryFlags {
  get(name: string): boolean | number | string | undefined;
  has(name: string): boolean;
  set(name: string, value?: boolean | number | string): void;
  all(): Readonly<Record<string, boolean | number | string>>;
}

// ---- QUESTS ------------------------------------------------------------------------------------------------------------

/** AN OBJECTIVE: its title, the line under it, and where to go (the arrows, the minimap, the distance). */
export interface Objective { readonly id: string; readonly title: string; readonly line?: string }

export interface QuestLog {
  readonly now: Objective | null;
  /** The ids of those done, in order. */
  readonly done: readonly string[];
  begin(objective: Objective, to?: GroundSpot | null): void;
  /** The line under the title (a count, the next thing to do). */
  line(text: string): void;
  /** Where to go now; null: nowhere. */
  to(place: GroundSpot | null): void;
  /** Ticked off (and gone from the screen after a moment). */
  finish(): void;
  /** Off the screen with no tick (the exit he cannot reach). */
  drop(): void;
}

// ---- CHAPTERS AND CHECKPOINTS --------------------------------------------------------------------------------------------

export type ChapterId = 'johnPrologue' | 'maryHeadquarters';

/**
 * A STEP OF A CHAPTER. `run` plays it. `skip` leaves the world as it is once this step is over, at once and silently:
 * coming back to a checkpoint, every step before it is skipped, then its own `run` begins. So a restart is always the
 * same world the player left, however it is changed later.
 */
export interface ChapterStep<W> {
  readonly id: string;
  /** Which scene it is in (the test start ?scene=N begins at the first step of that scene). */
  readonly scene: number;
  /** Where the player stands when it is come back to; if not given, where they stood when it was saved. */
  start?(w: W): StandSpot;
  /** False: not a place to come back to (a moment in the middle of something: the one before it is used). */
  readonly checkpoint?: boolean;
  run(story: Story, w: W): Promise<void>;
  skip?(story: Story, w: W): void | Promise<void>;
}

/** WHERE THE PLAYER IS IN THE STORY, kept on the phone. A different `version` is not read (the story starts at its beginning). */
export interface Checkpoint {
  readonly version: number;
  readonly chapter: ChapterId;
  readonly step: string;
  readonly flags: Readonly<Record<string, boolean | number | string>>;
  readonly done: readonly string[];
  readonly player: StandSpot;
}

export interface CheckpointStore {
  load(): Checkpoint | null;
  save(checkpoint: Checkpoint): void;
  clear(): void;
}

// ---- THE STORY, AS A CHAPTER'S SCRIPT SEES IT ------------------------------------------------------------------------------

export interface Story {
  // -- time --
  /** Seconds of play since it began. */
  readonly now: number;
  wait(seconds: number): Promise<void>;
  /** Until this is true (checked once a frame of play). */
  until(test: Trigger): Promise<void>;
  /** Call `act` when this becomes true, once, while the script goes on. Returns a way to take it back. */
  when(test: Trigger, act: () => void): () => void;

  // -- what is said --
  /** Play a conversation to its end. A `talk` or `cinematic` one takes the control and gives it back by itself. */
  play(conversation: Conversation, shots?: Readonly<Record<string, Shot>>): Promise<void>;
  /** One line. */
  speak(line: Line): Promise<void>;

  // -- what to do --
  readonly quest: QuestLog;
  offer(interaction: Interaction): void;
  withdraw(id: string): void;
  hint(text: string, seconds?: number): void;

  // -- the scanner --
  addScannables(items: readonly Scannable[]): void;
  isScanned(id: string): boolean;
  /** Scanned already (a checkpoint come back to): no display, no sound. */
  markScanned(id: string): void;
  scannedOf(ids: readonly string[]): number;
  /** Until this is scanned AND its display is read (closed). */
  scanned(id: string): Promise<void>;

  // -- who has the player and the picture --
  readonly control: PlayerControl;
  /** Do this with the control held, and give it back whatever happens. */
  withControl<T>(owner: string, mode: ControlMode, act: () => Promise<T>, options?: { readonly speedMost?: number }): Promise<T>;
  readonly camera: StoryCamera;
  readonly player: StoryPlayer;
  readonly cast: ReadonlyMap<CharacterId, CastMember>;
  shake(strength: number, seconds: number): void;

  // -- what is remembered --
  readonly flags: StoryFlags;
}
