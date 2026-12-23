// ============================================================================
// playerControl.ts -- WHO HAS THE PLAYER: the stick, the body and the camera (contracts.ts `PlayerControl`).
//
// Anything that needs the player for a moment CLAIMS the control and releases it after. Several may be standing at once (a
// conversation inside a scripted moment): THE STRICTEST DECIDES, and with none left the player is free. So it does not
// matter in which order they end, and one that ends can never free a player another still holds.
// A claim may be 'free' too: it holds nobody, and only says how fast he may go (listening, he does not run).
// ============================================================================
import type { ControlClaim, ControlMode, PlayerControl } from '../contracts';

const STRICT: Readonly<Record<ControlMode, number>> = { free: 0, walk: 1, held: 2, cinematic: 3 };

/** The fastest the player may go under a claim, m/s: a number, or asked for each frame (slower the tighter the crack). */
export type SpeedMost = number | (() => number);

interface Standing extends ControlClaim { readonly speedMost: SpeedMost }

export class Control implements PlayerControl {
  private readonly claims = new Set<Standing>();
  /** Told whenever the mode changes (the stage fades the buttons and hands the view over). */
  onMode: ((mode: ControlMode, before: ControlMode) => void) | null = null;
  private was: ControlMode = 'free';

  get mode(): ControlMode { return this.modeWithout(null); }

  /** What the mode would be without this claim: is somebody else holding the player too? */
  modeWithout(claim: ControlClaim | null): ControlMode {
    let strictest: ControlMode = 'free';
    for (const c of this.claims) if (c !== claim && STRICT[c.mode] > STRICT[strictest]) strictest = c.mode;
    return strictest;
  }

  get speedMost(): number {
    if (STRICT[this.mode] >= STRICT.held) return 0;
    let most = Infinity;
    for (const c of this.claims) most = Math.min(most, typeof c.speedMost === 'function' ? c.speedMost() : c.speedMost);
    return Math.max(0, most);
  }

  claim(owner: string, mode: ControlMode, options: { readonly speedMost?: SpeedMost } = {}): ControlClaim {
    const claim: Standing = {
      owner, mode, speedMost: options.speedMost ?? Infinity,
      release: () => { if (this.claims.delete(claim)) this.tell(); },
    };
    this.claims.add(claim);
    this.tell();
    return claim;
  }

  /** Is this claim still standing? */
  stands(claim: ControlClaim): boolean { return this.claims.has(claim as Standing); }

  /** Who HOLDS the player now, for the readout and the tests (a 'free' claim holds nobody). */
  owners(): string[] { return [...this.claims].filter((c) => c.mode !== 'free').map((c) => `${c.owner}:${c.mode}`); }

  /** Everything let go (the story over, or its script stopped by an error): the player is free. */
  releaseAll(): void { this.claims.clear(); this.tell(); }

  private tell(): void {
    const now = this.mode, before = this.was;
    if (now === before) return;
    this.was = now;
    this.onMode?.(now, before);
  }
}
