// ============================================================================
// castClips.ts -- A LIGHT CHARACTER'S CLIPS (idle, walk, jog, run), MIXED BY HOW FAST THEY REALLY GO.
//
// three.js has a player for clips (AnimationMixer), but it writes the bones itself, and only when a value changed: turning a
// bone on top of it (a head to someone, an arm to a gesture) would pile up frame after frame. So the clips are read once, as
// they load, into plain rows of numbers, and mixed here: each frame starts from the clip alone, and castRig.ts lays the rest
// over it.
//
// NO SLIDING FEET: every clip was made over the ground at its own speed, one whole stride a loop. So the stride is turned by
// the DISTANCE covered, not by the clock: half a stride on, half the clip. Between two paces the two nearest clips are mixed
// AT THE SAME PLACE IN THEIR STRIDE (the same foot down in both), and the stride's length is mixed with them.
// ============================================================================
import * as THREE from 'three';
import type { CastRig } from './castRig';

/** The clips it uses, and the ground speed each was made at when the file does not say (exports/totl-legacy/README.md). */
const PACES = [['walk', 1.1], ['jog', 2.64], ['run', 4.18]] as const;
/** Keys kept of a stride, and of the four seconds of standing. */
const STRIDE_KEYS = 24;
const IDLE_KEYS = 40;
/** Under this speed (m/s) the walk fades into standing. */
const WALK_FROM = 0.35;

interface Bank { readonly keys: number; readonly seconds: number; readonly speed: number; readonly turns: Float32Array; readonly root: Float32Array }

/** The value of a clip's track at a time, by the bone's name. */
type Reader = (time: number) => ArrayLike<number>;
function readers(clip: THREE.AnimationClip): Map<string, Reader> {
  const out = new Map<string, Reader>();
  for (const track of clip.tracks) {
    // (a track is named "bone.quaternion" or "bone.position")
    const lerp = (track as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }).createInterpolant();
    out.set(track.name, (time) => lerp.evaluate(time));
  }
  return out;
}

/**
 * A clip at a moment (`share` of the way through), by the bones' names: every bone's turn (to hold a pose, or read the elbows'
 * bend); and where the clip puts each bone on the one before it, and the whole of them their size. (Those do not move: they
 * are this character's own build, longer in the leg or broader than the skeleton the file rests in.)
 */
export function clipPose(clip: THREE.AnimationClip, share: number): { turns: Map<string, THREE.Quaternion>; places: Map<string, THREE.Vector3>; size: number | null } {
  const turns = new Map<string, THREE.Quaternion>(), places = new Map<string, THREE.Vector3>();
  let size: number | null = null;
  for (const [name, read] of readers(clip)) {
    const dot = name.lastIndexOf('.'), bone = name.slice(0, dot), v = read(share * clip.duration);
    if (name.endsWith('.quaternion')) turns.set(bone, new THREE.Quaternion(v[0], v[1], v[2], v[3]).normalize());
    else if (name.endsWith('.position')) places.set(bone, new THREE.Vector3(v[0], v[1], v[2]));
    else if (name.endsWith('.scale') && bone === 'root') size = v[0];
  }
  return { turns, places, size };
}

export class ClipSet {
  private readonly idle: Bank;
  private readonly paces: Bank[] = [];
  /** How far through the idle and through the stride they are (0 .. 1). */
  private idleAt = Math.random();
  stride = 0;
  private readonly sum: Float32Array;
  private readonly root = new THREE.Vector3();

