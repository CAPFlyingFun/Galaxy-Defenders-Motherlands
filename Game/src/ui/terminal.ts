// ============================================================================
// terminal.ts -- A TERMINAL THE PLAYER USES: a list of reports, a notice to open, a signal that draws itself, and one thing
// to do about it. Mary's at A.R.C.H. headquarters first (Scene 4); any later chapter fills one with its own words.
//
// TWO PICTURES OF THE SAME THING, always the same:
//   THE PANEL   on the phone's screen, laid out for a thumb: every place to tap is at least 44 points tall, the button that
//               matters is at the lower right, where the right thumb rests. It sits right of the middle and leaves the bottom
//               of the screen to the subtitles, so whoever is at the terminal is seen beside it.
//   THE SCREEN  `screen`, a small canvas of the same view, for the monitor in the room: whatever stands there shows it
//               (`onScreen` says when it was drawn again).
//
// It knows nothing of the story: it is FILLED (`fill`, `setNotice`), SHOWN (`open`, `show`), and TELLS what was tapped
// (`onNotice`, `onAction`, `onClose`). It can be closed with ✕ at any time and opened again as it was.
//
//     const t = new Terminal(overlay.top);
//     t.fill('EXPEDITION REPORTS', [{ time: '06:30', text: '...' }]);
//     t.setNotice({ notice: '1 unsorted signal', received: '...', report: { title, signal, lines }, action: 'TRACE', working: 'TRACING' });
//     t.onNotice = () => t.show('signal');
//     t.onAction = () => t.show('working');
//     t.open();
// ============================================================================
import './terminal.css';
import type { ScanReport } from '../story/contracts';
import { SignalPicture } from '../story/cinema/signalPicture';

/** One line of the list. With no time it is a remark after the last (what has not happened since). */
export interface TerminalReport { readonly time: string; readonly text: string }
/** Something that came in: what the list says of it, what it is when opened, the word on its button and the word once that is under way. */
export interface TerminalNotice { readonly notice: string; readonly received: string; readonly report: ScanReport; readonly action: string; readonly working: string }
export type TerminalView = 'reports' | 'signal' | 'working';

/** The small screen's own size, and how often it is drawn again while something on it moves (times a second). */
const SCREEN = Object.freeze({ wide: 640, tall: 380, often: 14 });
const INK = Object.freeze({ teal: '#5ee8c8', amber: '#ffb347', text: '#eaf6f4', faint: 'rgba(200, 226, 232, 0.62)' });
/** The A.R.C.H. mark, on a square of 512 (as scripts/make_arch_emblem.py draws it). */
const MARK = 'M256 40 410 318H102Z M256 95 202 193H310Z M193 210H319L364 291H321L256 236 191 291H148Z';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  parent.appendChild(node);
  return node;
}
/** A place to tap: it answers the finger's touch, and nothing under it hears it. */
function tap(node: HTMLElement, act: () => void): void {
  node.addEventListener('pointerdown', (event) => { event.preventDefault(); event.stopPropagation(); act(); });
  // (a keyboard's Enter or space on it)
  node.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); act(); } });
}

export class Terminal {
  readonly screen = document.createElement('canvas');
  /** The small screen was drawn again. */
  onScreen: (() => void) | null = null;
  /** The notice was tapped; its button was tapped; the panel was closed with ✕; the signal begins again (to be heard). */
  onNotice: (() => void) | null = null;
  onAction: (() => void) | null = null;
  onClose: (() => void) | null = null;
  onRound: (() => void) | null = null;

  private readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly back: HTMLButtonElement;
  private readonly list: HTMLElement;
  private readonly noticeRow: HTMLButtonElement;
  private readonly noticeWords: HTMLElement;
  private readonly noticeTime: HTMLElement;
  private readonly signalBox: HTMLElement;
  private readonly signalFacts: HTMLElement;
  private readonly actionButton: HTMLButtonElement;
  private readonly g: CanvasRenderingContext2D | null;
  private name = '';
  private reports: readonly TerminalReport[] = [];
  private rows: HTMLElement[] = [];
  private notice: TerminalNotice | null = null;
  private picture: SignalPicture | null = null;
  private viewNow: TerminalView = 'reports';
  private marked: number | null = null;
  private time = 0;
  private rounds = -1;
  private sinceDrawn = Infinity;

