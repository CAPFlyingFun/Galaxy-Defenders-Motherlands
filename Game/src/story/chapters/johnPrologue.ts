// ============================================================================
// johnPrologue.ts -- THE OPENING DEMO, SCENE 1: "BENEATH THE ISLAND" (John), step by step.
//
// The story is Joshua's (docs/plan/OPENING_DEMO_DRAFT_2.md, Scene 1); every word said is in story/data/scene1.ts. The six
// steps are the draft's six beats, each a place to come back to:
//
//   dark      Black, water dripping, the radio. A click: the flashlight comes on, his face lit from below; the camera swings
//             round behind him, the passage appears, and the player has control.
//   message   A few steps in, Mary's saved message. It plays while the player walks on: it never holds him.
//   wall      The carved wall slides into the beam. He scans it (close over his shoulder), and Lena wants everything.
//   tremor1   A faint vibration, grit through the light. "Did anyone else feel that?"
//   tremor2   Further on, stronger, exactly as long. "Rock doesn't keep time."
//   gap       The blue light through the crack. Seen from inside the chamber, he edges through and stops: we have not seen
//             what he sees (Scene 2 begins on that picture: johnChamber.ts).
//
// THE PLAYER GOES AS HE LIKES, so the scene is told by where he is AND by what has been said, in the draft's order:
//   RUNNING    the passage takes twenty seconds at a sprint and everything said in it eighty. So the beats wait for each
//              other, not for him, and two things let them catch up without ever stopping him: while somebody is talking to
//              him he goes at a brisk walk at most (LISTENING), and the crack at the end is a squeeze, slower the deeper
//              (`hisPace`), which he comes out of once everything before it has been said.
//   NOT SCANNING  the wall is asked for, not required. Well past it, the story goes on without it; if he turns back and
//              scans it after all, Lena still answers.
//   SCANNING EARLY  (Mary still talking): the scan is read and shown; what John and Lena say of the wall comes in its order.
//   GOING BACK  changes nothing: every beat waits for him to be far enough along, or has been.
// Two more walls can be found and scanned on the way; the line under the objective counts them.
// ============================================================================

import * as THREE from 'three';
import type { Shot, StandSpot } from '../contracts';
import type { StoryStep } from '../engine/chapterRunner';
import type { StoryDirector } from '../engine/storyDirector';
import { after, all, any, flagged, not, past, scanned } from '../engine/triggers';
import type { Marking, Tunnel } from '../../world/prologue/tunnel';
import type { Flashlight } from '../../world/prologue/flashlight';
import type { CaveSounds } from '../../world/prologue/caveSounds';
import type { Underground } from '../../world/prologue/underground';
import type { UndergroundStage } from '../stages/undergroundStage';
import { FIRST_TREMOR, HINTS, IN_THE_DARK, MARYS_MESSAGE, REJOIN, SECOND_TREMOR, THE_GAP, THE_WALL, THE_WALL_SCANNED, TIME_CARD_1, WALLS, WALL_REPORTS, WAY } from '../data/scene1';
import { CHAMBER_STEPS } from './johnChamber';

/** What the scripts of Scenes 1 to 3 work with. */
export interface PrologueWorld {
  readonly stage: UndergroundStage;
  readonly tunnel: Tunnel;
  /** The whole place: the passage, the chamber, what lies past the arch (world/prologue/underground.ts). */
  readonly underground: Underground;
  readonly flashlight: Flashlight;
  readonly sounds: CaveSounds;
  /** How far along the passage John is (metres from its start). */
  progress(): number;
  /** Where John stands now. */
  john(): { x: number; z: number };
  /** The demo again from the start (nothing kept; the game restarts, on the prologue). */
  playAgain(): void;
  /** On to Scene 4, Mary at headquarters (kept, and the game restarts into it). */
  toHeadquarters(): void;
}

// ---- GAME TUNING (metres along the passage, seconds of play) ----------------------------------------------------------

/** The light comes on: his face for so long (this close: degrees of view), then the camera round behind him, then the hand-over. */
const LIGHT_ON = { face: 2.3, close: 26, swing: 2.4, back: 0.7 } as const;
/** Mary's message: after so many metres of the passage, or so long standing still. */
const MESSAGE = { steps: 2.2, atMost: 12 } as const;
/** The fastest he goes while somebody is talking to him, m/s (a jog is 2.6; Infinity: as fast as he likes, and a player who
 *  scans the wall at a run then waits 50 s in the crack for the story). */
