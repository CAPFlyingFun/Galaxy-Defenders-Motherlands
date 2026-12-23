// ============================================================================
// maryHeadquarters.ts -- THE OPENING DEMO, SCENE 4: MARY AT A.R.C.H. HEADQUARTERS, the morning after (Draft 2, as a script).
//
// docs/plan/OPENING_DEMO_DRAFT_2.md, "Scene 4: Mary"; its words are in story/data/scene4.ts. FOUR STEPS, each a place to
// come back to:
//
//   morning   the pulse from the title becomes the coffee machine's beep; she takes the mug, Dana speaks, the coffee smells
//             strange to her and she puts it down (nobody says more of it: a quiet hint). The camera moves behind her and
//             the player has her.
//   reports   she walks to her terminal and reads; "Seven fifty-eight... and then nothing."; a notice blinks under them.
//   signal    the player opens it: the pattern draws itself on her screen. "Probably static." "Static doesn't keep time."
//   trace     the player taps TRACE: her face in the screen's light, black, the end card.
//
// THE PLAYER DOES IT, not the film: opens the terminal, taps the notice, taps TRACE. The terminal can be closed at any time
// before that and opened again as it was. All the while she may talk to Dana (once) and put her belt on or hang it up.
//
// SHE DOES NOT KNOW John is in trouble, and has never seen the signal; the player has.
//
// Mary is not pregnant yet, and is in her A.R.C.H. research suit (story/chapters/chapterData.ts `CHAPTERS.maryHeadquarters`).
// ============================================================================
import * as THREE from 'three';
import type { ChapterStep, ControlClaim, GroundSpot, Shot, Story, StoryPoint } from '../contracts';
import { THE_SIGNAL } from '../contracts';
import { AFTER_REPORTS, CHECK_REPORTS, DANA_TALK, END_CARD, MORNING, REPORTS, REPORTS_TITLE, SIGNAL_ON_SCREEN, STATIC, TIME_CARD_4, UNSORTED } from '../data/scene4';
import type { HeadquartersStage } from '../stages/headquartersStage';
import { Terminal } from '../../ui/terminal';
import type { Headquarters } from '../../world/prologue/headquarters';
import type { CaveSounds } from '../../world/prologue/caveSounds';

/** What the script works with in the scene. */
export interface HeadquartersWorld {
  readonly stage: HeadquartersStage;
  readonly hq: Headquarters;
  readonly sounds: CaveSounds;
  /** The demo again from the start (nothing kept). */
  playAgain(): void;
  /** "The camera moves behind her": the view to third person (follow), if it is not already. */
  behindHer(): void;
}

/** MARY'S CHAPTER, step by step. */
export const MARY_HEADQUARTERS: readonly ChapterStep<HeadquartersWorld>[] = [
  { id: 'morning', scene: 4, run: (story, w) => office(story, w).morning(), skip: (story, w) => office(story, w).afterMorning(true) },
  { id: 'reports', scene: 4, start: (w) => ({ ...walkedOff(w), yaw: 0.37 }), run: (story, w) => office(story, w).readReports(), skip: (story, w) => { const o = office(story, w); o.afterReports(); o.danaIsThere(); } },
  { id: 'signal', scene: 4, start: (w) => w.hq.terminal.standAt, run: (story, w) => office(story, w).theSignal(), skip: (story, w) => office(story, w).afterSignal() },
  { id: 'trace', scene: 4, start: (w) => w.hq.terminal.standAt, run: (story, w) => office(story, w).trace() },
];

/** GAME TUNING: seconds of play. */
const TIME = Object.freeze({
  /** the reports are read this long before she remarks on them (or until they are closed) */
  read: 4.5,
  /** the pattern draws itself this long, on her screen, before Dana speaks: once and a bit round */
  watch: 4.6,
  /** her face in the screen's light */
  tracing: 4.2,
});

/** Where she has walked off to as the player gets her: far enough from the wall behind her for the camera to have all of her. */
const walkedOff = (w: HeadquartersWorld): GroundSpot => ({ x: w.hq.start.x + 0.74, z: w.hq.start.z + 2.3 });

const offices = new WeakMap<HeadquartersWorld, Office>();
function office(story: Story, w: HeadquartersWorld): Office {
  let o = offices.get(w);
  if (!o) { o = new Office(story, w); offices.set(w, o); }
  return o;
}

