// ============================================================================
// expedition.ts -- THE EXPEDITION IN THE CHAMBER: stand-ins at low detail (the prologue's Scenes 2 and 3).
//
// Joshua's opening demo, Draft 1, Scene 2: "the expedition round a central structure" (his defaults, 2026-11-22: "two
// or three at low detail at the structure"). Who they are is not decided yet, so they are STAND-INS: simple figures
// made of a few rounded shapes (a capsule body, a helmet with a headlamp, jointed arms and legs), in A.R.C.H. field
// colours, each with a small name over the head (the role the draft's lines give: EXPEDITION LEADER, RESEARCHER, and a
// third, silent SURVEYOR). About 400 triangles each; one material per colour, shared.
//
// What they do (all simple, procedural):
//   IDLE      standing at their spot, breathing, shifting their weight, their head turning to what they look at
//             (the structure, or John when he is near or when they speak to him).
//   GESTURES  the leader holds a tablet, the researcher a handheld scanner up to the column, the surveyor stands with
//             his hands at his sides; one who SPEAKS turns to John and moves a hand.
//   RUN       Scene 3: "back to the entrance!": they run along a path out through the doorway and into the crack, and
//             are gone (no longer drawn) once out of sight. They do not wait for John (the barrier is coming down).
//
// They stand in John's way while they stand (circles on the floor, given to the chamber each frame), and never while
// they run.
// ============================================================================

import * as THREE from 'three';

/**
 * One of them: who (the draft's role), their colours, what they hold, and (for a stand-in away from the expedition: the
 * colleague at headquarters, headquarters.ts) hair instead of a helmet and its headlamp.
 */
export interface MemberSpec {
  readonly id: string; readonly name: string; readonly jacket: number; readonly trousers: number;
  readonly holds: 'tablet' | 'scanner' | 'none'; readonly hair?: number;
}
const MEMBERS: readonly MemberSpec[] = [
  { id: 'leader', name: 'EXPEDITION LEADER', jacket: 0xc86a1e, trousers: 0x2c3036, holds: 'tablet' },
  { id: 'researcher', name: 'RESEARCHER', jacket: 0x2f8f86, trousers: 0x30343a, holds: 'scanner' },
  { id: 'surveyor', name: 'SURVEYOR', jacket: 0x6d7480, trousers: 0x2a2d33, holds: 'none' },
];
/** How fast they run out (metres a second), and how near a point counts as reached. */
const RUN_SPEED = 4.7;
/** Their names show within this far of John (metres). */
const NAMES_WITHIN = 9;

/** A small picture of a name, for the label over a head. */
function namePicture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 48;
  const g = canvas.getContext('2d');
  if (g) {
    g.font = '700 22px system-ui, -apple-system, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = Math.min(250, g.measureText(text).width + 22);
    g.fillStyle = 'rgba(4, 7, 14, 0.66)';
    g.beginPath();
    g.roundRect(128 - w / 2, 6, w, 36, 10);
    g.fill();
    g.fillStyle = '#ffd77a';
    g.fillText(text, 128, 25);
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}

/** One stand-in figure (exported for the other scenes' stand-ins: the colleague at headquarters). */
export class Member {
  readonly root = new THREE.Group();
  x = 0; z = 0; yaw = 0;
  mode: 'idle' | 'run' | 'gone' = 'idle';
  /** What their head turns to (a point in the world), or null: ahead. */
  look: THREE.Vector3 | null = null;
  /** Seconds they go on talking (a hand moving, the head to John). */
  talking = 0;
  private path: { x: number; z: number }[] = [];
  private readonly hips = new THREE.Group();
  private readonly spine = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly foreL = new THREE.Group();
  private readonly foreR = new THREE.Group();
  readonly label: THREE.Sprite;
  private phase = Math.random() * 10;
  private headYaw = 0;
  private headPitch = 0;
  private stride = 0;
  private readonly speedMul = 0.92 + Math.random() * 0.16;

