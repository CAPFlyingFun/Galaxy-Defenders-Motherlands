// ============================================================================
// johnPrologue.ts -- THE PROLOGUE, SCENE 1: "BENEATH THE ISLAND" (John), as a script.
//
// Joshua's opening demo, Draft 1 (2026-11-22; docs/plan/MOTHERLANDS_PLAN.md, section 5 "The opening demo"). Story and
// dialogue are PROVISIONAL: the lines below are the draft's own, and change when the draft does. Written so it reads
// like the draft: each `await` waits for the game (a line read, a place reached, a wall scanned).
//
//   DAY 9 | 07:42 | A.R.C.H. EXPEDITION SITE. Black. Water dripping. The radio.
//   The flashlight flickers on; the player takes over. OBJECTIVE: Rejoin the expedition.
//   The markings that "weren't in the original survey"; John scans them; the A.R.C.H. display rebuilds part of an
//   inscription, several symbols unidentified. A faint vibration: "Did anyone else feel that?"
//   Further on, the vibration again, a little stronger. At the passage's end, the chamber's blue light through a gap.
//
// Two more walls of markings can be found and scanned on the way (not needed): their symbols repeat the first
// wall's, and not quite, which is where Scene 2's "almost like... instructions" begins.
//
// SINCE 2026-11-28 THE SCENE GOES ON: through the gap (a crack at the passage's end) into the chamber, where the
// expedition is: "Rejoin the expedition" is done as he steps in, and Scenes 2 and 3 follow without a cut
// (story/chapters/johnChamber.ts). `playJohnPrologue` runs the three in order; a test start (?scene=2, 3) skips ahead.
// ============================================================================

import type { StoryDirector, ScanReport } from '../storyDirector';
import type { Tunnel } from '../../world/prologue/tunnel';
import type { Flashlight } from '../../world/prologue/flashlight';
import type { CaveSounds } from '../../world/prologue/caveSounds';
import type { Underground } from '../../world/prologue/underground';
import { playTheChamber } from './johnChamber';

/** What the script works with in the scene. */
export interface PrologueWorld {
  readonly tunnel: Tunnel;
  /** The whole place: the passage, the chamber, the expedition, what lies past the arch (world/prologue/underground.ts). */
  readonly underground: Underground;
  readonly flashlight: Flashlight;
  readonly sounds: CaveSounds;
  /** The scene this start begins at (1; 2 or 3 for a test start: story/prologueSave.ts). */
  readonly startScene: number;
  /** How far along the passage John is (metres from its start). */
  progress(): number;
  /** Where John stands now. */
  john(): { x: number; z: number };
  /** The demo again from the start (nothing kept; the game restarts, on the prologue). */
  playAgain(): void;
  /** On to Scene 4, Mary at headquarters (kept, and the game restarts into it); null if it is not there. */
  readonly toHeadquarters: (() => void) | null;
}

/** JOHN'S PROLOGUE, Scenes 1 to 3, in order, from the scene this start begins at. */
export async function playJohnPrologue(story: StoryDirector, w: PrologueWorld): Promise<void> {
  if (w.startScene <= 1) await playBeneathTheIsland(story, w);
  await playTheChamber(story, w, w.startScene <= 1 ? 2 : w.startScene);
}

/** The three walls that can be scanned, in the order they are passed. */
const WALLS = ['markingA', 'markingB', 'markingC'] as const;

/** What the scanner's display says of each wall. (PROVISIONAL, a blockout's words.) */
const REPORTS: Record<string, ScanReport> = {
  markingA: {
    title: 'A.R.C.H. FIELD SCANNER · INSCRIPTION 1',
    lines: [
      'Reconstructed 58% · 18 symbols',
      'Identified: 4 types (S-101, S-205, S-312, S-418)',
      'Unidentified: 6 · no match in expedition records',
      'Not in the original survey · est. 30 m of sediment above',
    ],
  },
  markingB: {
    title: 'A.R.C.H. FIELD SCANNER · INSCRIPTION 2',
    lines: [
      'Reconstructed 41% · 10 symbols',
      'S-101, S-205, S-312, S-418 repeat from Inscription 1',
      'Near-matches: S-109, S-433 · same outer form, different marks',
      'Order differs from Inscription 1',
    ],
  },
  markingC: {
    title: 'A.R.C.H. FIELD SCANNER · INSCRIPTION 3',
    lines: [
      'Reconstructed 33% · 12 symbols',
      'S-101 appears 5 times',
      'Unidentified: 7 · outer forms unknown (family 6xx)',
      'Note: arrangement suggests a sequence',
    ],
  },
};

/** The line under the objective: the walls scanned so far. */
function scannedLine(story: StoryDirector): string {
  const n = story.scannedOf(WALLS);
  return n === 0 ? 'Follow the passage' : `Follow the passage · markings ${n} / ${WALLS.length}`;
}

