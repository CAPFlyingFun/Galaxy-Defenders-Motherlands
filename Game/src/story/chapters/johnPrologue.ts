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

import type { ChapterStep } from '../contracts';
import type { StoryDirector } from '../engine/storyDirector';
import type { Tunnel } from '../../world/prologue/tunnel';
import type { Flashlight } from '../../world/prologue/flashlight';
import type { CaveSounds } from '../../world/prologue/caveSounds';
import type { Underground } from '../../world/prologue/underground';
import type { UndergroundStage } from '../stages/undergroundStage';
import { FIRST_TREMOR, IN_THE_DARK, REJOIN, SECOND_TREMOR, THE_GAP, THE_WALL, TIME_CARD_1, WALLS, WALL_REPORTS } from '../data/scene1';
import { CHAMBER_STEPS } from './johnChamber';

/** What the scripts of Scenes 1 to 3 work with. */
export interface PrologueWorld {
  readonly stage: UndergroundStage;
  readonly tunnel: Tunnel;
  /** The whole place: the passage, the chamber, what lies past the arch (world/prologue/underground.ts). */
  readonly underground: Underground;
  readonly flashlight: Flashlight;
  readonly sounds: CaveSounds;
  /** How far along the passage John is (metres from its start). */
  progress(): number;
  /** Where John stands now. */
  john(): { x: number; z: number };
  /** The demo again from the start (nothing kept; the game restarts, on the prologue). */
  playAgain(): void;
  /** On to Scene 4, Mary at headquarters (kept, and the game restarts into it). */
  toHeadquarters(): void;
}

/** The line under the objective: the walls scanned so far. */
function scannedLine(story: StoryDirector): string {
  const n = story.scannedOf(WALLS);
  return n === 0 ? 'Follow the passage' : `Follow the passage · markings ${n} / ${WALLS.length}`;
}

/** JOHN'S PROLOGUE: Scene 1's steps here, Scenes 2 and 3 in johnChamber.ts. */
export const JOHN_PROLOGUE: readonly ChapterStep<PrologueWorld>[] = [
  {
    id: 'passage', scene: 1,
    run: (story, w) => playBeneathTheIsland(story as StoryDirector, w),
    skip: (story, w) => {
      // (as Scene 1 leaves it: the first wall scanned, his flashlight on)
      (story as StoryDirector).addScannables(w.tunnel.markings.filter((m) => m.scannable));
      story.markScanned('markingA');
      w.flashlight.set(true);
    },
  },
  ...CHAMBER_STEPS,
];

/** Scene 1. Runs from the first frame of play until he steps into the chamber. */
export async function playBeneathTheIsland(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const wallA = w.tunnel.markings.find((m) => m.id === 'markingA');
  story.addScannables(w.tunnel.markings.filter((m) => m.scannable));
  story.reportFor = (id) => WALL_REPORTS[id] ?? { title: 'A.R.C.H. FIELD SCANNER', lines: [] };
  // (every wall scanned, wherever in the scene: the count under the objective)
  let past = false;
  story.onScanned = () => { if (past) story.objectiveLine(scannedLine(story)); };

  // ---- BLACK. Water drips somewhere in the darkness. A radio crackles. -----------------------------------------------
  story.locked = true;
  story.overlay.fade(1, 0);
  w.flashlight.set(false);
  await story.wait(0.9);
  story.overlay.showTimeCard(TIME_CARD_1);
  await story.wait(3.4);
  story.overlay.showTimeCard(null);
  await story.wait(1.0);
  await story.play(IN_THE_DARK);

  // ---- A flashlight flickers on. Ancient passageways stretch ahead. Player gains control. ---------------------------
  w.sounds.click();
  w.flashlight.set(true);
  w.flashlight.flicker([0.12, 0.2, 0.45, 0.52, 0.95, 1.05, 1.4], false);
  story.overlay.fade(0, 0.5);
  await story.wait(1.6);
  story.locked = false;
  story.quest.begin(REJOIN);
  // (the way: arrows on the floor, the minimap, the distance: to the passage's end, where the team is)
  story.setWaypoint(w.tunnel.gapAt);
  story.hint('MOVE to walk · 🔦 LIGHT turns the flashlight off and on', 7);

  // ---- "These markings weren't in the original survey." -------------------------------------------------------------
  const sA = wallA?.s ?? 23;
  await story.until(() => w.progress() > sA - 6.5);
  await story.play(THE_WALL);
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
  await story.play(FIRST_TREMOR);
  story.objectiveLine(scannedLine(story));

  // ---- The vibration returns, slightly stronger. ---------------------------------------------------------------------
  await story.until(() => w.progress() > 67);
  w.sounds.rumble(3.6, 0.75);
  story.shake(0.03, 3.2);
  w.flashlight.flicker([0.35, 0.42, 1.1, 1.16, 1.3, 1.42], true);
  await story.play(SECOND_TREMOR);

  // ---- The passage's end: the chamber's light through the gap. ------------------------------------------------------
  await story.until(() => w.progress() > w.tunnel.crackFrom - 5);
  story.objectiveLine('Through the gap');
  await story.play(THE_GAP);

  // ---- Through the crack and into the chamber: he has rejoined them. -------------------------------------------------
  await story.until(() => w.underground.inChamber(w.john().x, w.john().z));
  story.quest.finish();
  story.setWaypoint(null);
}
