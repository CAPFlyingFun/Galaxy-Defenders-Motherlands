// =====================================================================================================================
// keepOnDevice.ts -- WHAT TO KEEP ON THIS DEVICE: nothing ahead, this map, chosen maps and outfits, or everything;
// downloaded ahead, and kept up to date.
//
// Joshua, 2026-12-10: "how about adding in settings to download all the resources if not added already like
// PocketForge and then it can read locally and only update the files/models that changed?"; then "setup the download
// option and save to device and it loads from local first if no changes. If there is a change to any of the already
// downloaded files, it will automatically clear those files and redownload only the new ones" (v0.2.199, Everything);
// then "could we also have an option to download room specific content vs all or none?", "Go ahead and add now"
// (v0.2.200: this map, chosen maps, and which outfits).
//
// WHAT WAS THERE ALREADY (the offline copy, vite.config.ts `pwa()`, sw.js):
//   - LOCAL FIRST: every big file (outfits, the builder's files, the island, sounds) is kept in the worker's store
//     `gdm-files` the first time the game asks for it, and after that it comes from the phone.
//   - ONLY WHAT CHANGED: each one is kept under its path AND a fingerprint of its contents (`?h=`). A new version's
//     worker, as it takes over, lets go of every kept file whose fingerprint is no longer the current one: those are
//     the files that changed, and nothing else is touched.
// WHAT THIS ADDS: the files chosen here that the game has not asked for yet are fetched AHEAD, one at a time, once the
// game is up, and after each update the changed ones (let go of by the new worker) are fetched again by themselves.
//
// THE CHOICES (Settings -> ON THIS DEVICE):
//   DOWNLOAD AHEAD   None (the default: only what is used is kept, as before), This map, Chosen maps, Everything.
//   MAPS             only two maps have files of their own: the ISLAND (its heights for the grid chosen, the 1 m ground
//                    round Wailua, its trees, ground and water pictures) and the HOMESTEAD (its material pictures). The
//                    town, the Fishers' home and the prologue are made in code: nothing of theirs to download.
//   CHARACTERS       with any map choice, the files every character needs come too: the builder's (bodies, skins,
//                    every hairstyle), the fabrics, the outfit pictures in Settings and her breathing.
//   OUTFITS KEPT     (This map and Chosen maps) Worn now (the outfits worn, as before: any other is let go), Chosen
//                    (the ones ticked, and the ones worn), All. A catsuit ticked keeps all three of its styles; two
//                    outfits drawn over one bake (a two-tone catsuit, John's camouflage) share its files.
//   Everything is all of it: every outfit, both maps, the characters' files.
// Choosing less lets go of the outfits no longer wanted (main.ts `keepWornOutfits`, as Joshua's ask of 2026-11-22);
// the maps' files stay, as files used always have.
//
// HOW (as the Character Builder keeps her room, Char_B/src/pwa/onDevice.ts "save ahead"):
//   1. The build writes device-files.json: every big file, its fingerprint (the same one the worker keys it by) and
//      its size; the island's height tiles by folder (one fingerprint a folder, as the worker keys them).
//   2. The page reads it (always this version's: asked past the worker), keeps out the outfit pictures used only when a
//      packed one fails (marked by the build: about 80 MB a phone never reads) and the island grids not chosen, keeps
//      in what the choices above want, and looks in `gdm-files` for each one's key.
//   3. Each one missing is fetched by the page, straight from the network (`?gdm_keep`, which the worker lets through
//      untouched), and put in `gdm-files` under the worker's own key. The browser pours a big file straight into the
//      store: no script reads its bytes. A small one (under 2 MB) is read and its fingerprint checked first, so a
//      file still the old version somewhere on the way is never kept as the new one.
//   4. One file at a time, a short gap between, smallest first; only once the game is up (never while it loads). No
//      signal: it waits and carries on by itself. The phone out of room: it stops and says so.
// A WORKER OLDER THAN v0.2.199 would answer the page's fetches from its store: the page asks the running worker first
// ('gdm-keep-ping') and waits for one that answers (the new one takes over a few seconds after the game is up).
// OUTFIT PICTURES: COMPRESSED (v0.2.201, core/outfitPictures.ts): an outfit picture with a smaller form is kept in the
// form chosen: compressed, it is asked of the worker itself (?gdm_cap), which fetches only the start of the file, cuts
// it and keeps it under its own key (the page cannot check a cut file's fingerprint, only that it is the size the
// build worked out). The worker is told which form to keep ('gdm-outfit-pictures') and lets go of the other.
// Only in the published game: while developing there is no worker and no store.
// =====================================================================================================================
import { CATSUIT_FAMILIES, CATSUIT_NECKS, JOHN_OUTFIT_CHOICES, OUTFIT_CHOICES, outfitLook } from '../heroine/heroineSettings';
import { BAKED_AS } from '../heroine/looks/bakedAs';
import { COMPRESSED_LARGEST, outfitPictures } from './outfitPictures';

