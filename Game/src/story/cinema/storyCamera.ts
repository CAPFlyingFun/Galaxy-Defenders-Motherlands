// ============================================================================
// storyCamera.ts -- THE STORY'S CAMERA: shots laid over the game's own camera, and handed back to it (contracts.ts `Shot`).
//
// The game's camera (camera/cameraRig.ts) goes on underneath, every frame, as if nothing were laid over it. `apply` is
// called after it (story/stage.ts): while a shot has the picture, the camera is put where the shot says. Ready-made shots
// are in shots.ts; a chapter asks for one in a line.
//
// GOING FROM ONE PICTURE TO ANOTHER (a shot with `glide`, and the hand-back) is one thing here, a `Glide`: from the picture as
// it was last drawn to the new one AS IT IS NOW, so it lands exactly on it however that one moves meanwhile. The speed the
// camera already had is carried on and let die away, so breaking into a move never stops it dead. Three ways to go:
//
//   STRAIGHT      when nobody is in between.
//   ROUND         somebody is: round them at arm's length, the short way (the third person's hand-back from in front of him).
//   THE EYES      first person. The game's camera is INSIDE his head, at his eyes. The picture comes round the side of his
//                 head and in from the front, turned his way before it arrives, so it never passes through him. His head is
//                 hidden (`onActive(false)`) in the last moment, when the lens is in front of his face with its back to it: he
//                 is out of the picture then, so nobody sees him go, and the lens never looks out through the inside of his
//                 face (the eyes of the first person are a little INSIDE the head). Leaving them is the same, backwards.
//
// NEVER IN THE ROCK, IN A HEAD, IN A BELLY: every shot's place is moved out of everyone on the set (shotBodies.ts), then out
// of the walls (`keepClear`, the place's own). NEVER ACROSS THE LINE: a two-shot picks one side of the line between two faces
// as the talk begins and keeps it, so each stays on their own side of the picture (`twoShot`).
//
// THE SUBTITLE AND THE PHONE: faces are placed above the middle (stagedShot.ts). On a squarer screen (a tablet) a shot's lens
// is widened so that nothing at its sides is lost (`fitLens`).
// ============================================================================
import * as THREE from 'three';
import type { Shot, StoryCamera, StoryPoint } from '../contracts';
import { Picture, clamp, ease, lerp, ramp, short } from './picture';
import { clearOfBodies, inTheWay, soft, type ShotBody } from './shotBodies';
import { isStaged, through, type StagedShot } from './stagedShot';
import { talkShot } from './shots';

/** Drawn from this near while a shot has the picture (metres): first person draws from 1 cm, too fine for a far view. */
const NEAR = 0.05;
/** The game draws from nearer than this only in first person (cameraRig.ts FIRST_NEAR 0.01, THIRD_NEAR 0.06). */
const FIRST_PERSON_NEAR = 0.03;
/** Shots are framed for a picture this wide or wider (width / height); a squarer one gets a wider lens. */
const FRAMED_FOR = 1.6;

/** GAME TUNING of the hand-back and the glides. */
const GLIDE = {
  /** The fastest it turns and travels on the average (radians, metres a second): a glide asked to be quicker takes longer. */
  turn: 3.0, travel: 5.5,
  /** ROUND somebody: no nearer their middle than this (metres), and only when the straight way would come this near. */
  round: 0.62, inWay: 0.75, past: 0.85,
  /** THE EYES: his head's middle is this far behind them; the picture stays this far from it until it is in front. */
  head: 0.1, ball: 0.29,
  /** A head with its nose and ears is no bigger round than this. */
  skull: 0.15,
  /** Leaving his eyes, he is shown whole once the picture is this far from them. */
  whole: 0.17,
} as const;

/** HAND-HELD: a shot's `drift` (metres) moves the camera about this many times a second, calm and running. */
const DRIFT = { calm: 0.23, running: 1.15, turn: 0.32 } as const;

interface Glide {
  t: number;
  readonly seconds: number;
  readonly from: Picture;
  /** The camera's speed as it began (metres a second), carried on and let die away. */
  readonly speed: THREE.Vector3;
  readonly way: 'straight' | 'round' | 'eyesIn' | 'eyesOut';
  /** ROUND: who. */
  readonly who: ShotBody | null;
  /** The way round, and the way it turns, fixed as it begins (radians, + or -), so it never changes its mind half way. */
  readonly side: number;
  readonly turn: number;
}