  constructor(readonly spec: MemberSpec, parts: MemberParts, x: number, z: number, yaw: number) {
    this.x = x; this.z = z; this.yaw = yaw;
    const mat = parts.materials(spec);
    const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, px = 0, py = 0, pz = 0): THREE.Mesh => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(px, py, pz);
      m.castShadow = false;
      return m;
    };
    // the body: hips at 0.93 m, the spine on them, the head on the spine; legs from the hips, arms from the shoulders
    this.root.add(this.hips);
    this.hips.position.y = 0.93;
    this.hips.add(mesh(parts.pelvis, mat.trousers, 0, 0.02, 0));
    for (const [leg, side] of [[this.legL, 1], [this.legR, -1]] as const) {
      leg.position.set(0.1 * side, 0, 0);
      leg.add(mesh(parts.leg, mat.trousers, 0, -0.43, 0));
      leg.add(mesh(parts.boot, mat.boot, 0, -0.88, 0.04));
      this.hips.add(leg);
    }
    this.hips.add(this.spine);
    this.spine.add(mesh(parts.torso, mat.jacket, 0, 0.33, 0));
    this.spine.add(mesh(parts.pack, mat.pack, 0, 0.36, -0.2));
    this.spine.add(this.head);
    this.head.position.y = 0.66;
    this.head.add(mesh(parts.headBall, mat.skin, 0, 0.1, 0));
    if (spec.hair === undefined) {
      this.head.add(mesh(parts.helmet, mat.helmet, 0, 0.13, 0));
      this.head.add(mesh(parts.lamp, parts.lampGlow, 0, 0.17, 0.12));
    } else this.head.add(mesh(parts.helmet, parts.hairOf(spec.hair), 0, 0.115, -0.01));
    for (const [arm, fore, side] of [[this.armL, this.foreL, 1], [this.armR, this.foreR, -1]] as const) {
      arm.position.set(0.23 * side, 0.56, 0);
      arm.add(mesh(parts.upperArm, mat.jacket, 0, -0.16, 0));
      fore.position.y = -0.31;
      fore.add(mesh(parts.foreArm, mat.jacket, 0, -0.14, 0));
      fore.add(mesh(parts.hand, mat.skin, 0, -0.3, 0));
      arm.add(fore);
      this.spine.add(arm);
    }
    // (what they hold, in the right hand)
    if (spec.holds !== 'none') {
      const held = mesh(spec.holds === 'tablet' ? parts.tablet : parts.scanner, parts.screenGlow, 0, -0.32, 0.06);
      held.rotation.x = -1.1;
      this.foreR.add(held);
    }
    // the name over the head
    this.label = new THREE.Sprite(parts.label(spec));
    this.label.scale.set(1.1, 0.21, 1);
    this.label.position.y = 2.08;
    this.root.add(this.label);
    this.root.position.set(x, 0, z);
    this.root.rotation.y = yaw;
  }

  /** Run along these points (Scene 3) and then be gone. */
  run(path: { x: number; z: number }[]): void { this.path = path.slice(); this.mode = 'run'; this.talking = 0; }
  /** Stop where they are and stand. */
  halt(): void { this.path = []; this.mode = 'idle'; }
  /** How fast they go along a path, m/s (null: the run out, and they are GONE at its end; set: they stop there and stand). */
  pace: number | null = null;
  /** Walking though moved by another (0 .. 1: how much of a walk's swing). */
  stepping = 0;

  update(dt: number, john: THREE.Vector3, camera: THREE.Vector3): void {
    if (this.mode === 'gone') return;
    this.phase += dt;
    const t = this.phase;
    let lean = 0, swing = 0;
    if (this.mode === 'run') {
      // ALONG THE PATH, turning to face the way they go
      const to = this.path[0];
      if (!to) {
        if (this.pace !== null) { this.mode = 'idle'; return; }
        this.mode = 'gone'; this.root.visible = false; return;
      }
      const dx = to.x - this.x, dz = to.z - this.z, d = Math.hypot(dx, dz);
      const step = (this.pace ?? RUN_SPEED) * this.speedMul * dt;
      if (d <= step) { this.x = to.x; this.z = to.z; this.path.shift(); }
      else { this.x += (dx / d) * step; this.z += (dz / d) * step; }
      const want = Math.atan2(dx, dz);
      let turn = want - this.yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      this.yaw += turn * Math.min(1, dt * 10);
      const quick = Math.min(1, (this.pace ?? RUN_SPEED) / RUN_SPEED);
      this.stride += dt * (4.5 + 5 * quick) * this.speedMul;
      swing = Math.sin(this.stride) * (0.45 + 0.55 * quick);
      lean = 0.22 * quick;
    }
    if (this.mode === 'idle' && this.stepping > 0.05) { this.stride += dt * 5; swing = Math.sin(this.stride) * 0.45 * this.stepping; }
    this.root.position.set(this.x, this.mode === 'run' ? Math.abs(Math.cos(this.stride)) * 0.06 : 0, this.z);
    this.root.rotation.y = this.yaw;
    // LEGS AND ARMS: a run's swing, or standing with a little shift of weight
    const idle = this.mode === 'idle';
    this.legL.rotation.x = idle ? 0.03 * Math.sin(t * 0.4) + 0.75 * swing : 0.75 * swing;
    this.legR.rotation.x = idle ? -0.03 * Math.sin(t * 0.4) - 0.75 * swing : -0.75 * swing;
    this.spine.rotation.x = lean + (idle ? 0.015 * Math.sin(t * 1.6) : 0);
    this.hips.rotation.z = idle ? 0.025 * Math.sin(t * 0.4) : 0;
    const holds = this.spec.holds;
    if (idle) {
      // (the tablet held up to read, the scanner up toward the column, or hands down; a talker's hand moving)
      const talk = this.talking > 0 ? Math.sin(t * 5.2) * 0.25 : 0;
      this.armR.rotation.set(holds === 'none' ? -0.05 + talk : holds === 'scanner' ? -0.95 : -0.45, 0, holds === 'none' ? 0.08 : -0.1);
      this.foreR.rotation.x = holds === 'none' ? -0.15 : holds === 'scanner' ? -0.55 : -1.05;
      this.armL.rotation.set(holds === 'tablet' ? -0.4 + talk * 0.5 : -0.05 + talk, 0, holds === 'tablet' ? 0.35 : -0.08);
      this.foreL.rotation.x = holds === 'tablet' ? -1.1 : -0.15 - Math.max(0, talk) * 2;
    } else {
      this.armR.rotation.set(-0.7 * swing - 0.15, 0, -0.08);
      this.armL.rotation.set(0.7 * swing - 0.15, 0, 0.08);
      this.foreR.rotation.x = -1.2;
      this.foreL.rotation.x = -1.2;
    }
    this.talking = Math.max(0, this.talking - dt);
    // THE HEAD: to John while talking or when he is near, else to what they look at
    const near = Math.hypot(john.x - this.x, john.z - this.z);
    const target = this.mode === 'run' ? null : this.talking > 0 || near < 3.2 ? john : this.look;
    let wantYaw = 0, wantPitch = 0;
    if (target) {
      const dx = target.x - this.x, dz = target.z - this.z;
      wantYaw = Math.atan2(dx, dz) - this.yaw;
      wantYaw = Math.atan2(Math.sin(wantYaw), Math.cos(wantYaw));
      wantYaw = Math.max(-1.3, Math.min(1.3, wantYaw));
      wantPitch = -Math.atan2((target === john ? 1.6 : target.y) - 1.6, Math.hypot(dx, dz) || 1);
      wantPitch = Math.max(-0.6, Math.min(0.5, wantPitch));
    }
    const ease = 1 - Math.exp(-dt / 0.35);
    this.headYaw += (wantYaw - this.headYaw) * ease;
    this.headPitch += (wantPitch - this.headPitch) * ease;
    this.head.rotation.set(this.headPitch, this.headYaw, 0, 'YXZ');
    // THE NAME: shown near John, fading with distance (and never through walls: it is small and only near)
    // (not right up close either: within 2.5 m the label would fill the view)
    const seen = Math.hypot(camera.x - this.x, camera.z - this.z);
    const show = this.mode === 'idle' ? Math.max(0, Math.min(1, (NAMES_WITHIN - seen) / 2, (seen - 2.5) / 1.2)) : 0;
    (this.label.material as THREE.SpriteMaterial).opacity = show;
    this.label.visible = show > 0.01;
  }
}