/** The settings (localStorage). */
const MODE_KEY = 'gdm.keepOnDevice';
const MAPS_KEY = 'gdm.keepMaps';
const OUTFITS_KEY = 'gdm.keepOutfits';
const OUTFIT_LIST_KEY = 'gdm.keepOutfitList';
/** The worker's store of big files (vite.config.ts `pwa()`, sw.js FILES). */
const STORE = 'gdm-files';
/** The list the build writes (vite.config.ts `pwa()`). */
const LIST = 'device-files.json';
/** The last list read, kept for when there is no signal (a store of this game's: Clear saved files lets it go too). */
const LIST_STORE = 'gdm-keep';
/** Files this size or smaller are read and their fingerprint checked before they are kept. */
const CHECK_UNDER = 2 * 1024 * 1024;
/** The gap between one file and the next (ms): the game's frames go on between. */
const GAP_MS = 150;
/** With no signal (or a worker not ready), how long before trying again (ms). */
const RETRY_MS = 30000;
/** How long to wait for the worker's answer (ms). */
const PING_MS = 3000;
/** How long a fill waits to be told which outfits are worn (main.ts tells it as the game comes up). */
const WORN_WAIT_MS = 5000;

/** Download ahead: nothing (only what is used), this map, chosen maps, everything. */
export type KeepMode = 'none' | 'map' | 'maps' | 'all';
/** Outfits kept (with This map and Chosen maps): the ones worn now, the ones ticked, all. */
export type OutfitKeep = 'worn' | 'chosen' | 'all';
/** The maps that have files of their own (see the header). */
export type KeepMap = 'island' | 'homestead';

export const KEEP_MODES: readonly (readonly [string, KeepMode])[] = [
  ['None (keep only what I use)', 'none'], ['This map', 'map'], ['Chosen maps', 'maps'], ['Everything', 'all'],
];
export const OUTFIT_KEEPS: readonly (readonly [string, OutfitKeep])[] = [
  ['Worn now', 'worn'], ['Chosen', 'chosen'], ['All', 'all'],
];
export const KEEP_MAPS: readonly (readonly [string, KeepMap])[] = [['Island', 'island'], ['Homestead', 'homestead']];
/** Every outfit in Settings, hers then his: [shown, its key] (the key is what is ticked and kept). */
export const KEEP_OUTFITS: readonly (readonly [string, string])[] = [
  ...OUTFIT_CHOICES, ...JOHN_OUTFIT_CHOICES.map(([name, key]) => [`John: ${name}`, key] as const),
];

export type KeepPhase =
  /** downloading nothing ahead (None) */
  | 'off'
  /** no worker here: the development server, a private window or an old browser */
  | 'unsupported'
  /** on, but the game is still loading, or the worker that lets the page's fetches through has not taken over yet */
  | 'waiting'
  /** looking at what is kept */
  | 'checking'
  | 'downloading'
  /** stopped by the Pause button, until Resume or the next start */
  | 'paused'
  /** no signal: carries on by itself */
  | 'offline'
  /** the phone had no more room */
  | 'full'
  /** every file chosen is on the device */
  | 'done';

