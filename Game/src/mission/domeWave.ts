// ============================================================================
// domeWave.ts -- STEP 1a OF THE DOME GAME, ONE PLAYABLE WAVE, JOINED TO THE
// GAME (the town map only: Settings -> WORLD -> Map, or ?map=town).
//
// Joshua's plan (CLAUDE.md, 2026-11-16): "1a = one playable wave (a couple of
// enemy types, two turrets, dome damage, Blaze fighting, the minimap ring)".
// This file holds the pieces together and is all main.ts talks to:
//
//   waveSim.ts     what happens (the enemies, turrets, dome, core, repair)
//   waveView.ts    it drawn            waveSounds.ts  it heard
//   waveHud.ts     the dome ring, START WAVE, the Command Radar, the end card
//
// WHAT main.ts DOES WITH IT
//   `aim`          her auto-aim's targets (and John's in AUTO): the enemies while
//                  a wave runs, the old sky targets otherwise (world/targets.ts)
//   `shoot`        each of her shots (and John's): the enemy it hits, if any
//   `update`       once a frame, with who is where
//   `repairWord`, `tapRepair`  THE PROMPT at the dome's foot: REPAIR
//   `holdsGame`    the Command Radar is open: the game is paused
//   `readout`      its lines for the full readout (Settings -> Show full readout)
// ============================================================================
import * as THREE from 'three';
import type { Sound } from '../audio/sound';
import type { City } from '../world/city';
import type { Dome } from '../world/dome';
import { DOME_RADIUS, DOME_SECTIONS } from '../world/config';
import type { AimTargets, SkyTargets } from '../world/targets';
import { WaveHud, type RingPerson } from './waveHud';
import { WaveSim, angleBetween, type Shooter, type WaveState } from './waveSim';
import { WaveSounds } from './waveSounds';
import { CORE, ENEMIES, REPAIR, WAVE_COLOURS } from './waveTuning';
import { WaveView } from './waveView';

/** Who is where this frame: the one played, and anyone else (John or Blaze standing by). */
export interface WavePeople { played: RingPerson; others: readonly RingPerson[] }

const SLICE = (Math.PI * 2) / DOME_SECTIONS;

export class DomeWave {
  readonly sim: WaveSim;
  readonly view: WaveView;
  private readonly sounds: WaveSounds;
  private hud: WaveHud | null = null;
  /** What her auto-aim aims at: see the top of the file. */
  readonly aim: AimTargets;
  /** The section she is repairing (-1 none), and how far it has come. */
  private repairing = -1;
  private repairShow = { sealing: false, share: 0 };
  private repairBeam = 0;
  /** The camera, where it was this frame (how loud a sound is, how big a far enemy is drawn). */
  private readonly eye = new THREE.Vector3();
  private readonly nowhere = new THREE.Vector3(0, 400, 0);
  private readonly v = new THREE.Vector3();
  private readonly w = new THREE.Vector3();
  private readonly corePoint = new THREE.Vector3(0, CORE.height, 0);
  private people: readonly RingPerson[] = [];
  private insideTold = 0;

