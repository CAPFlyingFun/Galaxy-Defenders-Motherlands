// ============================================================================
// screen.ts -- WHAT THE ENGINE ASKS OF THE SCREEN AND THE SOUNDS: the two things it needs that live in a browser.
//
// The real screen is ui/storyOverlay.ts and the real sounds world/prologue/caveSounds.ts. The engine is written against
// these two types only, so the whole story can also be run with no browser at all: scripts/sim_story.ts plays every step
// with a stand-in screen that just writes down what it was told.
// ============================================================================
import type { StoryOverlay } from '../../ui/storyOverlay';

/** Everything the overlay can be asked (its public side: a stand-in has to offer the same, and nothing more). */
export type StoryScreen = Pick<StoryOverlay, keyof StoryOverlay>;

/** The sounds the engine plays for its own beats (a radio opening and closing, the scanner). */
export interface StorySounds {
  radioOn(): void;
  radioOff(): void;
  scanner(kind: 'start' | 'sweep' | 'done', seconds?: number): void;
}