  /** `floor`: how high over the floor the clips hold them (castModel.ts): brought down by it. */
  constructor(private readonly rig: CastRig, clips: readonly THREE.AnimationClip[], floor: number) {
    const joints = rig.joints.length;
    this.sum = new Float32Array(joints * 4);
    const bank = (clip: THREE.AnimationClip, keys: number, speed: number): Bank => {
      const read = readers(clip), turns = new Float32Array(keys * joints * 4), root = new Float32Array(keys * 3);
      for (let k = 0; k < keys; k++) {
        const time = (k / keys) * clip.duration;
        rig.joints.forEach((name, j) => {
          const v = read.get(`${name}.quaternion`)?.(time), rest = rig.rest[j];
          const t: ArrayLike<number> = v ?? [rest.x, rest.y, rest.z, rest.w];
          // (a turn and its negative are the same turn: all kept on the rest's side, so they can simply be averaged)
          const sign = t[0] * rest.x + t[1] * rest.y + t[2] * rest.z + t[3] * rest.w < 0 ? -1 : 1;
          for (let c = 0; c < 4; c++) turns[(k * joints + j) * 4 + c] = t[c] * sign;
        });
        const at = read.get('root.position')?.(time) ?? [rig.restAt.x, rig.restAt.y + floor, rig.restAt.z];
        for (let c = 0; c < 3; c++) root[k * 3 + c] = at[c] - (c === 1 ? floor : 0);
      }
      return { keys, seconds: clip.duration, speed, turns, root };
    };
    const named = (name: string): THREE.AnimationClip => {
      const clip = clips.find((c) => c.name === name);
      if (!clip) throw new Error(`The model has no "${name}" clip`);
      return clip;
    };
    this.idle = bank(named('idle'), IDLE_KEYS, 0);
    for (const [name, speed] of PACES) this.paces.push(bank(named(name), STRIDE_KEYS, speed));
  }

  /** Lay a bank's pose at `share` of the way through onto the sum, with this weight. */
  private lay(bank: Bank, share: number, weight: number): void {
    if (weight <= 0) return;
    const f = (share - Math.floor(share)) * bank.keys, k0 = Math.floor(f) % bank.keys, k1 = (k0 + 1) % bank.keys, t = f - Math.floor(f);
    const n = this.sum.length, a = k0 * n, b = k1 * n, w0 = weight * (1 - t), w1 = weight * t;
    for (let c = 0; c < n; c++) this.sum[c] += bank.turns[a + c] * w0 + bank.turns[b + c] * w1;
    this.root.x += bank.root[k0 * 3] * w0 + bank.root[k1 * 3] * w1;
    this.root.y += bank.root[k0 * 3 + 1] * w0 + bank.root[k1 * 3 + 1] * w1;
    this.root.z += bank.root[k0 * 3 + 2] * w0 + bank.root[k1 * 3 + 2] * w1;
  }

  /**
   * A frame on: they went `went` metres over the ground (their own metres: less for a taller one; backwards below 0) at
   * `speed`, and the joints are given the mix's turns. `stepping` 0 .. 1: feet stepping though they do not go anywhere
   * (turning on the spot).
   */
  step(dt: number, speed: number, went: number, stepping: number): void {
    this.idleAt = (this.idleAt + dt / this.idle.seconds) % 1;
    const p = this.paces, fast = Math.abs(speed);
    let k = 0;
    while (k < p.length - 2 && fast > p[k + 1].speed) k++;
    const between = THREE.MathUtils.clamp((fast - p[k].speed) / (p[k + 1].speed - p[k].speed), 0, 1);
    const length = p[k].speed * p[k].seconds * (1 - between) + p[k + 1].speed * p[k + 1].seconds * between;
    this.stride += went / length + (stepping > 0.02 ? (dt / p[0].seconds) * 0.9 * stepping : 0);
    this.stride -= Math.floor(this.stride);
    const going = Math.max(THREE.MathUtils.smoothstep(fast, 0.02, WALK_FROM), Math.min(0.55, stepping * 0.55));
    this.sum.fill(0);
    this.root.set(0, 0, 0);
    this.lay(this.idle, this.idleAt, 1 - going);
    this.lay(p[k], this.stride, going * (1 - between));
    this.lay(p[k + 1], this.stride, going * between);
    this.rig.local.forEach((turn, j) => turn.set(this.sum[j * 4], this.sum[j * 4 + 1], this.sum[j * 4 + 2], this.sum[j * 4 + 3]).normalize());
    this.rig.at.copy(this.root);
  }
}
