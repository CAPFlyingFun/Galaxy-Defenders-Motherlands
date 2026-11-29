// ============================================================================
// waveView.ts -- THE WAVE, DRAWN (step 1a). It only reads the wave's logic
// (waveSim.ts) and draws it; it never changes it.
//
//   the enemies        two kinds, each one BODY and one GLOW InstancedMesh:
//                      4 draws for every enemy in the sky
//   the two turrets    on their roof pads: base, head (turns), gun (tips),
//                      the gun's glowing parts: 4 draws each
//   flak shells        one InstancedMesh (1 draw)
//   the lance's beam   one InstancedMesh, an outer glow and a white core (1)
//   the city core      its crystal, its rings and its column of light (3)
//   effects            bursts, glass shards, zaps: one InstancedMesh each (3)
//
// About 20 draws in all while a wave runs; a mesh with nothing to show is not
// drawn at all (`count` 0, hidden). EVERYTHING IS A POOL, made here once:
// a burst, a shard, a zap is a slot taken in turn and given back when it has
// played. The few vectors, colours and matrices the loop needs are kept too.
// ============================================================================
import * as THREE from 'three';
import { DOME_RADIUS, DOME_SECTIONS } from '../world/config';
import { coreShapes, flakShapes, lanceShapes, shardShape, tankShapes, wispShapes, type TurretShapes } from './waveModels';
import { CORE, ENEMIES, ENEMY_POOL, FLAK, TURRETS, WAVE_COLOURS, type EnemyKind } from './waveTuning';
import type { Turret, WaveSim } from './waveSim';

const BURSTS = 64;
const SHARDS = 140;
const ZAPS = 32;
/** Far off an enemy is drawn a little bigger than it is (never smaller than this share of its distance), so a thumb can find it. */
const LEAST_SIZE_PER_METRE = 0.0065;

/** A material that ADDS light (the game's neon glow): see-through, never hiding what is behind it. */
function glowMaterial(vertexColors = true): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ vertexColors, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
}

/** An InstancedMesh that may be anywhere in the sky (so never culled as a whole), starting with nothing drawn. */
function pool(geometry: THREE.BufferGeometry, material: THREE.Material, size: number, colour?: THREE.Color): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, size);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  // (each copy's own colour: made now for all of them, so none is made later)
  if (colour) for (let i = 0; i < size; i++) mesh.setColorAt(i, colour);
  return mesh;
}

/** One burst of light (a flak shell going off, an enemy downed, a hit, a muzzle flash). */
interface Burst { live: boolean; readonly pos: THREE.Vector3; age: number; life: number; from: number; to: number; readonly colour: THREE.Color }
/** One shard of broken glass, falling and turning. */
interface Shard { live: boolean; readonly pos: THREE.Vector3; readonly vel: THREE.Vector3; readonly turn: THREE.Quaternion; readonly spin: THREE.Vector3; age: number; life: number }
/** One zap: a short bright line (an enemy zapping the core; her repair reaching the glass). */
interface Zap { live: boolean; readonly from: THREE.Vector3; readonly to: THREE.Vector3; age: number; life: number; width: number; readonly colour: THREE.Color }

/** One turret's meshes, nested so turning the head turns the gun with it. */
interface TurretMeshes { turret: Turret; group: THREE.Group; head: THREE.Group; gun: THREE.Group; shapes: TurretShapes; readonly muzzle: THREE.Vector3 }

