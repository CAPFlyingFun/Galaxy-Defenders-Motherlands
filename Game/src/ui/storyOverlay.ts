// ============================================================================
// storyOverlay.ts -- WHAT THE STORY PUTS ON SCREEN (the prologue first; every chapter after it).
//
//   FADE         the whole screen black, faded in and out.
//   TIME CARD    a line of capitals in the middle of the black, typed out: DAY 9 | 07:42 | A.R.C.H. EXPEDITION SITE.
//   BARS         slim black bars that slide in above and below with a cinematic moment, and out again (`setCinematic`).
//   SUBTITLE     who speaks and what they say. HOW it is heard is told at a glance, by its colour and its mark (contracts.ts
//                `LineVia`): face to face; over the radio (teal, waves); a radio breaking up (the same, its words cutting out);
//                a saved recording (rose, a play mark and a line that runs along as it plays); a device's own voice (its
//                screen's letters). WHERE it is: low in the middle in a cinematic moment; in play, in the widest free
//                space between the controls, wherever the player has put them (`fitSubtitle`): never under a thumb.
//   OBJECTIVE    along the top, small: how far it is, its name, and a line under it. Ticked off when done, then gone.
//   HINT         under the objective for a few seconds: how a control works, the first time it is needed.
//   SCANNING     a bar in the middle while the scanner reads, then the scanner's DISPLAY: symbols (known in teal with their
//                numbers, unknown with a "?"), or THE SIGNAL drawing itself, and a few lines. A tap closes it. OVER THE
//                VITALS CARD, top left (Joshua, 2026-11-22: in the middle "the UI does kind of get in the way"). A WARNING
//                is the same display in amber.
//   SCENE CHIP   a scene's heading over the play itself, small, top middle, fading: "07:51 · THE CHAMBER".
//   TITLE        the game's title on the black, struck by the signal's own beats (story/cinema/titleReveal.ts); and a
//                CHAPTER'S CARD in the same letters: CHAPTER 1 / MARY, with lines and buttons under it.
//   END CARD     a heading, lines and buttons.
//
// Nothing here takes a touch but the scanner's display, a card's buttons and the minimap (ui/miniMap.ts): the game is
// played through it. TWO LAYERS: the subtitles, objective and hints are made before the game's controls (main.ts), so every
// control is drawn over them; the scanner's display, the cards and the minimap are in the TOP layer (`top`), put after the
// controls by `liftAbove`, so no button is drawn over them.
// ============================================================================

import './storyOverlay.css';
import { scannerCanvas, type Inscription } from '../story/glyphs';
import type { LineVia, ScanReport } from '../story/contracts';
import { SignalPicture } from '../story/cinema/signalPicture';
import { signalBeat } from '../story/cinema/signalBeat';
import { TitleReveal } from '../story/cinema/titleReveal';

/** What stands beside a name for how it is heard: drawn, so it is the same on every phone. */
const MARKS: Readonly<Record<LineVia, string>> = {
  person: '',
  radio: '<svg viewBox="0 0 22 14"><circle cx="3" cy="7" r="1.8" fill="currentColor"/><path d="M7 3.500A5 5 0 0 1 7 10.500"/><path d="M11 1.800A8 8 0 0 1 11 12.200"/><path d="M15 .5A10.500 10.500 0 0 1 15 13.500"/></svg>',
  broken: '<svg viewBox="0 0 22 14"><circle cx="3" cy="7" r="1.8" fill="currentColor"/><path d="M7 3.500A5 5 0 0 1 7 10.500M11 1.800A8 8 0 0 1 12.900 5M12.900 9.200A8 8 0 0 1 11 12.200M15 .5L16.800 2.600M18 9.500A10.500 10.500 0 0 1 16.900 11.800"/></svg>',
  recording: '<svg viewBox="0 0 22 14"><path d="M4 1.500L14 7L4 12.500Z" fill="currentColor"/></svg>',
  device: '<svg viewBox="0 0 22 14"><path d="M2 5V1.500H6M16 1.500H20V5M20 9V12.500H16M6 12.500H2V9M6 7H16"/></svg>',
};
/** ...and in words, for the ones a mark alone might not say. */
const VIA_WORDS: Readonly<Record<LineVia, string>> = { person: '', radio: 'RADIO', broken: 'RADIO', recording: 'MESSAGE', device: '' };


