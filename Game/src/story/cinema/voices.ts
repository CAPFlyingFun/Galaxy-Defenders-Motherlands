// ============================================================================
// voices.ts -- THE CHARACTERS' VOICES (contracts.ts `Voices`): a file a line, named by its id.
//
// THE FILES: public/audio/voices/<line id>.mp3, and voices.json beside them: { "lines": { "<line id>": seconds } }. A line that is
// not in it has no voice: the subtitle carries it alone. So voices can be added a few at a time, or none at all, and nothing
// else changes. (voices.json is asked for once, as the story opens.)
//
// NOTHING IS WAITED FOR AS IT IS SPOKEN (v0.2.216; Joshua, 2026-12-23: "the audio was slightly slow to play and it never
// downloaded until it was streaming live"): a line's file used to be fetched as its conversation began, and its words were on
// the screen before its voice was in. Now every file is fetched while the game loads (`prepare`: all 75 are 1.6 MB), and the
// next lines are always unpacked before they are spoken (`ahead`). Unpacked they are fifty times as big, so only so many are
// kept (`keep`), small (one channel, 24,000 a second: a voice has nothing above that worth its room); two unpacked at a time.
//
// HOW EACH IS HEARD (contracts.ts `LineVia`):
//   person      from where they stand: quieter and duller further off, on their own side, with the place's echo. Never so
//               quiet that it cannot be followed. The one played: close, in the middle.
//   radio       a small, hard speaker: nothing low, nothing high, a little broken by its own loudness; no echo of the place.
//   broken      the same, cutting out and coming back, static in the gaps.
//   recording   a saved message on a small speaker in his hand: warmer than the radio, and the place answers it a little.
//   device      the scanner's own voice: thin, with the ring of a small hard case.
// The world steps back while anybody speaks (soundKit.ts `speech`).
// ============================================================================
import type { CaveSounds } from '../../world/prologue/caveSounds';
import type { Line, LineVia, StoryPoint, Voices } from '../contracts';
import { clamp, type Picture } from './picture';
import type { Desk } from './soundKit';

/** No voices at all: the subtitles alone. */
export class SilentVoices implements Voices {
  load(_ids: readonly string[]): Promise<void> { return Promise.resolve(); }
  lengthOf(_id: string): number | null { return null; }
  play(_line: Line, _at: StoryPoint | null): () => void { return () => undefined; }
}

/** GAME TUNING. */
const VOICES = {
  /** Kept unpacked at once (about 5 MB), unpacked at the same time, and unpacked ahead of the line being spoken. */
  keep: 20, atOnce: 2, ahead: 8, rate: 24000,
  /** Files fetched at the same time while the game loads. */
  fetches: 6,
  /** A line's subtitle stays this much longer than its voice (seconds). */
  tail: 0.15,
  /** A person's voice: full within `near` metres, a half at `half`, and never under `least`. */
  near: 2, half: 11, least: 0.42,
  /** Loudness of each way of being heard. */
  level: { person: 1, radio: 0.58, broken: 0.58, recording: 0.6, device: 0.74 } as Readonly<Record<LineVia, number>>,
} as const;

export class StoryVoices implements Voices {
  private lines: Readonly<Record<string, number>> = {};
  private order: readonly string[] = [];
  private readonly ready: Promise<void>;
  /** Unpacked, the oldest first; and those on their way. */
  private readonly kept = new Map<string, AudioBuffer>();
  private readonly coming = new Map<string, Promise<AudioBuffer | null>>();
  /** The files themselves, as they came. */
  private readonly files = new Map<string, ArrayBuffer>();
  private queue: (() => void)[] = [];
  private busy = 0;
  private level = 1;
  private readonly folder: string;

  /** `ear`: the picture as it is drawn (storyCamera.ts `now`): voices are heard from there. */
  constructor(private readonly sounds: CaveSounds, private readonly ear: Picture, folder = `${import.meta.env.BASE_URL}audio/voices/`) {
    this.folder = folder;
    this.ready = fetch(`${folder}voices.json`)
      .then(async (answer) => { if (answer.ok) this.lines = ((await answer.json()) as { lines?: Record<string, number> }).lines ?? {}; })
      // (none there, or not yet: every line is silent)
      .catch(() => undefined)
      .then(() => { this.order = Object.keys(this.lines); });
  }

  /** How loud the voices are, 0 .. 1 (on top of the game's own volume). */
  setVolume(level: number): void { this.level = clamp(level); }

  lengthOf(id: string): number | null { const s = this.lines[id]; return s === undefined ? null : s + VOICES.tail; }