const LISTENING = 1.7;
/** The wall is in the beam from this far before it; this far past it, he has walked on without scanning it. */
const WALL = { seen: 6.5, past: 14 } as const;
/** The tremors: "Same length, both times", so one length for both; what is said begins `talk` into each. `calm` before each:
 *  as it is, and for a player who is already waiting in the crack. The second comes no sooner than `secondAt`. */
const TREMOR = { seconds: 3, talk: 2.4, secondAt: 67, calm1: 1.2, calm2: 4, calmLate: 1 } as const;
const FAINT = { rumble: 0.35, shake: 0.012, grit: 0.35 } as const;
const STRONGER = { rumble: 0.75, shake: 0.03, grit: 0.8 } as const;
/** The crack: its light is seen from this far before it; so far in he is squeezing, at this pace; and this far short of its
 *  end he can get no further until the story is ready to go through (any nearer, and he sees all of the chamber). */
const CRACK = { seen: 8, into: 0.8, pace: 0.5, stop: 6 } as const;
/** Edging through, seen from inside the chamber: from and to this far short of the crack's end (he stops where its blue
 *  light is on his face), at this pace; then he stands so long. */
const EDGING = { from: 5.4, to: 2.05, pace: 0.55, stands: 2 } as const;

/** What Scene 1 remembers (kept with the checkpoint). */
const AT_WALL = 's1.atWall', WALKED_ON = 's1.walkedOn', THROUGH = 's1.through';