/** What each choice weighs (bytes), from the list: for the labels in Settings. */
export interface KeepSizes {
  /** The files every character needs (the builder's, fabrics, outfit pictures, sounds). */
  readonly characters: number;
  readonly maps: Readonly<Record<KeepMap, number>>;
  /** Each outfit in Settings (by its key), all its folders. */
  readonly outfits: Readonly<Record<string, number>>;
  readonly everything: number;
  /** Every outfit's files together, at Max quality and compressed (Settings -> Outfit pictures). */
  readonly allOutfits: { readonly max: number; readonly compressed: number };
}

export interface KeepState {
  readonly mode: KeepMode;
  readonly maps: readonly KeepMap[];
  readonly outfitKeep: OutfitKeep;
  readonly outfitList: readonly string[];
  readonly phase: KeepPhase;
  /** What is kept of what is chosen (bytes and files); with None, of everything. */
  readonly haveBytes: number;
  readonly ofBytes: number;
  readonly haveFiles: number;
  readonly ofFiles: number;
  readonly measured: boolean;
  /** The download's speed over the last few seconds, bytes a second. */
  readonly bytesPerSecond: number;
  /** Files that came back wrong this time (tried again next start). */
  readonly skipped: number;
  readonly sizes: KeepSizes | null;
}

interface Wanted {
  /** Its path in the game ('heroines/john/albedo.ktx2'). */
  readonly path: string;
  /** Its fingerprint, as the worker keys it (a tile's is its folder's). */
  readonly hash: string;
  readonly size: number;
  /** Its key in the store, as a full address. */
  readonly key: string;
  /** False for an island tile: its fingerprint is its folder's, so only its size can be checked. */
  readonly ownHash: boolean;
  /** An outfit picture kept in its compressed form (asked of the worker, which cuts it: see the header). */
  readonly compressed?: boolean;
}

/** The list as the build writes it. */
interface DeviceList {
  /** [path, fingerprint, bytes, 1 if only used when a packed picture fails, bytes compressed (0: none; v0.2.201)] */
  readonly files: readonly [string, string, number, number, number?][];
  /** The island's height tiles, by folder: its fingerprint and each tile's [name, bytes]. */
  readonly tiles: Readonly<Record<string, { readonly h: string; readonly files: readonly [string, number][] }>>;
}

const supported = import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'caches' in window;
/** The game's own folder on the site (as the worker's SCOPE). */
const scope = (): string => new URL(import.meta.env.BASE_URL, location.href).pathname;
/** A big file's key in the store: as the worker's `keyOf`, as a full address. */
const keyOf = (path: string, hash: string): string => new URL(`${scope()}${path}?h=${hash}`, location.href).href;

// ---- The choices, kept on the phone ------------------------------------------------------------------------------------
const read = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string): void => { try { localStorage.setItem(key, value); } catch { /* this session only */ } };
const listOf = (text: string | null): string[] => (text ? text.split(',').filter(Boolean) : []);

/** Download ahead, as chosen (v0.2.199 kept 'on' for Everything and 'off' for None). */
export function keepMode(): KeepMode {
  const v = read(MODE_KEY);
  if (v === 'on') return 'all';
  return v === 'map' || v === 'maps' || v === 'all' ? v : 'none';
}
const keptMaps = (): KeepMap[] => listOf(read(MAPS_KEY)).filter((m): m is KeepMap => m === 'island' || m === 'homestead');
const outfitKeep = (): OutfitKeep => { const v = read(OUTFITS_KEY); return v === 'chosen' || v === 'all' ? v : 'worn'; };
const outfitList = (): string[] => listOf(read(OUTFIT_LIST_KEY)).filter((k) => KEEP_OUTFITS.some(([, key]) => key === k));

