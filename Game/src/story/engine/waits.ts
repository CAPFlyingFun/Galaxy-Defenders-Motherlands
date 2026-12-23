// ============================================================================
// waits.ts -- EVERYTHING THE STORY IS WAITING FOR, looked at once a frame of play.
//
// `await story.until(test)` puts its test here. While the game is paused no frame is played, so nothing moves on and
// nothing is missed. A test that throws an error stops only the script that asked it, never the others (an error let loose
// in the game loop would have lost every wait of that frame, and the story would have stood still for good).
// ============================================================================
import type { Trigger } from '../contracts';

interface Wait { readonly test: Trigger; readonly done: () => void; readonly fail: (error: unknown) => void }

export class Waits {
  private list: Wait[] = [];

  /** Resolves once `test` is true: at once if it is already, else on the first frame it is. */
  until(test: Trigger): Promise<void> {
    return new Promise((done, fail) => { if (!this.over({ test, done, fail })) this.list.push({ test, done, fail }); });
  }

  /** Once a frame. (A wait let go may add new ones: those are looked at from the next frame on.) */
  step(): void {
    if (!this.list.length) return;
    const now = this.list;
    this.list = [];
    for (const wait of now) if (!this.over(wait)) this.list.push(wait);
  }

  clear(): void { this.list = []; }

  private over(wait: Wait): boolean {
    try {
      if (!wait.test()) return false;
      wait.done();
    } catch (error) { wait.fail(error); }
    return true;
  }
}
