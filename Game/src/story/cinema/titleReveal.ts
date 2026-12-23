// ============================================================================
// titleReveal.ts -- THE GAME'S TITLE, AND A CHAPTER'S, on the black.
//
// THE TITLE IS STRUCK BY THE SIGNAL. In the black there is only the low pulse: three, a gap, one. The next time it comes
// round, a line of light opens a little further with each of the three; on the third GALAXY DEFENDERS writes itself; the gap
// holds, nothing moves; and on the last pulse, alone, MOTHERLANDS is there, all at once. After that the pulse goes on under
// it, and the letters answer it, faintly. (Nothing says what the pulse is: the draft leaves that open.)
//
// A CHAPTER'S CARD is the same letters, quietly: its number, a line, and its name writing itself.
//
// Only opacity, transforms and a line's dash change, which a phone does on its graphics chip; the glow is a second, blurred
// copy of the letters whose brightness is all that moves.
// ============================================================================
import type { SignalPattern } from '../contracts';
import { THE_SIGNAL } from '../contracts';
import { word, type Lettered } from './lettering';
import { pulseAt, signalBeat } from './signalBeat';

const make = (className: string, parent: HTMLElement): HTMLElement => { const n = document.createElement('div'); n.className = className; parent.appendChild(n); return n; };
const SOFT = 'cubic-bezier(0.16, 0.84, 0.3, 1)';
/** If the pulse is said to be coming and does not (seconds), the title does not wait for it. */
const WAIT_MOST = 4.4;

export class TitleReveal {
  readonly node: HTMLElement;
  private stops: (() => void)[] = [];
  private timers: number[] = [];

  constructor(host: HTMLElement) { this.node = make('st-title', host); this.node.hidden = true; }

  /** The title: a small line, then the big one (more lines are added to the big one). */
  show(lines: readonly string[]): void {
    this.clear();
    this.node.className = 'st-title';
    this.node.hidden = false;
    const beam = make('st-title-beam', this.node), flash = make('st-title-flash', this.node);
    const [top, ...rest] = lines, small = this.letters('st-title-top', rest.length ? top : '', 62, 8), big = this.letters('st-title-main', rest.length ? rest.join(' ') : top, 40, 10);
    // (the line of light runs through the middle of the big word, whatever its shape)
    beam.style.setProperty('--shape', big.box.style.getPropertyValue('--shape'));
    const run = (p: SignalPattern): void => this.strike(p, beam, flash, small, big);
    if (!signalBeat.repeating) { run(THE_SIGNAL); return; }
    let begun = false;
    const once = (p: SignalPattern): void => { if (!begun) { begun = true; run(p); } };
    this.stops.push(signalBeat.next(once));
    this.after(WAIT_MOST, () => once(THE_SIGNAL));
  }

  /** A chapter's card: `CHAPTER 1` small, `MARY` large. */
  chapter(number: string, name: string): void {
    this.clear();
    this.node.className = 'st-title is-chapter';
    this.node.hidden = false;
    const small = this.letters('st-title-top', number, 70, 8), rule = make('st-title-rule', this.node), big = this.letters('st-title-main', name, 58, 8);
    this.write(small, 0.25, 0.9, 0.05);
    this.play(rule, [{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1 }], 0.7, 1.5);
    this.write(big, 1.15, 1.5, 0.16);
    this.play(big.glow, [{ opacity: 0 }, { opacity: 0.75, offset: 0.4 }, { opacity: 0.4 }], 1.9, 2.6);
  }

  /** Gone, faded over `seconds`. */
  hide(seconds = 1.2): void {
    if (this.node.hidden) return;
    this.node.style.transition = `opacity ${seconds}s ease`;
    this.node.classList.add('is-going');
    this.after(seconds, () => { this.clear(); this.node.hidden = true; });
  }

  dispose(): void { this.clear(); this.node.remove(); }

  // ---- the title, struck ---------------------------------------------------------------------------------------------------------

