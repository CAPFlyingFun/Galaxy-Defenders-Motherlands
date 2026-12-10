// =====================================================================================================================
// outfitPictures.ts -- OUTFIT PICTURES: MAX QUALITY OR COMPRESSED (v0.2.201).
//
// Joshua, 2026-12-10: "What about compressing the outfits and characters like you did for TOTL? 2-3mb each would save
// a lot of space", then "Let's keep two options for saving, max quality (bigger size) or compressed (smaller memory
// size)". Settings -> ON THIS DEVICE -> Outfit pictures:
//
//   MAX QUALITY  each outfit's big pictures as they were baked: her colour and skin depth 4096, her normal 2048. About
//                17 MB an outfit (about 620 MB for all of them). The default on a computer.
//   COMPRESSED   the same pictures no bigger than 1024: about 4-5 MB an outfit (about 160 MB for all). The default on a
//                phone, which already DRAWS them at 1024 (its Character textures), so nothing there looks different; it
//                is the download, the room on the phone, and the memory while she loads (the 4096 picture is never
//                fetched or unpacked) that are smaller.
//
// HOW, WITH NO NEW FILES ON THE SITE (it is 916 MB, and GitHub Pages stops at 1 GB): a packed picture keeps its sizes
// smallest first (core/ktx2Trim.ts), so the 1024 one is the START of the same file. The game asks for a picture with
// `gdm_cap=1024` on its address; the offline worker (sw.js) fetches only that start (a "range" of the file: about an
// eighth of it), cuts it into a file of its own and keeps that on the phone. A server that sends the whole file anyway
// only costs the download: it is cut the same. With no worker (a first visit before it is installed), the whole file
// comes and the game leaves out the larger sizes itself, as it always has.
//
// THE CHARACTER TEXTURES SETTING: Compressed holds it to 1024 (core/textureSizes.ts `setCharacterLimit`); 2048 and 4096
// need Max quality. Changed while playing, pictures already up are made again only if the size drawn changes (a phone
// at 1024 changes nothing on screen). The worker is told which form to keep and lets go of the other.
// =====================================================================================================================
import { onPhone, setCharacterLimit } from './textureSizes';
import { COMPRESSED_LARGEST } from './ktx2Trim';

export { COMPRESSED_LARGEST };
export type OutfitPictures = 'max' | 'compressed';
export const OUTFIT_PICTURE_CHOICES: readonly (readonly [string, OutfitPictures])[] = [
  ['Max quality (4096)', 'max'], ['Compressed (1024)', 'compressed'],
];

/** The setting (localStorage); `?pictures=max|compressed` for one page. */
const KEY = 'gdm.outfitPictures';
const asChoice = (text: string | null): OutfitPictures | null => (text === 'max' || text === 'compressed' ? text : null);

/** Outfit pictures as chosen (a phone starts on Compressed, a computer on Max quality). */
export function outfitPictures(): OutfitPictures {
  let address: string | null = null;
  let saved: string | null = null;
  try { address = new URLSearchParams(location.search).get('pictures'); } catch { /* no address */ }
  try { saved = localStorage.getItem(KEY); } catch { /* private browsing */ }
  return asChoice(address) ?? asChoice(saved) ?? (onPhone() ? 'compressed' : 'max');
}

/** The largest side an outfit picture is loaded at: 1024 compressed, no limit at Max quality. */
export function outfitPictureLimit(): number {
  return outfitPictures() === 'compressed' ? COMPRESSED_LARGEST : Infinity;
}

/**
 * An outfit picture's address as it is to be fetched now: with `gdm_cap` when compressed, so the offline worker fetches
 * and keeps only its start (see the header). Asked each time a picture is fetched, so a change of setting is followed.
 */
export function outfitPictureUrl(url: string): string {
  if (outfitPictures() !== 'compressed' || !/\.ktx2(\?|$)/.test(url)) return url;
  return `${url}${url.includes('?') ? '&' : '?'}gdm_cap=${COMPRESSED_LARGEST}`;
}

const watchers = new Set<(now: OutfitPictures) => void>();
/** Be told of each change (at once with how it is now). */
export function watchOutfitPictures(watcher: (now: OutfitPictures) => void): () => void {
  watchers.add(watcher);
  watcher(outfitPictures());
  return () => watchers.delete(watcher);
}

/** The game starts: the Character textures limit as chosen (before any picture is made). */
export function applyOutfitPictures(): void {
  void setCharacterLimit(outfitPictureLimit());
}

/** Settings: choose. Pictures already up are made again only if the size drawn changes. */
export function setOutfitPictures(choice: OutfitPictures): void {
  try { localStorage.setItem(KEY, choice); } catch { /* this session only */ }
  void setCharacterLimit(outfitPictureLimit());
  for (const watcher of watchers) watcher(choice);
}
