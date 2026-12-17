// Galaxy Defenders: Motherlands -- the game's build.
//
// Two folders sit side by side in this repo:
//   Game/    everything we build (this project)
//   Char_B/  a copy of the Custom Character Builder System, never edited by hand
//
// The game reads the builder's code through the "@charb" alias (-> ../Char_B/src), and both use ONE copy of
// three.js (the game's), so a mesh made by the builder's code is the same kind of object the game draws.
//
// THE BUILDER'S MODELS AND PICTURES are not copied into Game/ by hand either. The `charb()` plugin below:
//   * in `npm run dev`, serves ../Char_B/public under the fixed address `charb/` (charb/models/..., charb/paint/...);
//   * in `npm run build`, copies ONLY the files named in `charb-files.json` (the ones the heroine really loads)
//     into dist/charb/, and not the builder's whole 104 MB public folder;
//   * points the builder's one asset loader (Char_B/src/assets/assets.ts) at `charb/` instead of the page's root.
import { defineConfig, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, sep } from 'node:path';
// (the outfit pictures cut down to 1024: the build works out each file's part, the worker cuts it; one function for both)
import { COMPRESSED_LARGEST, ktx2PartFor, trimKtx2 } from './src/core/ktx2Trim';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** The builder's public folder (its models, textures and painted-garment pictures). */
const CHARB_PUBLIC = here('../Char_B/public');
/** The builder's source folder, as Vite names files in it (forward slashes). */
const CHARB_SRC = here('../Char_B/src').split(sep).join('/');
/** The address the builder's files are served under, next to the game's page. */
const CHARB_URL = 'charb/';

/**
 * THE FILES THE HEROINE LOADS, relative to Char_B/public (charb-files.json). Only these go into the built game.
 * If the builder is re-copied and starts asking for a file that is not listed, the dev server says so in its
 * terminal (see `configureServer`), and http://localhost:<port>/__charb-requested lists everything asked for so far.
 */
const CHARB_FILES: string[] = JSON.parse(readFileSync(here('./charb-files.json'), 'utf8')).files;

/** The content type a browser expects for each kind of file the builder serves. */
const TYPES: Record<string, string> = {
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ktx2': 'image/ktx2',
  '.json': 'application/json', '.wasm': 'application/wasm', '.js': 'text/javascript',
};
const typeOf = (file: string): string => TYPES[file.slice(file.lastIndexOf('.')).toLowerCase()] ?? 'application/octet-stream';

/**
 * A short fingerprint of each listed file's contents, and its size. The builder's loader adds the fingerprint to
 * the file's address (`?r=1a2b3c4d`), so a phone that kept an old copy of a model fetches the new one after an
 * update, and keeps what did not change. Only worked out for a real build: the dev server always serves fresh files.
 */
function fingerprints(): { rev: Record<string, string>; size: Record<string, number> } {
  const rev: Record<string, string> = {}, size: Record<string, number> = {};
  for (const file of CHARB_FILES) {
    const full = join(CHARB_PUBLIC, file);
    if (!existsSync(full)) continue;
    rev[file] = createHash('sha1').update(readFileSync(full)).digest('hex').slice(0, 8);
    size[file] = statSync(full).size;
  }
  return { rev, size };
}