/** The shared shapes and colours all of them are made of (made once). */
export class MemberParts {
  readonly pelvis = new THREE.CapsuleGeometry(0.15, 0.08, 3, 8);
  readonly leg = new THREE.CapsuleGeometry(0.075, 0.72, 3, 6);
  readonly boot = new THREE.BoxGeometry(0.13, 0.09, 0.27);
  readonly torso = new THREE.CapsuleGeometry(0.19, 0.38, 3, 8);
  readonly pack = new THREE.BoxGeometry(0.32, 0.4, 0.16);
  readonly headBall = new THREE.SphereGeometry(0.105, 10, 8);
  readonly helmet = new THREE.SphereGeometry(0.125, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  readonly lamp = new THREE.BoxGeometry(0.05, 0.035, 0.03);
  readonly upperArm = new THREE.CapsuleGeometry(0.055, 0.24, 3, 6);
  readonly foreArm = new THREE.CapsuleGeometry(0.05, 0.22, 3, 6);
  readonly hand = new THREE.SphereGeometry(0.05, 6, 5);
  readonly tablet = new THREE.BoxGeometry(0.2, 0.012, 0.15);
  readonly scanner = new THREE.BoxGeometry(0.07, 0.03, 0.16);
  readonly lampGlow = new THREE.MeshBasicMaterial({ color: 0xfff4de });
  readonly screenGlow = new THREE.MeshBasicMaterial({ color: 0x8fe6ff });
  private readonly shared = new Map<number, THREE.MeshStandardMaterial>();
  private readonly labels: THREE.SpriteMaterial[] = [];
  private readonly pictures: THREE.CanvasTexture[] = [];

  private colour(hex: number, rough = 0.85): THREE.MeshStandardMaterial {
    let m = this.shared.get(hex);
    if (!m) { m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0 }); this.shared.set(hex, m); }
    return m;
  }

  /** Hair, as a cap of its colour (the colleague's). */
  hairOf(hex: number): THREE.Material { return this.colour(hex, 0.7); }

  materials(spec: MemberSpec): Record<'jacket' | 'trousers' | 'boot' | 'pack' | 'skin' | 'helmet', THREE.Material> {
    return {
      jacket: this.colour(spec.jacket), trousers: this.colour(spec.trousers), boot: this.colour(0x1d1b19),
      pack: this.colour(0x3b3f2e), skin: this.colour(0x9a7258), helmet: this.colour(0xd9d6cc, 0.5),
    };
  }

  label(spec: MemberSpec): THREE.SpriteMaterial {
    const picture = namePicture(spec.name);
    const m = new THREE.SpriteMaterial({ map: picture, transparent: true, depthWrite: false, opacity: 0 });
    this.pictures.push(picture);
    this.labels.push(m);
    return m;
  }

  /** Their headlamps, 0 (off) .. 1 (on): with the chamber's lights. */
  setLamps(on: number): void { this.lampGlow.color.setRGB(on, 0.96 * on, 0.87 * on); this.screenGlow.color.setRGB(0.56 * on, 0.9 * on, on); }

  dispose(): void {
    for (const g of [this.pelvis, this.leg, this.boot, this.torso, this.pack, this.headBall, this.helmet, this.lamp, this.upperArm, this.foreArm, this.hand, this.tablet, this.scanner]) g.dispose();
    for (const m of this.shared.values()) m.dispose();
    for (const m of this.labels) m.dispose();
    for (const p of this.pictures) p.dispose();
    this.lampGlow.dispose();
    this.screenGlow.dispose();
  }
}

