// ============================================================================
// signalBeat.ts -- WHEN THE SIGNAL SOUNDS, for whatever is drawn to it.
//
// The sounds say here each time the signal begins (world/prologue/caveSounds.ts); the title lands on its beats
// (titleReveal.ts), and a screen that shows the signal can draw it as it is heard. It is told even with the sound off or the
// phone on silent, so what is seen is the same.
// ============================================================================
import type { SignalPattern } from '../contracts';

/** When beat `k`'s pulse sounds, seconds after the signal begins: in the middle of its beat, where its leaf is widest. */
export const pulseAt = (p: SignalPattern, k: number): number => (k + 0.5) * p.beat;

type Heard = (pattern: SignalPattern) => void;

class SignalBeat {
  /** It is coming round again and again (the pulse in the black). */
  repeating = false;
  private readonly listeners = new Set<Heard>();

  /** (the sounds) It begins now. */
  begin(pattern: SignalPattern): void { for (const heard of [...this.listeners]) heard(pattern); }
  /** Call this each time it begins. Returns a way to stop. */
  each(heard: Heard): () => void { this.listeners.add(heard); return () => { this.listeners.delete(heard); }; }
  /** Call this the next time it begins. */
  next(heard: Heard): () => void { const stop = this.each((p) => { stop(); heard(p); }); return stop; }
}

export const signalBeat = new SignalBeat();
