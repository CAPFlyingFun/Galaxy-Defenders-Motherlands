// ============================================================================
// sim_training.ts -- TRAINING THAT IMPROVES BY ITSELF, MEASURED WITHOUT DRAWING ANYTHING (Joshua, 2026-11-28: "like how
// we have in Beyond Extinction (Godot) with automatic gradual improvements over time"; src/vitals/training.ts).
// The game's own pace (src/input/pace.ts), vitals (src/vitals/heroineVitals.ts) and training, stepped as main.ts steps
// them, through a TYPICAL MIX OF PLAY round after round (`ROUND` below, about 10 minutes: standing, walking, jogging,
// a few hills, short runs and sprints, a fight), in sessions of an hour. Prints:
//   1. what one round is made of, and how much of each XP an hour of it earns at the start
//   2. THE CURVE: fitness, endurance, recovery and strength after 15 min, 1, 2, 4, 10 and 25 hours of it, the cues
//      (level-ups) shown so far, and what that does to a sprint, a run and a jog to empty from full (her times grow)
//   3. one thing at a time for an hour (only jogging, only sprints with rests, only hills...): what trains what
//   4. the same mix for John (his own training; the same body rules, his own lungs and heart)
//   5. a check: at the starting training (fitness 20, no upgrades) her times are sim_physiology.ts's own
//   6. the keeping: a slider's value set and read back, a save and a load (no old cues shown again), the cues' gap, and
//      the keeper with a stand-in for the phone's storage (Mary's and John's apart, the old sliders' start, a save loaded back)
//
// HER SLOW CLOCKS ARE STOPPED in the play (gameHoursPerSecond 0: her gut and her sleepiness): she is kept fed, watered
// and awake, so the curve is the training alone, not hunger or a long day. Her FATIGUE (real minutes) runs as in the
// game, and each session starts her rested (a fresh body, her training carried over, as a save does).
//
// RUN IT (from Game/; esbuild comes with Vite, `@charb` is the builder's folder as in vite.config.ts):
//   node_modules/.bin/esbuild scripts/sim_training.ts --bundle --platform=node --format=esm \
//     --alias:@charb=../Char_B/src --outfile=/tmp/sim_training.mjs && node /tmp/sim_training.mjs
// (about 15 seconds: 50 hours of play in all, stepped 30 times a second)
// ============================================================================

import { Pace } from '../src/input/pace';
import { HeroineVitals, VITALS_TUNING, type HeroineBody } from '../src/vitals/heroineVitals';
import { DISCIPLINES, Training, TrainingCues, type Discipline } from '../src/vitals/training';
import { TrainingKeeper } from '../src/vitals/trainingKeeper';

/** The play is stepped at 30 a second (training does not mind the step: it counts seconds); the tests at 60, as sim_physiology. */
const PLAY_FRAME = 1 / 30;
const TEST_FRAME = 1 / 60;
const MARY: HeroineBody = { age: 30, weeks: 0 };
const JOHN: HeroineBody = { age: 32, weeks: 0, male: true };
const fmt = (s: number): string => (s < 60 ? `${s.toFixed(0)} s` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);

/** One part of a round: what she does, for how long (s), at which top pace (0 standing .. 4 sprint), up which slope, firing. */
type Part = readonly [what: string, seconds: number, pace: 0 | 1 | 2 | 3 | 4, grade: number, firing?: boolean];

/**
 * A TYPICAL ROUND OF PLAY, about 10 minutes, on the island: getting about, a hill or two, a chase, a fight. It goes
 * deep enough into her pool that at starting fitness she runs herself empty about once a round (and stands winded),
 * as a real session does now and then. The top pace is the one asked for; her body may hold her to less (winded, a
 * pace not yet back).
 */
const ROUND: readonly Part[] = [
  ['stand (looking round, the table)', 40, 0, 0],
  ['walk', 90, 1, 0],
  ['jog', 120, 2, 0],
  ['jog up 5%', 60, 2, 0.05],
  ['walk up 8%', 40, 1, 0.08],
  ['run', 30, 3, 0],
  ['sprint', 12, 4, 0],
  ['fight (standing, firing)', 45, 0, 0, true],
  ['walk', 25, 1, 0],
  ['jog', 60, 2, 0],
  ['run', 20, 3, 0],
  ['sprint', 8, 4, 0],
  ['stand', 30, 0, 0],
  ['walk down 5%', 20, 1, -0.05],
  ['jog down 4%', 20, 2, -0.04],
];
const ROUND_SECONDS = ROUND.reduce((sum, p) => sum + p[1], 0);

