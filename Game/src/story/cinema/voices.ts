// ============================================================================
// voices.ts -- THE CHARACTERS' VOICES (contracts.ts `Voices`): a file a line, named by its id (public/audio/voices/).
//
// (THE FOUNDATION'S SIMPLE VERSION, 2026-12-23: none, every line silent, the subtitles alone. The cinematics agent makes it
//  real once Joshua has picked the voices.)
// ============================================================================
import type { Line, StoryPoint, Voices } from '../contracts';

export class SilentVoices implements Voices {
  load(_ids: readonly string[]): Promise<void> { return Promise.resolve(); }
  lengthOf(_id: string): number | null { return null; }
  play(_line: Line, _at: StoryPoint | null): () => void { return () => undefined; }
}
