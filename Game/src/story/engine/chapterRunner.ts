// ============================================================================
// chapterRunner.ts -- PLAYS A CHAPTER'S STEPS IN ORDER, and saves where the player is as each begins.
//
// COMING BACK to a step (a checkpoint, or a test page's ?scene= / ?step=):
//   1. the flags the checkpoint kept are put back (said, scanned, talked to);
//   2. the player stands where the step says it is come back to (`start`), always a good place; only a step that says
//      nothing puts them where they stood when it was saved;
//   3. every step before it is SKIPPED: each leaves the world as it is once it is over, at once and silently
//      (contracts.ts `ChapterStep.skip`), THE OBJECTIVE TOO: `skip` begins or finishes it as `run` does, and the engine puts
//      what is left on the screen. (A step whose `run` begins its own objective needs nothing in the skips before it.)
//   4. up out of the black, and the step's own `run` begins.
//
// A STEP THAT BREAKS (an error in its script) does not stop the story: everything is given back, the step is skipped, and
// the next one begins as if it had been come back to. Two in a row, or the last one: the story ends there with the player
// free (story/stage.ts `begin` says so).
// ============================================================================
import type { ChapterId, ChapterStep, Conversation, StandSpot } from '../contracts';
import { CHECKPOINT_VERSION, checkpoints, type StoryStart } from './checkpoints';
import type { StoryDirector } from './storyDirector';

/**
 * A STEP AS THE CHAPTERS WRITE IT: the contract's, given the whole director (its moments of film, its scanner) and not only
 * the `Story` every chapter can count on; and it may name what is said in it, whose voices are then fetched while the step
 * before it plays.
 */
export interface StoryStep<W> extends ChapterStep<W> {
  readonly says?: readonly Conversation[];
  run(story: StoryDirector, w: W): Promise<void>;
  skip?(story: StoryDirector, w: W): void | Promise<void>;
}

/** The place among `steps` where this start begins: the step asked for, the scene asked for, or the first. */
export function firstStep<W>(steps: readonly ChapterStep<W>[], start: Pick<StoryStart, 'step' | 'scene'>): number {
  const byId = start.step ? steps.findIndex((s) => s.id === start.step) : -1;
  if (byId >= 0) return byId;
  const byScene = start.scene !== null ? steps.findIndex((s) => s.scene === start.scene) : -1;
  return Math.max(0, byScene);
}

export async function runChapter<W>(chapter: ChapterId, steps: readonly StoryStep<W>[], story: StoryDirector, w: W, start: StoryStart, keep: { readonly flags: (from: StoryStart['from']) => void }): Promise<void> {
  const first = firstStep(steps, start);
  // (a checkpoint at a step this chapter no longer has begins the chapter again: with what it remembered, lines would be
  //  missing from it, so then nothing is remembered)
  const from = start.from && (start.from.step === '' || start.from.step === steps[first].id) ? start.from : null;
  if (from) keep.flags(from);
  if (first > 0) await comeBackTo(steps, first, 0, story, w, from?.step ? from.player : null);
  let broken = false;
  for (let k = first; k < steps.length; k++) {
    const step = steps[k];
    // (a test start does not write over what is kept)
    if (step.checkpoint !== false && !start.test) {
      const p = story.player;
      checkpoints.save({ version: CHECKPOINT_VERSION, chapter, step: step.id, flags: story.flags.all(), done: story.quest.done, player: { x: p.x, z: p.z, yaw: p.yaw } });
    }
    story.expect(step.says, steps[k + 1]?.says);
    try {
      const running = step.run(story, w);
      void story.settle();
      await running;
      broken = false;
    } catch (error) {
      story.letGo();
      if (broken || k + 1 >= steps.length) throw error;
      console.error(`The story's step "${step.id}" stopped, and the next one begins:`, error);
      broken = true;
      await comeBackTo(steps, k + 1, k, story, w, null);
    }
  }
}

/** The world as it is when `steps[to]` begins, the steps from `from` up to it skipped. */
async function comeBackTo<W>(steps: readonly StoryStep<W>[], to: number, from: number, story: StoryDirector, w: W, stood: StandSpot | null): Promise<void> {
  // (first the place, and a frame for the world to see it: what a skip leaves waiting looks at where the player is)
  const at = steps[to].start?.(w) ?? stood;
  if (at) { story.player.place(at); await story.nextFrame(); }
  await story.quietly(async () => {
    for (let k = from; k < to; k++) {
      try { await steps[k].skip?.(story, w); } catch (error) { console.error(`The step "${steps[k].id}" could not be skipped cleanly:`, error); }
    }
  });
  if (at) story.player.setView(at.yaw, 0);
  story.comeBack();
}