type Who = { pace: Pace; vitals: HeroineVitals; x: number; y: number };

/** A fresh, rested body with this training attached (or none: the tests), settled at rest for 20 s first. */
function fresh(body: HeroineBody, training: Training | null, frameS: number): Who {
  const vitals = new HeroineVitals(body);
  vitals.train(training);
  vitals.gameHoursPerSecond = 0;
  // (settling at rest trains nothing: no effort, a full pool)
  for (let i = 0; i < 20 / frameS; i++) vitals.step(frameS, { speed: 0, firing: false });
  return { pace: new Pace(), vitals, x: 0, y: 0 };
}

/** One frame, as main.ts does it: her pace from the push, her vitals (and so her training) from her speed and the ground. */
function frame(h: Who, frameS: number, push: number, grade: number, firing: boolean): void {
  h.pace.step(frameS, push, h.vitals.reading);
  const moved = h.pace.speed * frameS;
  h.x += moved;
  h.y += moved * grade;
  h.vitals.step(frameS, { speed: h.pace.speed, firing, ground: { x: h.x, z: 0, y: h.y } });
}

/**
 * PLAY: `seconds` of the round, over and over, in sessions of an hour (each a fresh, rested body: her training carried
 * over). `at` is called at each whole second of play.
 */
function play(body: HeroineBody, training: Training, seconds: number, rounds: readonly Part[] = ROUND, at?: (played: number) => void): void {
  let played = 0, nextSecond = 1;
  while (played < seconds - 1e-6) {
    const h = fresh(body, training, PLAY_FRAME);
    const sessionEnd = Math.min(seconds, played + 3600);
    let part = 0, partLeft = rounds[0][1];
    while (played < sessionEnd - 1e-6) {
      const [, , pace, grade, firing] = rounds[part];
      if (pace > 0) h.pace.ceiling = pace;
      frame(h, PLAY_FRAME, pace > 0 ? 1 : 0, grade, !!firing);
      played += PLAY_FRAME;
      partLeft -= PLAY_FRAME;
      if (partLeft <= 1e-6) { part = (part + 1) % rounds.length; partLeft += rounds[part][1]; }
      while (at && played >= nextSecond - 1e-6) { at(nextSecond); nextSecond++; }
    }
  }
}

/** How long a fresh, rested body with these values lasts from full to empty at a pace (sim_physiology.ts's `hold`). */
function toEmpty(body: HeroineBody, values: Record<Discipline, number>, pace: 2 | 3 | 4, most = 3600): number | null {
  const h = fresh(body, null, TEST_FRAME);
  h.vitals.fitness = values.fitness; h.vitals.endurance = values.endurance;
  h.vitals.recovery = values.recovery; h.vitals.strength = values.strength;
  h.pace.ceiling = pace;
  let t = 0;
  while (t < most && h.vitals.reading.stamina > 0.001) { frame(h, TEST_FRAME, 1, 0, false); t += TEST_FRAME; }
  // (null: still going when the test gave up, `most` seconds: she can keep that pace up as good as for ever)
  return t >= most - 1e-6 ? null : t;
}
const fmtOr = (s: number | null, most: number): string => (s === null ? `over ${fmt(most)}` : fmt(s));

const valuesOf = (t: Training): Record<Discipline, number> => ({ fitness: t.fitness, endurance: t.endurance, recovery: t.recovery, strength: t.strength });
const show = (v: Record<Discipline, number>): string =>
  `fitness ${(v.fitness * 100).toFixed(1).padStart(4)} · endurance ${(v.endurance * 100).toFixed(1).padStart(4)}% · recovery ${(v.recovery * 100).toFixed(1).padStart(4)}% · strength ${(v.strength * 100).toFixed(1).padStart(4)}%`;
