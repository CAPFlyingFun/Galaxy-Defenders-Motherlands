// ============================================================================
// checkpoints.ts -- WHERE THE PLAYER IS IN THE STORY, KEPT ON THE PHONE (contracts.ts `Checkpoint`).
//
//   KEPT       'gdm.story' in the phone's local storage: the chapter, the step, the flags, the objectives done and where the
//              player stood, with a VERSION. One of another version, or one that cannot be read, is not used: the story starts
//              at its beginning (never in a place that no longer exists).
//   ?scene=N   for test pages: begin at scene N (1 the passage, 2 the chamber, 3 the seal, 4 Mary), whatever is kept, and
//              without touching it.
//   ?step=ID   the same, at a step of a chapter by its id.
//   THE OLD SAVE of v0.2.187-214 ('gdm.prologueScene' = 4, "John's prologue is over") is read once as Mary's chapter.
// ============================================================================
import type { ChapterId, Checkpoint, CheckpointStore } from '../contracts';

/** Raise it when a chapter's steps change so that an old save no longer fits. */
export const CHECKPOINT_VERSION = 1;
const KEY = 'gdm.story';
const OLD_KEY = 'gdm.prologueScene';
const CHAPTER_IDS: readonly ChapterId[] = ['johnPrologue', 'maryHeadquarters'];

const isSpot = (p: unknown): p is Checkpoint['player'] => {
  const s = p as Checkpoint['player'] | null;
  return !!s && Number.isFinite(s.x) && Number.isFinite(s.z) && Number.isFinite(s.yaw);
};

export const checkpoints: CheckpointStore = {
  load(): Checkpoint | null {
    try {
      const text = localStorage.getItem(KEY);
      if (text) {
        const c = JSON.parse(text) as Partial<Checkpoint>;
        if (c.version === CHECKPOINT_VERSION && CHAPTER_IDS.includes(c.chapter as ChapterId) && typeof c.step === 'string' && isSpot(c.player)) {
          return { version: c.version, chapter: c.chapter as ChapterId, step: c.step, flags: c.flags ?? {}, done: Array.isArray(c.done) ? c.done : [], player: c.player };
        }
      }
      if (localStorage.getItem(OLD_KEY) === '4') return { version: CHECKPOINT_VERSION, chapter: 'maryHeadquarters', step: '', flags: {}, done: [], player: { x: 0, z: 0, yaw: 0 } };
    } catch { /* private browsing, or something else wrote there: from the beginning */ }
    return null;
  },
  save(checkpoint: Checkpoint): void {
    try { localStorage.setItem(KEY, JSON.stringify(checkpoint)); localStorage.removeItem(OLD_KEY); } catch { /* full, or private browsing: it starts at the beginning again */ }
  },
  clear(): void {
    try { localStorage.removeItem(KEY); localStorage.removeItem(OLD_KEY); } catch { /* nothing to clear */ }
  },
};

/** The first step of a chapter, kept so the next start begins it (the end of the chapter before). */
export function saveChapterStart(chapter: ChapterId, flags: Checkpoint['flags'] = {}, done: readonly string[] = []): void {
  checkpoints.save({ version: CHECKPOINT_VERSION, chapter, step: '', flags, done, player: { x: 0, z: 0, yaw: 0 } });
}

/** Where this start of the story begins: its chapter, and the step (by id) or the scene asked for; '' the first step. */
export interface StoryStart { readonly chapter: ChapterId; readonly step: string; readonly scene: number | null; readonly from: Checkpoint | null }

export function storyStart(): StoryStart {
  const query = new URLSearchParams(location.search);
  const scene = Number(query.get('scene'));
  if (scene >= 1 && scene <= 4) return { chapter: scene === 4 ? 'maryHeadquarters' : 'johnPrologue', step: query.get('step') ?? '', scene, from: null };
  const from = checkpoints.load();
  return { chapter: from?.chapter ?? 'johnPrologue', step: from?.step ?? '', scene: null, from };
}

/** The address for the next start: a test page's ?scene= and ?step= taken off (else "Play again" would begin there again). */
export function dropSceneFromAddress(): void {
  const url = new URL(location.href);
  if (!url.searchParams.has('scene') && !url.searchParams.has('step')) return;
  url.searchParams.delete('scene');
  url.searchParams.delete('step');
  history.replaceState(history.state, '', url.toString());
}

/** Play again from the beginning: nothing kept. */
export function clearStory(): void { checkpoints.clear(); }
