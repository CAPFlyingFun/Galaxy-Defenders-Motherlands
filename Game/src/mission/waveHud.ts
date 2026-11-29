// ============================================================================
// waveHud.ts -- THE WAVE ON THE SCREEN (step 1a): plain page elements over the
// game, like the rest of the HUD (ui/hud.ts), drawn with a 2D canvas.
//
//   THE DOME RING (top right, left of the 🚽 / 🔄 / gear row): the twelve dome
//     sections round a ring, each in its colour on Joshua's 11-stop health
//     scale WITH ITS NUMBER; the city core's health in the middle; the turrets,
//     her and John; every enemy as a dot (pink a wisp, green a tank; inside the
//     ring, through the glass). North up: the town's +Z at the top. Under it one
//     line: the wave, how many are left, its time.
//     TAPPED: THE COMMAND RADAR, full screen, a 2D overlay (never a second 3D
//     scene), the game PAUSED while it is open (CLAUDE.md, COMMANDER DIRECTION).
//   START WAVE (under the ring): shown while no wave runs.
//   THE END CARD: the wave won or lost, who shot the enemies down, "Try again".
//
// Both the ring and START WAVE are in Settings -> Edit controls (layoutEditor.ts
// finds them by their class names), as every control is.
// The ring is drawn ten times a second (it is small), the radar once when it
// opens (the game stands still behind it).
// ============================================================================
import './waveHud.css';
import { DOME_RADIUS, DOME_SECTIONS, PALETTE, SECTION_MAX_HP } from '../world/config';
import { CORE, HEALTH_STOPS, SPAWN, TURRETS, WAVE_COLOURS, healthColour } from './waveTuning';
import { SHOOTERS, type WaveSim, type WaveStats } from './waveSim';

/** Someone to show on the ring: where they stand and which way they face (yaw as a heroine's). */
export interface RingPerson { name: string; x: number; z: number; yaw: number; played: boolean }

/** Answers the instant a finger lands (as hud.ts's tapButton: a second finger's tap is no click on a phone). */
function onTap(element: HTMLElement, tap: () => void): void {
  let at = -Infinity;
  element.addEventListener('pointerdown', (event) => { event.stopPropagation(); event.preventDefault(); at = performance.now(); tap(); });
  element.addEventListener('click', (event) => { event.stopPropagation(); if (performance.now() - at > 700) tap(); });
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  parent.appendChild(node);
  return node;
}

const TWO_PI = Math.PI * 2;
const SLICE = TWO_PI / DOME_SECTIONS;
/** How far out the ring's outer band reaches: enemies are shown from the glass out to where they appear. */
const FARTHEST = SPAWN.distance[1];

/** A canvas angle (0 = right, growing clockwise on screen) for a compass direction: +Z up, +X LEFT (seen from above). */
function screenAngle(azimuth: number): number {
  return Math.atan2(-Math.cos(azimuth), -Math.sin(azimuth));
}

/** How a map is laid out on a canvas, in its own pixels. */
interface MapLayout { cx: number; cy: number; dome: number; band: number; edge: number; font: number; big: boolean }

/** Where a point of the town (x, z) is on the map: inside the dome to scale, outside squeezed into the outer band. */
function mapAt(x: number, z: number, m: MapLayout): [number, number] {
  const d = Math.hypot(x, z);
  const r = d <= DOME_RADIUS ? (d / DOME_RADIUS) * (m.dome - m.band)
    : m.dome + Math.min(1, (d - DOME_RADIUS) / (FARTHEST - DOME_RADIUS)) * (m.edge - m.dome);
  const a = Math.atan2(x, z);
  return [m.cx - Math.sin(a) * r, m.cy - Math.cos(a) * r];
}

/** Text with a dark outline, so it reads over any colour. */
function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, colour: string, size: number, weight = 700): void {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size * 0.28);
  ctx.strokeStyle = 'rgba(2, 4, 9, 0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

/**
 * THE DOME, DRAWN FROM ABOVE: the same drawing for the small ring and the big radar (`m.big`: section names, the
 * turrets' cover, bigger everything).
 */
