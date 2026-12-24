// ============================================================================
// sound.ts -- the game's sound: one Web Audio context for everything heard.
//
// Her breathing is the first sound in the game (Joshua, 2026-11-21: his
// ElevenLabs breathing loops). Everything that makes a sound goes through
// the one context made here, into one MASTER volume (Settings -> SOUND).
//
// PHONES. A browser keeps a page silent until the player touches it: the
// context starts "suspended" and is woken (`resume`) on the first touch, click
// or key; every later touch wakes it again if it sleeps. While the game is
// PAUSED (the pause menu, the phone held upright) or in the background the
// context is suspended too: nothing plays and nothing is lost.
//
// THE THREE THINGS BELOW ARE TOTL'S WAY (its src/audio/sound.ts, from Anthill
// Airways before it; Joshua, 2026-12-23: "I thought we set up the audio to play
// even if in silent mode on iOS but it didn't play. Look at TOTL's method"):
//
// THE SILENT SWITCH (`playThroughSilentSwitch`). An iPhone's ring/silent switch
//   mutes a page's Web Audio, unless the page says that it is MEDIA PLAYBACK, as
//   a video is: `navigator.audioSession.type = 'playback'` (iOS 17 on); on an
//   older one, a silent <audio> going round and round does the same. Then only
//   the volume buttons change it. (As with a video, music playing from another
//   app stops while the game has the sound.)
// EARBUDS AND SPEAKERS (`heal`). Plugged in, pulled out, a Bluetooth speaker
//   coming or going, a call: iOS stops the page's sound and does not start it
//   again. So it is looked at whenever the phone says something changed, and
//   every 2 seconds: stopped while the game is played, it is started again, on
//   whatever the phone plays through now. If it will not start within a second,
//   a NEW context is made. Whoever keeps something running in the context finds
//   that out by itself: `context` is another one than before (breathSound.ts,
//   story/cinema/ambience.ts, mission/waveSounds.ts). Files already decoded are
//   good in any context.
// THE BACKGROUND. As media playback the sound would go on with the app put away:
//   it is stopped with the page hidden, and started again as it comes back.
//
// MADE WHEN FIRST WANTED (`start`), or by the first touch: as a step of the load,
// where the sound files are fetched and decoded (Joshua, 2026-11-22: "load the
// audio on start"; v0.2.143 had held it back until 12 s into play).
// ============================================================================

/**
 * The page's own events that count as the player's touch (any of them may wake the sound). A finger going DOWN is not one
 * to an iPhone, only its lifting is: a thumb held on the stick from the start leaves the game silent until it lifts.
 */
const WAKE_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
/** Looked at this often, for a change nothing tells of; and a context that will not wake is given this long (milliseconds). */
const HEAL_EVERY = 2000, HEAL_WAIT = 1000;

/** What an iPhone's browser offers a page to say what kind of sound it makes (iOS 17 on). */
type WithAudioSession = Navigator & { audioSession?: { type: string } };

/** A half-second of silence as a WAV file, made here (nothing to download): the older iPhones' way into media playback. */
function silentWav(): string {
  const n = 4000; // half a second, 8,000 a second, one byte each
  const b = new DataView(new ArrayBuffer(44 + n));
  const word = (at: number, text: string): void => { for (let i = 0; i < text.length; i++) b.setUint8(at + i, text.charCodeAt(i)); };
  word(0, 'RIFF'); b.setUint32(4, 36 + n, true); word(8, 'WAVEfmt ');
  b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true);
  word(36, 'data'); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); // (128 is silence, in a byte)
  return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }));
}