function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  parent.appendChild(node);
  return node;
}

/** A button on a card, and what it does. */
export interface CardButton { readonly label: string; act(): void }

/** GAME TUNING of the subtitle's place (pixels). */
const SUBTITLE = {
  /** As wide as it may get: in play, and in a cinematic moment. */
  wide: 470, cinematicWide: 660,
  /** The narrowest worth reading in, and the shade's two ends, where no words are. */
  least: 190, ends: 40,
  /** Kept off the controls, and off the bottom of the screen. */
  room: 10, up: 12,
} as const;
/** An objective ticked off stays this long (seconds). */
const DONE_SECONDS = 2.6;

export class StoryOverlay {
  private readonly root: HTMLElement;
  /** The layer drawn over the game's controls (the display, the cards, the minimap): see `liftAbove`. */
  readonly top: HTMLElement;
  private readonly host: HTMLElement;
  private readonly fadeLayer: HTMLElement;
  private readonly timeCard: HTMLElement;
  private readonly subtitle: HTMLElement;
  private readonly subtitleMark: HTMLElement;
  private readonly subtitleWho: HTMLElement;
  private readonly subtitleVia: HTMLElement;
  private readonly subtitleText: HTMLElement;
  private readonly objective: HTMLElement;
  private readonly objectiveTitle: HTMLElement;
  private readonly objectiveLabel: HTMLElement;
  private distanceShown = '';
  private readonly objectiveLine: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly scanBar: HTMLElement;
  private readonly scanFill: HTMLElement;
  private readonly scanWords: HTMLElement;
  private readonly display: HTMLElement;
  private readonly card: HTMLElement;
  private readonly chapterBlack: HTMLElement;
  private readonly chip: HTMLElement;
  private readonly title: TitleReveal;
  /** (a chapter's own card: in the top layer, over everything) */
  private readonly chapterTitle: TitleReveal;
  private cinematic = false;
  private chipTimer = 0;
  private hintTimer = 0;
  private doneTimer = 0;
  private cardTimer = 0;
  private typing = 0;
  private displayClose: (() => void) | null = null;
  /** (the phone turned, the page resized: a line on screen finds its place again) */
  private readonly resized = new ResizeObserver(() => { if (!this.subtitle.hidden) this.fitSubtitle(); });

  constructor(host: HTMLElement) {
    this.host = host;
    this.root = make('div', 'st-root', host);
    make('div', 'st-bar is-above', this.root);
    make('div', 'st-bar is-below', this.root);
    this.fadeLayer = make('div', 'st-fade', this.root);
    this.timeCard = make('div', 'st-timecard', this.root);
    this.title = new TitleReveal(this.root);
    this.chip = make('div', 'st-chip', this.root);
    this.subtitle = make('div', 'st-sub', this.root);
    const who = make('div', 'st-sub-top', this.subtitle);
    this.subtitleMark = make('span', 'st-sub-mark', who);
    this.subtitleWho = make('span', 'st-sub-who', who);
    this.subtitleVia = make('span', 'st-sub-via', who);
    this.subtitleText = make('div', 'st-sub-text', this.subtitle);
    // (the hint under the objective, however many lines that has)
    const way = make('div', 'st-way', this.root);
    this.objective = make('div', 'st-objective', way);
    this.objectiveLabel = make('div', 'st-objective-label', this.objective, 'OBJECTIVE');
    this.objectiveTitle = make('div', 'st-objective-title', this.objective);
    this.objectiveLine = make('div', 'st-objective-line', this.objective);
    this.hint = make('div', 'st-hint', way);
    this.scanBar = make('div', 'st-scanbar', this.root);
    this.scanWords = make('div', 'st-scanbar-words', this.scanBar, 'SCANNING');
    const track = make('div', 'st-scanbar-track', this.scanBar);
    this.scanFill = make('div', 'st-scanbar-fill', track);
    this.top = make('div', 'st-root st-top', host);
    this.display = make('div', 'st-display', this.top);
    this.chapterBlack = make('div', 'st-chapter-black', this.top);
    this.chapterTitle = new TitleReveal(this.top);
    this.card = make('div', 'st-card', this.top);
    for (const node of [this.timeCard, this.chip, this.subtitle, this.objective, this.hint, this.scanBar, this.display, this.chapterBlack, this.card]) node.hidden = true;
    // (the scanner's display closes at a tap anywhere on it)
    this.display.addEventListener('pointerdown', (event) => { event.stopPropagation(); this.displayClose?.(); });
    this.resized.observe(this.root);
  }