/** The folders an outfit's files are in: a catsuit's three styles, a look drawn over another's bake in that one's. */
function outfitFolders(key: string): string[] {
  const looks = CATSUIT_FAMILIES.includes(key) ? CATSUIT_NECKS.map(([, neck]) => outfitLook(key, neck)) : [key];
  return [...new Set(looks.map((look) => BAKED_AS[look] ?? look))];
}

let state: KeepState = {
  mode: keepMode(), maps: keptMaps(), outfitKeep: outfitKeep(), outfitList: outfitList(),
  phase: supported ? (keepMode() === 'none' ? 'off' : 'waiting') : 'unsupported',
  haveBytes: 0, ofBytes: 0, haveFiles: 0, ofFiles: 0, measured: false, bytesPerSecond: 0, skipped: 0, sizes: null,
};
const watchers = new Set<(now: KeepState) => void>();
const update = (change: Partial<KeepState>): void => {
  state = { ...state, ...change };
  for (const watcher of watchers) watcher(state);
};

/** Be told of every change (at once with how things are now). Returns the way to stop being told. */
export function watchKeep(watcher: (now: KeepState) => void): () => void {
  watchers.add(watcher);
  watcher(state);
  return () => watchers.delete(watcher);
}

// ---- What the game tells this (main.ts) -------------------------------------------------------------------------------
/** What to do when the choices change (main.ts: tell the worker which outfits to keep, `keepWornOutfits`). */
let onChange: (() => void) | null = null;
export function whenKeepChanges(then: () => void): void { onChange = then; }

/** The map being played (main.ts, as it starts): what This map keeps. */
let mapNow = 'island';
export function keepOnMap(map: string): void { mapNow = map; }

/** The outfit folders worn now (main.ts `keepWornOutfits`, as the game comes up and after every change of outfit). */
let worn: string[] = [];
let wornTold: () => void = () => {};
const wornKnown = new Promise<void>((known) => { wornTold = known; });
export function noteWornOutfits(folders: readonly string[]): void { worn = [...folders]; wornTold(); }

/**
 * The outfit folders the worker is to keep, every other outfit's being let go (main.ts `keepWornOutfits`); null: keep
 * them all (Everything, or All outfits kept).
 */
export function outfitFoldersToKeep(wornNow: readonly string[]): string[] | null {
  const mode = keepMode();
  if (mode === 'all') return null;
  if (mode === 'none') return [...wornNow];
  const kind = outfitKeep();
  if (kind === 'all') return null;
  if (kind === 'worn') return [...wornNow];
  return [...new Set([...wornNow, ...outfitList().flatMap(outfitFolders)])];
}

// ---- Changing the choices (Settings) ----------------------------------------------------------------------------------
let gameUp = false;
let userPaused = false;
let filling = false;
/** Raised to stop a fill under way (a choice changed, paused): it stops after the file it is on. */
let run = 0;
let retry = 0;

const sleep = (ms: number): Promise<void> => new Promise((done) => window.setTimeout(done, ms));

/**
 * OUTFIT PICTURES (v0.2.201): tell the running worker which form of the outfit pictures to keep; it lets go of the
 * other (an older worker does not know the message and leaves things as they are). Never while the game loads.
 */
function tellPictureForm(): void {
  if (!supported || !gameUp) return;
  navigator.serviceWorker.controller?.postMessage({ type: 'gdm-outfit-pictures', compressed: outfitPictures() === 'compressed' });
}

/** The game is up (main.ts `tellGameIsUp`, 8 s into play): keeping may begin. */
export function keepGameIsUp(): void {
  if (gameUp) return;
  gameUp = true;
  tellPictureForm();
  if (keepMode() !== 'none') void fill();
}

/** Settings -> Outfit pictures changed (core/outfitPictures.ts): the worker told, and the kept files counted again. */
export function outfitPicturesChanged(): void { tellPictureForm(); choicesChanged(); }

