// ============================================================================
// questLog.ts -- THE OBJECTIVE NOW, those done, and where to go for it (contracts.ts `QuestLog`), shown on the screen.
//
// QUIET: while the steps before a checkpoint are skipped (chapterRunner.ts) each does to the objective what it did when it
// was played, but nothing is drawn; then `show` puts what is left on the screen. So the objective a player comes back to is
// always the right one, and no step has to remember to put it there.
// ============================================================================
import type { GroundSpot, Objective, QuestLog } from '../contracts';
import type { StoryScreen } from './screen';

export class Quests implements QuestLog {
  now: Objective | null = null;
  done: string[] = [];
  /** Where to go: the arrows on the floor, the minimap's dot and the distance (the stage reads it each frame). */
  place: GroundSpot | null = null;
  /** Nothing is drawn while this is true (`show` after). */
  quiet = false;
  /** The line under the title now. */
  private under = '';
  constructor(private readonly screen: Pick<StoryScreen, 'setObjective' | 'setObjectiveLine' | 'objectiveDone'>) {}

  begin(objective: Objective, to: GroundSpot | null = null): void {
    this.now = objective;
    this.place = to;
    this.under = objective.line ?? '';
    if (!this.quiet) this.show();
  }

  line(text: string): void {
    this.under = text;
    if (!this.quiet) this.screen.setObjectiveLine(text);
  }

  to(place: GroundSpot | null): void { this.place = place; }

  finish(): void {
    if (this.now && !this.done.includes(this.now.id)) this.done.push(this.now.id);
    this.now = null;
    this.place = null;
    if (!this.quiet) this.screen.objectiveDone();
  }

  drop(): void {
    this.now = null;
    this.place = null;
    if (!this.quiet) this.screen.setObjective(null);
  }

  /** The objective put on the screen as it is now (none: nothing there). */
  show(): void {
    if (this.now) this.screen.setObjective(this.now.title, this.under); else this.screen.setObjective(null);
  }
}