function charb(): Plugin {
  let outDir = here('./dist');
  let building = false;
  return {
    name: 'galaxy-defenders-charb',
    // (before Vite's own handling of `import.meta.env`, so the text we look for is still as the builder wrote it)
    enforce: 'pre',

    config(_config, env) {
      building = env.command === 'build';
      const { rev, size } = building ? fingerprints() : { rev: {}, size: {} };
      const version = (JSON.parse(readFileSync(here('../Char_B/package.json'), 'utf8')) as { version: string }).version;
      return {
        // The constants the builder's own build writes into its code (Char_B/src/env.d.ts says what each is).
        define: {
          __APP_VERSION__: JSON.stringify(version),
          __BUILD_COMMIT__: JSON.stringify('in-game'),
          __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
          __RELAY_URL__: JSON.stringify(''),
          __PUBLIC_REV__: JSON.stringify(rev),
          __PUBLIC_SIZE__: JSON.stringify(size),
        },
      };
    },

    configResolved(config) { outDir = normalize(join(config.root, config.build.outDir)); },

    /**
     * The builder's loader builds every address from the page's base (`import.meta.env.BASE_URL`), which in its own
     * site is where its public folder sits. Here its files sit one folder down, in `charb/`, so that one read is
     * changed as the file goes by (the file on disk is never touched). If a re-copied builder no longer reads the
     * base there, the build stops with a message, not with a heroine whose files are quietly missing.
     */
    transform(code, id) {
      const file = id.split('?')[0].split(sep).join('/');
      if (!file.startsWith(CHARB_SRC + '/')) return null;
      if (!code.includes('import.meta.env.BASE_URL')) {
        if (file.endsWith('/assets/assets.ts')) this.error('Char_B/src/assets/assets.ts no longer reads import.meta.env.BASE_URL: the charb() plugin in Game/vite.config.ts must be updated so the builder still finds its files under charb/.');
        return null;
      }
      return { code: code.replaceAll('import.meta.env.BASE_URL', `(import.meta.env.BASE_URL + ${JSON.stringify(CHARB_URL)})`), map: null };
    },

    /** `npm run dev`: charb/<file> is read straight out of ../Char_B/public. */
    configureServer(server) {
      const asked = new Set<string>();
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0];
        if (url === '/__charb-requested') {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ files: [...asked].sort(), notListed: [...asked].filter((f) => !CHARB_FILES.includes(f)).sort() }, null, 2));
          return;
        }
        if (!url.startsWith('/' + CHARB_URL)) { next(); return; }
        const file = decodeURIComponent(url.slice(CHARB_URL.length + 1));
        const full = normalize(join(CHARB_PUBLIC, file));
        // (never out of the builder's public folder, whatever the address says)
        if (!full.startsWith(CHARB_PUBLIC + sep) || !existsSync(full) || !statSync(full).isFile()) { res.statusCode = 404; res.end(`not in Char_B/public: ${file}`); return; }
        if (!asked.has(file)) {
          asked.add(file);
          if (!CHARB_FILES.includes(file)) server.config.logger.warn(`[charb] "${file}" was asked for but is not in Game/charb-files.json: add it, or the built game will not have it.`);
        }
        res.setHeader('Content-Type', typeOf(full));
        res.setHeader('Content-Length', String(statSync(full).size));
        res.setHeader('Cache-Control', 'no-cache');
        createReadStream(full).pipe(res);
      });
    },

    /** `npm run build`: the listed files are copied into dist/charb/, and a missing one stops the build. */
    closeBundle() {
      if (!building) return;
      let bytes = 0;
      for (const file of CHARB_FILES) {
        const from = join(CHARB_PUBLIC, file), to = join(outDir, CHARB_URL, file);
        if (!existsSync(from)) throw new Error(`[charb] Game/charb-files.json names "${file}", which is not in Char_B/public.`);
        mkdirSync(dirname(to), { recursive: true });
        copyFileSync(from, to);
        bytes += statSync(from).size;
      }
      console.log(`[charb] copied ${CHARB_FILES.length} of the builder's files into dist/${CHARB_URL} (${(bytes / 1048576).toFixed(1)} MB)`);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// THE GAME AS AN APP (a PWA; Joshua, 2026-11-16: "save it as an app ... almost everything already held locally").
//
// After the build, this writes dist/sw.js: a small "service worker", a script the browser keeps running beside the
// page, which answers the page's requests for files from a store ON THE DEVICE instead of the network.
//
// Two stores:
//   gdm-app-<fingerprint>   the game's own pages, code and small files (about 4.4 MB). Fetched and kept as a new
//                           version installs. The page itself (index.html) is asked from the network first, so a new
//                           version shows the next time the app is opened online; with no signal the stored page is
//                           used and the game still starts.
//   gdm-files               the BIG files: her outfits (heroines/, fabrics/, thumbs/), the Character Builder's files
//                           (charb/: her body, skin, hair) and the island (island/). Kept the first time each is asked
//                           for, ONE ENTRY PER FILE AND ITS CONTENTS: the build writes a fingerprint of every one of
//                           them into sw.js (`HASHES`), and a stored copy is used only while its fingerprint is the
//                           current one. So a push that changes one outfit's pictures re-downloads only those pictures;
//                           every other file on the phone stays (Joshua, 2026-11-21: "when a new push goes out, I think
//                           it should probably only update the files that changed"). Before, the whole outfit store
//                           (or builder, or island store) was thrown away whenever any one of its files changed.
//                           OUTFITS: ONLY THE ONES WORN NOW ARE KEPT (v0.2.143; Joshua, 2026-11-22): the game tells the
//                           worker which outfit folders are worn ('gdm-keep-outfits': her outfit and John's, a few
//                           seconds into play and after every change of outfit), and every other outfit's files are
//                           let go; wearing one again fetches it again.
//
// A NEW VERSION'S INSTALL WAITS FOR THE GAME (Joshua, 2026-11-21: after v0.2.137 it crashed three times in a row near
// the end of loading, then ran). Safari itself checks for a new sw.js every time the app is opened, so a new version's
// install ALWAYS started while the game was loading. Now it WAITS until the page says the game is up ('gdm-up',
// main.ts; or 90 s at most), then, one file at a time:
//   - the game's own files: a file under assets/ whose name has not changed IS the same file (its name carries a
//     fingerprint of its contents): copied from the old store; only new names and the few files that keep their names
//     (the page, the icons, the dome model) are fetched, past the browser's own cache;
//   - the big files kept by an older version (the old gdm-looks-/gdm-charb-/gdm-island- stores, before v0.2.139): each
//     is checked against its fingerprint ONCE (SHA-256, in the worker) and kept in gdm-files if it is the same, so
//     nothing that did not change is downloaded again.
// Taking over, it deletes the old stores and any gdm-files entry whose contents are no longer the current ones.
// (The stores are on the phone's storage, not in its memory: an old and a new copy never add up in the game's memory.)
// ---------------------------------------------------------------------------------------------------------------------
function pwa(): Plugin {
  /** Every file under `dir`, as paths relative to it with forward slashes. */
  const walk = (dir: string, prefix = ''): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(join(dir, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`]);
  return {
    name: 'gdm-pwa',
    apply: 'build',
    enforce: 'post', // after charb() has copied the builder's files into dist/charb/
    closeBundle() {
      const dist = here('./dist');
      if (!existsSync(dist)) return;
      // THE BAKE'S OWN PICTURES STAY OFF THE SITE (v0.2.212; Joshua, 2026-12-17: "what is eating up all that file size
      // and can we compress and consolidate when possible?"). An outfit that shares its body's files (look.json
      // `bodyFiles`, scripts/share_body_files.py) and has its pictures packed (`packed`) keeps two WebP pictures in its
      // folder that the game never reads: its full colour (albedo.webp, 4096: the game reads the packed albedo.ktx2, and
      // if that fails albedo-small.webp) and its own relief (normal.webp: the game reads her body's). The scripts read
      // them (share_body_files.py, make_tone_mask.py, make_palette_mask.py, the clothing library and the TOTL export),
      // so they stay in the repo, and are taken out of the built site here: about 70 MB.
      let leftOut = 0;
      for (const f of walk(dist).filter((f) => /^heroines\/[^/]+\/look\.json$/.test(f))) {
        const folder = f.slice(0, -'look.json'.length);
        const look = JSON.parse(readFileSync(join(dist, f), 'utf8')) as { files?: Record<string, string | null>; packed?: Record<string, string>; bodyFiles?: unknown };
        if (!look.packed || !look.bodyFiles) continue;
        for (const name of [look.files?.albedo, look.files?.normal]) {
          const path = name ? join(dist, folder + name) : '';
          if (path && existsSync(path)) { leftOut += statSync(path).size; rmSync(path); }
        }
      }
      if (leftOut) console.log(`[pwa] left the bake's own WebP pictures off the site: ${(leftOut / 1048576).toFixed(1)} MB`);
      const files = walk(dist).filter((f) => f !== 'sw.js');
      /** A fingerprint of one file's contents (the first 16 hex digits of its SHA-256: the worker works out the same). */
      const hashOf = (f: string) => createHash('sha256').update(readFileSync(join(dist, f))).digest('hex').slice(0, 16);
      const fingerprint = (list: string[]) => {
        const hash = createHash('sha256');
        for (const f of [...list].sort()) hash.update(f).update(readFileSync(join(dist, f)));
        return hash.digest('hex').slice(0, 12);
      };
      // (the test and bake pages are not kept at all)
      const LAB_PAGES = ['armor-lab.html', 'bake.html', 'flora-lab.html', 'heroine-lab.html', 'pose-lab.html', 'vitals-lab.html'];
      // THE BIG FILES, kept as they are first used, each by its own fingerprint: her outfits, fabrics and their pictures
      // in Settings (about 135 small ones), the builder's files, the island's tiles, the sounds (audio/: her breathing),
      // the Homestead Lab's material pictures (homestead/: only fetched on its map)
      const isBig = (f: string) => /^(heroines|bodies|fabrics|thumbs|charb|island|audio|homestead)\//.test(f);
      const app = files.filter((f) => !isBig(f) && !LAB_PAGES.includes(f));
      const big = files.filter(isBig);
      const hashes: Record<string, string> = {};
      // THE ISLAND'S HEIGHT TILES ARE FINGERPRINTED BY FOLDER (v0.2.166): with the 32 x 32 and 64 x 64 grids there are
      // about 5,600 of them, and a line each made sw.js about 360 KB, which the phone fetches on every open. They are
      // the real island's heights, cut up, and never change: one fingerprint for each folder's whole contents does.
      const tileFolder = (f: string) => /^island\/kauai\/height\d*\//.exec(f)?.[0];
      for (const f of big) if (!tileFolder(f)) hashes[f] = hashOf(f);
      for (const folder of new Set(big.map(tileFolder).filter((f): f is string => !!f))) hashes[folder] = fingerprint(big.filter((f) => f.startsWith(folder)));
      // THE LIST FOR "KEEP EVERYTHING ON THIS DEVICE" (v0.2.199; Joshua, 2026-12-10: "setup the download option and save
      // to device and it loads from local first if no changes. If there is a change to any of the already downloaded
      // files, it will automatically clear those files and redownload only the new ones"; core/keepOnDevice.ts): every
      // big file with its fingerprint (the SAME one the worker keys it by) and its size, so the page can fetch, one at a
      // time, each one not on the device yet, straight into the worker's store under the worker's own key. Outfit
      // pictures used only when a packed one fails (a look's WebP copies beside its .ktx2 ones, look.json `packed`) are
      // MARKED (1), so a phone does not keep them: about 80 MB it never reads. The island's height tiles by folder (one
      // fingerprint each, as the worker keys them), with the name and size of each: the page keeps only the grid chosen.
      // Written AFTER the list of app files was taken, so it is never kept at install: the page asks for it past the
      // worker each time (?gdm_keep), so it is always this version's.
      const sizeOf = (f: string) => statSync(join(dist, f)).size;
      const fallback = new Set<string>();
      for (const f of big.filter((f) => /^heroines\/[^/]+\/look\.json$/.test(f))) {
        const folder = f.slice(0, -'look.json'.length);
        const look = JSON.parse(readFileSync(join(dist, f), 'utf8')) as { files?: Record<string, string | null>; packed?: Record<string, string> };
        const packed = look.packed ?? {};
        for (const kind of ['albedo', 'normal', 'surface']) { const file = look.files?.[kind]; if (packed[kind] && file) fallback.add(folder + file); }
        if (packed.skinHeight) fallback.add(folder + 'skinHeight.webp');
        // (her body's shared WebP pictures, used only when its packed ones fail: v0.2.212, share_body_files.py)
        const body = (look as { bodyFiles?: { folder: string; normalWebp: string; skinHeightWebp: string } }).bodyFiles;
        if (body) for (const name of [body.normalWebp, body.skinHeightWebp]) fallback.add(`bodies/${body.folder}/${name}`);
      }
      const tiles: Record<string, { h: string; files: [string, number][] }> = {};
      for (const folder of new Set(big.map(tileFolder).filter((f): f is string => !!f))) {
        tiles[folder] = { h: hashes[folder], files: big.filter((f) => f.startsWith(folder)).map((f) => [f.slice(folder.length), sizeOf(f)]) };
      }
      // OUTFIT PICTURES: COMPRESSED (v0.2.201; Joshua, 2026-12-10: "Let's keep two options for saving, max quality
      // (bigger size) or compressed (smaller memory size)"; core/outfitPictures.ts, core/ktx2Trim.ts): for each outfit
      // picture larger than 1024, how much of its START holds its sizes up to 1024 (the worker fetches only that part)
      // and what the cut-down file weighs (the worker keeps it only if it comes out that size: the right version's).
      // No new files on the site: it is near GitHub Pages' 1 GB.
      const small: Record<string, [number, number]> = {};
      for (const f of big.filter((f) => /^(heroines\/[^/]+|bodies\/[^/]+)\/[^/]+\.ktx2$/.test(f))) {
        const bytes = readFileSync(join(dist, f));
        const file = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
        const end = ktx2PartFor(file, COMPRESSED_LARGEST);
        const cut = end === null ? null : trimKtx2(file.slice(0, end), COMPRESSED_LARGEST);
        if (end !== null && cut) small[f] = [end, cut.byteLength];
      }
      // ([path, fingerprint, bytes, 1 if only used when a packed picture fails, bytes when compressed (0: no other form)])
      const deviceFiles = big.filter((f) => !tileFolder(f)).map((f) => [f, hashes[f], sizeOf(f), fallback.has(f) ? 1 : 0, small[f]?.[1] ?? 0]);
      writeFileSync(join(dist, 'device-files.json'), JSON.stringify({ files: deviceFiles, tiles }));
      const sw = `// Written by the build (vite.config.ts, pwa()). Do not edit: it is replaced on every build.
const APP = 'gdm-app-${fingerprint(app)}';
const FILES = 'gdm-files';
const APP_FILES = ${JSON.stringify(['./', ...app.filter((f) => f !== 'index.html')])};
// Every big file and the fingerprint of its contents (the first 16 hex digits of its SHA-256)
const HASHES = ${JSON.stringify(hashes)};
// (where this game lives: the worker's own folder)
const SCOPE = new URL('./', self.location).pathname;
/** A big file's key in gdm-files: its path and the fingerprint of its contents. */
const keyOf = (path, hash) => SCOPE + path + '?h=' + hash;
/** A file's path in the game (from a full address): 'heroines/blaze/albedo.ktx2', or null if it is not the game's. */
const pathOf = (url) => (url.origin === self.location.origin && url.pathname.startsWith(SCOPE) ? decodeURIComponent(url.pathname.slice(SCOPE.length)) : null);
/** A big file's fingerprint: its own, or its folder's (the island's height tiles: one for each folder). */
const fingerprintFor = (path) => (path === null ? undefined : HASHES[path] || HASHES[(/^island\\/kauai\\/height\\d*\\//.exec(path) || [''])[0]]);
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

// OUTFIT PICTURES: COMPRESSED (v0.2.201; core/outfitPictures.ts). A packed picture keeps its sizes smallest first, so
// its sizes up to ${COMPRESSED_LARGEST} are the START of the file: asked for with ?gdm_cap, only that part is fetched (a
// "range"), cut into a file of its own (trimKtx2, the build's own function, copied here) and kept under its own key.
// For each outfit picture larger than that: [bytes of its start to fetch, bytes of the cut-down file].
const SMALL = ${JSON.stringify(small)};
const SMALL_LARGEST = ${COMPRESSED_LARGEST};
/** A compressed outfit picture's key in gdm-files: the whole file's, marked. */
const smallKeyOf = (path, hash) => keyOf(path, hash) + '&cap=' + SMALL_LARGEST;
${trimKtx2.toString()}
/** A compressed outfit picture: kept, or cut from the whole file if that is kept, or from the start of it fetched now. */
async function smallPicture(path, hash) {
  const files = await caches.open(FILES);
  const key = smallKeyOf(path, hash);
  const hit = await files.match(key);
  if (hit) return hit;
  const [end, size] = SMALL[path];
  let bytes;
  const whole = await files.match(keyOf(path, hash));
  if (whole) bytes = await whole.arrayBuffer();   // (nothing to download)
  else {
    // (only its start; a server that sends the whole file anyway only costs the download)
    const response = await fetch(SCOPE + path, { headers: { Range: 'bytes=0-' + (end - 1) }, cache: 'no-store' });
    if (!response.ok) return response;
    bytes = await response.arrayBuffer();
  }
  const cut = trimKtx2(bytes, SMALL_LARGEST);
  if (!cut) throw new Error('could not cut ' + path);
  const headers = { 'Content-Type': 'image/ktx2' };
  // (kept only if it is the size the build worked out: anything else is another version's file, used this once)
  if (cut.byteLength === size) await files.put(key, new Response(cut, { headers })).catch(() => {});
  return new Response(cut, { headers });
}
/** Keep only the form chosen of each outfit picture that has two (the page says which, 'gdm-outfit-pictures'). */
async function keepPictureForm(compressed) {
  const files = await caches.open(FILES);
  let dropped = 0;
  for (const request of await files.keys()) {
    const url = new URL(request.url);
    const path = pathOf(url);
    if (!path || !SMALL[path] || url.searchParams.has('cap') === compressed) continue;
    await files.delete(request);
    dropped++;
  }
  if (dropped) console.log('[sw] outfit pictures ' + (compressed ? 'compressed' : 'at max quality') + ': ' + dropped + ' files of the other form let go');
}

// THE GAME IS UP: the page says so once it is playing (main.ts, 'gdm-up'); an install waits for it (or 90 s at most)
let gameIsUp;
const gameUp = new Promise((up) => { gameIsUp = up; });
self.addEventListener('message', (event) => {
  if (event.data === 'gdm-up') gameIsUp();
  // KEEP EVERYTHING ON THIS DEVICE (core/keepOnDevice.ts): the page asks whether this worker lets its keeping fetches
  // (?gdm_keep) straight through to the network; an older worker does not answer, and the page waits for a newer one
  // (and 'small': it cuts outfit pictures down to their compressed form, ?gdm_cap: v0.2.201)
  else if (event.data && event.data.type === 'gdm-keep-ping' && event.ports && event.ports[0]) event.ports[0].postMessage({ keep: 1, small: 1 });
  // OUTFIT PICTURES (v0.2.201): which form to keep; the other form's files are let go
  else if (event.data && event.data.type === 'gdm-outfit-pictures') event.waitUntil(keepPictureForm(!!event.data.compressed));
  // ONLY THE OUTFITS WORN NOW ARE KEPT (Joshua, 2026-11-22): the game says which outfit folders are worn (main.ts
  // \`keepWornOutfits\`); every other outfit's files are let go (fetched again if that outfit is worn again)
  else if (event.data && event.data.type === 'gdm-keep-outfits' && Array.isArray(event.data.folders)) {
    event.waitUntil(keepOnlyOutfits(new Set(event.data.folders)));
  }
});
const UP_WAIT_MS = 90000;
/** Let go of every kept outfit file (heroines/<folder>/...) whose folder is not in \`worn\`. */
async function keepOnlyOutfits(worn) {
  const files = await caches.open(FILES);
  let dropped = 0;
  for (const request of await files.keys()) {
    const path = pathOf(new URL(request.url));
    const folder = path && /^heroines\\/([^/]+)\\//.exec(path);
    if (folder && !worn.has(folder[1])) { await files.delete(request); dropped++; }
  }
  console.log('[sw] outfits kept: ' + [...worn].join(', ') + (dropped ? '; ' + dropped + ' files of others let go' : ''));
}

// Installing, once the game is up (one file at a time, gently):
self.addEventListener('install', (event) => {
  event.waitUntil(Promise.race([gameUp, new Promise((later) => setTimeout(later, UP_WAIT_MS))]).then(async () => {
    // 1. THE GAME'S OWN FILES: a file under assets/ with the same name as before is the same file: copied from the old
    //    store. Anything else is fetched past the browser's own cache.
    const cache = await caches.open(APP);
    const names = await caches.keys();
    const olderApp = names.filter((name) => name.startsWith('gdm-app-') && name !== APP);
    let copied = 0, fetched = 0;
    for (const file of APP_FILES) {
      if (await cache.match(file)) continue;   // (kept already: an install that was stopped and started again)
      let kept = null;
      if (file.startsWith('assets/')) {
        for (const name of olderApp) { kept = await (await caches.open(name)).match(file); if (kept) break; }
      }
      if (kept) { await cache.put(file, kept); copied++; continue; }
      const response = await fetch(file, { cache: 'no-cache' });
      if (!response.ok) throw new Error('could not fetch ' + file + ' (' + response.status + ')');   // (tried again next time)
      await cache.put(file, response);
      fetched++;
    }
    // 2. THE BIG FILES AN OLDER VERSION KEPT (its gdm-looks-, gdm-charb-, gdm-island- stores): each checked against its
    //    fingerprint once, and kept if it is the same
    const files = await caches.open(FILES);
    let kept = 0;
    for (const name of names.filter((n) => /^gdm-(looks|charb|island)-/.test(n))) {
      const old = await caches.open(name);
      for (const request of await old.keys()) {
        const path = pathOf(new URL(request.url));
        const hash = path && fingerprintFor(path);
        if (!hash || await files.match(keyOf(path, hash))) continue;
        const response = await old.match(request);
        if (!response || !response.ok) continue;
        const body = await response.arrayBuffer();
        if (hex(await crypto.subtle.digest('SHA-256', body)).slice(0, 16) !== hash) continue;   // (changed: fetched when asked)
        await files.put(keyOf(path, hash), new Response(body, { headers: response.headers }));
        kept++;
      }
    }
    console.log('[sw] new version kept: ' + fetched + ' files fetched, ' + copied + ' unchanged files copied, ' + kept + ' big files kept');
    await self.skipWaiting();
  }));
});

// Taking over: throw away older stores of THIS game (other sites' stores are left alone) and every big file whose
// contents are no longer the current ones.
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => (n.startsWith('gdm-app-') && n !== APP) || /^gdm-(looks|charb|island)-/.test(n)).map((n) => caches.delete(n)));
    const files = await caches.open(FILES);
    for (const request of await files.keys()) {
      const url = new URL(request.url);
      // (kept only while its fingerprint is the current one for its path)
      if (fingerprintFor(pathOf(url)) !== url.searchParams.get('h')) await files.delete(request);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const path = pathOf(url);
  if (path === null) return;
  // THE PAGE KEEPING EVERYTHING (core/keepOnDevice.ts): it fetches each file itself, straight from the network, and
  // puts it in gdm-files under the key below. Left alone here: never answered from a store (it must be the new
  // contents) and never kept a second time.
  if (url.searchParams.has('gdm_keep')) return;

  // A page: the network first (so a new version arrives), the stored page when there is no signal.
  // (ASKED PAST THE BROWSER'S OWN CACHE, 'no-store': GitHub Pages lets a browser keep a page 10 minutes, and Joshua's
  //  iPhone opened v0.2.127's loading screen, then an older page with v0.2.126's code: 2026-11-21. The code files have
  //  new names each build, so only the page itself must never be an old copy.)
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, { cache: 'no-store' }).then((response) => {
      const copy = response.clone();
      // (the worker is kept alive until the copy is stored; a full store is not a reason to fail the page)
      event.waitUntil(caches.open(APP).then((cache) => cache.put(request, copy)).catch(() => {}));
      return response;
    }).catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match('./'))));
    return;
  }

  // A BIG FILE: the stored copy of THESE contents if there is one; otherwise the network, kept under its fingerprint.
  const hash = fingerprintFor(path);
  // A COMPRESSED OUTFIT PICTURE (?gdm_cap): its own kept copy, cut from the start of the file (see SMALL)
  if (hash && url.searchParams.has('gdm_cap') && SMALL[path]) {
    event.respondWith(smallPicture(path, hash).catch(() => fetch(request)));
    return;
  }
  if (hash) {
    const key = keyOf(path, hash);
    event.respondWith(caches.open(FILES).then((files) => files.match(key).then((hit) => hit || fetch(request).then((response) => {
      // (kept while the worker waits for it; a full store only means it is fetched again next time)
      if (response.ok && response.status === 200) event.waitUntil(files.put(key, response.clone()).catch(() => {}));
      return response;
    }))));
    return;
  }

  // Anything else of the game's: the stored copy if there is one; otherwise the network, and keep what comes back.
  event.respondWith(caches.open(APP).then((cache) => cache.match(request, { ignoreSearch: true }).then((hit) => hit || fetch(request).then((response) => {
    if (response.ok && response.status === 200) event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
    return response;
  }))));
});
`;
      writeFileSync(join(dist, 'sw.js'), sw);
      console.log(`[pwa] wrote dist/sw.js: ${app.length} app files kept at install; ${big.length} big files (outfits, builder, island) kept on first use, each by its own fingerprint (the island's height tiles by folder)`);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// THE VERSION shown in the game's Settings (src/ui/versionTag.ts), so Joshua can tell at a glance whether his phone has
// the newest build. Three parts, worked out once here as the game is built and written into the code as plain text:
//   the version number  from package.json ("version"); raised by hand with each update that is pushed
//   the build's commit  the short name of the exact saved state of the code it was built from
//   the build's time    when it was built, in US Central time (Joshua's)
// ---------------------------------------------------------------------------------------------------------------------
const appVersion = (JSON.parse(readFileSync(here('./package.json'), 'utf8')) as { version: string }).version;
let appCommit = 'local';
try { appCommit = execSync('git rev-parse --short HEAD', { cwd: here('.'), stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a git checkout: "local" */ }
const appBuilt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date());

/** Pages the dev server serves and the build leaves out (see `input` below). */
const DEV_ONLY = ['totl-test.html', 'clothing-test.html'];

export default defineConfig({
  define: {
    __GDM_VERSION__: JSON.stringify(appVersion),
    __GDM_COMMIT__: JSON.stringify(appCommit),
    __GDM_BUILT__: JSON.stringify(appBuilt),
  },
  // Relative paths, so the same build works at capflyingfun.github.io/Galaxy-Defenders-Motherlands/ and locally.
  base: './',
  plugins: [charb(), pwa()],
  resolve: {
    alias: [
      { find: /^@charb\//, replacement: here('../Char_B/src') + '/' },
      // Char_B has no node_modules of its own: its `import 'three'` must land on the game's copy.
      { find: /^three$/, replacement: here('./node_modules/three/build/three.module.js') },
      { find: /^three\//, replacement: here('./node_modules/three') + '/' },
      // (the builder's export zip, v0.9.45: its `import 'fflate'` lands on the game's copy the same way)
      { find: /^fflate$/, replacement: here('./node_modules/fflate/esm/browser.js') },
      // (and since v0.9.80 its `import 'meshoptimizer'` and `'meshoptimizer/simplifier'`: the game's copy, the one
      //  its own detail levels use; each entry point by name, as an alias to a folder skips the package's exports)
      { find: /^meshoptimizer$/, replacement: here('./node_modules/meshoptimizer/index.js') },
      { find: /^meshoptimizer\/simplifier$/, replacement: here('./node_modules/meshoptimizer/meshopt_simplifier.js') },
    ],
    dedupe: ['three'],
  },
  // (GDM_NO_HMR=1: a dev server that never reloads its pages when a file changes -- for several bakes and test pages run
  //  at once against one working copy, where one person's edit would otherwise reload another's page in the middle of a
  //  bake. It still watches the files, so the next page opened gets the edit.)
  server: { fs: { allow: [here('..')] }, ...(process.env.GDM_NO_HMR ? { hmr: false } : {}) },
  // (the builder smooths her skin's creases in a web worker, which is its own small module bundle)
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      // Every .html page in Game/ is built: the game (index.html) and the dev test pages beside it
      // (heroine-lab.html: the body alone, with buttons). A new page needs no change here. DEV_ONLY pages are served by
      // the dev server alone: totl-test.html shows the TOTL exports (exports/totl-legacy/, outside Game/), whose 3 MB
      // of GLBs the built game must not carry.
      input: Object.fromEntries(readdirSync(here('.')).filter((f) => f.endsWith('.html') && !DEV_ONLY.includes(f)).map((f) => [f === 'index.html' ? 'main' : f.replace(/\.html$/, ''), here('./' + f)])),
    },
  },
});