export class ShotCamera implements StoryCamera {
  /** The played one is to be shown whole (true), or their head hidden from their own eyes again (false): the stage's. */
  onActive: ((on: boolean) => void) | null = null;
  /** The hand-back begins: the game's camera is to be turned NOW to where the player will look (the picture lands on it). */
  onHandBack: (() => void) | null = null;
  /** Keep a wanted camera place in the open (walls), looking from the point it looks at: the stage's (`keepClear`). */
  keepClear: ((from: THREE.Vector3, to: THREE.Vector3) => void) | null = null;
  /** Everyone on the set the camera must not go through, THE PLAYED ONE FIRST (the stage's; asked each frame). */
  bodies: (() => readonly ShotBody[]) | null = null;
  /** The lowest and highest a shot may be (metres): over the floor, under a ceiling. */
  lowest = 0.12;
  highest = Infinity;

  /** The picture as drawn now (the voices are heard from here too: voices.ts). */
  readonly now = new Picture();
  private shot: Shot | null = null;
  private t = 0;
  private moved: (() => void) | null = null;
  private back: (() => void) | null = null;
  private glide: Glide | null = null;
  /** The speed of the picture as drawn (metres a second). */
  private readonly speed = new THREE.Vector3();
  private readonly want = new Picture();
  private readonly gameNow = new Picture();
  private first = false;
  /** He is drawn whole (his head shown). */
  private whole = false;
  private aspect = 2.17;
  private drift = 0;
  private driftAt = 0;
  /** How far in the walls hold the shot now (1: not at all); back out it is eased. */
  private room = 1;
  /** The two-shot now on: whose faces, which side of the line, whose turn. */
  private talk: { a: THREE.Vector3; b: THREE.Vector3; side: 1 | -1; on: 'a' | 'b' } | null = null;
  private game = { near: 0, fov: 0 };
  private laid = { on: false, near: 0, fov: 0 };
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Vector3();
  private readonly o = new THREE.Vector3();

  get active(): boolean { return this.shot !== null || this.back !== null; }
  /** The picture is on its way back to the player (they may turn the view already). */
  get handingBack(): boolean { return this.back !== null; }

  play(shot: Shot): Promise<void> {
    this.talk = null;
    return this.begin(shot);
  }

  private begin(shot: Shot): Promise<void> {
    const was = this.active;
    this.settle();
    this.shot = shot;
    this.t = 0;
    this.room = 1;
    // (a cut: the camera is simply there. A glide needs to see where the shot is first: made in `apply`)
    this.glide = null;
    this.gliding = shot.glide && shot.glide > 0 ? shot.glide : 0;
    if (!was && !(this.gliding && this.first)) this.show(true);
    return new Promise((done) => {
      const moves = shot.seconds !== undefined && (isStaged(shot) || !!shot.to || !!shot.lookTo || shot.fovTo !== undefined);
      if (moves) this.moved = done; else done();
    });
  }
  /** A glide asked for and not yet begun (seconds). */
  private gliding = 0;

  /**
   * A CLOSE TWO-SHOT: over the listener's shoulder, on the face of the one who speaks. As a talk begins the better side of
   * the line between them is picked (room from the walls, nobody else in the way, the side the camera is on already) and kept
   * to its end; the same speaker again keeps the picture they have.
   */
  twoShot(a: StoryPoint, b: StoryPoint, on: 'a' | 'b'): void {
    const headA = read(a, new THREE.Vector3()), headB = read(b, new THREE.Vector3());
    const same = this.talk && this.shot && this.talk.a.distanceTo(headA) < 0.8 && this.talk.b.distanceTo(headB) < 0.8;
    if (same && this.talk!.on === on) return;
    const side = same ? this.talk!.side : this.bestSide(headA, headB);
    const talk = { a: headA, b: headB, side, on };
    // (out of the player's third-person view it glides in; out of his eyes, or from face to face, it cuts)
    const glide = this.active || this.first ? 0 : 0.75;
    void this.begin(talkShot(on === 'a' ? a : b, on === 'a' ? b : a, on === 'a' ? side : (-side as 1 | -1), { glide }));
    this.talk = talk;
  }

