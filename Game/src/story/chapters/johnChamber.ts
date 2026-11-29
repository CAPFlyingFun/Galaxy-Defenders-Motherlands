// ============================================================================
// johnChamber.ts -- THE PROLOGUE, SCENES 2 AND 3: "THE CHAMBER" AND "THE SEAL" (John), as a script.
//
// Joshua's opening demo, Draft 1 (2026-11-22; docs/plan/MOTHERLANDS_PLAN.md section 5). Story and dialogue are
// PROVISIONAL. The draft's own words are kept as they are: "Almost like… instructions.", the scanner's UNKNOWN ENERGY
// ACTIVITY (source: central structure, pattern: increasing, classification: unavailable), "back to the entrance!",
// "…lower passage…", "What is this place?", and the title card. Every other line here is MINE, a blockout's, marked
// (mine) where it is said, short, in John's dry voice from Scene 1, to be replaced by Joshua's.
//
//   SCENE 2 (07:51)  He steps into a huge round chamber; the expedition is round a central structure with a faint
//                    blue light moving under its surface. OBJECTIVE: Investigate the central structure:
//                      1. scan the three symbols on the column (SCAN, as in the passage);
//                      2. examine the damaged control mechanism on its far side (EXAMINE);
//                      3. compare the symbols with earlier finds (COMPARE: the easy puzzle, ui/comparePanel.ts).
//                    "Almost like… instructions." The scanner's warning. The symbols light one by one, round the room.
//                    A deep rumble.
//   SCENE 3 (07:58)  The chamber shakes; "back to the entrance!"; the expedition run for it; a stone barrier comes
//                    down. OBJECTIVE: Reach the exit: he cannot (the barrier drops the moment he gets near: never a
//                    fail). Sealed in. His radio: static, and a broken "…lower passage…". Grinding stone somewhere: the
//                    passages shifting. A new archway grinds open; through it, a ledge over an enormous tunnel, bridges
//                    and structures far below. "What is this place?" An unknown signal. The lights go out. Black, a low
//                    mechanical pulse, and the TITLE: GALAXY DEFENDERS: MOTHERLANDS. Then on to Mary (Scene 4).
// ============================================================================

import * as THREE from 'three';
import type { StoryDirector, ScanReport } from '../storyDirector';
import type { PrologueWorld } from './johnPrologue';
import { ComparePanel, type CompareRow } from '../../ui/comparePanel';
import { COLUMN_SYMBOLS } from '../../world/prologue/chamber';

/** The three symbols on the column, by their scan's name. */
const COLUMN = ['column1', 'column2', 'column3'] as const;

/** What the scanner says of each (PROVISIONAL, a blockout's words). */
const REPORTS: Record<string, ScanReport> = {
  column1: { title: 'A.R.C.H. FIELD SCANNER · COLUMN SYMBOL 1', lines: ['Carved, hardly worn', 'Outer form as the passage’s S-2xx', 'Surface 31 °C · the rock round it 14 °C'] },
  column2: { title: 'A.R.C.H. FIELD SCANNER · COLUMN SYMBOL 2', lines: ['Carved, hardly worn', 'Outer form as the passage’s S-4xx', 'Faint energy reading under the surface'] },
  column3: { title: 'A.R.C.H. FIELD SCANNER · COLUMN SYMBOL 3', lines: ['Carved, hardly worn', 'Outer form as the passage’s S-1xx', 'Energy reading: rising'] },
};

/** The comparison: each column symbol beside the match from the passage, a near-match (same outer form) and another. */
const COMPARE: readonly CompareRow[] = [
  { symbol: COLUMN_SYMBOLS[0], choices: [209, 205, 312] },
  { symbol: COLUMN_SYMBOLS[1], choices: [418, 433, 101] },
  { symbol: COLUMN_SYMBOLS[2], choices: [523, 109, 101] },
];

/** The expedition's speakers, by the name the lines give (for their stand-ins to turn and gesture). */
const SPEAKERS: Record<string, string> = { 'EXPEDITION LEADER': 'leader', RESEARCHER: 'researcher' };

