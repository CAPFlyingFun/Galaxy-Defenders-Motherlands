// ============================================================================
// comparePanel.ts -- THE CHAMBER'S EASY PUZZLE: COMPARE THE SYMBOLS WITH EARLIER FINDS (the prologue's Scene 2).
//
// Joshua's opening demo, Draft 1, Scene 2: "compare the symbols with earlier finds (an easy introductory puzzle)".
// The A.R.C.H. scanner lays the three symbols scanned on the column beside symbols from the passage's walls, and the
// player picks, for each, the one from the passage that is EXACTLY the same. Each row has three to choose from: the
// match, a NEAR-MATCH (the same outer shape, different marks inside: the passage's S-109 beside S-101, as the second
// wall's scan said) and another. A wrong pick only shakes and says "no match" (never a fail); a right one ticks the
// row and its symbol lights on the column. Three right: done.
//
// It sits where the scanner's display does (over her vitals card, top left, in the story's top layer: no control is
// drawn over it), and it can be closed (✕) to look round and opened again at the mechanism. Every symbol is drawn by
// story/glyphs.ts from its number, the same drawing as on the walls.
// ============================================================================

import './comparePanel.css';
import { drawGlyph } from '../story/glyphs';

/** One row: the column's symbol, and the passage symbols to choose from (one of them the same number). */
export interface CompareRow { readonly symbol: number; readonly choices: readonly number[] }

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  parent.appendChild(node);
  return node;
}

/** A symbol on a small canvas (drawn at twice its size for the phone's sharp screen). */
function glyphCanvas(seed: number, size: number, colour: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 2;
  canvas.style.width = canvas.style.height = `${size}px`;
  const g = canvas.getContext('2d');
  if (g) { g.strokeStyle = g.fillStyle = colour; drawGlyph(g, seed, size, size, size * 1.5); }
  return canvas;
}

export class ComparePanel {
  private readonly root: HTMLElement;
  private readonly solved: boolean[];
  /** A row solved (its index, 0..2): the chapter lights that symbol. */
  onSolved: ((row: number) => void) | null = null;
  /** A wrong pick (the chapter plays its buzz). */
  onWrong: (() => void) | null = null;
  /** All three solved. */
  onDone: (() => void) | null = null;
  /** Closed with ✕ before it was done. */
  onClosed: (() => void) | null = null;

  constructor(host: HTMLElement, rows: readonly CompareRow[]) {
    this.solved = rows.map(() => false);
    this.root = make('div', 'st-compare', host);
    this.root.hidden = true;
    // (its touches are its own: none reach the game under it)
    this.root.addEventListener('pointerdown', (event) => event.stopPropagation());
    const head = make('div', 'st-compare-head', this.root);
    make('div', 'st-compare-title', head, 'A.R.C.H. SCANNER · COMPARE WITH EARLIER FINDS');
    const close = make('button', 'st-compare-close', head, '✕');
    close.addEventListener('pointerdown', (event) => { event.preventDefault(); this.hide(); this.onClosed?.(); });
    make('div', 'st-compare-hint', this.root, 'Tap the passage symbol that is exactly the same');
    rows.forEach((row, r) => {
      const line = make('div', 'st-compare-row', this.root);
      const mine = make('div', 'st-compare-mine', line);
      mine.appendChild(glyphCanvas(row.symbol, 40, '#5ee8c8'));
      make('div', 'st-compare-label', mine, `COLUMN ${r + 1}`);
      make('div', 'st-compare-arrow', line, '→');
      const status = make('div', 'st-compare-status', line, '');
      for (const choice of row.choices) {
        const button = make('button', 'st-compare-choice', line);
        button.appendChild(glyphCanvas(choice, 34, '#d9e4f0'));
        make('div', 'st-compare-label', button, `S-${choice}`);
        // (the choices before the row's status, which says how a pick went)
        line.insertBefore(button, status);
        button.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          if (this.solved[r]) return;
          if (choice === row.symbol) {
            this.solved[r] = true;
            button.classList.add('is-right');
            line.classList.add('is-solved');
            status.textContent = '✓';
            this.onSolved?.(r);
            if (this.solved.every(Boolean)) window.setTimeout(() => { this.hide(); this.onDone?.(); }, 900);
          } else {
            // (a near-match or another: it shakes, and says so; try again)
            button.classList.remove('is-wrong');
            void button.offsetWidth;
            button.classList.add('is-wrong');
            status.textContent = choice - (choice % 100) === row.symbol - (row.symbol % 100) ? 'close · not the same' : 'no match';
            window.setTimeout(() => { if (!this.solved[r]) status.textContent = ''; }, 1500);
            this.onWrong?.();
          }
        });
      }
    });
  }

  get open(): boolean { return !this.root.hidden; }
  get done(): boolean { return this.solved.every(Boolean); }
  show(): void { this.root.hidden = false; }
  hide(): void { this.root.hidden = true; }
  dispose(): void { this.root.remove(); }
}