  /** Put the top layer after everything else in the page's UI (call once the game's controls are made). */
  liftAbove(): void { this.host.appendChild(this.top); }

  // ---- THE PICTURE: black, bars --------------------------------------------------------------------------------------------

  /** A cinematic moment: the bars slide in, the objective and hints fade away with the game's buttons (the subtitles stay). */
  setCinematic(on: boolean): void {
    if (on === this.cinematic) return;
    this.cinematic = on;
    this.root.classList.toggle('is-cinematic', on);
    this.top.classList.toggle('is-cinematic', on);
    if (!this.subtitle.hidden) this.fitSubtitle();
  }

  /** The screen faded to black (1) or clear (0), over `seconds`. (Black: the game's buttons go with it, but the gear.) */
  fade(to: number, seconds: number): void {
    this.fadeLayer.style.transition = `opacity ${seconds}s ease`;
    this.fadeLayer.style.opacity = String(to);
    this.root.classList.toggle('is-black', to >= 1);
  }

  // ---- HEADINGS --------------------------------------------------------------------------------------------------------------

  /** The time card typed out in the middle of the screen, its parts between `|` (null: gone, faded). */
  showTimeCard(text: string | null): void {
    window.clearInterval(this.typing);
    if (text === null) { this.timeCard.classList.add('is-going'); this.typing = window.setTimeout(() => { this.timeCard.hidden = true; this.timeCard.classList.remove('is-going'); }, 700); return; }
    this.timeCard.hidden = false;
    this.timeCard.classList.remove('is-going');
    // (every letter is there from the start, unseen, so the line does not shift as it is typed)
    this.timeCard.replaceChildren();
    const letters: HTMLElement[] = [];
    text.split('|').forEach((part, k) => {
      if (k > 0) letters.push(make('i', 'st-timecard-bar', this.timeCard));
      for (const c of part.trim()) letters.push(make('span', '', this.timeCard, c === ' ' ? '\u00a0' : c));
    });
    let shown = 0;
    this.typing = window.setInterval(() => {
      letters[shown - 1]?.classList.remove('is-last');
      if (shown >= letters.length) { window.clearInterval(this.typing); return; }
      letters[shown].classList.add('is-on', 'is-last');
      shown++;
    }, 42);
  }

  /** A scene's heading over the play, small at the top, for `seconds` (then it fades). */
  showChip(text: string, seconds: number): void {
    window.clearTimeout(this.chipTimer);
    this.chip.textContent = text;
    this.chip.hidden = false;
    this.chip.classList.remove('is-going');
    this.chipTimer = window.setTimeout(() => {
      this.chip.classList.add('is-going');
      this.chipTimer = window.setTimeout(() => { this.chip.hidden = true; }, 900);
    }, seconds * 1000);
  }

  /**
   * THE TITLE on the black: its lines, the last the big one (null: gone, faded). With the pulse going (caveSounds.ts
   * `setPulse`) it waits for the pulse to come round and is struck by it: 3 to 5 seconds from here until all of it is there.
   */
  showTitle(lines: readonly string[] | null): void { if (lines === null) this.title.hide(); else this.title.show(lines); }

  /** A CHAPTER'S CARD on its own black, over everything: `CHAPTER 1: MARY`, then lines and buttons under it. */
  showChapter(heading: string, lines: readonly string[] = [], buttons: readonly CardButton[] = []): void {
    const [number, ...name] = heading.split(':');
    this.chapterBlack.hidden = false;
    void this.chapterBlack.offsetWidth;   // (so its fade begins from nothing)
    this.chapterBlack.classList.add('is-on');
    this.chapterTitle.chapter(number.trim(), name.join(':').trim() || number.trim());
    window.clearTimeout(this.cardTimer);
    this.card.hidden = true;
    if (lines.length || buttons.length) this.cardTimer = window.setTimeout(() => { this.fillCard('', lines, buttons); this.card.className = 'st-card is-chapter'; this.card.hidden = false; }, 3200);
  }

