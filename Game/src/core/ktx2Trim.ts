// =====================================================================================================================
// ktx2Trim.ts -- A PACKED PICTURE CUT DOWN TO ITS SMALLER SIZES, WITHOUT TOUCHING ITS PIXELS (v0.2.201).
//
// Joshua, 2026-12-10: "Let's keep two options for saving, max quality (bigger size) or compressed (smaller memory
// size)" (core/outfitPictures.ts). Each outfit's big pictures are .ktx2 files (scripts/make_ktx2.py): the picture at
// full size (her colour and skin depth 4096, her normal 2048) and every smaller copy of it (its "levels": 2048, 1024,
// 512 ... 1), each packed on its own. A KTX2 file keeps its levels SMALLEST FIRST, right after its header:
//
//   [header, 80 bytes][index: where each level is][DFD: what the pixels are][KVD: notes][1x1][2x2]...[1024][2048][4096]
//
// So "the same picture, no bigger than 1024" is simply THE START OF THE FILE, up to the end of its 1024 level, with
// the header told it now has fewer levels and the index moved up by the levels left out. Nothing is decoded or packed
// again: the 1024 copy is byte for byte the one already in the file, the one a phone draws today (its Character
// textures are 1024, and the larger levels were simply never sent to its graphics chip). About an eighth of the bytes.
//
// WRITTEN ONCE, USED IN TWO PLACES: the build (vite.config.ts) works out how much of each file to fetch and what the
// result weighs, and the offline worker (sw.js) does the cutting on the phone: the build copies THIS FUNCTION'S OWN
// SOURCE into sw.js (`trimKtx2.toString()`), so the two can never disagree. That is why it is one plain function with
// nothing from outside it, plain loops and no helper functions inside (a build step may wrap a named inner function in
// a helper the worker does not have).
//
// The layout (Khronos KTX 2.0): bytes 20/24 the width and height, 40 the number of levels, 48/52 the DFD's place and
// length, 56/60 the KVD's, 64/72 the "global data" (only for BasisLZ pictures, which ours are not: Zstandard), then from
// 80 one 24-byte entry a level, largest first: its place, its length, its length unpacked (each a 64-bit number, read
// here as two 32-bit halves: no file is near 4 GB).
// =====================================================================================================================

/** The largest side of a COMPRESSED outfit picture (core/outfitPictures.ts; the build and the worker use the same). */
export const COMPRESSED_LARGEST = 1024;

/**
 * The .ktx2 file in `buffer` with only its levels no larger than `largest` on their longest side, as a whole new file.
 * `buffer` may be the whole file or only its start up to the end of the largest level kept. Returns null when there is
 * nothing to leave out (the picture is no larger already) or the file is not one this can cut (BasisLZ, or not KTX2).
 */
