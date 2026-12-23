// ============================================================================
// checkpoints.ts -- WHERE THE PLAYER IS IN THE STORY, KEPT ON THE PHONE (contracts.ts `Checkpoint`).
//
//   KEPT       'gdm.story' in the phone's local storage: the chapter, the step, the flags, the objectives done and where the
//              player stood, with a VERSION. One of another version, damaged, or half written is not used: the story starts
//              at its beginning (never in a place that no longer exists). A phone that will not keep it (full, or a private
//              window) keeps it for this tab at least, so going on from John to Mary, which starts the game again, works.
//   ?scene=N   for test pages: begin at scene N (1 the passage, 2 the chamber, 3 the seal, 4 Mary), whatever is kept, and
//              without touching it.
//   ?step=ID   the same, at a step by its id: of John's chapter, or with ?scene=4 of Mary's.
//   THE OLD SAVE of v0.2.187-214 ('gdm.prologueScene' = 4, "John's prologue is over") is read once as Mary's chapter.
// ============================================================================
import type { ChapterId, Checkpoint, CheckpointStore, StandSpot } from '../contracts';

/** Raise it when a chapter's steps change so that an old save no longer fits. */
export const CHECKPOINT_VERSION = 1;
const KEY = 'gdm.story';
const OLD_KEY = 'gdm.prologueScene';
const CHAPTER_IDS: readonly ChapterId[] = ['johnPrologue', 'maryHeadquarters'];
/** No place of the story is further than this from its middle (metres): a spot past it is damage. */
const FURTHEST = 5000;
const NOWHERE: StandSpot = { x: 0, z: 0, yaw: 0 };

/** The phone's storage, then this tab's; either may refuse even to be looked at. */
const stores: readonly (() => Storage)[] = [() => localStorage, () => sessionStorage];

function read(key: string): string | null {
  for (const store of stores) {
    try { const text = store().getItem(key); if (text) return text; } catch { /* the next one */ }
  }
  return null;
}
function forget(key: string): void {
  for (const store of stores) { try { store().removeItem(key); } catch { /* nothing kept there */ } }
}

// ---- Reading one back: every part of it looked at before it is believed --------------------------------------------------

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isFlag = (v: unknown): v is boolean | number | string => typeof v === 'boolean' || typeof v === 'string' || Number.isFinite(v);
const isSpot = (v: unknown): v is Record<string, unknown> & StandSpot => isObject(v) && [v.x, v.z, v.yaw].every((n) => Number.isFinite(n) && Math.abs(n as number) < FURTHEST);

/** The checkpoint in this text, or null if it is not a whole one of this version. */
export function readCheckpoint(text: string): Checkpoint | null {
  let c: unknown;
  try { c = JSON.parse(text); } catch { return null; }
  if (!isObject(c) || c.version !== CHECKPOINT_VERSION || !CHAPTER_IDS.includes(c.chapter as ChapterId) || typeof c.step !== 'string' || !isSpot(c.player)) return null;
  const { x, z, yaw } = c.player;
  return {
    version: CHECKPOINT_VERSION, chapter: c.chapter as ChapterId, step: c.step,
    flags: isObject(c.flags) ? Object.fromEntries(Object.entries(c.flags).filter((entry): entry is [string, boolean | number | string] => isFlag(entry[1]))) : {},
    done: Array.isArray(c.done) ? c.done.filter((id): id is string => typeof id === 'string') : [],
    player: { x, z, yaw },
  };
}

export const checkpoints: CheckpointStore = {
  load(): Checkpoint | null {
    const text = read(KEY);
    if (text) return readCheckpoint(text);
    return read(OLD_KEY) === '4' ? { version: CHECKPOINT_VERSION, chapter: 'maryHeadquarters', step: '', flags: {}, done: [], player: NOWHERE } : null;
  },
  save(checkpoint: Checkpoint): void {
    const text = JSON.stringify(checkpoint);
    // (only one is ever kept: an older one in the other store must not be read instead)
    forget(KEY);
    forget(OLD_KEY);
    for (const store of stores) { try { store().setItem(KEY, text); return; } catch { /* full, or refused: the next one */ } }
  },
  clear(): void { forget(KEY); forget(OLD_KEY); },
};

/** The first step of a chapter, kept so the next start begins it (the end of the chapter before). */
export function saveChapterStart(chapter: ChapterId, flags: Checkpoint['flags'] = {}, done: readonly string[] = []): void {
  checkpoints.save({ version: CHECKPOINT_VERSION, chapter, step: '', flags, done, player: NOWHERE });
}

// ---- Where this start begins ----------------------------------------------------------------------------------------------

/** Where this start of the story begins: its chapter, and the step (by id) or the scene asked for; '' the first step. */
export interface StoryStart {
  readonly chapter: ChapterId;
  readonly step: string;
  readonly scene: number | null;
  readonly from: Checkpoint | null;
  /** Asked for by the address: what is kept is neither read nor written over. */
  readonly test: boolean;
}

export function storyStart(): StoryStart {
  const query = new URLSearchParams(location.search);
  const step = query.get('step') ?? '', asked = Number(query.get('scene'));
  const scene = asked >= 1 && asked <= 4 ? asked : null;
  if (scene !== null || step) return { chapter: scene === 4 ? 'maryHeadquarters' : 'johnPrologue', step, scene, from: null, test: true };
  const from = checkpoints.load();
  return { chapter: from?.chapter ?? 'johnPrologue', step: from?.step ?? '', scene: null, from, test: false };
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
