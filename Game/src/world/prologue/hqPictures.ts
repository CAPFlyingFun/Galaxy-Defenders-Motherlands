// ============================================================================
// hqPictures.ts -- THE OFFICE'S PICTURES, DRAWN IN CODE (A.R.C.H. headquarters, Scene 4): nothing is downloaded for them but
// the A.R.C.H. emblem, which Mary already wears on her suit (heroine/fast/emblem.ts).
//
//   THE SHEET     one picture 1024 x 1024 for everything flat in the room: the wall display, the other desks' screens, the
//                 wood of the desks, papers, prints, book spines, Mary's own things. One sheet: one draw.
//   THE BOARDS    the floor's pale oak, a square that repeats every 2.4 m; its fourth number is each board's own shine.
//   OUTDOORS      the morning beyond the glass: hills in haze, trees, sky, as seen all round from the room.
//
// NOTHING HERE MAY TELL THE STORY MORE THAN THE STORY DOES (Joshua's standing rule for the opening demo): no name of an
// island, no place for headquarters, no day but Day 10 and what the reports say of Day 9, a team of four. Papers are lines.
// ============================================================================
import * as THREE from 'three';
import { EMBLEM_PICTURE } from '../../heroine/fast/emblem';
import { seeded } from '../../story/glyphs';
import type { Region } from './hqBuild';

const SIZE = 1024;
type Pen = CanvasRenderingContext2D;
/** A place on the sheet, in its own pixels from the top left, as the builder reads it (0..1 from the bottom left). */
const place = (x: number, y: number, w: number, h: number): Region => [(x + 0.5) / SIZE, 1 - (y + h - 0.5) / SIZE, (x + w - 0.5) / SIZE, 1 - (y + 0.5) / SIZE];

export const SHEET = {
  wall: place(0, 0, 1024, 480),
  wood: place(0, 480, 384, 160),
  screenA: place(384, 480, 256, 152),
  screenB: place(640, 480, 256, 152),
  screenC: place(384, 632, 256, 152),
  keys: place(896, 480, 128, 44),
  paperA: place(896, 524, 96, 128),
  paperB: place(640, 632, 96, 128),
  paperC: place(736, 632, 96, 128),
  photo: place(832, 652, 96, 72),
  days: place(832, 724, 160, 60),
  spines: place(0, 640, 384, 80),
  spinesB: place(0, 720, 384, 64),
  emblem: place(0, 784, 240, 240),
  printA: place(240, 784, 160, 220),
  printB: place(400, 784, 160, 220),
  corridor: place(560, 784, 200, 220),
  plan: place(760, 784, 220, 150),
  note: place(760, 934, 60, 60),
  label: place(820, 934, 120, 30),
  cloth: place(928, 652, 64, 64),
} as const;

const sans = (weight: number, size: number): string => `${weight} ${size}px system-ui, -apple-system, sans-serif`;
const mono = (weight: number, size: number): string => `${weight} ${size}px ui-monospace, 'SF Mono', Menlo, monospace`;

/** Draws in one place of the sheet, its own corner at (0, 0) and nothing outside it touched. */
function on(g: Pen, r: Region, draw: (g: Pen, w: number, h: number) => void): void {
  const x = Math.round(r[0] * SIZE - 0.5), y = Math.round((1 - r[3]) * SIZE - 0.5), w = Math.round((r[2] - r[0]) * SIZE + 1), h = Math.round((r[3] - r[1]) * SIZE + 1);
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
  draw(g, w, h);
  g.restore();
}

/** Lines of writing too far off to read. */
function lines(g: Pen, x: number, y: number, wide: number, count: number, gap: number, colour: string, random: () => number, thick = 2): void {
  g.fillStyle = colour;
  for (let k = 0; k < count; k++) {
    let at = x;
    const end = x + wide * (k % 5 === 4 ? 0.55 : 0.82 + random() * 0.18);
    while (at < end) { const w = Math.min(end - at, 5 + random() * 18); g.fillRect(at, y + k * gap, w, thick); at += w + 3; }
  }
}