/** After any change of choice: stop what is under way, let go of outfits no longer wanted, and begin again. */
function choicesChanged(): void {
  run++;
  window.clearTimeout(retry);
  const mode = keepMode();
  update({ mode, maps: keptMaps(), outfitKeep: outfitKeep(), outfitList: outfitList() });
  if (!supported) { update({ phase: 'unsupported' }); return; }
  onChange?.();
  if (mode === 'none') {
    update({ phase: 'off', bytesPerSecond: 0 });
    void measure().catch(() => {});
  } else {
    // (asked to keep it: a home-screen app's store is then not cleared by the phone when it runs short of room)
    void navigator.storage?.persist?.().catch(() => false);
    userPaused = false;
    if (gameUp) void fillAfter(); else update({ phase: 'waiting' });
  }
  // (counted again once the worker has let the outfits not wanted go: it takes it a moment)
  window.setTimeout(() => { if (!filling) void measure().catch(() => {}); }, 5000);
}
/** A fill begun once the one under way (if any) has stopped after its file. */
async function fillAfter(): Promise<void> {
  while (filling) await sleep(100);
  void fill();
}

export function setKeepMode(mode: KeepMode): void { write(MODE_KEY, mode); choicesChanged(); }
export function setKeepMap(map: KeepMap, on: boolean): void {
  const maps = new Set(keptMaps());
  if (on) maps.add(map); else maps.delete(map);
  write(MAPS_KEY, [...maps].join(','));
  choicesChanged();
}
export function setOutfitKeep(kind: OutfitKeep): void { write(OUTFITS_KEY, kind); choicesChanged(); }
export function setOutfitKept(key: string, on: boolean): void {
  const keys = new Set(outfitList());
  if (on) keys.add(key); else keys.delete(key);
  write(OUTFIT_LIST_KEY, [...keys].join(','));
  choicesChanged();
}

/** Pause (until Resume or the next start) or resume the download. */
export function pauseKeeping(pause: boolean): void {
  userPaused = pause;
  if (pause) { run++; window.clearTimeout(retry); update({ phase: 'paused', bytesPerSecond: 0 }); }
  else void fillAfter();
}

/** Look again at what is kept (Settings, as it opens); not while a fill is counting it itself. */
export function refreshKept(): void {
  if (!supported) { update({ phase: 'unsupported' }); return; }
  if (!filling) void measure().catch(() => {});
}