  /** `host`: the layer it goes in (over the game's controls). */
  constructor(host: HTMLElement) {
    this.screen.width = SCREEN.wide; this.screen.height = SCREEN.tall;
    this.g = this.screen.getContext('2d');
    this.root = make('div', 'tm-panel', host);
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.addEventListener('pointerdown', (event) => event.stopPropagation());
    const head = make('div', 'tm-head', this.root);
    this.back = make('button', 'tm-back', head, '‹');
    this.back.setAttribute('aria-label', 'Back to the reports');
    tap(this.back, () => this.show('reports'));
    const mark = make('div', 'tm-mark', head);
    mark.innerHTML = `<svg viewBox="90 30 332 298" aria-hidden="true"><path fill-rule="evenodd" d="${MARK}"/></svg>`;
    this.title = make('div', 'tm-title', head);
    const close = make('button', 'tm-close', head, '✕');
    close.setAttribute('aria-label', 'Close');
    tap(close, () => { this.close(); this.onClose?.(); });
    const body = make('div', 'tm-body', this.root);
    this.list = make('div', 'tm-list', body);
    this.signalBox = make('div', 'tm-signal', body);
    this.signalFacts = make('div', 'tm-facts', this.signalBox);
    this.noticeRow = make('button', 'tm-notice', this.root);
    make('span', 'tm-notice-dot', this.noticeRow);
    this.noticeWords = make('span', 'tm-notice-words', this.noticeRow);
    this.noticeTime = make('span', 'tm-notice-time', this.noticeRow);
    make('span', 'tm-notice-open', this.noticeRow, 'OPEN');
    tap(this.noticeRow, () => this.onNotice?.());
    this.actionButton = make('button', 'tm-action', this.root);
    tap(this.actionButton, () => { if (this.viewNow === 'signal') this.onAction?.(); });
    this.layOut();
  }

  // ---- FILLING IT ------------------------------------------------------------------------------------------------------

  /** Its title and its list, oldest first. */
  fill(title: string, reports: readonly TerminalReport[]): void {
    this.name = title; this.reports = reports;
    this.list.replaceChildren();
    this.rows = reports.map((r) => {
      const row = make('div', r.time ? 'tm-row' : 'tm-row is-remark', this.list);
      make('span', 'tm-time', row, r.time);
      make('span', 'tm-dot', row);
      make('span', 'tm-text', row, r.text);
      return row;
    });
    this.marked = null;
    this.layOut();
  }

  /** Something that came in, blinking under the list (null: nothing). */
  setNotice(notice: TerminalNotice | null): void {
    this.notice = notice;
    this.picture?.canvas.remove();
    this.picture = null;
    if (notice) {
      this.noticeWords.textContent = notice.notice;
      this.noticeTime.textContent = notice.received;
      if (notice.report.signal) {
        this.picture = new SignalPicture(notice.report.signal, 1080, 250, INK.amber);
        this.picture.canvas.className = 'tm-wave';
        this.signalBox.insertBefore(this.picture.canvas, this.signalFacts);
      }
      this.signalFacts.replaceChildren(...notice.report.lines.map((line) => { const n = document.createElement('span'); n.className = 'tm-fact'; n.textContent = line; return n; }));
    }
    this.layOut();
  }

  /** One line of the list picked out (by its place in it), or none. */
  mark(index: number | null): void { this.marked = index; this.rows.forEach((row, k) => row.classList.toggle('is-marked', k === index)); this.sinceDrawn = Infinity; }

  // ---- SHOWING IT ------------------------------------------------------------------------------------------------------