  /**
   * EVERY VOICE FETCHED (a step of the game's load; `each` is told how many of how many are in), and the first lines spoken
   * from `scene` on unpacked. One that does not come is asked for again when it is wanted.
   */
  async prepare(scene: number, each?: (done: number, of: number) => void): Promise<void> {
    await this.ready;
    const wanted = [...this.order];
    let done = 0;
    await Promise.all(Array.from({ length: VOICES.fetches }, async () => {
      for (let id = wanted.shift(); id !== undefined; id = wanted.shift()) { await this.fileOf(id); each?.(++done, this.order.length); }
    }));
    const first = this.order.findIndex((id) => id.startsWith(`s${scene}-`));
    await this.load(this.order.slice(Math.max(0, first), Math.max(0, first) + VOICES.ahead));
  }

  /** A line's file: in already, or fetched now (null: it did not come). */
  private async fileOf(id: string): Promise<ArrayBuffer | null> {
    const have = this.files.get(id);
    if (have) return have;
    try {
      const answer = await fetch(`${this.folder}${id}.mp3`);
      if (!answer.ok) return null;
      const file = await answer.arrayBuffer();
      this.files.set(id, file);
      return file;
    } catch { return null; }
  }

  async load(ids: readonly string[]): Promise<void> {
    await this.ready;
    // (no more than are kept: the rest come as the line before them is spoken)
    await Promise.all(ids.filter((id) => id in this.lines).slice(0, VOICES.keep - 1).map((id) => this.get(id)));
  }

  /** A line's voice, unpacked: kept, on its way, or fetched now. */
  private get(id: string): Promise<AudioBuffer | null> {
    const kept = this.kept.get(id);
    if (kept) { this.kept.delete(id); this.kept.set(id, kept); return Promise.resolve(kept); }
    let coming = this.coming.get(id);
    if (!coming) {
      coming = this.turn(() => this.fetchOne(id)).then((buffer) => {
        this.coming.delete(id);
        if (buffer) { this.kept.set(id, buffer); for (const old of this.kept.keys()) { if (this.kept.size <= VOICES.keep) break; this.kept.delete(old); } }
        return buffer;
      });
      this.coming.set(id, coming);
    }
    return coming;
  }

  private async turn<T>(work: () => Promise<T>): Promise<T> {
    if (this.busy >= VOICES.atOnce) await new Promise<void>((go) => this.queue.push(go));
    this.busy++;
    try { return await work(); } finally { this.busy--; this.queue.shift()?.(); }
  }

  private async fetchOne(id: string): Promise<AudioBuffer | null> {
    const desk = this.sounds.desk;
    if (!desk) return null;
    try {
      const file = await this.fileOf(id);
      if (!file) return null;
      // (a copy each time: unpacking one empties it)
      const buffer = await new OfflineAudioContext(1, 1, VOICES.rate).decodeAudioData(file.slice(0)).catch(() => desk.ctx.decodeAudioData(file.slice(0)));
      if (buffer.numberOfChannels === 1) return buffer;
      const one = desk.ctx.createBuffer(1, buffer.length, buffer.sampleRate), out = one.getChannelData(0);
      for (let c = 0; c < buffer.numberOfChannels; c++) { const from = buffer.getChannelData(c); for (let i = 0; i < out.length; i++) out[i] += from[i] / buffer.numberOfChannels; }
      return one;
    } catch { return null; }
  }

  play(line: Line, at: StoryPoint | null): () => void {
    const via = line.via ?? 'person', desk = this.sounds.desk, has = line.id in this.lines;
    if (!desk) return () => undefined;
    // (a radio breaking up is heard breaking up, voice or none)
    const static_ = via === 'broken' ? this.breakingUp(desk) : null;
    if (!has) return () => static_?.(null);
    let stopped = false, spoken: { stop(): void; follow(): void } | null = null;
    const begin = (buffer: AudioBuffer | null): void => {
      if (stopped || !buffer) return;
      spoken = this.speak(desk, buffer, via, at, static_);
      this.sounds.each.add(spoken.follow);
    };
    const kept = this.kept.get(line.id);
    if (kept) begin(kept); else void this.get(line.id).then(begin);
    // (and the next ones, while this one is heard)
    const k = this.order.indexOf(line.id);
    void this.load(this.order.slice(k + 1, k + 1 + VOICES.ahead));
    return () => {
      if (stopped) return;
      stopped = true;
      if (spoken) { this.sounds.each.delete(spoken.follow); spoken.stop(); }
      static_?.(null);
    };
  }

  // ---- ONE LINE, SPOKEN ------------------------------------------------------------------------------------------------------------