  private strike(p: SignalPattern, beam: HTMLElement, flash: HTMLElement, small: Word, big: Word): void {
    // (a pulse sounds in the middle of its beat: signalBeat.ts)
    const pulses = p.beats.map((on, k) => (on ? pulseAt(p, k) : -1)).filter((t) => t >= 0), last = pulses.pop() ?? 0;
    // THE LINE OF LIGHT: wider with each of the first pulses; at the last it parts and is gone into the letters
    const total = last + 1.6, frames: Keyframe[] = [{ offset: 0, transform: 'scaleX(0)', opacity: 0 }];
    pulses.forEach((t, k) => {
      const wide = (k + 1) / pulses.length, at = (s: number): number => Math.min(0.999, (t + s) / total);
      frames.push({ offset: at(0.01), transform: `scaleX(${(wide * 0.82).toFixed(3)})`, opacity: 1 });
      frames.push({ offset: at(p.beat * 0.92), transform: `scaleX(${wide.toFixed(3)})`, opacity: 0.22 });
    });
    frames.push({ offset: last / total, transform: 'scaleX(1)', opacity: 0.1 });
    frames.push({ offset: (last + 0.02) / total, transform: 'scaleX(1)', opacity: 1 });
    frames.push({ offset: 1, transform: 'scaleX(1.25)', opacity: 0 });
    this.play(beam, frames, 0, total, 'linear');
    // GALAXY DEFENDERS writes itself from the third
    this.write(small, pulses[pulses.length - 1] ?? 0, 0.55, 0.012);
    // MOTHERLANDS, all at once
    this.play(big.box, [{ opacity: 0 }, { opacity: 1 }], last, 0.05, 'linear');
    this.play(big.box, [{ transform: 'scale(1.075)' }, { transform: 'scale(1)' }], last, 1.5, SOFT);
    this.play(big.glow, [{ opacity: 0 }, { opacity: 1, offset: 0.02 }, { opacity: 0.38 }], last, 2.4, 'ease-out');
    this.play(flash, [{ opacity: 0 }, { opacity: 0.85, offset: 0.03 }, { opacity: 0 }], last, 1.3, 'ease-out');
    // (all of it comes nearer, too slowly to see it move)
    this.play(this.node, [{ transform: 'scale(1)' }, { transform: 'scale(1.035)' }], last, 11, 'linear');
    // and the pulse goes on: they answer it
    this.after(last + 1.2, () => this.stops.push(signalBeat.each((again) => again.beats.forEach((on, k) => {
      if (on) this.play(big.glow, [{ opacity: 0.38 }, { opacity: 0.8, offset: 0.12 }, { opacity: 0.38 }], pulseAt(again, k), 0.7, 'ease-out');
    }))));
  }

  // ---- letters and time -----------------------------------------------------------------------------------------------------------

  /** A word, and its glow behind it. */
  private letters(className: string, text: string, gap: number, stroke: number): Word {
    const box = make(className, this.node), glow = make('st-title-glow', box), sharp = word(text, gap, stroke);
    glow.appendChild(word(text, gap, stroke * 1.8, stroke).svg);
    box.appendChild(sharp.svg);
    box.style.setProperty('--shape', String(sharp.wide / sharp.tall));
    box.style.opacity = '0';
    return { box, glow, lettered: sharp };
  }

  /** A word writing itself, letter after letter: `each` between one and the next. */
  private write(w: Word, from: number, seconds: number, each: number): void {
    this.play(w.box, [{ opacity: 0 }, { opacity: 1 }], from, 0.05, 'linear');
    this.play(w.glow, [{ opacity: 0 }, { opacity: 0.5 }], from + seconds * 0.6, 0.8);
    w.lettered.paths.forEach((path, k) => {
      path.style.strokeDasharray = '1.02 1.02';
      this.play(path, [{ strokeDashoffset: '1.02' }, { strokeDashoffset: '0' }], from + k * each, seconds);
    });
  }

  private play(node: Element, frames: Keyframe[], from: number, seconds: number, easing = SOFT): void {
    node.animate(frames, { delay: from * 1000, duration: seconds * 1000, easing, fill: 'both', composite: 'replace' });
  }
  private after(seconds: number, act: () => void): void { this.timers.push(window.setTimeout(act, seconds * 1000)); }
  private clear(): void {
    for (const t of this.timers) window.clearTimeout(t);
    for (const stop of this.stops) stop();
    this.timers = []; this.stops = [];
    for (const a of this.node.getAnimations()) a.cancel();
    this.node.replaceChildren();
    this.node.style.transition = '';
  }
}

interface Word { readonly box: HTMLElement; readonly glow: HTMLElement; readonly lettered: Lettered }