  get view(): TerminalView { return this.viewNow; }
  get isOpen(): boolean { return !this.root.hidden; }

  /** What it shows, on the panel and on the small screen alike. */
  show(view: TerminalView): void {
    if (view !== this.viewNow) { this.viewNow = view; this.time = 0; this.rounds = -1; }
    this.layOut();
  }
  open(): void { this.root.hidden = false; this.sinceDrawn = Infinity; }
  close(): void { this.root.hidden = true; }

  private layOut(): void {
    const v = this.viewNow, n = this.notice;
    this.title.textContent = v === 'reports' ? this.name : n?.report.title ?? this.name;
    this.back.hidden = v !== 'signal';
    this.list.hidden = v !== 'reports';
    this.signalBox.hidden = v === 'reports';
    this.noticeRow.hidden = v !== 'reports' || !n;
    this.actionButton.hidden = v === 'reports' || !n;
    this.actionButton.textContent = v === 'working' ? n?.working ?? '' : n?.action ?? '';
    this.actionButton.classList.toggle('is-working', v === 'working');
    this.root.dataset.view = v;
    this.sinceDrawn = Infinity;
  }

  /** Once a frame of play: the signal draws itself, the notice blinks. */
  step(dt: number): void {
    this.time += dt; this.sinceDrawn += dt;
    const signal = this.notice?.report.signal, drawing = this.viewNow === 'signal' && signal;
    if (drawing) {
      const round = Math.floor(this.time / (signal.beats.length * signal.beat + signal.rest));
      if (round !== this.rounds) { this.rounds = round; this.onRound?.(); }
    }
    const moving = this.viewNow !== 'reports' || this.notice !== null;
    if (this.sinceDrawn < 1 / SCREEN.often || (!moving && this.sinceDrawn !== Infinity)) return;
    this.sinceDrawn = 0;
    if (drawing) this.picture?.draw(this.time);
    this.drawScreen();
    this.onScreen?.();
  }

  // ---- THE SMALL SCREEN: the same, drawn larger than life, for a monitor seen from across a desk ------------------------------