/** Scenes 2 and 3, from `from` (2, or 3 for a test start). */
export async function playTheChamber(story: StoryDirector, w: PrologueWorld, from: number): Promise<void> {
  const ug = w.underground, ch = ug.chamber, ex = ug.expedition;
  // (the one speaking turns to John and moves a hand)
  story.onSay = (who, seconds) => { const id = SPEAKERS[who]; if (id) ex.talk(id, seconds); };
  if (from <= 2) await sceneTwo(story, w);
  else {
    // (a test start at the seal: the chamber as Scene 2 leaves it)
    story.locked = false;
    story.overlay.fade(0, 0.3);
    w.flashlight.set(true);
    ch.energy = 0.9;
    for (let k = 0; k < 3; k++) ch.lightSymbol(k);
    for (let k = 0; k < ch.friezeSymbols; k++) ch.lightFrieze(k);
    w.sounds.setHum(0.9);
  }
  await sceneThree(story, w);
}

/** Energy rising (or falling) to `to` over `seconds`, the hum with it. */
async function energyTo(story: StoryDirector, w: PrologueWorld, to: number, seconds: number): Promise<void> {
  const ch = w.underground.chamber, from = ch.energy, start = story.now;
  await story.until(() => {
    const k = Math.min(1, (story.now - start) / seconds);
    ch.energy = from + (to - from) * k;
    w.sounds.setHum(ch.energy);
    return k >= 1;
  });
}

/** The floor spot in front of a column symbol (outside the dais), for the way to it. */
function spotBefore(at: THREE.Vector3, facing: THREE.Vector3): { x: number; z: number } {
  return { x: at.x + facing.x * 2.5, z: at.z + facing.z * 2.5 };
}

