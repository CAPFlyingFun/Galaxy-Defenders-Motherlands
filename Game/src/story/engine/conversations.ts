// ============================================================================
// conversations.ts -- WHO IS SPEAKING: never two conversations at once, whatever the player does (contracts.ts
// `Conversation`, `Line`).
//
// The player is free while most of the story is told, so talks can meet: Mary's message still playing as he reaches the
// wall, TALK tapped while somebody calls on the radio, a scan finished in the middle of a line. THE RULES:
//
//   1. ONE HAS THE FLOOR. The others wait their turn, in the order they were asked for. Nothing asked for is lost.
//   2. WHAT HAS THE PLAYER GOES FIRST. A talk or a cinematic, or anything said while the story holds the player, takes the
//      floor at once from something said "as they go". The line it cut short is said again afterwards from its beginning
//      (or, if most of it had been heard, the next one follows), and that conversation goes on to its end.
//   3. A LINE TOO LATE IS NOT SAID. A conversation may be asked for with `while`: whether it is still worth saying ("he is
//      still near the wall"). It is looked at when its turn comes and between its lines, never in the middle of one.
//   4. `cutIn`: something so urgent ("Everyone, back to the entrance!") that what is being said stops there, and what
//      was waiting is not said any more.
//   5. WHOEVER ASKED ALWAYS GOES ON. Said, dropped or broken by an error, the script waiting for it carries on; the flag
//      'said.<id>' is set only when it was said to its end.
//   6. THE PLAYER AND THE PICTURE COME BACK WHATEVER HAPPENS. A talk takes the control as its turn comes, turns the two to
//      each other, and at its end (or if it is dropped, or breaks) gives back the camera, their heads and the control.
//
// The words are on the screen the moment a line begins. Its voice may come late (a slow phone, a file still on its way):
// the subtitle never waits for it, and a voice that turns up while its line is on is heard to its end.
//
// It is moved on by the game's own frames (`step`), so a paused game pauses mid-sentence.
// ============================================================================
import * as THREE from 'three';
import type { CastMember, CharacterId, Conversation, Line, Shot, StoryCamera, StoryFlags, StoryPlayer, StoryPoint, Trigger, Voices, ControlClaim } from '../contracts';
import { speakerName } from '../data/speakers';
import type { Control } from './playerControl';
import type { StoryScreen, StorySounds } from './screen';

/** Reading time with no voice: so much for every line, so much a word, never under or over these (seconds). GAME TUNING. */
const READ = { line: 1.2, word: 0.32, least: 2.0, most: 6 } as const;
/** The pause after a line, if it does not say (seconds). */
const AFTER = 0.25;
/** A voice this much longer than it says it is still ends inside its line (seconds). */
const VOICE_TAIL = 0.15;
/** A line cut short with this share of it heard is not said again. */
const HEARD = 0.6;
/** The picture glides back to the game's camera over this long after a talk, and is waited for at most so long (seconds). */
const BACK_SECONDS = 0.5, BACK_AT_MOST = 1.5;

/** How a conversation is asked for, past its words (rules 3 and 4 above). */
export interface PlayOptions {
  /** Still worth saying? Looked at when its turn comes and between its lines; once false, the rest is left out. */
  readonly while?: Trigger;
  /** It cannot wait: what is being said stops, what was waiting is dropped, and this is said now. */
  readonly cutIn?: boolean;
}

export interface SpeakingParts {
  readonly screen: Pick<StoryScreen, 'say'>;
  readonly sounds: StorySounds;
  readonly voices: Voices;
  readonly camera: StoryCamera;
  readonly player: StoryPlayer;
  readonly cast: ReadonlyMap<CharacterId, CastMember>;
  readonly control: Control;
  readonly flags: StoryFlags;
  /** The story's clock (seconds of play). */
  now(): number;
}

/** The line being said now. */
interface Saying { readonly line: Line; readonly from: number; until: number; voiced: boolean; readonly radio: boolean; stopVoice: (() => void) | null }

/** One conversation asked for: waiting, or being said. */
interface Telling {
  readonly conversation: Conversation;
  readonly shots: Readonly<Record<string, Shot>>;
  /** It goes before what is said "as they go" (rule 2). */
  readonly first: boolean;
  readonly worth: Trigger | null;
  readonly done: () => void;
  /** The next line to say, the one being said, and until when it pauses after the last. */
  k: number;
  saying: Saying | null;
  pauseUntil: number;
  /** A talk's hold on the player; the way the other one faced before it; and, at its end, the picture gliding back. */
  claim: ControlClaim | null;
  otherYaw: number | null;
  closing: { handed: boolean; readonly atMost: number } | null;
}