/** Everything the steps share: the terminal and who is at it, Mary's hand and her mug, the shots. */
class Office {
  private readonly terminal: Terminal;
  private readonly overlay;
  private readonly at = new THREE.Vector3();
  private readonly danaHead = new THREE.Vector3();
  /** Dana is on her way somewhere. */
  private walking = false;
  /** The control while she is at her terminal. */
  private claim: ControlClaim | null = null;
  /** The word on the prompt at her terminal now. */
  private word = 'READ REPORTS';
  private open = false;

  constructor(private readonly story: Story, private readonly w: HeadquartersWorld) {
    this.overlay = w.stage.story.overlay;
    const t = this.terminal = new Terminal(this.overlay.top);
    t.fill(REPORTS_TITLE, REPORTS);
    t.onScreen = () => w.hq.screenChanged();
    t.onRound = () => w.sounds.signal(THE_SIGNAL, 'terminal');
    t.onClose = () => { void this.leave(); };
    w.hq.showOnScreen(t.screen);
    w.hq.eachFrame = (dt) => t.step(dt);
    w.hq.mug.facing = () => story.player.yaw;
  }

  private get dana() { return this.story.cast.get('dana')!; }
  private readonly herEyes: StoryPoint = () => this.story.player.eye;
  private readonly danaFace: StoryPoint = () => this.dana.head(this.danaHead);

  /** A spot before Mary, measured from her eyes: metres ahead, down and to her right. */
  private before(ahead: number, down: number, right: number): StoryPoint {
    const p = new THREE.Vector3(), { player } = this.story;
    return () => { const s = Math.sin(player.yaw), c = Math.cos(player.yaw); return p.copy(player.eye).add(this.at.set(s * ahead - c * right, -down, c * ahead + s * right)); };
  }
  /** A spot in the room, `x` and `z` from Mary's place at the counter, `y` from the floor. */
  private nearCounter(x: number, y: number, z: number): THREE.Vector3 { const s = this.w.hq.start; return new THREE.Vector3(s.x + x, y, s.z + z); }

  // ---- 1. MORNING --------------------------------------------------------------------------------------------------------

