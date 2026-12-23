// ============================================================================
// chapterRunner.ts -- PLAYS A CHAPTER'S STEPS IN ORDER, and saves where the player is as each begins.
//
// Coming back to a step (a checkpoint, or a test page's ?scene= / ?step=), every step before it is SKIPPED: each leaves the
// world as it is once it is over, at once and silently (contracts.ts `ChapterStep.skip`); then the step itself runs.
// ============================================================================
import type { ChapterId, ChapterStep, Story } from '../contracts';
import { CHECKPOINT_VERSION, checkpoints, type StoryStart } from './checkpoints';

/** The place among `steps` where this start begins: the step asked for, the scene asked for, or the first. */
export function firstStep<W>(steps: readonly ChapterStep<W>[], start: StoryStart): number {
  const byId = start.step ? steps.findIndex((s) => s.id === start.step) : -1;
  if (byId >= 0) return byId;
  const byScene = start.scene !== null ? steps.findIndex((s) => s.scene === start.scene) : -1;
  return Math.max(0, byScene);
}

export async function runChapter<W>(chapter: ChapterId, steps: readonly ChapterStep<W>[], story: Story, w: W, start: StoryStart, keep: { readonly flags: (from: StoryStart['from']) => void }): Promise<void> {
  const first = firstStep(steps, start);
  if (start.from && first > 0) keep.flags(start.from);
  for (let k = 0; k < first; k++) await steps[k].skip?.(story, w);
  if (first > 0) {
    const at = steps[first].start?.(w) ?? (start.from?.step === steps[first].id ? start.from.player : null);
    if (at) { story.player.place(at); story.player.setView(at.yaw); }
  }
  for (let k = first; k < steps.length; k++) {
    const step = steps[k];
    // (a test start does not write over what is kept)
    if (step.checkpoint !== false && start.scene === null) {
      const p = story.player;
      checkpoints.save({ version: CHECKPOINT_VERSION, chapter, step: step.id, flags: story.flags.all(), done: story.quest.done, player: { x: p.x, z: p.z, yaw: p.yaw } });
    }
    await step.run(story, w);
  }
}
