// ============================================================================
// sim_wave.ts -- WAVE 1, PLAYED WITHOUT DRAWING ANYTHING, MANY TIMES (step 1a).
//
// The wave's own logic (src/mission/waveSim.ts: the enemies, the two rooftop turrets and their shells, the dome's
// sections, the city core) stepped 60 times a second, as the game steps it, on the town's own roof pads (city.ts), with
// a stand-in for the heroine (and John) firing in AUTO from the plaza: her bursts (3 shots, about a second apart, as
// world/burstFire.ts), 20 rounds a gun, a few seconds' reload, at the enemy her auto-aim picks (the game's `pick`).
// Each run is a different throw of the dice (a seed); it prints, for each way of playing, how often the wave is won,
// who shot the enemies down (the turrets are meant to do about 65% of the work: CLAUDE.md, COMMANDER DIRECTION), how
// much the dome lost, how often a section broke, and how long the wave lasted.
//
// RUN IT (from Game/; esbuild comes with Vite):
//   node_modules/.bin/esbuild scripts/sim_wave.ts --bundle --platform=node --format=esm --outfile=/tmp/sim_wave.mjs \
//     && node /tmp/sim_wave.mjs
// ============================================================================
import * as THREE from 'three';
import { createCity } from '../src/world/city';
import { Dome } from '../src/world/dome';
import { WaveSim, SHOOTERS, type Shooter } from '../src/mission/waveSim';
import { REPAIR } from '../src/mission/waveTuning';
import { DOME_RADIUS } from '../src/world/config';

const FRAME = 1 / 60;
const RUNS = 40;

/** A small repeatable random-number maker (as city.ts's): the same seed, the same run. */
function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stand-in heroine in AUTO: where she stands, her burst's timing, her rounds and reload (seconds). */
class Gunner {
  private wait = 0;
  private shots = 3;
  private rounds = 40;
  private reloadLeft = 0;
  /** The enemy she is turned to, and seconds before she is on a new one (her body turns: world/burstFire.ts waits). */
  private target = -1;
  private turning = 0;
  private readonly from = new THREE.Vector3();
  constructor(readonly name: Shooter, readonly x: number, readonly z: number, private readonly random: () => number) {}
  step(sim: WaveSim, dt: number): void {
    if (this.reloadLeft > 0) { this.reloadLeft -= dt; if (this.reloadLeft <= 0) this.rounds = 40; return; }
    this.wait -= dt;
    if (this.wait > 0) return;
    // (she turns to whatever is in front of her: here, anything, as AUTO turns her body to it)
    const target = sim.pick(this.x, this.z, Math.atan2(-this.x, -this.z));
    if (target < 0) { this.wait = 0.25; return; }
    if (target !== this.target) { this.target = target; this.turning = 0.45; }
    if (this.turning > 0) { this.turning -= dt; return; }
    this.from.set(this.x, 1.4, this.z);
    sim.shoot(this.from, sim.enemies[target].pos, this.name);
    this.rounds--;
    this.shots--;
    if (this.rounds <= 0) { this.reloadLeft = 4; this.shots = 3; this.wait = 0; return; }
    if (this.shots > 0) this.wait = 0.12 + this.random() * 0.06;
    else { this.shots = 3; this.wait = 0.8 + this.random() * 0.4; }
  }
}

interface Way { name: string; gunners: (random: () => number) => Gunner[]; repairs: boolean }
const WAYS: Way[] = [
  { name: 'turrets alone', gunners: () => [], repairs: false },
  { name: 'Blaze in the plaza', gunners: (r) => [new Gunner('blaze', 0, 9, r)], repairs: false },
  { name: 'Blaze + John in the plaza', gunners: (r) => [new Gunner('blaze', 0, 9, r), new Gunner('john', 1.4, 8.4, r)], repairs: false },
  { name: 'Blaze, who runs out and repairs a breach', gunners: (r) => [new Gunner('blaze', 0, 9, r)], repairs: true },
];

