// ============================================================================
// speakers.ts -- WHO SPEAKS: the name a subtitle shows for each character (contracts.ts `CharacterId`).
//
// The names are Draft 2's (Joshua, 2026-12-23: "Use the suggested character names for now unless they conflict"). A name
// changes here and nowhere else.
// ============================================================================
import type { CharacterId } from '../contracts';

export interface Speaker {
  /** On the subtitles. */
  readonly name: string;
  /** In full, for cards and labels. */
  readonly fullName: string;
  readonly role: string;
}

export const SPEAKERS: Readonly<Record<CharacterId, Speaker>> = {
  john: { name: 'JOHN', fullName: 'John “Sparks” Fisher', role: 'Expedition' },
  mary: { name: 'MARY', fullName: 'Mary “Blaze” Fisher', role: 'A.R.C.H.' },
  marcus: { name: 'MARCUS', fullName: 'Marcus Hale', role: 'Expedition leader' },
  lena: { name: 'LENA', fullName: 'Dr. Lena Ortiz', role: 'Researcher' },
  theo: { name: 'THEO', fullName: 'Theo Park', role: 'Surveyor' },
  dana: { name: 'DANA', fullName: 'Dana', role: 'A.R.C.H. headquarters' },
  scanner: { name: 'SCANNER', fullName: 'A.R.C.H. field scanner', role: 'Device' },
};

export const speakerName = (id: CharacterId): string => SPEAKERS[id].name;