export const readingTime = (text: string): number => Math.min(READ.most, Math.max(READ.least, READ.line + text.split(/\s+/).length * READ.word));

export class Conversations {
  /** Every one not over yet, in the order they were asked for. */
  private readonly all: Telling[] = [];
  /** The one that has the floor. */
  private floor: Telling | null = null;
  private readonly mouth = new THREE.Vector3();
  private readonly theirHead = new THREE.Vector3();
  private readonly myHead = new THREE.Vector3();

  constructor(private readonly parts: SpeakingParts) {}

  /** The line on the screen now, or null. */
  get line(): Line | null { return this.floor?.saying?.line ?? null; }
  /** The conversation that has the floor, by its id ('' none). */
  get speaking(): string { return this.floor?.conversation.id ?? ''; }

  /** Say this; resolves when it is over (said to its end, or left out: rules 3 to 5). */
  say(conversation: Conversation, shots: Readonly<Record<string, Shot>> = {}, options: PlayOptions = {}): Promise<void> {
    const { flags, control, voices } = this.parts;
    // (once only, unless it says it may be repeated)
    if (!conversation.lines.length || (!conversation.repeat && flags.has(`said.${conversation.id}`))) return Promise.resolve();
    void voices.load(conversation.lines.map((line) => line.id).filter((id) => id !== '')).catch(() => undefined);
    if (options.cutIn) this.silence();
    return new Promise((done) => {
      const held = control.mode === 'held' || control.mode === 'cinematic';
      this.all.push({
        conversation, shots, done, worth: options.while ?? null, first: held || (conversation.view ?? 'play') !== 'play',
        k: 0, saying: null, pauseUntil: 0, claim: null, otherYaw: null, closing: null,
      });
      // (its first words at once if nobody else is speaking, not a frame later)
      this.step();
    });
  }

  /** Nothing more is said: the line stops, those waiting are left out, and any talk gives the player back at once. */
  silence(): void { for (const telling of [...this.all]) this.end(telling, false); }

  /** Once a frame of play (and whenever something is asked for). */
  step(): void {
    const now = this.parts.now();
    for (const telling of [...this.all]) if (!telling.saying && !telling.closing && !this.allSaid(telling) && !this.worthSaying(telling)) this.end(telling, false);
    this.giveFloor();
    const telling = this.floor;
    if (!telling) return;
    try { this.moveOn(telling, now); }
    catch (error) {
      // (a shot, a voice or a character that breaks costs its conversation, not the story)
      console.error(`The conversation "${telling.conversation.id}" stopped:`, error);
      this.end(telling, false);
    }
  }

  // ---- the floor ------------------------------------------------------------------------------------------------------

  /** To the first asked for of those that go first, else of the rest; whoever had it stops where they are (rule 2). */
  private giveFloor(): void {
    // (one that has the player, or is giving them back, is never cut)
    if (this.floor && (this.floor.first || this.floor.closing)) return;
    const next = this.all.find((t) => t.first) ?? this.floor ?? this.all[0] ?? null;
    if (next === this.floor) return;
    if (this.floor) this.cut(this.floor);
    this.floor = next;
  }

  private allSaid(telling: Telling): boolean { return telling.k >= telling.conversation.lines.length; }

  private worthSaying(telling: Telling): boolean {
    if (!telling.worth) return true;
    try { return telling.worth(); } catch (error) { console.error(error); return false; }
  }

  /** The line stops here: said again later, or passed over if most of it was heard. */
  private cut(telling: Telling): void {
    const s = telling.saying;
    if (!s) return;
    if ((this.parts.now() - s.from) / (s.until - s.from) >= HEARD) telling.k++;
    this.hush(telling);
  }

  // ---- line after line ------------------------------------------------------------------------------------------------

  private moveOn(telling: Telling, now: number): void {
    if (telling.closing) {
      if (telling.closing.handed || now >= telling.closing.atMost) this.end(telling, true);
      return;
    }
    const s = telling.saying;
    if (s) {
      // (its voice got in late: heard to its end)
      if (!s.voiced) {
        const long = this.parts.voices.lengthOf(s.line.id);
        if (long !== null) { s.voiced = true; s.until = Math.max(s.until, now + long + VOICE_TAIL); }
      }
      if (now < s.until) return;
      this.hush(telling);
      telling.k++;
      telling.pauseUntil = now + (s.line.after ?? AFTER);
    }
    if (now < telling.pauseUntil) return;
    if (this.allSaid(telling)) { this.close(telling, now); return; }
    this.sayLine(telling, telling.conversation.lines[telling.k], now);
  }

