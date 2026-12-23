// ============================================================================
// caveSounds.ts -- WHAT IS HEARD IN THE STORY'S PLACES, made in code (no sound files to download).
//
// Joshua's opening demo: "Black screen. Water drips somewhere in the darkness. A radio crackles." A tremor through the
// stone; the A.R.C.H. scanner; the chamber waking; the slab, the block, the slam; the ledge's enormous dark; a low pulse in
// the black; and the next morning, an office. Each is made from the browser's own sound pieces (tones, noise, filters).
//
//   WHERE HE IS    `setPlace` ('passage', 'chamber', 'ledge', 'office'): its air and its echo (story/cinema/ambience.ts); drips;
//                  `setHum`: the structure, rising with its energy; `setRoomTone`: the office.
//   STONE          `rumble` a tremor, `grit`, `grind` stone on stone, `impact` a block landing, `slam` the barrier,
//                  `archOpen` the slab sinking and the air of what is behind it.
//   HIS THINGS     `scanner`, `warning`, `click`, `torchFall`, `radioOn` / `radioOff`, `brokenRadio`, `chime`, `buzz`.
//   THE SIGNAL     `signal(pattern, voice)`: three pulses, a gap, one, in one of its four voices; `setPulse`: the deep one,
//                  again and again, in the black. THE SAME SIGNAL EACH TIME: the same beats, each pulse in the middle of its
//                  beat, and the same note (an A) in four octaves, whatever it is played on: a deep blow, her terminal, the
//                  scanner, the coffee machine. Whatever is drawn to it is told as it begins (story/cinema/signalBeat.ts).
//   THE LIGHTS     `lightsOut`: row after row of them going, nearer each time. `coffee`.
//
// Everything goes through the story's desk (story/cinema/soundKit.ts): it steps back while somebody speaks, it has a body
// that a phone's own speaker can play, and it never comes out broken however much happens at once. While the game is paused
// the whole sound context is paused with it (audio/sound.ts), so nothing here needs to know.
// ============================================================================

import type { SignalPattern } from '../../story/contracts';
import { THE_SIGNAL } from '../../story/contracts';
import { Ambience } from '../../story/cinema/ambience';
import { pulseAt, signalBeat } from '../../story/cinema/signalBeat';
import { Desk, type RoomName, type SoundSource } from '../../story/cinema/soundKit';

export type SignalVoice = 'scanner' | 'deep' | 'coffee' | 'terminal';
const between = (a: number, b: number): number => a + Math.random() * (b - a);

export class CaveSounds {
  private made: Desk | null = null;
  private readonly places = new Ambience(() => this.desk);
  private hiss: (() => void) | null = null;
  /** The pulse in the black: on, and seconds until it comes round. */
  private pulseOn = false;
  private pulseIn = 0;
  /** Somebody has said which place this is (`setPlace`): it is no longer guessed from the sounds asked for. */
  private told = false;
  /** Called once a frame (the voices follow who speaks: story/cinema/voices.ts). */
  readonly each = new Set<() => void>();

  constructor(private readonly sound: SoundSource) {}

  /** The desk, once there is sound (null on a browser without Web Audio). */
  get desk(): Desk | null {
    if (!this.sound.start() || !this.sound.context || !this.sound.master) return null;
    if (this.made?.ctx !== this.sound.context) this.made = new Desk(this.sound.context, this.sound.master);
    return this.made;
  }

  // ---- WHERE HE IS --------------------------------------------------------------------------------------------------------------

  /** The place he is in now: its air and its echo, the one before fading into it over `seconds`. */
  setPlace(place: RoomName, seconds = 2.2): void { this.told = true; this.places.set(place, seconds); }

  /** Water drips here (none at headquarters). */
  get drips(): boolean { return this.places.drips; }
  set drips(on: boolean) { this.places.drips = on; }
  /** One drip. */
  drip(): void { this.places.drip(); }

  /** THE STRUCTURE'S HUM at `level` (0 off .. 1 full): low, and higher, louder and quicker as it rises. */
  setHum(level: number): void {
    if (!this.told && level > 0 && this.places.now !== 'chamber') this.places.set('chamber');
    this.places.setEnergy(level);
  }

  /** HEADQUARTERS' ROOM TONE, `level` 0 (off) .. 1. */
  setRoomTone(level: number): void {
    if (!this.told && level > 0) this.places.set('office');
    this.places.setTone(level);
  }