  async morning(): Promise<void> {
    const { story, w, overlay } = this, { hq, sounds } = w, { player, camera } = story, dana = this.dana;
    const line = MORNING.lines;
    await story.withControl('morning', 'cinematic', async () => {
      // the pulse from the title, once more in the black, and then the coffee machine says the same: three, a gap, one
      overlay.fade(1, 0);
      sounds.setRoomTone(1);
      player.place(hq.start);
      dana.place(hq.dana.counter);
      dana.hold('mug');
      dana.lookAt(this.herEyes);
      hq.mug.stand(hq.mugFilled, 0.5);
      sounds.signal(THE_SIGNAL, 'deep');
      await story.wait(1.4);
      overlay.showTimeCard(TIME_CARD_4);
      await story.wait(1.6);
      this.beep();
      await story.wait(2.6);
      overlay.showTimeCard(null);
      await story.wait(0.7);

      // SHOT: low sun through tall windows. A hand takes a mug.
      const tray = hq.mugFilled, eyes = this.herEyes;
      void camera.play({ from: new THREE.Vector3(tray.x - 0.86, tray.y + 0.2, tray.z + 0.2), look: new THREE.Vector3(tray.x + 0.02, tray.y + 0.075, tray.z + 0.02), to: new THREE.Vector3(tray.x - 0.78, tray.y + 0.19, tray.z + 0.2), seconds: 6, fov: 36, drift: 0.004 });
      this.beep();
      overlay.fade(0, 1.6);
      await story.wait(2.2);
      this.hand(() => hq.mug.middle(this.at));
      await story.wait(1.1);
      hq.mug.taken = true;
      await story.wait(0.25);
      // the camera lifts to Mary
      const chest = this.before(0.27, 0.36, 0.07);
      this.hand(chest);
      await story.wait(0.35);
      await camera.play({ from: new THREE.Vector3(tray.x - 0.8, tray.y + 0.19, tray.z + 0.2), look: new THREE.Vector3(tray.x + 0.02, tray.y + 0.1, tray.z + 0.05), to: this.nearCounter(-0.98, 1.56, 0.3), lookTo: eyes, seconds: 2.6, fov: 36, fovTo: 33, glide: 0.4, drift: 0.004 });

      // SHOTS for the talk: over the one's shoulder at the other
      const shots: Record<string, Shot> = {
        dana: { from: this.nearCounter(0.66, 1.68, 0.56), look: this.danaFace, fov: 33, glide: 0, drift: 0.005 },
        mary: { from: this.nearCounter(-1.72, 1.64, 0.6), look: eyes, fov: 31, glide: 0, drift: 0.005 },
      };
      const say = async (k: number, more: { after?: number } = {}): Promise<void> => { const l = line[k]; if (l.shot && shots[l.shot]) void camera.play(shots[l.shot]); await story.speak({ ...l, ...more }); };
      player.lookAt(this.danaFace);
      player.face(dana);
      await say(0);   // DANA: You're here early.
      await say(1, { after: 0.1 });   // MARY: Couldn't sleep.
      // she raises the mug, then stops
      void camera.play({ from: this.nearCounter(-0.86, 1.56, 0.62), look: this.before(0.05, 0.06, 0), fov: 31, drift: 0.004 });
      this.hand(this.before(0.165, 0.155, 0.015));
      await story.wait(1.9);
      player.lookAt(() => hq.mug.prop.object.getWorldPosition(this.at));
      await story.wait(0.8);
      this.hand(this.before(0.24, 0.27, 0.06));
      await story.wait(0.4);
      player.lookAt(this.danaFace);
      await story.speak(line[2]);   // MARY: Does this smell strange to you?
      await say(3, { after: 0.2 });   // DANA: It smells like coffee.
      // she puts it down
      const down = hq.mugDown, over = new THREE.Vector3(down.x, down.y + hq.mug.prop.grip.at.y + 0.012, down.z);
      // (the first shot's own place again: the mug comes back to the counter it was taken from)
      void camera.play({ from: this.nearCounter(-1.04, 1.2, -0.36), look: new THREE.Vector3(down.x + 0.16, down.y + 0.12, down.z + 0.1), fov: 37, drift: 0.004 });
      player.lookAt(over);
      this.hand(() => this.at.copy(over));
      await story.wait(1.35);
      hq.mug.stand(down, -0.7);
      this.hand(null);
      await story.wait(0.45);
      player.lookAt(this.danaFace);
      await say(4);   // MARY: Anything from the expedition?
      await say(5);   // DANA: Not since yesterday morning. They check in at noon.

      // THE CAMERA MOVES BEHIND HER and the player has her
      player.lookAt(null);
      player.face(null);
      const out = walkedOff(w), on = hq.terminal.standAt;
      w.behindHer();
      player.setView(Math.atan2(on.x - out.x, on.z - out.z), 0);
      void player.walkTo(out, 1.1);
      await story.wait(0.8);
      await camera.handBack(1.5);
    });
    story.flags.set(`said.${MORNING.id}`);
    this.afterMorning(false);
  }

  /** The machine beeps the signal's own pattern, its light with it. Nobody in the room gives it a thought. */
  private beep(): void { this.w.sounds.signal(THE_SIGNAL, 'coffee'); this.w.hq.blinkMachine(THE_SIGNAL); }

  /** Her right hand to this point, or her own again. */
  private hand(point: StoryPoint | null): void {
    this.story.player.reach(-1, point);
    this.w.hq.mug.asked = point === null ? null : typeof point === 'function' ? point : () => point;
  }

  /** The room as it is once the morning's talk is over (`now`: come back to, everyone where they would be). */
  afterMorning(now: boolean): void {
    if (this.open) return;
    this.open = true;
    const { story, w } = this, { hq } = w, dana = this.dana;
    w.sounds.setRoomTone(1);
    dana.lookAt(null);
    if (now) { hq.mug.stand(hq.mugDown, -0.7); dana.place(hq.dana.desk); dana.hold('tablet'); }
    else this.danaWalks(hq.dana.toDesk, () => { dana.face(hq.dana.desk.yaw); dana.hold('tablet'); });
    // A WORD WITH DANA, once, if the player likes, and only while she stands: asked on her way she would talk walking off
    if (!story.flags.has(`said.${DANA_TALK.id}`)) {
      story.offer({ id: 'dana', at: () => dana.head(this.danaHead), word: 'TALK', reach: 1.9, when: () => !this.walking, act: () => { story.withdraw('dana'); void story.play(DANA_TALK); } });
    }
    // HER BELT AND GUNS on their rack by her desk (Joshua, 2026-12-23): put on there, or hung up again
    const rack = (): void => story.offer({
      id: 'rack', at: hq.rackAt, word: hq.rack.off ? 'PUT ON BELT' : 'TAKE OFF BELT', reach: 1.3,
      act: () => { story.withdraw('rack'); void hq.rack.toggle().then(rack); },
    });
    void story.until(() => hq.rack.ready).then(rack);
  }