function drawDome(ctx: CanvasRenderingContext2D, m: MapLayout, sim: WaveSim, people: readonly RingPerson[]): void {
  const { cx, cy } = m;
  // the night sky and the city under the dome
  ctx.fillStyle = 'rgba(4, 7, 14, 0.86)';
  ctx.beginPath(); ctx.arc(cx, cy, m.edge + 2, 0, TWO_PI); ctx.fill();
  ctx.fillStyle = 'rgba(16, 26, 46, 0.9)';
  ctx.beginPath(); ctx.arc(cx, cy, m.dome - m.band, 0, TWO_PI); ctx.fill();

  // (the radar: the sky each turret covers, a soft wedge in its colour)
  if (m.big) {
    for (const t of sim.turrets) {
      const half = (TURRETS.arcDegrees * Math.PI) / 180;
      ctx.fillStyle = t.kind === 'flak' ? 'rgba(255, 213, 107, 0.10)' : 'rgba(57, 255, 106, 0.09)';
      ctx.beginPath();
      ctx.arc(cx, cy, m.edge, screenAngle(t.azimuth - half), screenAngle(t.azimuth + half), true);
      ctx.arc(cx, cy, m.dome + 2, screenAngle(t.azimuth + half), screenAngle(t.azimuth - half), false);
      ctx.closePath();
      ctx.fill();
      const [lx, ly] = [cx - Math.sin(t.azimuth) * (m.edge - m.font * 0.9), cy - Math.cos(t.azimuth) * (m.edge - m.font * 0.9)];
      label(ctx, t.kind === 'flak' ? 'FLAK COVER' : 'LANCE COVER', lx, ly, t.kind === 'flak' ? PALETTE.gold : WAVE_COLOURS.lanceBeam, m.font * 0.62, 600);
    }
  }

  // THE TWELVE SECTIONS: each a piece of the ring in its 11-stop colour, its number on it (broken: charcoal, dashed red)
  const inner = m.dome - m.band, gap = m.big ? 0.012 : 0.02;
  for (const s of sim.sections) {
    const a0 = s.index * SLICE + gap, a1 = (s.index + 1) * SLICE - gap;
    const percent = (s.hp / SECTION_MAX_HP) * 100;
    ctx.fillStyle = healthColour(percent);
    ctx.globalAlpha = s.shattered ? 1 : 0.92;
    ctx.beginPath();
    ctx.arc(cx, cy, m.dome, screenAngle(a0), screenAngle(a1), true);
    ctx.arc(cx, cy, inner, screenAngle(a1), screenAngle(a0), false);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    if (s.shattered) {
      ctx.setLineDash([m.big ? 6 : 3, m.big ? 4 : 2]);
      ctx.strokeStyle = WAVE_COLOURS.coreHurt;
      ctx.lineWidth = m.big ? 2.5 : 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const mid = (s.index + 0.5) * SLICE, r = (m.dome + inner) / 2;
    const text = String(Math.round(percent));
    label(ctx, text, cx - Math.sin(mid) * r, cy - Math.cos(mid) * r, s.shattered ? '#ff9aa6' : '#ffffff', m.font * (text.length > 2 ? 0.86 : 1));
    if (m.big) {
      const rr = m.dome + m.font * 1.05;
      label(ctx, `S${s.index + 1}`, cx - Math.sin(mid) * rr, cy - Math.cos(mid) * rr, s.shattered ? '#ff9aa6' : 'rgba(200, 220, 240, 0.85)', m.font * 0.66, 600);
    }
  }

  // THE TURRETS on their pads
  for (const t of sim.turrets) {
    const [x, y] = mapAt(t.pos.x, t.pos.z, m);
    const size = m.big ? 9 : 4;
    ctx.fillStyle = t.kind === 'flak' ? PALETTE.gold : WAVE_COLOURS.lanceBeam;
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
    if (m.big) label(ctx, t.kind === 'flak' ? 'FLAK' : 'LANCE', x, y + size + m.font * 0.5, ctx.fillStyle as string, m.font * 0.56, 600);
  }

  // THE CITY CORE in the middle, its health as a number
  const core = Math.round((sim.coreHp / CORE.hp) * 100);
  ctx.fillStyle = sim.coreFlash > 0.3 ? WAVE_COLOURS.coreHurt : healthColour(core);
  ctx.beginPath(); ctx.arc(cx, cy, m.big ? 9 : 3.2, 0, TWO_PI); ctx.fill();
  if (m.big) label(ctx, `CORE ${core}`, cx, cy + m.font * 1.1, healthColour(core), m.font * 0.72);

  // THE ENEMIES: a dot each (pink wisps, green tanks a little bigger)
  for (const e of sim.enemies) {
    if (!e.live) continue;
    const [x, y] = mapAt(e.pos.x, e.pos.z, m);
    const r = (e.kind === 'tank' ? 2.4 : 1.6) * (m.big ? 2.2 : 1);
    ctx.fillStyle = e.kind === 'tank' ? WAVE_COLOURS.tankGlow : WAVE_COLOURS.wispGlow;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.fill();
    if (e.inside) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = m.big ? 1.6 : 0.8; ctx.stroke(); }
  }

  // HER AND JOHN: an arrow each the way they face (the one played white, the other blue)
  for (const p of people) {
    const [x, y] = mapAt(p.x, p.z, m);
    const a = screenAngle(p.yaw), size = (m.big ? 9 : 4.2) * (p.played ? 1 : 0.8);
    ctx.fillStyle = p.played ? '#ffffff' : '#7cc8ff';
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
    ctx.lineTo(x + Math.cos(a + 2.5) * size * 0.75, y + Math.sin(a + 2.5) * size * 0.75);
    ctx.lineTo(x + Math.cos(a - 2.5) * size * 0.75, y + Math.sin(a - 2.5) * size * 0.75);
    ctx.closePath();
    ctx.fill();
    if (m.big) label(ctx, p.name.toUpperCase(), x, y - size - m.font * 0.5, ctx.fillStyle as string, m.font * 0.56, 600);
  }

  // NORTH (the town's +Z) on the rim
  label(ctx, 'N', cx, cy - m.edge + (m.big ? m.font * 0.6 : 3.5), 'rgba(180, 210, 235, 0.9)', m.big ? m.font * 0.7 : 6.5, 700);
}