  // ---- WHAT IS SAID --------------------------------------------------------------------------------------------------------------

  /** A line spoken: who, what, and how it is heard (`via`; true and false, the older call: over the radio or not). Null clears it. */
  say(who: string | null, text = '', via: LineVia | boolean = 'person'): void {
    if (who === null) { this.subtitle.hidden = true; return; }
    const how: LineVia = via === true ? 'radio' : via === false ? 'person' : via;
    this.subtitle.className = `st-sub is-${how}`;
    this.subtitleMark.innerHTML = MARKS[how];
    this.subtitleWho.textContent = who;
    this.subtitleVia.textContent = VIA_WORDS[how];
    this.subtitleText.textContent = text;
    // (a radio breaking up: its words cut out one by one, each in its own time)
    if (how === 'broken') {
      this.subtitleText.replaceChildren();
      text.split(' ').forEach((w, k) => { const s = make('span', 'st-sub-broken', this.subtitleText, `${w} `); s.style.animationDelay = `${-((k * 0.37) % 1.7).toFixed(2)}s`; });
    }
    this.subtitle.hidden = false;
    this.fitSubtitle();
  }

  /**
   * WHERE THE SUBTITLE GOES. In a cinematic moment the controls are gone: low in the middle, over the lower bar. In play: where
   * it can lie lowest, in the fewest lines, without touching a control, looked for as they are NOW (the player can move and
   * size them all in Edit controls): along the bottom between the sticks and the buttons on his phone; on a small one, over them.
   */
  private fitSubtitle(): void {
    const s = this.subtitle.style, W = this.root.clientWidth, H = this.root.clientHeight;
    if (!W || !H) return;
    const box = this.root.getBoundingClientRect(), safe = getComputedStyle(this.root), edge = (name: string): number => parseFloat(safe.getPropertyValue(name)) || 0;
    const put = (left: number, right: number, bottom: number, most: number): void => {
      const wide = Math.min(most, right - left), middle = Math.max(left + wide / 2, Math.min(right - wide / 2, W / 2));
      s.width = `${Math.round(wide)}px`; s.left = `${Math.round(middle - wide / 2)}px`; s.bottom = `${Math.round(bottom)}px`;
    };
    const low = edge('padding-left'), high = W - edge('padding-right'), floor = edge('padding-bottom');
    if (this.cinematic || this.root.classList.contains('is-black')) { put(low, high, Math.max(floor, H * 0.066) + 10, Math.min(SUBTITLE.cinematicWide, W * 0.76)); return; }
    const taken: DOMRect[] = [];
    for (const n of this.host.querySelectorAll<HTMLElement>('.gd-hud *, .st-card, .st-map, .st-objective, .st-hint, .st-display')) {
      if (n.classList.contains('gd-crosshair') || n.closest('[hidden], .gd-settings, .gd-debug, .is-away')) continue;
      const r = n.getBoundingClientRect();
      if (r.width < 8 || r.height < 8 || r.width > W * 0.6) continue;
      const look = getComputedStyle(n);
      if (look.visibility !== 'hidden' && look.opacity !== '0') taken.push(r);
    }
    // (how long the words are on one line: how many lines they need in any width)
    const text = this.subtitleText;
    s.width = 'max-content';
    const long = text.offsetWidth * 1.08, row = parseFloat(getComputedStyle(text).lineHeight) || 21, rest = this.subtitle.offsetHeight - text.offsetHeight;
    let best = { cost: Infinity, left: low, right: high, up: floor + SUBTITLE.up };
    for (let up = floor + SUBTITLE.up; up < H * 0.72; up += 12) {
      const y1 = box.bottom - up;
      // the widest stretch free of everything, for as many lines as the words then need
      for (let rows = 1; rows <= 6; rows++) {
        const y0 = y1 - rest - rows * row;
        if (y0 < box.top) break;
        const blocks = taken.filter((r) => r.bottom > y0 && r.top < y1).map((r) => [r.left - box.left - SUBTITLE.room, r.right - box.left + SUBTITLE.room] as const).sort((p, q) => p[0] - q[0]);
        let from = low, a = 0, b = 0;
        for (const [p, q] of [...blocks, [high, high] as const]) { if (p - from > b - a) { a = from; b = p; } from = Math.max(from, q); }
        const wide = Math.min(b - a, SUBTITLE.wide);
        if (wide < SUBTITLE.least || long / (wide - SUBTITLE.ends) > rows) continue;
        // (low and in few lines is best; each line more is worth about 80 pixels of height)
        const cost = rows + (up - floor) / 80;
        if (cost < best.cost) best = { cost, left: a, right: b, up };
        break;
      }
    }
    put(best.left, best.right, best.up, SUBTITLE.wide);
  }

