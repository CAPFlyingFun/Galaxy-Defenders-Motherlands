// ============================================================================
// exercisePose.ts -- EXERCISE THAT MOVES (home life, step 2; Joshua, 2026-11-26: "Let's prioritize making John and Mary
// feel alive"; "I want you to do the poses and animations as it's game specific"). On the mat in the living room their
// mind has them exercise (mind/activities.ts `exercise`, 15-30 game minutes); this is what their body does meanwhile: a
// few ROUTINES in turn, each a loop of whole-body poses.
//
//   MARCH        marching on the spot, knees up in turn, arms swinging opposite
//   ARM CIRCLES  arms out to her sides, small circles forward
//   SQUATS       hips down and back, arms out in front, up again (her feet stay planted: footGround.ts bends her knees)
//   SIDE BENDS   arms up over her head, bending to one side, then the other
//   JACKS        jumping jacks: a hop, legs apart and arms up over her head, and back
//   STEP JACKS   (from 28 weeks pregnant, in place of jumping jacks) one leg stepped out to the side in turn, arms up, no hop
//   TWISTS       hands on her hips, her upper body turned to one side, then the other
//
// GENTLER from 28 weeks pregnant (`late`): no jumping (step jacks instead), shallower squats, knees lower marching, a
// little less of every bend, and her bump kept in mind (the squat's knees go wider round it).
//
// Each pose is written in a clinician's degrees with the builder's pose library (Char_B actor/bodyAngles.ts: the back
// bent forward 20, the hip flexed 60, the arm raised 90 out to her side), so it fits any body, by role, from its bind;
// fastHeroine.ts lays it over her pose by how far she is into it. What is not the pose's (her hips lowered for a squat,
// a hop) is said beside it. Pure: no three, no DOM.
// ============================================================================
import type { BodyAngles } from '@charb/actor/bodyAngles';

export type ExerciseKind = 'march' | 'armCircles' | 'squats' | 'sideBends' | 'jacks' | 'stepJacks' | 'twists';

/** Each routine's order in a session, its loop's length (seconds) and how hard it is (the vitals' workload, 0..1). */
export const ROUTINES: readonly { readonly kind: ExerciseKind; readonly loop: number; readonly loopLate: number; readonly work: number; readonly workLate: number }[] = [
  { kind: 'march', loop: 1.2, loopLate: 1.5, work: 0.45, workLate: 0.35 },
  { kind: 'armCircles', loop: 1.4, loopLate: 1.6, work: 0.3, workLate: 0.25 },
  { kind: 'squats', loop: 3.0, loopLate: 4.0, work: 0.55, workLate: 0.4 },
  { kind: 'sideBends', loop: 5.0, loopLate: 6.0, work: 0.25, workLate: 0.2 },
  { kind: 'jacks', loop: 1.1, loopLate: 2.2, work: 0.65, workLate: 0.4 },
  { kind: 'twists', loop: 3.0, loopLate: 3.6, work: 0.3, workLate: 0.25 },
];

/** GAME TUNING: how long each routine lasts before the next, real seconds, and the change from one to the next. */
export const EXERCISE = { routineSeconds: 24, changeSeconds: 0.8 } as const;

/** One moment of a routine: her pose, and what goes with it. */
export interface ExerciseMoment {
  readonly angles: BodyAngles;
  /** her hips lowered by this share of her leg (her feet kept planted: a squat) */
  readonly drop: number;
  /** her whole body lifted off the floor, metres (a jumping jack's hop) */
  readonly hop: number;
  /** her legs as the pose has them, not held to the floor by her feet (a knee up, legs apart): 0..1 */
  readonly legsFree: number;
}

const wave = (phase: number, offset = 0): number => Math.sin(2 * Math.PI * (phase + offset));
const ease = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));

/**
 * HER POSE `phase` of the way (0..1) through one loop of a routine; `late`: from 28 weeks pregnant; `bump` her belly
 * (0 none .. 2 at 200 %): her arms and knees kept round it.
 */
