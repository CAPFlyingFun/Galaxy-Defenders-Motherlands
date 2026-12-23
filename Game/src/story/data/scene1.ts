// ============================================================================
// scene1.ts -- SCENE 1, "BENEATH THE ISLAND": everything said in it, as data (docs/plan/OPENING_DEMO_DRAFT_2.md).
//
// (D1) marks Joshua's own words from Draft 1: they stay as they are. The rest is Draft 2's, his to change. A line's `id` is
// its voice file's name too (public/audio/voices/<id>.mp3): change the words and the file must be made again.
// ============================================================================
import type { Conversation, Objective, ScanReport } from '../contracts';

export const TIME_CARD_1 = 'DAY 9  |  07:42  |  A.R.C.H. EXPEDITION SITE';

export const REJOIN: Objective = { id: 'rejoin', title: 'REJOIN THE EXPEDITION', line: 'Follow the passage' };

/** The line under the objective: along the passage, at the wall, at its end; and the walls found so far. */
export const WAY = {
  on: REJOIN.line ?? '',
  wall: 'Scan the markings on the wall',
  gap: 'Through the gap',
  found: (n: number): string => `markings ${n} / ${WALLS.length}`,
} as const;

/** How the controls work, the first time each is needed. */
export const HINTS = {
  move: 'MOVE to walk · 🔦 LIGHT turns the flashlight off and on',
  scan: 'Go up to the markings, look at them and tap SCAN',
} as const;

/** 1. In the dark: a black screen, water dripping, a radio crackling. */
export const IN_THE_DARK: Conversation = {
  id: 's1-dark',
  lines: [
    { id: 's1-dark-1', who: 'marcus', via: 'radio', text: 'John? You still with us?' },                                                             // (D1)
    { id: 's1-dark-2', who: 'john', text: 'Unfortunately. I’ve been staring at the same rock for twenty minutes.' },                                  // (D1)
    { id: 's1-dark-3', who: 'marcus', via: 'radio', text: 'Then you’ll be happy to know we found another one.' },                                     // (D1)
    { id: 's1-dark-4', who: 'john', text: 'Wonderful. I’ll name it after you.' },                                                                     // (D1)
  ],
};

/** 2. Mary's message: it plays while the player keeps walking. */
export const MARYS_MESSAGE: Conversation = {
  id: 's1-message',
  lines: [
    { id: 's1-message-1', who: 'scanner', via: 'device', text: 'Saved message. Day 8. Mary.' },
    { id: 's1-message-2', who: 'mary', via: 'recording', text: 'Hey, Sparks. Day eight, and they tell me you’re ahead of schedule. So I know you’re skipping breakfast.' },
    { id: 's1-message-3', who: 'mary', via: 'recording', text: 'The house is too quiet. I even miss you arguing with the coffee maker.' },
    { id: 's1-message-4', who: 'mary', via: 'recording', text: 'Two more days. Come home in one piece, okay? Love you.', after: 0.7 },
    { id: 's1-message-5', who: 'john', text: 'Love you too, Blaze.', after: 0.9 },
    { id: 's1-message-6', who: 'john', text: 'One more day.' },
  ],
};

/** 3. The wall: carved symbols slide into the flashlight's beam. */
export const THE_WALL: Conversation = {
  id: 's1-wall',
  lines: [
    { id: 's1-wall-1', who: 'john', text: 'These markings weren’t in the original survey.' },                                                          // (D1)
    { id: 's1-wall-2', who: 'lena', via: 'radio', text: 'Probably because the original survey didn’t include a wall buried under thirty meters of sediment.' }, // (D1)
    { id: 's1-wall-3', who: 'john', text: 'Fair point.' },                                                                                            // (D1)
  ],
};

/** ...once it is scanned. */
export const THE_WALL_SCANNED: Conversation = {
  id: 's1-scanned',
  lines: [
    { id: 's1-scanned-1', who: 'scanner', via: 'device', text: 'Inscription 1. Reconstructed 58%. Four symbols known. Six unidentified.' },
    { id: 's1-scanned-2', who: 'john', text: 'Lena, six of these aren’t in our records.' },
    { id: 's1-scanned-3', who: 'lena', via: 'radio', text: 'Six? Send me everything. And don’t touch anything.' },
    { id: 's1-scanned-4', who: 'john', text: 'I’m a professional.' },
    { id: 's1-scanned-5', who: 'lena', via: 'radio', text: 'That’s why I said it.' },
  ],
};

/** 4. The first tremor: a faint vibration, grit falling through the light. */
export const FIRST_TREMOR: Conversation = {
  id: 's1-tremor1',
  lines: [
    { id: 's1-tremor1-1', who: 'john', text: 'Did anyone else feel that?' },                                                                          // (D1)
    { id: 's1-tremor1-2', who: 'marcus', via: 'radio', text: 'Feel what?' },                                                                          // (D1)
    { id: 's1-tremor1-3', who: 'john', text: 'Never mind. Probably the equipment.' },                                                                 // (D1)
  ],
};

/** 5. The second tremor: further on, stronger; the flashlight flickers. */
export const SECOND_TREMOR: Conversation = {
  id: 's1-tremor2',
  lines: [
    { id: 's1-tremor2-1', who: 'theo', via: 'radio', text: 'That’s twice. Same length, both times.' },
    { id: 's1-tremor2-2', who: 'marcus', via: 'radio', text: 'Meaning?' },
    { id: 's1-tremor2-3', who: 'theo', via: 'radio', text: 'Rock doesn’t keep time.' },
  ],
};

/** 6. The gap: blue light through a narrow crack at the passage's end. */
export const THE_GAP: Conversation = {
  id: 's1-gap',
  lines: [{ id: 's1-gap-1', who: 'marcus', via: 'radio', text: 'See the light? Squeeze through. You’ll want to see this.' }],
};

/** The three walls that can be scanned, in the order they are passed (the first is the story's; two more to find). */
export const WALLS = ['markingA', 'markingB', 'markingC'] as const;

/** What the scanner's display says of each (PROVISIONAL). */
export const WALL_REPORTS: Readonly<Record<string, ScanReport>> = {
  markingA: {
    title: 'A.R.C.H. FIELD SCANNER · INSCRIPTION 1',
    lines: [
      'Reconstructed 58% · 18 symbols',
      'Identified: 4 types (S-101, S-205, S-312, S-418)',
      'Unidentified: 6 · no match in expedition records',
      'Not in the original survey · est. 30 m of sediment above',
    ],
  },
  markingB: {
    title: 'A.R.C.H. FIELD SCANNER · INSCRIPTION 2',
    lines: [
      'Reconstructed 41% · 10 symbols',
      'S-101, S-205, S-312, S-418 repeat from Inscription 1',
      'Near-matches: S-109, S-433 · same outer form, different marks',
      'Order differs from Inscription 1',
    ],
  },
  markingC: {
    title: 'A.R.C.H. FIELD SCANNER · INSCRIPTION 3',
    lines: [
      'Reconstructed 33% · 12 symbols',
      'S-101 appears 5 times',
      'Unidentified: 7 · outer forms unknown (family 6xx)',
      'Note: arrangement suggests a sequence',
    ],
  },
};