  handBack(seconds = 0.6): Promise<void> {
    if (!this.active) return Promise.resolve();
    this.settle();
    this.talk = null;
    this.shot = null;
    this.glide = null;
    this.gliding = Math.max(0, seconds);
    this.onHandBack?.();
    return new Promise((done) => { this.back = done; });
  }

  /** Whoever waits for the move or the hand-back this one breaks into is let go. */
  private settle(): void {
    const moved = this.moved, back = this.back;
    this.moved = null; this.back = null;
    moved?.(); back?.();
  }

  private show(whole: boolean): void {
    if (whole === this.whole) return;
    this.whole = whole;
    this.onActive?.(whole);
  }

  /** Once a frame, after the game's camera is placed: lay the shot over it. */
  apply(camera: THREE.PerspectiveCamera, dt: number): void {
    this.aspect = camera.aspect;
    this.first = camera.near < FIRST_PERSON_NEAR;
    this.gameNow.readCamera(camera);
    if (!this.active) { this.drawn(this.gameNow, dt); return; }
    this.game.near = camera.near; this.game.fov = camera.fov;
    const who = this.bodies?.() ?? [];

    let to = this.gameNow, ended = false;
    if (this.shot) {
      this.t += dt;
      to = this.want;
      this.placeShot(this.shot, to, who, dt);
      ended = !this.shot.seconds || this.t >= this.shot.seconds;
    }
    if (this.gliding) { this.glide = this.startGlide(to, this.gliding, who); this.gliding = 0; }
    let landed = true;
    if (this.glide) {
      this.glide.t += dt;
      landed = this.glide.t >= this.glide.seconds;
      if (landed) this.glide = null; else to = this.glideTo(this.glide, to, who);
    }
    // THE PICTURE IS THE PLAYER'S AGAIN: this frame's is the game's own, untouched
    if (this.back && landed) {
      const done = this.back;
      this.back = null;
      this.show(false);
      this.drawn(this.gameNow, dt);
      done();
      return;
    }
    // (out of his eyes: he is whole once the picture is clear of his head; into them: hidden once he is behind the lens)
    if (!this.whole && this.shot && (!this.first || to.at.distanceTo(this.gameNow.at) > GLIDE.whole)) this.show(true);
    if (this.whole && this.back && this.first && this.behindTheLens(to)) this.show(false);
    this.drawn(to, dt);
    this.now.layOn(camera);
    // (landing in his eyes it draws from as near as they do, or his own arms would be cut open for a moment)
    const near = this.first && to.at.distanceTo(this.gameNow.at) < 0.4 ? this.game.near : NEAR;
    camera.near = near;
    camera.updateProjectionMatrix();
    this.laid = { on: true, near, fov: camera.fov };
    if (this.moved && ended) { const done = this.moved; this.moved = null; done(); }
  }

  /**
   * Before the game's camera is placed: its lens put back as it was (a shot has its own). Only what is still the shot's: the
   * game may have changed its own meanwhile (the view button, a phone turned, a slider in Settings).
   */
  restore(camera: THREE.PerspectiveCamera): void {
    if (!this.laid.on) return;
    if (camera.near === this.laid.near) camera.near = this.game.near;
    if (camera.fov === this.laid.fov) camera.fov = this.game.fov;
    this.laid.on = false;
    camera.updateProjectionMatrix();
  }

  /** This is what is drawn now: remembered, with its speed. */
  private drawn(picture: Picture, dt: number): void {
    if (dt > 1e-5) {
      this.speed.subVectors(picture.at, this.now.at).divideScalar(dt);
      // (a cut is not a speed)
      if (this.speed.lengthSq() > 144) this.speed.set(0, 0, 0);
    }
    this.now.copy(picture);
  }

  // ---- THE SHOT'S OWN PICTURE ---------------------------------------------------------------------------------------------