/** Minutes and seconds, "1:05". */
function clockText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface WaveHudHooks {
  onStart(): void;
  /** The radar opened or closed (the game pauses while it is open). */
  onRadar(open: boolean): void;
  /** The end card's buttons. */
  onAgain(): void;
  onClose(): void;
}

export class WaveHud {
  private readonly ring: HTMLElement;
  private readonly ringCanvas: HTMLCanvasElement;
  private readonly ringLine: HTMLElement;
  private readonly start: HTMLElement;
  private readonly radar: HTMLElement;
  private readonly radarCanvas: HTMLCanvasElement;
  private readonly radarPanel: HTMLElement;
  private readonly card: HTMLElement;
  private readonly cardTitle: HTMLElement;
  private readonly cardLines: HTMLElement;
  private readonly cardAgain: HTMLElement;
  private since = 1;
  private lineText = '';
  /** The radar is open: the game is paused. */
  radarOpen = false;
  private people: readonly RingPerson[] = [];

  /**
   * @param root  the HUD's root (`.gd-hud`): made last, so these are drawn over the readout and the controls (as the
   *              story's top layer is); positioned against the stage like every control.
   */
  constructor(root: HTMLElement, private readonly sim: WaveSim, private readonly hooks: WaveHudHooks) {
    // THE DOME RING: a canvas, and the line under it
    this.ring = element('div', 'gd-dome-ring', root);
    this.ring.setAttribute('role', 'button');
    this.ring.setAttribute('aria-label', 'Open the command radar');
    this.ringCanvas = element('canvas', '', this.ring);
    this.ringLine = element('div', 'gd-dome-ring-line', this.ring);
    onTap(this.ring, () => this.openRadar());
    // START WAVE
    this.start = element('button', 'gd-button gd-wave-start', root, 'START WAVE');
    this.start.setAttribute('aria-label', 'Start the wave');
    onTap(this.start, () => hooks.onStart());
    // THE COMMAND RADAR (hidden until the ring is tapped)
    this.radar = element('div', 'gd-radar', root);
    this.radar.hidden = true;
    const head = element('div', 'gd-radar-head', this.radar);
    element('b', '', head, 'COMMAND RADAR');
    element('span', 'gd-radar-paused', head, 'PAUSED');
    const resume = element('button', 'gd-button gd-radar-close', head, 'RESUME ▶');
    onTap(resume, () => this.closeRadar());
    const body = element('div', 'gd-radar-body', this.radar);
    this.radarCanvas = element('canvas', 'gd-radar-map', body);
    this.radarPanel = element('div', 'gd-radar-panel', body);
    // THE END CARD
    this.card = element('div', 'gd-wave-card', root);
    this.card.hidden = true;
    this.cardTitle = element('div', 'gd-wave-card-title', this.card);
    this.cardLines = element('div', 'gd-wave-card-lines', this.card);
    const buttons = element('div', 'gd-wave-card-buttons', this.card);
    this.cardAgain = element('button', 'gd-button', buttons, 'Try again');
    onTap(this.cardAgain, () => hooks.onAgain());
    const close = element('button', 'gd-button', buttons, 'Close');
    onTap(close, () => hooks.onClose());
  }

