// ============================================================================
// castList.ts -- WHO IS WHO ON THE SET: each character's model, in one place (contracts.ts `CastFactory`).
//
// Joshua (2026-12-23): "ensure that newer CCBS exports can replace character assets without rewriting the storyline,
// animation system, or gameplay". So a character's model is named HERE and nowhere else.
//
// (THE FOUNDATION'S SIMPLE VERSION: everyone a stand-in of simple shapes, in the colours they will wear.)
// ============================================================================
import type { CastFactory, CastMember, CharacterId } from '../contracts';
import { MemberParts, type MemberSpec } from '../../world/prologue/expedition';
import { StandInMember } from './standInMember';
import { SPEAKERS } from '../data/speakers';

const spec = (id: CharacterId, jacket: number, trousers: number, holds: MemberSpec['holds'], hair?: number): MemberSpec =>
  ({ id, name: SPEAKERS[id].name, jacket, trousers, holds, ...(hair !== undefined ? { hair } : {}) });

const STAND_INS: Partial<Record<CharacterId, MemberSpec>> = {
  marcus: spec('marcus', 0x2b2f26, 0x1d1f1b, 'tablet'),
  lena: spec('lena', 0x4a2f66, 0x1b1a20, 'scanner'),
  theo: spec('theo', 0xc86a1e, 0x1b1a20, 'none'),
  dana: spec('dana', 0xc9ccd2, 0x3a3d45, 'tablet', 0x5a3a22),
};

export class Cast implements CastFactory {
  private readonly parts = new MemberParts();
  async make(id: CharacterId): Promise<CastMember> {
    const s = STAND_INS[id];
    if (!s) throw new Error(`No cast member "${id}"`);
    return new StandInMember(id, s, this.parts);
  }
  /** The lamps and screens they carry, 0 (off) .. 1 (on), with the chamber's lights. */
  setLamps(on: number): void { this.parts.setLamps(on); }
  dispose(): void { this.parts.dispose(); }
}