  private drawScreen(): void {
    const g = this.g, w = SCREEN.wide, h = SCREEN.tall, v = this.viewNow, n = this.notice;
    if (!g) return;
    const back = g.createLinearGradient(0, 0, 0, h);
    back.addColorStop(0, '#0b2233'); back.addColorStop(1, '#10344a');
    g.fillStyle = back; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(94, 232, 200, 0.12)'; g.fillRect(0, 0, w, 52);
    g.fillStyle = 'rgba(94, 232, 200, 0.55)'; g.fillRect(0, 51, w, 2);
    g.save(); g.translate(14, 8); g.scale(0.105, 0.105); g.fillStyle = INK.teal; g.fill(new Path2D(MARK), 'evenodd'); g.restore();
    g.textBaseline = 'middle';
    g.fillStyle = INK.text; g.font = '700 20px system-ui, -apple-system, sans-serif';
    g.fillText(this.title.textContent ?? '', 68, 27, w - 84);
    const blink = 0.5 + 0.5 * Math.cos(this.time * 4.2);
    if (v === 'reports') {
      const gap = n ? 43 : 52;
      this.reports.forEach((r, k) => {
        const y = 82 + k * gap, on = this.marked === k;
        if (on) { g.fillStyle = 'rgba(255, 179, 71, 0.18)'; g.fillRect(10, y - 19, w - 20, 38); }
        g.strokeStyle = 'rgba(94, 232, 200, 0.4)'; g.lineWidth = 2; g.setLineDash(r.time ? [] : [4, 5]);
        if (k) { g.beginPath(); g.moveTo(112, y - gap + 7); g.lineTo(112, y - 7); g.stroke(); }
        g.setLineDash([]);
        g.fillStyle = r.time ? INK.teal : INK.amber; g.font = '700 21px ui-monospace, "SF Mono", Menlo, monospace'; g.fillText(r.time, 22, y);
        g.beginPath(); g.arc(112, y, 5.5, 0, 7); if (r.time) g.fill(); else { g.strokeStyle = INK.amber; g.stroke(); }
        g.fillStyle = r.time ? INK.text : INK.amber; g.font = '500 20px system-ui, -apple-system, sans-serif'; g.fillText(r.text, 132, y, w - 148);
      });
      if (n) {
        g.fillStyle = `rgba(255, 179, 71, ${0.14 + 0.2 * blink})`; g.fillRect(12, h - 74, w - 24, 58);
        g.strokeStyle = `rgba(255, 179, 71, ${0.5 + 0.5 * blink})`; g.lineWidth = 2.5; g.strokeRect(12, h - 74, w - 24, 58);
        g.fillStyle = INK.amber; g.globalAlpha = 0.35 + 0.65 * blink; g.beginPath(); g.arc(40, h - 45, 8, 0, 7); g.fill(); g.globalAlpha = 1;
        g.fillStyle = '#fff1d8'; g.font = '700 23px system-ui, -apple-system, sans-serif'; g.fillText(n.notice, 62, h - 44);
        g.fillStyle = 'rgba(255, 241, 216, 0.75)'; g.font = '500 19px system-ui, -apple-system, sans-serif'; g.textAlign = 'right'; g.fillText(n.received, w - 28, h - 44); g.textAlign = 'left';
      }
    } else if (v === 'signal') {
      g.strokeStyle = 'rgba(94, 232, 200, 0.13)'; g.lineWidth = 1.5;
      for (let x = 20; x <= w - 20; x += 50) { g.beginPath(); g.moveTo(x, 76); g.lineTo(x, 286); g.stroke(); }
      for (let y = 76; y <= 286; y += 42) { g.beginPath(); g.moveTo(20, y); g.lineTo(w - 20, y); g.stroke(); }
      if (this.picture) g.drawImage(this.picture.canvas, 20, 96, w - 40, 170);
      g.fillStyle = INK.faint; g.font = '600 21px system-ui, -apple-system, sans-serif'; g.fillText((n?.report.lines ?? []).join('   ·   '), 24, 332);
      g.fillStyle = INK.teal; g.fillRect(w - 168, 308, 146, 48);
      g.fillStyle = '#062019'; g.font = '800 23px system-ui, -apple-system, sans-serif'; g.textAlign = 'center'; g.fillText(n?.action ?? '', w - 95, 333); g.textAlign = 'left';
    } else {
      // under way: the word high on the screen (a camera beside a face sees a screen's upper half), and rings going out under it
      const cx = w / 2, cy = 244;
      for (let k = 0; k < 4; k++) { const r = ((this.time * 62 + k * 55) % 220); g.strokeStyle = `rgba(94, 232, 200, ${0.55 * (1 - r / 220)})`; g.lineWidth = 4; g.beginPath(); g.ellipse(cx, cy, r * 1.35, r * 0.6, 0, 0, 7); g.stroke(); }
      g.fillStyle = INK.amber; g.beginPath(); g.arc(cx, cy, 8, 0, 7); g.fill();
      g.fillStyle = 'rgba(11, 34, 51, 0.86)'; g.fillRect(cx - 200, 66, 400, 104);
      g.fillStyle = '#f4fffc'; g.font = '800 64px system-ui, -apple-system, sans-serif'; g.textAlign = 'center'; g.fillText(n?.working ?? '', cx, 112); g.textAlign = 'left';
      g.fillStyle = 'rgba(94, 232, 200, 0.25)'; g.fillRect(cx - 160, 154, 320, 6);
      g.fillStyle = INK.teal; g.fillRect(cx - 160 + 220 * (0.5 + 0.5 * Math.sin(this.time * 2.4)), 154, 100, 6);
    }
  }

  dispose(): void { this.root.remove(); this.onScreen = this.onNotice = this.onAction = this.onClose = this.onRound = null; }
}
