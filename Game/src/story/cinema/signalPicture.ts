// ============================================================================
// signalPicture.ts -- THE SIGNAL DRAWN: a pattern of pulses drawing itself across a small screen (contracts.ts `SignalPattern`).
//
// One picture for both places it is seen, so the player knows it again at once: John's scanner at the ledge and Mary's
// terminal the next morning (Draft 2: "The player has seen it before. She has not.").
//
// WHAT MAKES IT KNOWN is its outline: a level line that opens into a tall narrow leaf of light for each pulse and closes
// again. Three leaves, a space, one. Under them the beats are counted in small marks, a diamond for a pulse, a dot for the
// silence, so even a glance, or a picture the size of a stamp, says the same thing.
//
// It draws itself from left to right with a bright point at its head, in the pattern's own time (the scanner's blips fall on
// the leaves), glows whole for a moment, sinks back while it rests, and comes again.
//
//     const picture = new SignalPicture(THE_SIGNAL, 652, 150);
//     panel.appendChild(picture.canvas);
//     // each frame: picture.draw(secondsSinceItBegan)
// ============================================================================
import type { SignalPattern } from '../contracts';
import { clamp, ramp } from './picture';

/** GAME TUNING, as shares of the picture. */
const LOOK = {
  /** How wide a leaf is (a share of a beat's width, middle to where it has closed to a third), and its height. */
  leaf: 0.17, tall: 0.37,
  /** The lines inside a leaf, from its outline in: their height and brightness. */
  lines: [[1, 1], [0.7, 0.5], [0.42, 0.34], [0.18, 0.24]],
  /** Room at the sides, and the level line's height. */
  side: 0.05, level: 0.45, marks: 0.9,
  /** How bright it stays while it rests. */
  rest: 0.42,
} as const;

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
    const long = beats.length * beat, round = long + rest, at = Math.max(0, t) % round, again = t >= round;
    const left = w * LOOK.side, wide = w - left * 2, y0 = h * LOOK.level, step = wide / beats.length, fine = Math.max(1, h / 110);
    const head = clamp(at / long), after = at - long;
    // (whole: it flares, then sinks to its resting glow; the last round's is still there, sinking, as the next is drawn over it)
    const glow = after < 0 ? 1 : 1 + 0.5 * Math.exp(-after / 0.18) - (1 - LOOK.rest) * ramp(0.1, Math.max(0.5, rest * 0.9), after);
    const ghost = again && after < 0 ? LOOK.rest * (1 - ramp(0, 0.35, at / long)) : 0;
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    g.lineJoin = 'round'; g.lineCap = 'round';

    // THE SCREEN'S OWN LINES: one a beat, faint, and the level
    g.strokeStyle = this.colour; g.lineWidth = fine;
    g.globalAlpha = 0.1;
    g.beginPath();
    for (let k = 0; k <= beats.length; k++) { const x = left + k * step; g.moveTo(x, h * 0.06); g.lineTo(x, h * 0.82); }
    g.moveTo(0, y0); g.lineTo(w, y0);
    g.stroke();

    const height = (x: number): number => {
      const b = (x - left) / step, k = Math.floor(b);
      if (k < 0 || k >= beats.length || !beats[k]) return 0;
      const u = (b - k - 0.5) / LOOK.leaf;
      return Math.exp(-u * u * 0.9) * h * LOOK.tall;
    };
    const trace = (from: number, to: number, bright: number): void => {
      if (bright <= 0.01 || to <= from) return;
      for (const [scale, light] of LOOK.lines) for (const side of [-1, 1] as const) {
        g.beginPath();
        for (let x = from; ; x = Math.min(to, x + 2)) {
          const y = y0 + side * height(x) * scale;
          if (x === from) g.moveTo(x, y); else g.lineTo(x, y);
          if (x >= to) break;
        }
        // (the glow: the same line again, wide and faint, on the outline only)
        if (scale === 1) {
          for (const [broad, soft] of [[17, 0.028], [12, 0.04], [8, 0.06], [5, 0.1]]) { g.globalAlpha = soft * bright; g.lineWidth = fine * broad; g.stroke(); }
          g.globalAlpha = 0.09 * bright; g.fillStyle = this.colour; g.lineTo(to, y0); g.lineTo(from, y0); g.fill();
          g.beginPath();
          for (let x = from; ; x = Math.min(to, x + 2)) { const y = y0 + side * height(x); if (x === from) g.moveTo(x, y); else g.lineTo(x, y); if (x >= to) break; }
        }
        g.globalAlpha = clamp(light * 0.92 * bright); g.lineWidth = fine * (scale === 1 ? 2.2 : 1.2); g.stroke();
      }
    };
    trace(left, w - left, ghost);
    trace(left, left + wide * head, glow);

    // THE HEAD: the point of light that draws it
    if (after < 0) {
      const x = left + wide * head, y = height(x);
      const light = g.createRadialGradient(x, y0, 0, x, y0, h * 0.3);
      light.addColorStop(0, '#ffffff'); light.addColorStop(0.12, this.colour); light.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.85; g.fillStyle = light;
      g.fillRect(x - h * 0.3, y0 - h * 0.3, h * 0.6, h * 0.6);
      g.globalAlpha = 0.9; g.strokeStyle = '#ffffff'; g.lineWidth = fine * 1.6;
      g.beginPath(); g.moveTo(x, y0 - y - fine * 3); g.lineTo(x, y0 + y + fine * 3); g.stroke();
      g.strokeStyle = this.colour;
    }

    // THE BEATS COUNTED: a diamond a pulse, a dot for the silence, lit as the head passes them
    g.fillStyle = this.colour;
    beats.forEach((on, k) => {
      const x = left + (k + 0.5) * step, y = h * LOOK.marks, passed = head >= (k + 0.5) / beats.length, r = h * (on ? 0.05 : 0.014);
      g.globalAlpha = passed ? clamp(0.95 * glow) : 0.22;
      g.beginPath();
      if (on) { g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); } else g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    });
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
}
