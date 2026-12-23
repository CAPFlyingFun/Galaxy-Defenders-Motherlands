// ============================================================================
// soundKit.ts -- THE STORY'S SOUND DESK: what every sound of the story is made with and goes through (no sound files).
//
//   caveSounds.ts   what is heard of a place and of what happens in it         -> `world`  \
//   scanner, signal, warnings: a device in the player's own hand               -> `device`  >  limiter -> the game's MASTER
//   voices.ts       who speaks                                                  -> `voice`  /   (audio/sound.ts, Settings)
//
// DUCKING: while somebody speaks, `world` steps back (`speech`), and comes forward again after. A DEVICE steps back less.
// THE ROOM: one echo for the whole place (`setRoom`), made in code from how long and how dark it is: the passage, the round
// chamber, the enormous space past the arch, a dry office. A sound says how much of itself goes into it.
// THE LIMITER: a slam, a tremor and the grinding all at once never come out broken.
//
// A PHONE'S OWN SPEAKER has nothing under about 150 Hz: a tremor or a pulse made only of deep tones is silence on it. So every
// deep sound here has a BODY too, its own harmonics an octave or two up (`deep`), and is still deep in headphones.
// ============================================================================

/** What the desk needs of the game's sound (audio/sound.ts `Sound`; a test gives it a recording one). */
export interface SoundSource { start(): boolean; readonly context: BaseAudioContext | null; readonly master: GainNode | null }

export type RoomName = 'passage' | 'chamber' | 'ledge' | 'office' | 'none';

/** GAME TUNING: each room's echo: how long (seconds), how bright it begins and ends (Hz), its first few reflections (seconds). */
const ROOMS: Readonly<Record<Exclude<RoomName, 'none'>, { readonly seconds: number; readonly bright: number; readonly dark: number; readonly first: readonly number[]; readonly wet: number }>> = {
  passage: { seconds: 1.3, bright: 4200, dark: 700, first: [0.011, 0.019, 0.034, 0.052], wet: 0.5 },
  chamber: { seconds: 3.1, bright: 3800, dark: 420, first: [0.041, 0.057, 0.083, 0.088], wet: 0.62 },
  ledge: { seconds: 5.2, bright: 1900, dark: 240, first: [0.13, 0.31, 0.62], wet: 0.8 },
  office: { seconds: 0.36, bright: 5200, dark: 1700, first: [0.007, 0.013, 0.021], wet: 0.24 },
};
/** How far back the world and the devices step while somebody speaks, and how quickly (seconds to go, to come back). */
const DUCK = { world: 0.42, device: 0.62, down: 0.09, up: 0.45 } as const;

/** One sound's shape and place. */
export interface Voicing {
  /** How much of it goes into the room's echo (0 .. 1; 0.3 if not given). */
  readonly room?: number;
  /** Left -1 .. 1 right. */
  readonly pan?: number;
  readonly to?: AudioNode;
}

export class Desk {
  readonly world: GainNode;
  readonly device: GainNode;
  readonly voice: GainNode;
  /** Into the room's echo. */
  readonly echo: GainNode;
  /** Two seconds of white noise, and of deep brown: every hiss, crackle and rumble is cut from them. */
  readonly white: AudioBuffer;
  readonly brown: AudioBuffer;
  private room: RoomName = 'none';
  private readonly rooms = new Map<RoomName, { node: ConvolverNode; wet: GainNode }>();
  private readonly limiter: DynamicsCompressorNode;
  private speaking = 0;
  private readonly echoOut: GainNode;

  constructor(readonly ctx: BaseAudioContext, out: AudioNode) {
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -9; this.limiter.knee.value = 5; this.limiter.ratio.value = 18;
    this.limiter.attack.value = 0.002; this.limiter.release.value = 0.16;
    // (a browser's compressor makes everything louder by itself, to fill the room it made: taken back here)
    const level = this.gain(0.6, out);
    this.limiter.connect(level);
    this.world = this.gain(1, this.limiter);
    this.device = this.gain(1, this.limiter);
    this.voice = this.gain(1, this.limiter);
    this.echo = this.gain(1);
    this.echoOut = this.gain(1, this.limiter);
    this.white = this.noise(() => Math.random() * 2 - 1);
    let last = 0;
    this.brown = this.noise(() => { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; return last * 3.4; });
  }

  get now(): number { return this.ctx.currentTime; }

