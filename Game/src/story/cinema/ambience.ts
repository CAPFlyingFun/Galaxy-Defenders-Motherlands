// ============================================================================
// ambience.ts -- WHAT A PLACE SOUNDS LIKE WHEN NOTHING HAPPENS IN IT, in layers, made in code.
//
//   PASSAGE   close, dead air; water dripping somewhere; now and then the rock settles.
//   CHAMBER   a wide, held breath; and THE STRUCTURE, which rises with its energy (`setEnergy`): a low hum of two tones that
//             beat against each other, slow and then quicker, and over it, as it wakes, a glassy shimmer.
//   LEDGE     an enormous space: wind that comes and goes from both sides, the deep air of it, and, far off, stone or metal
//             giving a long groan.
//   OFFICE    a morning: the air handling, the mains, birds outside the windows.
//
// One place at a time, one fading into the next (`set`). A layer that is not heard is not running.
// ============================================================================
import type { Desk, RoomName } from './soundKit';

interface Layer { readonly level: GainNode; readonly stops: (() => void)[] }
const between = (a: number, b: number): number => a + Math.random() * (b - a);

export class Ambience {
  private place: RoomName = 'none';
  private layer: Layer | null = null;
  private structure: { level: GainNode; shimmer: GainNode; low: OscillatorNode; beat: OscillatorNode; high: OscillatorNode; swell: OscillatorNode; depth: GainNode; stops: (() => void)[] } | null = null;
  private energy = 0;
  /** The desk its layers run on: another one, and they are begun again there (audio/sound.ts made a new context). */
  private on: Desk | null = null;
  /** Water drips here (the passage and the chamber). */
  drips = true;
  /** The office's room tone, 0 .. 1. */
  tone = 1;
  private next = { drip: 1.5, settle: 9, far: 4, bird: 2 };

  constructor(private readonly desk: () => Desk | null) {}

  get now(): RoomName { return this.place; }

  set(place: RoomName, seconds = 2): void {
    if (place === this.place) return;
    const d = this.desk();
    if (!d) return;
    this.on = d;
    this.place = place;
    d.setRoom(place, seconds);
    if (this.layer) this.end(d, this.layer.level, this.layer.stops, seconds);
    this.layer = place === 'none' ? null : this.begin(d, place, seconds);
  }

  private end(d: Desk, level: GainNode, stops: (() => void)[], seconds: number): void {
    level.gain.cancelScheduledValues(d.now);
    level.gain.setTargetAtTime(0, d.now, seconds / 4);
    for (const stop of stops) stop();
    stops.length = 0;
  }

  /** The layers that run all the time in a place. */
  private begin(d: Desk, place: Exclude<RoomName, 'none'>, seconds: number): Layer {
    const at = d.now, level = d.gain(0, d.world), stops: (() => void)[] = [];
    // (a source left running until the place has faded away)
    const until = (s: AudioScheduledSourceNode): void => { stops.push(() => s.stop(d.now + 4)); };
    /** Noise through a filter, on one side, its loudness moved slowly up and down. */
    const air = (buffer: AudioBuffer, type: BiquadFilterType, hz: number, q: number, loud: number, pan: number, every: number, deep: number): void => {
      const o = d.out({ to: level, room: 0, pan }), g = d.gain(loud, o), f = d.filter(type, hz, q, g);
      until(d.run(buffer, f, at));
      const move = d.gain(loud * deep, g.gain);
      until(d.osc('sine', 1 / every, move, at));
      const sway = d.gain(hz * 0.25, f.frequency);
      until(d.osc('sine', 1 / (every * 1.37), sway, at));
    };
    if (place === 'passage') {
      air(d.brown, 'lowpass', 190, 0.5, 0.075, -0.3, 11, 0.3);
      air(d.white, 'bandpass', 520, 0.6, 0.006, 0.4, 17, 0.5);
    } else if (place === 'chamber') {
      air(d.brown, 'lowpass', 260, 0.5, 0.09, -0.5, 13, 0.35);
      air(d.white, 'bandpass', 420, 0.8, 0.009, 0.5, 9, 0.5);
    } else if (place === 'ledge') {
      air(d.brown, 'lowpass', 150, 0.6, 0.15, 0, 19, 0.35);
      air(d.white, 'bandpass', 330, 1.6, 0.05, -0.75, 7.3, 0.75);
      air(d.white, 'bandpass', 270, 1.4, 0.05, 0.75, 9.1, 0.75);
      air(d.white, 'bandpass', 900, 2.2, 0.007, 0.2, 5.7, 0.9);
    } else {
      air(d.white, 'lowpass', 560, 0.4, 0.024, -0.2, 23, 0.12);
      const mains = d.gain(0.005, level);
      until(d.osc('sine', 120, mains, at)); until(d.osc('sine', 180, d.gain(0.4, mains), at));
    }
    level.gain.setTargetAtTime(place === 'office' ? this.tone : 1, at, seconds / 3);
    this.next = { drip: between(0.8, 2.2), settle: between(7, 16), far: between(3, 6), bird: between(1, 3) };
    return { level, stops };
  }

