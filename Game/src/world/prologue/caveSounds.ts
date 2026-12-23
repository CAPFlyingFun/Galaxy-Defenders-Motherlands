// ============================================================================
// caveSounds.ts -- THE PASSAGE'S SOUNDS, made in code (no sound files to download).
//
// Joshua's opening demo, Draft 1, Scene 1: "Black screen. Water drips somewhere in the darkness. A radio crackles."
// Then a faint vibration through the stone, and later again, stronger. And the A.R.C.H. scanner. A BLOCKOUT's sounds:
// each made from the browser's own sound pieces (Web Audio oscillators, a buffer of noise, filters), through the
// game's master volume (audio/sound.ts). Real recordings can replace any of them later.
//
//   DRIPS      now and then, somewhere: a short high "plink" that falls in pitch, with an echo off the rock.
//   RADIO      a crackle of static as a radio line begins and ends, and a soft hiss under it while it is spoken.
//   RUMBLE     the stone vibrating: a deep, slow-rising roar under everything, and grit.
//   SCANNER    the A.R.C.H. scanner's chirps: a start, a sweep while it reads, and a done.
//   CLICK      the flashlight's switch.
//
// 2026-11-28, the chamber (Scenes 2 and 3) and headquarters (Scene 4):
//   HUM        the central structure's low hum, rising in pitch and loudness with its energy (`setHum`).
//   CHIME      a soft tone as each symbol lights; a BUZZ for a wrong pick in the comparison.
//   WARNING    the scanner's alarm: UNKNOWN ENERGY ACTIVITY.
//   GRIND      stone dragging on stone (the barrier coming down, the arch's slab sinking); the SLAM as it lands.
//   STATIC     a broken radio: crackle with the voice cut in and out.
//   PULSE      the low mechanical pulse in the black after the lights go out (`setPulse`).
//   ROOM TONE  headquarters' quiet: air handling and a far-off hum (`setRoomTone`); the COFFEE machine.
//
// While the game is paused the whole sound context is paused with it (audio/sound.ts), so nothing here needs to know.
// ============================================================================

import type { SignalPattern } from '../../story/contracts';
import type { Sound } from '../../audio/sound';

export class CaveSounds {
  private noise: AudioBuffer | null = null;
  /** The echo every drip goes through (a delay feeding back into itself, darkened). */
  private echo: { input: GainNode } | null = null;
  private dripIn = 1.5;
  private hiss: { gain: GainNode; source: AudioBufferSourceNode } | null = null;
  /** The structure's hum while it plays (two low tones and some breath of noise), and its level now. */
  private hum: { gain: GainNode; a: OscillatorNode; b: OscillatorNode; noise: AudioBufferSourceNode } | null = null;
  /** The pulse in the black: on, and seconds to the next beat. */
  private pulseOn = false;
  private pulseIn = 0;
  /** Headquarters' room tone while it plays. */
  private tone: { gain: GainNode; noise: AudioBufferSourceNode; mains: OscillatorNode } | null = null;
  /** The drips are the passage's and the chamber's: none at headquarters. */
  drips = true;

  constructor(private readonly sound: Sound) {}

  /** The sound context and its master, once there is sound (null on a browser without Web Audio). */
  private ready(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.sound.start()) return null;
    const ctx = this.sound.context, out = this.sound.master;
    if (!ctx || !out) return null;
    if (!this.noise) {
      // two seconds of white noise, made once: every hiss, crackle and rumble is cut from it
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (!this.echo) {
      const input = ctx.createGain();
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.19;
      const back = ctx.createGain();
      back.gain.value = 0.42;
      const dark = ctx.createBiquadFilter();
      dark.type = 'lowpass';
      dark.frequency.value = 2400;
      input.connect(delay);
      delay.connect(dark);
      dark.connect(back);
      back.connect(delay);
      dark.connect(out);
      this.echo = { input };
    }
    return { ctx, out };
  }

  /** A burst of noise through a filter, shaped by a quick rise and a fall (all the crackles and grit). */
  private noiseBurst(ctx: AudioContext, to: AudioNode, at: number, seconds: number, level: number, type: BiquadFilterType, frequency: number, q = 1): void {
    if (!this.noise) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + Math.min(0.02, seconds * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter).connect(gain).connect(to);
    source.start(at, Math.random() * 1.5);
    source.stop(at + seconds + 0.05);
  }

