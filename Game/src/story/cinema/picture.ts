// ============================================================================
// picture.ts -- ONE PICTURE OF THE CAMERA: where it is, which way it looks, how wide. The story's camera (storyCamera.ts) and
// its ready-made shots (shots.ts) work in these; plain numbers, so they can be blended and measured.
//
// THE WAY IT LOOKS IS THREE ANGLES, not a quaternion: turned round (yaw, 0 = +Z as everywhere in the game), tipped (pitch, up +)
// and leaned (roll). Blending two quaternions leans the picture over on the way between them; blending angles keeps the horizon
// level all the way, as a camera on a head does.
// ============================================================================
import * as THREE from 'three';

export const clamp = (k: number, low = 0, high = 1): number => Math.max(low, Math.min(high, k));
/** Slow out of the start and into the end, with no kick at either (its speed AND its pull begin and end at nothing). */
export const ease = (k: number): number => { const u = clamp(k); return u * u * u * (u * (u * 6 - 15) + 10); };
/** 0 below `a`, 1 above `b`, eased between. */
export const ramp = (a: number, b: number, x: number): number => ease((x - a) / (b - a));
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** An angle brought to -180 .. 180 degrees (radians): the short way round. */
export const short = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

const euler = new THREE.Euler(0, 0, 0, 'YXZ');

export class Picture {
  readonly at = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  roll = 0;
  fov = 58;

  copy(p: Picture): this { this.at.copy(p.at); this.yaw = p.yaw; this.pitch = p.pitch; this.roll = p.roll; this.fov = p.fov; return this; }

  /** Looking at this point (level: no lean). */
  aimAt(point: THREE.Vector3): this {
    const dx = point.x - this.at.x, dy = point.y - this.at.y, dz = point.z - this.at.z, flat = Math.hypot(dx, dz);
    // (straight up or down there is no way round to read: it keeps the one it had)
    if (flat > 1e-5) this.yaw = Math.atan2(dx, dz);
    this.pitch = Math.atan2(dy, flat);
    this.roll = 0;
    return this;
  }

  /** The way it looks, one metre long. */
  way(out: THREE.Vector3): THREE.Vector3 {
    const flat = Math.cos(this.pitch);
    return out.set(Math.sin(this.yaw) * flat, Math.sin(this.pitch), Math.cos(this.yaw) * flat);
  }

  readCamera(camera: THREE.PerspectiveCamera): this {
    this.at.copy(camera.position);
    euler.setFromQuaternion(camera.quaternion, 'YXZ');
    // (a three.js camera looks down its own -Z: half a turn from the game's yaw)
    this.pitch = euler.x; this.yaw = short(euler.y + Math.PI); this.roll = euler.z;
    this.fov = camera.fov;
    return this;
  }

  layOn(camera: THREE.PerspectiveCamera): void {
    camera.position.copy(this.at);
    camera.quaternion.setFromEuler(euler.set(this.pitch, this.yaw + Math.PI, this.roll, 'YXZ'));
    camera.fov = this.fov;
  }
}
