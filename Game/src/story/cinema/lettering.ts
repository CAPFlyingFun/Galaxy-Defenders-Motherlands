// ============================================================================
// lettering.ts -- THE GAME'S OWN LETTERS, for the title and the chapter cards: capitals and numbers drawn as lines.
//
// Drawn here rather than taken from a font so they are the same on every phone, cost no download, and can be DRAWN: a line
// can write itself. One stroke of one width; the A has no bar, and the E is three bars and nothing else.
//
// Each letter is a path in a box 100 high, its own width beside it. `word` puts them in a row as one SVG.
// ============================================================================

const LETTERS: Readonly<Record<string, readonly [number, string]>> = {
  A: [84, 'M0 100L42 0L84 100'],
  B: [68, 'M0 0H40A25 24 0 0 1 40 48H0M40 48A26 26 0 0 1 40 100H0V0'],
  C: [82, 'M82 20A46 50 0 1 0 82 80'],
  D: [80, 'M0 0H30A50 50 0 0 1 30 100H0Z'],
  E: [62, 'M0 0H62M0 50H54M0 100H62'],
  F: [60, 'M0 100V0H60M0 50H50'],
  G: [86, 'M83 21A46 50 0 1 0 86 62V54H50'],
  H: [74, 'M0 0V100M74 0V100M0 50H74'],
  I: [0, 'M0 0V100'],
  J: [50, 'M50 0V68A25 32 0 0 1 0 70'],
  K: [70, 'M0 0V100M68 0L0 58M24 40L70 100'],
  L: [58, 'M0 0V100H58'],
  M: [88, 'M0 100V0L44 58L88 0V100'],
  N: [76, 'M0 100V0L76 100V0'],
  O: [96, 'M48 0A48 50 0 1 1 47.9 0Z'],
  P: [66, 'M0 100V0H38A27 27 0 0 1 38 55H0'],
  Q: [96, 'M48 0A48 50 0 1 1 47.9 0ZM58 68L92 104'],
  R: [70, 'M0 100V0H40A27 27 0 0 1 40 54H0M38 54L70 100'],
  S: [68, 'M64 17C58 5 47 0 34 0C15 0 3 10 3 26C3 43 18 47 34 50C52 53.500 67 58 67 74C67 90 53 100 34 100C18 100 6 94 0 82'],
  T: [76, 'M0 0H76M38 0V100'],
  U: [74, 'M0 0V62A37 38 0 0 0 74 62V0'],
  V: [82, 'M0 0L41 100L82 0'],
  W: [112, 'M0 0L29 100L56 22L83 100L112 0'],
  X: [76, 'M0 0L76 100M76 0L0 100'],
  Y: [78, 'M0 0L39 50L78 0M39 50V100'],
  Z: [70, 'M0 0H70L0 100H70'],
  0: [72, 'M36 0A36 50 0 1 1 35.900 0Z'], 1: [22, 'M0 18L22 0V100'],
  2: [64, 'M2 24A31 27 0 1 1 57 42L0 100H64'], 3: [64, 'M4 14A30 25 0 1 1 32 48A32 26 0 1 1 2 84'],
  4: [72, 'M52 100V0L0 70H72'], 5: [64, 'M60 0H10L5 44A32 29 0 1 1 2 84'],
  6: [68, 'M54 0L10 52M34 34A34 33 0 1 1 33.900 34Z'], 7: [64, 'M0 0H64L22 100'],
  8: [66, 'M33 0A27 24 0 1 1 32.900 0ZM33 48A33 26 0 1 1 32.900 48Z'], 9: [68, 'M34 0A34 33 0 1 1 33.900 0ZM58 48L14 100'],
  '-': [36, 'M0 52H36'], '.': [0, 'M0 99V100'], ':': [0, 'M0 30V31M0 78V79'], '’': [6, 'M6 0L0 20'], '&': [76, 'M76 100L18 26A18 16 0 1 1 48 26L10 58A28 24 0 1 0 60 78L74 52'],
};
const SPACE = 46;

export interface Lettered {
  /** The word's width and height in its own units (100 a letter's height, and the stroke's ends). */
  readonly wide: number;
  readonly tall: number;
  /** One path a letter, in order (spaces left out): `pathLength` 1, so a dash of 1 is all of it. */
  readonly paths: readonly SVGPathElement[];
  readonly svg: SVGSVGElement;
}

/** `text` in the game's letters, `gap` between them, `stroke` thick, `pad` round it (a letter is 100 high). What it has no letter for is left out. */
export function word(text: string, gap = 38, stroke = 9, pad = stroke): Lettered {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), paths: SVGPathElement[] = [];
  let x = pad;
  for (const c of text.toUpperCase()) {
    if (c === ' ') { x += SPACE; continue; }
    const letter = LETTERS[c];
    if (!letter) continue;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', letter[1]);
    p.setAttribute('transform', `translate(${x.toFixed(1)} ${pad})`);
    p.setAttribute('pathLength', '1');
    svg.appendChild(p);
    paths.push(p);
    x += letter[0] + gap;
  }
  const wide = x - gap + pad, tall = 100 + pad * 2;
  svg.setAttribute('viewBox', `0 0 ${wide.toFixed(1)} ${tall}`);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(stroke));
  svg.setAttribute('stroke-linejoin', 'miter');
  // (square corners stay square; the sharp ones, an A's or an M's, are cut off flat at the letters' own height)
  svg.setAttribute('stroke-miterlimit', '1.5');
  // (read out as words, whatever draws them)
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', text);
  return { wide, tall, paths, svg };
}