export class WaveView {
  /** Add this to the scene. */
  readonly group = new THREE.Group();
  private readonly kinds: Record<EnemyKind, { body: THREE.InstancedMesh; glow: THREE.InstancedMesh; colour: THREE.Color }>;
  private readonly turretMeshes: TurretMeshes[] = [];
  private readonly shells: THREE.InstancedMesh;
  private readonly beams: THREE.InstancedMesh;
  private readonly core: { group: THREE.Group; crystal: THREE.Mesh; rings: THREE.Mesh; column: THREE.Mesh; crystalMaterial: THREE.MeshBasicMaterial; ringMaterial: THREE.MeshBasicMaterial; columnMaterial: THREE.MeshBasicMaterial };
  private readonly burstMesh: THREE.InstancedMesh;
  private readonly shardMesh: THREE.InstancedMesh;
  private readonly zapMesh: THREE.InstancedMesh;
  private readonly bursts: Burst[] = [];
  private readonly shards: Shard[] = [];
  private readonly zaps: Zap[] = [];
  private nextBurst = 0;
  private nextShard = 0;
  private nextZap = 0;
  /** The enemy her auto-aim is on (its glow turns gold), -1 none. */
  aimed = -1;
  /** The core has fallen (its crystal is gone until the next wave). */
  private coreDown = false;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  // (kept for the loop)
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly w = new THREE.Vector3();
  private readonly c = new THREE.Color();
  private readonly forward = new THREE.Vector3(0, 0, 1);
  private readonly euler = new THREE.Euler();
  private readonly gold = new THREE.Color(WAVE_COLOURS.flakShell);
  private readonly coreGood = new THREE.Color(WAVE_COLOURS.coreGlow);
  private readonly coreHurt = new THREE.Color(WAVE_COLOURS.coreHurt);