  // ---- WHAT TO DO ----------------------------------------------------------------------------------------------------------------

  /** How far the objective is, metres along the way (null: not shown). */
  setDistance(metres: number | null): void {
    const text = metres === null ? 'OBJECTIVE' : `OBJECTIVE · ${Math.round(metres)} m`;
    if (text !== this.distanceShown) { this.distanceShown = text; this.objectiveLabel.textContent = text; }
  }

  /** The objective (null: none), and the line under it. */
  setObjective(title: string | null, line = ''): void {
    window.clearTimeout(this.doneTimer);
    if (title === null) { this.objective.hidden = true; return; }
    const fresh = this.objective.hidden || this.objectiveTitle.textContent !== title || this.objective.classList.contains('is-done');
    this.objective.hidden = false;
    this.objective.classList.remove('is-done', 'is-going');
    this.objectiveTitle.textContent = title;
    this.setObjectiveLine(line);
    // (a new one is seen to arrive)
    if (fresh) this.objective.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(0.16, 0.84, 0.3, 1)' });
  }

  /** The line under the objective only (what is found so far). */
  setObjectiveLine(line: string): void {
    this.objectiveLine.textContent = line;
    this.objectiveLine.hidden = !line;
  }

  /** The objective ticked off: it stays a moment, then goes. */
  objectiveDone(): void {
    if (this.objective.hidden) return;
    this.objective.classList.add('is-done');
    window.clearTimeout(this.doneTimer);
    this.doneTimer = window.setTimeout(() => {
      this.objective.classList.add('is-going');
      this.doneTimer = window.setTimeout(() => { this.objective.hidden = true; }, 500);
    }, DONE_SECONDS * 1000);
  }

  /** A hint under the objective for `seconds` (how a control works). */
  showHint(text: string, seconds: number): void {
    window.clearTimeout(this.hintTimer);
    this.hint.textContent = text;
    this.hint.hidden = false;
    this.hintTimer = window.setTimeout(() => { this.hint.hidden = true; }, seconds * 1000);
  }

  // ---- THE SCANNER --------------------------------------------------------------------------------------------------------------

  /** The scanner reading: how far (0..1), or null when it is not. */
  setScanning(done: number | null): void {
    if (done === null) { this.scanBar.hidden = true; return; }
    this.scanBar.hidden = false;
    this.scanWords.textContent = `A.R.C.H. SCANNER · READING ${Math.round(done * 100)}%`;
    this.scanFill.style.transform = `scaleX(${done.toFixed(3)})`;
  }