export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private volume = 1;
  private paused = false;
  /** The player has touched the page: only from then on can a phone's sound be started. */
  private touched = false;
  /** The phone has been told this is media playback (the silent switch no longer mutes it); the older way's silent file. */
  private throughSwitch = false;
  private silentEl: HTMLAudioElement | null = null;
  /** Waiting to see whether a stopped context wakes; how many new ones have been made since the last touch. */
  private healing = false;
  private remade = 0;
  private readonly timer: number;

  private readonly wake = (): void => {
    this.touched = true;
    this.remade = 0;
    this.playThroughSilentSwitch();
    this.start();
    // (straight from the touch itself: a phone lets sound start from nothing else)
    if (!this.paused) void this.ctx?.resume().catch(() => undefined);
  };
  private readonly look = (): void => this.heal();
  private readonly routeChanged = (): void => { window.setTimeout(this.look, 300); };
  private readonly shown = (): void => {
    if (document.hidden) { void this.ctx?.suspend().catch(() => undefined); this.silentEl?.pause(); return; }
    if (this.paused) return;
    if (this.touched) this.playThroughSilentSwitch();
    void this.ctx?.resume().catch(() => undefined);
    this.routeChanged();
  };

  constructor() {
    // (kept listening: an iPhone can stop the sound again later, and the next touch starts it again. On the way DOWN to
    //  whatever is touched, so a button that keeps its touch to itself still wakes the sound)
    for (const name of WAKE_EVENTS) window.addEventListener(name, this.wake, { passive: true, capture: true });
    document.addEventListener('visibilitychange', this.shown);
    try { navigator.mediaDevices?.addEventListener?.('devicechange', this.routeChanged); } catch { /* (not offered here) */ }
    this.timer = window.setInterval(this.look, HEAL_EVERY);
  }

  /** The context: null until `start` (and where the browser has no Web Audio: then the game is simply silent). */
  get context(): AudioContext | null { return this.ctx; }
  /** Everything heard goes through this: its gain is the MASTER volume (null until `start`). */
  get master(): GainNode | null { return this.out; }

  /** Make the sound's context, if it is not made yet (the first sound wanted). True if there is sound. */
  start(): boolean {
    if (this.ctx) return true;
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return false;
    // (a new iPhone is told before there is any sound; an older one's way needs a touch: `wake`)
    if ((navigator as WithAudioSession).audioSession) this.playThroughSilentSwitch();
    let ctx: AudioContext;
    try { ctx = new Context({ latencyHint: 'interactive' }); } catch { return false; }
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.volume;
    this.out.connect(ctx.destination);
    // (it stopped by itself: earbuds pulled out, a call)
    ctx.onstatechange = () => { if (this.ctx === ctx && ctx.state !== 'running') this.heal(); };
    if (this.paused || document.hidden) void ctx.suspend().catch(() => undefined);
    return true;
  }

  /** Whether sound can be heard yet: asked to run, and given a moment to (false: the phone still waits for a touch). */
  async tryToRun(): Promise<boolean> {
    if (!this.start() || !this.ctx) return false;
    if (!this.running) await Promise.race([this.ctx.resume().catch(() => undefined), new Promise((enough) => window.setTimeout(enough, 250))]);
    return this.running;
  }

  /** Is sound running now (woken by a touch, not paused)? */
  get running(): boolean { return this.context?.state === 'running'; }
  /** The sound's own clock, seconds (what Web Audio schedules by). */
  get now(): number { return this.context?.currentTime ?? 0; }

  /** MASTER volume, 0 .. 1 (eased over a few hundredths of a second so a slider never clicks). */
  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (!this.ctx || !this.out) return;
    this.out.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
  }

  /** The game paused (or carrying on): the sound stops with it, and starts again where it was. */
  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    if (!this.ctx) return;
    void (paused || document.hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => undefined);
  }

  /** Tell the phone this is media playback: heard with the silent switch on (see the top). Asked again at every touch until it is so. */
  private playThroughSilentSwitch(): void {
    if (this.throughSwitch) return;
    const session = (navigator as WithAudioSession).audioSession;
    if (session) {
      try { session.type = 'playback'; this.throughSwitch = true; } catch { /* (not allowed: the switch mutes it) */ }
      return;
    }
    if (!this.silentEl) {
      const el = document.createElement('audio');
      el.src = silentWav();
      el.loop = true;
      el.setAttribute('playsinline', '');
      el.setAttribute('x-webkit-airplay', 'deny');
      // (stopped by the phone, or by us with the page hidden: asked for again)
      el.addEventListener('pause', () => { this.throughSwitch = false; });
      this.silentEl = el;
    }
    void this.silentEl.play().then(() => { this.throughSwitch = true; }, () => { /* (before a touch: the next one asks again) */ });
  }

  /** STOPPED WHILE THE GAME IS PLAYED: started again, on whatever the phone plays through now; if it will not, made anew. */
  private heal(): void {
    const ctx = this.ctx;
    if (!ctx || !this.touched || this.paused || document.hidden || this.healing || ctx.state === 'running') return;
    this.healing = true;
    this.playThroughSilentSwitch();
    void ctx.resume().catch(() => undefined);
    window.setTimeout(() => {
      this.healing = false;
      if (this.ctx !== ctx || this.running || this.paused || document.hidden) return;
      // (once, then not again until the next touch: a phone may be waiting for one)
      if (this.remade >= 1) return;
      this.remade++;
      ctx.onstatechange = null;
      void ctx.close().catch(() => undefined);
      this.ctx = this.out = null;
      this.start();
      void (this.ctx as AudioContext | null)?.resume().catch(() => undefined);
    }, HEAL_WAIT);
  }

  /** A sound file, decoded and ready to play (null if it could not be fetched or read). */
  async loadBuffer(url: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      const bytes = await response.arrayBuffer();
      return await this.ctx.decodeAudioData(bytes);
    } catch (error) {
      console.warn(`[sound] ${url} could not be loaded`, error);
      return null;
    }
  }

  dispose(): void {
    for (const name of WAKE_EVENTS) window.removeEventListener(name, this.wake, { capture: true });
    document.removeEventListener('visibilitychange', this.shown);
    try { navigator.mediaDevices?.removeEventListener?.('devicechange', this.routeChanged); } catch { /* (not offered here) */ }
    window.clearInterval(this.timer);
    this.silentEl?.pause();
    if (this.ctx) this.ctx.onstatechange = null;
    void this.ctx?.close().catch(() => undefined);
  }
}