  constructor(private readonly sim: WaveSim) {
    // ---- the enemies: a body and a glow for each kind -------------------------------------------------------
    const bodyMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    const glow = glowMaterial();
    this.materials.push(bodyMaterial, glow);
    const make = (kind: EnemyKind, shapes: { body: THREE.BufferGeometry; glow: THREE.BufferGeometry }, hex: string) => {
      const colour = new THREE.Color(hex);
      this.geometries.push(shapes.body, shapes.glow);
      const body = pool(shapes.body, bodyMaterial, ENEMY_POOL[kind]);
      const glowMesh = pool(shapes.glow, glow, ENEMY_POOL[kind], colour);
      this.group.add(body, glowMesh);
      return { body, glow: glowMesh, colour };
    };
    this.kinds = { wisp: make('wisp', wispShapes(), WAVE_COLOURS.wispGlow), tank: make('tank', tankShapes(), WAVE_COLOURS.tankGlow) };

    // ---- the turrets on their pads ------------------------------------------------------------------------------
    const metal = new THREE.MeshLambertMaterial({ vertexColors: true });
    const lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.materials.push(metal, lit);
    for (const turret of sim.turrets) {
      const shapes = turret.kind === 'flak' ? flakShapes(TURRETS.gunHeight) : lanceShapes(TURRETS.gunHeight);
      this.geometries.push(shapes.base, shapes.head, shapes.gun, shapes.glow);
      const group = new THREE.Group();
      group.position.set(turret.pos.x, turret.pos.y - TURRETS.gunHeight, turret.pos.z);
      group.add(new THREE.Mesh(shapes.base, metal));
      const head = new THREE.Group();
      head.position.y = shapes.pivot;
      head.add(new THREE.Mesh(shapes.head, metal));
      const gun = new THREE.Group();
      gun.add(new THREE.Mesh(shapes.gun, metal), new THREE.Mesh(shapes.glow, lit));
      head.add(gun);
      group.add(head);
      this.group.add(group);
      this.turretMeshes.push({ turret, group, head, gun, shapes, muzzle: new THREE.Vector3() });
    }

    // ---- flak shells: short glowing streaks -------------------------------------------------------------------
    const shell = new THREE.IcosahedronGeometry(0.32, 0).scale(1, 1, 3.2);
    const shellMaterial = glowMaterial(false);
    shellMaterial.color.set(WAVE_COLOURS.flakShell);
    this.geometries.push(shell);
    this.materials.push(shellMaterial);
    this.shells = pool(shell, shellMaterial, FLAK.pool);
    this.group.add(this.shells);

    // ---- the lance's beam: a long cylinder along +Z from 0 to 1, two copies (glow and core) per lance -----------
    const beam = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    const beamMaterial = glowMaterial(false);
    this.geometries.push(beam);
    this.materials.push(beamMaterial);
    this.beams = pool(beam, beamMaterial, sim.turrets.length * 2, new THREE.Color('#ffffff'));
    this.group.add(this.beams);

    // ---- the city core over the plaza ------------------------------------------------------------------------
    const shapes = coreShapes(CORE.height);
    this.geometries.push(shapes.crystal, shapes.rings, shapes.column);
    const crystalMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, color: this.coreGood, toneMapped: false });
    const ringMaterial = glowMaterial();
    ringMaterial.color.copy(this.coreGood);
    const columnMaterial = glowMaterial();
    columnMaterial.color.copy(this.coreGood);
    this.materials.push(crystalMaterial, ringMaterial, columnMaterial);
    const coreGroup = new THREE.Group();
    const crystal = new THREE.Mesh(shapes.crystal, crystalMaterial);
    const rings = new THREE.Mesh(shapes.rings, ringMaterial);
    crystal.position.y = rings.position.y = CORE.height;
    const column = new THREE.Mesh(shapes.column, columnMaterial);
    coreGroup.add(crystal, rings, column);
    this.group.add(coreGroup);
    this.core = { group: coreGroup, crystal, rings, column, crystalMaterial, ringMaterial, columnMaterial };

    // ---- effects -----------------------------------------------------------------------------------------------
    const burst = new THREE.IcosahedronGeometry(1, 1);
    const shard = shardShape();
    const zap = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
    const burstMaterial = glowMaterial(false);
    const shardMaterial = glowMaterial(false);
    shardMaterial.side = THREE.DoubleSide;
    const zapMaterial = glowMaterial(false);
    this.geometries.push(burst, shard, zap);
    this.materials.push(burstMaterial, shardMaterial, zapMaterial);
    const black = new THREE.Color(0, 0, 0);
    this.burstMesh = pool(burst, burstMaterial, BURSTS, black);
    this.shardMesh = pool(shard, shardMaterial, SHARDS, black);
    this.zapMesh = pool(zap, zapMaterial, ZAPS, black);
    this.group.add(this.burstMesh, this.shardMesh, this.zapMesh);
    for (let i = 0; i < BURSTS; i++) this.bursts.push({ live: false, pos: new THREE.Vector3(), age: 0, life: 1, from: 1, to: 1, colour: new THREE.Color() });
    for (let i = 0; i < SHARDS; i++) this.shards.push({ live: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), turn: new THREE.Quaternion(), spin: new THREE.Vector3(), age: 0, life: 1 });
    for (let i = 0; i < ZAPS; i++) this.zaps.push({ live: false, from: new THREE.Vector3(), to: new THREE.Vector3(), age: 0, life: 1, width: 0.2, colour: new THREE.Color() });
  }

  // ---- What happens, shown -------------------------------------------------------------------------------------

  /** A burst of light at `at`: growing from `from` to `to` metres round over `life` seconds, fading as it goes. */
  burst(at: THREE.Vector3, hex: string | THREE.Color, from: number, to: number, life: number): void {
    const b = this.bursts[this.nextBurst];
    this.nextBurst = (this.nextBurst + 1) % BURSTS;
    b.live = true; b.pos.copy(at); b.age = 0; b.life = life; b.from = from; b.to = to;
    if (typeof hex === 'string') b.colour.set(hex); else b.colour.copy(hex);
  }

  /** A short bright line from `from` to `to`. */
  zap(from: THREE.Vector3, to: THREE.Vector3, hex: string, life: number, width: number): void {
    const z = this.zaps[this.nextZap];
    this.nextZap = (this.nextZap + 1) % ZAPS;
    z.live = true; z.from.copy(from); z.to.copy(to); z.age = 0; z.life = life; z.width = width; z.colour.set(hex);
  }

  /**
   * A SECTION SHATTERS: its glass falls away in shards, from all over the section (the dome's own shader breaks the
   * glass itself, dome.ts), tumbling down and out, and a white flash where it was hit.
   */
  shatter(section: number, at: THREE.Vector3): void {
    const slice = (Math.PI * 2) / DOME_SECTIONS;
    for (let i = 0; i < 70; i++) {
      const s = this.shards[this.nextShard];
      this.nextShard = (this.nextShard + 1) % SHARDS;
      const az = (section + Math.random()) * slice, up = (4 + Math.random() * 70) * (Math.PI / 180);
      s.pos.set(Math.sin(az) * Math.cos(up), Math.sin(up), Math.cos(az) * Math.cos(up)).multiplyScalar(DOME_RADIUS * 0.97);
      // (out a little, mostly down; some fall inside)
      s.vel.copy(s.pos).normalize().multiplyScalar((Math.random() - 0.35) * 8);
      s.vel.y -= Math.random() * 4;
      s.turn.setFromEuler(this.euler.set(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      s.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8);
      s.age = 0;
      s.life = 1.8 + Math.random() * 1.6;
      s.live = true;
    }
    this.burst(at, '#ffffff', 2, 16, 0.6);
    this.burst(at, WAVE_COLOURS.coreHurt, 4, 24, 1.0);
  }

  /** The core falls: its crystal goes in a great burst (until the next wave). */
  coreFalls(): void {
    this.coreDown = true;
    this.v.set(0, CORE.height, 0);
    this.burst(this.v, '#ffffff', 3, 26, 0.9);
    this.burst(this.v, WAVE_COLOURS.coreHurt, 5, 40, 1.6);
    this.burst(this.v, WAVE_COLOURS.flakBurst, 2, 30, 1.2);
  }

  /** The core made whole again (a new wave). */
  coreWhole(): void { this.coreDown = false; }

  /** Where a turret's muzzle is now (the barrel that fired last): for its flash. */
  muzzleOf(turret: Turret, out: THREE.Vector3): THREE.Vector3 {
    const t = this.turretMeshes.find((x) => x.turret === turret);
    if (!t) return out.copy(turret.pos);
    out.copy(t.shapes.muzzles[turret.barrel % t.shapes.muzzles.length]);
    return t.gun.localToWorld(out);
  }

  // ---- Each frame -----------------------------------------------------------------------------------------------

  update(dt: number, elapsed: number, camera: THREE.Camera): void {
    const sim = this.sim;
    const eye = camera.getWorldPosition(this.w);
    // THE ENEMIES: every live one written in turn, each kind's meshes drawing only as many as are live
    for (const kind of ['wisp', 'tank'] as const) {
      const k = this.kinds[kind];
      let n = 0;
      for (const e of sim.enemies) {
        if (!e.live || e.kind !== kind) continue;
        // (facing the way it moves; a tank keeps upright)
        this.v.copy(e.vel);
        if (kind === 'tank') this.v.y *= 0.2;
        if (this.v.lengthSq() < 1e-4) this.v.copy(e.dir);
        this.q.setFromUnitVectors(this.forward, this.v.normalize());
        const size = Math.max(ENEMIES[kind].radius, e.pos.distanceTo(eye) * LEAST_SIZE_PER_METRE);
        this.s.setScalar(size);
        this.m.compose(e.pos, this.q, this.s);
        k.body.setMatrixAt(n, this.m);
        k.glow.setMatrixAt(n, this.m);
        // (its glow: gold while she aims at it, white-hot for a moment when hit)
        this.c.copy(e.slot === this.aimed ? this.gold : k.colour).multiplyScalar(1 + e.flash * 2.5);
        k.glow.setColorAt(n, this.c);
        n++;
      }
      for (const mesh of [k.body, k.glow]) {
        mesh.count = n;
        mesh.visible = n > 0;
        if (n > 0) mesh.instanceMatrix.needsUpdate = true;
      }
      if (n > 0 && k.glow.instanceColor) k.glow.instanceColor.needsUpdate = true;
    }

    // THE TURRETS: their heads turned, their guns tipped, as the logic has them
    for (const t of this.turretMeshes) {
      t.head.rotation.y = t.turret.yaw;
      t.gun.rotation.x = -t.turret.pitch;
      // (the flak's barrels kick back as they fire)
      if (t.turret.kind === 'flak') t.gun.position.z = -0.25 * Math.max(0, 1 - t.turret.sinceFired / 0.12);
    }
    this.group.updateMatrixWorld();

    // THE LANCE'S BEAM: from its tip to its target, flickering
    let beams = 0;
    for (const t of this.turretMeshes) {
      if (!t.turret.beam) continue;
      t.gun.localToWorld(t.muzzle.copy(t.shapes.muzzles[0]));
      this.v.copy(t.turret.beamTo).sub(t.muzzle);
      const length = this.v.length();
      if (length < 0.5) continue;
      this.q.setFromUnitVectors(this.forward, this.v.divideScalar(length));
      const flicker = 0.75 + 0.25 * Math.sin(elapsed * 47 + t.turret.ramp * 9);
      const heat = 0.6 + 0.4 * Math.min(1, t.turret.ramp / 2);
      this.s.set(0.42 * flicker * heat, 0.42 * flicker * heat, length);
      this.beams.setMatrixAt(beams, this.m.compose(t.muzzle, this.q, this.s));
      this.beams.setColorAt(beams++, this.c.set(WAVE_COLOURS.lanceBeam).multiplyScalar(0.55 * heat));
      this.s.set(0.1, 0.1, length);
      this.beams.setMatrixAt(beams, this.m.compose(t.muzzle, this.q, this.s));
      this.beams.setColorAt(beams++, this.c.setRGB(0.9, 1, 0.9).multiplyScalar(heat));
      // (sparks where it burns)
      if (Math.random() < dt * 22) this.burst(t.turret.beamTo, WAVE_COLOURS.lanceBeam, 0.4, 2.2, 0.25);
    }
    this.beams.count = beams;
    this.beams.visible = beams > 0;
    if (beams > 0) {
      this.beams.instanceMatrix.needsUpdate = true;
      if (this.beams.instanceColor) this.beams.instanceColor.needsUpdate = true;
    }

    // FLAK SHELLS in flight
    let shells = 0;
    for (const s of sim.shells) {
      if (!s.live) continue;
      this.q.setFromUnitVectors(this.forward, this.v.copy(s.vel).normalize());
      this.s.setScalar(1);
      this.shells.setMatrixAt(shells++, this.m.compose(s.pos, this.q, this.s));
    }
    this.shells.count = shells;
    this.shells.visible = shells > 0;
    if (shells > 0) this.shells.instanceMatrix.needsUpdate = true;

    // THE CORE: turning rings, its colour from teal to red as it is hurt, flashing when zapped, flickering when low
    {
      const health = sim.coreHp / CORE.hp;
      const low = health < 0.35 ? 0.5 + 0.5 * Math.sin(elapsed * 14) : 1;
      this.c.copy(this.coreHurt).lerp(this.coreGood, health).multiplyScalar(low * (1 + sim.coreFlash * 1.5));
      this.core.crystalMaterial.color.copy(this.c);
      this.core.ringMaterial.color.copy(this.c);
      this.core.columnMaterial.color.copy(this.c).multiplyScalar(0.8);
      this.core.rings.rotation.y = elapsed * 0.6;
      this.core.crystal.rotation.y = -elapsed * 0.35;
      this.core.crystal.position.y = CORE.height + Math.sin(elapsed * 1.3) * 0.4;
      this.core.crystal.visible = this.core.rings.visible = !this.coreDown;
      this.core.column.visible = !this.coreDown;
    }

    // THE EFFECTS
    this.stepBursts(dt);
    this.stepShards(dt);
    this.stepZaps(dt);
  }

  private stepBursts(dt: number): void {
    let n = 0;
    for (const b of this.bursts) {
      if (!b.live) continue;
      b.age += dt;
      const k = b.age / b.life;
      if (k >= 1) { b.live = false; continue; }
      const grow = 1 - (1 - k) * (1 - k);
      this.s.setScalar(b.from + (b.to - b.from) * grow);
      this.q.identity();
      this.burstMesh.setMatrixAt(n, this.m.compose(b.pos, this.q, this.s));
      // (adding light: a darker colour is a fainter burst, so it fades by its colour alone)
      this.burstMesh.setColorAt(n++, this.c.copy(b.colour).multiplyScalar(Math.pow(1 - k, 1.6)));
    }
    this.burstMesh.count = n;
    this.burstMesh.visible = n > 0;
    if (n > 0) {
      this.burstMesh.instanceMatrix.needsUpdate = true;
      if (this.burstMesh.instanceColor) this.burstMesh.instanceColor.needsUpdate = true;
    }
  }

  private stepShards(dt: number): void {
    let n = 0;
    for (const s of this.shards) {
      if (!s.live) continue;
      s.age += dt;
      if (s.age >= s.life || s.pos.y < 0) { s.live = false; continue; }
      s.vel.y -= 12 * dt;
      s.pos.addScaledVector(s.vel, dt);
      // (turning: a small turn about its spin each frame)
      this.v.copy(s.spin).multiplyScalar(dt);
      this.q.setFromAxisAngle(this.w.copy(this.v).normalize(), this.v.length());
      s.turn.premultiply(this.q);
      this.s.setScalar(1.4);
      this.shardMesh.setMatrixAt(n, this.m.compose(s.pos, s.turn, this.s));
      const k = s.age / s.life;
      // (a glint as it turns: brighter when its face meets the eye, faked by its spin's phase)
      const glint = 0.55 + 0.45 * Math.abs(Math.sin(s.age * 9 + s.spin.x));
      this.shardMesh.setColorAt(n++, this.c.set(WAVE_COLOURS.shard).multiplyScalar(glint * (1 - k)));
    }
    this.shardMesh.count = n;
    this.shardMesh.visible = n > 0;
    if (n > 0) {
      this.shardMesh.instanceMatrix.needsUpdate = true;
      if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;
    }
  }

  private stepZaps(dt: number): void {
    let n = 0;
    for (const z of this.zaps) {
      if (!z.live) continue;
      z.age += dt;
      const k = z.age / z.life;
      if (k >= 1) { z.live = false; continue; }
      this.v.copy(z.to).sub(z.from);
      const length = this.v.length();
      if (length < 0.05) continue;
      this.q.setFromUnitVectors(this.forward, this.v.divideScalar(length));
      this.s.set(z.width, z.width, length);
      this.zapMesh.setMatrixAt(n, this.m.compose(z.from, this.q, this.s));
      this.zapMesh.setColorAt(n++, this.c.copy(z.colour).multiplyScalar(1 - k));
    }
    this.zapMesh.count = n;
    this.zapMesh.visible = n > 0;
    if (n > 0) {
      this.zapMesh.instanceMatrix.needsUpdate = true;
      if (this.zapMesh.instanceColor) this.zapMesh.instanceColor.needsUpdate = true;
    }
  }

  /** What it draws now, for the debug readout: draws and triangles of the wave's own meshes. */
  cost(): { draws: number; triangles: number } {
    let draws = 0, triangles = 0;
    this.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !o.visible) return;
      const index = mesh.geometry.index, count = index ? index.count : mesh.geometry.getAttribute('position').count;
      const copies = (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 1;
      if (copies <= 0) return;
      draws++;
      triangles += (count / 3) * copies;
    });
    return { draws, triangles: Math.round(triangles) };
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
  }
}