  /**
   * @param notice  a short line at the top of the screen (the HUD's notice: "⚠ SECTION 5 BREACHED")
   */
  constructor(scene: THREE.Scene, private readonly dome: Dome, city: City, private readonly sky: SkyTargets, sound: Sound,
    private readonly notice: (text: string, seconds?: number) => void) {
    this.sounds = new WaveSounds(sound);
    const far = (at: THREE.Vector3): number => at.distanceTo(this.eye);
    // (the view is made after the sim, which needs these first: `view` is read only once things happen)
    let view: WaveView | null = null;
    this.sim = new WaveSim(dome.sections, city.turretPads, Math.random, {
      impact: (at, e) => {
        const size = ENEMIES[e.kind].radius;
        view?.burst(at, '#ffffff', size * 0.6, size * 3, 0.25);
        view?.burst(at, e.kind === 'tank' ? WAVE_COLOURS.tankGlow : WAVE_COLOURS.wispGlow, size, size * 5.5, 0.6);
        this.sounds.impact(far(at));
      },
      shattered: (section, at) => {
        view?.shatter(section, at);
        this.sounds.shatter();
        this.notice(`⚠ SECTION ${section + 1} BREACHED: REPAIR AT ITS FOOT`, 4);
      },
      entered: () => {
        // (said now and then, not for every one)
        if (this.sim.seconds - this.insideTold > 12) { this.insideTold = this.sim.seconds; this.notice('⚠ ENEMIES INSIDE THE DOME: DEFEND THE CORE', 3.5); }
      },
      hurt: (e, by, at) => {
        if (by !== 'blaze' && by !== 'john') return;
        view?.burst(at, '#ffffff', 0.3, 1.6, 0.16);
        this.sounds.hit();
      },
      downed: (e) => {
        const size = ENEMIES[e.kind].radius;
        view?.burst(e.pos, '#ffffff', size * 0.5, size * 2.6, 0.22);
        view?.burst(e.pos, e.kind === 'tank' ? WAVE_COLOURS.tankGlow : WAVE_COLOURS.wispGlow, size * 0.8, size * 4.5, 0.55);
        this.sounds.downed(e.kind === 'tank', far(e.pos));
      },
      flakFired: (t) => {
        if (view) view.burst(view.muzzleOf(t, this.v), WAVE_COLOURS.flakShell, 0.35, 1.3, 0.09);
        this.sounds.flak(far(t.pos));
      },
      flakBurst: (at) => {
        view?.burst(at, WAVE_COLOURS.flakBurst, 0.8, 7.5, 0.42);
        view?.burst(at, '#ffffff', 0.4, 2.5, 0.12);
        this.sounds.burst(far(at));
      },
      coreZapped: (from) => {
        view?.zap(from, this.corePoint, WAVE_COLOURS.zap, 0.16, 0.22);
        view?.burst(this.corePoint, WAVE_COLOURS.coreHurt, 1.5, 5, 0.3);
        this.sounds.zap();
      },
      sealed: (section) => {
        this.sounds.sealed();
        this.notice(`SECTION ${section + 1} SEALED`, 2.5);
      },
      coreFell: () => {
        view?.coreFalls();
        this.sounds.lost();
      },
      state: (now) => this.changed(now),
    });
    view = new WaveView(this.sim);
    this.view = view;
    scene.add(view.group);
    // (the pads the turrets stand on lose their floating "free pad" sign)
    for (const t of this.sim.turrets) city.occupyPad(t.section);

    // HER AUTO-AIM: the enemies while a wave goes on, else the placeholder sky targets as before
    const sim = this.sim;
    this.aim = {
      pick: (x, z, yaw) => (sim.active ? sim.pick(x, z, yaw) : sky.pick(x, z, yaw)),
      position: (i) => (sim.active ? sim.enemies[i]?.pos ?? this.nowhere : sky.position(i)),
      live: (i) => (sim.active ? !!sim.enemies[i]?.live : sky.live(i)),
      setAimed: (i) => {
        if (sim.active) { this.view.aimed = i; sky.setAimed(-1); } else { this.view.aimed = -1; sky.setAimed(i); }
      },
      update: (frame) => sky.update(frame),
    };
  }

  /**
   * The wave's own HUD, once the game's HUD is made (`root` is its `.gd-hud`): the ring, START WAVE, the radar, the
   * end card.
   */
  attachHud(root: HTMLElement, onRadar: (open: boolean) => void): void {
    this.hud = new WaveHud(root, this.sim, {
      onStart: () => this.startWave(),
      onRadar,
      onAgain: () => this.startWave(),
      onClose: () => { this.hud?.hideCard(); this.sim.stand(); },
    });
  }

  /** START WAVE (or the end card's "Try again"). */
  startWave(): void {
    this.sounds.wake();
    this.sim.start();
  }

  /** The wave's state changed: what is said, heard and shown. */
  private changed(now: WaveState): void {
    if (now === 'incoming') {
      this.view.coreWhole();
      this.hud?.hideCard();
      this.insideTold = -99;
      this.notice('⚠ WAVE 1 INCOMING', 3);
      this.sounds.horn();
    } else if (now === 'won') {
      this.sounds.won();
      this.hud?.showCard(true, this.sim.stats, this.sim.seconds, this.sim.coreHp);
    } else if (now === 'lost') {
      this.hud?.showCard(false, this.sim.stats, this.sim.seconds, this.sim.coreHp);
    }
    if (now !== 'running' && now !== 'incoming') this.sounds.lance(0, 0);
  }

  /** The Command Radar is open: the game is paused (main.ts's loop stands still, as for the pause menu). */
  get holdsGame(): boolean { return this.hud?.radarOpen ?? false; }

