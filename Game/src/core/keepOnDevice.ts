// =====================================================================================================================
// keepOnDevice.ts -- KEEP EVERYTHING ON THIS DEVICE: every file the game can use downloaded ahead, and kept up to date.
//
// Joshua, 2026-12-10: "how about adding in settings to download all the resources if not added already like
// PocketForge and then it can read locally and only update the files/models that changed?"; then "setup the download
// option and save to device and it loads from local first if no changes. If there is a change to any of the already
// downloaded files, it will automatically clear those files and redownload only the new ones."
//
// WHAT WAS THERE ALREADY (the offline copy, vite.config.ts `pwa()`, sw.js):
//   - LOCAL FIRST: every big file (outfits, the builder's files, the island, sounds) is kept in the worker's store
//     `gdm-files` the first time the game asks for it, and after that it comes from the phone.
//   - ONLY WHAT CHANGED: each one is kept under its path AND a fingerprint of its contents (`?h=`). A new version's
//     worker, as it takes over, lets go of every kept file whose fingerprint is no longer the current one: those are
//     the files that changed, and nothing else is touched.
// WHAT THIS ADDS: the files the game has not asked for yet are fetched AHEAD, one at a time, once the game is up, and
// after each update the changed ones (let go of by the new worker) are fetched again by themselves. So with it on,
// every outfit, hairstyle and map is on the phone before it is first used. And outfits not worn are no longer let go
// (main.ts `keepWornOutfits`, Joshua's ask of 2026-11-22, applies only with this off).
//
// HOW (as the Character Builder keeps her room, Char_B/src/pwa/onDevice.ts "save ahead"):
//   1. The build writes device-files.json: every big file, its fingerprint (the same one the worker keys it by) and
//      its size; the island's height tiles by folder (one fingerprint a folder, as the worker keys them).
//   2. The page reads it (always this version's: asked past the worker), keeps out the outfit pictures used only when a
//      packed one fails (marked by the build: about 80 MB a phone never reads) and the island grids not chosen, and
//      looks in `gdm-files` for each one's key.
//   3. Each one missing is fetched by the page, straight from the network (`?gdm_keep`, which the worker lets through
//      untouched), and put in `gdm-files` under the worker's own key. The browser pours a big file straight into the
//      store: no script reads its bytes. A small one (under 2 MB) is read and its fingerprint checked first, so a
//      file still the old version somewhere on the way is never kept as the new one.
//   4. One file at a time, a short gap between, smallest first; only once the game is up (never while it loads). No
//      signal: it waits and carries on by itself. The phone out of room: it stops and says so.
// A WORKER OLDER THAN THIS (v0.2.198 and before) would answer the page's fetches from its store: the page asks the
// running worker first ('gdm-keep-ping') and waits for one that answers (the new one takes over a few seconds after the
// game is up).
// Only in the published game: while developing there is no worker and no store.
// =====================================================================================================================
import { SETTING_KEYS, asIslandGrid } from '../heroine/heroineSettings';

/** The setting: 'on' keeps everything; anything else (the default) keeps what is used, as before. */
const SETTING = 'gdm.keepOnDevice';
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

export type KeepPhase =
  /** keeping only what is used (the default) */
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
  /** every file is on the device */
  | 'done';

export interface KeepState {
  readonly on: boolean;
  readonly phase: KeepPhase;
  /** What is kept of everything the game can use (bytes and files), once measured. */
  readonly haveBytes: number;
  readonly ofBytes: number;
  readonly haveFiles: number;
  readonly ofFiles: number;
  readonly measured: boolean;
  /** The download's speed over the last few seconds, bytes a second. */
  readonly bytesPerSecond: number;
  /** Files that came back wrong this time (tried again next start). */
  readonly skipped: number;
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
}

/** The list as the build writes it. */
interface DeviceList {
  /** [path, fingerprint, bytes, 1 if only used when a packed picture fails] */
  readonly files: readonly [string, string, number, number][];
  /** The island's height tiles, by folder: its fingerprint and each tile's [name, bytes]. */
  readonly tiles: Readonly<Record<string, { readonly h: string; readonly files: readonly [string, number][] }>>;
}

const supported = import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'caches' in window;
/** The game's own folder on the site (as the worker's SCOPE). */
const scope = (): string => new URL(import.meta.env.BASE_URL, location.href).pathname;
/** A big file's key in the store: as the worker's `keyOf`, as a full address. */
const keyOf = (path: string, hash: string): string => new URL(`${scope()}${path}?h=${hash}`, location.href).href;

