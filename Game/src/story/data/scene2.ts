// ============================================================================
// scene2.ts -- SCENE 2, "THE CHAMBER": everything said in it, as data (docs/plan/OPENING_DEMO_DRAFT_2.md).
// (D1): Joshua's own words from Draft 1, kept as they are. A line's `id` is its voice file's name.
// ============================================================================
import type { Conversation, Objective, ScanReport } from '../contracts';

export const CHIP_2 = '07:51  ·  THE CHAMBER';

export const INVESTIGATE: Objective = { id: 'investigate', title: 'INVESTIGATE THE CENTRAL STRUCTURE', line: 'Scan the symbols on the column · 0 / 3' };

/** 1. The reveal: the camera rises from John's shoulder until the whole round chamber is in view. */
export const THE_REVEAL: Conversation = {
  id: 's2-reveal',
  lines: [
    { id: 's2-reveal-1', who: 'marcus', text: 'There he is. Took you long enough.', gesture: 'wave' },
    { id: 's2-reveal-2', who: 'john', text: 'You said you found another rock.' },
    { id: 's2-reveal-3', who: 'marcus', text: 'I said we found something.' },
    { id: 's2-reveal-4', who: 'lena', text: 'Same symbols as your wall. All the way around the room.', gesture: 'point' },
    { id: 's2-reveal-5', who: 'marcus', text: 'Scan the three on the column. Then tell me what you make of it.', gesture: 'point' },
  ],
};

/** 2. The team: each can be talked to once, before or between the scans (a close two-shot, the buttons away). */
export const TALKS: Readonly<Record<'marcus' | 'lena' | 'theo', Conversation>> = {
  marcus: {
    id: 's2-talk-marcus', view: 'talk', with: 'marcus',
    lines: [
      { id: 's2-talk-marcus-1', who: 'marcus', text: 'Nine days and nobody’s hurt. I’d like to keep it that way.' },
      { id: 's2-talk-marcus-2', who: 'john', text: 'You say that every morning.' },
      { id: 's2-talk-marcus-3', who: 'marcus', text: 'And every morning it’s true.', gesture: 'nod' },
    ],
  },
  lena: {
    id: 's2-talk-lena', view: 'talk', with: 'lena',
    lines: [
      { id: 's2-talk-lena-1', who: 'lena', text: 'This is older than anything we have on record. Do you understand how happy I am right now?', gesture: 'talk' },
      { id: 's2-talk-lena-2', who: 'john', text: 'You haven’t blinked in an hour.' },
    ],
  },
  theo: {
    id: 's2-talk-theo', view: 'talk', with: 'theo',
    lines: [
      { id: 's2-talk-theo-1', who: 'theo', text: 'Room’s too round.' },
      { id: 's2-talk-theo-2', who: 'john', text: 'Is that bad?' },
      { id: 's2-talk-theo-3', who: 'theo', text: 'It’s expensive.', gesture: 'shrug' },
    ],
  },
};

/** 3. Three symbols: one line after each scan. */
export const AFTER_SCAN: readonly Conversation[] = [
  { id: 's2-scan1', lines: [{ id: 's2-scan1-1', who: 'john', text: 'Stone’s warm. Like something’s running inside it.' }] },
  { id: 's2-scan2', lines: [{ id: 's2-scan2-1', who: 'theo', text: 'Floor’s humming.' }] },
  { id: 's2-scan3', lines: [{ id: 's2-scan3-1', who: 'lena', text: 'There’s a mechanism on the far side. Something cracked it.', gesture: 'point' }] },
];

/** 4. The broken mechanism: examined, then its symbols matched to the passage's (an easy puzzle; a wrong pick never fails). */
export const EXAMINED: Conversation = {
  id: 's2-mechanism',
  lines: [{ id: 's2-mechanism-1', who: 'john', text: 'Three dials, the same three symbols. And the middle one’s broken.' }],
};
export const SOLVED: Conversation = {
  id: 's2-solved',
  lines: [
    { id: 's2-solved-1', who: 'john', text: 'They repeat around the room, but they’re not identical.' },   // (D1)
    { id: 's2-solved-2', who: 'john', text: 'Almost like… instructions.' },                                  // (D1)
    { id: 's2-solved-3', who: 'lena', text: 'Instructions for what?' },
  ],
};

/** 5. The warning: the scanner's amber light on John's face; then the symbols light one by one round the room. */
export const THE_WARNING: Conversation = {
  id: 's2-warning',
  lines: [
    { id: 's2-warning-1', who: 'scanner', via: 'device', text: 'Unknown energy activity. Source: central structure. Pattern: increasing. Classification: unavailable.', seconds: 6 },   // (D1)
    { id: 's2-warning-2', who: 'marcus', text: 'John… what did you do?' },
    { id: 's2-warning-3', who: 'john', text: 'I didn’t touch anything!', gesture: 'handOut' },
    { id: 's2-warning-4', who: 'lena', text: 'For once, I believe him.' },
  ],
};
export const WARNING_REPORT: ScanReport = {
  title: '⚠  UNKNOWN ENERGY ACTIVITY', warn: true,
  lines: ['Source: central structure', 'Pattern: increasing', 'Classification: unavailable'],   // (D1)
};

/** The three symbols on the column, by their scan's name, and what the scanner says of each (PROVISIONAL). */
export const COLUMN = ['column1', 'column2', 'column3'] as const;
export const COLUMN_REPORTS: Readonly<Record<string, ScanReport>> = {
  column1: { title: 'A.R.C.H. FIELD SCANNER · COLUMN SYMBOL 1', lines: ['Carved, hardly worn', 'Outer form as the passage’s S-2xx', 'Surface 31 °C · the rock round it 14 °C'] },
  column2: { title: 'A.R.C.H. FIELD SCANNER · COLUMN SYMBOL 2', lines: ['Carved, hardly worn', 'Outer form as the passage’s S-4xx', 'Faint energy reading under the surface'] },
  column3: { title: 'A.R.C.H. FIELD SCANNER · COLUMN SYMBOL 3', lines: ['Carved, hardly worn', 'Outer form as the passage’s S-1xx', 'Energy reading: rising'] },
};
