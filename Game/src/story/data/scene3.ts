// ============================================================================
// scene3.ts -- SCENE 3, "THE SEAL": everything said in it, as data (docs/plan/OPENING_DEMO_DRAFT_2.md).
// (D1): Joshua's own words from Draft 1, kept as they are. A line's `id` is its voice file's name.
// The player cannot fail this scene. What sealed the chamber, what the signal is and whether the team got out are left open
// on purpose (Joshua, 2026-12-23): nothing said or shown here may answer them.
// ============================================================================
import type { Conversation, Objective, ScanReport } from '../contracts';
import { THE_SIGNAL } from '../contracts';

export const CHIP_3 = '07:58  ·  THE SEAL';

export const REACH_EXIT: Objective = { id: 'reachExit', title: 'REACH THE EXIT', line: 'The barrier is coming down' };
export const ANOTHER_WAY: Objective = { id: 'anotherWay', title: 'FIND ANOTHER WAY OUT', line: 'Through the new archway' };

/** 1. Run. */
export const RUN: Conversation = { id: 's3-run', lines: [{ id: 's3-run-1', who: 'marcus', text: 'Everyone, back to the entrance!', gesture: 'wave' }] };   // (D1)

/** 2. Lena falls: a block lands behind John, halfway there. HELP LENA. */
export const LENA_FALLS: Conversation = { id: 's3-falls', lines: [{ id: 's3-falls-1', who: 'lena', text: 'John! My foot. I can’t…' }] };
export const GOT_YOU: Conversation = { id: 's3-help', lines: [{ id: 's3-help-1', who: 'john', text: 'I’ve got you. Up. Go, go!' }] };

/** 3. The gap closes: only room left for one. */
export const YOUR_HAND: Conversation = { id: 's3-hand', lines: [{ id: 's3-hand-1', who: 'marcus', text: 'Give me your hand!', gesture: 'handOut' }] };
export const COME_ON: Conversation = { id: 's3-comeon', lines: [{ id: 's3-comeon-1', who: 'lena', text: 'John, come on!' }] };
export const NO_NO: Conversation = { id: 's3-no', lines: [{ id: 's3-no-1', who: 'john', text: 'No. No, no, no…' }] };

/** 4. Alone: his radio, breaking up. (John's own calls are heard in the room, not through the radio.) */
export const ALONE: Conversation = {
  id: 's3-alone',
  lines: [
    { id: 's3-alone-1', who: 'john', text: 'Can anyone hear me? The entrance is sealed. I’m still inside.', after: 0.8 },
    { id: 's3-alone-2', who: 'marcus', via: 'broken', text: '…John… hear me? …lower passage…', seconds: 3.8 },                    // (D1)
    { id: 's3-alone-3', who: 'john', text: 'Say again! Which passage?', after: 0.6 },
    { id: 's3-alone-4', who: 'lena', via: 'broken', text: '…the floor’s moving… Marcus!', seconds: 3 },
  ],
};
export const NOT_BEFORE: Conversation = { id: 's3-arch', lines: [{ id: 's3-arch-1', who: 'john', text: 'That wasn’t there before.' }] };

/** 5. The ledge. */
export const WHAT_PLACE: Conversation = { id: 's3-ledge', lines: [{ id: 's3-ledge-1', who: 'john', text: 'What is this place?' }] };                    // (D1)
export const SIGNAL: Conversation = {
  id: 's3-signal',
  lines: [{ id: 's3-signal-1', who: 'scanner', via: 'device', text: 'Signal detected. Source: unknown. Bearing: below. Repeating.' }],
};
export const SIGNAL_REPORT: ScanReport = { title: 'A.R.C.H. SCANNER · SIGNAL DETECTED', warn: true, signal: THE_SIGNAL, lines: ['Source: unknown', 'Bearing: below', 'Repeating'] };
export const NOT_OURS: Conversation = { id: 's3-ours', lines: [{ id: 's3-ours-1', who: 'john', text: 'That’s not one of ours.' }] };
export const ONE_MORE_DAY: Conversation = { id: 's3-day', lines: [{ id: 's3-day-1', who: 'john', text: 'One more day, Blaze.' }] };

export const TITLE = ['GALAXY DEFENDERS', 'MOTHERLANDS'] as const;
