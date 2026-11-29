// ============================================================================
// greyPng.ts -- reads an 8-bit GREY PNG (one byte a pixel) on the CPU, with
// no picture, canvas or graphics chip involved: the island's vegetation maps
// (trees.ts) and the Wailua shoreline picture (shoreWorker.ts, in a worker).
// Moved here unchanged from trees.ts (Beyond Extinction's reader) on
// 2026-11-28, so a worker can use it without bringing three.js along.
// ============================================================================

/** A raster: one byte a pixel, rows north to south. */
export interface Raster { data: Uint8ClampedArray; w: number; h: number }

/** zlib-inflate bytes with the browser's own DecompressionStream. */
async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new DecompressionStream('deflate');
  const writer = stream.writable.getWriter();
  void writer.write(bytes as unknown as BufferSource);
  void writer.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

/**
 * Read an 8-bit grey PNG (all four rasters are) into one byte a pixel, wholly on the CPU. (Beyond Extinction's way:
 * through a picture and a canvas, under a busy graphics chip, the browser sometimes handed back an empty picture and
 * nothing was planted.) Also the Wailua shoreline picture (shoreWorker.ts), the same kind of PNG.
 */
export async function loadRaster(url: string): Promise<Raster | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    const view = new DataView(buf.buffer);
    if (buf[0] !== 0x89 || buf[1] !== 0x50) return null;   // (not a PNG)
    let w = 0, h = 0;
    const idat: Uint8Array[] = [];
    for (let i = 8; i < buf.length;) {
      const len = view.getUint32(i);
      const type = String.fromCharCode(buf[i + 4], buf[i + 5], buf[i + 6], buf[i + 7]);
      const start = i + 8;
      if (type === 'IHDR') {
        w = view.getUint32(start); h = view.getUint32(start + 4);
        if (buf[start + 8] !== 8 || buf[start + 9] !== 0 || buf[start + 12] !== 0) return null;   // 8-bit grey, not interlaced
      } else if (type === 'IDAT') idat.push(buf.subarray(start, start + len));
      else if (type === 'IEND') break;
      i = start + len + 4;
    }
    if (!w || !h || !idat.length) return null;
    const packed = new Uint8Array(idat.reduce((n, c) => n + c.length, 0));
    let off = 0;
    for (const c of idat) { packed.set(c, off); off += c.length; }
    const raw = await inflate(packed);
    // undo each line's PNG filter (one byte a pixel)
    const out = new Uint8ClampedArray(w * h);
    let pos = 0;
    for (let y = 0; y < h; y++) {
      const filter = raw[pos++];
      for (let x = 0; x < w; x++) {
        const v0 = raw[pos + x];
        const a = x >= 1 ? out[y * w + x - 1] : 0, b = y >= 1 ? out[(y - 1) * w + x] : 0, c = x >= 1 && y >= 1 ? out[(y - 1) * w + x - 1] : 0;
        let v = v0;
        if (filter === 1) v = v0 + a;
        else if (filter === 2) v = v0 + b;
        else if (filter === 3) v = v0 + ((a + b) >> 1);
        else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = v0 + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
        out[y * w + x] = v & 255;
      }
      pos += w;
    }
    return { data: out, w, h };
  } catch {
    return null;
  }
}
