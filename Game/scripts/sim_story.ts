// ============================================================================
// sim_story.ts -- THE STORY'S ENGINE AND SCENE 1 PLAYED WITH NO BROWSER: every rule checked in a few seconds.
//
// The engine (src/story/engine/) is the game's own. What stands in for the game is what it talks to: a screen that writes
// down what it is told, silent sounds, voices of a given length, a camera that only counts its seconds, a played character
// who walks along a straight passage, and simple members of the cast. Frames of a thirtieth of a second.
//
//   RULES         conversations meeting each other (conversations.ts, rules 1 to 6), control claims let go in any order,
//                 moments of film that break, triggers, optional talks, the scanner.
//   CHECKPOINTS   saved and read back; damaged, old, half written; a phone that keeps nothing; EVERY STEP OF BOTH CHAPTERS
//                 come back to: the steps before it skipped, only it and what follows played, the player free.
//   A BROKEN STEP the story goes on from the next.
//   SCENE 1       played by nine different players (one walks, one runs, one never scans, one goes back...): every line in
//                 the draft's order, never two at once, nobody held who should be free, always through to Scene 2. Then
//                 again from each of its own checkpoints.
//
// RUN IT (from Game/; esbuild comes with Vite, `@charb` is the builder's folder as in vite.config.ts):
//   node_modules/.bin/esbuild scripts/sim_story.ts --bundle --platform=node --format=esm --loader:.css=empty \
//     --alias:@charb=../Char_B/src --outfile=/tmp/sim_story.mjs && node /tmp/sim_story.mjs [players|rules|checkpoints]
// WITH (environment): SIM_LOG=1 every line said, with the second and the metre it was said at.
// ============================================================================
import * as THREE from 'three';
import type { CastMember, ChapterId, CharacterId, Checkpoint, ChapterStep, Conversation, ControlMode, Line, Shot, StandSpot, StoryCamera, StoryPlayer, StoryPoint, Voices } from '../src/story/contracts';
import { StoryDirector } from '../src/story/engine/storyDirector';
import { runChapter, type StoryStep } from '../src/story/engine/chapterRunner';
import { CHECKPOINT_VERSION, checkpoints, readCheckpoint, saveChapterStart, storyStart, type StoryStart } from '../src/story/engine/checkpoints';
import { Control } from '../src/story/engine/playerControl';
import { readingTime } from '../src/story/engine/conversations';
import { offerTalk } from '../src/story/engine/interactions';
import { after, all, any, flagged, near } from '../src/story/engine/triggers';
import type { StoryScreen } from '../src/story/engine/screen';
import { JOHN_PROLOGUE, PASSAGE_STEPS, type PrologueWorld } from '../src/story/chapters/johnPrologue';
import { MARY_HEADQUARTERS } from '../src/story/chapters/maryHeadquarters';
import { FIRST_TREMOR, IN_THE_DARK, MARYS_MESSAGE, SECOND_TREMOR, THE_GAP, THE_WALL, THE_WALL_SCANNED } from '../src/story/data/scene1';

const STEP = 1 / 30;
const LOG = process.env.SIM_LOG === '1';

// ---- RESULTS ----------------------------------------------------------------------------------------------------------------

