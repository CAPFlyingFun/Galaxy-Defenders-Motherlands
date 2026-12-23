// ============================================================================
// comparePanel.ts -- THE CHAMBER'S EASY PUZZLE: COMPARE THE SYMBOLS WITH EARLIER FINDS (the prologue's Scene 2).
//
// Joshua's opening demo: "compare the symbols with earlier finds (an easy introductory puzzle)"; Draft 2: "it is an easy
// puzzle and a wrong pick never fails". The mechanism has three dials, each with one of the column's three symbols. The
// A.R.C.H. scanner takes them ONE AT A TIME, big, beside three finds from the passage's walls: the match, a NEAR-MATCH (the
// same outer shape, different marks inside: the passage's S-109 beside S-101, as the second wall's scan said) and another.
// The right one lights its dial and the next comes up; a wrong one only shakes and says how near it was. Three right: done.
//
// WHERE IT SITS (at 932 x 430, Joshua's iPhone on its side): low, right of the sticks and left of the right-hand buttons,
// where the subtitles go (nobody speaks while it is open), so the three picks are under the right thumb and the mechanism
// stays in view over it. Each pick is 88 x 96: about 14 mm of glass. ✕ closes it to look round; COMPARE opens it again where
// it was. Every symbol is drawn by story/glyphs.ts from its number, the same drawing as on the walls.
// ============================================================================

import './comparePanel.css';
import { drawGlyph } from '../story/glyphs';

/** One dial: the column's symbol, and the passage symbols to choose from (one of them the same number). */
export interface CompareRow { readonly symbol: number; readonly choices: readonly number[] }

/** How long a right pick is seen before the next dial comes up, and the last one before the panel closes (seconds). */
const NEXT_AFTER = 0.7, CLOSE_AFTER = 1.1;
const ASK = 'Which find is exactly the same?';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  parent.appendChild(node);
  return node;
}

/** A symbol on a small canvas (drawn at twice its size for the phone's sharp screen), over a crack if the dial has one. */
function glyphCanvas(seed: number, size: number, colour: string, cracked = false): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 2;
  canvas.style.width = canvas.style.height = `${size}px`;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  g.strokeStyle = g.fillStyle = colour;
  drawGlyph(g, seed, size, size, size * 1.5);
  if (cracked) {
    g.strokeStyle = 'rgba(120, 200, 255, 0.95)';
    g.lineWidth = size / 14;
    g.beginPath();
    for (const [k, [x, y]] of [[1.12, 0.02], [0.92, 0.5], [1.14, 0.95], [0.9, 1.45], [1.06, 1.98]].entries()) if (k) g.lineTo(x * size, y * size); else g.moveTo(x * size, y * size);
    g.stroke();
  }
  return canvas;
}

export class ComparePanel {
  private readonly root: HTMLElement;
  private readonly rows: HTMLElement[] = [];
  private readonly dials: HTMLElement[] = [];
  private readonly status: HTMLElement;
  private readonly solved: boolean[];
  private now = 0;
  private timer = 0;
  private said = 0;
  /** A dial solved (its index, 0..2): the chapter lights that symbol. */
  onSolved: ((row: number) => void) | null = null;
  /** A wrong pick (the chapter plays its buzz). */
  onWrong: (() => void) | null = null;
  /** Closed with ✕ before it was done. */
  onClosed: (() => void) | null = null;

  constructor(host: HTMLElement, rows: readonly CompareRow[]) {
    this.solved = rows.map(() => false);
    this.root = make('div', 'st-compare', host);
    this.root.hidden = true;
    // (its touches are its own: none reach the game under it)
    this.root.addEventListener('pointerdown', (event) => event.stopPropagation());
    const head = make('div', 'st-compare-head', this.root);
    make('div', 'st-compare-title', head, 'A.R.C.H. SCANNER · EARLIER FINDS');
    // the three dials, as they sit on the mechanism: the middle one cracked
    const dials = make('div', 'st-compare-dials', head);
    rows.forEach((row, r) => {
      const dial = make('div', 'st-compare-dial', dials);
      dial.appendChild(glyphCanvas(row.symbol, 24, '#cfe3ea', r === 1));
      this.dials.push(dial);
    });
    const close = make('button', 'st-compare-close', head, '✕');
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('pointerdown', (event) => { event.preventDefault(); this.hide(); this.onClosed?.(); });
    rows.forEach((row, r) => {
      const line = make('div', 'st-compare-row', this.root);
      line.hidden = r > 0;
      this.rows.push(line);
      const mine = make('div', 'st-compare-mine', line);
      mine.appendChild(glyphCanvas(row.symbol, 72, '#5ee8c8', r === 1));
      make('div', 'st-compare-label', mine, `DIAL ${r + 1}`);
      make('div', 'st-compare-arrow', line, '=');
      for (const choice of row.choices) {
        const button = make('button', 'st-compare-choice', line);
        button.appendChild(glyphCanvas(choice, 62, '#e6eef6'));
        make('div', 'st-compare-label', button, `S-${choice}`);
        button.addEventListener('pointerdown', (event) => { event.preventDefault(); this.pick(r, row, choice, button); });
      }
    });
    this.status = make('div', 'st-compare-status', this.root, ASK);
    this.lay();
  }

  private pick(r: number, row: CompareRow, choice: number, button: HTMLElement): void {
    if (this.solved[r]) return;
    if (choice !== row.symbol) {
      // (it shakes, and says how near it was; try again)
      button.classList.remove('is-wrong');
      void button.offsetWidth;
      button.classList.add('is-wrong');
      this.say(Math.floor(choice / 100) === Math.floor(row.symbol / 100) ? 'Close: the same outline, different marks' : 'No match', 1.8);
      this.onWrong?.();
      return;
    }
    this.solved[r] = true;
    button.classList.add('is-right');
    this.rows[r].classList.add('is-solved');
    this.lay();
    this.onSolved?.(r);
    const last = this.done;
    this.say(last ? 'All three match' : 'Match', last ? 9 : NEXT_AFTER);
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => { if (last) this.hide(); else { this.now = this.solved.indexOf(false); this.lay(); } }, (last ? CLOSE_AFTER : NEXT_AFTER) * 1000);
  }

  /** What it says under the picks, for a while; then what it asks. */
  private say(text: string, seconds: number): void {
    this.status.textContent = text;
    this.status.classList.add('is-said');
    window.clearTimeout(this.said);
    this.said = window.setTimeout(() => { this.status.textContent = ASK; this.status.classList.remove('is-said'); }, seconds * 1000);
  }

  /** The dial asked now shown, those solved lit. */
  private lay(): void {
    this.rows.forEach((row, r) => { row.hidden = r !== this.now; });
    this.dials.forEach((dial, r) => { dial.classList.toggle('is-now', r === this.now && !this.solved[r]); dial.classList.toggle('is-solved', this.solved[r]); });
  }

  get open(): boolean { return !this.root.hidden; }
  get done(): boolean { return this.solved.every(Boolean); }
  show(): void { this.root.hidden = false; }
  hide(): void { this.root.hidden = true; }
  dispose(): void { window.clearTimeout(this.timer); window.clearTimeout(this.said); this.root.remove(); }
}