type John = StoryStep<PrologueWorld>;
const clamp01 = (k: number): number => Math.max(0, Math.min(1, k));
const smooth = (k: number): number => { const c = clamp01(k); return c * c * (3 - 2 * c); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** The wall the story is about. */
const theWall = (w: PrologueWorld): Marking => w.tunnel.markings.find((m) => m.id === WALLS[0])!;

/** The crack's light is in front of him; and, further on, he has begun to squeeze into it. */
const atGap = (w: PrologueWorld) => past(w.progress, w.tunnel.crackFrom - CRACK.seen);
const squeezing = (w: PrologueWorld) => past(w.progress, w.tunnel.crackFrom + CRACK.into);

/** In the middle of the passage, `s` metres along it, looking on. */
function along(w: PrologueWorld, s: number): StandSpot {
  const p = w.tunnel.pointAt(s, { x: 0, z: 0, tx: 0, tz: 0 });
  return { x: p.x, z: p.z, yaw: Math.atan2(p.tx, p.tz) };
}

// ---- THE STEPS ------------------------------------------------------------------------------------------------------------

/** 1. In the dark. */
const dark: John = {
  id: 'dark', scene: 1, says: [IN_THE_DARK],
  async run(story, w) {
    begin(story, w);
    await story.cinematic('the dark', async () => {
      story.overlay.fade(1, 0);
      w.flashlight.set(false);
      await story.wait(0.9);
      story.overlay.showTimeCard(TIME_CARD_1);
      await story.wait(3.4);
      story.overlay.showTimeCard(null);
      await story.wait(1.0);
      await story.play(IN_THE_DARK);
      await lightOn(story, w);
    }, { back: LIGHT_ON.back });
    story.quest.begin(REJOIN);
    showTheWay(story, w);
    story.hint(HINTS.move, 7);
  },
  skip(story, w) {
    begin(story, w);
    w.flashlight.set(true);
    story.quest.begin(REJOIN);
    showTheWay(story, w);
  },
};

/** 2. Mary's message. */
const message: John = {
  id: 'message', scene: 1, says: [MARYS_MESSAGE],
  start: (w) => w.tunnel.start,
  async run(story, w) {
    const from = w.tunnel.sOf(w.tunnel.start.x, w.tunnel.start.z);
    await story.until(any(past(w.progress, from + MESSAGE.steps), after(story, MESSAGE.atMost)));
    w.sounds.scanner('start');
    await story.play(MARYS_MESSAGE);
  },
};

/** 3. The wall. */
const wall: John = {
  id: 'wall', scene: 1, says: [THE_WALL, THE_WALL_SCANNED],
  start: (w) => along(w, theWall(w).s - WALL.seen + 0.5),
  async run(story, w) {
    const { id, s } = theWall(w), walkedOn = past(w.progress, s + WALL.past);
    await story.until(any(past(w.progress, s - WALL.seen), scanned(story, id)));
    // (carved symbols cover the walls all along the passage: it is said wherever in it he is by then)
    await story.play(THE_WALL);
    await story.until(any(scanned(story, id), walkedOn));
    if (story.isScanned(id)) await story.play(THE_WALL_SCANNED);
    else { story.flags.set(WALKED_ON); lenaStillAnswers(story, w); }
    showTheWay(story, w);
  },
  skip(story, w) {
    story.flags.set(AT_WALL);
    // (scanned, unless what was kept says he walked on past it)
    if (story.flags.has(WALKED_ON)) lenaStillAnswers(story, w); else story.markScanned(theWall(w).id);
    showTheWay(story, w);
  },
};

/** 4. The first tremor. */
const tremor1: John = {
  id: 'tremor1', scene: 1, says: [FIRST_TREMOR],
  start: (w) => along(w, theWall(w).s + 1),
  async run(story, w) {
    await story.until(any(after(story, TREMOR.calm1), all(after(story, TREMOR.calmLate), squeezing(w))));
    tremor(story, w, FAINT);
    await story.wait(TREMOR.talk);
    await story.play(FIRST_TREMOR);
  },
};

/** 5. The second tremor. */
const tremor2: John = {
  id: 'tremor2', scene: 1, says: [SECOND_TREMOR],
  start: (w) => along(w, theWall(w).s + 12),
  async run(story, w) {
    await story.until(all(past(w.progress, TREMOR.secondAt), any(after(story, TREMOR.calm2), all(after(story, TREMOR.calmLate), squeezing(w)))));
    tremor(story, w, STRONGER);
    if (w.flashlight.on) w.flashlight.flicker([0.35, 0.42, 1.1, 1.16, 1.3, 1.42, 2.3, 2.36], true);
    await story.wait(TREMOR.talk);
    // (heard to its end; somebody already in the crack is called on by Marcus as soon as it is)
    let heard = false;
    void story.play(SECOND_TREMOR).then(() => { heard = true; });
    await story.until(any(() => heard, squeezing(w)));
  },
};

/** 6. The gap. */
const gap: John = {
  id: 'gap', scene: 1, says: [THE_GAP],
  start: (w) => along(w, TREMOR.secondAt + 3),
  async run(story, w) {
    await story.until(atGap(w));
    // (Theo's last words first, if he is still talking; then Marcus calls him through, and with that he goes)
    let called = false;
    void story.play(THE_GAP).then(() => { called = true; });
    await story.until(all(squeezing(w), () => called || story.talk.speaking === THE_GAP.id));
    await story.cinematic('the gap', () => edgeThrough(story, w), { keepPicture: true });
    story.flags.set(THROUGH);
    story.quest.finish();
  },
  skip(story) {
    story.flags.set(THROUGH);
    story.quest.finish();
  },
};

/** SCENE 1's steps, and JOHN'S PROLOGUE: Scenes 2 and 3 follow without a cut (johnChamber.ts). */
export const PASSAGE_STEPS: readonly John[] = [dark, message, wall, tremor1, tremor2, gap];
export const JOHN_PROLOGUE: readonly John[] = [...PASSAGE_STEPS, ...CHAMBER_STEPS];

// ---- WHAT GOES ON ALL THROUGH THE PASSAGE -------------------------------------------------------------------------------------

/** From the first step, played or skipped: the walls can be scanned, the way keeps up with him, the crack is tight. */
function begin(story: StoryDirector, w: PrologueWorld): void {
  const { id, s } = theWall(w);
  story.addScannables(w.tunnel.markings.filter((m) => m.scannable), WALL_REPORTS);
  // (the way: to the wall as it comes into the light, whether Mary has finished or not; then on; then the gap)
  story.when(any(past(w.progress, s - WALL.seen), flagged(story, AT_WALL)), () => {
    story.flags.set(AT_WALL);
    showTheWay(story, w);
    if (!story.isScanned(id) && !story.flags.has(WALKED_ON)) story.hint(HINTS.scan, 7);
  });
  story.when(atGap(w), () => showTheWay(story, w));
  for (const each of WALLS) if (!story.isScanned(each)) story.when(scanned(story, each), () => showTheWay(story, w));
  // (the first scan of the wall, whenever it is, is seen close)
  story.when(() => story.scanner.reading === id, () => overHisShoulder(story, theWall(w)));
  hisPace(story, w);
}

/** THE OBJECTIVE'S LINE AND THE WAY, from what he has done so far: right whenever it is called. */
function showTheWay(story: StoryDirector, w: PrologueWorld): void {
  if (story.quest.now?.id !== REJOIN.id) return;
  const { id, at } = theWall(w), { flags } = story, found = story.scannedOf(WALLS), end = atGap(w)();
  const atWall = flags.has(AT_WALL) && !flags.has(WALKED_ON) && !end && !story.isScanned(id);
  story.quest.to(atWall ? at : w.tunnel.gapAt);
  const line = atWall ? WAY.wall : end ? WAY.gap : WAY.on;
  story.quest.line(found > 0 ? `${line} · ${WAY.found(found)}` : line);
}

/** He walked on past the wall: if he comes back and scans it before the gap, the talk about it is still had. */
function lenaStillAnswers(story: StoryDirector, w: PrologueWorld): void {
  story.when(scanned(story, theWall(w).id), () => story.play(THE_WALL_SCANNED, {}, { while: not(flagged(story, THROUGH)) }));
}

/** A TREMOR: the roar, the shake, and grit falling through his light, a couple of metres ahead of him. */
function tremor(story: StoryDirector, w: PrologueWorld, how: { readonly rumble: number; readonly shake: number; readonly grit: number }): void {
  const ahead = along(w, w.progress() + 2.2);
  w.sounds.rumble(TREMOR.seconds, how.rumble);
  story.shake(how.shake, TREMOR.seconds);
  w.tunnel.shed(ahead.x, ahead.z, TREMOR.seconds, how.grit);
}

/**
 * HOW FAST HE GOES. Listening, a brisk walk at most. And THE CRACK IS A SQUEEZE: in it he goes slowly, and slower the
 * deeper, until the story takes him through; so a player who ran all the way is still moving while Mary finishes and the
 * tremors come. Turned back, he goes at the squeeze's own pace.
 */
function hisPace(story: StoryDirector, w: PrologueWorld): void {
  const { tunnel } = w, deepest = tunnel.length - CRACK.stop, inside = squeezing(w);
  const listening = story.control.claim('listening', 'free', { speedMost: () => (story.talk.speaking ? LISTENING : Infinity) });
  let claim: ReturnType<StoryDirector['control']['claim']> | null = null;
  const pace = (): number => {
    const back = Math.cos(story.player.viewYaw - Math.atan2(tunnel.endDir.x, tunnel.endDir.z)) < 0;
    return back ? CRACK.pace : Math.min(CRACK.pace, Math.max(0, deepest - w.progress()) * 0.5);
  };
  void story.until(() => {
    // (not while a shot has him anyway: the story then moves him at its own pace)
    const through = story.flags.has(THROUGH), inIt = !through && inside() && story.control.mode !== 'cinematic';
    if (inIt && !claim) claim = story.control.claim('the crack', 'walk', { speedMost: pace });
    else if (!inIt && claim) { claim.release(); claim = null; }
    if (through) listening.release();
    return through;
  });
}

// ---- THE SHOTS --------------------------------------------------------------------------------------------------------------

/**
 * THE LIGHT COMES ON. Close on his face from the front, the light from below flickering on it; then the camera swings round
 * his left side, a little up, and ends behind him with the passage ahead in the beam.
 */
async function lightOn(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const { player, camera } = story, yaw = w.tunnel.start.yaw, ahead = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const at = new THREE.Vector3(), look = new THREE.Vector3(), down = new THREE.Vector3();
  let swinging = Infinity;
  const round = (): number => smooth((story.now - swinging) / LIGHT_ON.swing);
  const from = (): THREE.Vector3 => {
    const k = round(), a = yaw + 0.3 + (Math.PI - 0.3) * k, far = mix(0.72, 1.5, k);
    return at.set(player.eye.x + Math.sin(a) * far, player.eye.y + mix(-0.1, 0.22, k), player.eye.z + Math.cos(a) * far);
  };
  const to = (): THREE.Vector3 => { const k = round(); return look.copy(player.eye).addScaledVector(ahead, 4 * k * k).setY(player.eye.y - mix(0.03, 0.15, k)); };
  // (he is looking down at the flashlight as it comes on)
  player.lookAt(() => down.copy(player.eye).addScaledVector(ahead, 1).setY(player.eye.y - 0.35));
  void camera.play({ from, look: to, fov: LIGHT_ON.close, drift: 0.004 });
  w.sounds.click();
  w.flashlight.set(true);
  w.flashlight.flicker([0.12, 0.2, 0.45, 0.52, 0.95, 1.05, 1.4], false);
  story.overlay.fade(0, 0.25);
  const lit = story.now;
  // (the beam up at his face from the hand it is in, until the camera has left it)
  const underlight = story.until(() => { fromBelow(w, player.eye); return story.now > lit + LIGHT_ON.face + LIGHT_ON.swing * 0.35; });
  await story.wait(LIGHT_ON.face);
  player.lookAt(null);
  swinging = story.now;
  void camera.play({ from, look: to, fov: LIGHT_ON.close, fovTo: 62, seconds: LIGHT_ON.swing, drift: 0.004 });
  await story.wait(LIGHT_ON.swing);
  await underlight;
}

/** For this frame the flashlight shines up at his face, softly (it keeps its own flicker: only a lit beam is turned). */
const FACE_LIGHT = 1.1;
const lens = new THREE.Vector3();
function fromBelow(w: PrologueWorld, face: THREE.Vector3): void {
  const { beam } = w.flashlight;
  if (!w.flashlight.lit) return;
  const yaw = w.tunnel.start.yaw;
  beam.position.copy(lens.set(face.x + Math.sin(yaw) * 0.38, face.y - 0.55, face.z + Math.cos(yaw) * 0.38));
  beam.target.position.copy(face);
  beam.target.updateMatrixWorld();
  beam.intensity = FACE_LIGHT;
}

/**
 * THE WALL SCANNED, close over his right shoulder: the carving fills the picture and glows as the scan passes. The scan is
 * the player's own (he tapped SCAN); this only watches it. He is turned to the wall, so he gets the view back facing it.
 */
async function overHisShoulder(story: StoryDirector, wall: Marking): Promise<void> {
  const { player, camera } = story, { at, facing } = wall;
  const away = new THREE.Vector3(player.x - at.x, 0, player.z - at.z), near = Math.max(0.6, away.length());
  away.normalize();
  const right = new THREE.Vector3(away.z, 0, -away.x);
  const far = near + 0.62, height = player.eye.y + 0.1;
  // (his head at the picture's edge, whatever he scans it from: the nearer, the wider the picture and the further aside)
  const aside = 0.92 / far;
  const from = (metres: number, side: number): THREE.Vector3 => new THREE.Vector3(at.x + away.x * metres - right.x * side, height, at.z + away.z * metres - right.z * side);
  // (as tall as the picture, whatever he scans it from)
  const fov = Math.min(58, THREE.MathUtils.radToDeg(2 * Math.atan(0.62 / far)));
  // (the point looked at a little in front of the rock: the camera is kept clear of the rock on the way from it)
  const look = new THREE.Vector3().copy(at).addScaledVector(facing, 0.4);
  const shot: Shot = { from: from(far, aside), to: from(far - 0.12, aside - 0.03), look, seconds: 3.4, fov, glide: 0.45, drift: 0.004 };
  const view = { yaw: Math.atan2(-facing.x, -facing.z), pitch: -0.08 };
  await story.cinematic('the scan', async () => {
    player.face(at);
    player.lookAt(at);
    void camera.play(shot);
    await story.until(() => story.scanner.reading === null);
    await story.wait(0.9);
  }, { view: () => view, back: 0.4 });
}

/**
 * THROUGH THE GAP, seen from inside the chamber looking back at the crack: he edges through sideways, the blue light sliding
 * across his face, and stops where it is full on it, looking up past the camera, which has come in close. The picture stays on
 * him: Scene 2 goes on from it, with him just inside the doorway.
 */
async function edgeThrough(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const { player, camera } = story, { entry, doorAt, centre } = w.underground.chamber, { endDir, length } = w.tunnel;
  const across = { x: endDir.z, z: -endDir.x }, inside = (metres: number, aside: number, y: number): THREE.Vector3 =>
    new THREE.Vector3(doorAt.x + endDir.x * metres + across.x * aside, y, doorAt.z + endDir.z * metres + across.z * aside);
  const face = new THREE.Vector3(), above = new THREE.Vector3(centre.x, 5, centre.z);
  let there = false;
  // (the cut to the chamber hides the metres of the crack he is moved on or back)
  player.place(along(w, length - EDGING.from));
  player.face(Math.atan2(across.x, across.z));
  player.lookAt(above);
  void camera.play({
    from: inside(2.8, 0.5, 1.5), to: inside(-0.7, 0.3, 1.6), look: () => (there ? face : face.copy(player.eye)),
    seconds: (EDGING.from - EDGING.to) / EDGING.pace + EDGING.stands, fov: 34, fovTo: 23, drift: 0.006,
  });
  await player.walkTo(along(w, length - EDGING.to), EDGING.pace);
  player.face(entry.yaw);
  // (whoever was talking on the radio as he went in finishes first)
  await story.until(() => !story.talk.speaking);
  await story.wait(EDGING.stands);
  // (on to where Scene 2 begins, the picture held where it is: its first shot is a cut)
  there = true;
  player.place(entry);
}