export function keepingEverything(): boolean {
  try { return localStorage.getItem(SETTING) === 'on'; } catch { return false; }
}

let state: KeepState = {
  on: keepingEverything(), phase: supported ? (keepingEverything() ? 'waiting' : 'off') : 'unsupported',
  haveBytes: 0, ofBytes: 0, haveFiles: 0, ofFiles: 0, measured: false, bytesPerSecond: 0, skipped: 0,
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

/** What to do when keeping everything is turned off (main.ts: let go of the outfits not worn, as before). */
let onTurnedOff: (() => void) | null = null;
export function whenKeepingStops(then: () => void): void { onTurnedOff = then; }

let gameUp = false;
let userPaused = false;
let filling = false;
/** Raised to stop a fill under way (turned off, paused): it stops after the file it is on. */
let run = 0;
let retry = 0;

/** The game is up (main.ts `tellGameIsUp`, 8 s into play): keeping may begin. */
export function keepGameIsUp(): void {
  if (gameUp) return;
  gameUp = true;
  if (keepingEverything()) void fill();
}

/** Turn keeping everything on or off (Settings). */
export function setKeepEverything(on: boolean): void {
  try { localStorage.setItem(SETTING, on ? 'on' : 'off'); } catch { /* not remembered: this session only */ }
  update({ on });
  if (!supported) { update({ phase: 'unsupported' }); return; }
  if (on) {
    // (asked to keep it: a home-screen app's store is then not cleared by the phone when it runs short of room)
    void navigator.storage?.persist?.().catch(() => false);
    userPaused = false;
    if (gameUp) void fill(); else update({ phase: 'waiting' });
  } else {
    run++;
    window.clearTimeout(retry);
    update({ phase: 'off' });
    onTurnedOff?.();
    // (counted again once the worker has let the outfits not worn go: it takes it a moment)
    window.setTimeout(() => { if (!keepingEverything()) void measure().catch(() => {}); }, 5000);
  }
}

/** Pause (until Resume or the next start) or resume the download. */
export function pauseKeeping(pause: boolean): void {
  userPaused = pause;
  if (pause) { run++; window.clearTimeout(retry); update({ phase: 'paused' }); }
  else void fill();
}

/** Look again at what is kept (Settings, as it opens); not while a fill is counting it itself. */
export function refreshKept(): void {
  if (!supported) { update({ phase: 'unsupported' }); return; }
  if (!filling) void measure().catch(() => {});
}

/** Everything the game can use on this device, as it is set up now (see the header, step 2). */
async function wantedFiles(): Promise<Wanted[]> {
  // (past the worker, past the browser's own copy: always this version's list. A copy is kept in a store of its own,
  //  so with no signal what is kept can still be counted: all of it there, nothing to wait for)
  let list: DeviceList;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}${LIST}?gdm_keep=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`the list of files did not load (${response.status})`);
    const copy = response.clone();   // (taken before the body is read below)
    void caches.open(LIST_STORE).then((store) => store.put(LIST, copy)).catch(() => {});
    list = (await response.json()) as DeviceList;
  } catch (error) {
    const kept = await (await caches.open(LIST_STORE)).match(LIST);
    if (!kept) throw error;
    list = (await kept.json()) as DeviceList;
  }
  const wanted: Wanted[] = [];
  for (const [path, hash, size, onlyIfPackedFails] of list.files) {
    if (onlyIfPackedFails) continue;
    wanted.push({ path, hash, size, key: keyOf(path, hash), ownHash: true });
  }
  // (the island's heights for the grid chosen in Settings -> WORLD -> Island grid; 8 x 8 is the folder with no number)
  let grid = 16;
  try { grid = asIslandGrid(localStorage.getItem(SETTING_KEYS.islandGrid)) ?? 16; } catch { /* the default */ }
  const folder = `island/kauai/height${grid === 8 ? '' : grid}/`;
  const tiles = list.tiles[folder];
  if (tiles) for (const [name, size] of tiles.files) wanted.push({ path: folder + name, hash: tiles.h, size, key: keyOf(folder + name, tiles.h), ownHash: false });
  return wanted;
}

/** Count what is kept, and give back what is not (smallest first). */
async function measure(): Promise<Wanted[]> {
  const wanted = await wantedFiles();
  const store = await caches.open(STORE);
  const kept = new Set((await store.keys()).map((request) => request.url));
  let haveBytes = 0, haveFiles = 0, ofBytes = 0;
  const missing: Wanted[] = [];
  for (const file of wanted) {
    ofBytes += file.size;
    if (kept.has(file.key)) { haveBytes += file.size; haveFiles++; } else missing.push(file);
  }
  update({ haveBytes, haveFiles, ofBytes, ofFiles: wanted.length, measured: true });
  if (state.on && !filling && missing.length === 0) update({ phase: 'done' });
  return missing.sort((a, b) => a.size - b.size);
}