  /** Once a frame: what happens now and then in a place; the pulse coming round. */
  update(dt: number): void {
    // (until it is told otherwise, he is in the passage: the demo begins there)
    if (this.places.now === 'none' && this.places.drips && !this.told) this.places.set('passage', 1.2);
    this.places.update(dt);
    for (const act of this.each) act();
    if (this.pulseOn && (this.pulseIn -= dt) <= 0) {
      this.pulseIn += THE_SIGNAL.beats.length * THE_SIGNAL.beat + THE_SIGNAL.rest;
      this.signal(THE_SIGNAL, 'deep');
    }
  }

  // ---- THE SIGNAL ------------------------------------------------------------------------------------------------------------------

  /** THE SIGNAL, once through (contracts.ts `THE_SIGNAL`), in one of its voices. */
  signal(pattern: SignalPattern, voice: SignalVoice): void {
    signalBeat.begin(pattern);
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.01, o = voice === 'deep' ? d.out({ room: 0.5 }) : voice === 'coffee' ? d.out({ room: 0.35, pan: 0.3 }) : d.out({ to: d.device, room: 0.12 });
    // (a small speaker's own sound, for the two small machines)
    const small = voice === 'coffee' ? d.filter('bandpass', 2300, 0.6, o) : voice === 'scanner' ? d.filter('highpass', 520, 0.6, o) : o;
    pattern.beats.forEach((on, k) => {
      if (!on) return;
      const t = at + pulseAt(pattern, k);
      if (voice === 'deep') {
        // the blow, the note it leaves hanging, and the breath it pushes in front of it
        d.deep(o, t, 88, 55, 0.62, 0.46, 0.4);
        d.tone(o, t, 220, 220, 0.95, 0.12, 'triangle', 0.012);
        d.tone(o, t, 440, 440, 0.5, 0.035, 'sine', 0.012);
        d.tone(o, t, 331, 329, 0.8, 0.03, 'sine', 0.02);
        d.burst(o, t, 0.4, 0.2, 'lowpass', 240, 0.6, 0.02, d.brown);
      } else if (voice === 'terminal') {
        d.tone(small, t, 440, 440, 0.34, 0.1, 'sine', 0.008);
        d.tone(small, t, 880, 880, 0.2, 0.042, 'sine', 0.005);
        d.tone(small, t, 1320, 1320, 0.1, 0.008, 'sine', 0.004);
      } else if (voice === 'scanner') {
        d.tone(small, t, 880, 880, 0.24, 0.13, 'triangle', 0.004);
        d.tone(small, t, 1760, 1760, 0.15, 0.034, 'sine', 0.004);
        d.burst(small, t, 0.05, 0.02, 'bandpass', 3500, 2);
      } else {
        // (a machine's beeper: on, held, off)
        d.tone(small, t, 1760, 1760, 0.18, 0.12, 'square', 0.003);
      }
    });
  }

  /** THE PULSE in the black: the signal's deep voice, coming round again and again while on. */
  setPulse(on: boolean): void {
    this.pulseOn = on;
    signalBeat.repeating = on;
    if (on) this.pulseIn = 0.4;
  }

  // ---- STONE ------------------------------------------------------------------------------------------------------------------------