const city = createCity();
const pct = (n: number, of: number): string => `${of ? Math.round((n / of) * 100) : 0}%`;

for (const way of WAYS) {
  let won = 0, seconds = 0, breaches = 0, runsBroken = 0, domeDamage = 0, coreLeft = 0, gotIn = 0, rammed = 0;
  const downed: Record<Shooter, number> = { flak: 0, lance: 0, blaze: 0, john: 0 };
  const lostSections: number[] = [];
  for (let run = 0; run < RUNS; run++) {
    const random = makeRandom(1000 + run);
    const dome = Dome.sectionsOnly();
    const sim = new WaveSim(dome.sections, city.turretPads, random);
    const gunners = way.gunners(random);
    // (her repair, in the last way: once a section breaks, she runs to it, 20 s from the plaza, then repairs it)
    let runTo = -1, runLeft = 0;
    sim.start();
    let t = 0;
    while (sim.active && t < 400) {
      sim.update(FRAME);
      // (running to a breach she does not fire; at it, repairing, she does)
      for (const g of gunners) if (!(way.repairs && runTo >= 0 && runLeft > 0 && g.name === 'blaze')) g.step(sim, FRAME);
      if (way.repairs) {
        if (runTo < 0) {
          const broken = sim.sections.find((s) => s.shattered);
          if (broken) { runTo = broken.index; runLeft = 20; }
        } else if (runLeft > 0) runLeft -= FRAME;
        else {
          sim.repair(runTo, FRAME);
          if (sim.sections[runTo].hp >= 100) runTo = -1;
        }
      }
      t += FRAME;
    }
    if (sim.state === 'won') won++;
    seconds += sim.seconds;
    breaches += sim.stats.breaches;
    if (sim.stats.breaches > 0) runsBroken++;
    domeDamage += sim.stats.domeDamage;
    coreLeft += sim.coreHp;
    gotIn += sim.stats.gotIn;
    rammed += sim.stats.rammed;
    for (const s of SHOOTERS) downed[s] += sim.stats.downed[s];
    for (const s of sim.sections) if (s.hp <= 0) lostSections.push(s.index);
  }
  const allDowned = SHOOTERS.reduce((n, s) => n + downed[s], 0);
  const turrets = downed.flak + downed.lance;
  console.log(`\n== ${way.name} (${RUNS} runs) ==`);
  console.log(`  won ${won} of ${RUNS} · wave lasted ${(seconds / RUNS).toFixed(0)} s on average`);
  console.log(`  shot down ${(allDowned / RUNS).toFixed(1)} a run: turrets ${pct(turrets, allDowned)} (flak ${pct(downed.flak, allDowned)}, lance ${pct(downed.lance, allDowned)}), Blaze ${pct(downed.blaze, allDowned)}, John ${pct(downed.john, allDowned)}`);
  console.log(`  reached the glass ${(rammed / RUNS).toFixed(1)} a run · dome lost ${(domeDamage / RUNS).toFixed(0)} HP a run (of 1200)`);
  console.log(`  a section broke in ${runsBroken} of ${RUNS} runs (${(breaches / RUNS).toFixed(2)} breaks a run) · got inside ${(gotIn / RUNS).toFixed(1)} a run · core left ${(coreLeft / RUNS).toFixed(0)} of 150`);
  if (lostSections.length) {
    const count = new Map<number, number>();
    for (const s of lostSections) count.set(s, (count.get(s) ?? 0) + 1);
    console.log(`  broken at the end: ${[...count].sort((a, b) => a[0] - b[0]).map(([s, n]) => `S${s + 1} x${n}`).join(', ')}`);
  }
}
console.log(`\n(the dome: ${DOME_RADIUS} m round; her repair ${REPAIR.rate} HP/s, sealed at ${REPAIR.sealAt} HP)`);