  /** Each frame (the ring is drawn ten times a second). */
  update(dt: number, people: readonly RingPerson[]): void {
    this.people = people;
    this.start.hidden = this.sim.state !== 'idle';
    this.since += dt;
    if (this.since < 0.1) return;
    this.since = 0;
    this.drawRing();
    const sim = this.sim;
    const line = sim.state === 'incoming' ? 'WAVE 1 INCOMING'
      : sim.state === 'running' ? `WAVE 1 · ${sim.leftCount} LEFT · ${clockText(sim.seconds)}`
        : sim.state === 'won' ? 'WAVE 1 CLEARED' : sim.state === 'lost' ? 'CORE LOST' : 'TAP: RADAR';
    if (line !== this.lineText) { this.lineText = line; this.ringLine.textContent = line; }
    this.ring.classList.toggle('is-alert', sim.insideCount > 0 || sim.sections.some((s) => s.shattered));
  }

  /** A canvas sized to its box at the screen's sharpness (at most 2 pixels a point); its 2D context, scaled to points. */
  private fitCanvas(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w <= 0 || h <= 0) return null;
    const k = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  private drawRing(): void {
    const fit = this.fitCanvas(this.ringCanvas);
    if (!fit) return;
    const r = Math.min(fit.w, fit.h) / 2;
    drawDome(fit.ctx, { cx: fit.w / 2, cy: fit.h / 2, edge: r - 1, dome: r * 0.8, band: r * 0.27, font: Math.max(7, r * 0.17), big: false }, this.sim, this.people);
  }

  // ---- The Command Radar --------------------------------------------------------------------------------------

  openRadar(): void {
    if (this.radarOpen) return;
    this.radarOpen = true;
    this.radar.hidden = false;
    this.hooks.onRadar(true);
    // (drawn once the overlay has its size: the game stands still behind it, so once is enough)
    requestAnimationFrame(() => this.drawRadar());
  }

  closeRadar(): void {
    if (!this.radarOpen) return;
    this.radarOpen = false;
    this.radar.hidden = true;
    this.hooks.onRadar(false);
  }