  /** Once a frame: the drips, now and then; the pulse's beats. */
  update(dt: number): void {
    if (this.pulseOn) {
      this.pulseIn -= dt;
      if (this.pulseIn <= 0) { this.pulseIn = 1.75; this.pulseBeat(); }
    }
    if (!this.drips) return;
    this.dripIn -= dt;
    if (this.dripIn > 0) return;
    this.dripIn = 1.8 + Math.random() * 4.5;
    this.drip();
  }

  /** A tone from `from` to `to` Hz over `long` seconds, as loud as `level`, starting `when` (the context's time). */
  private tone1(ctx: AudioContext, out: AudioNode, when: number, from: number, to: number, long: number, level: number, type: OscillatorType = 'sine'): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), when + long);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(level, when + Math.min(0.015, long * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, when + long);
    osc.connect(gain).connect(out);
    osc.start(when);
    osc.stop(when + long + 0.02);
  }

  /**
   * THE SIGNAL, once through (story/contracts.ts `THE_SIGNAL`: three pulses, a gap, one), each beat in one of its voices:
   * the scanner's blip, the deep mechanical pulse in the black, the coffee machine's beep, her terminal's.
   */
  signal(pattern: SignalPattern, voice: 'scanner' | 'deep' | 'coffee' | 'terminal'): void {
    const r = this.ready();
    if (!r) return;
    const [from, to, long, level] = voice === 'deep' ? [58, 40, 0.34, 0.5] : voice === 'coffee' ? [1900, 1900, 0.1, 0.05] : voice === 'terminal' ? [660, 660, 0.12, 0.05] : [980, 940, 0.12, 0.08];
    pattern.beats.forEach((on, k) => { if (on) this.tone1(r.ctx, r.out, r.ctx.currentTime + 0.02 + k * pattern.beat, from, to, long, level); });
  }

  /** THE STRUCTURE'S HUM at `level` (0 off .. 1 full): low, and higher and louder as it rises. */
  setHum(level: number): void {
    const r = this.ready();
    if (!r || !this.noise) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.02;
    if (!this.hum && level > 0) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const a = ctx.createOscillator(); a.type = 'sine'; a.frequency.value = 52;
      const b = ctx.createOscillator(); b.type = 'triangle'; b.frequency.value = 104.6;
      const bGain = ctx.createGain(); bGain.gain.value = 0.35;
      const noise = ctx.createBufferSource(); noise.buffer = this.noise; noise.loop = true;
      const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 220; band.Q.value = 3;
      const nGain = ctx.createGain(); nGain.gain.value = 0.4;
      a.connect(gain); b.connect(bGain).connect(gain); noise.connect(band).connect(nGain).connect(gain);
      gain.connect(out);
      a.start(at); b.start(at); noise.start(at);
      this.hum = { gain, a, b, noise };
    }
    if (!this.hum) return;
    const h = this.hum;
    h.gain.gain.cancelScheduledValues(at);
    h.gain.gain.setTargetAtTime(0.11 * level, at, 0.4);
    h.a.frequency.setTargetAtTime(48 + 30 * level, at, 0.6);
    h.b.frequency.setTargetAtTime(97 + 75 * level, at, 0.6);
    if (level <= 0) {
      const stopAt = at + 1.5;
      h.a.stop(stopAt); h.b.stop(stopAt); h.noise.stop(stopAt);
      this.hum = null;
    }
  }

  /** A soft tone as a symbol lights (`k` from 0 up: each a step higher). */
  chime(k: number): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    const f = 392 * Math.pow(2, ((k * 2) % 12) / 12) * (k >= 6 ? 2 : 1);
    this.tone1(ctx, out, at, f, f * 0.998, 1.1, 0.035);
    this.tone1(ctx, out, at, f * 2.01, f * 2.0, 0.5, 0.012);
  }

  /** A wrong pick: a short low buzz. */
  buzz(): void {
    const r = this.ready();
    if (!r) return;
    this.tone1(r.ctx, r.out, r.ctx.currentTime + 0.01, 150, 120, 0.18, 0.03, 'sawtooth');
  }

  /** The scanner's alarm: three falling beeps, twice. */
  warning(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    for (let k = 0; k < 6; k++) this.tone1(ctx, out, at + k * 0.19 + (k >= 3 ? 0.35 : 0), k % 3 === 0 ? 1175 : k % 3 === 1 ? 988 : 784, k % 3 === 0 ? 1170 : 980, 0.14, 0.05, 'square');
  }

  /** Stone dragging on stone for `seconds`, as loud as `strength` (0..1): the barrier, the arch's slab. */
  grind(seconds: number, strength: number): void {
    const r = this.ready();
    if (!r || !this.noise) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    const source = ctx.createBufferSource(); source.buffer = this.noise; source.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 380; band.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.3 * strength, at + 0.25);
    gain.gain.setValueAtTime(0.3 * strength, at + seconds - 0.3);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    // (its roughness: the loudness shaken by a slow, uneven wobble)
    const wobble = ctx.createOscillator(); wobble.frequency.value = 7.3;
    const depth = ctx.createGain(); depth.gain.value = 0.12 * strength;
    wobble.connect(depth).connect(gain.gain);
    source.connect(band).connect(gain).connect(out);
    source.start(at, Math.random()); wobble.start(at);
    source.stop(at + seconds + 0.05); wobble.stop(at + seconds + 0.05);
    this.rumble(seconds, 0.35 * strength);
  }

  /** A heavy stone landing: a deep thud and a burst of grit. */
  slam(strength = 1): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    this.tone1(ctx, out, at, 85, 32, 0.9, 0.5 * strength);
    this.noiseBurst(ctx, out, at, 0.5, 0.35 * strength, 'lowpass', 500);
    this.noiseBurst(ctx, out, at + 0.05, 0.25, 0.08 * strength, 'highpass', 2500);
  }

  /** A broken radio for `seconds`: crackle, cut in and out (the voice under it is a subtitle). */
  brokenRadio(seconds: number): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    let t = 0;
    while (t < seconds) {
      const long = 0.05 + Math.random() * 0.25;
      this.noiseBurst(ctx, out, at + t, long, 0.05 + Math.random() * 0.09, 'bandpass', 1800 + Math.random() * 1800, 0.7);
      t += long + Math.random() * 0.12;
    }
  }

  /** THE PULSE in the black (Scene 3's end): a low mechanical beat every 1.75 s while on. */
  setPulse(on: boolean): void { this.pulseOn = on; if (on) this.pulseIn = 0.4; }

  private pulseBeat(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    this.tone1(ctx, out, at, 58, 38, 1.1, 0.32);
    this.tone1(ctx, out, at + 0.02, 116, 110, 0.5, 0.05, 'triangle');
    this.noiseBurst(ctx, out, at, 0.18, 0.05, 'lowpass', 300);
    this.tone1(ctx, out, at + 0.3, 233, 231, 0.6, 0.008);
  }

  /** HEADQUARTERS' ROOM TONE, `level` 0 (off) .. 1: the air handling and the building's faint mains hum. */
  setRoomTone(level: number): void {
    const r = this.ready();
    if (!r || !this.noise) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.02;
    if (!this.tone && level > 0) {
      const gain = ctx.createGain(); gain.gain.value = 0;
      const noise = ctx.createBufferSource(); noise.buffer = this.noise; noise.loop = true;
      const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 520;
      const mains = ctx.createOscillator(); mains.frequency.value = 60;
      const mGain = ctx.createGain(); mGain.gain.value = 0.06;
      noise.connect(low).connect(gain); mains.connect(mGain).connect(gain);
      gain.connect(out);
      noise.start(at); mains.start(at);
      this.tone = { gain, noise, mains };
    }
    if (!this.tone) return;
    this.tone.gain.gain.setTargetAtTime(0.05 * level, at, 0.8);
  }

  /** The coffee machine: a whirr, then gurgles. */
  coffee(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    this.tone1(ctx, out, at, 180, 175, 1.6, 0.025, 'sawtooth');
    for (let k = 0; k < 9; k++) this.noiseBurst(ctx, out, at + 1.2 + k * 0.17 + Math.random() * 0.08, 0.09, 0.05, 'bandpass', 500 + Math.random() * 500, 4);
  }

  /** One drip: a little "plink" falling in pitch, quiet, into the echo. */
  drip(): void {
    const r = this.ready();
    if (!r || !this.echo) return;
    const { ctx } = r;
    const at = ctx.currentTime + 0.01;
    const tone = ctx.createOscillator();
    tone.type = 'sine';
    const high = 1400 + Math.random() * 900;
    tone.frequency.setValueAtTime(high, at);
    tone.frequency.exponentialRampToValueAtTime(high * 0.45, at + 0.07);
    const gain = ctx.createGain();
    const level = 0.05 + Math.random() * 0.06;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
    tone.connect(gain).connect(this.echo.input);
    tone.start(at);
    tone.stop(at + 0.13);
  }

  /** A radio line begins: a crackle, then a soft hiss under the voice until `radioOff`. */
  radioOn(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    this.noiseBurst(ctx, out, at, 0.16, 0.16, 'bandpass', 2600, 0.8);
    this.noiseBurst(ctx, out, at + 0.08, 0.07, 0.1, 'highpass', 4000);
    if (!this.hiss && this.noise) {
      const source = ctx.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 3200;
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.022, at + 0.15);
      source.connect(filter).connect(gain).connect(out);
      source.start(at);
      this.hiss = { gain, source };
    }
  }

  /** The radio line is over: the hiss stops with a short crackle. */
  radioOff(): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    this.noiseBurst(ctx, out, at, 0.09, 0.1, 'bandpass', 2200, 0.8);
    if (this.hiss) {
      const { gain, source } = this.hiss;
      gain.gain.cancelScheduledValues(at);
      gain.gain.setValueAtTime(gain.gain.value, at);
      gain.gain.linearRampToValueAtTime(0, at + 0.08);
      source.stop(at + 0.1);
      this.hiss = null;
    }
  }

  /** The stone vibrating: a deep roar rising and falling over `seconds`, as loud as `strength` (0..1), with grit. */
  rumble(seconds: number, strength: number): void {
    const r = this.ready();
    if (!r || !this.noise) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    // the roar: low noise, and a very low hum under it
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 90;
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 34;
    const gain = ctx.createGain();
    const level = 0.55 * strength;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + seconds * 0.35);
    gain.gain.linearRampToValueAtTime(level * 0.7, at + seconds * 0.7);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    const humGain = ctx.createGain();
    humGain.gain.value = 0.6;
    source.connect(low).connect(gain);
    hum.connect(humGain).connect(gain);
    gain.connect(out);
    source.start(at, Math.random());
    hum.start(at);
    source.stop(at + seconds + 0.1);
    hum.stop(at + seconds + 0.1);
    // grit falling from the roof, here and there through it
    for (let k = 0; k < Math.round(3 + strength * 6); k++) {
      this.noiseBurst(ctx, out, at + Math.random() * seconds * 0.9, 0.06 + Math.random() * 0.12, 0.035 * strength, 'highpass', 2500 + Math.random() * 3000);
    }
  }

  /** The A.R.C.H. scanner: 'start' (two chirps up), 'sweep' (a soft rising tone over `seconds`), 'done' (a chime). */
  scanner(kind: 'start' | 'sweep' | 'done', seconds = 2): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const at = ctx.currentTime + 0.01;
    const blip = (when: number, from: number, to: number, long: number, level: number, type: OscillatorType = 'sine'): void => {
      const tone = ctx.createOscillator();
      tone.type = type;
      tone.frequency.setValueAtTime(from, when);
      tone.frequency.exponentialRampToValueAtTime(to, when + long);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(level, when + 0.01);
      gain.gain.setValueAtTime(level, when + long * 0.7);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + long);
      tone.connect(gain).connect(out);
      tone.start(when);
      tone.stop(when + long + 0.02);
    };
    if (kind === 'start') { blip(at, 880, 1320, 0.07, 0.06); blip(at + 0.09, 1320, 1760, 0.07, 0.06); }
    else if (kind === 'sweep') blip(at, 320, 900, seconds, 0.025, 'triangle');
    else { blip(at, 1568, 1568, 0.12, 0.05); blip(at + 0.13, 2093, 2093, 0.22, 0.05); }
  }

  /** The flashlight's switch: a tiny click. */
  click(): void {
    const r = this.ready();
    if (!r) return;
    this.noiseBurst(r.ctx, r.out, r.ctx.currentTime + 0.005, 0.03, 0.12, 'highpass', 3000);
  }

  dispose(): void {
    if (this.hiss) { try { this.hiss.source.stop(); } catch { /* already stopped */ } this.hiss = null; }
    if (this.hum) { try { this.hum.a.stop(); this.hum.b.stop(); this.hum.noise.stop(); } catch { /* already stopped */ } this.hum = null; }
    if (this.tone) { try { this.tone.noise.stop(); this.tone.mains.stop(); } catch { /* already stopped */ } this.tone = null; }
    this.pulseOn = false;
  }
}