/** Scene 1. Runs from the first frame of play until he steps into the chamber. */
export async function playBeneathTheIsland(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const wallA = w.tunnel.markings.find((m) => m.id === 'markingA');
  story.addScannables(w.tunnel.markings.filter((m) => m.scannable));
  story.reportFor = (id) => REPORTS[id] ?? { title: 'A.R.C.H. FIELD SCANNER', lines: [] };
  // (every wall scanned, wherever in the scene: the count under the objective)
  let past = false;
  story.onScanned = () => { if (past) story.objectiveLine(scannedLine(story)); };

  // ---- BLACK. Water drips somewhere in the darkness. A radio crackles. -----------------------------------------------
  story.locked = true;
  story.overlay.fade(1, 0);
  w.flashlight.set(false);
  await story.wait(0.9);
  story.overlay.showTimeCard('DAY 9  |  07:42  |  A.R.C.H. EXPEDITION SITE');
  await story.wait(3.4);
  story.overlay.showTimeCard(null);
  await story.wait(1.0);
  await story.say('EXPEDITION LEADER', 'John? You still with us?', { radio: true });
  await story.say('JOHN', 'Unfortunately. I’ve been staring at the same rock for twenty minutes.');
  await story.say('EXPEDITION LEADER', 'Then you’ll be happy to know we found another one.', { radio: true });
  await story.say('JOHN', 'Wonderful. I’ll name it after you.');

  // ---- A flashlight flickers on. Ancient passageways stretch ahead. Player gains control. ---------------------------
  w.sounds.click();
  w.flashlight.set(true);
  w.flashlight.flicker([0.12, 0.2, 0.45, 0.52, 0.95, 1.05, 1.4], false);
  story.overlay.fade(0, 0.5);
  await story.wait(1.6);
  story.locked = false;
  story.objective('REJOIN THE EXPEDITION', 'Follow the passage');
  // (the way: arrows on the floor, the minimap, the distance: to the passage's end, where the team is)
  story.setWaypoint(w.tunnel.gapAt);
  story.hint('MOVE to walk · 🔦 LIGHT turns the flashlight off and on', 7);

  // ---- "These markings weren't in the original survey." -------------------------------------------------------------
  const sA = wallA?.s ?? 23;
  await story.until(() => w.progress() > sA - 6.5);
  await story.say('JOHN', 'These markings weren’t in the original survey.');
  await story.say('RESEARCHER', 'Probably because the original survey didn’t include a wall buried under thirty meters of sediment.', { radio: true });
  await story.say('JOHN', 'Fair point.');
  story.objectiveLine('Scan the markings on the wall');
  if (!story.isScanned('markingA')) story.hint('Go up to the markings, look at them and tap SCAN', 7);
  // (the way to the wall, until it is scanned or he walks on past it)
  if (wallA && !story.isScanned('markingA')) story.setWaypoint(wallA.at);
  // John scans the wall (or, if he walks on past it, the story goes on without it)
  await Promise.race([story.scanned('markingA'), story.until(() => w.progress() > sA + 12)]);
  past = true;
  story.setWaypoint(w.tunnel.gapAt);
  story.objectiveLine(scannedLine(story));

  // ---- A faint vibration passes through the stone. -------------------------------------------------------------------
  await story.wait(1.2);
  w.sounds.rumble(2.8, 0.35);
  story.shake(0.012, 2.6);
  await story.wait(2.4);
  await story.say('JOHN', 'Did anyone else feel that?');
  await story.say('EXPEDITION LEADER', 'Feel what?', { radio: true });
  await story.say('JOHN', 'Never mind. Probably the equipment.');
  story.objectiveLine(scannedLine(story));

  // ---- The vibration returns, slightly stronger. ---------------------------------------------------------------------
  await story.until(() => w.progress() > 67);
  w.sounds.rumble(3.6, 0.75);
  story.shake(0.03, 3.2);
  w.flashlight.flicker([0.35, 0.42, 1.1, 1.16, 1.3, 1.42], true);

  // ---- The passage's end: the chamber's light through the gap. ------------------------------------------------------
  await story.until(() => w.progress() > w.tunnel.crackFrom - 5);
  // (PROVISIONAL, mine, not the draft's: the leader calls him on through the gap, so the way on is clear)
  story.objectiveLine('Through the gap');
  await story.say('EXPEDITION LEADER', 'See the light? Squeeze through. You’ll want to see this.', { radio: true });

  // ---- Through the crack and into the chamber: he has rejoined them. -------------------------------------------------
  await story.until(() => w.underground.inChamber(w.john().x, w.john().z));
  story.objectiveDone();
  story.setWaypoint(null);
}
