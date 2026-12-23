// ============================================================================
// interactions.ts -- THINGS TO DO SOMETHING WITH: near one and looking at it the prompt says its word (TALK, EXAMINE, HELP
// LENA), and a tap does it (contracts.ts `Interaction`).
//
// And THE OPTIONAL TALK, the same for every chapter: `offerTalk` puts TALK on a member of the cast; the talk is had once,
// and one already had (before a checkpoint) is not offered again.
// ============================================================================
import * as THREE from 'three';
import type { CharacterId, Conversation, Interaction, Story, Trigger } from '../contracts';

/** How near by default (metres along the ground). */
const REACH = 2.4;
/** The camera turned this much toward it (1 straight at it), or he is right at it, this near (metres). */
const TOWARD = 0.2, RIGHT_AT = 1.0;

export class Interactions {
  /** What a tap would do now, or null. */
  near: Interaction | null = null;
  private readonly offered = new Map<string, Interaction>();
  private readonly toward = new THREE.Vector3();

  offer(interaction: Interaction): void { this.offered.set(interaction.id, interaction); }
  withdraw(id: string): void { this.offered.delete(id); if (this.near?.id === id) this.near = null; }
  has(id: string): boolean { return this.offered.has(id); }
  clear(): void { this.offered.clear(); this.near = null; }

  /** Once a frame: the nearest in reach that the camera is turned toward. */
  step(x: number, z: number, eye: THREE.Vector3, look: THREE.Vector3): void {
    this.near = null;
    let nearest = Infinity;
    for (const one of [...this.offered.values()]) {
      try {
        const at = typeof one.at === 'function' ? one.at() : one.at;
        const away = Math.hypot(at.x - x, at.z - z);
        if (away > (one.reach ?? REACH) || away >= nearest) continue;
        if (away > RIGHT_AT && this.toward.copy(at).sub(eye).normalize().dot(look) < TOWARD) continue;
        if (one.when && !one.when()) continue;
        nearest = away;
        this.near = one;
      } catch (error) { this.broken(one, error); }
    }
  }

  /** The prompt was tapped. */
  act(): void {
    const one = this.near;
    if (!one) return;
    // (what it does may be a small script of its own: an error in it is told, and the thing taken away)
    try { Promise.resolve(one.act() as unknown).catch((error) => this.broken(one, error)); } catch (error) { this.broken(one, error); }
  }

  private broken(one: Interaction, error: unknown): void {
    console.error(`The interaction "${one.id}" stopped:`, error);
    this.withdraw(one.id);
  }
}

/** The flag set as somebody is talked to: 'talked.theo'. */
export const talkedFlag = (id: CharacterId): string => `talked.${id}`;

/**
 * AN OPTIONAL TALK with one of the cast (the conversation's `with`): TALK near them, once. `when`: only while this is true.
 * Returns the way to take the offer back (the scene moves on).
 */
export function offerTalk(story: Story, conversation: Conversation, options: { readonly word?: string; readonly reach?: number; readonly when?: Trigger } = {}): () => void {
  const id = conversation.with, member = id ? story.cast.get(id) : null, name = `talk ${conversation.id}`;
  if (!id || !member || story.flags.has(talkedFlag(id))) return () => undefined;
  const head = new THREE.Vector3();
  story.offer({
    id: name, word: options.word ?? 'TALK', reach: options.reach,
    at: () => member.head(head),
    when: () => member.shown && (options.when?.() ?? true),
    act: () => {
      story.withdraw(name);
      story.flags.set(talkedFlag(id));
      return void story.play(conversation);
    },
  });
  return () => story.withdraw(name);
}
