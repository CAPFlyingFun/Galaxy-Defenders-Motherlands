// ============================================================================
// chapterData.ts -- WHAT EACH CHAPTER OF THE STORY IS, AS DATA (who is played, on which day, and Mary's pregnancy).
//
// docs/plan/MOTHERLANDS_PLAN.md section 6 asked for "story data kept apart from the code that builds a scene". The
// scripts (johnPrologue.ts, johnChamber.ts, maryHeadquarters.ts) tell each scene; this says what each chapter IS, so
// the game can set the body up before the script begins.
//
// MARY'S PREGNANCY IN THE STORY (Joshua, 2026-11-28: "keep belly size at 10%, pregnancy off…, on day 13, belly size is
// still 10%, but pregnancy is on and then it starts…"; the plan's timeline: about 12 weeks pregnant when John leaves,
// neither of them knowing; she finds out near Day 13). So a chapter carries `pregnancy: { on, belly }`:
//
//   * BEFORE DAY 13  not pregnant, her belly 10% (her own shape: nothing shows, no week, no kicks);
//   * FROM DAY 13    pregnant, starting at 10% (= week 12 on her chart), and from then on her belly grows a percent at a
//                    time by story events (main.ts `stepBelly`, as v0.2.165 set up).
//
// `storyPregnancy(day)` is that rule; a chapter's own `pregnancy` (if given) wins. The game uses it for the chapter it
// plays (main.ts: the prologue's Scene 4 today) FOR THAT CHAPTER ONLY: her Settings are neither changed nor saved over
// (Settings -> PREGNANCY shows the chapter's values while it plays; moving them there is his own change, kept as ever).
//
// HER OUTFIT IN THE STORY (Joshua, 2026-12-23, of Mary at headquarters in the pink two-piece: "go ahead and fix the outfit
// since it's not at the gym, lol"). A chapter may say what she wears (`outfit`, a look's name in heroine/looks): at A.R.C.H.
// headquarters, the A.R.C.H. research suit. FOR THAT CHAPTER ONLY, as her pregnancy is: the outfit chosen in Settings is
// neither changed nor saved over, and she is in it again on every other map. An outfit picked in Settings while the
// chapter plays is put on (and kept) as ever; the chapter's own is back at its next start.
// ============================================================================

import type { ChapterId } from '../contracts';

/** Mary's pregnancy as a chapter has it: on or off, and her belly (percent, as Settings' slider). */
export interface StoryPregnancy { readonly on: boolean; readonly belly: number }

/** A chapter of the story. */
export interface ChapterData {
  readonly id: ChapterId;
  /** Who is played. */
  readonly who: 'john' | 'mary';
  /** The day of John's expedition it happens on (Day 1 he leaves; the prologue is Days 9 and 10). */
  readonly day: number;
  /** Mary's pregnancy in it; if not given, `storyPregnancy(day)`. */
  readonly pregnancy?: StoryPregnancy;
  /** What the one played wears in it (a look's name, heroine/looks); if not given, the outfit chosen in Settings. */
  readonly outfit?: string;
}

/** The day Mary's pregnancy begins in the story (she finds out), and her belly when it does (week 12). */
export const PREGNANCY_FROM_DAY = 13;
export const PREGNANCY_START_BELLY = 10;

/** THE RULE: Mary's pregnancy on a story day. */
export function storyPregnancy(day: number): StoryPregnancy {
  return day < PREGNANCY_FROM_DAY ? { on: false, belly: PREGNANCY_START_BELLY } : { on: true, belly: PREGNANCY_START_BELLY };
}

/** THE CHAPTERS so far (the opening demo, Draft 2). Later chapters are added here, with their day. */
export const CHAPTERS = {
  /** Scenes 1-3: John beneath the island (Mary is not in them), in his Cavern Explorer suit (J2, navy with sky blue:
   *  Joshua's pick, 2026-12-23). */
  johnPrologue: { id: 'johnPrologue', who: 'john', day: 9, outfit: 'johnCave' },
  /** Scene 4: Mary at A.R.C.H. headquarters, the morning after. Not pregnant yet (Day 10); in her A.R.C.H. research suit. */
  maryHeadquarters: { id: 'maryHeadquarters', who: 'mary', day: 10, outfit: 'maryResearchSuit' },
} as const satisfies Record<ChapterId, ChapterData>;

/** Mary's pregnancy in a chapter: its own, or the rule for its day. */
export function chapterPregnancy(chapter: ChapterData): StoryPregnancy {
  return chapter.pregnancy ?? storyPregnancy(chapter.day);
}