  private noise(next: () => number): AudioBuffer {
    const buffer = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 2.4), this.ctx.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = next();
    // (its end laid into its beginning, so it goes round with no click)
    const join = Math.floor(this.ctx.sampleRate * 0.1);
    for (let i = 0; i < join; i++) { const k = i / join; data[i] = data[i] * k + data[data.length - join + i] * (1 - k); }
    return buffer;
  }
  /** (where a loop of the noise goes back from: before the part laid into its beginning) */
  private get loopEnd(): number { return this.white.duration - 0.1; }

  /** (into a node, or into something of one: a loudness moved by a slow wave) */
  gain(level: number, to?: AudioNode | AudioParam): GainNode {
    const g = this.ctx.createGain(); g.gain.value = level;
    if (to instanceof AudioParam) g.connect(to); else if (to) g.connect(to);
    return g;
  }
  filter(type: BiquadFilterType, frequency: number, q = 0.7, to?: AudioNode): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = q; if (to) f.connect(to); return f;
  }
  /** Noise running from `at` (until `end`, if it has one), into `to`. */
  run(buffer: AudioBuffer, to: AudioNode, at: number, end?: number, rate = 1): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer; s.loop = true; s.loopEnd = this.loopEnd; s.playbackRate.value = rate;
    s.connect(to);
    s.start(at, Math.random() * 2);
    if (end !== undefined) s.stop(end);
    return s;
  }
  osc(type: OscillatorType, frequency: number, to: AudioNode, at: number, end?: number): OscillatorNode {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = frequency; o.connect(to); o.start(at); if (end !== undefined) o.stop(end); return o;
  }

  /** Where a sound goes: placed left or right, into the world (or `to`), and some of it into the room. */
  out(v: Voicing = {}): GainNode {
    const g = this.gain(1), to = v.to ?? this.world, room = v.room ?? 0.3;
    let last: AudioNode = g;
    if (v.pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = v.pan; g.connect(p); last = p; }
    last.connect(to);
    if (room > 0) { const send = this.gain(room, this.echo); last.connect(send); }
    return g;
  }

  /** A tone from `from` to `to` Hz over `long` seconds: a quick rise (`rise`), then dying away. */
  tone(to: AudioNode, at: number, from: number, end: number, long: number, level: number, type: OscillatorType = 'sine', rise = 0.006): void {
    const g = this.gain(0, to), o = this.osc(type, from, g, at, at + long + 0.03);
    o.frequency.setValueAtTime(from, at);
    if (end !== from) o.frequency.exponentialRampToValueAtTime(Math.max(1, end), at + long * 0.7);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + Math.min(rise, long * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  }
  /** A burst of noise through a filter: the crackles, the grit, the knocks. */
  burst(to: AudioNode, at: number, long: number, level: number, type: BiquadFilterType, frequency: number, q = 1, rise = 0.004, buffer = this.white): void {
    const g = this.gain(0, to), f = this.filter(type, frequency, q, g);
    this.run(buffer, f, at, at + long + 0.05);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + Math.min(rise, long * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  }
  /** A DEEP BLOW, heard on a phone's own speaker too: its tone, its body an octave and more up, and the knock it begins with. */
  deep(to: AudioNode, at: number, from: number, end: number, long: number, level: number, knock = 0.4): void {
    this.tone(to, at, from, end, long, level, 'sine', 0.008);
    this.tone(to, at, from * 2, end * 2, long * 0.8, level * 0.5, 'triangle', 0.008);
    this.tone(to, at, from * 4.02, end * 4, long * 0.45, level * 0.16, 'triangle', 0.004);
    if (knock > 0) this.burst(to, at, 0.07, level * knock, 'bandpass', 430, 0.9, 0.002);
  }

  // ---- THE ROOM ---------------------------------------------------------------------------------------------------------------

  /** The echo of this room from now on, over `seconds`. */
  setRoom(name: RoomName, seconds = 1.5): void {
    if (name === this.room) return;
    const at = this.now, was = this.rooms.get(this.room);
    this.room = name;
    if (was) {
      was.wet.gain.setTargetAtTime(0, at, seconds / 3);
      this.echo.disconnect(was.node);
      // (left to ring out, then let go)
      const node = was.node, wet = was.wet;
      if (this.ctx instanceof AudioContext) window.setTimeout(() => { if (this.rooms.get(name)?.node !== node) { node.disconnect(); wet.disconnect(); } }, seconds * 1000 + 6000);
    }
    if (name === 'none') return;
    const spec = ROOMS[name], node = this.ctx.createConvolver(), wet = this.gain(0, this.echoOut);
    node.buffer = this.rooms.get(name)?.node.buffer ?? this.makeRoom(spec);
    this.echo.connect(node); node.connect(wet);
    wet.gain.setTargetAtTime(spec.wet, at, was ? seconds / 3 : 0.01);
    this.rooms.set(name, { node, wet });
  }

  /** An echo worked out: noise that dies away and darkens as it does, each ear its own, and its first reflections. */
  private makeRoom(r: (typeof ROOMS)['passage']): AudioBuffer {
    const rate = this.ctx.sampleRate, long = Math.floor(r.seconds * rate), buffer = this.ctx.createBuffer(2, long, rate);
    for (let c = 0; c < 2; c++) {
      const d = buffer.getChannelData(c);
      let low = 0;
      for (let i = 0; i < long; i++) {
        const u = i / long, cut = r.bright * Math.pow(r.dark / r.bright, Math.min(1, u * 1.6)), k = 1 - Math.exp((-2 * Math.PI * cut) / rate);
        low += ((Math.random() * 2 - 1) - low) * k;
        // (down by 60 dB at its end; brought back up as it darkens, or the end would be gone too soon)
        d[i] = low * Math.pow(10, -3 * u) * Math.min(1, i / (0.012 * rate)) / Math.sqrt(k);
      }
      r.first.forEach((t, n) => { const at = Math.floor((t + (c ? 0.0017 : 0) * (n % 2 ? 1 : -1)) * rate); if (at > 0 && at < long) d[at] += (n % 2 === c ? 5 : 3.4) / (1 + n * 0.4); });
    }
    return buffer;
  }

  // ---- WHO IS SPEAKING ------------------------------------------------------------------------------------------------------------

  /** Somebody begins (true) or ends (false) speaking: the world steps back, or forward again. */
  speech(on: boolean): void {
    this.speaking = Math.max(0, this.speaking + (on ? 1 : -1));
    const down = this.speaking > 0, at = this.now, ease = down ? DUCK.down : DUCK.up;
    this.world.gain.setTargetAtTime(down ? DUCK.world : 1, at, ease);
    this.echoOut.gain.setTargetAtTime(down ? 0.75 : 1, at, ease);
    this.device.gain.setTargetAtTime(down ? DUCK.device : 1, at, ease);
  }
}