  private placeShot(s: Shot, out: Picture, who: readonly ShotBody[], dt: number): void {
    const k = through(s, this.t), look = this.q;
    if (isStaged(s)) {
      s.stage(out, { k, t: this.t, aspect: Math.max(this.aspect, FRAMED_FOR) });
      out.way(look).multiplyScalar(2).add(out.at);
      if (s.fov !== undefined) out.fov = lerp(s.fov, s.fovTo ?? s.fov, k);
    } else {
      read(s.from, out.at);
      read(s.look, look);
      if (s.to) out.at.lerp(read(s.to, this.p), k);
      if (s.lookTo) look.lerp(read(s.lookTo, this.p), k);
      const fov = s.fov ?? this.gameNow.fov;
      out.fov = lerp(fov, s.fovTo ?? fov, k);
    }
    // (kept: the turn a staged shot chose is its own, moved out of the way or not; a plain one looks at its point from there)
    if (who.length) clearOfBodies(out.at, who);
    if (this.clearOfWalls(out.at, look, isStaged(s) ? s : null, who, dt) && who.length) clearOfBodies(out.at, who);
    out.at.y = clamp(out.at.y, this.lowest, this.highest);
    if (!isStaged(s)) out.aimAt(look);
    if (isStaged(s) || s.fov !== undefined) out.fov = this.fitLens(out.fov);
    this.handHeld(out, s.drift ?? 0, dt);
  }

  /**
   * OUT OF THE WALLS: brought in along the line from the shot's subject; at once out of the rock itself, in a moment from
   * behind something, and let out again gently. True if it was moved.
   */
  private clearOfWalls(at: THREE.Vector3, look: THREE.Vector3, s: StagedShot | null, who: readonly ShotBody[], dt: number): boolean {
    if (!this.keepClear) return false;
    // (from a point known to be in the open: the subject's head; else what it looks at; else the one played, if what it looks
    //  at is itself inside something, a pillar or a wall)
    const anchor = s?.anchor ? read(s.anchor, this.p) : this.p.copy(look);
    if (!this.isOpen(anchor)) { if (!who[0] || this.isOpen(at)) return false; anchor.copy(who[0].head); }
    const from = this.o.copy(anchor), wanted = at.distanceTo(from);
    if (wanted < 1e-3) return false;
    this.wall.copy(at);
    this.keepClear(from, this.wall);
    const open = clamp(this.wall.distanceTo(anchor) / wanted);
    const quick = open < this.room ? (this.t <= dt || !this.isOpen(at) ? 1 : 1 - Math.exp(-dt / 0.1)) : 1 - Math.exp(-dt / 0.5);
    this.room = lerp(this.room, open, quick);
    if (this.room >= 0.999) return false;
    at.lerpVectors(anchor, at, this.room);
    return true;
  }
  private readonly wall = new THREE.Vector3();

  /** Is this point in the open? (asked of `keepClear`: a point that is not is brought to where it was looked at from) */
  private isOpen(p: THREE.Vector3): boolean {
    if (!this.keepClear) return true;
    const from = this.testA.copy(p), to = this.testB.copy(p);
    to.x += 0.002;
    this.keepClear(from, to);
    return from.y === p.y && Math.abs(to.x - p.x - 0.002) < 1e-6;
  }
  private readonly testA = new THREE.Vector3();
  private readonly testB = new THREE.Vector3();