let passed = 0, failed = 0;
function check(what: string, ok: boolean, detail: unknown = ''): void {
  if (ok) passed++; else failed++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${what}${ok || detail === '' ? '' : `   ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
}
/** (errors the engine tells of are part of some tests: counted, not printed) */
let told: string[] = [];
console.error = (...parts: unknown[]) => { told.push(parts.map((p) => (p instanceof Error ? p.message : String(p))).join(' ')); };

// ---- THE PHONE'S STORAGE ------------------------------------------------------------------------------------------------------

class Box {
  kept = new Map<string, string>();
  refuses = false;
  getItem(k: string): string | null { if (this.refuses) throw new Error('refused'); return this.kept.get(k) ?? null; }
  setItem(k: string, v: string): void { if (this.refuses) throw new Error('refused'); this.kept.set(k, v); }
  removeItem(k: string): void { if (this.refuses) throw new Error('refused'); this.kept.delete(k); }
}
const local = new Box(), tab = new Box();
const page = { search: '' };
Object.assign(globalThis, { localStorage: local, sessionStorage: tab, location: page });

// ---- THE STAND-INS ------------------------------------------------------------------------------------------------------------

/** What a line was, when, and where the player was. */
interface Said { id: string; text: string; at: number; s: number; mode: ControlMode }

class SimScreen {
  said: Said[] = [];
  now = '';
  /** A line put up while another was still there: two at once. */
  overlaps: string[] = [];
  objective: string | null = null;
  under = '';
  black = 1;
  cinematic = false;
  displays: string[] = [];
  hints: string[] = [];
  private displayLeft = 0;
  constructor(private readonly sim: () => Sim) {}
  get displayOpen(): boolean { return this.displayLeft > 0; }
  say(who: string | null, text = ''): void {
    if (who === null) { this.now = ''; return; }
    if (this.now) this.overlaps.push(`${this.now} / ${text}`);
    this.now = text;
    const sim = this.sim(), line = sim.story.talk.line;
    this.said.push({ id: line?.id ?? '', text, at: sim.story.now, s: sim.player.z, mode: sim.story.control.mode });
    if (LOG) console.log(`    ${sim.story.now.toFixed(1).padStart(6)} s  ${sim.player.z.toFixed(0).padStart(4)} m  ${sim.story.control.mode.padEnd(9)} ${who}: ${text}`);
  }
  setObjective(title: string | null, line = ''): void { this.objective = title; this.under = line; }
  setObjectiveLine(line: string): void { this.under = line; }
  objectiveDone(): void { this.objective = null; }
  fade(to: number): void { this.black = to; }
  showReport(report: { title: string }, _ins: unknown, seconds = 9): void { this.displays.push(report.title); this.displayLeft = seconds; }
  showDisplay(title: string, _ins: unknown, _lines: unknown, seconds: number): void { this.displays.push(title); this.displayLeft = seconds; }
  closeDisplay(): void { this.displayLeft = 0; }
  showHint(text: string): void { this.hints.push(text); }
  setCinematic(on: boolean): void { this.cinematic = on; }
  showTimeCard(): void { /* seen in the browser */ }
  showChip(): void { /* seen in the browser */ }
  showTitle(): void { /* seen in the browser */ }
  showCard(): void { /* seen in the browser */ }
  hideCard(): void { /* seen in the browser */ }
  setScanning(): void { /* seen in the browser */ }
  dispose(): void { this.now = ''; }
  step(dt: number): void { this.displayLeft = Math.max(0, this.displayLeft - dt); }
}

class SimCamera implements StoryCamera {
  shots = 0;
  breaks: 'no' | 'play' | 'never back' = 'no';
  private on = false;
  private move: { left: number; done: () => void } | null = null;
  private back: { left: number; done: () => void } | null = null;
  get active(): boolean { return this.on; }
  play(shot: Shot): Promise<void> {
    if (this.breaks === 'play') throw new Error('the camera broke');
    this.shots++;
    this.back?.done(); this.back = null;
    this.on = true;
    return new Promise((done) => { this.move?.done(); this.move = { left: shot.seconds ?? 0, done }; });
  }
  twoShot(a: StoryPoint, b: StoryPoint): void { void this.play({ from: a, look: b }); }
  handBack(seconds = 0.6): Promise<void> {
    if (!this.on) return Promise.resolve();
    this.move?.done(); this.move = null;
    return new Promise((done) => { this.back = { left: this.breaks === 'never back' ? Infinity : seconds, done }; });
  }
  step(dt: number): void {
    const { move, back } = this;
    if (move && (move.left -= dt) <= 0) { this.move = null; move.done(); }
    if (back && (back.left -= dt) <= 0) { this.back = null; this.on = false; back.done(); }
  }
}

class SimVoices implements Voices {
  loaded: string[] = [];
  playing = 0;
  lengths = new Map<string, number>();
  load(ids: readonly string[]): Promise<void> { this.loaded.push(...ids); return new Promise(() => undefined); }   // (never done: nothing may wait for it)
  lengthOf(id: string): number | null { return this.lengths.get(id) ?? null; }
  play(): () => void { this.playing++; let on = true; return () => { if (on) { on = false; this.playing--; } }; }
}

class SimPlayer implements StoryPlayer {
  readonly id = 'john' as const;
  x = 0; z = 0; yaw = 0; viewYaw = 0;
  readonly eye = new THREE.Vector3(0, 1.65, 0);
  readonly mouth = new THREE.Vector3();
  facing: number | { x: number; z: number } | null = null;
  looking: StoryPoint | null = null;
  walk: { to: { x: number; z: number }; speed: number; done: () => void } | null = null;
  placed: StandSpot[] = [];
  walkTo(to: { x: number; z: number }, speed = 1.1): Promise<void> { this.walk?.done(); return new Promise((done) => { this.walk = { to, speed, done }; }); }
  face(to: number | { x: number; z: number } | null): void { this.facing = to; }
  lookAt(point: StoryPoint | null): void { this.looking = point; }
  place(at: StandSpot): void { this.walk?.done(); this.walk = null; this.x = at.x; this.z = at.z; this.yaw = at.yaw; this.placed.push(at); }
  pose(): void { /* nothing to see */ }
  reach(): void { /* nothing to see */ }
  hold(): void { /* nothing to see */ }
  setView(yaw: number): void { this.viewYaw = yaw; }
}

/** One of the cast: a place, a head, and what they were told. */
function simMember(id: CharacterId, x: number, z: number): CastMember & { told: string[] } {
  const log: string[] = [];
  let yaw = 1;
  return {
    id, root: new THREE.Object3D(), x, z, get yaw() { return yaw; }, shown: true, radius: 0.3, told: log,
    place: () => undefined, walk: () => Promise.resolve(true), follow: () => undefined, stop: () => undefined,
    face: (to) => { yaw = typeof to === 'number' ? to : Math.atan2(to.x - x, to.z - z); log.push(`face ${typeof to === 'number' ? to : 'spot'}`); },
    lookAt: (p) => { log.push(p ? 'look' : 'look away'); }, talk: () => { log.push('talk'); }, gesture: (g) => { log.push(g); },
    hold: () => undefined, pose: () => Promise.resolve(), head: (out) => out.set(x, 1.6, z), hand: (_s, out) => out.set(x, 1, z),
    update: () => undefined, dispose: () => undefined,
  };
}

/** Something that answers to anything (the chamber's stone, the sounds): for skipping other agents' steps. */
function anything(): never {
  const it: unknown = new Proxy(function () { /* asked anything, it answers itself */ }, {
    get: (_t, key) => (key === Symbol.toPrimitive ? () => 0 : key === 'then' ? undefined : it),
    set: () => true, apply: () => it, construct: () => it as object,
  });
  return it as never;
}

/** What the player at the phone wants to do this frame. */
interface Wish { speed: number; back?: boolean; lookAt?: { x: number; z: number } | null; tap?: boolean }

/** THE GAME AROUND THE STORY: a straight passage along +Z (metres along it = z), walked frame by frame. */
const LENGTH = 110, CRACK_FROM = 100;
class Sim {
  readonly screen: SimScreen = new SimScreen(() => this);
  readonly camera = new SimCamera();
  readonly voices = new SimVoices();
  readonly player = new SimPlayer();
  readonly story: StoryDirector;
  readonly world: PrologueWorld;
  readonly tremors: number[] = [];
  /** Seconds somebody held the player, and the owners seen while no shot was up. */
  readonly owners = new Set<string>();
  wish: (sim: Sim) => Wish = () => ({ speed: 0 });
  /** What stopped the script, if anything did. */
  stopped: unknown = null;
  over = false;

  constructor() {
    this.story = new StoryDirector({
      host: null as unknown as HTMLElement, overlay: this.screen as unknown as StoryScreen, camera: this.camera, voices: this.voices, player: this.player,
      sounds: { radioOn: () => { this.radios++; }, radioOff: () => { this.radios--; }, scanner: () => undefined },
    });
    this.story.control.onMode = (mode) => { this.screen.setCinematic(mode === 'cinematic'); };
    const marking = (id: string, s: number, side: 1 | -1) => ({ id, scannable: true, s, at: new THREE.Vector3(1.7 * side, 1.4, s), facing: new THREE.Vector3(-side, 0, 0), inscription: { rows: [], known: new Set<number>(), reconstructed: 0 }, setGlow: () => undefined });
    const tunnel = {
      markings: [marking('markingA', 23, 1), marking('markingB', 40, -1), marking('markingC', 63, 1)], start: { x: 0, z: 2.5, yaw: 0 }, length: LENGTH, crackFrom: CRACK_FROM,
      gapAt: new THREE.Vector3(0, 1.4, LENGTH), endDir: { x: 0, z: 1 }, shed: () => undefined, sOf: (_x: number, z: number) => z,
      pointAt: (s: number, out: { x: number; z: number; tx: number; tz: number }) => Object.assign(out, { x: 0, z: Math.max(0, Math.min(LENGTH, s)), tx: 0, tz: 1 }),
    };
    const light = { on: false, lit: false, set(on: boolean) { light.on = on; }, flicker: () => undefined, beam: anything() };
    const chamber = new Proxy({ entry: { x: 0, z: LENGTH + 1.2, yaw: 0 }, doorAt: new THREE.Vector3(0, 0, LENGTH), centre: new THREE.Vector3(0, 0, LENGTH + 15), energy: 0 } as Record<string, unknown>, {
      get: (t, key) => (key in t ? t[key as string] : anything()), set: (t, key, v) => { t[key as string] = v; return true; },
    });
    this.world = {
      stage: anything(), tunnel, flashlight: light,
      underground: { chamber, startFor: () => chamber.entry, inChamber: (_x: number, z: number) => z > LENGTH + 1, tunnel, setLights: () => undefined, openArch: () => Promise.resolve() },
      sounds: new Proxy({}, { get: (_t, key) => (key === 'rumble' ? () => { this.tremors.push(this.story.now); } : () => undefined) }),
      hq: { start: { x: 0, z: 1, yaw: 0 }, terminal: { standAt: { x: 0, z: 6, yaw: 0 } } },
      progress: () => this.player.z, john: () => ({ x: this.player.x, z: this.player.z }), playAgain: () => undefined, toHeadquarters: () => undefined,
    } as unknown as PrologueWorld;
  }
  radios = 0;

  run(chapter: ChapterId, steps: readonly StoryStep<PrologueWorld>[], start: Partial<StoryStart> = {}): void {
    const whole: StoryStart = { chapter, step: '', scene: null, from: null, test: false, ...start };
    runChapter(chapter, steps, this.story, this.world, whole, { flags: (from) => { if (from) { this.story.flags.fill(from.flags); this.story.quest.done = [...from.done]; } } })
      .then(() => { this.over = true; }, (error) => { this.stopped = error; });
  }

  async frame(): Promise<void> {
    const { player, story } = this, wish = this.wish(this), mode = story.control.mode, w = player.walk;
    if (w) {
      const dx = w.to.x - player.x, dz = w.to.z - player.z, left = Math.hypot(dx, dz), go = Math.min(left, w.speed * STEP);
      if (left > 1e-6) { player.x += (dx / left) * go; player.z += (dz / left) * go; }
      if (left - go < 0.04) { player.walk = null; w.done(); }
    } else if (mode === 'free' || mode === 'walk') {
      const ahead = wish.back ? -1 : 1, speed = Math.min(wish.speed, story.control.speedMost, mode === 'walk' ? 1.1 : Infinity);
      player.z = Math.max(0.8, player.z + ahead * speed * STEP);
      player.viewYaw = wish.lookAt ? Math.atan2(wish.lookAt.x - player.x, wish.lookAt.z - player.z) : wish.back ? Math.PI : 0;
      player.yaw = player.viewYaw;
      if (wish.tap && story.promptWord()) story.act();
    }
    player.eye.set(player.x, 1.65, player.z);
    this.screen.step(STEP);
    if (mode !== 'cinematic') for (const owner of story.control.owners()) this.owners.add(owner);
    story.update(STEP, player.x, player.z, player.eye, new THREE.Vector3(Math.sin(player.viewYaw), 0, Math.cos(player.viewYaw)));
    this.camera.step(STEP);
    // (everything the frame let go of runs on, as it does between two frames of the game)
    await new Promise<void>((done) => setImmediate(done));
  }

  async play(seconds: number, until: () => boolean = () => false): Promise<boolean> {
    for (let t = 0; t < seconds; t += STEP) { if (until()) return true; await this.frame(); }
    return until();
  }
}

const talk = (id: string, lines: readonly (Partial<Line> & { text: string })[], more: Partial<Conversation> = {}): Conversation =>
  ({ id, lines: lines.map((line, k) => ({ id: `${id}-${k + 1}`, who: 'john' as const, seconds: 2, ...line })), ...more });

// ---- THE RULES --------------------------------------------------------------------------------------------------------------------

async function rules(): Promise<void> {
  const texts = (sim: Sim): string[] => sim.screen.said.map((l) => l.text);

  console.log('\nCONVERSATIONS');
  {
    const sim = new Sim(), ends: string[] = [];
    void sim.story.play(talk('a', [{ text: 'a1' }, { text: 'a2' }])).then(() => ends.push('a'));
    void sim.story.play(talk('b', [{ text: 'b1', via: 'radio', who: 'marcus' }])).then(() => ends.push('b'));
    check('the first line is up the moment it is asked for', sim.screen.now === 'a1');
    await sim.play(9);
    check('two asked for together are said one after the other', texts(sim).join() === 'a1,a2,b1' && ends.join() === 'a,b' && !sim.screen.overlaps.length, { said: texts(sim), ends, over: sim.screen.overlaps });
    check('the radio is closed and the voices stopped after', sim.radios === 0 && sim.voices.playing === 0 && sim.screen.now === '');
    check('a flag says each was heard', sim.story.flags.has('said.a') && sim.story.flags.has('said.b'));
    void sim.story.play(talk('a', [{ text: 'a1' }]));
    await sim.play(0.2);
    check('once only, unless it says it repeats', texts(sim).length === 3);
    void sim.story.play(talk('r', [{ text: 'r1', seconds: 0.2 }], { repeat: true })); await sim.play(1);
    void sim.story.play(talk('r', [{ text: 'r1', seconds: 0.2 }], { repeat: true })); await sim.play(1);
    check('...and one that repeats is said again', texts(sim).filter((t) => t === 'r1').length === 2);
  }
  {
    const sim = new Sim(), theo = simMember('theo', 1, 1.5);
    sim.story.cast.set('theo', theo);
    void sim.story.play(talk('message', [{ text: 'm1' }, { text: 'm2', seconds: 3 }, { text: 'm3' }]));
    await sim.play(2.6);
    const before = sim.screen.now;
    void sim.story.play(talk('theo', [{ text: 't1', who: 'theo', gesture: 'shrug' }, { text: 't2' }], { view: 'talk', with: 'theo' }));
    check('a talk takes the floor at once from one said as he goes', before === 'm2' && sim.screen.now === 't1' && sim.story.control.mode === 'cinematic' && sim.camera.active, sim.screen.now);
    await sim.play(4.3);
    check('...holding the player till the picture is back', sim.story.control.mode === 'cinematic' && sim.screen.now === '');
    await sim.play(1);
    check('...then the line it cut is said again, the player free', texts(sim).join() === 'm1,m2,t1,t2,m2' && sim.story.control.mode === 'free' && !sim.camera.active, texts(sim));
    await sim.play(6);
    check('...and the message goes on to its end', texts(sim).join() === 'm1,m2,t1,t2,m2,m3' && sim.story.flags.has('said.message') && !sim.screen.overlaps.length);
    check('Theo talked, shrugged, and is turned back as he stood', theo.told.join() === 'face spot,look,talk,shrug,look away,face 1' && sim.player.facing === null && sim.player.looking === null, theo.told);
  }
  {
    const sim = new Sim();
    void sim.story.play(talk('m', [{ text: 'm1', seconds: 5 }, { text: 'm2' }]));
    await sim.play(4);
    void sim.story.withControl('a moment', 'held', () => sim.story.speak({ id: 'x', who: 'marcus', via: 'radio', text: 'now', seconds: 1 }));
    check('said while the story holds the player: at once too', sim.screen.now === 'now');
    await sim.play(5);
    check('a line cut near its end is not said twice', texts(sim).join() === 'm1,now,m2' && sim.radios === 0, texts(sim));
  }
  {
    const sim = new Sim(); let there = true; const ends: string[] = [];
    void sim.story.play(talk('m', [{ text: 'm1' }]));
    void sim.story.play(talk('w', [{ text: 'w1' }, { text: 'w2' }]), {}, { while: () => there }).then(() => ends.push('w'));
    void sim.story.play(talk('late', [{ text: 'l1' }]), {}, { while: () => false }).then(() => ends.push('late'));
    await sim.play(2.8);
    there = false;
    check('a line begun is finished', sim.screen.now === 'w1');
    await sim.play(4);
    check('what is no longer worth saying is left out, and its script goes on', texts(sim).join() === 'm1,w1' && ends.join() === 'late,w' && !sim.story.flags.has('said.w'), { said: texts(sim), ends });
  }
  {
    const sim = new Sim(), ends: string[] = [];
    for (const id of ['a', 'b']) void sim.story.play(talk(id, [{ text: id }])).then(() => ends.push(id));
    await sim.play(0.5);
    void sim.story.play(talk('run', [{ text: 'RUN' }]), {}, { cutIn: true });
    check('what cannot wait cuts in', sim.screen.now === 'RUN');
    await sim.play(4);
    check('...and nothing that was waiting is said after it', texts(sim).join() === 'a,RUN' && ends.join() === 'a,b' && !sim.screen.overlaps.length, { said: texts(sim), ends });
  }
  {
    const sim = new Sim();
    sim.voices.lengths.set('v-1', 3.5);
    void sim.story.play(talk('v', [{ text: 'v1', seconds: undefined }, { text: 'a line of so many words that it is read in four seconds', seconds: undefined }]));
    await sim.play(3.4);
    check('a line stays for its voice', sim.screen.now === 'v1');
    await sim.play(0.8);
    check('with no voice, for as long as it takes to read', sim.screen.now.startsWith('a line') && readingTime(sim.screen.now) > 4);
    sim.voices.lengths.set('v-2', 6);
    await sim.play(5.5);
    check('a voice that comes late is heard to its end', sim.screen.now.startsWith('a line'));
    await sim.play(1);
    check('...and no longer', sim.screen.now === '' && sim.voices.loaded.length === 2);
  }

  console.log('\nTHE PLAYER AND THE PICTURE COME BACK');
  {
    const sim = new Sim();
    sim.story.cast.set('theo', simMember('theo', 1, 1.5));
    sim.camera.breaks = 'play'; told = [];
    let over = false;
    void sim.story.play(talk('t', [{ text: 't1', who: 'theo' }], { view: 'talk', with: 'theo' })).then(() => { over = true; });
    await sim.play(0.2);
    check('a talk whose camera breaks costs the talk, not the story', over && sim.story.control.mode === 'free' && told.length === 1, told);
    sim.camera.breaks = 'never back';
    void sim.story.play(talk('u', [{ text: 'u1', who: 'theo', seconds: 0.5 }], { view: 'talk', with: 'theo' }));
    await sim.play(0.1);
    const had = sim.story.control.mode;
    await sim.play(3);
    check('a picture that never glides back does not keep the player', had === 'cinematic' && sim.story.control.mode === 'free');
  }
  {
    const sim = new Sim(); let caught = '';
    void sim.story.cinematic('broken', async () => { void sim.camera.play({ from: new THREE.Vector3(), look: new THREE.Vector3() }); await sim.story.wait(0.5); throw new Error('oh'); }).catch((e: Error) => { caught = e.message; });
    await sim.play(0.3);
    check('a moment of film has the player', sim.story.control.owners().join() === 'broken:cinematic' && sim.camera.active);
    await sim.play(1.5);
    check('...and gives everything back when its script breaks', caught === 'oh' && sim.story.control.mode === 'free' && !sim.camera.active);
    void sim.camera.play({ from: new THREE.Vector3(), look: new THREE.Vector3() });
    await sim.play(4);
    check('a shot the story forgot goes away by itself', !sim.camera.active);
    void sim.story.cinematic('outer', async () => {
      void sim.camera.play({ from: new THREE.Vector3(), look: new THREE.Vector3() });
      await sim.story.play(talk('in', [{ text: 'in1', seconds: 0.5, shot: 'one' }], { view: 'cinematic' }), { one: { from: new THREE.Vector3(), look: new THREE.Vector3() } });
      caught = sim.camera.active ? 'kept' : 'lost';
      await sim.story.wait(0.2);
    });
    await sim.play(3);
    check('a conversation inside a moment leaves it its picture', caught === 'kept' && !sim.camera.active && sim.story.control.mode === 'free');
  }
  {
    const control = new Control(), modes: ControlMode[] = [];
    control.onMode = (m) => modes.push(m);
    const a = control.claim('a', 'cinematic'), b = control.claim('b', 'walk', { speedMost: 0.7 }), c = control.claim('c', 'held');
    a.release(); a.release();
    const second = control.mode;
    c.release();
    check('claims let go in any order: the strictest left decides', second === 'held' && control.mode === 'walk' && control.speedMost === 0.7);
    b.release();
    check('...and with none left the player is free, told once each time', control.mode === 'free' && control.speedMost === Infinity && modes.join() === 'cinematic,held,walk,free', modes);
  }

  console.log('\nEVENTS, THINGS TO DO, THE SCANNER');
  {
    const sim = new Sim(); const happened: string[] = [];
    told = [];
    sim.story.when(near(sim.player, { x: 0, z: 5 }, 1), () => happened.push('near'));
    sim.story.when(all(after(sim.story, 1), flagged(sim.story, 'go')), () => happened.push('all'));
    sim.story.when(any(flagged(sim.story, 'never'), after(sim.story, 0.5)), () => happened.push('any'));
    const back = sim.story.when(after(sim.story, 0.2), () => happened.push('taken back')); back();
    sim.story.when(() => { throw new Error('bad test'); }, () => undefined);
    sim.story.when(() => true, () => { throw new Error('bad act'); });
    await sim.play(2);
    sim.story.flags.set('go'); await sim.play(0.1);
    sim.player.z = 4.5; await sim.play(0.5);
    check('each happens once, when it should; one that breaks breaks alone', happened.join() === 'any,all,near' && told.length === 2, { happened, told });
  }
  {
    const sim = new Sim(), lena = simMember('lena', 0, 3);
    sim.story.cast.set('lena', lena);
    offerTalk(sim.story, talk('t-lena', [{ text: 'l1', who: 'lena', seconds: 0.5 }], { view: 'talk', with: 'lena' }), { when: () => sim.player.z < 10 });
    sim.wish = () => ({ speed: 0 });
    sim.player.z = 1.2; await sim.play(0.1);
    check('TALK near her and looking at her', sim.story.promptWord() === 'TALK');
    sim.wish = () => ({ speed: 0, tap: true }); await sim.play(0.1); sim.wish = () => ({ speed: 0 });
    check('...a tap has the talk, no prompt meanwhile', sim.screen.now === 'l1' && sim.story.promptWord() === null);
    await sim.play(3);
    check('...once', sim.story.promptWord() === null && sim.story.flags.has('talked.lena') && sim.story.control.mode === 'free');
    offerTalk(sim.story, talk('t-lena', [{ text: 'l1', who: 'lena' }], { view: 'talk', with: 'lena' }));
    await sim.play(0.1);
    check('...and not offered again after a checkpoint', sim.story.promptWord() === null);
    told = [];
    sim.story.offer({ id: 'bad', at: new THREE.Vector3(0, 1, 3), word: 'BAD', act: () => { throw new Error('bad'); } });
    await sim.play(0.1); sim.story.act(); await sim.play(0.1);
    check('a thing that breaks is taken away', told.length === 1 && sim.story.promptWord() === null);
  }
  {
    const sim = new Sim(), wall = sim.world.tunnel.markings[0];
    sim.story.addScannables(sim.world.tunnel.markings, { markingA: { title: 'WALL A', lines: [] } });
    sim.player.z = 22.5; sim.wish = () => ({ speed: 0, lookAt: wall.at });
    await sim.play(0.2);
    check('SCAN near the wall and looking at it', sim.story.promptWord() === 'SCAN');
    sim.story.act(); await sim.play(1);
    check('it reads', sim.story.scanner.reading === 'markingA' && sim.story.promptWord() === null);
    sim.player.z = 30; await sim.play(0.2);
    check('walked away: lost, and told so', sim.story.scanner.reading === null && !sim.story.isScanned('markingA') && sim.screen.hints.length === 1);
    sim.player.z = 22.5; await sim.play(0.2); sim.story.act(); await sim.play(2.6);
    check('read: its report, and remembered in the flags', sim.screen.displays.join() === 'WALL A' && sim.story.flags.has('scanned.markingA') && sim.story.scannedOf(['markingA', 'markingB']) === 1);
    let read = false; void sim.story.scanned('markingA').then(() => { read = true; });
    await sim.play(1); const waited = !read; sim.screen.closeDisplay(); await sim.play(0.1);
    check('`scanned` waits until its display is read', waited && read);
  }
}

// ---- CHECKPOINTS --------------------------------------------------------------------------------------------------------------------

async function checkpointTests(): Promise<void> {
  console.log('\nCHECKPOINTS');
  const whole: Checkpoint = { version: CHECKPOINT_VERSION, chapter: 'johnPrologue', step: 'wall', flags: { 'said.x': true, n: 2 }, done: ['a'], player: { x: 1, z: 20, yaw: 0.5 } };
  const clean = (): void => { local.kept.clear(); tab.kept.clear(); local.refuses = tab.refuses = false; page.search = ''; };
  clean();
  checkpoints.save(whole);
  check('kept and read back whole', JSON.stringify(checkpoints.load()) === JSON.stringify(whole));
  const bad: Record<string, unknown> = {
    'not JSON': '{"version":1,"chap', 'of another version': { ...whole, version: CHECKPOINT_VERSION + 1 }, 'of no chapter': { ...whole, chapter: 'x' }, 'with no step': { ...whole, step: 3 },
    'with no place': { ...whole, player: null }, 'with a place that is no number': { ...whole, player: { x: null, z: 1, yaw: 0 } }, 'with a place a world away': { ...whole, player: { x: 1e9, z: 1, yaw: 0 } }, 'a list': [1], 'nothing': 'null',
  };
  check(`damaged ones are not used (${Object.keys(bad).length} kinds)`, Object.values(bad).every((b) => readCheckpoint(typeof b === 'string' ? b : JSON.stringify(b)) === null));
  const odd = readCheckpoint(JSON.stringify({ ...whole, flags: { ok: true, bad: { a: 1 }, n: null }, done: ['a', 3] }));
  check('...and an odd flag or two costs only itself', JSON.stringify(odd?.flags) === '{"ok":true}' && odd?.done.join() === 'a');
  clean(); local.refuses = true;
  checkpoints.save(whole);
  check('a phone that will not keep it: this tab does', checkpoints.load()?.step === 'wall');
  tab.refuses = true; checkpoints.save(whole);
  check('...and with neither, the story starts at its beginning', checkpoints.load() === null && storyStart().step === '' && storyStart().chapter === 'johnPrologue');
  clean(); local.kept.set('gdm.prologueScene', '4');
  check('the old save is Mary\'s chapter', storyStart().chapter === 'maryHeadquarters' && storyStart().from?.step === '');
  checkpoints.save(whole);
  check('...until a new one is kept', storyStart().from?.step === 'wall' && !local.kept.has('gdm.prologueScene'));
  page.search = '?scene=2';
  check('?scene=2 begins there, whatever is kept', storyStart().scene === 2 && storyStart().from === null && storyStart().test);
  page.search = '?step=tremor2';
  check('?step= too', storyStart().step === 'tremor2' && storyStart().test && storyStart().chapter === 'johnPrologue');

  console.log('\nEVERY STEP COME BACK TO');
  const chapters: [ChapterId, readonly ChapterStep<never>[]][] = [['johnPrologue', JOHN_PROLOGUE as readonly ChapterStep<never>[]], ['maryHeadquarters', MARY_HEADQUARTERS as readonly ChapterStep<never>[]]];
  for (const [chapter, steps] of chapters) {
    for (const [k, step] of steps.entries()) {
      clean(); told = [];
      const sim = new Sim(), ran: string[] = [], skipped: string[] = [];
      let shownInSkips = -1;
      // (headquarters' terminal is a page's: its own skips are played in the game, scripts/play_demo.py; here their order)
      const inBrowser = chapter === 'maryHeadquarters';
      // (their own ids, places and skips; their scripts only written down)
      const stand = steps.map((s) => ({ ...s, run: async () => { if (shownInSkips < 0) shownInSkips = sim.screen.hints.length + sim.screen.said.length; ran.push(s.id); }, skip: (story: StoryDirector, w: never) => { skipped.push(s.id); return inBrowser ? undefined : (s as StoryStep<never>).skip?.(story, w); } })) as unknown as readonly StoryStep<PrologueWorld>[];
      sim.run(chapter, stand, { step: step.id, from: { ...whole, chapter, step: step.id, player: { x: 0, z: 30, yaw: 0 } } });
      await sim.play(1);
      const wanted = steps.map((s) => s.id), at = sim.player.placed[0];
      check(`${chapter} · ${step.id}`, sim.over && ran.join() === wanted.slice(k).join() && skipped.join() === wanted.slice(0, k).join() && told.length === 0 && sim.story.control.mode === 'free'
        && (k === 0 || (!!at && Number.isFinite(at.x + at.z + at.yaw) && sim.screen.black === 0)) && sim.story.flags.get('n') === 2 && shownInSkips === 0,
      { ran, skipped, told, at, stopped: String(sim.stopped) });
    }
  }
  {
    clean();
    const sim = new Sim(), ran: string[] = [];
    const steps = ['one', 'two'].map((id) => ({ id, scene: 1, run: async () => { ran.push(id); } }));
    sim.run('johnPrologue', steps, { step: 'gone', from: { ...whole, step: 'gone' } });
    await sim.play(0.5);
    check('a step that is no more: from the beginning, remembering nothing', ran.join() === 'one,two' && !sim.story.flags.has('said.x'));
    saveChapterStart('maryHeadquarters', { 'talked.theo': true }, ['rejoin']);
    const next = new Sim();
    next.run('maryHeadquarters', steps, storyStart());
    await next.play(0.1);
    check('the next chapter begins with what the last one remembered', next.story.flags.has('talked.theo') && next.story.quest.done.join() === 'rejoin');
  }

  console.log('\nA STEP THAT BREAKS');
  {
    clean(); told = [];
    const sim = new Sim(), ran: string[] = [];
    const step = (id: string, run: (story: StoryDirector) => Promise<void> = async () => undefined): StoryStep<PrologueWorld> => ({ id, scene: 1, start: () => ({ x: 0, z: 7, yaw: 0 }), run: async (story) => { ran.push(id); await run(story); }, skip: (story) => { story.flags.set(`skipped.${id}`); } });
    sim.run('johnPrologue', [step('one', async (story) => { story.overlay.fade(1, 0); story.control.claim('script', 'held'); void story.play(talk('q', [{ text: 'q1' }])); void sim.camera.play({ from: new THREE.Vector3(), look: new THREE.Vector3() }); await story.wait(0.3); throw new Error('oh'); }), step('two', async (story) => { await story.wait(2); })]);
    await sim.play(1);
    check('everything is given back and the next step begins', ran.join() === 'one,two' && sim.story.control.mode === 'free' && !sim.camera.active && sim.screen.black === 0 && sim.screen.now === '' && sim.story.flags.has('skipped.one') && sim.player.z >= 7 && told.length === 1, { ran, told, owners: sim.story.control.owners() });
    const end = new Sim();
    end.run('johnPrologue', [step('a', async () => { throw new Error('1'); }), step('b', async (story) => { story.control.claim('script', 'held'); throw new Error('2'); }), step('c')]);
    await end.play(0.5);
    check('two in a row: the story stops there, the player free', end.stopped instanceof Error && end.story.control.mode === 'free' && !ran.includes('c'));
  }
}

// ---- SCENE 1, PLAYED --------------------------------------------------------------------------------------------------------------------

const wallAt = (sim: Sim, k: number): THREE.Vector3 => sim.world.tunnel.markings[k].at;
/** Goes on at `speed`; stops at each of these walls and scans it. */
const scansAt = (speed: number, walls: readonly number[]) => (sim: Sim): Wish => {
  for (const k of walls) {
    const { id, s, at } = sim.world.tunnel.markings[k];
    if (!sim.story.isScanned(id) && sim.player.z >= s - 1 && sim.player.z < s + 3) return { speed: 0, lookAt: at, tap: true };
  }
  return { speed };
};

interface Player { name: string; wish: (sim: Sim) => Wish; scans: boolean; within: number; voiced?: boolean }
const PLAYERS: readonly Player[] = [
  { name: 'walks, and scans the wall', wish: scansAt(1.1, [0]), scans: true, within: 190 },
  { name: 'jogs, and finds all three walls', wish: scansAt(2.6, [0, 1, 2]), scans: true, within: 150 },
  { name: 'runs, and scans the wall while Mary is still talking', wish: scansAt(6, [0]), scans: true, within: 130 },
  { name: 'runs all the way and never scans', wish: () => ({ speed: 6 }), scans: false, within: 110 },
  { name: 'runs all the way, with slow voices', wish: scansAt(6, [0]), scans: true, within: 170, voiced: true },
  { name: 'walks and never scans', wish: () => ({ speed: 1.1 }), scans: false, within: 170 },
  { name: 'walks to the wall, back to the start, and then on', wish: (() => { let turned = 0; return (sim: Sim): Wish => {
    if (turned === 0 && sim.player.z > 21) turned = 1;
    if (turned === 1 && sim.player.z < 3) turned = 2;
    return turned === 1 ? { speed: 2.6, back: true } : scansAt(2.6, [0])(sim);
  }; })(), scans: true, within: 170 },
  { name: 'walks past the wall, then comes back and scans it', wish: (() => { let back = false; return (sim: Sim): Wish => {
    if (!back && sim.player.z > 55 && sim.story.flags.has('s1.walkedOn')) back = true;
    if (back && !sim.story.isScanned('markingA')) return sim.player.z > 23 ? { speed: 4, back: true } : { speed: 0, lookAt: wallAt(sim, 0), tap: true };
    return { speed: back || sim.player.z < 56 ? 2.6 : 0 };
  }; })(), scans: true, within: 200 },
  { name: 'stands still for a minute first', wish: (sim) => (sim.story.now < 75 ? { speed: 0 } : scansAt(2.6, [0])(sim)), scans: true, within: 230 },
];

const ids = (...talks: readonly Conversation[]): string[] => talks.flatMap((t) => t.lines.map((l) => l.id));
const EVERY_TALK = [IN_THE_DARK, MARYS_MESSAGE, THE_WALL, THE_WALL_SCANNED, FIRST_TREMOR, SECOND_TREMOR, THE_GAP] as const;
const IN_ORDER = ids(...EVERY_TALK);
/** Scene 1, and a Scene 2 that only says it was reached. */
const scene = (reached: () => void): readonly StoryStep<PrologueWorld>[] => [...PASSAGE_STEPS, { id: 'next', scene: 2, run: async (story) => { reached(); await story.wait(3); } }];

async function players(): Promise<void> {
  let kept = new Map<string, string>();
  for (const who of PLAYERS) {
    console.log(`\nSCENE 1: ${who.name.toUpperCase()}`);
    local.kept.clear(); told = [];
    const sim = new Sim(), saves = new Map<string, string>(), lines: string[] = [];
    sim.player.place(sim.world.tunnel.start);
    sim.wish = who.wish;
    // (recorded voices, slower than the lines are read: half a second a word)
    if (who.voiced) for (const talk of EVERY_TALK) for (const line of talk.lines) sim.voices.lengths.set(line.id, 0.5 + line.text.split(' ').length * 0.5);
    let reached = -1, had = -1, mouth = -1, shot = -1, heldFree = 0;
    sim.run('johnPrologue', scene(() => { reached = sim.story.now; }));
    await sim.play(300, () => {
      const text = local.kept.get('gdm.story');
      if (text) { const step = (JSON.parse(text) as Checkpoint).step; if (!saves.has(step)) saves.set(step, text); }
      const line = sim.screen.under; if (sim.screen.objective && line !== lines.at(-1)) lines.push(line);
      if (had < 0 && saves.has('message')) had = sim.story.now;
      if (mouth < 0 && sim.player.z > CRACK_FROM) mouth = sim.story.now;
      if (shot < 0 && sim.story.control.owners().includes('the gap:cinematic')) shot = sim.story.now;
      // (nobody may hold him between the dark and the gap but the scan's own shot, and the crack)
      if (sim.story.control.owners().some((o) => !/^(the dark|the scan|the gap|the crack):/.test(o))) heldFree++;
      return reached >= 0;
    });
    const said = sim.screen.said.map((l) => l.id), wanted = IN_ORDER.filter((id) => who.scans || !id.startsWith('s1-scanned'));
    const spoken = wanted.filter((id) => said.includes(id)), missing = wanted.filter((id) => !said.includes(id));
    // (Lena's answer comes when he scans: for the one who comes back for the wall, after the tremors' talk)
    const late = who.name.startsWith('walks past');
    const order = late ? [...said].sort((a, b) => IN_ORDER.indexOf(a) - IN_ORDER.indexOf(b)).join() === IN_ORDER.join() : said.join() === spoken.join();
    check(`through to Scene 2 in ${reached.toFixed(0)} s (the control after ${had.toFixed(0)}, ${(shot - mouth).toFixed(0)} s in the crack before the shot)`, reached > 0 && reached < who.within, { at: sim.player.z, step: [...saves.keys()].at(-1), stopped: String(sim.stopped) });
    check('every line in the draft\'s order, none twice, none left out', order && !missing.length, { said, missing });
    check('never two at once, no radio or voice left on', !sim.screen.overlaps.length && sim.radios === 0 && sim.voices.playing === 0, sim.screen.overlaps);
    check('held by nobody but the dark, the scan, the crack and the gap', heldFree === 0 && told.length === 0, { owners: [...sim.owners], told });
    check('all of Mary\'s message, on the move', MARYS_MESSAGE.lines.every((l) => said.includes(l.id)) && sim.screen.said.filter((l) => l.id.startsWith('s1-message')).every((l) => l.mode !== 'held'));
    check(`two tremors, ${sim.tremors.length === 2 ? (sim.tremors[1] - sim.tremors[0]).toFixed(0) : '?'} s apart, the second past 67 m`, sim.tremors.length === 2);
    check(`the objective: ${lines.join(' > ')}`, lines[0] === 'Follow the passage' && lines.at(-1)!.startsWith('Through the gap') && sim.story.quest.done.join() === 'rejoin');
    if (who === PLAYERS[0]) kept = saves;
    if (who === PLAYERS[3]) { console.log('\nTHE SAME, COME BACK TO AFTER WALKING PAST THE WALL'); await comeBack(saves, false); }
  }
  console.log('\nSCENE 1 FROM EACH OF ITS CHECKPOINTS (the walker\'s)');
  await comeBack(kept, true);
}

async function comeBack(saves: ReadonlyMap<string, string>, scans: boolean): Promise<void> {
  const step1 = PASSAGE_STEPS.map((s) => s.id);
  check('a checkpoint for each step', step1.every((id) => saves.has(id) || (!scans && id === 'wall')), [...saves.keys()]);
  const first: Record<string, readonly Conversation[]> = {
    dark: [IN_THE_DARK, MARYS_MESSAGE, THE_WALL, THE_WALL_SCANNED, FIRST_TREMOR, SECOND_TREMOR, THE_GAP], message: [MARYS_MESSAGE, THE_WALL, THE_WALL_SCANNED, FIRST_TREMOR, SECOND_TREMOR, THE_GAP],
    wall: [THE_WALL, THE_WALL_SCANNED, FIRST_TREMOR, SECOND_TREMOR, THE_GAP], tremor1: [FIRST_TREMOR, SECOND_TREMOR, THE_GAP], tremor2: [SECOND_TREMOR, THE_GAP], gap: [THE_GAP],
  };
  for (const id of step1.filter((each) => saves.has(each))) {
    local.kept.clear(); local.kept.set('gdm.story', saves.get(id)!); told = [];
    const sim = new Sim(), start = storyStart(); let reached = -1;
    sim.player.place(start.from!.player);
    sim.wish = scansAt(2.6, scans ? [0] : []);
    sim.run('johnPrologue', scene(() => { reached = sim.story.now; }), start);
    await sim.play(0.1);
    const free = id === 'dark' || (sim.story.control.owners().length === 0 && sim.screen.black === 0 && sim.screen.objective === 'REJOIN THE EXPEDITION');
    const way = sim.screen.under, wayAt = id === 'dark' ? '' : id === 'wall' && !sim.story.isScanned('markingA') ? 'Scan the markings' : 'Follow the passage';
    await sim.play(200, () => reached >= 0);
    const said = sim.screen.said.map((l) => l.id), wanted = ids(...first[id]).filter((line) => scans || !line.startsWith('s1-scanned'));
    check(`${id}: free, "${way}", then the rest of the scene`, free && way.startsWith(wayAt) && reached > 0 && said.join() === wanted.join() && !told.length, { free, way, reached, missing: wanted.filter((x) => !said.includes(x)), more: said.filter((x) => !wanted.includes(x)), told });
    if (!scans && id === 'tremor2') check('...and the wall not taken for scanned', saves.get(id)!.includes('walkedOn') && !saves.get(id)!.includes('scanned.markingA'));
  }
}

// ---- RUN ---------------------------------------------------------------------------------------------------------------------------------

const asked = process.argv.slice(2), wants = (what: string): boolean => !asked.length || asked.includes(what);
const began = Date.now();
if (wants('rules')) await rules();
if (wants('checkpoints')) await checkpointTests();
if (wants('players')) await players();
console.log(`\n${passed} passed, ${failed} failed (${((Date.now() - began) / 1000).toFixed(1)} s)`);
process.exit(failed ? 1 : 0);
