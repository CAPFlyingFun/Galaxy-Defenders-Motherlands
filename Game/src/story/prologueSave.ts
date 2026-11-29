// ============================================================================
// prologueSave.ts -- WHERE THE OPENING DEMO STARTS: its scene, kept on the phone between starts.
//
// Joshua's plan (docs/plan/MOTHERLANDS_PLAN.md section 5, "How it is being built", step 3): "Scene 4: headquarters as
// Mary... the chapter saved so a restart comes back to it". John's prologue (Scenes 1-3) is one place walked through
// without a cut; at its end the title card, and then MARY'S CHAPTER is a different, separate small scene with a
// different body (hers), so the game starts again into it, as a change of map does. That start must know to make HER
// and her headquarters: this is what it reads.
//
//   KEPT         'gdm.prologueScene' in the phone's local storage: 4 once John's prologue is over (Mary's chapter
//                comes back on every start of the Prologue map until it is played again from the beginning).
//   ?scene=N     for the test pages only: start at scene 1, 2 (inside the chamber), 3 (the seal) or 4 (Mary), whatever
//                is kept.
//   PLAY AGAIN   clears it: the demo from the beginning, John in the dark.
// ============================================================================

/** The opening demo's scenes: 1 the passage, 2 the chamber, 3 the seal (John); 4 headquarters (Mary). */
export type PrologueScene = 1 | 2 | 3 | 4;

const KEY = 'gdm.prologueScene';

/** The scene this start of the prologue begins at. */
export function prologueSceneAtStart(): PrologueScene {
  const asked = Number(new URLSearchParams(location.search).get('scene'));
  if (asked >= 1 && asked <= 4) return asked as PrologueScene;
  try { return localStorage.getItem(KEY) === '4' ? 4 : 1; } catch { return 1; }
}

/** John's prologue is over: the next start of the prologue is Mary's chapter. */
export function saveMarysChapter(): void {
  try { localStorage.setItem(KEY, '4'); } catch { /* private browsing: it starts at the beginning again */ }
}

/** Play again from the beginning: nothing kept. */
export function clearPrologueSave(): void {
  try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}

/**
 * The address for the next start: a test page's ?scene= is taken off (else "Play again" would start at that scene
 * again, and "Continue" at the scene it asked for, not Mary's).
 */
export function dropSceneFromAddress(): void {
  const url = new URL(location.href);
  if (!url.searchParams.has('scene')) return;
  url.searchParams.delete('scene');
  history.replaceState(history.state, '', url.toString());
}