  /** The office's tone louder or softer (0: none). */
  setTone(level: number): void {
    this.tone = level;
    const d = this.desk();
    if (d && this.place === 'office') this.layer?.level.gain.setTargetAtTime(level, d.now, 0.8);
  }

  /** THE STRUCTURE's energy, 0 (off) .. 1. */
  setEnergy(energy: number): void {
    const d = this.desk();
    this.energy = energy;
    if (!d) return;
    if (!this.structure && energy > 0) this.structure = this.wake(d);
    const s = this.structure;
    if (!s) return;
    const at = d.now;
    if (energy <= 0) { this.end(d, s.level, s.stops, 2.4); this.structure = null; return; }
    s.level.gain.setTargetAtTime(0.03 + 0.07 * energy, at, 0.5);
    // (higher as it wakes, and its two tones further apart: they beat slowly at first, then quicker)
    const low = 49 + 24 * energy;
    s.low.frequency.setTargetAtTime(low, at, 0.7);
    s.beat.frequency.setTargetAtTime(low * 2 + 0.7 + 4.5 * energy, at, 0.7);
    s.high.frequency.setTargetAtTime(low * 4.01, at, 0.7);
    s.swell.frequency.setTargetAtTime(0.16 + 1.5 * energy * energy, at, 0.7);
    s.depth.gain.setTargetAtTime(0.1 + 0.3 * energy, at, 0.7);
    s.shimmer.gain.setTargetAtTime(0.13 * Math.max(0, energy - 0.2), at, 1);
  }

  private wake(d: Desk): NonNullable<Ambience['structure']> {
    const at = d.now, stops: (() => void)[] = [], level = d.gain(0), out = d.out({ room: 0.25 });
    level.connect(out);
    const until = <T extends AudioScheduledSourceNode>(s: T): T => { stops.push(() => s.stop(d.now + 5)); return s; };
    const body = d.gain(1, level), low = until(d.osc('sine', 49, d.gain(0.8, body), at)), beat = until(d.osc('triangle', 98, d.gain(0.6, body), at));
    until(d.osc('triangle', 97.6, d.gain(0.6, body), at));
    // (and higher ones, quieter: what a phone's own speaker plays of it)
    const high = until(d.osc('triangle', 196, d.gain(0.34, body), at));
    until(d.osc('triangle', 294.3, d.gain(0.13, body), at));
    until(d.run(d.white, d.filter('bandpass', 260, 2.4, d.gain(0.8, body)), at));
    const depth = d.gain(0.1, body.gain), swell = until(d.osc('sine', 0.16, depth, at));
    // the shimmer: a few glassy tones, each coming and going in its own time
    const shimmer = d.gain(0, level);
    [587.3, 880, 1174.7, 1661.2].forEach((hz, k) => {
      const g = d.gain(0.5, shimmer);
      until(d.osc('sine', hz * (1 + (k % 2 ? 0.0016 : -0.0013)), g, at));
      until(d.osc('sine', 0.21 + k * 0.13, d.gain(0.45, g.gain), at));
    });
    return { level, shimmer, low, beat, high, swell, depth, stops };
  }