  /**
   * THE SCANNER'S DISPLAY: the inscription (story/glyphs.ts), a title, and its lines; `onClose` once it is closed (a
   * tap, or by itself after `seconds`).
   */
  showDisplay(title: string, ins: Inscription | null, lines: readonly string[], seconds: number, onClose: () => void, warn = false): void {
    // (one still up is closed, not forgotten: whoever waits for it is told)
    this.displayClose?.();
    this.display.replaceChildren();
    this.display.className = warn ? 'st-display is-warn' : 'st-display';
    make('div', 'st-display-title', this.display, title);
    // (drawn at twice its size on screen, for the phone's sharp screen: 326 x 34 a row; a warning has no symbols)
    if (ins) {
      const picture = scannerCanvas(ins, 652, 68 * ins.rows.length);
      picture.className = 'st-display-picture';
      this.display.appendChild(picture);
    }
    lines.forEach((line, k) => {
      const row = make('div', 'st-display-line', this.display);
      row.style.animationDelay = `${0.12 + k * 0.09}s`;
      // ("Source: unknown": what it is, then what it says)
      const cut = /^[A-Za-z][\w -]{0,16}: /.test(line) ? line.indexOf(': ') : -1;
      if (cut > 0) { make('span', 'st-display-key', row, line.slice(0, cut + 1)); row.append(` ${line.slice(cut + 2)}`); } else row.textContent = line;
    });
    make('div', 'st-display-close', this.display, 'tap to close');
    this.display.hidden = false;
    let closed = false;
    const timer = window.setTimeout(() => close(), seconds * 1000);
    const close = (): void => {
      if (closed) return;
      closed = true;
      window.clearTimeout(timer);
      this.display.hidden = true;
      this.displayClose = null;
      onClose();
    };
    this.displayClose = close;
  }

  /** A REPORT on the scanner's display (contracts.ts `ScanReport`): its symbols if it has any, or the signal drawing itself. */
  showReport(report: ScanReport, ins: Inscription | null = null, seconds = 9, onClose: () => void = () => undefined): void {
    if (!report.signal) { this.showDisplay(report.title, ins, report.lines, seconds, onClose, report.warn); return; }
    let began = performance.now();
    // (drawn as it is heard: each time the scanner sounds it, it begins again)
    const stop = signalBeat.each(() => { began = performance.now(); });
    this.showDisplay(report.title, ins, report.lines, seconds, () => { stop(); onClose(); }, report.warn);
    const picture = new SignalPicture(report.signal, 652, 168);
    picture.canvas.className = 'st-display-picture is-signal';
    this.display.insertBefore(picture.canvas, this.display.children[1] ?? null);
    const draw = (): void => { if (this.display.hidden || !picture.canvas.isConnected) return; picture.draw((performance.now() - began) / 1000); requestAnimationFrame(draw); };
    draw();
  }

  /** Is the scanner's display open? */
  get displayOpen(): boolean { return !this.display.hidden; }
  /** Close the scanner's display now (as a tap does). */
  closeDisplay(): void { this.displayClose?.(); }

  // ---- CARDS ----------------------------------------------------------------------------------------------------------------------

  /** THE END CARD: a heading, lines, and buttons (each with what it does). `low`: under the title. A chapter's: `showChapter`. */
  showCard(heading: string, lines: readonly string[], buttons: readonly CardButton[], low = false): void {
    if (/^CHAPTER\s/.test(heading)) { this.showChapter(heading, lines, buttons); return; }
    window.clearTimeout(this.cardTimer);
    this.card.className = low ? 'st-card is-low' : 'st-card';
    this.fillCard(heading, lines, buttons);
    this.card.hidden = false;
  }

  private fillCard(heading: string, lines: readonly string[], buttons: readonly CardButton[]): void {
    this.card.replaceChildren();
    if (heading) make('div', 'st-card-heading', this.card, heading);
    for (const line of lines) make('div', 'st-card-line', this.card, line);
    const row = make('div', 'st-card-buttons', this.card);
    for (const b of buttons) {
      const button = make('button', 'st-card-button', row, b.label);
      button.addEventListener('pointerdown', (event) => { event.stopPropagation(); event.preventDefault(); b.act(); });
    }
  }

  /** The card gone (and a chapter's title and black with it). */
  hideCard(): void {
    window.clearTimeout(this.cardTimer);
    this.card.hidden = true;
    this.chapterTitle.hide(0.6);
    this.chapterBlack.classList.remove('is-on');
    this.cardTimer = window.setTimeout(() => { this.chapterBlack.hidden = true; }, 700);
  }

  dispose(): void {
    window.clearInterval(this.typing);
    for (const t of [this.hintTimer, this.chipTimer, this.doneTimer, this.cardTimer]) window.clearTimeout(t);
    this.resized.disconnect();
    this.title.dispose();
    this.chapterTitle.dispose();
    this.root.remove();
    this.top.remove();
  }
}