  // ---- 2. THE REPORTS -----------------------------------------------------------------------------------------------------

  async readReports(): Promise<void> {
    const { story, w, terminal } = this, { hq, sounds } = w;
    this.clear();
    story.quest.begin(CHECK_REPORTS, hq.terminal.standAt);
    this.offerTerminal('READ REPORTS');
    await story.until(() => terminal.isOpen);
    const since = story.now;
    await story.until(() => !terminal.isOpen || story.now - since > TIME.read);
    terminal.mark(REPORTS.findIndex((r) => r.time === '07:58'));
    await story.play(AFTER_REPORTS);   // MARY: Seven fifty-eight... and then nothing.
    // the notice, blinking under them
    let opened = false;
    terminal.onNotice = () => { opened = true; };
    this.afterReports();
    sounds.signal({ beats: [true, true], beat: 0.16, rest: 0 }, 'terminal');
    // (Dana comes over to see what has come in)
    this.danaComes();
    await story.until(() => opened);
  }

  /** Her terminal once the reports are read: the notice under them, and the objective says so. */
  afterReports(): void {
    const { story, w, terminal } = this;
    w.hq.done.reports = true;
    terminal.mark(null);
    terminal.setNotice({ notice: UNSORTED.notice, received: UNSORTED.received, report: SIGNAL_ON_SCREEN, action: 'TRACE', working: 'TRACING' });
    if (!story.quest.now) story.quest.begin(CHECK_REPORTS, w.hq.terminal.standAt);
    story.quest.line(UNSORTED.notice);
  }

  /** Dana behind Mary's shoulder, at once (come back to, or she was still on her way when her line comes: out of the picture). */
  danaIsThere(): void {
    const { hq } = this.w, { dana } = this, at = hq.dana.shoulder;
    if (Math.hypot(dana.x - at.x, dana.z - at.z) > 0.4) dana.place(at);
    this.walking = false;
    dana.lookAt(hq.terminal.at);
  }

  /** Dana on her way somewhere, and what she does once she is there (not if she is sent elsewhere first). */
  private danaWalks(path: readonly GroundSpot[], there: () => void): void {
    this.walking = true;
    void this.dana.walk(path).then((arrived) => { if (arrived) { this.walking = false; there(); } });
  }

  private danaComes(): void {
    const { hq } = this.w, dana = this.dana;
    this.danaWalks(hq.dana.toShoulder, () => { dana.face(hq.dana.shoulder.yaw); dana.lookAt(hq.terminal.at); });
  }

  // ---- 3. THE SIGNAL ------------------------------------------------------------------------------------------------------

  async theSignal(): Promise<void> {
    const { story, w, terminal, dana } = this, { hq } = w, { camera, player } = story, at = hq.terminal.at, her = hq.terminal.standAt;
    this.clear();
    await this.stepUp();
    terminal.close();
    terminal.show('signal');
    // SHOT: over her shoulder. The pattern draws itself across the screen
    void camera.play({ ...this.overShoulder(), to: new THREE.Vector3(her.x - 0.42, 1.58, her.z + 0.48), lookTo: at, seconds: TIME.watch, fov: 38, fovTo: 27, glide: 0.5, drift: 0.004 });
    await story.wait(TIME.watch);
    const [probably, keepsTime] = STATIC.lines;
    this.danaIsThere();
    void camera.play({ from: new THREE.Vector3(at.x - 0.28, 1.5, her.z - 1.42), look: this.danaFace, fov: 33, drift: 0.005 });
    dana.lookAt(this.herEyes);
    await story.speak(probably);   // DANA: Probably static. We get it all the time.
    dana.lookAt(at);
    player.lookAt(at);
    void camera.play({ from: new THREE.Vector3(at.x - 0.2, 1.43, her.z + 0.86), look: this.herEyes, to: new THREE.Vector3(at.x - 0.28, 1.45, her.z + 0.78), seconds: 5, fov: 32, drift: 0.004 });
    await story.wait(0.5);
    await story.speak(keepsTime);   // MARY: Static doesn't keep time.
    story.flags.set(`said.${STATIC.id}`);
    // the player's to press
    let pressed = false;
    terminal.onAction = () => { pressed = true; };
    this.word = 'TRACE';
    void camera.play({ ...this.overShoulder(), glide: 0.7 });
    terminal.open();
    await story.until(() => pressed);
  }