/** Whether the running worker lets the page's own fetches through (one older than v0.2.199 does not answer). */
function workerLetsThrough(): Promise<boolean> {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return Promise.resolve(false);
  return new Promise((answer) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => answer(false), PING_MS);
    channel.port1.onmessage = (event: MessageEvent<{ keep?: number }>) => { window.clearTimeout(timer); answer(!!event.data?.keep); };
    worker.postMessage({ type: 'gdm-keep-ping' }, [channel.port2]);
  });
}

/** A file that came back but is not the one wanted (an old copy on the way, a page not found): skipped this time. */
class WrongFile extends Error {}

const hex16 = async (bytes: ArrayBuffer): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);

/** Fetch one file and keep it under the worker's key (see the header, step 3). */
async function keepOne(store: Cache, file: Wanted): Promise<void> {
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

const sleep = (ms: number): Promise<void> => new Promise((done) => window.setTimeout(done, ms));

/** Keep every file not kept yet, one at a time (see the header, step 4). */
async function fill(): Promise<void> {
  if (filling || !supported || !keepingEverything() || userPaused || !gameUp) return;
  filling = true;
  const mine = ++run;
  const stillMine = (): boolean => mine === run && keepingEverything() && !userPaused;
  const tryAgainLater = (): void => { window.clearTimeout(retry); retry = window.setTimeout(() => void fill(), RETRY_MS); };
  try {
    update({ phase: 'waiting' });
    // (a worker that lets the page's fetches through; the new one takes over a few seconds after the game is up)
    if (!(await workerLetsThrough())) { if (stillMine()) tryAgainLater(); return; }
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
    update({ phase: skipped ? 'checking' : 'done', bytesPerSecond: 0 });
    if (skipped) { await measure(); update({ phase: 'done' }); }
  } catch (error) {
    // (the list did not load, or the store could not be opened: tried again later)
    console.warn(`[keep on device] could not go on: ${String(error)}`);
    if (stillMine()) { update({ phase: 'offline', bytesPerSecond: 0 }); tryAgainLater(); }
  } finally {
    filling = false;
  }
}

// (the new worker taking over is the moment a waiting fill can begin: no need to wait out its 30 s)
if (supported) navigator.serviceWorker.addEventListener('controllerchange', () => { if (gameUp && keepingEverything() && !userPaused) void fill(); });

/** Megabytes, as Settings shows them. */
const mb = (bytes: number): string => `${(bytes / 1048576).toFixed(bytes < 10 * 1048576 ? 1 : 0)} MB`;

/** The line Settings shows for how things stand. */
export function keepLine(s: KeepState): string {
  // (how much is kept, once it has been counted: "152 MB of 741 MB (20%)")
  const kept = s.measured ? `${mb(s.haveBytes)} of ${mb(s.ofBytes)}${s.ofBytes ? ` (${Math.floor((s.haveBytes / s.ofBytes) * 100)}%)` : ''}` : '';
  switch (s.phase) {
    case 'unsupported': return 'Only in the published game, opened in Safari or from the Home Screen (not in a private window).';
    case 'off': return `${kept ? `On this phone now: ${kept}. ` : ''}Everything else downloads the first time it is used, and outfits not worn are let go.`;
    case 'waiting': return `${kept ? `On this phone: ${kept}. ` : ''}Starts once the game is up and its newest version has taken over…`;
    case 'checking': return 'Checking what is on this phone…';
    case 'downloading': return `Downloading: ${kept}${s.bytesPerSecond > 0 ? ` · ${(s.bytesPerSecond / 1048576).toFixed(1)} MB/s` : ''} · ${s.haveFiles} of ${s.ofFiles} files`;
    case 'paused': return `Paused${kept ? ` at ${kept}` : ''}. Carries on with Resume or the next time the game starts.`;
    case 'offline': return `Waiting for a connection${kept ? ` at ${kept}` : ''}: carries on by itself.`;
    case 'full': return `Stopped${kept ? ` at ${kept}` : ''}: this phone has no more room for the game. Free up space on the phone, then Resume.`;
    case 'done': return `✓ Everything is on this phone: ${mb(s.ofBytes)}${s.skipped ? ` (${s.skipped} files to try again next start)` : ''}. After each update, only the files that changed download again.`;
  }
}
