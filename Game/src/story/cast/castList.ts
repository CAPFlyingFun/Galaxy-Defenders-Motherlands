// ============================================================================
// castList.ts -- WHO IS WHO ON THE SET: each character's model, in one place (contracts.ts `CastFactory`).
//
// Joshua (2026-12-23): "ensure that newer CCBS exports can replace character assets without rewriting the storyline,
// animation system, or gameplay". So a character's model is named HERE and nowhere else: put the newer file in
// Game/public/cast/ (made as exports/totl-legacy is), and if its name or their height changed, change their line below.
//
// A LINE A CHARACTER:  model   its file in Game/public/cast/
//                      height  how tall they are, metres (the model is scaled to it)
//                      accent  their suit's trim: what they carry is trimmed in it too
//                      props   what they hold when nothing else is asked
// How each of them stands, looks and talks is castManners.ts.
//
// THE STORY ALWAYS PLAYS: a model that cannot be loaded (no signal, a file missing) leaves that character as a stand-in of
// simple shapes in the same colours (standInMember.ts), and says so in the console.
// ============================================================================
import type { CastFactory, CastMember, CastProp, CharacterId } from '../contracts';
import { MemberParts, type MemberSpec } from '../../world/prologue/expedition';
import { SPEAKERS } from '../data/speakers';
import { PropParts } from './castProps';
import { NAMES } from './nameTag';
import { StandInMember } from './standInMember';

interface CastEntry {
  readonly model: string; readonly height: number; readonly accent: number; readonly props: CastProp;
  /** The stand-in's colours, if it comes to that: suit top and bottom, and hair. */
  readonly standIn: readonly [top: number, bottom: number, hair: number];
}

const CAST: Readonly<Partial<Record<CharacterId, CastEntry>>> = {
  marcus: { model: 'marcus.glb', height: 1.84, accent: 0x7f8f4a, props: 'tablet', standIn: [0x2b2f26, 0x1d1f1b, 0x2a211b] },
  lena: { model: 'lena.glb', height: 1.66, accent: 0x9a5cff, props: 'scanner', standIn: [0x4a2f66, 0x1b1a20, 0x141114] },
  theo: { model: 'theo.glb', height: 1.75, accent: 0xff7a1e, props: 'none', standIn: [0xc86a1e, 0x1b1a20, 0x171310] },
  dana: { model: 'dana.glb', height: 1.68, accent: 0x9aa7b8, props: 'tablet', standIn: [0xc9ccd2, 0x3a3d45, 0x5a3a22] },
};

export class Cast implements CastFactory {
  private readonly standIns = new MemberParts();
  private readonly props = new PropParts();
  /** Everyone made so far: they look at each other. */
  private readonly made: CastMember[] = [];

  async make(id: CharacterId): Promise<CastMember> {
    const member = await this.madeAs(id);
    this.made.push(member);
    return member;
  }

  private async madeAs(id: CharacterId): Promise<CastMember> {
    const entry = CAST[id];
    if (!entry) throw new Error(`No cast member "${id}"`);
    const name = SPEAKERS[id].name;
    try {
      // (fetched only by a scene with someone in it)
      const [{ loadCastModel }, { ModelMember }] = await Promise.all([import('./castModel'), import('./modelMember')]);
      const model = await loadCastModel(`${import.meta.env.BASE_URL}cast/${entry.model}`);
      return new ModelMember({ id, name, height: entry.height, accent: entry.accent, holds: entry.props, others: this.made }, model, this.props);
    } catch (error) {
      console.warn(`${name} is a stand-in: ${entry.model} could not be used.`, error);
      const [jacket, trousers, hair] = entry.standIn;
      const spec: MemberSpec = { id, name, jacket, trousers, hair, holds: entry.props };
      return new StandInMember(id, spec, this.standIns);
    }
  }

  /** The lamps and screens they carry, 0 (off) .. 1 (on), with the chamber's lights. */
  setLamps(on: number): void { this.standIns.setLamps(on); this.props.setLamps(on); }

  /** The names over their heads (away while the story has the picture). */
  setNames(on: boolean): void { NAMES.shown = on; }

  dispose(): void { NAMES.shown = true; this.standIns.dispose(); this.props.dispose(); }
}
