// ============================================================================
// waveSim.ts -- WHAT HAPPENS IN A WAVE, WITHOUT DRAWING ANYTHING (step 1a).
//
// The enemies, the two rooftop turrets and their shells, the dome's sections
// and the city core, the heroine's repair, and the wave's clock, as plain
// numbers. waveView.ts draws it, waveSounds.ts makes it heard, waveHud.ts shows
// it on the HUD ring and the Command Radar; domeWave.ts joins it to the game.
// Kept apart from the drawing so it can run on its own, many times faster than
// the game, in scripts/sim_wave.ts (the CLAUDE.md lesson: "a smooth difficulty
// curve checked by simulation").
//
// HOW A WAVE GOES
//   START WAVE  -> 'incoming' (a few seconds' warning) -> 'running'
//   Groups of enemies appear out in the sky beyond the dome (WAVE_ONE) and fly
//   at one section each. One that reaches the glass slams into it: the section
//   loses HP (its glass cracks and reddens: dome.ts) and the enemy is gone. A
//   section at 0 HP is BROKEN: its glass shatters and enemies flying at it go
//   straight through, into the dome, where they circle the CITY CORE over the
//   plaza and zap it. The turrets (most of the work), her guns and John's shoot
//   them down; her REPAIR at the dome's foot seals a broken section again.
//   Won: every group has come and none is left. Lost: the core falls.
//
// OBJECT POOLS (CLAUDE.md: "reuse bullets and enemies... so long sessions never
// get choppy"): every enemy and every shell is made once, here, and reused;
// nothing is made while a wave runs. The few vectors the maths needs are kept
// too (`scratch`).
// ============================================================================
import * as THREE from 'three';
import type { DomeSection } from '../world/dome';
import { DOME_RADIUS, DOME_SECTIONS, SECTION_MAX_HP, azimuthOf, sectionIndexAt } from '../world/config';
import {
  BREACH_PULL, CORE, ENEMIES, ENEMY_POOL, FLAK, GUN, IMPACT_RADIUS_SHARE, INCOMING_SECONDS, LANCE, REPAIR, SPAWN,
  TURRETS, WAVE_ONE, type EnemyKind, type TurretKind, type WaveGroup,
} from './waveTuning';

/** Who shot an enemy down (for the end card's count: the turrets are meant to do about 65% of it). */
export type Shooter = 'flak' | 'lance' | 'blaze' | 'john';
export const SHOOTERS: readonly Shooter[] = ['flak', 'lance', 'blaze', 'john'];
export type WaveState = 'idle' | 'incoming' | 'running' | 'won' | 'lost';

const TWO_PI = Math.PI * 2;
const DEG = Math.PI / 180;
/** The glass: an enemy whose middle comes this close to the city's middle has reached it. */
const IMPACT_RADIUS = DOME_RADIUS * IMPACT_RADIUS_SHARE;
const SECTION_ANGLE = TWO_PI / DOME_SECTIONS;