  /**
   * One of her shots (or John's), from her muzzle toward her aim: the enemy it hits takes it. Returns where it hit (for
   * the shot's streak to end there), or null.
   */
  shoot(from: THREE.Vector3, to: THREE.Vector3, by: Shooter): THREE.Vector3 | null {
    return this.sim.shoot(from, to, by);
  }

  // ---- Her repair at the dome's foot --------------------------------------------------------------------------

  /** THE PROMPT's word here (or null): REPAIR S5 at the foot of a hurt section; while she repairs, how far it has come. */
  repairWord(x: number, z: number): string | null {
    if (this.repairing >= 0) {
      const percent = Math.round(this.repairShow.share * 100);
      return this.repairShow.sealing ? `SEALING S${this.repairing + 1} ${percent}%` : `REPAIRING S${this.repairing + 1} ${percent}%`;
    }
    const section = this.sim.repairableAt(x, z);
    return section >= 0 ? `REPAIR S${section + 1}` : null;
  }

  /** THE PROMPT tapped: start repairing the section here, or stop. */
  tapRepair(x: number, z: number): void {
    if (this.repairing >= 0) { this.repairing = -1; return; }
    this.repairing = this.sim.repairableAt(x, z);
    this.repairShow = { sealing: this.repairing >= 0 && this.dome.sections[this.repairing].shattered, share: 0 };
  }

  /** Is she still at the foot of the section she repairs (within reach of its glass, a few metres past its edges)? */
  private stillAt(x: number, z: number, section: number): boolean {
    const away = Math.hypot(x, z);
    if (away < DOME_RADIUS - REPAIR.reach) return false;
    const off = Math.abs(angleBetween(Math.atan2(x, z), (section + 0.5) * SLICE));
    return Math.max(0, off - SLICE / 2) * away <= 6;
  }

  private stepRepair(dt: number, me: RingPerson): void {
    if (this.repairing < 0) return;
    if (!this.stillAt(me.x, me.z, this.repairing)) { this.repairing = -1; return; }
    this.repairShow = this.sim.repair(this.repairing, dt);
    // (her repair beam: from her hands up to the glass over her, a flicker of teal; and its hum)
    this.repairBeam -= dt;
    if (this.repairBeam <= 0) {
      this.repairBeam = 0.07;
      const az = Math.atan2(me.x, me.z), up = 0.2 + Math.random() * 0.12;
      this.v.set(me.x, 1.25, me.z);
      this.w.set(Math.sin(az + (Math.random() - 0.5) * 0.03) * Math.cos(up), Math.sin(up), Math.cos(az) * Math.cos(up)).multiplyScalar(DOME_RADIUS * 0.97);
      this.view.zap(this.v, this.w, WAVE_COLOURS.repair, 0.12, 0.09);
      this.view.burst(this.w, WAVE_COLOURS.repair, 0.4, 2.4, 0.2);
      this.sounds.repair(this.repairShow.share);
    }
    if (!this.repairShow.sealing && this.repairShow.share >= 1) {
      this.notice(`SECTION ${this.repairing + 1} REPAIRED`, 2);
      this.repairing = -1;
    }
  }

  // ---- Each frame -------------------------------------------------------------------------------------------------

  update(dt: number, elapsed: number, camera: THREE.Camera, people: WavePeople): void {
    camera.getWorldPosition(this.eye);
    // (the placeholder sky targets only while no wave goes on)
    this.sky.mesh.visible = !this.sim.active;
    this.sim.update(dt);
    this.view.update(dt, elapsed, camera);
    // (the lance's hum while its beam burns)
    const lance = this.sim.turrets.find((t) => t.kind === 'lance');
    this.sounds.lance(lance?.beam ? Math.min(1, 0.4 + lance.ramp / 2) : 0, lance ? lance.pos.distanceTo(this.eye) : 0);
    this.stepRepair(dt, people.played);
    this.people = [people.played, ...people.others];
    this.hud?.update(dt, this.people);
  }

  /** Lines for the full readout: the wave now, and what it draws. */
  readout(): string[] {
    const s = this.sim, cost = this.view.cost();
    return [
      `wave ${s.state} · ${s.liveCount} up · ${s.insideCount} in · core ${Math.round(s.coreHp)}`,
      `wave ${cost.draws} draws · ${(cost.triangles / 1000).toFixed(1)}K tris`,
    ];
  }

  dispose(): void {
    this.sounds.dispose();
    this.hud?.dispose();
    this.view.group.removeFromParent();
    this.view.dispose();
  }
}