  /** The signal opened and spoken of: only TRACE is left. */
  afterSignal(): void { this.terminal.show('signal'); this.word = 'TRACE'; this.danaIsThere(); }

  // ---- 4. TRACE -------------------------------------------------------------------------------------------------------------

  async trace(): Promise<void> {
    const { story, w, terminal, overlay } = this, { hq, sounds } = w, { camera, player } = story, at = hq.terminal.at, her = hq.terminal.standAt;
    this.clear();
    await this.stepUp();
    terminal.close();
    terminal.show('working');
    sounds.scanner('start');
    // SHOT: her face in the light of the screen as the word TRACING appears: both stay in the picture to the cut
    hq.faceInScreenLight(true);
    void camera.play({ from: new THREE.Vector3(at.x - 0.64, 1.42, her.z + 1.12), look: new THREE.Vector3(at.x - 0.47, 1.345, her.z), to: new THREE.Vector3(at.x - 0.62, 1.44, her.z + 1.02), lookTo: new THREE.Vector3(at.x - 0.49, 1.36, her.z), seconds: TIME.tracing + 1, fov: 44, fovTo: 41, drift: 0.004 });
    await story.wait(TIME.tracing);
    // cut to black, and the pulse in it
    overlay.fade(1, 0);
    sounds.setRoomTone(0);
    sounds.signal(THE_SIGNAL, 'deep');
    story.quest.finish();
    story.flags.set('traced');
    await story.wait(2.6);
    overlay.showCard(END_CARD, [], [
      { label: 'Play again', act: () => w.playAgain() },
      { label: 'Keep exploring', act: () => { overlay.hideCard(); void this.stayOn(); } },
    ]);
  }

  /** KEEP EXPLORING: the room again, the player's, her terminal still at its work. */
  private async stayOn(): Promise<void> {
    const { w, terminal } = this;
    this.story.quest.drop();
    w.hq.faceInScreenLight(false, true);
    w.sounds.setRoomTone(1);
    terminal.onNotice = () => terminal.show('working');
    terminal.show('reports');
    this.word = 'READ REPORTS';
    this.dana.lookAt(null);
    await this.leave(0);
    this.clear();
  }

  // ---- AT HER TERMINAL --------------------------------------------------------------------------------------------------------

  /** Her terminal offered: near it, its word on the prompt. */
  private offerTerminal(word = this.word): void {
    this.word = word;
    this.story.offer({ id: 'terminal', at: this.w.hq.terminal.at, word, reach: 2.3, act: () => { void this.stepUp().then(() => this.terminal.open()); } });
  }

  private overShoulder(): Shot {
    const s = this.w.hq.terminal.standAt, at = this.w.hq.terminal.at;
    return { from: new THREE.Vector3(s.x - 0.76, 1.76, s.z + 0.62), look: new THREE.Vector3(at.x - 0.06, at.y + 0.09, at.z - 0.02), fov: 38, drift: 0.004 };
  }

  /** She steps up to it, the camera over her shoulder. She stays until `leave`. */
  private async stepUp(): Promise<void> {
    if (this.claim) return;
    const { story, w } = this, { player, camera } = story;
    this.claim = story.control.claim('terminal', 'cinematic');
    story.withdraw('terminal');
    w.sounds.scanner('start');
    void camera.play({ ...this.overShoulder(), glide: 0.9 });
    await player.walkTo(w.hq.terminal.standAt, 1.1);
    player.face(w.hq.terminal.standAt.yaw);
    player.lookAt(w.hq.terminal.at);
  }

  /** She turns from it: the camera and the player's control back, whatever happens on the way. */
  private async leave(seconds = 0.7): Promise<void> {
    const claim = this.claim, { player, camera } = this.story;
    if (!claim) return;
    this.terminal.close();
    try {
      player.lookAt(null);
      player.face(null);
      await camera.handBack(seconds);
    } finally { this.claim = null; claim.release(); this.offerTerminal(); }
  }

  /** The picture up out of the black (a step begun from a checkpoint starts in it). */
  private clear(): void { this.overlay.fade(0, 0.9); }
}