/** THE SHEET. Told when its emblem is in, so it is sent up again. */
export function sheetPicture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d');
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  if (!g) return picture;
  g.fillStyle = '#fff'; g.fillRect(0, 0, SIZE, SIZE);
  drawSheet(g);
  // (the emblem: its mark is kept in red and its letters in green, to be coloured where it is used)
  const image = new Image();
  image.onload = () => { drawEmblem(g, image); picture.needsUpdate = true; };
  image.src = import.meta.env.BASE_URL + EMBLEM_PICTURE;
  return picture;
}

/** The emblem's mark or letters alone, in this colour. */
function tinted(image: HTMLImageElement, channel: 0 | 1, colour: string, size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return c;
  g.drawImage(image, 0, 0, size, size);
  const data = g.getImageData(0, 0, size, size), t = new THREE.Color(colour).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  for (let k = 0; k < data.data.length; k += 4) {
    const much = data.data[k + channel] * (data.data[k + 3] / 255);
    data.data[k] = t.r * 255; data.data[k + 1] = t.g * 255; data.data[k + 2] = t.b * 255; data.data[k + 3] = much;
  }
  g.putImageData(data, 0, 0);
  return c;
}
function drawEmblem(g: Pen, image: HTMLImageElement): void {
  on(g, SHEET.emblem, (p, w) => { p.drawImage(tinted(image, 0, '#5ee8c8', w), 0, 0); p.drawImage(tinted(image, 1, '#f2fbf8', w), 0, 0); });
  // (small on the wall display's corner, on the screens and on the papers' heads)
  on(g, SHEET.wall, (p) => p.drawImage(tinted(image, 0, '#5ee8c8', 132), 24, 14));
  for (const r of [SHEET.screenA, SHEET.screenB, SHEET.screenC]) on(g, r, (p) => p.drawImage(tinted(image, 0, '#5ee8c8', 34), 2, 1));
  for (const r of [SHEET.paperA, SHEET.paperC]) on(g, r, (p) => p.drawImage(tinted(image, 0, '#1b7f86', 30), 4, 3));
}