  /** Once a frame: what happens now and then in a place. */
  update(dt: number): void {
    const p = this.place, n = this.next, d = p === 'none' ? null : this.desk();
    if (!d) return;
    if (d !== this.on) {
      // (the old ones went with their context)
      this.layer = null; this.structure = null; this.place = 'none';
      this.set(p, 0.5);
      if (this.energy > 0) this.setEnergy(this.energy);
    }
    if ((p === 'passage' || p === 'chamber') && this.drips && (n.drip -= dt) <= 0) { n.drip = p === 'passage' ? between(1.4, 5.2) : between(4, 11); this.drip(d); }
    if (p === 'passage' && (n.settle -= dt) <= 0) { n.settle = between(14, 34); this.settle(d); }
    if (p === 'ledge' && (n.far -= dt) <= 0) { n.far = between(8, 17); this.groan(d); }
    if (p === 'office' && (n.bird -= dt) <= 0) { n.bird = between(1.6, 6.5); this.bird(d); }
  }

  /** A drop into still water: a tick, then the note of the bubble it makes, rising; somewhere to one side, near or far. */
  drip(d = this.desk()): void {
    if (!d) return;
    const at = d.now + 0.01, far = Math.random(), o = d.out({ pan: between(-0.85, 0.85), room: 0.55 + 0.4 * far }), loud = 0.1 * (1 - 0.6 * far), hz = between(620, 1500);
    d.burst(o, at, 0.012, loud * 0.7, 'highpass', 3200, 0.7, 0.001);
    d.tone(o, at + 0.008, hz, hz * between(1.25, 1.7), 0.09, loud, 'sine', 0.003);
    if (Math.random() < 0.35) d.tone(o, at + between(0.09, 0.16), hz * 1.4, hz * 1.9, 0.06, loud * 0.45, 'sine', 0.003);
  }

  /** The rock settling, a long way off. */
  private settle(d: Desk): void {
    const at = d.now + 0.01, o = d.out({ pan: between(-0.6, 0.6), room: 0.9 });
    d.deep(o, at, 92, 58, 0.5, 0.05, 0.5);
    for (let k = 0; k < 4; k++) d.burst(o, at + 0.2 + Math.random() * 0.9, 0.05, 0.012, 'bandpass', between(900, 2600), 2);
  }

  /** Something very big, very far away, giving. (What it is, nobody knows.) */
  private groan(d: Desk): void {
    const at = d.now + 0.05, long = between(2.4, 4.2), o = d.out({ pan: between(-0.8, 0.8), room: 1 }), g = d.gain(0, o), f = d.filter('lowpass', 420, 2.5, g), hz = between(68, 104);
    for (const [times, loud] of [[1, 0.5], [2.03, 0.34], [2.98, 0.2]] as const) {
      const v = d.osc('sawtooth', hz * times, d.gain(loud, f), at, at + long + 0.1);
      v.frequency.setValueAtTime(hz * times, at);
      v.frequency.linearRampToValueAtTime(hz * times * between(0.88, 1.12), at + long);
    }
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.028, at + long * 0.45);
    g.gain.linearRampToValueAtTime(0, at + long);
  }

  /** A bird past the glass: a few quick notes. */
  private bird(d: Desk): void {
    const o = d.out({ pan: between(0.1, 0.9), room: 0.12 }), dull = d.filter('lowpass', 3400, 0.5, o), base = between(2300, 3700), notes = 2 + Math.floor(Math.random() * 4), loud = between(0.008, 0.02);
    let at = d.now + 0.02;
    for (let k = 0; k < notes; k++) {
      const hz = base * between(0.86, 1.18), long = between(0.05, 0.13);
      d.tone(dull, at, hz, hz * (Math.random() < 0.5 ? 1.22 : 0.8), long, loud, 'sine', 0.012);
      at += long + between(0.02, 0.09);
    }
  }

  dispose(): void {
    const d = this.desk();
    if (!d) return;
    if (this.layer) this.end(d, this.layer.level, this.layer.stops, 0.2);
    if (this.structure) this.end(d, this.structure.level, this.structure.stops, 0.2);
    this.layer = null; this.structure = null; this.place = 'none';
  }
}