/** The shortest turn from angle a to angle b, radians (-PI .. PI). */
export function angleBetween(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** One enemy in the pool. `live` false: free, waiting to be used again. */
export class Enemy {
  /** Its place in the pool (never changes); the auto-aim's "target number". */
  readonly slot: number;
  readonly kind: EnemyKind;
  live = false;
  /** Through a broken section: inside the dome, going for the core. */
  inside = false;
  /** A new number each time the slot is used, so a turret can tell its target from the next one in the same slot. */
  id = 0;
  readonly pos = new THREE.Vector3();
  /** How it moved last frame, metres a second (turrets lead their shots by it; it is drawn facing it). */
  readonly vel = new THREE.Vector3();
  /** Where it is on its straight line in (the sway is added to this), the line's way, and the two ways it sways. */
  readonly line = new THREE.Vector3();
  readonly dir = new THREE.Vector3();
  readonly side = new THREE.Vector3();
  readonly lift = new THREE.Vector3();
  hp = 0;
  hpMax = 0;
  /** The section it flies at. */
  section = 0;
  /** Its sway's phase, how long it has lived, and a hit's flash (1 just hit, fading). */
  phase = 0;
  age = 0;
  flash = 0;
  // inside the dome: its circle round the core
  orbitAngle = 0;
  orbitRadius = 0;
  orbitHeight = 0;
  orbitWay = 1;
  onOrbit = false;
  zapIn = 0;

  constructor(slot: number, kind: EnemyKind) { this.slot = slot; this.kind = kind; }
}

/** One flak shell in the pool. */
interface Shell { live: boolean; readonly pos: THREE.Vector3; readonly vel: THREE.Vector3; fuse: number }

/** One rooftop turret. */
export class Turret {
  readonly kind: TurretKind;
  /** Its gun's pivot (on the roof, gunHeight up), and its direction from the city's middle (what it covers is round it). */
  readonly pos: THREE.Vector3;
  readonly azimuth: number;
  readonly section: number;
  /** Where it points now: yaw as a heroine's (0 = +Z), pitch up from level. */
  yaw: number;
  pitch = 0.3;
  /** Its target: the slot, and that enemy's id (-1 none). */
  target = -1;
  targetId = -1;
  retargetIn = 0;
  /** Its aim is on its target now (it fires only then). */
  onTarget = false;
  // FLAK: shells left in this burst, and seconds until the next may go; seconds since it last fired (the muzzle flash)
  shotsLeft: number = FLAK.burst;
  cooldown = 0;
  sinceFired = 99;
  /** Which of its two barrels fires next (the view flashes that one). */
  barrel = 0;
  // LANCE: seconds the beam has held this target (its damage ramps), whether it is lit, and where it ends
  ramp = 0;
  beam = false;
  readonly beamTo = new THREE.Vector3();
  /** Enemies it has shot down this wave. */
  downed = 0;

  constructor(kind: TurretKind, pad: THREE.Vector3, section: number) {
    this.kind = kind;
    this.pos = pad.clone().setY(pad.y + TURRETS.gunHeight);
    this.azimuth = azimuthOf(pad.x, pad.z);
    this.section = section;
    this.yaw = this.azimuth;
  }

  /** Does it cover the sky in this compass direction (from the city's middle)? */
  covers(azimuth: number): boolean {
    return Math.abs(angleBetween(this.azimuth, azimuth)) <= TURRETS.arcDegrees * DEG;
  }
}

/** What the drawing and the sound are told as it happens (all optional; the vectors are the sim's own: read, do not keep). */
export interface WaveEvents {
  spawned?(e: Enemy): void;
  /** An enemy slammed into a section (it is gone). */
  impact?(at: THREE.Vector3, e: Enemy, section: number): void;
  /** A section's glass broke. */
  shattered?(section: number, at: THREE.Vector3): void;
  /** An enemy went through a broken section into the dome. */
  entered?(e: Enemy): void;
  /** An enemy was hit but not downed, or downed (by whom). */
  hurt?(e: Enemy, by: Shooter, at: THREE.Vector3): void;
  downed?(e: Enemy, by: Shooter): void;
  flakFired?(t: Turret, from: THREE.Vector3): void;
  flakBurst?(at: THREE.Vector3): void;
  /** An enemy circling the core zapped it. */
  coreZapped?(from: THREE.Vector3, e: Enemy): void;
  /** A broken section is sealed again (her repair). */
  sealed?(section: number): void;
  /** The core fell: the wave is lost. */
  coreFell?(): void;
  /** The wave's state changed. */
  state?(now: WaveState): void;
}

/** One enemy still to come: when, what, and which group (its section is chosen when the group's time comes). */
interface Pending { at: number; kind: EnemyKind; group: number; done: boolean }

/** What the end card counts. */
export interface WaveStats {
  downed: Record<Shooter, number>;
  /** Enemies that reached the glass and hit it. */
  rammed: number;
  /** HP taken off the dome, all sections together. */
  domeDamage: number;
  /** Times a section was broken. */
  breaches: number;
  /** Enemies that got inside. */
  gotIn: number;
  /** HP the core lost. */
  coreDamage: number;
}

export class WaveSim {
  readonly enemies: readonly Enemy[];
  readonly turrets: readonly Turret[];
  readonly shells: readonly Shell[];
  state: WaveState = 'idle';
  /** Seconds since the first group's clock started (negative during 'incoming'). */
  clock = 0;
  /** The city core's health. */
  coreHp: number = CORE.hp;
  /** 1 just after the core was zapped, fading. */
  coreFlash = 0;
  /** How many enemies the wave sends in all, how many have come so far. */
  readonly total: number;
  spawned = 0;
  stats: WaveStats = WaveSim.noStats();
  /** Each section's sealing progress while it is broken (HP put in toward REPAIR.sealAt). */
  private readonly patch = new Float32Array(DOME_SECTIONS);
  private readonly pending: Pending[];
  private readonly groupSection: number[];
  private nextId = 1;
  private nextShell = 0;
  /** The enemy her auto-aim had last frame (it keeps a little bonus, so she does not flick between two). */
  private aimed = -1;
  // (scratch vectors: nothing is made inside the loop)
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly hit = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  /**
   * @param sections  the dome's twelve sections (dome.ts): their HP is the dome's health, and its glass shows it
   * @param pads      the twelve roof pads (city.ts `turretPads`, pads[i].section === i)
   * @param random    0..1 random numbers (the game's own Math.random; the simulation a seeded one)
   */
  constructor(readonly sections: readonly DomeSection[], pads: readonly { position: THREE.Vector3; section: number }[],
    private readonly random: () => number = Math.random, private readonly events: WaveEvents = {}) {
    const enemies: Enemy[] = [];
    for (const kind of ['wisp', 'tank'] as const) for (let i = 0; i < ENEMY_POOL[kind]; i++) enemies.push(new Enemy(enemies.length, kind));
    this.enemies = enemies;
    this.turrets = (['flak', 'lance'] as const).map((kind) => {
      const pad = pads.find((p) => p.section === TURRETS.pads[kind]) ?? pads[0];
      return new Turret(kind, pad.position, pad.section);
    });
    const shells: Shell[] = [];
    for (let i = 0; i < FLAK.pool; i++) shells.push({ live: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), fuse: 0 });
    this.shells = shells;
    // (the whole wave's list, made once: its members' times, a group's members a little apart)
    this.pending = [];
    WAVE_ONE.forEach((group, g) => {
      let at = group.at;
      const kinds: EnemyKind[] = [];
      for (let i = 0; i < group.tank; i++) kinds.push('tank');
      for (let i = 0; i < group.wisp; i++) kinds.push('wisp');
      // (tanks first: the wisps catch them up and they arrive together)
      for (const kind of kinds) {
        this.pending.push({ at, kind, group: g, done: false });
        at += SPAWN.apart[0] + 0.5 * (SPAWN.apart[1] - SPAWN.apart[0]);
      }
    });
    this.total = this.pending.length;
    this.groupSection = WAVE_ONE.map(() => -1);
  }

  static noStats(): WaveStats {
    return { downed: { flak: 0, lance: 0, blaze: 0, john: 0 }, rammed: 0, domeDamage: 0, breaches: 0, gotIn: 0, coreDamage: 0 };
  }

  // ---- The wave's life ------------------------------------------------------------------------------------------

  /** START WAVE (and "Try again"): the dome and the core made whole, nothing in the sky, the warning, then the groups. */
  start(): void {
    this.clear();
    for (const s of this.sections) s.repair();
    this.patch.fill(0);
    this.coreHp = CORE.hp;
    this.coreFlash = 0;
    this.stats = WaveSim.noStats();
    for (const t of this.turrets) { t.downed = 0; t.target = -1; t.targetId = -1; t.beam = false; t.ramp = 0; t.shotsLeft = FLAK.burst; t.cooldown = 0; }
    for (const p of this.pending) p.done = false;
    this.groupSection.fill(-1);
    this.spawned = 0;
    this.clock = -INCOMING_SECONDS;
    this.setState('incoming');
  }

  /** Back to before the wave (the end card closed): the dome as it was left, the sky empty. */
  stand(): void {
    this.clear();
    this.setState('idle');
  }

  /** Is a wave going on (warning or running)? */
  get active(): boolean { return this.state === 'incoming' || this.state === 'running'; }
  /** Enemies in the air now, and of them inside the dome. */
  get liveCount(): number { let n = 0; for (const e of this.enemies) if (e.live) n++; return n; }
  get insideCount(): number { let n = 0; for (const e of this.enemies) if (e.live && e.inside) n++; return n; }
  /** Enemies still to deal with: in the air, or still to come. */
  get leftCount(): number { return this.liveCount + (this.total - this.spawned); }

  private setState(now: WaveState): void {
    if (now === this.state) return;
    this.state = now;
    this.events.state?.(now);
  }

  /** Everything in the sky let go (back to the pool). */
  private clear(): void {
    for (const e of this.enemies) e.live = false;
    for (const s of this.shells) s.live = false;
    for (const t of this.turrets) { t.target = -1; t.targetId = -1; t.beam = false; t.onTarget = false; }
    this.aimed = -1;
  }

  // ---- Each frame ---------------------------------------------------------------------------------------------

  update(dt: number): void {
    if (dt <= 0) return;
    this.coreFlash = Math.max(0, this.coreFlash - dt * 2.5);
    for (const e of this.enemies) if (e.live) e.flash = Math.max(0, e.flash - dt * 5);
    for (const t of this.turrets) t.sinceFired += dt;
    if (!this.active) {
      // (after a wave the turrets come to rest; the sky is empty)
      for (const t of this.turrets) { t.beam = false; t.pitch += (0.35 - t.pitch) * Math.min(1, dt); }
      this.moveShells(dt);
      return;
    }
    this.clock += dt;
    if (this.state === 'incoming' && this.clock >= 0) this.setState('running');
    if (this.state !== 'running') return;
    this.spawnDue();
    for (const e of this.enemies) if (e.live) (e.inside ? this.moveInside(e, dt) : this.moveOutside(e, dt));
    for (const t of this.turrets) this.stepTurret(t, dt);
    this.moveShells(dt);
    if (this.coreHp <= 0) {
      this.coreHp = 0;
      this.events.coreFell?.();
      this.clear();
      this.setState('lost');
    } else if (this.spawned >= this.total && this.liveCount === 0) {
      this.setState('won');
    }
  }

  // ---- Enemies ------------------------------------------------------------------------------------------------

  /** The groups whose time has come: each member takes a free enemy of its kind from the pool (or waits for one). */
  private spawnDue(): void {
    for (const p of this.pending) {
      if (p.done || p.at > this.clock) continue;
      if (this.groupSection[p.group] < 0) this.groupSection[p.group] = this.sectionFor(WAVE_ONE[p.group]);
      const e = this.freeEnemy(p.kind);
      if (!e) continue;   // (the pool is full: it comes as soon as one is free)
      p.done = true;
      this.spawned++;
      this.launch(e, this.groupSection[p.group]);
    }
  }

  private freeEnemy(kind: EnemyKind): Enemy | null {
    for (const e of this.enemies) if (!e.live && e.kind === kind) return e;
    return null;
  }

  /** Which section a group goes for (see WAVE_ONE): by what it is for, or once a section is broken, often that one. */
  sectionFor(group: WaveGroup): number {
    const broken: number[] = [], gaps: number[] = [];
    for (const s of this.sections) {
      if (s.shattered) broken.push(s.index);
      const centre = (s.index + 0.5) * SECTION_ANGLE;
      if (!this.turrets.some((t) => t.covers(centre))) gaps.push(s.index);
    }
    const pickOf = (list: number[]): number => list[Math.floor(this.random() * list.length) % list.length];
    if (broken.length && (group.aim === 'breach' || this.random() < BREACH_PULL)) return pickOf(broken);
    if (group.aim === 'gap' || group.aim === 'breach') return gaps.length ? pickOf(gaps) : Math.floor(this.random() * DOME_SECTIONS);
    if (group.aim === 'flak' || group.aim === 'lance') {
      const turret = this.turrets.find((t) => t.kind === group.aim);
      const mine = this.sections.filter((s) => turret?.covers((s.index + 0.5) * SECTION_ANGLE)).map((s) => s.index);
      if (mine.length) return pickOf(mine);
    }
    return Math.floor(this.random() * DOME_SECTIONS) % DOME_SECTIONS;
  }

  /**
   * An enemy sets off: from out in the sky (SPAWN), at a slant to its section, on a straight line to a point on that
   * section's glass, swaying either side of the line as it comes.
   */
  private launch(e: Enemy, section: number): void {
    const r = this.random, tune = ENEMIES[e.kind];
    const az = (section + 0.5) * SECTION_ANGLE + (r() - 0.5) * SECTION_ANGLE * 0.85;
    const up = (SPAWN.elevationDegrees[0] + r() * (SPAWN.elevationDegrees[1] - SPAWN.elevationDegrees[0])) * DEG;
    // the point on the glass it flies at
    this.a.set(Math.sin(az) * Math.cos(up), Math.sin(up), Math.cos(az) * Math.cos(up)).multiplyScalar(IMPACT_RADIUS);
    // where it starts
    const from = az + (r() - 0.5) * 2 * SPAWN.slantDegrees * DEG;
    const out = SPAWN.distance[0] + r() * (SPAWN.distance[1] - SPAWN.distance[0]);
    e.line.set(Math.sin(from) * out, SPAWN.height[0] + r() * (SPAWN.height[1] - SPAWN.height[0]), Math.cos(from) * out);
    e.dir.copy(this.a).sub(e.line).normalize();
    e.side.crossVectors(e.dir, this.up).normalize();
    e.lift.crossVectors(e.side, e.dir).normalize();
    e.pos.copy(e.line);
    e.vel.copy(e.dir).multiplyScalar(tune.speed);
    e.hp = e.hpMax = tune.hp;
    e.section = section;
    e.phase = r() * TWO_PI;
    e.age = 0;
    e.flash = 0;
    e.inside = false;
    e.onOrbit = false;
    e.id = this.nextId++;
    e.live = true;
    this.events.spawned?.(e);
  }

  /** Outside: along its line, swaying (less and less as it nears the glass, so it hits where it aimed). */
  private moveOutside(e: Enemy, dt: number): void {
    const tune = ENEMIES[e.kind];
    e.age += dt;
    e.line.addScaledVector(e.dir, tune.speed * dt);
    e.phase += tune.swayRate * dt;
    const fade = clamp((e.line.length() - IMPACT_RADIUS) / 50, 0, 1);
    this.a.copy(e.pos);
    e.pos.copy(e.line)
      .addScaledVector(e.side, Math.sin(e.phase) * tune.sway * fade)
      .addScaledVector(e.lift, Math.sin(e.phase * 0.7 + 1.3) * tune.sway * 0.5 * fade);
    e.vel.copy(e.pos).sub(this.a).divideScalar(dt);
    if (e.pos.length() <= IMPACT_RADIUS + tune.radius * 0.3) this.reachGlass(e);
  }

  /** At the glass: a whole section is hit (the enemy is spent); a broken one lets it straight through. */
  private reachGlass(e: Enemy): void {
    const index = sectionIndexAt(azimuthOf(e.pos.x, e.pos.z));
    const section = this.sections[index];
    if (section.shattered) {
      e.inside = true;
      e.onOrbit = false;
      // (it heads in toward the core along the way it came, then circles it, some one way and some the other)
      e.orbitAngle = azimuthOf(e.pos.x, e.pos.z);
      e.orbitRadius = CORE.orbit[0] + this.random() * (CORE.orbit[1] - CORE.orbit[0]);
      e.orbitHeight = CORE.orbitHeight[0] + this.random() * (CORE.orbitHeight[1] - CORE.orbitHeight[0]);
      e.orbitWay = this.random() < 0.5 ? -1 : 1;
      e.zapIn = 0.6 + this.random() * ENEMIES[e.kind].zapEvery;
      this.stats.gotIn++;
      this.events.entered?.(e);
      return;
    }
    const damage = Math.min(section.hp, ENEMIES[e.kind].domeDamage);
    section.damage(ENEMIES[e.kind].domeDamage);
    this.stats.rammed++;
    this.stats.domeDamage += damage;
    e.live = false;
    this.events.impact?.(e.pos, e, index);
    if (section.shattered) {
      this.stats.breaches++;
      this.patch[index] = 0;
      this.events.shattered?.(index, e.pos);
    }
  }

  /** Inside: in toward its circle round the core, then round it, zapping it now and then. */
  private moveInside(e: Enemy, dt: number): void {
    const tune = ENEMIES[e.kind];
    e.age += dt;
    e.phase += dt * 2;
    this.a.copy(e.pos);
    if (e.onOrbit) e.orbitAngle += e.orbitWay * (tune.insideSpeed / e.orbitRadius) * dt;
    // the point on its circle it is going for (with a slow bob)
    this.b.set(Math.sin(e.orbitAngle) * e.orbitRadius, CORE.height + e.orbitHeight + Math.sin(e.phase) * 1.2, Math.cos(e.orbitAngle) * e.orbitRadius);
    if (!e.onOrbit) {
      this.c.copy(this.b).sub(e.pos);
      const away = this.c.length();
      const step = tune.insideSpeed * 1.6 * dt;   // (it dives in faster than it circles)
      if (away <= step + 0.5) e.onOrbit = true;
      else e.pos.addScaledVector(this.c, step / away);
    }
    if (e.onOrbit) e.pos.lerp(this.b, Math.min(1, dt * 6));
    e.vel.copy(e.pos).sub(this.a).divideScalar(dt);
    if (!e.onOrbit) return;
    e.zapIn -= dt;
    if (e.zapIn <= 0) {
      e.zapIn = tune.zapEvery * (0.85 + this.random() * 0.3);
      const hurt = Math.min(this.coreHp, tune.coreDamage);
      this.coreHp -= tune.coreDamage;
      this.stats.coreDamage += hurt;
      this.coreFlash = 1;
      this.events.coreZapped?.(e.pos, e);
    }
  }

  /** Damage an enemy (by whom, where it was hit); at 0 it is downed and goes back to the pool. */
  hurt(e: Enemy, amount: number, by: Shooter, at: THREE.Vector3 = e.pos): void {
    if (!e.live || amount <= 0) return;
    e.hp -= amount;
    e.flash = 1;
    if (e.hp > 0) { this.events.hurt?.(e, by, at); return; }
    e.live = false;
    this.stats.downed[by]++;
    for (const t of this.turrets) if (t.kind === by) t.downed++;
    this.events.downed?.(e, by);
  }

  // ---- Turrets --------------------------------------------------------------------------------------------------

  /**
   * Can this turret shoot at this enemy: in its range, in the sky it covers, and OUTSIDE the glass (inside the dome a
   * roof gun would hit the city: what gets in is the heroine's to stop; TURRETS).
   */
  private canShoot(t: Turret, e: Enemy): boolean {
    if (!e.live || e.inside) return false;
    const range = t.kind === 'flak' ? FLAK.range : LANCE.range;
    if (e.pos.distanceToSquared(t.pos) > range * range) return false;
    return t.covers(azimuthOf(e.pos.x, e.pos.z));
  }

  /**
   * A turret's target. FLAK goes for the thickest knot of enemies (one burst catches several), and of those the one
   * nearest the glass; the LANCE keeps its beam on what it has (its damage ramps up the longer it holds) and otherwise
   * takes the nearest.
   */
  private chooseTarget(t: Turret): void {
    const held = t.target >= 0 ? this.enemies[t.target] : null;
    if (t.kind === 'lance' && held && held.id === t.targetId && this.canShoot(t, held)) return;
    let best = -1, bestScore = -Infinity;
    for (const e of this.enemies) {
      if (!this.canShoot(t, e)) continue;
      let score: number;
      if (t.kind === 'flak') {
        let near = 0;
        for (const o of this.enemies) if (o.live && o !== e && o.pos.distanceToSquared(e.pos) < 81) near++;
        score = near * 10 - (e.pos.length() - IMPACT_RADIUS) * 0.1;
      } else score = -e.pos.distanceTo(t.pos);
      if (score > bestScore) { bestScore = score; best = e.slot; }
    }
    if (best !== t.target) t.ramp = 0;
    t.target = best;
    t.targetId = best >= 0 ? this.enemies[best].id : -1;
  }

  /**
   * Where to aim at an enemy: where it will be when a shell gets there (flak), or where it is (the beam). The flak
   * leads it along its LINE, not its sway of the moment (the sway turns back and forth: led by it, shells went wide).
   */
  private leadPoint(t: Turret, e: Enemy, out: THREE.Vector3): number {
    out.copy(e.pos);
    if (t.kind === 'lance') return 0;
    const speed = ENEMIES[e.kind].speed;
    let flight = 0;
    for (let i = 0; i < 3; i++) {
      flight = out.distanceTo(t.pos) / FLAK.shellSpeed;
      out.copy(e.pos).addScaledVector(e.dir, speed * flight);
    }
    return flight;
  }

  private stepTurret(t: Turret, dt: number): void {
    t.retargetIn -= dt;
    const held = t.target >= 0 ? this.enemies[t.target] : null;
    if (t.retargetIn <= 0 || !held || held.id !== t.targetId || !held.live) { this.chooseTarget(t); t.retargetIn = 0.25; }
    const e = t.target >= 0 ? this.enemies[t.target] : null;
    t.beam = false;
    t.onTarget = false;
    if (!e || !e.live) { t.ramp = 0; return; }
    const flight = this.leadPoint(t, e, this.a);
    // turn toward it, no faster than the turret turns
    const dx = this.a.x - t.pos.x, dy = this.a.y - t.pos.y, dz = this.a.z - t.pos.z;
    const wantYaw = Math.atan2(dx, dz), wantPitch = Math.atan2(dy, Math.hypot(dx, dz));
    const most = TURRETS.turnRate * dt;
    const turnYaw = angleBetween(t.yaw, wantYaw);
    t.yaw += clamp(turnYaw, -most, most);
    t.pitch += clamp(wantPitch - t.pitch, -most, most);
    const off = Math.hypot(angleBetween(t.yaw, wantYaw) * Math.cos(t.pitch), wantPitch - t.pitch);
    t.onTarget = off <= TURRETS.onTargetDegrees * DEG;
    if (t.kind === 'lance') {
      if (!t.onTarget) { t.ramp = Math.max(0, t.ramp - dt * 2); return; }
      t.beam = true;
      t.beamTo.copy(e.pos);
      const dps = LANCE.dpsFrom + (LANCE.dpsTo - LANCE.dpsFrom) * Math.min(1, t.ramp / LANCE.rampSeconds);
      t.ramp += dt;
      this.hurt(e, dps * dt, 'lance', e.pos);
      return;
    }
    // FLAK: a burst of shells while on target, then a pause
    t.cooldown -= dt;
    if (!t.onTarget || t.cooldown > 0) return;
    this.fireShell(t, flight);
    t.shotsLeft--;
    if (t.shotsLeft > 0) t.cooldown = FLAK.shellGap;
    else { t.shotsLeft = FLAK.burst; t.cooldown = FLAK.reload; }
  }

  /** One flak shell from the muzzle along where the turret points, set to burst when it reaches its target's point. */
  private fireShell(t: Turret, flight: number): void {
    const s = this.shells[this.nextShell];
    this.nextShell = (this.nextShell + 1) % this.shells.length;
    const cp = Math.cos(t.pitch);
    s.vel.set(Math.sin(t.yaw) * cp, Math.sin(t.pitch), Math.cos(t.yaw) * cp).multiplyScalar(FLAK.shellSpeed);
    s.pos.copy(t.pos).addScaledVector(s.vel, 1.8 / FLAK.shellSpeed);
    s.fuse = Math.max(0.05, flight);
    s.live = true;
    t.sinceFired = 0;
    t.barrel = 1 - t.barrel;
    this.events.flakFired?.(t, s.pos);
  }

  private moveShells(dt: number): void {
    for (const s of this.shells) {
      if (!s.live) continue;
      s.pos.addScaledVector(s.vel, dt);
      s.fuse -= dt;
      let burst = s.fuse <= 0;
      if (!burst) {
        for (const e of this.enemies) {
          const reach = FLAK.proximity + ENEMIES[e.kind].radius;
          if (e.live && e.pos.distanceToSquared(s.pos) < reach * reach) { burst = true; break; }
        }
      }
      if (!burst) continue;
      s.live = false;
      this.events.flakBurst?.(s.pos);
      for (const e of this.enemies) {
        if (!e.live) continue;
        const d = e.pos.distanceTo(s.pos) - ENEMIES[e.kind].radius * 0.5;
        if (d < FLAK.splash) this.hurt(e, FLAK.damage * (1 - 0.5 * Math.max(0, d) / FLAK.splash), 'flak', s.pos);
      }
    }
  }

  // ---- Her guns and John's --------------------------------------------------------------------------------------

  /**
   * A shot from `from` toward `to` (her muzzle and her aim): the first enemy near enough its line is hit. Returns where
   * (the sim's own vector: read it at once), or null for a miss. A shot strays a little (GUN.spreadDegrees), and an
   * enemy counts as hit a little way out from its body (GUN.assist): on a phone the aim is a thumb's.
   */
  shoot(from: THREE.Vector3, to: THREE.Vector3, by: Shooter): THREE.Vector3 | null {
    if (this.state !== 'running') return null;
    const dir = this.a.copy(to).sub(from);
    if (dir.lengthSq() < 1e-6) return null;
    dir.normalize();
    // (the stray: a small random turn of the line)
    const spread = GUN.spreadDegrees * DEG;
    this.b.set(this.random() - 0.5, this.random() - 0.5, this.random() - 0.5).multiplyScalar(2 * spread);
    dir.add(this.b).normalize();
    let best: Enemy | null = null, bestAlong: number = GUN.reach;
    for (const e of this.enemies) {
      if (!e.live) continue;
      this.c.copy(e.pos).sub(from);
      const along = this.c.dot(dir);
      if (along <= 0 || along >= bestAlong) continue;
      const r = ENEMIES[e.kind].radius * GUN.assist;
      if (this.c.lengthSq() - along * along <= r * r) { best = e; bestAlong = along; }
    }
    if (!best) return null;
    this.hit.copy(from).addScaledVector(dir, bestAlong);
    this.hurt(best, GUN.damage, by, this.hit);
    return this.hit;
  }

  /**
   * HER AUTO-AIM, ON THE ENEMIES: the one most in front of someone at (x, z) facing `yaw`, within GUN.autoReach; a
   * little more for one nearer, FIRST one inside the dome (it is at the core, and the turrets cannot shoot it), and a
   * little for the one she already aims at (so she does not flick between two). -1: none.
   */
  pick(x: number, z: number, yaw: number): number {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let best = -1, bestScore = -Infinity;
    for (const e of this.enemies) {
      if (!e.live) continue;
      const dx = e.pos.x - x, dz = e.pos.z - z;
      const far = Math.hypot(dx, dz, e.pos.y - 1.5);
      if (far > GUN.autoReach) continue;
      const score = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1) + 0.4 * (1 - far / GUN.autoReach)
        + (e.inside ? 1.2 : 0) + (e.slot === this.aimed ? 0.1 : 0);
      if (score > bestScore) { bestScore = score; best = e.slot; }
    }
    this.aimed = best;
    return best;
  }

  // ---- Her repair ----------------------------------------------------------------------------------------------

  /**
   * The section she could repair standing at (x, z): within REPAIR.reach of the glass, the one over her or a neighbour
   * whose edge is within a few metres along the wall, the most hurt of them; -1 if none of them is hurt.
   */
  repairableAt(x: number, z: number): number {
    const away = Math.hypot(x, z);
    if (away < DOME_RADIUS - REPAIR.reach) return -1;
    const az = azimuthOf(x, z), here = sectionIndexAt(az);
    let best = -1, worst = SECTION_MAX_HP;
    for (const offset of [0, -1, 1]) {
      const index = (here + offset + DOME_SECTIONS) % DOME_SECTIONS;
      if (offset !== 0) {
        // (a neighbour: only if its edge is within 6 m of her along the wall)
        const edge = offset > 0 ? (here + 1) * SECTION_ANGLE : here * SECTION_ANGLE;
        if (Math.abs(angleBetween(az, edge)) * away > 6) continue;
      }
      const hp = this.sections[index].hp;
      if (hp < worst) { worst = hp; best = index; }
    }
    return best;
  }

  /**
   * Repair a section for `dt` seconds: a broken one is first SEALED (REPAIR.sealAt HP put in, then its glass is back
   * and nothing more gets through), then healed to full. Returns how far it has come: 0..1 while sealing, then its
   * health 0..1.
   */
  repair(index: number, dt: number): { sealing: boolean; share: number } {
    const section = this.sections[index];
    if (section.shattered) {
      this.patch[index] += REPAIR.rate * dt;
      if (this.patch[index] >= REPAIR.sealAt) {
        this.patch[index] = 0;
        section.heal(REPAIR.sealAt);
        this.events.sealed?.(index);
        return { sealing: false, share: section.hp / SECTION_MAX_HP };
      }
      return { sealing: true, share: this.patch[index] / REPAIR.sealAt };
    }
    section.heal(REPAIR.rate * dt);
    return { sealing: false, share: section.hp / SECTION_MAX_HP };
  }

  // ---- For the HUD ring and the radar ---------------------------------------------------------------------------

  /** Seconds since the groups started coming (0 before). */
  get seconds(): number { return Math.max(0, this.clock); }
  /** Has a turret got this section's sky (its middle) covered? */
  coveredBy(section: number): TurretKind | null {
    const centre = (section + 0.5) * SECTION_ANGLE;
    return this.turrets.find((t) => t.covers(centre))?.kind ?? null;
  }
}