const times = (body: HeroineBody, v: Record<Discipline, number>): string =>
  `sprint ${fmtOr(toEmpty(body, v, 4), 3600)} · run ${fmtOr(toEmpty(body, v, 3), 3600)} · jog ${fmtOr(toEmpty(body, v, 2, 3600), 3600)}`;

// ---- 1. The round, and an hour of it at the start --------------------------------------------------------------------
{
  console.log(`=== 1. A typical round of play, ${fmt(ROUND_SECONDS)} (then again), Mary, sessions of an hour ===`);
  for (const [what, s, pace, grade, firing] of ROUND) {
    console.log(`  ${String(s).padStart(3)} s  ${what}${grade ? ` (grade ${grade > 0 ? '+' : ''}${grade * 100}%)` : ''}${firing ? ' [firing]' : ''}  top pace ${['stand', 'walk', 'jog', 'run', 'sprint'][pace]}`);
  }
  // (one hour: the XP of each)
  const t = new Training();
  play(MARY, t, 3600);
  const xp = DISCIPLINES.map((d) => `${d} ${t.xpOf(d).toFixed(0)}`).join(' · ');
  console.log(`  XP from the first hour: ${xp}`);
  const T = VITALS_TUNING.training;
  console.log(`  halfways: ${DISCIPLINES.map((d) => `${d} ${T.halfway[d]}`).join(' · ')} (cap ${DISCIPLINES.map((d) => T.cap[d]).join(' / ')}, level step ${T.levelStep})`);
}

// ---- 2. The curve -------------------------------------------------------------------------------------------------------
const curve = (who: string, body: HeroineBody): void => {
  console.log(`\n=== ${who === 'Mary' ? '2' : '4'}. ${who}: the curve over a typical mix of play, and the times to empty from full ===`);
  const t = new Training();
  console.log(`  start    ${show(valuesOf(t))}`);
  console.log(`           ${times(body, valuesOf(t))}`);
  let cues = 0, last = 0;
  const marks = [15 * 60, 3600, 2 * 3600, 4 * 3600, 10 * 3600, 25 * 3600];
  for (const mark of marks) {
    play(body, t, mark - last, ROUND, () => { cues += t.takeLevelUps().length; });
    last = mark;
    const label = mark < 3600 ? `${mark / 60} min` : `${mark / 3600} h`;
    console.log(`  ${label.padEnd(8)} ${show(valuesOf(t))} · ${cues} cues`);
    console.log(`           ${times(body, valuesOf(t))}`);
  }
};
curve('Mary', MARY);

// ---- 3. One thing at a time for an hour -------------------------------------------------------------------------------
{
  console.log('\n=== 3. One thing at a time, an hour of it from the start (Mary): what trains what ===');
  const only: readonly (readonly [string, readonly Part[]])[] = [
    ['standing about', [['stand', 60, 0, 0]]],
    ['walking', [['walk', 60, 1, 0]]],
    ['jogging (on and on)', [['jog', 60, 2, 0]]],
    ['running, then walking it off', [['run', 90, 3, 0], ['walk', 90, 1, 0]]],
    ['sprints (15 s, then 45 s standing)', [['sprint', 15, 4, 0], ['stand', 45, 0, 0]]],
    ['sprints to empty, then rest', [['sprint', 45, 4, 0], ['stand', 75, 0, 0]]],
    ['walking up 8%, down again', [['walk up', 120, 1, 0.08], ['walk down', 120, 1, -0.08]]],
    ['jogging up 5%, walking down', [['jog up', 90, 2, 0.05], ['walk down', 90, 1, -0.05]]],
  ];
  for (const [what, rounds] of only) {
    const t = new Training();
    play(MARY, t, 3600, rounds);
    console.log(`  ${what.padEnd(36)} ${show(valuesOf(t))}`);
  }
  // (a whole pregnancy's weight carried: her pregnancy at full term walking, an hour)
  const t = new Training();
  play({ age: 28, weeks: 40 }, t, 3600, [['walk', 60, 1, 0]]);
  console.log(`  ${'walking at full term (week 40)'.padEnd(36)} ${show(valuesOf(t))}`);
}

// ---- 4. John --------------------------------------------------------------------------------------------------------------
curve('John', JOHN);

