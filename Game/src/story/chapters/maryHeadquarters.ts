// ============================================================================
// maryHeadquarters.ts -- THE OPENING DEMO, SCENE 4: MARY AT A.R.C.H. HEADQUARTERS, the morning after (a script).
//
// Joshua's opening demo, Draft 1 (2026-11-22; docs/plan/MOTHERLANDS_PLAN.md section 5): "DAY 10 | 08:16 | A.R.C.H.
// HEADQUARTERS: morning sun, terminals, a coffee machine. A colleague: 'You're here early.' / 'Couldn't sleep.' Nothing
// from John yet. The camera moves behind her and the player takes over. Objective: Check the latest expedition
// reports. Chapter 1 begins as Mary; the demo ends soon after." And: Mary does not yet know John is trapped.
//
// Story and dialogue are PROVISIONAL. The draft's own words are kept: the time card, "You're here early." /
// "Couldn't sleep.", the objective. The other lines are MINE, a blockout's, marked (mine), short: to be replaced by
// Joshua's. This start was kept on the phone at the end of John's prologue (story/prologueSave.ts), so a restart
// comes back here; "Play again" starts the demo from the beginning.
//
// MARY IS NOT PREGNANT YET: it is Day 10 (story/chapters/chapterData.ts `CHAPTERS.maryHeadquarters`, the rule
// `storyPregnancy`: pregnancy off, her belly 10%, until Day 13). main.ts puts that on her for this chapter only.
// ============================================================================

import type { ChapterStep } from '../contracts';
import type { StoryDirector } from '../engine/storyDirector';
import type { HeadquartersStage } from '../stages/headquartersStage';
import type { Headquarters } from '../../world/prologue/headquarters';
import type { CaveSounds } from '../../world/prologue/caveSounds';

/** What the script works with in the scene. */
export interface HeadquartersWorld {
  readonly stage: HeadquartersStage;
  readonly hq: Headquarters;
  readonly sounds: CaveSounds;
  /** The demo again from the start (nothing kept). */
  playAgain(): void;
  /** "The camera moves behind her": the view to third person (follow), if it is not already. */
  behindHer(): void;
}

/** MARY'S CHAPTER, step by step. */
export const MARY_HEADQUARTERS: readonly ChapterStep<HeadquartersWorld>[] = [
  { id: 'morning', scene: 4, run: (story, w) => playHeadquarters(story as StoryDirector, w) },
];

async function playHeadquarters(story: StoryDirector, w: HeadquartersWorld): Promise<void> {
  const hq = w.hq;
  // ---- DAY 10 | 08:16 | A.R.C.H. HEADQUARTERS. Morning sun, terminals, a coffee machine. -----------------------------
  story.locked = true;
  story.overlay.fade(1, 0);
  w.sounds.setRoomTone(1);
  await story.wait(0.8);
  story.overlay.showTimeCard('DAY 10  |  08:16  |  A.R.C.H. HEADQUARTERS');
  await story.wait(3.4);
  story.overlay.showTimeCard(null);
  await story.wait(0.6);
  story.overlay.fade(0, 1.4);
  await story.wait(1.6);
  // ---- A colleague (the draft's own words) ---------------------------------------------------------------------------
  await story.say('DANA', 'You’re here early.');
  await story.say('MARY', 'Couldn’t sleep.');
  // (mine) nothing from John yet: she does not know
  await story.say('MARY', 'Anything from the expedition?');
  await story.say('DANA', 'Not since yesterday morning. They check in at noon.');

  // ---- The camera moves behind her and the player takes over. OBJECTIVE: Check the latest expedition reports --------
  w.behindHer();
  story.locked = false;
  story.objective('CHECK THE LATEST EXPEDITION REPORTS', 'Your terminal, by the windows');
  story.setWaypoint(hq.terminal.standAt);
  story.hint('Walk to your terminal and tap READ REPORTS', 7);
  let read = false;
  story.addThing({
    id: 'terminal', at: hq.terminal.at, word: 'READ REPORTS', reach: 2.4,
    act: () => {
      read = true;
      hq.done.reports = true;
      w.sounds.scanner('start');
      story.overlay.showDisplay('A.R.C.H. · EXPEDITION REPORTS · DAY 9', null, [
        '06:30  Team of four enters the subsurface site',
        '07:42  Passage survey: inscriptions not in the original survey',
        '07:51  Chamber reached · central structure logged',
        '07:58  Check-in: partial, broken signal',
        'No further contact · next scheduled: Day 10, 12:00',
      ], 12, () => undefined);   // (mine: what the reports say)
    },
  });
  // (HER BELT AND GUNS hang on the rack by her desk (Joshua, 2026-12-23): put on there, or taken off again)
  const rack = (): void => story.addThing({
    id: 'rack', at: hq.rackAt, word: hq.rack.off ? 'PUT ON BELT' : 'TAKE OFF BELT', reach: 1.3,
    act: () => { story.removeThing('rack'); void hq.rack.toggle().then(rack); },
  });
  if (hq.rack.ready) rack();
  // (and two things she may do or not: a coffee, a word with the colleague)
  story.addThing({
    id: 'coffee', at: hq.coffee.at, word: 'COFFEE', reach: 1.9,
    act: () => {
      if (hq.done.coffee) return;
      hq.done.coffee = true;
      w.sounds.coffee();
      story.removeThing('coffee');
      void story.say('MARY', 'Better.', { seconds: 2 });   // (mine)
    },
  });
  let talked = false;
  story.addThing({
    id: 'colleague', at: hq.colleagueAt, word: 'TALK', reach: 2.2,
    act: () => {
      if (talked) return;
      talked = true;
      story.removeThing('colleague');
      void (async () => {
        await story.say('DANA', 'He’ll call. You know John, he loses track of time down there.');   // (mine)
        await story.say('MARY', 'That’s what worries me.');   // (mine)
      })();
    },
  });
  await story.until(() => read && !story.overlay.displayOpen);
  story.removeThing('terminal');
  story.setWaypoint(null);
  story.objectiveDone();
  await story.wait(0.6);
  await story.say('MARY', 'Seven fifty-eight… and then nothing.');   // (mine)
  await story.wait(1.5);

  // ---- THE DEMO ENDS SOON AFTER: the very end, Play again / Keep exploring ------------------------------------------
  story.overlay.showCard('END OF THE DEMO', [
    'Chapter 1 begins: Mary, Day 10.',
    'John has not checked in.',
  ], [
    { label: 'Play again', act: () => w.playAgain() },
    { label: 'Keep exploring', act: () => { story.overlay.hideCard(); story.overlay.setObjective(null); } },
  ]);
}