function drawSheet(g: Pen): void {
  const random = seeded(19);
  // ---- THE WALL DISPLAY: field operations. The lie of some ground in thin lines (no real place), the site marked, the team's state
  on(g, SHEET.wall, (p, w, h) => {
    const back = p.createLinearGradient(0, 0, w, h);
    back.addColorStop(0, '#0a1826'); back.addColorStop(1, '#0f2a38');
    p.fillStyle = back; p.fillRect(0, 0, w, h);
    p.strokeStyle = 'rgba(94, 232, 200, 0.07)'; p.lineWidth = 1;
    for (let x = 0; x <= w; x += 32) { p.beginPath(); p.moveTo(x, 0); p.lineTo(x, h); p.stroke(); }
    for (let y = 0; y <= h; y += 32) { p.beginPath(); p.moveTo(0, y); p.lineTo(w, y); p.stroke(); }
    // (heights as a map draws them: rings that wander together)
    const wander = Array.from({ length: 7 }, () => [random() * 6.28, 0.4 + random()] as const);
    for (let ring = 1; ring <= 11; ring++) {
      p.beginPath();
      for (let k = 0; k <= 96; k++) {
        const a = (k / 96) * Math.PI * 2;
        let r = ring * 23;
        wander.forEach(([at, much], i) => { r += Math.sin(a * (i + 1) + at + ring * 0.13) * much * ring * (2.6 / (i + 1)); });
        const x = 300 + Math.cos(a) * r * 1.25, y = 292 + Math.sin(a) * r * 0.8;
        if (k) p.lineTo(x, y); else p.moveTo(x, y);
      }
      p.closePath();
      p.strokeStyle = ring % 4 === 0 ? 'rgba(94, 232, 200, 0.75)' : 'rgba(94, 232, 200, 0.3)'; p.lineWidth = ring % 4 === 0 ? 2.4 : 1.3;
      p.stroke();
    }
    p.fillStyle = '#ffb347'; p.beginPath(); p.arc(318, 280, 8, 0, 7); p.fill();
    p.strokeStyle = 'rgba(255, 179, 71, 0.55)'; p.lineWidth = 2.5;
    for (const r of [18, 30]) { p.beginPath(); p.arc(318, 280, r, 0, 7); p.stroke(); }
    p.fillStyle = 'rgba(8, 22, 34, 0.82)'; p.fillRect(362, 262, 158, 36);
    p.fillStyle = '#ffb347'; p.font = sans(700, 20); p.fillText('EXPEDITION SITE', 372, 287);
    p.fillStyle = 'rgba(8, 22, 34, 0.9)'; p.fillRect(0, 0, w, 100);
    p.fillStyle = '#f2fbf8'; p.font = sans(800, 40); p.fillText('FIELD OPERATIONS', 160, 66);
    // the right: how things stand
    p.fillStyle = 'rgba(8, 22, 34, 0.86)'; p.fillRect(640, 100, 384, 380);
    p.fillStyle = 'rgba(94, 232, 200, 0.5)'; p.fillRect(640, 100, 3, 380);
    p.fillStyle = '#5ee8c8'; p.font = sans(800, 74); p.fillText('DAY 10', 672, 184);
    const row = (y: number, small: string, big: string, colour = '#f2fbf8'): void => {
      p.fillStyle = '#8fb6c4'; p.font = sans(700, 17); p.fillText(small, 674, y);
      p.fillStyle = colour; p.font = sans(700, 30); p.fillText(big, 674, y + 33);
    };
    row(228, 'TEAM', 'Four in the field');
    row(300, 'NEXT CHECK-IN', '12:00');
    row(372, 'STATUS', 'Awaiting contact', '#ffb347');
    lines(p, 674, 436, 300, 3, 13, 'rgba(143, 182, 196, 0.4)', random, 3);
  });
  // ---- THE OTHER DESKS' SCREENS
  const screen = (r: Region, body: (p: Pen, w: number, h: number) => void): void => on(g, r, (p, w, h) => {
    const back = p.createLinearGradient(0, 0, 0, h);
    back.addColorStop(0, '#0d2538'); back.addColorStop(1, '#123447');
    p.fillStyle = back; p.fillRect(0, 0, w, h);
    p.fillStyle = 'rgba(94, 232, 200, 0.14)'; p.fillRect(0, 0, w, 26);
    p.fillStyle = '#d9fff6'; p.font = sans(700, 11); p.fillText('A.R.C.H.', 38, 18);
    body(p, w, h);
  });
  screen(SHEET.screenA, (p, w) => {
    lines(p, 12, 40, 116, 10, 10, 'rgba(200, 225, 245, 0.55)', random, 4);
    p.fillStyle = 'rgba(94, 232, 200, 0.12)'; p.fillRect(146, 38, w - 158, 62);
    p.strokeStyle = '#5ee8c8'; p.lineWidth = 2; p.beginPath();
    for (let k = 0; k <= 24; k++) { const y = 82 - Math.sin(k * 0.5) * 12 - random() * 12; if (k) p.lineTo(150 + k * 4, y); else p.moveTo(150, y); }
    p.stroke();
    for (let k = 0; k < 6; k++) { const t = 12 + random() * 26; p.fillStyle = k === 3 ? '#ffb347' : 'rgba(94, 232, 200, 0.6)'; p.fillRect(148 + k * 17, 144 - t, 11, t); }
  });
  screen(SHEET.screenB, (p) => {
    for (let k = 0; k < 6; k++) {
      p.fillStyle = k === 1 ? 'rgba(94, 232, 200, 0.24)' : 'rgba(200, 225, 245, 0.07)'; p.fillRect(10, 36 + k * 19, 236, 16);
      p.fillStyle = k === 4 ? '#ffb347' : '#5ee8c8'; p.beginPath(); p.arc(20, 44 + k * 19, 3.4, 0, 7); p.fill();
      lines(p, 32, 42 + k * 19, 130 + random() * 50, 1, 1, 'rgba(220, 238, 248, 0.7)', random, 4);
    }
  });
  screen(SHEET.screenC, (p, w, h) => {
    // (a lock screen: the emblem's hill and its teal, the desk's owner not in yet)
    const glow = p.createRadialGradient(w / 2, h * 0.62, 5, w / 2, h * 0.62, 130);
    glow.addColorStop(0, 'rgba(94, 232, 200, 0.4)'); glow.addColorStop(1, 'rgba(94, 232, 200, 0)');
    p.fillStyle = glow; p.fillRect(0, 26, w, h);
    p.fillStyle = '#f2fbf8'; p.font = sans(300, 40); p.textAlign = 'center'; p.fillText('08:16', w / 2, 92); p.textAlign = 'left';
    p.fillStyle = 'rgba(242, 251, 248, 0.25)'; p.fillRect(w / 2 - 42, 116, 84, 10);
  });
  // ---- WOOD for the desks and the counter's top: long quiet grain
  on(g, SHEET.wood, (p, w, h) => {
    p.fillStyle = '#d9b988'; p.fillRect(0, 0, w, h);
    for (let k = 0; k < 150; k++) {
      const y = random() * h, bend = (random() - 0.5) * 7, dark = random();
      p.strokeStyle = dark > 0.5 ? `rgba(120, 78, 36, ${0.05 + random() * 0.13})` : `rgba(255, 238, 205, ${0.05 + random() * 0.12})`;
      p.lineWidth = 0.6 + random() * 1.8;
      p.beginPath(); p.moveTo(-4, y); p.bezierCurveTo(w * 0.33, y + bend, w * 0.66, y - bend, w + 4, y + bend * 0.5); p.stroke();
    }
  });
  // ---- KEYS
  on(g, SHEET.keys, (p, w, h) => {
    p.fillStyle = '#23272d'; p.fillRect(0, 0, w, h);
    for (let j = 0; j < 5; j++) for (let k = 0; k < 15; k++) {
      if (j === 4 && k > 3 && k < 10) continue;
      p.fillStyle = (k + j * 3) % 23 === 0 ? '#5a9c96' : '#454b54'; p.fillRect(3 + k * 8.2, 3 + j * 7.9, 6.8, 6.4);
    }
    p.fillStyle = '#454b54'; p.fillRect(3 + 4 * 8.2, 3 + 4 * 7.9, 47.6, 6.4);
  });
  // ---- PAPERS: lines, a small drawing, nothing to read
  const paper = (r: Region, body: (p: Pen, w: number, h: number) => void): void => on(g, r, (p, w, h) => { p.fillStyle = '#f7f4ec'; p.fillRect(0, 0, w, h); body(p, w, h); });
  paper(SHEET.paperA, (p) => { lines(p, 40, 12, 44, 2, 6, '#5a6a70', random); lines(p, 10, 36, 76, 14, 6, 'rgba(60, 70, 80, 0.6)', random); });
  paper(SHEET.paperB, (p) => {
    lines(p, 10, 10, 76, 4, 6, 'rgba(60, 70, 80, 0.6)', random);
    p.strokeStyle = '#1b7f86'; p.lineWidth = 1.4;
    for (let r = 6; r < 30; r += 6) { p.beginPath(); p.ellipse(46, 66, r * 1.3, r, 0.4, 0, 7); p.stroke(); }
    lines(p, 10, 102, 76, 4, 6, 'rgba(60, 70, 80, 0.6)', random);
    p.strokeStyle = 'rgba(200, 60, 40, 0.8)'; p.lineWidth = 1.6; p.beginPath(); p.ellipse(56, 60, 13, 9, -0.2, 0, 7); p.stroke();
  });
  paper(SHEET.paperC, (p) => { for (let k = 0; k < 11; k++) { p.strokeStyle = 'rgba(60, 70, 80, 0.35)'; p.lineWidth = 1; p.strokeRect(10, 38 + k * 7.4, 76, 7.4); } p.strokeRect(34, 38, 26, 81.4); lines(p, 40, 14, 44, 2, 6, '#5a6a70', random); lines(p, 13, 41, 16, 11, 7.4, 'rgba(60, 70, 80, 0.6)', random); });
  // ---- MARY'S OWN: a photograph of the two of them at sunrise (from behind: no faces), and the days until he is home
  on(g, SHEET.photo, (p, w, h) => {
    const sky = p.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#6d8fc0'); sky.addColorStop(0.55, '#f7c07f'); sky.addColorStop(1, '#e88a5a');
    p.fillStyle = sky; p.fillRect(0, 0, w, h);
    p.fillStyle = '#fff3cf'; p.beginPath(); p.arc(60, 40, 8, 0, 7); p.fill();
    p.fillStyle = '#4b4a63'; p.beginPath(); p.moveTo(0, 50); p.quadraticCurveTo(26, 36, 52, 50); p.quadraticCurveTo(74, 42, 96, 52); p.lineTo(96, 72); p.lineTo(0, 72); p.fill();
    // (his shoulders and hers, her head on his: two dark shapes against the light)
    p.fillStyle = '#231f2b';
    p.beginPath(); p.arc(38, 31, 6.4, 0, 7); p.fill(); p.beginPath(); p.roundRect(26, 38, 24, 40, 9); p.fill();
    p.fillStyle = '#3a2420'; p.beginPath(); p.arc(50, 37, 5.8, 0, 7); p.fill(); p.beginPath(); p.ellipse(54, 46, 3.4, 10, -0.25, 0, 7); p.fill();
    p.fillStyle = '#231f2b'; p.beginPath(); p.roundRect(45, 43, 18, 40, 8); p.fill();
  });
  on(g, SHEET.days, (p, w, h) => {
    p.fillStyle = '#fdfbf3'; p.fillRect(0, 0, w, h);
    p.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const x = 14 + (k % 5) * 29, y = 8 + Math.floor(k / 5) * 26;
      p.strokeStyle = '#54606a'; p.lineWidth = 1.6; p.strokeRect(x, y, 19, 19);
      if (k < 9) { p.strokeStyle = '#1f8f96'; p.lineWidth = 3; p.beginPath(); p.moveTo(x + 2, y + 3 + random() * 2); p.lineTo(x + 18, y + 17); p.moveTo(x + 17, y + 2); p.lineTo(x + 3, y + 17); p.stroke(); }
      else { p.strokeStyle = '#d8503c'; p.lineWidth = 3; p.beginPath(); p.ellipse(x + 9.5, y + 9.5, 15, 13, 0.2, 0, 7); p.stroke(); }
    }
  });
  // ---- BOOKS AND BOXES: their backs, side by side
  const spines = (r: Region, colours: readonly string[]): void => on(g, r, (p, w, h) => {
    p.fillStyle = '#1c1f24'; p.fillRect(0, 0, w, h);
    for (let x = 0; x < w;) {
      const wide = 9 + random() * 15, tall = h * (0.74 + random() * 0.24);
      p.fillStyle = colours[Math.floor(random() * colours.length)]; p.fillRect(x, h - tall, wide - 1.2, tall);
      p.fillStyle = 'rgba(255, 255, 255, 0.2)'; p.fillRect(x, h - tall, 1.5, tall);
      p.fillStyle = 'rgba(255, 255, 255, 0.65)'; p.fillRect(x + wide * 0.3, h - tall * 0.8, wide * 0.32, tall * (0.2 + random() * 0.25));
      x += wide;
    }
  });
  spines(SHEET.spines, ['#2f6f73', '#d8d2c2', '#394a57', '#b8763e', '#8aa39a', '#20333c', '#c9b27c', '#5b7f95']);
  spines(SHEET.spinesB, ['#e9e5da', '#cfd8d6', '#2f6f73', '#e9e5da', '#d9c39a', '#4a5b66']);
  // ---- PRINTS for the walls: a leaf, and hills in flat colours
  on(g, SHEET.printA, (p, w, h) => {
    p.fillStyle = '#f1ecdf'; p.fillRect(0, 0, w, h);
    p.strokeStyle = '#2f6b57'; p.lineWidth = 2.4; p.beginPath(); p.moveTo(80, 200); p.quadraticCurveTo(74, 110, 84, 24); p.stroke();
    for (let k = 0; k < 9; k++) for (const side of [-1, 1]) {
      const y = 176 - k * 17, long = 54 - Math.abs(k - 3) * 6;
      p.fillStyle = k % 2 ? '#3f8a6d' : '#2f6b57';
      p.beginPath(); p.moveTo(79, y); p.quadraticCurveTo(79 + side * long * 0.5, y - 26, 79 + side * long, y - 20); p.quadraticCurveTo(79 + side * long * 0.6, y - 2, 79, y); p.fill();
    }
  });
  on(g, SHEET.printB, (p, w, h) => {
    p.fillStyle = '#f3d9a8'; p.fillRect(0, 0, w, h);
    p.fillStyle = '#e8894f'; p.beginPath(); p.arc(104, 72, 26, 0, 7); p.fill();
    ['#d9a066', '#7fa08c', '#3d7470', '#1f4650'].forEach((colour, k) => {
      p.fillStyle = colour; p.beginPath(); p.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) p.lineTo(x, 104 + k * 30 - Math.sin(x * (0.022 + k * 0.006) + k * 2) * (24 - k * 3));
      p.lineTo(w, h); p.fill();
    });
  });
  // ---- THROUGH THE DOOR'S GLASS: a corridor with its lights still low
  on(g, SHEET.corridor, (p, w, h) => {
    p.fillStyle = '#2b3942'; p.fillRect(0, 0, w, h);
    const shape = (x0: number, y0: number, x1: number, y1: number, k: number, colour: string): void => { p.fillStyle = colour; const a = k; p.beginPath(); p.moveTo(x0, y0); p.lineTo(x1, y1); p.lineTo(w - x1, y1); p.lineTo(w - x0, y0); p.closePath(); p.globalAlpha = a; p.fill(); p.globalAlpha = 1; };
    shape(0, h, 78, 128, 1, '#5a5a50'); shape(0, 0, 78, 78, 1, '#3a4a52');
    p.fillStyle = '#47606a'; p.fillRect(78, 78, w - 156, 50);
    p.fillStyle = '#cfe6e4'; for (let k = 0; k < 4; k++) { const s = 1 - k * 0.22; p.fillRect(w / 2 - 26 * s, 8 + k * 17, 52 * s, 5 * s); }
    p.fillStyle = '#e8d6a8'; p.fillRect(86, 90, 12, 38);
    p.fillStyle = 'rgba(230, 240, 240, 0.12)'; p.fillRect(0, 0, w, h);
  });
  // ---- A PLAN on the planning table: a drawn section, notes round it
  on(g, SHEET.plan, (p, w, h) => {
    p.fillStyle = '#e9eee9'; p.fillRect(0, 0, w, h);
    p.strokeStyle = 'rgba(31, 100, 110, 0.18)'; p.lineWidth = 1;
    for (let x = 0; x < w; x += 11) { p.beginPath(); p.moveTo(x, 0); p.lineTo(x, h); p.stroke(); }
    for (let y = 0; y < h; y += 11) { p.beginPath(); p.moveTo(0, y); p.lineTo(w, y); p.stroke(); }
    p.strokeStyle = '#1f6a72'; p.lineWidth = 1.6;
    for (let k = 0; k < 6; k++) { p.beginPath(); for (let x = 12; x <= 150; x += 6) { const y = 34 + k * 15 + Math.sin(x * 0.05 + k * 0.8) * 7; if (x > 12) p.lineTo(x, y); else p.moveTo(x, y); } p.stroke(); }
    lines(p, 162, 20, 48, 12, 9, 'rgba(50, 66, 74, 0.6)', random);
  });
  on(g, SHEET.note, (p, w, h) => { p.fillStyle = '#ffe38a'; p.fillRect(0, 0, w, h); lines(p, 8, 14, 42, 5, 9, 'rgba(60, 60, 70, 0.7)', random, 2.4); });
  on(g, SHEET.label, (p, w, h) => { p.fillStyle = '#e9e5da'; p.fillRect(0, 0, w, h); p.fillStyle = '#2b3942'; p.font = mono(700, 15); p.fillText('A.R.C.H.', 10, 21); p.fillStyle = '#1f8f96'; p.fillRect(96, 6, 14, 18); });
  on(g, SHEET.cloth, (p, w, h) => { p.fillStyle = '#e8e8e4'; p.fillRect(0, 0, w, h); for (let k = 0; k < 400; k++) { p.fillStyle = random() > 0.5 ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.25)'; p.fillRect(random() * w, random() * h, 2, 2); } });
  // ---- (what is left of the emblem's place until it is in, and the white corner plain things read)
  on(g, SHEET.emblem, (p, w, h) => { p.fillStyle = '#17323a'; p.fillRect(0, 0, w, h); });
  g.fillStyle = '#fff'; g.fillRect(SIZE - 8, SIZE - 8, 8, 8);
}

/** THE FLOOR'S BOARDS: pale oak, eight boards across the square; how shiny each is, in the fourth number. */
export function boardsPicture(): THREE.DataTexture {
  const size = 512, boards = 8, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true }), random = seeded(41), tall = size / boards;
  const shine = new Float32Array(size * size);
  if (g) for (let b = 0; b < boards; b++) {
    // (each row is two boards end to end, their joint somewhere else than the row before's)
    const cut = Math.floor(((b * 0.37 + 0.1) % 1) * size);
    for (let half = 0; half < 2; half++) {
      const light = 57 + random() * 11, warm = 34 + random() * 5, gloss = 0.55 + random() * 0.3, x0 = half ? cut : cut - size / 2;
      for (const wrap of [-size, 0, size]) {
        g.save(); g.beginPath(); g.rect(x0 + wrap, b * tall, size / 2, tall); g.clip();
        g.fillStyle = `hsl(33, ${warm}%, ${light}%)`; g.fillRect(x0 + wrap, b * tall, size / 2, tall);
        const grain = seeded(b * 7 + half * 3 + 5);
        for (let k = 0; k < 34; k++) {
          const y = b * tall + grain() * tall, bend = (grain() - 0.5) * 8;
          g.strokeStyle = grain() > 0.42 ? `rgba(112, 72, 34, ${0.05 + grain() * 0.13})` : `rgba(255, 236, 200, ${0.05 + grain() * 0.1})`;
          g.lineWidth = 0.6 + grain() * 1.9;
          g.beginPath(); g.moveTo(x0 + wrap - 4, y); g.bezierCurveTo(x0 + wrap + 80, y + bend, x0 + wrap + 170, y - bend, x0 + wrap + 260, y + bend * 0.4); g.stroke();
        }
        g.fillStyle = 'rgba(62, 40, 20, 0.55)'; g.fillRect(x0 + wrap, b * tall, 1.6, tall);
        g.restore();
      }
      for (let y = b * tall; y < (b + 1) * tall; y++) for (let k = 0; k < size / 2; k++) shine[y * size + ((x0 + k + size) % size)] = gloss;
    }
    g.fillStyle = 'rgba(62, 40, 20, 0.6)'; g.fillRect(0, b * tall, size, 1.6);
  }
  const data = new Uint8Array(size * size * 4), read = g ? g.getImageData(0, 0, size, size).data : null;
  for (let k = 0; k < size * size; k++) for (let c = 0; c < 4; c++) data[k * 4 + c] = c < 3 ? read?.[k * 4 + c] ?? 180 : Math.round(shine[k] * 255);
  const picture = new THREE.DataTexture(data, size, size);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
  picture.magFilter = THREE.LinearFilter; picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.generateMipmaps = true; picture.anisotropy = 8;
  picture.needsUpdate = true;
  return picture;
}