  private speak(d: Desk, buffer: AudioBuffer, via: LineVia, at: StoryPoint | null, broken: ((gate: AudioParam | null) => void) | null): { stop(): void; follow(): void } {
    const source = d.ctx.createBufferSource(), level = d.gain(VOICES.level[via] * this.level), begin = d.now + (via === 'person' || via === 'device' ? 0 : 0.1);
    source.buffer = buffer;
    source.connect(level);
    let follow = (): void => undefined;
    if (via === 'person') {
      const dull = d.filter('lowpass', 12000, 0.3), far = d.gain(1), side = d.ctx.createStereoPanner(), room = d.gain(0.1, d.echo);
      level.connect(dull); dull.connect(far); far.connect(side); side.connect(d.voice); level.connect(room);
      follow = () => {
        if (!at) return;
        const p = typeof at === 'function' ? at() : at, dx = p.x - this.ear.at.x, dy = p.y - this.ear.at.y, dz = p.z - this.ear.at.z, away = Math.hypot(dx, dy, dz);
        const loud = Math.max(VOICES.least, 1 / (1 + Math.max(0, away - VOICES.near) / (VOICES.half - VOICES.near)));
        // (to the right of the way the picture looks: a person on the left of it is heard on the left; never all the way)
        const right = away > 0.3 ? (dx * -Math.cos(this.ear.yaw) + dz * Math.sin(this.ear.yaw)) / away : 0;
        far.gain.setTargetAtTime(loud, d.now, 0.12);
        side.pan.setTargetAtTime(clamp(right, -1, 1) * 0.55, d.now, 0.12);
        dull.frequency.setTargetAtTime(3200 + 9000 * loud * loud, d.now, 0.12);
        // (the further off, the more of what is heard is the place's)
        room.gain.setTargetAtTime(0.08 + 0.4 * (1 - loud), d.now, 0.12);
      };
      follow();
    } else {
      const spec = { radio: [430, 2900, 2.6, 0.02], broken: [520, 2500, 3.6, 0.02], recording: [240, 5200, 1.35, 0.12], device: [620, 4600, 1.7, 0.16] }[via];
      const high = d.filter('highpass', spec[0], 0.8), low = d.filter('lowpass', spec[1], 0.9), hard = d.ctx.createWaveShaper(), out = d.gain(1 / Math.sqrt(spec[2]), d.voice);
      hard.curve = pressed(spec[2]); hard.oversample = '2x';
      level.connect(high); high.connect(hard); hard.connect(low); low.connect(out);
      out.connect(d.gain(spec[3], d.echo));
      if (via === 'recording') { const warm = d.filter('peaking', 1500, 0.9); warm.gain.value = 4; low.disconnect(); low.connect(warm); warm.connect(out); }
      if (via === 'device') {
        // the ring of its case: itself again, a few thousandths later, twice
        for (const [late, loud] of [[0.0061, 0.42], [0.0113, -0.3]]) { const again = d.ctx.createDelay(0.05); again.delayTime.value = late; low.connect(again); again.connect(d.gain(loud, out)); }
      }
      if (via === 'broken') { const gate = d.gain(1, d.voice); out.disconnect(d.voice); out.connect(gate); broken?.(gate.gain); }
    }
    d.speech(true);
    let over = false;
    const end = (): void => { if (!over) { over = true; d.speech(false); } };
    source.onended = end;
    source.start(begin);
    return {
      follow,
      stop: () => {
        // (nearly done: let it finish; else a quick fade)
        const left = begin + buffer.duration - d.now;
        if (left > 0.4) { level.gain.setTargetAtTime(0, d.now, 0.03); source.stop(d.now + 0.2); }
        end();
      },
    };
  }

  /**
   * A RADIO BREAKING UP, until it is told to stop (called with null). Called with a voice's loudness, it cuts that out and
   * lets it back; the static is loudest where the voice is not.
   */
  private breakingUp(d: Desk): (gate: AudioParam | null) => void {
    const out = d.out({ to: d.device, room: 0.1 }), rush = d.gain(0.02, out), run = d.run(d.white, d.filter('bandpass', 2500, 0.7, rush), d.now);
    let voice: AudioParam | null = null, t = d.now + 0.05, on = true, timer = 0;
    const step = (): void => {
      while (t < d.now + 0.5) {
        const long = on ? 0.16 + Math.random() * 0.6 : 0.05 + Math.random() * 0.2;
        voice?.setTargetAtTime(on ? 1 : 0.04, t, 0.006);
        rush.gain.setTargetAtTime(on ? 0.022 + Math.random() * 0.03 : 0.1 + Math.random() * 0.08, t, 0.006);
        if (!on && Math.random() < 0.4) d.tone(out, t, 600 + Math.random() * 1800, 500 + Math.random() * 2000, long, 0.018, 'sine');
        t += long; on = !on;
      }
    };
    step();
    timer = window.setInterval(step, 200);
    return (gate) => {
      if (gate) { voice = gate; return; }
      window.clearInterval(timer);
      rush.gain.cancelScheduledValues(d.now); rush.gain.setTargetAtTime(0, d.now, 0.03); run.stop(d.now + 0.25);
    };
  }
}

/** A small speaker driven hard: louder things squeezed, their edges rounded off. */
function pressed(drive: number): Float32Array<ArrayBuffer> {
  const n = 513, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * drive * 1.6) / Math.tanh(drive * 1.6) ; }
  return curve;
}