  /** A squarer screen: the lens widened so the picture is as wide as it was framed. */
  private fitLens(fov: number): number {
    if (this.aspect >= FRAMED_FOR) return fov;
    return clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * FRAMED_FOR / this.aspect)), 10, 100);
  }

  /** A HAND-HELD CAMERA: never quite still; three slow waves that never line up, so it does not repeat. */
  private handHeld(out: Picture, drift: number, dt: number): void {
    this.drift += (drift - this.drift) * (1 - Math.exp(-dt / 0.5));
    if (this.drift < 1e-4) return;
    this.driftAt += dt * lerp(DRIFT.calm, DRIFT.running, ramp(0.008, 0.04, this.drift));
    const w = (a: number, b: number, c: number): number => (Math.sin(this.driftAt * a * 6.283) + 0.6 * Math.sin(this.driftAt * b * 6.283 + 1.7) + 0.35 * Math.sin(this.driftAt * c * 6.283 + 4.1)) / 1.95;
    const across = w(1, 1.73, 2.91) * this.drift, up = w(1.31, 2.17, 3.37) * this.drift;
    out.at.x += -Math.cos(out.yaw) * across; out.at.z += Math.sin(out.yaw) * across; out.at.y += up * 0.8;
    out.yaw += w(0.83, 1.97, 3.11) * this.drift * DRIFT.turn;
    out.pitch += w(1.13, 2.03, 2.63) * this.drift * DRIFT.turn * 0.8;
    out.roll += w(0.61, 1.41, 2.29) * this.drift * DRIFT.turn * 0.5;
  }

  // ---- FROM ONE PICTURE TO ANOTHER -------------------------------------------------------------------------------------------

  private startGlide(to: Picture, seconds: number, who: readonly ShotBody[]): Glide {
    const from = new Picture().copy(this.now), far = from.at.distanceTo(to.at);
    let way: Glide['way'] = 'straight', body: ShotBody | null = null, side = 0;
    if (this.first && this.back) way = 'eyesIn';
    else if (this.first && from.at.distanceTo(this.gameNow.at) < 0.3) way = 'eyesOut';
    else {
      for (const b of who) if (this.passes(from.at, to.at, b)) { way = 'round'; body = b; break; }
    }
    if (way === 'eyesIn' || way === 'eyesOut') {
      const outside = way === 'eyesIn' ? from.at : to.at, h = this.headOf(this.gameNow, this.p);
      side = roundWay(Math.atan2(outside.x - h.x, outside.z - h.z), Math.atan2(this.gameNow.at.x - h.x, this.gameNow.at.z - h.z));
    } else if (body) side = roundWay(Math.atan2(from.at.x - body.x, from.at.z - body.z), Math.atan2(to.at.x - body.x, to.at.z - body.z));
    const turn = short(to.yaw - from.yaw);
    const turning = Math.hypot(turn, to.pitch - from.pitch) / GLIDE.turn, going = (way === 'straight' ? far : far + Math.abs(side) * 0.4) / GLIDE.travel;
    // (into his eyes it turns first and then goes, so it needs some of both)
    const least = way === 'eyesIn' ? Math.max(0.45, turning + going * 0.6) : Math.max(turning, going);
    const g: Glide = { t: 0, seconds: Math.max(seconds, least), from, speed: this.speed.clone(), way, who: body, side, turn };
    this.pastWhatIsBetween(g, to, who);
    return g;
  }

  /**
   * SOMETHING SOLID BETWEEN THE TWO PICTURES (a pillar, a corner of rock): a glide cannot go through it, and pulled in front of
   * it the picture would jump. So the way is tried first, and if it jumps anywhere the glide begins just past the last such
   * place: a cut, then the rest of the way.
   */
  private pastWhatIsBetween(g: Glide, to: Picture, who: readonly ShotBody[]): void {
    if (!this.keepClear) return;
    const STEPS = 40, last = this.tried.copy(g.from.at), lastWay = this.triedWay.copy(g.from.at);
    let begin = 0;
    for (let k = 1; k < STEPS; k++) {
      g.t = (k / STEPS) * g.seconds;
      const at = this.glideTo(g, to, who).at;
      // (kept out of the rock it goes much further in a step than the way itself does: a jump)
      if (at.distanceTo(last) > 0.2 + this.asked.distanceTo(lastWay) * 2) begin = k;
      last.copy(at); lastWay.copy(this.asked);
    }
    g.t = (begin / STEPS) * g.seconds;
  }
  private readonly tried = new THREE.Vector3();
  private readonly triedWay = new THREE.Vector3();
  /** Where the way itself goes, before it is kept clear of people and rock. */
  private readonly asked = new THREE.Vector3();

  /** The picture `g.t` seconds into the glide, on its way to `to`. */
  private glideTo(g: Glide, to: Picture, who: readonly ShotBody[]): Picture {
    const out = this.mid, u = g.t / g.seconds, f = g.from, turn = g.turn + short(to.yaw - f.yaw - g.turn);
    const eyes = g.way === 'eyesIn' || g.way === 'eyesOut';
    // WHERE IT IS
    if (eyes) {
      this.pastTheHead(out.at, g.way === 'eyesIn' ? f.at : to.at, g.way === 'eyesIn' ? u : 1 - u, g.side, Math.abs(turn));
      // (broken into while it was only just out of them, it leaves from where it is)
      if (g.way === 'eyesOut') out.at.addScaledVector(this.p.subVectors(f.at, this.gameNow.at), 1 - ease(u * 2));
    } else if (g.way === 'round' && g.who) {
      // THREE THINGS IN ONE MOVE: in to arm's length, round, and out again; the further round it has to go, the more they come
      // one after another (in a passage there is no other way round somebody). A small way round is one plain sweep.
      const b = g.who, much = ramp(0.8, 2.2, Math.abs(g.side));
      const a0 = Math.atan2(f.at.x - b.x, f.at.z - b.z), r0 = Math.hypot(f.at.x - b.x, f.at.z - b.z), r1 = Math.hypot(to.at.x - b.x, to.at.z - b.z);
      // (round while it is nearest: early if it comes from near, late if it comes from far)
      const k = lerp(ease(u), ease((u - lerp(0.12, 0.32, r0 / (r0 + r1 + 1e-3))) / 0.56), much);
      // (the way round as it was chosen, ending where the new picture is now)
      const a1 = a0 + g.side + short(Math.atan2(to.at.x - b.x, to.at.z - b.z) - a0 - g.side), angle = lerp(a0, a1, k);
      const near = GLIDE.past + (r0 - GLIDE.past) * (1 - ease(u / 0.5)) + (r1 - GLIDE.past) * ease((u - 0.45) / 0.55);
      const r = soft(lerp(lerp(r0, r1, ease(u)), near, much), GLIDE.round * Math.sin(Math.PI * k));
      out.at.set(b.x + Math.sin(angle) * r, lerp(f.at.y, to.at.y, ease(u)), b.z + Math.cos(angle) * r);
    } else out.at.lerpVectors(f.at, to.at, ease(u));
    // (the speed it had, dying away; never into his head)
    this.p.copy(g.speed).multiplyScalar(g.t * Math.pow(1 - u, 3));
    if (eyes) this.p.clampLength(0, g.way === 'eyesIn' ? Math.max(0, out.at.distanceTo(this.gameNow.at) - 0.4) : 0);
    out.at.add(this.p);
    this.asked.copy(out.at);
    // (out of the rock on the way; let go of near the end, so that it lands exactly)
    const mine = 1 - ramp(0.84, 1, u);
    if (who.length) {
      // (going by somebody it gives them more room than standing by them: a helmet does not fill the picture)
      clearOfBodies(this.p.copy(out.at), eyes ? who.slice(1) : who, 1 + 0.8 * Math.sin(Math.PI * clamp(u)));
      out.at.lerp(this.p, eyes ? 1 : mine);
    }
    if (this.keepClear && who[0] && mine > 0 && out.at.distanceTo(who[0].head) > 0.5) {
      this.keepClear(this.o.copy(who[0].head), this.p.copy(out.at));
      clearOfBodies(this.p, who);
      out.at.lerp(this.p, mine);
    }
    // WHICH WAY IT LOOKS: into his eyes, turned his way well before it is there
    const k = g.way === 'eyesIn' ? ease(u / 0.78) : g.way === 'eyesOut' ? ease((u - 0.22) / 0.78) : ease(u);
    out.yaw = f.yaw + turn * k;
    out.pitch = lerp(f.pitch, to.pitch, k);
    out.roll = lerp(f.roll, to.roll, k);
    out.fov = lerp(f.fov, to.fov, ease(u));
    return out;
  }
  private readonly mid = new Picture();

  /** Is his whole head out of the picture, and the lens near enough to be on its way in? */
  private behindTheLens(picture: Picture): boolean {
    const h = this.headOf(this.gameNow, this.o).sub(picture.at), far = h.length();
    if (far > GLIDE.ball * 1.6) return false;
    const tall = Math.tan(THREE.MathUtils.degToRad(picture.fov) / 2), corner = Math.atan(Math.hypot(tall, tall * this.aspect));
    const off = Math.acos(clamp(picture.way(this.q).dot(h) / Math.max(far, 1e-4), -1, 1));
    return off - Math.asin(Math.min(1, GLIDE.skull / Math.max(far, 1e-4))) > corner;
  }

  /** The middle of the head those eyes are in. */
  private headOf(eyes: Picture, out: THREE.Vector3): THREE.Vector3 { return eyes.way(out).multiplyScalar(-GLIDE.head).add(eyes.at); }

  /**
   * FROM OUTSIDE HIM INTO HIS EYES (u 0 .. 1), round the side of his head and in from the front. Worked out round the middle
   * of his head: the angle round it, the angle over it, and how far from it. It is never nearer than GLIDE.ball until it is
   * in front of his face; there the last few centimetres are backwards into his eyes, looking the way he looks.
   * `turned`: how far the picture has to turn altogether. From in front of him (looking at his face) it turns first, then
   * comes in; from behind him it comes up to his shoulder first, then round.
   */
  private pastTheHead(out: THREE.Vector3, outside: THREE.Vector3, u: number, side: number, turned: number): void {
    const eyes = this.gameNow, h = this.headOf(eyes, this.o);
    const x = outside.x - h.x, y = outside.y - h.y, z = outside.z - h.z, far = Math.hypot(x, y, z), flat = Math.hypot(x, z);
    const ex = eyes.at.x - h.x, ey = eyes.at.y - h.y, ez = eyes.at.z - h.z;
    const facing = ramp(1.1, 2.4, turned);
    const near = lerp(ease(u / 0.86), ease((u - 0.3) / 0.7), facing), swing = ease((u - 0.12) / 0.88);
    const e0 = Math.atan2(ey, Math.hypot(ex, ez)), a0 = Math.atan2(x, z), a1 = a0 + side + short(Math.atan2(ex, ez) - a0 - side);
    const round = lerp(a0, a1, swing), over = lerp(Math.atan2(y, flat), e0, swing), r0 = lerp(far, GLIDE.head, near);
    out.set(Math.sin(round) * Math.cos(over) * r0, Math.sin(over) * r0, Math.cos(round) * Math.cos(over) * r0);
    // (from nearly straight in front there is nothing to go round: straight in)
    const straight = 1 - ramp(0.35, 1.1, Math.hypot(a1 - a0, Math.atan2(y, flat) - e0));
    if (straight > 0) out.lerp(this.q.set(lerp(x, ex, near), lerp(y, ey, near), lerp(z, ez, near)), straight);
    // how far round from straight in front of his face it is now, and so how near it may be
    const r = Math.max(1e-4, out.length()), off = Math.hypot(short(Math.atan2(out.x, out.z) - Math.atan2(ex, ez)), Math.asin(clamp(out.y / r, -1, 1)) - e0);
    out.multiplyScalar(soft(r, lerp(0, GLIDE.ball, ramp(0.12, 0.9, off)) * Math.min(1, far / GLIDE.ball)) / r).add(h);
  }

  /** Would the straight way go through them? */
  private passes(a: THREE.Vector3, b: THREE.Vector3, who: ShotBody): boolean {
    const dx = b.x - a.x, dz = b.z - a.z, long = dx * dx + dz * dz;
    if (long < 1e-4) return false;
    const k = clamp(((who.x - a.x) * dx + (who.z - a.z) * dz) / long);
    return k > 0.02 && k < 0.98 && Math.hypot(a.x + dx * k - who.x, a.z + dz * k - who.z) < GLIDE.inWay && lerp(a.y, b.y, k) < who.head.y + 0.4;
  }

  // ---- WHICH SIDE OF THE LINE ------------------------------------------------------------------------------------------------

  /** The side to film a talk from (as `talkShot` counts sides for the first of the two). */
  private bestSide(a: THREE.Vector3, b: THREE.Vector3): 1 | -1 {
    const who = this.bodies?.() ?? [], test = new Picture();
    const cost = (side: 1 | -1): number => {
      let sum = 0;
      for (const [of, past, s] of [[a, b, side], [b, a, -side]] as const) {
        talkShot(of, past, s as 1 | -1).stage(test, { k: 1, t: 0, aspect: Math.max(this.aspect, FRAMED_FOR) });
        const wanted = this.p.copy(test.at), d = wanted.distanceTo(past);
        if (this.keepClear) { this.keepClear(this.o.copy(past), test.at); sum += 3 * (1 - test.at.distanceTo(past) / d); }
        sum += 2 * inTheWay(wanted, of, who, [of, past]);
      }
      // (the side it is on already: a small preference)
      const across = (this.now.at.x - a.x) * -(b.z - a.z) + (this.now.at.z - a.z) * (b.x - a.x);
      talkShot(a, b, side).stage(test, { k: 1, t: 0, aspect: Math.max(this.aspect, FRAMED_FOR) });
      const there = (test.at.x - a.x) * -(b.z - a.z) + (test.at.z - a.z) * (b.x - a.x);
      return sum + (Math.sign(across) === Math.sign(there) ? 0 : 0.25);
    };
    return cost(1) <= cost(-1) ? 1 : -1;
  }
}

/** From one way round somebody to another: the short way (straight across, it is always the same one: their left). */
function roundWay(from: number, to: number): number {
  const d = short(to - from);
  return Math.PI - Math.abs(d) < 0.12 ? Math.PI : d;
}

function read(p: StoryPoint, into: THREE.Vector3): THREE.Vector3 { return into.copy(typeof p === 'function' ? p() : p); }