  /** The stone vibrating: a deep roar rising and falling over `seconds`, as loud as `strength` (0..1), with grit. */
  rumble(seconds: number, strength: number): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.01, end = at + seconds + 0.1, o = d.out({ room: 0.45 }), g = d.gain(0, o);
    // its roar, from under hearing to the rattle a phone can play; uneven, as something heavy moving is
    const shape = (p: AudioParam, level: number): void => {
      const n = Math.max(8, Math.round(seconds * 14)), curve = new Float32Array(n);
      for (let k = 0; k < n; k++) { const u = k / (n - 1); curve[k] = level * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.8) * (0.72 + 0.28 * Math.random()); }
      curve[0] = curve[n - 1] = 0;
      p.setValueCurveAtTime(curve, at, seconds);
    };
    shape(g.gain, 0.9 * strength);
    d.run(d.brown, d.filter('lowpass', 95, 0.8, d.gain(0.75, g)), at, end);
    d.run(d.brown, d.filter('bandpass', 190, 0.8, d.gain(1.25, g)), at, end, 1.3);
    d.run(d.white, d.filter('bandpass', 340, 1, d.gain(0.13, g)), at, end);
    d.osc('sine', 38, d.gain(0.24, g), at, end);
    this.grit(seconds, strength);
  }

  /** Grit and small stones coming down for `seconds`. */
  grit(seconds: number, strength = 0.5): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.05, falls = Math.round(seconds * (2 + strength * 7));
    for (let k = 0; k < falls; k++) {
      const t = at + Math.random() * seconds, o = d.out({ pan: between(-0.9, 0.9), room: 0.5 });
      if (Math.random() < 0.6) d.burst(o, t, between(0.08, 0.34), 0.05 * strength * between(0.4, 1), 'highpass', between(2400, 5200), 0.5, 0.03);
      else {
        // a pebble: a tick, and a smaller one as it bounces
        const hz = between(1100, 2900), loud = 0.09 * strength * between(0.4, 1);
        d.burst(o, t, 0.025, loud, 'bandpass', hz, 5, 0.001); d.burst(o, t + between(0.07, 0.15), 0.02, loud * 0.5, 'bandpass', hz * 1.1, 5, 0.001);
      }
    }
  }

  /** Stone dragging on stone for `seconds`, as loud as `strength` (0..1): the barrier, a slab. It catches and gives. */
  grind(seconds: number, strength: number): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.01, end = at + seconds + 0.05, o = d.out({ room: 0.4 }), g = d.gain(0, o);
    const n = Math.max(10, Math.round(seconds * 22)), curve = new Float32Array(n);
    let held = 0.6;
    for (let k = 0; k < n; k++) {
      if (Math.random() < 0.34) held = between(0.32, 1);
      const u = k / (n - 1);
      curve[k] = 0.62 * strength * (held + between(-0.14, 0.14)) * Math.min(1, u * 9, (1 - u) * 9);
    }
    curve[0] = curve[n - 1] = 0;
    g.gain.setValueCurveAtTime(curve, at, seconds);
    d.run(d.white, d.filter('bandpass', 360, 0.9, d.gain(0.55, g)), at, end);
    d.run(d.brown, d.filter('bandpass', 165, 1, d.gain(1.3, g)), at, end);
    d.run(d.white, d.filter('bandpass', 1500, 1.8, d.gain(0.11, g)), at, end, 0.8);
    this.rumble(seconds, 0.22 * strength);
  }

  /** A heavy block landing near: a blow, its crack, and what breaks off it. */
  impact(strength = 0.7): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.005, o = d.out({ room: 0.55 });
    d.deep(o, at, 128, 46, 0.55, 0.62 * strength, 0.6);
    d.burst(o, at, 0.16, 0.42 * strength, 'bandpass', 720, 0.7, 0.001);
    d.burst(o, at + 0.004, 0.05, 0.2 * strength, 'highpass', 2600, 0.7, 0.001);
    d.burst(o, at + 0.03, 0.7, 0.32 * strength, 'lowpass', 340, 0.6, 0.02, d.brown);
    this.grit(1.3, strength);
  }

  /** The barrier down: the heaviest thing in the demo. Then only what it shook loose. */
  slam(strength = 1): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.005, o = d.out({ room: 0.8 });
    d.deep(o, at, 112, 33, 1.5, 0.75 * strength, 0.8);
    d.deep(o, at + 0.045, 71, 36, 1.0, 0.4 * strength, 0.3);
    d.burst(o, at, 0.34, 0.85 * strength, 'bandpass', 560, 0.6, 0.001);
    d.burst(o, at, 0.08, 0.3 * strength, 'highpass', 1900, 0.7, 0.001);
    d.burst(o, at + 0.02, 1.7, 0.55 * strength, 'lowpass', 300, 0.6, 0.03, d.brown);
    d.burst(o, at + 0.1, 1.9, 0.05 * strength, 'highpass', 2800, 0.5, 0.25);
    this.grit(3.2, 0.8 * strength);
  }

  /** The arch: its slab sinking for `seconds`, the breath of the space behind it, and the slab home. */
  archOpen(seconds = 6.6): void {
    const d = this.desk;
    if (!d) return;
    this.grind(seconds, 0.95);
    const at = d.now + seconds * 0.16, o = d.out({ room: 0.9 }), g = d.gain(0, o), f = d.filter('bandpass', 180, 0.8, g);
    f.frequency.setValueAtTime(180, at); f.frequency.linearRampToValueAtTime(520, at + seconds * 0.5); f.frequency.linearRampToValueAtTime(240, at + seconds);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.16, at + seconds * 0.5); g.gain.linearRampToValueAtTime(0, at + seconds + 1.2);
    d.run(d.white, f, at, at + seconds + 1.3);
    d.deep(d.out({ room: 0.8 }), d.now + seconds - 0.1, 78, 40, 1.0, 0.5, 0.5);
  }

  // ---- THE LIGHTS ----------------------------------------------------------------------------------------------------------------------

  /** ROWS OF LIGHTS GOING OUT over `seconds`, the first far off, each one nearer, the last on top of him. */
  lightsOut(seconds: number, rows = 7): void {
    const d = this.desk;
    if (!d) return;
    for (let k = 0; k < rows; k++) {
      const u = rows > 1 ? k / (rows - 1) : 1, at = d.now + 0.02 + seconds * (1 - Math.pow(1 - u * 0.96, 0.72)), near = 0.12 + 0.88 * u * u;
      const o = d.out({ room: 1 - 0.5 * u, pan: (k % 2 ? 1 : -1) * 0.5 * (1 - u) }), dull = d.filter('lowpass', 420 + 3800 * u * u, 0.5, o);
      d.deep(dull, at, 118 - 30 * u, 52, 0.5 + 0.3 * u, 0.42 * near, 0.7);
      d.burst(dull, at, 0.03, 0.3 * near, 'bandpass', 1900, 1.4, 0.001);
      d.tone(dull, at + 0.012, 242, 236, 0.5, 0.03 * near, 'triangle');
    }
  }

  // ---- HIS THINGS ------------------------------------------------------------------------------------------------------------------------

  /** The A.R.C.H. scanner: 'start' (two chirps up), 'sweep' (a soft rising tone over `seconds`), 'done' (a chime). */
  scanner(kind: 'start' | 'sweep' | 'done', seconds = 2): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.01, o = d.out({ to: d.device, room: 0.14 });
    if (kind === 'start') { d.tone(o, at, 880, 1320, 0.09, 0.075, 'triangle'); d.tone(o, at + 0.09, 1320, 1760, 0.12, 0.075, 'triangle'); return; }
    if (kind === 'done') { d.tone(o, at, 1318.5, 1318.5, 0.2, 0.06); d.tone(o, at + 0.12, 1760, 1760, 0.42, 0.06); d.tone(o, at + 0.12, 3520, 3520, 0.2, 0.012); return; }
    // the sweep: a thin tone rising under a flutter, as the light passes over the stone
    const g = d.gain(0, o), v = d.osc('triangle', 330, g, at, at + seconds + 0.05);
    v.frequency.setValueAtTime(330, at); v.frequency.exponentialRampToValueAtTime(880, at + seconds);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.022, at + 0.12); g.gain.setValueAtTime(0.022, at + seconds - 0.12); g.gain.linearRampToValueAtTime(0, at + seconds);
    const flutter = d.osc('square', 13, d.gain(0.009, g.gain), at, at + seconds);
    flutter.frequency.setValueAtTime(13, at); flutter.frequency.linearRampToValueAtTime(22, at + seconds);
  }

  /** The scanner's alarm: three falling beeps, twice. */
  warning(): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.01, o = d.filter('lowpass', 3600, 0.5, d.out({ to: d.device, room: 0.2 }));
    for (let k = 0; k < 6; k++) { const hz = [1174.7, 987.8, 784][k % 3]; d.tone(o, at + k * 0.17 + (k >= 3 ? 0.34 : 0), hz, hz * 0.99, 0.17, 0.05, 'square'); }
  }

  /** The flashlight's switch: two tiny clicks, in and home. */
  click(): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.005, o = d.out({ to: d.device, room: 0.25 });
    d.burst(o, at, 0.014, 0.2, 'bandpass', 3100, 1.6, 0.0008); d.burst(o, at + 0.045, 0.018, 0.13, 'bandpass', 2200, 1.8, 0.0008);
  }

  /** THE TORCH FALLING, bouncing, and rolling to a stop over `seconds`. */
  torchFall(seconds = 1.4): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.01, o = d.out({ room: 0.5 });
    const hit = (t: number, loud: number): void => {
      for (const [hz, long] of [[1870, 0.13], [2790, 0.09], [4210, 0.06], [940, 0.07]]) d.tone(o, t, hz * between(0.985, 1.015), hz, long, 0.075 * loud, 'sine', 0.001);
      d.burst(o, t, 0.03, 0.36 * loud, 'bandpass', 1500, 1, 0.0008);
      d.tone(o, t, 210, 130, 0.06, 0.12 * loud);
    };
    hit(at, 1); hit(at + 0.27, 0.55); hit(at + 0.42, 0.32); hit(at + 0.51, 0.18);
    // rolling: a tick each time its switch comes round, slower and slower
    const from = 0.62, left = Math.max(0.3, seconds - from), TICKS = 13;
    for (let k = 0; k <= TICKS; k++) d.burst(o, at + from + left * (1 - Math.sqrt(1 - k / TICKS)), 0.03, 0.09 * (1 - 0.55 * (k / TICKS)), 'bandpass', 900 + 60 * (k % 3), 2.4, 0.002);
    const g = d.gain(0, o);
    d.run(d.white, d.filter('bandpass', 640, 1.4, g), at + from, at + seconds + 0.1);
    g.gain.setValueAtTime(0, at + from); g.gain.linearRampToValueAtTime(0.03, at + from + 0.08); g.gain.linearRampToValueAtTime(0, at + from + left);
  }

  /** A soft tone as a symbol lights (`k` from 0 up: each a step higher). */
  chime(k: number): void {
    const d = this.desk;
    if (!d) return;
    // (five notes and round again, higher: whatever is lit next to whatever, they agree)
    const step = [0, 2, 5, 7, 9][k % 5] + 12 * Math.floor(k / 5), at = d.now + 0.01, hz = 293.7 * Math.pow(2, step / 12), o = d.out({ room: 0.85, pan: between(-0.6, 0.6) });
    d.tone(o, at, hz, hz, 1.5, 0.04, 'sine', 0.012); d.tone(o, at, hz * 2.756, hz * 2.756, 0.55, 0.011, 'sine', 0.004); d.tone(o, at, hz * 5.4, hz * 5.4, 0.2, 0.004, 'sine', 0.002);
  }

  /** A wrong pick: a short low buzz. */
  buzz(): void {
    const d = this.desk;
    if (!d) return;
    const o = d.filter('lowpass', 1400, 0.7, d.out({ to: d.device, room: 0.1 }));
    d.tone(o, d.now + 0.01, 196, 185, 0.12, 0.05, 'sawtooth'); d.tone(o, d.now + 0.13, 165, 156, 0.2, 0.05, 'sawtooth');
  }

  // ---- THE RADIO ----------------------------------------------------------------------------------------------------------------------------

  /** A radio line begins: the squelch opens, then a soft hiss under the voice until `radioOff`. */
  radioOn(): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.005, o = d.out({ to: d.device, room: 0.12 });
    d.burst(o, at, 0.02, 0.16, 'bandpass', 1500, 1.2, 0.0008);
    d.burst(o, at + 0.02, 0.15, 0.13, 'bandpass', 2700, 0.8, 0.004);
    if (this.hiss) return;
    const g = d.gain(0, o), run = d.run(d.white, d.filter('bandpass', 2900, 0.7, g), at);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.017, at + 0.18);
    this.hiss = () => { const t = d.now; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.02); run.stop(t + 0.15); };
  }

  /** The radio line is over: the squelch shuts. */
  radioOff(): void {
    const d = this.desk;
    this.hiss?.();
    this.hiss = null;
    if (!d) return;
    const at = d.now + 0.005, o = d.out({ to: d.device, room: 0.12 });
    d.burst(o, at, 0.1, 0.12, 'bandpass', 2300, 0.8, 0.002); d.burst(o, at + 0.1, 0.016, 0.1, 'bandpass', 1300, 1.4, 0.0008);
  }

  /** A broken radio for `seconds`: static, cut in and out. */
  brokenRadio(seconds: number): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.01, o = d.out({ to: d.device, room: 0.12 });
    for (let t = 0; t < seconds;) {
      const long = between(0.04, 0.3);
      d.burst(o, at + t, long, between(0.04, 0.12), 'bandpass', between(1500, 3600), 0.8, 0.002);
      if (Math.random() < 0.18) d.tone(o, at + t, between(700, 2400), between(500, 2800), long, 0.012, 'sine');
      t += long * 0.8 + Math.random() * 0.12;
    }
  }

  /** The coffee machine: a pump, then it runs into the cup. */
  coffee(): void {
    const d = this.desk;
    if (!d) return;
    const at = d.now + 0.01, o = d.out({ room: 0.3, pan: 0.3 }), g = d.gain(0, d.filter('lowpass', 900, 0.6, o));
    d.osc('sawtooth', 100, g, at, at + 2.2); d.run(d.white, d.filter('bandpass', 700, 0.8, d.gain(0.6, g)), at, at + 2.2);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.055, at + 0.15); g.gain.setValueAtTime(0.055, at + 1.7); g.gain.linearRampToValueAtTime(0, at + 2.1);
    for (let k = 0; k < 26; k++) d.tone(o, at + 0.9 + k * 0.065 + Math.random() * 0.05, between(380, 640) + k * 9, between(520, 900) + k * 9, 0.05, 0.03 * (1 - k / 34), 'sine', 0.008);
  }

  dispose(): void {
    this.hiss?.();
    this.hiss = null;
    this.setPulse(false);
    this.each.clear();
    if (this.made) this.places.dispose();
  }
}
