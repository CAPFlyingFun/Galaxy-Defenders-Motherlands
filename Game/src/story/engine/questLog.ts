// ============================================================================
// questLog.ts -- THE OBJECTIVE NOW, those done, and where to go for it (contracts.ts `QuestLog`), shown by the overlay.
// ============================================================================
import type { GroundSpot, Objective, QuestLog } from '../contracts';
import type { StoryOverlay } from '../../ui/storyOverlay';

export class Quests implements QuestLog {
  now: Objective | null = null;
  done: string[] = [];
  /** Where to go: the arrows on the floor, the minimap's dot and the distance (the stage reads it each frame). */
  place: GroundSpot | null = null;
  constructor(private readonly overlay: StoryOverlay) {}

  begin(objective: Objective, to: GroundSpot | null = null): void {
    this.now = objective;
    this.place = to;
    this.overlay.setObjective(objective.title, objective.line ?? '');
  }
  line(text: string): void { this.overlay.setObjectiveLine(text); }
  to(place: GroundSpot | null): void { this.place = place; }
  finish(): void {
    if (this.now && !this.done.includes(this.now.id)) this.done.push(this.now.id);
    this.now = null;
    this.place = null;
    this.overlay.objectiveDone();
  }
  drop(): void { this.now = null; this.place = null; this.overlay.setObjective(null); }
}
