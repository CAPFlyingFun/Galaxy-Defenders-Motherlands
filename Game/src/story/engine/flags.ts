// ============================================================================
// flags.ts -- WHAT THE STORY REMEMBERS: small named facts ('talked.theo': true), kept with each checkpoint.
// ============================================================================
import type { StoryFlags } from '../contracts';

export class Flags implements StoryFlags {
  private readonly kept = new Map<string, boolean | number | string>();
  constructor(from: Readonly<Record<string, boolean | number | string>> = {}) { this.fill(from); }
  get(name: string): boolean | number | string | undefined { return this.kept.get(name); }
  /** True once it is set to anything but false, 0 or ''. */
  has(name: string): boolean { return !!this.kept.get(name); }
  set(name: string, value: boolean | number | string = true): void { this.kept.set(name, value); }
  all(): Record<string, boolean | number | string> { return Object.fromEntries(this.kept); }
  /** Exactly these from now on (a checkpoint come back to). */
  fill(from: Readonly<Record<string, boolean | number | string>>): void {
    this.kept.clear();
    for (const [name, value] of Object.entries(from)) this.kept.set(name, value);
  }
}
