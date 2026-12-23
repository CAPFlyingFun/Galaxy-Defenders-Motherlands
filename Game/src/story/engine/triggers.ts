// ============================================================================
// triggers.ts -- THE USUAL "WHEN": near a place, some seconds later, a flag set, all or any of them (contracts.ts `Trigger`).
//
//     await story.until(near(story.player, lena, 2));
//     story.when(all(flagged(story, 'talked.theo'), after(story, 4)), () => ...);
// ============================================================================
import type { GroundSpot, Story, Trigger } from '../contracts';

/** Within `metres` of a spot, along the ground (`at` may move: it is read each time). */
export const near = (who: GroundSpot, at: GroundSpot, metres: number): Trigger => () => Math.hypot(who.x - at.x, who.z - at.z) <= metres;
/** Further than `metres` from it. */
export const away = (who: GroundSpot, at: GroundSpot, metres: number): Trigger => () => Math.hypot(who.x - at.x, who.z - at.z) > metres;
/** So many seconds of play from now. */
export const after = (story: Pick<Story, 'now'>, seconds: number): Trigger => { const at = story.now + seconds; return () => story.now >= at; };
/** A flag is set. */
export const flagged = (story: Pick<Story, 'flags'>, name: string): Trigger => () => story.flags.has(name);
export const all = (...tests: readonly Trigger[]): Trigger => () => tests.every((t) => t());
export const any = (...tests: readonly Trigger[]): Trigger => () => tests.some((t) => t());