async function sceneTwo(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const ch = w.underground.chamber;
  // a test start in the chamber: up out of the black (the passage's opening is Scene 1's)
  if (w.startScene === 2) { story.overlay.fade(0, 0.4); w.flashlight.set(true); story.locked = false; }
  ch.energy = 0.18;
  w.sounds.setHum(0.18);
  story.overlay.showChip('07:51  ·  THE CHAMBER', 4.5);
  await story.wait(0.9);
  // (mine) the expedition greet him
  await story.say('EXPEDITION LEADER', 'There he is. Took you long enough.');
  await story.say('JOHN', 'You said you found another rock.');
  await story.say('EXPEDITION LEADER', 'I said we found something.');
  await story.say('RESEARCHER', 'Same symbols as your wall. All the way round the room.');
  await story.say('EXPEDITION LEADER', 'Scan the three on the column. Then tell me what you make of it.');

  // ---- OBJECTIVE: INVESTIGATE THE CENTRAL STRUCTURE. 1. Scan the three symbols --------------------------------------
  story.objective('INVESTIGATE THE CENTRAL STRUCTURE', 'Scan the symbols on the column · 0 / 3');
  story.addScannables(ch.symbols);
  const before = story.reportFor;
  story.reportFor = (id) => REPORTS[id] ?? before?.(id) ?? { title: 'A.R.C.H. FIELD SCANNER', lines: [] };
  // (the way: to the nearest symbol not yet scanned)
  const nextSymbol = (): void => {
    const me = w.john();
    let best: { x: number; z: number } | null = null, far = Infinity;
    for (const s of ch.symbols) {
      if (story.isScanned(s.id)) continue;
      const p = spotBefore(s.at, s.facing), d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d < far) { far = d; best = p; }
    }
    story.setWaypoint(best);
  };
  nextSymbol();
  story.hint('Three symbols round the column: look at one and tap SCAN', 7);
  const was = story.onScanned;
  story.onScanned = (id) => {
    was?.(id);
    if (!COLUMN.includes(id as (typeof COLUMN)[number])) return;
    const n = story.scannedOf(COLUMN);
    story.objectiveLine(`Scan the symbols on the column · ${n} / 3`);
    // (each scan wakes it a little: the veins quicken, the hum rises)
    ch.energy = Math.min(0.4, ch.energy + 0.06);
    w.sounds.setHum(ch.energy);
    nextSymbol();
  };
  await story.until(() => story.scannedOf(COLUMN) === 3 && !story.overlay.displayOpen);
  story.onScanned = was;
  // (mine)
  await story.say('JOHN', 'The stone’s warm. Like something’s running inside it.');
  await story.say('RESEARCHER', 'There’s a mechanism on the far side. Something cracked it.');

  // ---- 2. Examine the damaged control mechanism --------------------------------------------------------------------
  story.objectiveLine('Examine the damaged control mechanism');
  const mech = ch.mechanismAt;
  const out = new THREE.Vector3(mech.x - ch.centre.x, 0, mech.z - ch.centre.z).normalize();
  story.setWaypoint({ x: mech.x + out.x * 1.3, z: mech.z + out.z * 1.3 });
  let examined = false;
  story.addThing({
    id: 'mechanism', at: mech, word: 'EXAMINE', reach: 2.3,
    act: () => {
      examined = true;
      w.sounds.scanner('start');
      story.overlay.showDisplay('A.R.C.H. FIELD SCANNER · CONTROL MECHANISM', { rows: [[...COLUMN_SYMBOLS]], known: new Set(), reconstructed: 0.7 }, [
        'Three symbol dials · dial 2 cracked through, jammed',
        'The dials carry the column’s three symbols',
        'Residual power, from the central structure',
      ], 9, () => undefined);
    },
  });
  await story.until(() => examined && !story.overlay.displayOpen);
  story.removeThing('mechanism');
  // (mine)
  await story.say('JOHN', 'Three dials, the same three symbols. And the middle one’s broken.');

  // ---- 3. Compare the symbols with earlier finds (the easy puzzle) ---------------------------------------------------
  story.objectiveLine('Compare the symbols with earlier finds');
  story.hint('Tap COMPARE at the mechanism', 6);
  const panel = new ComparePanel(story.overlay.top, COMPARE);
  panel.onSolved = (row) => { ch.lightSymbol(row, 0.55); w.sounds.chime(row); };
  panel.onWrong = () => w.sounds.buzz();
  panel.onClosed = () => { story.panelOpen = false; };
  story.addThing({
    id: 'compare', at: mech, word: 'COMPARE', reach: 2.6,
    act: () => { panel.show(); story.panelOpen = true; w.sounds.scanner('start'); },
  });
  await story.until(() => panel.done && !panel.open);
  story.panelOpen = false;
  story.removeThing('compare');
  panel.dispose();
  story.setWaypoint(null);
  story.objectiveDone();
  story.overlay.showDisplay('A.R.C.H. SCANNER · COMPARISON', { rows: [[...COLUMN_SYMBOLS]], known: new Set(COLUMN_SYMBOLS), reconstructed: 1 }, [
    'All three match the passage inscriptions exactly',
    'Inscription 1: the same three, in the same order',
    'The frieze round the chamber: the same families, again and again',
  ], 6, () => undefined);
  await story.wait(1.2);
  // (the draft's own words)
  await story.say('JOHN', 'They repeat around the room, but they’re not identical.');
  await story.say('JOHN', 'Almost like… instructions.');
  await story.say('RESEARCHER', 'Instructions for what?');   // (mine)

  // ---- THE SCANNER'S WARNING (the draft's own words) -------------------------------------------------------------------
  story.overlay.closeDisplay();
  w.sounds.warning();
  story.overlay.showDisplay('⚠  UNKNOWN ENERGY ACTIVITY', null, [
    'Source: central structure',
    'Pattern: increasing',
    'Classification: unavailable',
  ], 8, () => undefined, true);
  const rising = energyTo(story, w, 0.75, 4.5);
  // (mine)
  await story.say('EXPEDITION LEADER', 'John… what did you do?');
  await story.say('JOHN', 'I didn’t touch anything!');
  await rising;

  // ---- THE SYMBOLS LIGHT ONE BY ONE: the column's three, then round the room from the doorway both ways ---------------
  for (let k = 0; k < 3; k++) { ch.lightSymbol(k); w.sounds.chime(k + 3); await story.wait(0.55); }
  const n = ch.friezeSymbols, half = Math.ceil(n / 2);
  for (let i = 0; i < half; i++) {
    ch.lightFrieze(Math.floor(n / 2) + i);
    ch.lightFrieze(Math.floor(n / 2) - 1 - i);
    if (i % 6 === 0) w.sounds.chime(6 + ((i / 6) % 6));
    await story.wait(0.07);
  }
  // ---- A DEEP RUMBLE ------------------------------------------------------------------------------------------------
  void energyTo(story, w, 1, 3);
  w.sounds.rumble(4.5, 0.95);
  story.shake(0.025, 4.2);
  ch.shed(4);
  await story.wait(4.4);
}