  private drawRadar(): void {
    const sim = this.sim;
    const fit = this.fitCanvas(this.radarCanvas);
    if (fit) {
      const r = Math.min(fit.w, fit.h) / 2;
      drawDome(fit.ctx, { cx: fit.w / 2, cy: fit.h / 2, edge: r - 4, dome: r * 0.74, band: r * 0.15, font: Math.max(11, r * 0.075), big: true }, sim, this.people);
    }
    // the panel beside it: the wave, the core, the turrets, the sections in trouble, and the 11-stop scale
    const core = Math.round((sim.coreHp / CORE.hp) * 100);
    const broken = sim.sections.filter((s) => s.shattered).map((s) => `S${s.index + 1}`);
    const worst = sim.sections.filter((s) => !s.shattered && s.hp < SECTION_MAX_HP).sort((a, b) => a.hp - b.hp).slice(0, 3)
      .map((s) => `S${s.index + 1} ${Math.round(s.hp)}`);
    const state = sim.state === 'idle' ? 'No wave running' : sim.state === 'incoming' ? 'Incoming' : sim.state === 'running' ? `Running · ${clockText(sim.seconds)}`
      : sim.state === 'won' ? 'Cleared' : 'Core lost';
    const flak = sim.turrets.find((t) => t.kind === 'flak'), lance = sim.turrets.find((t) => t.kind === 'lance');
    const rows: [string, string, string?][] = [
      ['WAVE 1', state],
      ['Enemies', sim.active ? `${sim.leftCount} left · ${sim.liveCount} in the sky${sim.insideCount ? ` · ${sim.insideCount} INSIDE` : ''}` : '—', sim.insideCount ? WAVE_COLOURS.coreHurt : undefined],
      ['City core', `${core}`, healthColour(core)],
      ['Breached', broken.length ? broken.join(', ') : 'none', broken.length ? WAVE_COLOURS.coreHurt : undefined],
      ['Weakest', worst.length ? worst.join(' · ') : 'all whole'],
      ['Flak', `S${(flak?.section ?? 0) + 1} roof · ${flak?.downed ?? 0} down`, PALETTE.gold],
      ['Lance', `S${(lance?.section ?? 0) + 1} roof · ${lance?.downed ?? 0} down`, WAVE_COLOURS.lanceBeam],
      ['You', `Blaze ${sim.stats.downed.blaze} · John ${sim.stats.downed.john}`],
    ];
    this.radarPanel.replaceChildren();
    for (const [name, value, colour] of rows) {
      const row = element('div', 'gd-radar-row', this.radarPanel);
      element('span', '', row, name);
      const v = element('b', '', row, value);
      if (colour) v.style.color = colour;
    }
    // (the scale: Joshua's eleven stops, 100 down to 0)
    element('div', 'gd-radar-legend-title', this.radarPanel, 'Section health');
    const legend = element('div', 'gd-radar-legend', this.radarPanel);
    for (let i = 10; i >= 0; i--) {
      const swatch = element('span', '', legend, String(i * 10));
      swatch.style.background = HEALTH_STOPS[i];
      if (i <= 1 || i === 10) swatch.style.color = i === 0 ? '#c8ccd4' : '#08110a';
    }
    element('div', 'gd-radar-hint', this.radarPanel, 'A broken section lets enemies in: run to its foot and REPAIR. Pink: wisps · green: tanks · ringed: inside.');
  }

  // ---- The end card ----------------------------------------------------------------------------------------------

  showCard(won: boolean, stats: WaveStats, seconds: number, coreHp: number): void {
    const all = SHOOTERS.reduce((n, s) => n + stats.downed[s], 0);
    const share = (n: number): string => (all ? `${Math.round((n / all) * 100)}%` : '0%');
    const turrets = stats.downed.flak + stats.downed.lance;
    this.card.classList.toggle('is-lost', !won);
    this.cardTitle.textContent = won ? 'WAVE 1 CLEARED' : 'CITY CORE LOST';
    this.cardLines.replaceChildren();
    const lines = [
      won ? `The dome held. ${clockText(seconds)} · core ${Math.round((coreHp / CORE.hp) * 100)} left` : `Enemies got in and brought the core down at ${clockText(seconds)}.`,
      `Shot down ${all}: turrets ${turrets} (${share(turrets)}) · Blaze ${stats.downed.blaze} · John ${stats.downed.john}`,
      `Reached the glass ${stats.rammed} · dome lost ${Math.round(stats.domeDamage)} HP · sections broken ${stats.breaches}${stats.gotIn ? ` · got in ${stats.gotIn}` : ''}`,
    ];
    for (const line of lines) element('div', '', this.cardLines, line);
    this.cardAgain.textContent = won ? 'Play again' : 'Try again';
    this.card.hidden = false;
  }

  hideCard(): void { this.card.hidden = true; }

  dispose(): void {
    for (const node of [this.ring, this.start, this.radar, this.card]) node.remove();
  }
}
