// ============================================================================
// shoreWorker.ts -- works out the Wailua shore's distances OFF the game's main
// thread (2026-11-28; wailuaRegion.ts asks, shoreField.ts does the sums).
//
// Reading the 1,750 x 1,750 shoreline picture and four distance transforms
// over 875 x 875 cells is a few tenths of a second: on the game's own thread
// she would freeze for that moment when Beach sand or the sci-fi flora is
// turned on. Here a "worker" (a helper the browser runs alongside the game, as
// the island's tiles are read: tileWorker.ts) does it all, and only the two
// finished fields of bytes are handed back (moved, not copied).
//
// The game sends { url, size, seaBelow }; the worker answers { n, sea, inland,
// ms } or { error }.
// ============================================================================
import { loadRaster } from './greyPng';
import { computeShoreField } from './shoreField';

interface ShoreAsk { url: string; size: number; seaBelow: number }

self.onmessage = async (event: MessageEvent<ShoreAsk>) => {
  const { url, size, seaBelow } = event.data;
  try {
    const picture = await loadRaster(url);
    if (!picture) throw new Error(`the shoreline picture did not load (${url})`);
    const field = computeShoreField(picture, size, seaBelow);
    (self as unknown as Worker).postMessage(field, [field.sea.buffer, field.inland.buffer]);
  } catch (error) {
    (self as unknown as Worker).postMessage({ error: String((error as Error)?.message ?? error) });
  }
};
