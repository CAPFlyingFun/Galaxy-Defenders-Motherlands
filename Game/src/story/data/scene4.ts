// ============================================================================
// scene4.ts -- SCENE 4, "MARY": everything said in it, as data (docs/plan/OPENING_DEMO_DRAFT_2.md).
// (D1): Joshua's own words from Draft 1, kept as they are. A line's `id` is its voice file's name.
// The coffee is a small hint, three days before Mary knows she is pregnant: nobody remarks on it further. She does not know
// John is trapped, and she has never seen the signal before: the player has.
// ============================================================================
import type { Conversation, Objective, ScanReport } from '../contracts';
import { THE_SIGNAL } from '../contracts';

export const TIME_CARD_4 = 'DAY 10  |  08:16  |  A.R.C.H. HEADQUARTERS';

export const CHECK_REPORTS: Objective = { id: 'checkReports', title: 'CHECK THE LATEST EXPEDITION REPORTS', line: 'Your terminal, by the windows' };

/** 1. Morning. She raises the mug after the second line, stops, and puts it down after the fourth. */
export const MORNING: Conversation = {
  id: 's4-morning', view: 'cinematic', with: 'dana',
  lines: [
    { id: 's4-morning-1', who: 'dana', text: 'You’re here early.', shot: 'dana' },                    // (D1)
    { id: 's4-morning-2', who: 'mary', text: 'Couldn’t sleep.', shot: 'mary', after: 1.4 },           // (D1)
    { id: 's4-morning-3', who: 'mary', text: 'Does this smell strange to you?', shot: 'mary' },
    { id: 's4-morning-4', who: 'dana', text: 'It smells like coffee.', shot: 'dana', after: 1.2 },
    { id: 's4-morning-5', who: 'mary', text: 'Anything from the expedition?', shot: 'mary' },
    { id: 's4-morning-6', who: 'dana', text: 'Not since yesterday morning. They check in at noon.', shot: 'dana' },
  ],
};

/** 2. Dana, an optional talk. */
export const DANA_TALK: Conversation = {
  id: 's4-talk-dana', view: 'talk', with: 'dana',
  lines: [
    { id: 's4-talk-dana-1', who: 'dana', text: 'He’ll call. You know John, he loses track of time down there.' },
    { id: 's4-talk-dana-2', who: 'mary', text: 'That’s what worries me.' },
  ],
};

/** 3. The reports, on her terminal: time and what was reported. */
export const REPORTS_TITLE = 'A.R.C.H. · EXPEDITION REPORTS · DAY 9';
export const REPORTS: readonly { readonly time: string; readonly text: string }[] = [
  { time: '06:30', text: 'Team of four enters the subsurface site' },
  { time: '07:42', text: 'Passage survey: inscriptions not in the original survey' },
  { time: '07:51', text: 'Chamber reached, central structure logged' },
  { time: '07:58', text: 'Check-in: partial, broken signal' },
  { time: '', text: 'No further contact. Next check-in: Day 10, 12:00' },
];
export const AFTER_REPORTS: Conversation = { id: 's4-reports', lines: [{ id: 's4-reports-1', who: 'mary', text: 'Seven fifty-eight… and then nothing.' }] };

/** 4. The signal: 1 unsorted signal, received 03:12. */
export const UNSORTED = { notice: '1 unsorted signal', received: 'Received 03:12' } as const;
export const SIGNAL_ON_SCREEN: ScanReport = { title: 'UNSORTED SIGNAL · 03:12', signal: THE_SIGNAL, lines: ['Source: unknown', 'Repeating'] };
export const STATIC: Conversation = {
  id: 's4-signal',
  lines: [
    { id: 's4-signal-1', who: 'dana', text: 'Probably static. We get it all the time.', gesture: 'shrug' },
    { id: 's4-signal-2', who: 'mary', text: 'Static doesn’t keep time.' },
  ],
};

export const END_CARD = 'CHAPTER 1: MARY';