async function sceneThree(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const ug = w.underground, ch = ug.chamber, ex = ug.expedition, t = ug.tunnel;
  story.overlay.showChip('07:58  ·  THE SEAL', 4);
  // ---- THE CHAMBER SHAKES: thrown off balance a moment --------------------------------------------------------------
  w.sounds.rumble(6, 1);
  story.shake(0.075, 3.6);
  ch.shed(10);
  const me = w.john();
  ch.dropStones(me.x, me.z, 5);
  w.flashlight.flicker([0.1, 0.18, 0.6, 0.7, 1.4, 1.5], true);
  story.locked = true;
  await story.wait(0.5);

  // ---- "BACK TO THE ENTRANCE!" They run for it; the barrier starts down ---------------------------------------------
  const door = ch.doorAt, outX = -t.endDir.x, outZ = -t.endDir.z, sideX = outZ, sideZ = -outX;
  // (each a little to one side of the others: in through the doorway one after another, and on up the crack's own
  //  middle line, out of sight round its bend)
  const lane = [-0.4, 0, 0.4];
  const crack = (s: number) => { const p = t.pointAt(s, { x: 0, z: 0, tx: 0, tz: 0 }); return { x: p.x, z: p.z }; };
  ex.runOut(ex.where().map((_p, k) => [
    { x: door.x - outX * 2.4 + sideX * lane[k], z: door.z - outZ * 2.4 + sideZ * lane[k] },
    { x: door.x + sideX * lane[k] * 0.6, z: door.z + sideZ * lane[k] * 0.6 },
    crack(t.length - 3), crack(t.length - 6.5 - k),
  ]));
  ch.startSeal();
  ch.onSealed = () => {
    w.sounds.slam(1);
    story.shake(0.05, 0.8);
    ch.shed(3);
    ch.dropStones(door.x - outX * 2, door.z - outZ * 2, 3);
  };
  w.sounds.grind(8, 0.85);
  void story.say('EXPEDITION LEADER', 'Everyone — back to the entrance!', { seconds: 2.4 });   // (the draft's words)
  await story.wait(1.0);
  story.locked = false;
  story.objective('REACH THE EXIT', 'The barrier is coming down');
  story.setWaypoint({ x: door.x, z: door.z });
  // (he cannot reach it: it drops the moment he gets near, once the others are through; never a fail)
  await story.until(() => ch.sealed);
  story.setWaypoint(null);
  story.objectiveLine('The way out is sealed');
  await story.wait(0.9);
  await story.say('JOHN', 'No. No, no, no…');   // (mine)
  story.overlay.setObjective(null);
  await story.wait(0.8);

  // ---- SEALED IN. HIS CALLS GET ONLY STATIC, AND A BROKEN "…lower passage…" -----------------------------------------
  await story.say('JOHN', 'Can anyone hear me? The entrance is sealed. I’m still inside.', { radio: true });   // (mine)
  w.sounds.brokenRadio(3.6);
  await story.say('EXPEDITION LEADER', '…John… —ear me? …lower passage… —', { radio: true, seconds: 3.6 });   // ("…lower passage…": the draft's)
  await story.say('JOHN', 'Say again! Which passage?', { radio: true });   // (mine)
  w.sounds.brokenRadio(2.4);
  await story.wait(2.6);
  // (the team separated in shifting passages: stone grinding somewhere beyond the walls)
  w.sounds.grind(3.5, 0.35);
  story.shake(0.012, 3);
  await story.wait(2.4);

  // ---- A NEW ARCHWAY grinds open -------------------------------------------------------------------------------------
  await ug.openArch();
  w.sounds.grind(6.6, 1);
  story.shake(0.03, 6.4);
  ch.shed(6);
  story.objective('FIND ANOTHER WAY OUT', 'Through the new archway');   // (mine: the draft has no objective here)
  story.setWaypoint({ x: ch.archAt.x, z: ch.archAt.z });
  await story.until(() => ch.archOpen);
  // (out onto the ledge, to its edge)
  await story.until(() => {
    const p = w.john();
    const along = (p.x - ch.centre.x) * ch.archOut.x + (p.z - ch.centre.z) * ch.archOut.z;
    if (along > ch.radius + 0.5) story.setWaypoint({ x: ch.ledgeEdgeAt.x, z: ch.ledgeEdgeAt.z });
    return Math.hypot(p.x - ch.ledgeEdgeAt.x, p.z - ch.ledgeEdgeAt.z) < 2.6;
  });
  story.objectiveDone();
  story.setWaypoint(null);
  await story.wait(1.2);
  await story.say('JOHN', 'What is this place?');   // (the draft's own words)

  // ---- AN UNKNOWN SIGNAL ---------------------------------------------------------------------------------------------
  w.sounds.scanner('start');
  w.sounds.warning();
  story.overlay.showDisplay('A.R.C.H. SCANNER · SIGNAL DETECTED', null, [
    'Source: unknown',
    'Bearing: below',
    'Not an A.R.C.H. frequency · repeating',
  ], 6, () => undefined, true);   // (mine: the draft says "an unknown signal")
  await story.wait(4.5);

  // ---- THE LIGHTS GO OUT ---------------------------------------------------------------------------------------------
  story.overlay.closeDisplay();
  story.locked = true;
  w.flashlight.flicker([0.15, 0.3, 0.42, 0.9, 1.05, 1.7, 1.78, 2.3], true);
  const start = story.now;
  w.sounds.setHum(0);
  await story.until(() => {
    const k = Math.min(1, (story.now - start) / 2.6);
    ug.setLights(1 - k);
    return k >= 1;
  });
  w.flashlight.set(false);
  // ---- CUT TO BLACK. A LOW MECHANICAL PULSE. THE TITLE --------------------------------------------------------------
  story.overlay.fade(1, 0.25);
  story.overlay.setObjective(null);
  await story.wait(1.2);
  w.sounds.setPulse(true);
  await story.wait(2.6);
  story.overlay.showTitle(['GALAXY DEFENDERS', 'MOTHERLANDS']);
  await story.wait(6.5);

  // ---- ON TO MARY (Scene 4), or the end of what is built ------------------------------------------------------------
  const next = w.toHeadquarters;
  if (next) {
    story.overlay.showCard('PROLOGUE COMPLETE', [
      'John is sealed beneath the island.',
      'Next: Day 10 · A.R.C.H. Headquarters (Mary)',
    ], [
      { label: 'Continue', act: () => { story.overlay.hideCard(); w.sounds.setPulse(false); next(); } },
      { label: 'Play again', act: () => w.playAgain() },
    ], true);
  } else {
    story.overlay.showCard('PROLOGUE COMPLETE', ['John is sealed beneath the island.'], [
      { label: 'Play again', act: () => w.playAgain() },
      { label: 'Keep exploring', act: () => { story.overlay.hideCard(); story.overlay.showTitle(null); story.overlay.fade(0, 1); w.sounds.setPulse(false); story.locked = false; w.flashlight.set(true); } },
    ], true);
  }
}