export function exerciseMoment(kind: ExerciseKind, phase: number, late: boolean, bump: number): ExerciseMoment {
  const k = late ? 0.75 : 1;
  const round = Math.min(2, Math.max(0, bump));
  switch (kind) {
    case 'march': {
      // (each knee up in its half of the loop, the other leg standing; the opposite arm forward)
      const left = Math.max(0, wave(phase)), right = Math.max(0, -wave(phase)), lift = late ? 42 : 62;
      const knee = (s: number): { flex: number; abduct: number; knee: number; ankle: number } => ({ flex: lift * s, abduct: 3 + 8 * round * s, knee: (lift + 18) * s, ankle: -12 * s });
      return {
        angles: {
          back: { flex: 2 },
          armL: { raise: 12 + 34 * right, toward: 90, elbow: 70 + 15 * right },
          armR: { raise: 12 + 34 * left, toward: 90, elbow: 70 + 15 * left },
          legL: knee(left), legR: knee(right),
        },
        drop: 0, hop: 0, legsFree: 1,
      };
    }
    case 'armCircles': {
      // (straight arms out to her sides, their hands tracing small circles forward)
      const a = 2 * Math.PI * phase, r = late ? 10 : 13;
      const arm = { raise: 88 + r * Math.sin(a), toward: 6 + r * Math.cos(a), elbow: 6 };
      return { angles: { armL: arm, armR: arm, legL: { abduct: 5 }, legR: { abduct: 5 } }, drop: 0, hop: 0, legsFree: 0 };
    }
    case 'squats': {
      // (down over the loop's first half, up over its second; her back leaning forward as her hips go back, her arms
      //  coming up in front of her to balance; late in a pregnancy shallower, her knees out round her bump)
      const d = ease(phase < 0.5 ? phase * 2 : 2 - phase * 2);
      return {
        angles: {
          back: { flex: (late ? 14 : 24) * d },
          neck: { flex: -(late ? 10 : 18) * d },
          armL: { raise: 15 + 70 * d, toward: 90 - 12 * round * d, elbow: 10 },
          armR: { raise: 15 + 70 * d, toward: 90 - 12 * round * d, elbow: 10 },
          legL: { abduct: 6 + 8 * round * d, twist: -10 * d }, legR: { abduct: 6 + 8 * round * d, twist: -10 * d },
        },
        drop: (late ? 0.2 : 0.32) * d, hop: 0, legsFree: 0,
      };
    }
    case 'sideBends': {
      // (both arms up over her head; held a moment bent to each side: left, back up, right, back up)
      const s = Math.sin(2 * Math.PI * phase);
      const bend = Math.sign(s) * Math.pow(Math.abs(s), 0.6) * (late ? 15 : 22);
      return {
        angles: {
          back: { side: bend },
          neck: { side: bend * 0.3 },
          armL: { raise: 165 - Math.max(0, -bend) * 0.8, toward: 10, elbow: 15 },
          armR: { raise: 165 - Math.max(0, bend) * 0.8, toward: 10, elbow: 15 },
          legL: { abduct: 7 }, legR: { abduct: 7 },
        },
        drop: 0, hop: 0, legsFree: 0,
      };
    }
    case 'jacks': {
      if (late) return exerciseMoment('stepJacks', phase, late, bump);
      // (one loop: hop out (legs apart, arms up over her head), hop in (together, arms down); each hop leaves the floor)
      const out = ease(phase < 0.5 ? phase * 2 : 2 - phase * 2);
      const hop = 0.07 * Math.abs(Math.sin(2 * Math.PI * phase));
      return {
        angles: {
          armL: { raise: 15 + 150 * out, toward: 0, elbow: 10 },
          armR: { raise: 15 + 150 * out, toward: 0, elbow: 10 },
          legL: { abduct: 2 + 14 * out, knee: 10 * (1 - Math.abs(Math.sin(2 * Math.PI * phase))), ankle: -8 * out },
          legR: { abduct: 2 + 14 * out, knee: 10 * (1 - Math.abs(Math.sin(2 * Math.PI * phase))), ankle: -8 * out },
        },
        drop: 0, hop, legsFree: 1,
      };
    }
    case 'stepJacks': {
      // (no hop: one foot out to the side and back, then the other, the arms up over her head each time)
      const half = phase < 0.5 ? 0 : 1, t = ease((phase % 0.5) * 4 > 1 ? 2 - (phase % 0.5) * 4 : (phase % 0.5) * 4);
      const legOut = (side: number): { abduct: number; knee: number; ankle: number } => ({ abduct: 2 + (side === half ? 20 * t : 0), knee: side === half ? 6 * t : 0, ankle: side === half ? -10 * t : 0 });
      return {
        angles: {
          armL: { raise: 15 + 130 * t * k + 30 * t * (1 - k), toward: 0, elbow: 15 },
          armR: { raise: 15 + 130 * t * k + 30 * t * (1 - k), toward: 0, elbow: 15 },
          legL: legOut(0), legR: legOut(1),
        },
        drop: 0, hop: 0, legsFree: 1,
      };
    }
    case 'twists': {
      // (hands on her hips, her upper body turned to one side, back, then the other)
      const s = Math.sin(2 * Math.PI * phase), turn = Math.sign(s) * Math.pow(Math.abs(s), 0.7) * (late ? 25 : 35);
      const hip = (bumpOff: number): BodyAngles['armL'] => ({ reach: { at: 'hip', off: [0.077 + bumpOff, 0.17, -0.01], hand: [0, -0.25, 1], palm: [-1, 0, 0], elbow: [1, 0, -0.4] }, fingers: 0.15 });
      return {
        angles: {
          back: { twist: turn },
          neck: { twist: -turn * 0.4 },
          armL: hip(0.008 * round), armR: hip(0.008 * round),
          legL: { abduct: 6 }, legR: { abduct: 6 },
        },
        drop: 0, hop: 0, legsFree: 0,
      };
    }
  }
}
