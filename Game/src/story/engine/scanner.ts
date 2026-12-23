// ============================================================================
// scanner.ts -- THE A.R.C.H. FIELD SCANNER, the story's "look closer" (contracts.ts `Scannable`, `ScanReport`).
//
// Near something that can be scanned, on its side of the wall and with the camera turned toward it, the prompt says SCAN.
// A tap reads it for a couple of seconds: the player keeps the controls, but walking away loses the scan. Then the
// scanner's display shows its report. What has been scanned is kept in the story's flags ('scanned.<id>'), so a checkpoint
// remembers it. While it reads, `reading` says what: a chapter can lay a shot of its own over that moment.
// ============================================================================
import * as THREE from 'three';
import type { Scannable, ScanReport, StoryFlags } from '../contracts';
import type { StoryScreen, StorySounds } from './screen';

/** How close to a marking he must be to scan it (metres, his feet to its middle along the ground). GAME TUNING. */
const REACH = 3.4;
/** Walking further than this from it while it reads stops the scan. */
const LOST = 4.6;
/** How far in front of its face he must be, and how squarely the camera must look at it (1 straight at it). */
const IN_FRONT = 0.2, TOWARD = 0.35;
/** How long a scan takes, and how long its display stays up unless tapped away (seconds). */
const SCAN_SECONDS = 2.4, DISPLAY_SECONDS = 9;
/** What the display says of something with no report of its own. */
const NO_REPORT: ScanReport = { title: 'A.R.C.H. FIELD SCANNER', lines: [] };

export const scannedFlag = (id: string): string => `scanned.${id}`;

export interface ScannerParts {
  readonly screen: Pick<StoryScreen, 'setScanning' | 'showReport' | 'showHint'>;
  readonly sounds: StorySounds;
  readonly flags: StoryFlags;
}

export class FieldScanner {
  /** What a tap would scan now, or null. */
  near: Scannable | null = null;
  private readonly items = new Map<string, Scannable>();
  private readonly reports = new Map<string, ScanReport>();
  private scan: { readonly item: Scannable; done: number } | null = null;
  private readonly toward = new THREE.Vector3();
  /** (the older calls': what a scan says, and who is told of it) */
  reportFor: ((id: string) => ScanReport) | null = null;
  onScanned: ((id: string) => void) | null = null;

  constructor(private readonly parts: ScannerParts) {}

  /** What is being read now (its id), or null. */
  get reading(): string | null { return this.scan?.item.id ?? null; }

  add(items: readonly Scannable[], reports: Readonly<Record<string, ScanReport>> = {}): void {
    for (const item of items) this.items.set(item.id, item);
    for (const [id, report] of Object.entries(reports)) this.reports.set(id, report);
  }

  isScanned(id: string): boolean { return this.parts.flags.has(scannedFlag(id)); }

  /** Read what he is near. */
  start(): void {
    if (this.scan || !this.near) return;
    this.scan = { item: this.near, done: 0 };
    this.parts.sounds.scanner('start');
    this.parts.sounds.scanner('sweep', SCAN_SECONDS);
  }

  /** The scan going on is given up. */
  stop(): void {
    if (!this.scan) return;
    this.scan = null;
    this.parts.screen.setScanning(null);
  }

  /** Once a frame: where he stands, where the camera is and looks, the story's clock (for the glow). */
  step(dt: number, time: number, x: number, z: number, eye: THREE.Vector3, look: THREE.Vector3): void {
    if (this.scan) this.read(dt, x, z);
    this.near = this.scan ? null : this.find(x, z, eye, look);
    // (a scannable one near him glows softly, pulsing; while it reads, brightly; once read, not at all)
    for (const item of this.items.values()) {
      item.setGlow(this.scan?.item === item ? 0.65 + 0.35 * Math.sin(time * 14) : item === this.near ? 0.3 + 0.15 * Math.sin(time * 4) : 0);
    }
  }

  private find(x: number, z: number, eye: THREE.Vector3, look: THREE.Vector3): Scannable | null {
    let best: Scannable | null = null, nearest = REACH;
    for (const item of this.items.values()) {
      const { at, facing } = item, away = Math.hypot(at.x - x, at.z - z);
      if (away >= nearest || this.isScanned(item.id)) continue;
      const front = (x - at.x) * facing.x + (z - at.z) * facing.z;
      if (front < IN_FRONT || this.toward.copy(at).sub(eye).normalize().dot(look) < TOWARD) continue;
      best = item; nearest = away;
    }
    return best;
  }

  private read(dt: number, x: number, z: number): void {
    const { item } = this.scan!, { screen, sounds, flags } = this.parts;
    if (Math.hypot(item.at.x - x, item.at.z - z) > LOST) {
      this.stop();
      screen.showHint('Scan lost: stay near the markings while it reads', 4);
      return;
    }
    const done = this.scan!.done += dt / SCAN_SECONDS;
    screen.setScanning(Math.min(1, done));
    if (done < 1) return;
    this.stop();
    flags.set(scannedFlag(item.id));
    sounds.scanner('done');
    screen.showReport(this.reports.get(item.id) ?? this.reportFor?.(item.id) ?? NO_REPORT, item.inscription, DISPLAY_SECONDS);
    this.onScanned?.(item.id);
  }
}