/** How far round and how far up and down the outdoors reaches (radians), and its picture: far hills to near trees, in haze. */
export const OUTDOORS = Object.freeze({ round: 1.35, down: -0.42, up: 0.62 });
export function outdoorsPicture(): THREE.CanvasTexture {
  const w = 1024, h = 512, canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d'), random = seeded(77);
  /** the line `up` radians over level */
  const level = (up: number): number => h * (1 - (up - OUTDOORS.down) / (OUTDOORS.up - OUTDOORS.down));
  if (g) {
    const sky = g.createLinearGradient(0, 0, 0, level(0));
    sky.addColorStop(0, '#5a97d3'); sky.addColorStop(0.45, '#86b8e2'); sky.addColorStop(0.75, '#b5d2e4'); sky.addColorStop(0.9, '#e2dcc8'); sky.addColorStop(1, '#f0d6a6');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // thin cloud, drawn out along the sky and lit from below
    for (let k = 0; k < 26; k++) {
      const x = random() * w, y = level(0.12 + random() * 0.42), long = 60 + random() * 170, thick = 3 + random() * 9;
      const c = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      c.addColorStop(0, `rgba(255, 246, 230, ${0.16 + random() * 0.22})`); c.addColorStop(1, 'rgba(255, 246, 230, 0)');
      g.save(); g.translate(x, y); g.rotate((random() - 0.5) * 0.12); g.scale(long, thick); g.fillStyle = c; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
    }
    // HILLS, each nearer range darker, greener and clearer
    const ranges = [[0.13, 0.06, '#a9bfcb'], [0.085, 0.055, '#86a8ab'], [0.035, 0.05, '#64907f'], [-0.015, 0.04, '#4c7a5c']] as const;
    ranges.forEach(([up, rise, colour], r) => {
      const at = [random() * 6, random() * 6, random() * 6];
      const line = (x: number): number => level(up + rise * (0.5 * Math.sin(x * 0.0062 + at[0]) + 0.3 * Math.sin(x * 0.015 + at[1]) + 0.13 * Math.sin(x * 0.041 + at[2]) + 0.05 * Math.sin(x * 0.11 + r)));
      const fill = g.createLinearGradient(0, level(up + rise), 0, level(up - 0.12));
      fill.addColorStop(0, colour); fill.addColorStop(1, r < 3 ? '#b8c2b0' : '#88a878');
      g.fillStyle = fill; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) g.lineTo(x, line(x));
      g.lineTo(w, h); g.fill();
    });
    // TREES: crowns of many small leaves in clumps, the sun on their right sides, nearer ones bigger and darker
    const tree = (x: number, base: number, size: number, near: number): void => {
      g.fillStyle = `hsl(28, 20%, ${30 - near * 14}%)`; g.fillRect(x - size * 0.035, base - size * 0.75, size * 0.07, size * 0.8);
      const clumps = Math.round(5 + near * 5), dab = Math.max(1.1, size * 0.028);
      for (let layer = 0; layer < 2; layer++) for (let k = 0; k < clumps; k++) {
        const a = (k / clumps) * 6.28 + random(), r = 0.3 + random() * 0.18, cx = x + Math.cos(a) * r * size * 0.62, cy = base - size * 0.98 + Math.sin(a) * r * size * 0.72, cr = size * (0.17 + random() * 0.09);
        for (let d = 0; d < 34 + near * 50; d++) {
          const b = random() * 6.28, q = Math.sqrt(random()) * cr, px = cx + Math.cos(b) * q, py = cy + Math.sin(b) * q * 0.86;
          const sunny = Math.max(0, Math.min(1, 0.5 + (Math.cos(b + 0.6) * q) / cr * 0.5)) * (layer ? 1 : 0.35);
          g.fillStyle = `hsl(${108 - sunny * 42 - near * 4}, ${20 + sunny * 24 + near * 8}%, ${37 - near * 15 + sunny * 27 + random() * 5}%)`;
          g.beginPath(); g.ellipse(px, py, dab * (0.8 + random()), dab * (0.55 + random() * 0.5), random() * 3, 0, 7); g.fill();
        }
      }
    };
    // (a line of them along the foot of the hills, in haze)
    for (let k = 0; k < 54; k++) tree(random() * w, level(-0.045 - random() * 0.02), 15 + random() * 16, 0);
    const lawn = g.createLinearGradient(0, level(-0.06), 0, h);
    lawn.addColorStop(0, '#b9c78f'); lawn.addColorStop(0.35, '#86a765'); lawn.addColorStop(1, '#5c8350');
    g.fillStyle = lawn; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) g.lineTo(x, level(-0.062 + 0.006 * Math.sin(x * 0.02) + 0.004 * Math.sin(x * 0.053)));
    g.lineTo(w, h); g.fill();
    // (long shadows and light across the grass)
    for (let k = 0; k < 60; k++) { const y = level(-0.075 - random() ** 1.5 * 0.3), long = 40 + random() * 150; g.fillStyle = random() > 0.5 ? 'rgba(255, 240, 180, 0.13)' : 'rgba(40, 74, 48, 0.12)'; g.beginPath(); g.ellipse(random() * w, y, long, 1.5 + (h - y < 0 ? 0 : (y / h) * 4), 0, 0, 7); g.fill(); }
    // (some nearer, standing apart, so the hills are seen between them)
    [[70, 0.105, 92], [196, 0.085, 60], [330, 0.13, 118], [452, 0.08, 52], [575, 0.09, 58], [742, 0.12, 104], [806, 0.085, 58], [930, 0.135, 128]].forEach(([x, down, size]) => tree(x + random() * 20, level(-down), size, 0.5 + size / 256));
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}