export function trimKtx2(buffer: ArrayBuffer, largest: number): ArrayBuffer | null {
  const view = new DataView(buffer);
  if (buffer.byteLength < 80 || view.getUint32(0, true) !== 0x58544bab) return null;   // ("«KTX" at its very start)
  const width = view.getUint32(20, true);
  const height = view.getUint32(24, true);
  const levels = view.getUint32(40, true);
  const dfdAt = view.getUint32(48, true), dfdLength = view.getUint32(52, true);
  const kvdAt = view.getUint32(56, true), kvdLength = view.getUint32(60, true);
  const globalLength = view.getUint32(72, true) + view.getUint32(76, true) * 4294967296;
  if (globalLength > 0 || levels < 2) return null;
  // the first level kept: the largest no bigger than `largest` (the smallest is always kept)
  let first = 0;
  while (first < levels - 1 && Math.max(width >>> first, height >>> first) > largest) first++;
  if (first === 0) return null;
  // each level kept: [where it is, its length, its length unpacked]; and the span they all lie in
  const kept: number[][] = [];
  let dataFrom = Infinity, dataTo = 0;
  for (let level = first; level < levels; level++) {
    const entry = 80 + 24 * level;
    const at = view.getUint32(entry, true) + view.getUint32(entry + 4, true) * 4294967296;
    const length = view.getUint32(entry + 8, true) + view.getUint32(entry + 12, true) * 4294967296;
    const unpacked = view.getUint32(entry + 16, true) + view.getUint32(entry + 20, true) * 4294967296;
    kept.push([at, length, unpacked]);
    if (at < dataFrom) dataFrom = at;
    if (at + length > dataTo) dataTo = at + length;
  }
  if (dataTo > buffer.byteLength) return null;   // (not enough of the file was fetched)
  // the new file: header, a shorter index, the DFD and KVD as they were, then the levels kept, all moved up by the same
  // amount; that amount is kept a multiple of 16, so every level stays aligned as the file had it
  const newDfdAt = 80 + 24 * kept.length;
  const newKvdAt = kvdLength > 0 ? newDfdAt + dfdLength : 0;
  let start = kvdLength > 0 ? newKvdAt + kvdLength : newDfdAt + dfdLength;
  start += (((dataFrom - start) % 16) + 16) % 16;
  const shift = dataFrom - start;
  const out = new Uint8Array(start + (dataTo - dataFrom));
  out.set(new Uint8Array(buffer, 0, 80), 0);
  const write = new DataView(out.buffer);
  write.setUint32(20, Math.max(1, width >>> first), true);
  if (height > 0) write.setUint32(24, Math.max(1, height >>> first), true);
  write.setUint32(40, kept.length, true);
  write.setUint32(48, newDfdAt, true);
  write.setUint32(56, newKvdAt, true);
  for (let k = 0; k < kept.length; k++) {
    const entry = 80 + 24 * k;
    const at = kept[k][0] - shift;
    write.setUint32(entry, at % 4294967296, true);
    write.setUint32(entry + 4, Math.floor(at / 4294967296), true);
    write.setUint32(entry + 8, kept[k][1] % 4294967296, true);
    write.setUint32(entry + 12, Math.floor(kept[k][1] / 4294967296), true);
    write.setUint32(entry + 16, kept[k][2] % 4294967296, true);
    write.setUint32(entry + 20, Math.floor(kept[k][2] / 4294967296), true);
  }
  out.set(new Uint8Array(buffer, dfdAt, dfdLength), newDfdAt);
  if (kvdLength > 0) out.set(new Uint8Array(buffer, kvdAt, kvdLength), newKvdAt);
  out.set(new Uint8Array(buffer, dataFrom, dataTo - dataFrom), start);
  return out.buffer;
}

/**
 * How much of a .ktx2 file must be fetched to cut it to `largest` (`trimKtx2`): from its start to the end of the
 * largest level kept. Null when there is nothing to leave out. Needs only the file's header and index (its first few
 * hundred bytes), so the build reads it from each file.
 */
export function ktx2PartFor(buffer: ArrayBuffer, largest: number): number | null {
  const view = new DataView(buffer);
  if (buffer.byteLength < 80 || view.getUint32(0, true) !== 0x58544bab) return null;
  const width = view.getUint32(20, true), height = view.getUint32(24, true), levels = view.getUint32(40, true);
  if (view.getUint32(72, true) + view.getUint32(76, true) > 0 || levels < 2) return null;
  let first = 0;
  while (first < levels - 1 && Math.max(width >>> first, height >>> first) > largest) first++;
  if (first === 0) return null;
  let end = 0;
  for (let level = first; level < levels; level++) {
    const entry = 80 + 24 * level;
    const at = view.getUint32(entry, true) + view.getUint32(entry + 4, true) * 4294967296;
    const length = view.getUint32(entry + 8, true) + view.getUint32(entry + 12, true) * 4294967296;
    if (at + length > end) end = at + length;
  }
  // (the header, index, DFD and KVD come before every level, so they are inside this too)
  return end;
}