export class Expedition {
  readonly group = new THREE.Group();
  private readonly parts = new MemberParts();
  private readonly members: Member[] = [];

  /** At their spots (chamber.ts `spots`: one each, in the order of MEMBERS), looking at `structure`. */
  constructor(spots: readonly { x: number; z: number; yaw: number }[], structure: THREE.Vector3) {
    MEMBERS.forEach((spec, k) => {
      const s = spots[k] ?? spots[0];
      const m = new Member(spec, this.parts, s.x, s.z, s.yaw);
      m.look = new THREE.Vector3(structure.x, k === 1 ? 1.7 : 3.2, structure.z);
      this.members.push(m);
      this.group.add(m.root);
    });
  }

  /** The one with this role is speaking for `seconds`: turned to John, a hand moving. */
  talk(id: string, seconds: number): void {
    const m = this.members.find((x) => x.spec.id === id);
    if (m && m.mode === 'idle') m.talking = seconds;
  }

  /** Each runs along their own path (Scene 3); the paths share their last points (the doorway, the crack). */
  runOut(paths: readonly { x: number; z: number }[][]): void { this.members.forEach((m, k) => m.run(paths[k] ?? paths[0])); }

  /** Where each stands now (their first points for a path out). */
  where(): { x: number; z: number }[] { return this.members.map((m) => ({ x: m.x, z: m.z })); }

  /** Everyone has run out (and is gone). */
  get allOut(): boolean { return this.members.every((m) => m.mode === 'gone'); }

  /** Shown at all (Scene 2) or not (from the passage, before he gets there; after they are gone). */
  setShown(shown: boolean): void { this.group.visible = shown; }

  /** Their headlamps and screens, with the chamber's lights. */
  setLamps(on: number): void { this.parts.setLamps(on); }

  /** The circles they stand in (for the chamber's walls; none while they run). */
  obstacles(out: { x: number; z: number; r: number }[]): void {
    out.length = 0;
    if (!this.group.visible) return;
    for (const m of this.members) if (m.mode === 'idle') out.push({ x: m.x, z: m.z, r: 0.3 });
  }

  update(dt: number, john: THREE.Vector3, camera: THREE.Vector3): void {
    if (!this.group.visible) return;
    for (const m of this.members) m.update(dt, john, camera);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.parts.dispose();
  }
}