  /** One line: the shot it is seen in, its subtitle, its voice, the speaker's hands. */
  private sayLine(telling: Telling, line: Line, now: number): void {
    const { screen, sounds, voices, camera, control, cast } = this.parts, { conversation } = telling;
    const view = conversation.view ?? 'play';
    if (view !== 'play' && !telling.claim) telling.claim = control.claim(`conversation ${conversation.id}`, 'cinematic');
    if (view === 'talk') this.faceToFace(telling, line.who === conversation.with);
    const shot = view === 'cinematic' && line.shot ? telling.shots[line.shot] : undefined;
    if (shot) void camera.play(shot);

    const via = line.via ?? 'person', radio = via === 'radio' || via === 'broken', who = via === 'person' ? cast.get(line.who) ?? null : null;
    const voice = voices.lengthOf(line.id), told = Math.max(line.seconds ?? 0, voice === null ? 0 : voice + VOICE_TAIL);
    const seconds = told > 0 ? told : readingTime(line.text);
    const saying: Saying = telling.saying = { line, from: now, until: now + seconds, voiced: voice !== null, radio, stopVoice: null };
    screen.say(speakerName(line.who), line.text, radio);
    if (radio) sounds.radioOn();
    saying.stopVoice = voices.play(line, who ? () => who.head(this.mouth) : null);
    who?.talk(seconds);
    if (line.gesture) who?.gesture(line.gesture);
  }

  /** The line off the screen, its voice and radio with it. */
  private hush(telling: Telling): void {
    const s = telling.saying;
    if (!s) return;
    telling.saying = null;
    this.parts.screen.say(null);
    if (s.radio) this.parts.sounds.radioOff();
    s.stopVoice?.();
  }

  // ---- a talk: the two of them, the camera and the player -----------------------------------------------------------------

  /** A two-shot of the player and who they talk to, on whoever speaks now; each turned to the other. */
  private faceToFace(telling: Telling, theirs: boolean): void {
    const { cast, player, camera } = this.parts, id = telling.conversation.with, other = id ? cast.get(id) : null;
    if (!other?.shown) return;
    const mine: StoryPoint = () => this.myHead.copy(player.eye), hers: StoryPoint = () => other.head(this.theirHead);
    if (telling.otherYaw === null) {
      telling.otherYaw = other.yaw;
      player.face(other);
      player.lookAt(hers);
      other.face(player);
      other.lookAt(mine);
    }
    camera.twoShot(mine, hers, theirs ? 'b' : 'a');
  }

  /** The last line is said: a talk hands the picture back to the game's camera before it lets the player go. */
  private close(telling: Telling, now: number): void {
    const { claim } = telling, { control, player, camera } = this.parts;
    // (inside a moment of the story's own, that moment keeps the picture)
    if (!claim || control.modeWithout(claim) === 'cinematic') { this.end(telling, true); return; }
    player.setView(player.yaw);
    const closing = { handed: false, atMost: now + BACK_AT_MOST };
    telling.closing = closing;
    const handed = (): void => { closing.handed = true; };
    camera.handBack(BACK_SECONDS).then(handed, handed);
  }

  /** Over, one way or another: everything it held given back, and whoever asked for it goes on. */
  private end(telling: Telling, said: boolean): void {
    const at = this.all.indexOf(telling);
    if (at < 0) return;
    this.all.splice(at, 1);
    if (this.floor === telling) this.floor = null;
    const { flags, control, player, cast, camera } = this.parts, { conversation, claim } = telling;
    try {
      this.hush(telling);
      if (telling.otherYaw !== null) {
        player.face(null);
        player.lookAt(null);
        const other = conversation.with ? cast.get(conversation.with) : null;
        other?.lookAt(null);
        other?.face(telling.otherYaw);
      }
      if (claim && !telling.closing && camera.active && control.modeWithout(claim) !== 'cinematic') void camera.handBack(0);
    } catch (error) { console.error(error); }
    claim?.release();
    if (said && conversation.id) flags.set(`said.${conversation.id}`);
    telling.done();
  }
}
