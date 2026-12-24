// ============================================================================
// waveSounds.ts -- THE WAVE, HEARD: every sound made in code, small and quick
// (as the reference's own `sfx`: a few tones and bursts of noise; and as the
// prologue's caveSounds.ts). No files to download.
//
// Everything goes through the game's one sound context and its MASTER volume
// (audio/sound.ts, Settings -> SOUND), so it pauses with the game. A sound far
// from the camera is quieter (`near`). Each kind of sound has a shortest gap
// between two of it (`limit`), so a dozen shells bursting at once is one
// crump, not a dozen stacked up loud.
//
// THE NODES. Web Audio plays a tone by making a small oscillator node and a
// gain node that are thrown away by the browser when the tone ends; that is how
// it is meant to be used. The one big thing, a second of white noise, is made
// once and every noisy sound plays a piece of it.
// ============================================================================
import type { Sound } from '../audio/sound';

type Kind = 'flak' | 'burst' | 'hit' | 'downed' | 'impact' | 'shatter' | 'zap' | 'alarm' | 'sealed' | 'horn' | 'won' | 'lost' | 'repair';
/** The shortest gap between two of each kind, seconds. */
const LIMIT: Record<Kind, number> = {
  flak: 0.09, burst: 0.07, hit: 0.05, downed: 0.06, impact: 0.08, shatter: 0.5, zap: 0.12, alarm: 0.7, sealed: 0.5,
  horn: 1, won: 1, lost: 1, repair: 0.55,
};

export class WaveSounds {
  private noise: AudioBuffer | null = null;
  private readonly last: Partial<Record<Kind, number>> = {};
  /** The lance's hum (one oscillator pair, kept running at no volume while no beam burns). */
  private hum: { gain: GainNode; low: OscillatorNode; high: OscillatorNode } | null = null;

  constructor(private readonly sound: Sound) {}

  /** Make sure the sound is on (START WAVE is a tap: a browser lets sound start from one). */
  wake(): void { this.sound.start(); }

  /** The context and master, if sound is running (null: silent, nothing is made). */
  private get ready(): { ctx: AudioContext; out: GainNode } | null {
    const ctx = this.sound.context, out = this.sound.master;
    return ctx && out ? { ctx, out } : null;
  }

  /** Not too soon after the last of its kind (then it is skipped). */
  private limit(kind: Kind): boolean {
    const now = this.sound.now;
    if (now - (this.last[kind] ?? -9) < LIMIT[kind]) return false;
    this.last[kind] = now;
    return true;
  }

  /** How loud at this many metres from the camera: full within 25 m, fading to a fifth far off. */
  private near(metres: number): number {
    return Math.max(0.18, Math.min(1, 25 / Math.max(25, metres)));
  }

