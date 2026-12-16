// johnCasual/j5-gear.ts -- the GAME'S GEAR for John's J5, CASUAL JACKET SET (j5.ts): his belt, holsters, guns, boots and the
// A.R.C.H. emblem, in its blue (looks/gear.ts `johnCasualGear` says what each number does). Kept apart from j5.ts, which
// brings in the Character Builder's code: the fast heroine reads only this.
import type { JohnCasualGear } from '../gear';

export const J5_GEAR: JohnCasualGear = {
  accent: '#22a4e6',
  // THE JACKET'S STAND-UP COLLAR (the board's): in the jacket's navy (j5.ts J5_COLOURS.jacket), edged in its blue, open
  // at his front where the jacket opens over his tee, standing a little under half way up his neck, and starting DOWN
  // ON THE JACKET'S NECKLINE (Joshua, 2026-12-16: "J5's collar isn't connected to the jacket… it looks weird": from the
  // neck's joint it floated over a band of his skin)
  collar: { colour: '#1f2433', open: 70, to: 0.42, from: -0.2 },
};