// ---- 5. The check: at the starting training, sim_physiology's own times ---------------------------------------------------
{
  console.log('\n=== 5. Check: at the starting training (fitness 20, no upgrades) ===');
  const start = valuesOf(new Training());
  console.log(`  Mary ${times(MARY, start)}   (sim_physiology.ts: sprint 41 s, run 2:01, jog 7:56)`);
  // (a body with a fresh Training attached, stepped through one sprint to empty: the same as one with none, to the frame)
  const a = fresh(MARY, new Training(), TEST_FRAME), b = fresh(MARY, null, TEST_FRAME);
  a.pace.ceiling = 4; b.pace.ceiling = 4;
  let diff = 0;
  for (let i = 0; i < 20 / TEST_FRAME; i++) {
    frame(a, TEST_FRAME, 1, 0, false); frame(b, TEST_FRAME, 1, 0, false);
    diff = Math.max(diff, Math.abs(a.vitals.reading.stamina - b.vitals.reading.stamina), Math.abs(a.vitals.reading.breathsPerMinute - b.vitals.reading.breathsPerMinute) / 50);
  }
  console.log(`  20 s of sprint with a fresh training attached vs none: most difference ${(diff * 100).toFixed(3)}% (it trains as she goes)`);
}

// ---- 6. The keeping ---------------------------------------------------------------------------------------------------------
{
  console.log('\n=== 6. The keeping ===');
  // (a slider's value, set and read back: the curve turned round)
  const t = new Training();
  t.setValue('fitness', 0.5); t.setValue('endurance', 0.25); t.setValue('recovery', 0.999); t.setValue('strength', 0);
  console.log(`  set fitness 50, endurance 25, recovery 100, strength 0 -> ${show(valuesOf(t))} · level-ups ${t.takeLevelUps().length}`);
  // (a save and a load: the same values, and no level-ups again)
  const back = new Training(JSON.parse(JSON.stringify(t.save())));
  console.log(`  saved and loaded                     -> ${show(valuesOf(back))} · level-ups ${back.takeLevelUps().length}`);
  // (the cues: at most one every cueGap seconds, the same one never twice in the queue)
  const cues = new TrainingCues();
  cues.push('Mary', 'fitness'); cues.push('Mary', 'fitness'); cues.push('John', 'endurance');
  const shown: string[] = [];
  for (let s = 0; s <= 12; s += 0.5) { const c = cues.next(s); if (c) shown.push(`${s} s ${c}`); }
  console.log(`  cues (gap ${VITALS_TUNING.training.cueGap} s): ${shown.join(' · ')}`);
  // (THE KEEPER, with a stand-in for the phone's storage: train Mary for a while, save, a new keeper loads her back)
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); }, clear: () => store.clear(), key: () => null, length: 0,
  } as Storage;
  store.set('gdm.trainFitness', '35');   // (an old TEST TOOLS slider setting: it starts a character with nothing saved)
  const keeper = new TrainingKeeper();
  const mary = keeper.attach('Blaze', new HeroineVitals(MARY)), john = keeper.attach('John', new HeroineVitals(JOHN));
  console.log(`  first start: Mary ${keeper.valuesOf('Blaze')!.fitness.toFixed(1)} fitness, John ${keeper.valuesOf('John')!.fitness.toFixed(1)} (both from the old slider's 35)`);
  keeper.saveAll();
  const written = JSON.stringify([...store.entries()].filter(([k]) => k.startsWith('gdm.training.')).map(([k]) => k));
  play(MARY, mary.training!, 1800);
  store.set('gdm.trainFitness', '80');   // (the slider moved later, for Mary: John's own save is not touched by it)
  keeper.saveAll();
  console.log(`  the first save writes both (${written}); then half an hour of Mary's play, saved again`);
  const again = new TrainingKeeper();
  again.attach('Blaze', new HeroineVitals(MARY)); again.attach('John', new HeroineVitals(JOHN));
  const m = again.valuesOf('Blaze')!, j = again.valuesOf('John')!;
  console.log(`  next start: Mary fitness ${m.fitness.toFixed(1)} endurance ${m.endurance.toFixed(1)}% (as she left them) · John fitness ${j.fitness.toFixed(1)} (his own save, not the old slider's 80)`);
  void john;
}