  /** One tone: a frequency (sliding to another), a shape, a volume and a length, after `delay` seconds. */
  private tone(freq: number, seconds: number, type: OscillatorType, volume: number, slideTo = 0, delay = 0): void {
    const r = this.ready;
    if (!r) return;
    const t = r.ctx.currentTime + delay;
    const osc = r.ctx.createOscillator(), gain = r.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + seconds);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain).connect(r.out);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  /** A burst of filtered noise (a thump, a crackle, glass), `seconds` long. */
  private hiss(seconds: number, volume: number, filter: BiquadFilterType, freq: number, q = 1, delay = 0, freqTo = 0): void {
    const r = this.ready;
    if (!r) return;
    if (!this.noise) {
      // (a second of white noise, made once)
      const length = r.ctx.sampleRate;
      this.noise = r.ctx.createBuffer(1, length, r.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t = r.ctx.currentTime + delay;
    const source = r.ctx.createBufferSource(), shape = r.ctx.createBiquadFilter(), gain = r.ctx.createGain();
    source.buffer = this.noise;
    shape.type = filter;
    shape.frequency.setValueAtTime(freq, t);
    if (freqTo > 0) shape.frequency.exponentialRampToValueAtTime(freqTo, t + seconds);
    shape.Q.value = q;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    source.connect(shape).connect(gain).connect(r.out);
    // (a different piece of the second each time, so two bursts never sound the same)
    source.start(t, Math.random() * 0.5, seconds + 0.05);
  }

  // ---- The wave's sounds ---------------------------------------------------------------------------------------

  /** A flak shell fired: a short heavy thud. */
  flak(metres: number): void {
    if (!this.limit('flak')) return;
    const v = this.near(metres);
    this.tone(120, 0.14, 'sine', 0.22 * v, 45);
    this.hiss(0.09, 0.12 * v, 'lowpass', 900);
  }
  /** A flak shell bursting in the sky: a dry crump. */
  burst(metres: number): void {
    if (!this.limit('burst')) return;
    const v = this.near(metres);
    this.hiss(0.22, 0.2 * v, 'bandpass', 700, 0.8, 0, 220);
  }
  /** Her shot (or John's) hit an enemy: a little tick. */
  hit(): void {
    if (!this.limit('hit')) return;
    this.tone(1250, 0.05, 'triangle', 0.05, 800);
  }
  /** An enemy downed: a pop, lower for a tank. */
  downed(tank: boolean, metres: number): void {
    if (!this.limit('downed')) return;
    const v = this.near(metres);
    this.tone(tank ? 220 : 520, tank ? 0.3 : 0.14, 'square', 0.06 * v, tank ? 60 : 140);
    this.hiss(tank ? 0.4 : 0.16, (tank ? 0.22 : 0.12) * v, 'lowpass', tank ? 1200 : 2400);
  }
  /** An enemy slamming into the dome's glass: a dull thud and a glassy ring. */
  impact(metres: number): void {
    if (!this.limit('impact')) return;
    const v = this.near(metres) * 1.6;
    this.tone(75, 0.3, 'sine', 0.25 * v, 40);
    this.tone(1900, 0.35, 'sine', 0.035 * v, 1500);
    this.hiss(0.12, 0.1 * v, 'lowpass', 1500);
  }
  /** A section shattering: a crash of glass, falling pieces tinkling after it. */
  shatter(): void {
    if (!this.limit('shatter')) return;
    this.tone(60, 0.9, 'sawtooth', 0.12, 30);
    this.hiss(1.1, 0.35, 'highpass', 2500, 0.7);
    this.hiss(0.5, 0.25, 'bandpass', 4200, 2);
    for (let i = 0; i < 9; i++) this.tone(1800 + Math.random() * 2600, 0.12 + Math.random() * 0.2, 'sine', 0.05, 1200, 0.15 + i * 0.09 + Math.random() * 0.05);
  }
  /** An enemy zapping the city core: a buzz; and now and then the core's alarm. */
  zap(): void {
    if (this.limit('zap')) this.tone(180, 0.12, 'sawtooth', 0.05, 90);
    if (this.limit('alarm')) { this.tone(880, 0.12, 'square', 0.05); this.tone(660, 0.12, 'square', 0.05, 0, 0.16); }
  }
  /** A broken section sealed again: a rising chime. */
  sealed(): void {
    if (!this.limit('sealed')) return;
    this.tone(523, 0.18, 'sine', 0.08); this.tone(784, 0.3, 'sine', 0.08, 0, 0.12);
  }
  /** Her repair working: a soft rising hum, now and then. */
  repair(share: number): void {
    if (!this.limit('repair')) return;
    this.tone(300 + share * 500, 0.4, 'triangle', 0.035, 340 + share * 520);
  }
  /** THE WAVE BEGINS: a two-note horn. */
  horn(): void {
    if (!this.limit('horn')) return;
    this.tone(220, 0.7, 'sawtooth', 0.07, 230); this.tone(277, 0.7, 'sawtooth', 0.05, 285, 0.05);
    this.tone(330, 0.9, 'sawtooth', 0.05, 335, 0.55);
  }
  /** The wave won: three bright notes up. */
  won(): void {
    if (!this.limit('won')) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.09, 0, i * 0.13));
  }
  /** The core fallen: a long fall of a tone, and a rumble. */
  lost(): void {
    if (!this.limit('lost')) return;
    this.tone(110, 1.6, 'sawtooth', 0.1, 40);
    this.hiss(1.4, 0.3, 'lowpass', 600, 1, 0, 120);
  }

  /** The lance's hum while its beam burns: `heat` 0 (off) .. 1 (full), quieter far off. Kept running, at 0 while off. */
  lance(heat: number, metres: number): void {
    const r = this.ready;
    if (!r) return;
    // (none yet, or it went with a context that is no more: audio/sound.ts `heal`)
    if (!this.hum || this.hum.gain.context !== r.ctx) {
      if (heat <= 0) return;
      const gain = r.ctx.createGain(), low = r.ctx.createOscillator(), high = r.ctx.createOscillator();
      gain.gain.value = 0;
      low.type = 'sawtooth'; low.frequency.value = 96;
      high.type = 'square'; high.frequency.value = 192.7;
      const shape = r.ctx.createBiquadFilter();
      shape.type = 'lowpass'; shape.frequency.value = 900;
      low.connect(shape); high.connect(shape);
      shape.connect(gain).connect(r.out);
      low.start(); high.start();
      this.hum = { gain, low, high };
    }
    const want = heat > 0 ? 0.03 * (0.5 + 0.5 * heat) * this.near(metres) : 0;
    this.hum.gain.gain.setTargetAtTime(want, r.ctx.currentTime, 0.05);
    this.hum.low.frequency.setTargetAtTime(96 + heat * 40, r.ctx.currentTime, 0.1);
  }

  dispose(): void {
    if (this.hum) {
      try { this.hum.low.stop(); this.hum.high.stop(); this.hum.gain.disconnect(); } catch { /* already gone */ }
      this.hum = null;
    }
  }
}
