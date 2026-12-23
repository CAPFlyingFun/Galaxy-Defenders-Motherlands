// ============================================================================
// signalPicture.ts -- THE SIGNAL DRAWN: a pattern of pulses drawing itself across a small screen (contracts.ts `SignalPattern`).
//
// One picture for both places it is seen, so the player knows it again: John's scanner at the ledge and Mary's terminal the
// next morning (Draft 2: "The player has seen it before. She has not.").
//
// (THE FOUNDATION'S SIMPLE VERSION, 2026-12-23. The cinematics agent makes it right; its interface stays.)
// ============================================================================
import type { SignalPattern } from '../contracts';

export class SignalPicture {
  readonly canvas = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D | null;

  /** `width` x `height` in its own pixels (twice what it is shown at, for a sharp phone). */
  constructor(private readonly pattern: SignalPattern, width = 652, height = 120, private readonly colour = '#ffb347') {
    this.canvas.width = width; this.canvas.height = height;
    this.g = this.canvas.getContext('2d');
    this.draw(0);
  }

  /** The pattern as drawn `t` seconds after it began (it goes round: the beats, then its rest). */
  draw(t: number): void {
    const g = this.g, { width: w, height: h } = this.canvas, { beats, beat, rest } = this.pattern;
    if (!g) return;
    const round = beats.length * beat + rest, at = t % round, seen = Math.min(1, at / (beats.length * beat));
    g.clearRect(0, 0, w, h);
    g.strokeStyle = this.colour; g.lineWidth = 4; g.lineJoin = 'round';
    g.beginPath();
    for (let x = 0; x <= w * seen; x += 2) {
      const b = (x / w) * beats.length, k = Math.min(beats.length - 1, Math.floor(b)), u = (b - k - 0.5) / 0.16;
      const y = h * 0.8 - (beats[k] ? Math.exp(-u * u) * h * 0.62 : 0);
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
}