// ---- What is wanted -------------------------------------------------------------------------------------------------
/** Which choice a file belongs to: the characters' shared files, a map's, an outfit folder's. */
type Group = { kind: 'characters' } | { kind: 'map'; map: KeepMap } | { kind: 'outfit'; folder: string } | { kind: 'other' };
function groupOf(path: string): Group {
  const outfit = /^heroines\/([^/]+)\//.exec(path);
  if (outfit) return { kind: 'outfit', folder: outfit[1] };
  if (path.startsWith('island/')) return { kind: 'map', map: 'island' };
  if (path.startsWith('homestead/')) return { kind: 'map', map: 'homestead' };
  // (bodies/: what every outfit of a body shares, v0.2.212: needed whatever she wears)
  if (/^(charb|bodies|fabrics|thumbs|audio)\//.test(path)) return { kind: 'characters' };
  return { kind: 'other' };
}

/** The list, this version's (and a copy kept for when there is no signal). */
async function readList(): Promise<DeviceList> {
  try {
    // (past the worker, past the browser's own copy: always this version's list)
    const response = await fetch(`${import.meta.env.BASE_URL}${LIST}?gdm_keep=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`the list of files did not load (${response.status})`);
    const copy = response.clone();   // (taken before the body is read below)
    void caches.open(LIST_STORE).then((store) => store.put(LIST, copy)).catch(() => {});
    return (await response.json()) as DeviceList;
  } catch (error) {
    const kept = await (await caches.open(LIST_STORE)).match(LIST);
    if (!kept) throw error;
    return (await kept.json()) as DeviceList;
  }
}

type Listed = Wanted & { readonly group: Group };

/** Every file the game can use on this device (the island's heights for the grid chosen), with what each choice weighs. */
async function allFiles(): Promise<{ files: Listed[]; sizes: KeepSizes }> {
  const list = await readList();
  const files: Listed[] = [];
  const compressed = outfitPictures() === 'compressed';
  let outfitsMax = 0, outfitsCompressed = 0;
  for (const [path, hash, size, onlyIfPackedFails, small] of list.files) {
    if (onlyIfPackedFails) continue;
    const group = groupOf(path);
    if (group.kind === 'outfit') { outfitsMax += size; outfitsCompressed += small || size; }
    // (an outfit picture in the form chosen: compressed, its smaller size and its own key, as the worker keeps it)
    if (compressed && small) files.push({ path, hash, size: small, key: `${keyOf(path, hash)}&cap=${COMPRESSED_LARGEST}`, ownHash: true, compressed: true, group });
    else files.push({ path, hash, size, key: keyOf(path, hash), ownHash: true, group });
  }
  // (the island's heights: since v0.2.212 kept once, as the 16 x 16 tiles, whichever grid Settings -> WORLD -> Island
  // grid chooses: the game cuts the others from them, tileStreamer.ts `readGridTile`)
  const folder = 'island/kauai/height16/';
  const tiles = list.tiles[folder];
  if (tiles) {
    for (const [name, size] of tiles.files) {
      files.push({ path: folder + name, hash: tiles.h, size, key: keyOf(folder + name, tiles.h), ownHash: false, group: { kind: 'map', map: 'island' } });
    }
  }
  // (what each choice weighs)
  let characters = 0, everything = 0;
  const maps: Record<KeepMap, number> = { island: 0, homestead: 0 };
  const byFolder = new Map<string, number>();
  for (const f of files) {
    everything += f.size;
    if (f.group.kind === 'characters') characters += f.size;
    else if (f.group.kind === 'map') maps[f.group.map] += f.size;
    else if (f.group.kind === 'outfit') byFolder.set(f.group.folder, (byFolder.get(f.group.folder) ?? 0) + f.size);
  }
  const outfits: Record<string, number> = {};
  for (const [, key] of KEEP_OUTFITS) outfits[key] = outfitFolders(key).reduce((sum, f) => sum + (byFolder.get(f) ?? 0), 0);
  return { files, sizes: { characters, maps, outfits, everything, allOutfits: { max: outfitsMax, compressed: outfitsCompressed } } };
}

/** The files the choices want (with None: everything, to show how much of it is kept). */
function chosen(files: readonly Listed[]): Wanted[] {
  const mode = keepMode();
  if (mode === 'none' || mode === 'all') return [...files];
  const maps = new Set<string>(mode === 'map' ? [mapNow] : keptMaps());
  const outfitsKept = outfitFoldersToKeep(worn);
  const folders = outfitsKept ? new Set(outfitsKept) : null;
  return files.filter((f) => {
    switch (f.group.kind) {
      case 'characters': case 'other': return true;
      case 'map': return maps.has(f.group.map);
      case 'outfit': return !folders || folders.has(f.group.folder);
    }
  });
}

/** Count what is kept of what is chosen, and give back what is not (smallest first). */
async function measure(): Promise<Wanted[]> {
  const { files, sizes } = await allFiles();
  const wanted = chosen(files);
  const store = await caches.open(STORE);
  const kept = new Set((await store.keys()).map((request) => request.url));
  let haveBytes = 0, haveFiles = 0, ofBytes = 0;
  const missing: Wanted[] = [];
  for (const file of wanted) {
    ofBytes += file.size;
    if (kept.has(file.key)) { haveBytes += file.size; haveFiles++; } else missing.push(file);
  }
  update({ haveBytes, haveFiles, ofBytes, ofFiles: wanted.length, measured: true, sizes });
  if (keepMode() !== 'none' && !filling && missing.length === 0 && state.phase !== 'paused') update({ phase: 'done' });
  return missing.sort((a, b) => a.size - b.size);
}

// ---- Keeping ----------------------------------------------------------------------------------------------------------
/**
 * Whether the running worker lets the page's own fetches through (one older than v0.2.199 does not answer) and cuts
 * outfit pictures to their compressed form (one older than v0.2.201 does not say 'small').
 */
function workerLetsThrough(): Promise<boolean> {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return Promise.resolve(false);
  return new Promise((answer) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => answer(false), PING_MS);
    channel.port1.onmessage = (event: MessageEvent<{ keep?: number; small?: number }>) => { window.clearTimeout(timer); answer(!!event.data?.keep && !!event.data?.small); };
    worker.postMessage({ type: 'gdm-keep-ping' }, [channel.port2]);
  });
}

/** A file that came back but is not the one wanted (an old copy on the way, a page not found): skipped this time. */
class WrongFile extends Error {}

const hex16 = async (bytes: ArrayBuffer): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);

/** Fetch one file and keep it under the worker's key (see the header, step 3). */
async function keepOne(store: Cache, file: Wanted): Promise<void> {
  // A COMPRESSED OUTFIT PICTURE: asked of the worker, which fetches the start of the file, cuts it and keeps it (only if
  // it comes out the size the build worked out: the right version's)
  if (file.compressed) {
    const response = await fetch(`${import.meta.env.BASE_URL}${file.path}?gdm_cap=${COMPRESSED_LARGEST}`);
    if (!response.ok) throw new WrongFile(`${file.path} (compressed): ${response.status}`);
    const body = await response.arrayBuffer();
    if (body.byteLength !== file.size) throw new WrongFile(`${file.path} (compressed): ${body.byteLength} bytes, not ${file.size}`);
    return;
  }
  // (`gdm_keep` makes the address its own, so no copy kept on the way for the plain address can answer for it)
  const response = await fetch(`${import.meta.env.BASE_URL}${file.path}?gdm_keep=${file.hash}`, { cache: 'no-store' });
  if (response.status !== 200) throw new WrongFile(`${file.path}: ${response.status}`);
  // (kept without the sizes the network sent: the body kept is the unpacked one)
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  if (file.ownHash && file.size <= CHECK_UNDER) {
    const body = await response.arrayBuffer();
    if ((await hex16(body)) !== file.hash) throw new WrongFile(`${file.path}: not this version's contents`);
    await store.put(file.key, new Response(body, { status: 200, headers }));
    return;
  }
  // (a big one: its size checked where the network says it, then poured straight into the store)
  const length = Number(response.headers.get('content-length'));
  if (!response.headers.get('content-encoding') && length > 0 && length !== file.size) {
    void response.body?.cancel();
    throw new WrongFile(`${file.path}: ${length} bytes, not ${file.size}`);
  }
  await store.put(file.key, response);
}

/** Keep every chosen file not kept yet, one at a time (see the header, step 4). */
async function fill(): Promise<void> {
  if (filling || !supported || keepMode() === 'none' || userPaused || !gameUp) return;
  filling = true;
  const mine = ++run;
  const stillMine = (): boolean => mine === run && keepMode() !== 'none' && !userPaused;
  const tryAgainLater = (): void => { window.clearTimeout(retry); retry = window.setTimeout(() => void fill(), RETRY_MS); };
  try {
    update({ phase: 'waiting' });
    // (a worker that lets the page's fetches through; the new one takes over a few seconds after the game is up)
    if (!(await workerLetsThrough())) { if (stillMine()) tryAgainLater(); return; }
    // (which outfits are worn: main.ts says as the game comes up)
    await Promise.race([wornKnown, sleep(WORN_WAIT_MS)]);
    if (!stillMine()) return;
    update({ phase: 'checking', skipped: 0 });
    const missing = await measure();
    if (!stillMine()) return;
    if (missing.length === 0) { update({ phase: 'done', bytesPerSecond: 0 }); return; }
    update({ phase: 'downloading' });
    const store = await caches.open(STORE);
    // (the speed over the last few files)
    const recent: { at: number; bytes: number }[] = [];
    let skipped = 0;
    for (const file of missing) {
      if (!stillMine()) return;
      try {
        await keepOne(store, file);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'QuotaExceededError') { update({ phase: 'full', bytesPerSecond: 0 }); return; }
        if (error instanceof WrongFile) { console.warn(`[keep on device] skipped ${String(error.message)}`); skipped++; update({ skipped }); continue; }
        // (no signal, or the connection dropped: carries on by itself)
        console.warn(`[keep on device] paused: ${String(error)}`);
        update({ phase: 'offline', bytesPerSecond: 0 });
        tryAgainLater();
        return;
      }
      const now = performance.now();
      recent.push({ at: now, bytes: file.size });
      while (recent.length > 1 && now - recent[0].at > 4000) recent.shift();
      const seconds = (now - recent[0].at) / 1000;
      update({
        haveBytes: state.haveBytes + file.size, haveFiles: state.haveFiles + 1,
        bytesPerSecond: seconds > 0.5 ? recent.slice(1).reduce((sum, r) => sum + r.bytes, 0) / seconds : state.bytesPerSecond,
      });
      await sleep(GAP_MS);
    }
    // (all done; anything skipped is tried again at the next start)
    if (skipped) await measure();
    update({ phase: 'done', bytesPerSecond: 0 });
  } catch (error) {
    // (the list did not load, or the store could not be opened: tried again later)
    console.warn(`[keep on device] could not go on: ${String(error)}`);
    if (stillMine()) { update({ phase: 'offline', bytesPerSecond: 0 }); tryAgainLater(); }
  } finally {
    filling = false;
  }
}

// (the new worker taking over is the moment a waiting fill can begin: no need to wait out its 30 s)
if (supported) navigator.serviceWorker.addEventListener('controllerchange', () => { tellPictureForm(); if (gameUp && keepMode() !== 'none' && !userPaused) void fill(); });

// ---- What Settings shows ----------------------------------------------------------------------------------------------
/** Megabytes, as Settings shows them. */
export const mb = (bytes: number): string => `${(bytes / 1048576).toFixed(bytes < 10 * 1048576 ? 1 : 0)} MB`;

/** The line Settings shows for how things stand. */
export function keepLine(s: KeepState): string {
  // (how much is kept, once it has been counted: "152 MB of 741 MB (20%)")
  const kept = s.measured ? `${mb(s.haveBytes)} of ${mb(s.ofBytes)}${s.ofBytes ? ` (${Math.floor((s.haveBytes / s.ofBytes) * 100)}%)` : ''}` : '';
  switch (s.phase) {
    case 'unsupported': return 'Only in the published game, opened in Safari or from the Home Screen (not in a private window).';
    case 'off': return `${kept ? `On this phone now: ${kept} of everything. ` : ''}Only what is used is kept, and outfits not worn are let go.`;
    case 'waiting': return `${kept ? `On this phone: ${kept}. ` : ''}Starts once the game is up and its newest version has taken over…`;
    case 'checking': return 'Checking what is on this phone…';
    case 'downloading': return `Downloading: ${kept}${s.bytesPerSecond > 0 ? ` · ${(s.bytesPerSecond / 1048576).toFixed(1)} MB/s` : ''} · ${s.haveFiles} of ${s.ofFiles} files`;
    case 'paused': return `Paused${kept ? ` at ${kept}` : ''}. Carries on with Resume or the next time the game starts.`;
    case 'offline': return `Waiting for a connection${kept ? ` at ${kept}` : ''}: carries on by itself.`;
    case 'full': return `Stopped${kept ? ` at ${kept}` : ''}: this phone has no more room for the game. Free up space on the phone, then Resume.`;
    case 'done': return `✓ ${s.mode === 'all' ? 'Everything is' : 'All you chose is'} on this phone: ${mb(s.ofBytes)}${s.skipped ? ` (${s.skipped} files to try again next start)` : ''}. After each update, only the files that changed download again.`;
  }
}
