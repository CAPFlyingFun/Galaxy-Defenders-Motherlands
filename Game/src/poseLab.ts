// ============================================================================
// poseLab.ts -- THE POSE BUILDER, IN THE GAME (pose-lab.html). A DEV TOOL.
// (Joshua, 2026-11-26: "copy and import Beyond Extinction's animation/pose
// builder in the game so I can save my own poses and animations and upload to
// you to save in the game, then you can just do animations between different
// poses".)
//
// THE PANEL IS THE CHARACTER BUILDER'S OWN (Char_B sarahlab/poseBuilderPanel.ts,
// itself Beyond Extinction's Animation Editor brought into CCBS on 2026-11-26):
// pick a part, move its joints in a clinician's degrees, START FROM her current
// pose, COPY TO OTHER SIDE, SWAP SIDES, SAVE POSE, keys on a timeline, PLAY,
// LOOP, SAVE CLIP, EXPORT ALL (ccbs-poses.json) and IMPORT. It is plain DOM and
// talks to its room only through `hooks`; here the hooks are the GAME'S: her
// fast body (Mary's or John's, as the game draws them), the game's pose player
// (heroine/fast/posePlayer.ts) and the game's library (heroine/poses/
// poseLibrary.ts: the builder's sixteen, the game's own files, his own on this
// device in the builder's own store). So a pose made here is the same data, in
// the same file and under the same key on this site, as one made in CCBS.
//
// WHAT THE GAME ADDS AROUND IT: the page held on its side (932 x 430), her body
// on the left and the panel in a drawer on the right (the builder lays it out
// for a phone held upright); MARY / JOHN; her belly; TRY, which plays a pose or
// a clip of the library on her the way the GAME will (eased in over 0.6 s from
// whatever she is doing, and back out with GAME'S POSE), and DEMO, a sequence of
// them; a TAP ON HER BODY picks that part in the panel; orbit and pinch the view.
// EXPORT ALL on a phone opens the phone's share sheet (AirDrop, Messages, Files),
// so the file can be sent straight away.
//
// Opened from the game: Settings -> TEST TOOLS -> Pose builder (the game lets go
// of everything first: core/restart.ts `leaveGameFor`). ◀ GAME goes back.
// Address: ?who=mary|john, ?detail=1..100, ?drawer=off, ?hold (scripts: see the
// end of this file, `window.poseLab`).
// ============================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { BodyAngles } from '@charb/actor/bodyAngles';
import type { PoseClip } from '@charb/actor/poseClip';
import type { PoseSpec } from '@charb/actor/poseLibrary';
import { POSE_BUILDER_ACTION, PoseBuilderPanel, type BuilderDraft, type PoseBuilderHooks } from '@charb/sarahlab/poseBuilderPanel';
import type { PoseStore } from '@charb/sarahlab/poseStore';
import type { FrameInfo } from './core/contracts';
import { onPhone, setTextureCaps } from './core/textureSizes';
import { loadHeroineSettings, outfitLook } from './heroine/heroineSettings';
import { createFastHeroine, type FastHeroine } from './heroine/fast/fastHeroine';
import { nearestDetail } from './heroine/fast/detailLevels';
import { lookKey, LOOKS } from './heroine/looks';
import { allClips, allPoses, deviceStore, libraryPoses } from './heroine/poses/poseLibrary';
import { HolsterUse } from './world/holsterUse';

const MAX_STEP = 1 / 20;
/** Where the page remembers who was being posed. */
const WHO_KEY = 'gdm.poseLab.who';
/** Where the game left the address to come back to (core/restart.ts `leaveGameFor`). */
const BACK_KEY = 'gdm.poseLab.back';
/** The builder's draft pose and a clip being played are shown under these ids (as its room does). */
const DRAFT_ID = '__draft';

type Who = 'mary' | 'john';
/** Which of the panel's parts each joint dot picks (its PART chips: BODY, BACK, NECK, L ARM, R ARM, L LEG, R LEG). */
const DOT_PARTS: Record<string, string> = {
  pelvis: 'body', spine: 'back', chest: 'back', neck: 'neck', head: 'neck',
  shoulderL: 'armL', elbowL: 'armL', wristL: 'armL', shoulderR: 'armR', elbowR: 'armR', wristR: 'armR',
  hipL: 'legL', kneeL: 'legL', ankleL: 'legL', hipR: 'legR', kneeR: 'legR', ankleR: 'legR',
};

/** A pose's angles rounded as the builder's room rounds them (a tenth of a degree; fingers to a hundredth). */
function tidyAngles(a: BodyAngles): BodyAngles {
  const one = <T extends object | undefined>(x: T): T => (x ? (Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'number' ? (k === 'fingers' ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10 || 0) : v])) as T) : x);
  return { back: one(a.back), neck: one(a.neck), armL: one(a.armL), armR: one(a.armR), legL: one(a.legL), legR: one(a.legR) };
}

/** The builder's draft as a pose of the library (as its room's `draftSpec`). */
const draftSpec = (d: BuilderDraft): PoseSpec => ({
  id: DRAFT_ID, name: d.name, sheet: 'mine', ref: 'the pose builder', tags: [], support: d.support,
  ...(d.support === 'seat' ? { seat: d.seat } : {}), body: { ...d.body }, angles: d.angles, contacts: [],
});

async function start(): Promise<void> {
  const host = document.getElementById('app')!, bar = document.getElementById('bar')!, drawer = document.getElementById('drawer')!;
  const status = document.getElementById('status')!, note = document.getElementById('note')!, tab = document.getElementById('drawer-tab') as HTMLButtonElement;
  const asked = new URLSearchParams(location.search);
  // (the game's own settings: her outfit, her textures' sizes; the page is lighter than the game, one body and a floor)
  const settings = loadHeroineSettings(asked);
  await setTextureCaps({ character: settings.characterTextures, world: settings.worldTextures });
  const phone = onPhone();

  // ---- renderer, scene, lights, floor ------------------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: !phone, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 2 : 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2028);
  // (the Character Room's four lights, as the heroine lab uses: she can be compared with CCBS side by side)
  scene.add(new THREE.HemisphereLight(0xe8eef6, 0x5a5f68, 1.35));
  const key = new THREE.DirectionalLight(0xfff2e2, 2.0); key.position.set(1.5, 2.8, 2.2);
  const rim = new THREE.DirectionalLight(0xbfd8ff, 0.9); rim.position.set(-2, 1.8, -2);
  const under = new THREE.DirectionalLight(0xffeedd, 0.7); under.position.set(0.6, -1.0, 2.0);
  scene.add(key, rim, under);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.MeshStandardMaterial({ color: 0x2b313a, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  const grid = new THREE.GridHelper(8, 16, 0x5a6678, 0x3a4350);
  grid.position.y = 0.002;
  scene.add(floor, grid);
  // A STOOL under her when the pose she shows sits on a seat (the pose's `seat`, metres high), as the builder's room draws one
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 1, 24), new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: 0.8 }));
  stool.visible = false;
  scene.add(stool);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.03, 100);
  camera.position.set(0.9, 1.3, 3.7);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0, 1.0, 0);
  orbit.enableDamping = true;
  orbit.minDistance = 0.4;
  orbit.maxDistance = 8;

  // ---- the joint dots (a tap near one picks its part in the panel) --------------------------------------------------
  const dotMaterial = (color: number) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 });
  const dotGeometry = new THREE.SphereGeometry(0.018, 10, 8);
  const plainDot = dotMaterial(0x9fd8ff), pickedDot = dotMaterial(0xd4a853);
  const dots = new Map<string, THREE.Mesh>();
  for (const name of Object.keys(DOT_PARTS)) {
    const dot = new THREE.Mesh(dotGeometry, plainDot);
    dot.renderOrder = 10;
    dot.visible = false;
    scene.add(dot);
    dots.set(name, dot);
  }

  // ---- the body: Mary or John, one at a time ------------------------------------------------------------------------
  let who: Who = asked.get('who') === 'john' ? 'john' : asked.get('who') === 'mary' ? 'mary' : localStorage.getItem(WHO_KEY) === 'john' ? 'john' : 'mary';
  let heroine: FastHeroine | null = null;
  let loading = false;
  let belly = 0;
  const lookFor = (w: Who): string => (w === 'john' ? 'john' : lookKey(outfitLook(settings.outfit, settings.catsuitNeck)));
  /** Her detail here: the address's, else 30 on a phone (her face, bust, belly, hands and arms stay at 100 near the camera) and 100 on a computer. */
  const detail = nearestDetail(Number(asked.get('detail') ?? (phone ? 30 : 100)) || 30);

  async function load(next: Who): Promise<void> {
    if (loading) return;
    loading = true;
    note.style.display = 'block';
    // (one body at a time: the old one let go first, as the game changes an outfit)
    const shownBefore = heroine ? heroine.poses.shownPose() : null;
    const clipBefore = heroine ? heroine.poses.clipNow() : null;
    if (heroine) { heroine.dispose(); heroine = null; }
    who = next;
    localStorage.setItem(WHO_KEY, who);
    paintBar();
    const look = lookFor(who);
    try {
      const made = await createFastHeroine({
        renderer, scene, look, detail,
        sharpParts: settings.sharpParts !== 'off',
        suitKnit: settings.suitKnit,
        hairStrands: settings.hairStrands !== 'off',
        skinTexture: settings.skinTexture !== 'off',
        faceLocks: settings.faceLocks === 'on',
        ...(who === 'john' ? { headDetail: 100 } : {}),
        onProgress: (stage) => { note.textContent = `Loading ${who === 'john' ? 'John' : 'Mary'}: ${stage}…`; },
      });
      scene.add(made.root);
      made.setPosition(0, 0, 0);
      made.setYaw(0);
      // (her belly: the game's own setting, else her look's)
      if (who === 'mary') {
        const saved = Number(localStorage.getItem('gdm.belly'));
        belly = Number.isFinite(saved) && localStorage.getItem('gdm.belly') !== null ? saved : LOOKS[look]?.body.bump ?? 10;
        made.setBelly(belly);
      }
      // (her guns into their holsters, as the game starts her: in her hands they would go wherever a pose puts her hands)
      new HolsterUse(made).startHolstered();
      heroine = made;
      // (what was shown on the other body is shown on this one: the same pose, on his or her own bones)
      if (clipBefore) made.poses.showClipAt(clipBefore.clip, clipBefore.t);
      else if (shownBefore) made.poses.show(shownBefore);
      note.style.display = 'none';
    } catch (error) {
      note.textContent = `${who === 'john' ? 'John' : 'Mary'} did not load: ${String((error as Error)?.message ?? error)}`;
      console.error(error);
    }
    loading = false;
    paintBar();
    fillTry();
  }
  const player = () => heroine?.poses ?? null;

  // ---- the builder's panel, on the game's hooks -------------------------------------------------------------------
  // HIS OWN POSES ARE THE BUILDER'S OWN STORE (poseStore.ts), wrapped only so the TRY list is filled again on a change
  const own = deviceStore();
  const store: PoseStore = {
    ...own,
    savePose: (p) => { const r = own.savePose(p); fillTry(); return r; },
    removePose: (id) => { own.removePose(id); fillTry(); },
    saveClip: (c) => { const r = own.saveClip(c); fillTry(); return r; },
    removeClip: (id) => { own.removeClip(id); fillTry(); },
    importJson: (text) => { const r = own.importJson(text); fillTry(); return r; },
  };
  /** A file for him: on a phone the share sheet (send it straight on), else a download. */
  const download = (name: string, text: string): void => {
    const save = (): void => {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    };
    try {
      const file = new File([text], name, { type: 'application/json' });
      if (phone && navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file], title: name }).catch((e: unknown) => { if ((e as Error)?.name !== 'AbortError') save(); }); return; }
    } catch { /* no share sheet here: a download */ }
    save();
  };
  let draftName = 'my pose';
  const hooks: PoseBuilderHooks = {
    // (the pose she shows now, or the game's own pose she stands in, read back as the builder's angles)
    startFrom: () => {
      const p = player(), spec = p?.shownPose() ?? null;
      const angles = p ? tidyAngles(p.currentAngles()) : {};
      return {
        name: spec && spec.id !== DRAFT_ID && !spec.id.includes('@') ? spec.name : draftName,
        support: spec?.support ?? 'feet', seat: spec?.seat ?? 0.45,
        body: { yaw: spec?.body?.yaw ?? 0, pitch: spec?.body?.pitch ?? 0, roll: spec?.body?.roll ?? 0 }, angles,
      };
    },
    show: (d) => { draftName = d.name; player()?.show(draftSpec(d)); },
    play: (clip, t) => { if (!clip) player()?.pause(); else player()?.play(clip, { from: t, blend: 0 }); },
    playing: () => { const c = player()?.clipNow(); return c?.playing ? { t: c.t } : null; },
    scrub: (clip, t) => player()?.showClipAt(clip, t),
    store,
    // (the builder's library and the game's shipped poses, and his own: any of them can be dropped in as a key)
    library: () => [...libraryPoses(), ...own.poses()],
    plain: (angles) => { const p = player(); return p ? tidyAngles(p.plainAngles(angles)) : angles; },
    download,
  };
  const panel = new PoseBuilderPanel(hooks);
  drawer.appendChild(panel.root);
  if (asked.get('drawer') === 'off') document.body.classList.add('drawer-closed');
  const paintTab = () => { tab.textContent = document.body.classList.contains('drawer-closed') ? '⟨' : '⟩'; fit(); };
  tab.addEventListener('click', () => { document.body.classList.toggle('drawer-closed'); paintTab(); });

  // ---- the bar along the top --------------------------------------------------------------------------------------
  const button = (label: string, onTap: () => void, title = ''): HTMLButtonElement => {
    const b = document.createElement('button');
    b.className = 'pl-btn'; b.textContent = label; if (title) b.title = title;
    b.addEventListener('click', onTap);
    bar.appendChild(b);
    return b;
  };
  const backButton = button('◀ Game', () => leave(), 'Back to the game');
  const maryButton = button('Mary', () => { if (who !== 'mary') void load('mary'); });
  const johnButton = button('John', () => { if (who !== 'john') void load('john'); });
  const bellyBox = document.createElement('label');
  bellyBox.className = 'pl-belly';
  const bellyText = document.createElement('span');
  const bellySlider = document.createElement('input');
  bellySlider.type = 'range'; bellySlider.min = '0'; bellySlider.max = '200'; bellySlider.step = '1';
  bellySlider.addEventListener('input', () => { belly = Number(bellySlider.value); heroine?.setBelly(belly); paintBar(); });
  bellyBox.append(bellyText, bellySlider);
  bar.appendChild(bellyBox);
  // TRY: a pose or clip of the library on her as the game plays it (posePlayer.ts: eased in over 0.6 s)
  const trySelect = document.createElement('select');
  trySelect.className = 'pl-select';
  trySelect.setAttribute('aria-label', 'Try a pose or a clip as the game plays it');
  trySelect.addEventListener('change', () => {
    const [kind, id] = trySelect.value.split('|');
    trySelect.value = '';
    if (!id || !player()) return;
    if (kind === 'clip') player()!.play(id, { blend: 0.6 }); else player()!.to(id, 0.6);
  });
  bar.appendChild(trySelect);
  button('Game\'s pose', () => player()?.stop(0.6), 'Give her back to the game, eased out over 0.6 s');
  button('Demo', () => void demo(), 'A sequence: a pose, a clip, another pose, back to the game');
  function fillTry(): void {
    const keep = trySelect.value;
    trySelect.replaceChildren();
    const option = (value: string, text: string, parent: HTMLElement = trySelect): void => { const o = document.createElement('option'); o.value = value; o.textContent = text; parent.appendChild(o); };
    option('', 'Try ▾');
    const poses = document.createElement('optgroup'); poses.label = 'Poses';
    for (const p of allPoses()) option(`pose|${p.id}`, p.name, poses);
    const clips = document.createElement('optgroup'); clips.label = 'Clips';
    for (const c of allClips()) option(`clip|${c.id}`, c.name, clips);
    trySelect.append(poses, clips);
    trySelect.value = keep;
  }
  function paintBar(): void {
    maryButton.classList.toggle('on', who === 'mary');
    johnButton.classList.toggle('on', who === 'john');
    maryButton.disabled = johnButton.disabled = loading;
    bellyBox.style.display = who === 'mary' ? 'flex' : 'none';
    bellySlider.value = String(Math.round(belly));
    bellyText.textContent = `Belly ${Math.round(belly)}%`;
  }
  /** DEMO: what later code will do ("go to pose X over 0.6 s, hold, then pose Y"), with what the library has. */
  async function demo(): Promise<void> {
    const p = player();
    if (!p) return;
    const wave = allClips().find((c) => c.id === 'gdm-wave');
    await p.sequence([
      { to: 'core-02-hands-on-hips', blend: 0.6, hold: 1.2 },
      ...(wave ? [{ to: wave, blend: 0.5, hold: 2.4 }] : []),
      { to: 'core-05-thinking', blend: 0.7, hold: 1.2 },
      { to: null, blend: 0.6 },
    ]);
  }

  // ---- back to the game: let go of everything first, then go ------------------------------------------------------
  function leave(): void {
    backButton.disabled = true;
    note.textContent = 'Back to the game…'; note.style.display = 'block';
    try {
      heroine?.dispose(); heroine = null;
      panel.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    } catch { /* going anyway */ }
    const back = sessionStorage.getItem(BACK_KEY);
    sessionStorage.removeItem(BACK_KEY);
    window.setTimeout(() => location.assign(back && new URL(back, location.href).origin === location.origin ? back : './'), 300);
  }

  // ---- the view: fitted, and kept clear of the drawer --------------------------------------------------------------
  function fit(): void {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    // (her body in the middle of what the drawer leaves: the picture slid left by half the drawer's width)
    const open = !document.body.classList.contains('drawer-closed');
    const drawerWidth = open ? drawer.getBoundingClientRect().width : 0;
    if (drawerWidth > 0) camera.setViewOffset(w, h, drawerWidth / 2, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', fit);
  fit();

  // ---- a tap on her picks that part in the panel ---------------------------------------------------------------------
  let downAt: { x: number; y: number; t: number } | null = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    const d = downAt;
    downAt = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || performance.now() - d.t > 450 || !heroine) return;
    const rect = renderer.domElement.getBoundingClientRect(), joints = heroine.jointsNow(), v = new THREE.Vector3();
    let best = '', nearest = 34;   // (pixels: a fingertip's reach)
    for (const name of Object.keys(DOT_PARTS)) {
      const at = joints[name];
      if (!at) continue;
      v.set(at[0], at[1], at[2]).project(camera);
      if (v.z > 1) continue;
      const px = rect.left + (v.x + 1) / 2 * rect.width, py = rect.top + (1 - v.y) / 2 * rect.height;
      const far = Math.hypot(px - e.clientX, py - e.clientY);
      if (far < nearest) { nearest = far; best = name; }
    }
    if (!best) return;
    // (the panel's own PART chip, pressed as a finger would)
    panel.root.querySelector<HTMLButtonElement>(`[data-action="${POSE_BUILDER_ACTION.part}${DOT_PARTS[best]}"]`)?.click();
    if (document.body.classList.contains('drawer-closed')) { document.body.classList.remove('drawer-closed'); paintTab(); }
  });
  /** The part the panel has picked (its PART chip that is pressed). */
  const partPicked = (): string => {
    const on = panel.root.querySelector<HTMLElement>(`[data-action^="${POSE_BUILDER_ACTION.part}"][aria-pressed="true"]`);
    return on?.dataset.action?.slice(POSE_BUILDER_ACTION.part.length) ?? '';
  };

  // ---- one frame ---------------------------------------------------------------------------------------------------
  let elapsed = 0, fps = 0, refreshAt = 0;
  function frame(dt: number, draw = true): void {
    elapsed += dt;
    if (heroine) {
      const info: FrameInfo = { dt, elapsed };
      heroine.update(info);
      // (her joint dots, the part picked in gold)
      const joints = heroine.jointsNow(), picked = partPicked();
      for (const [name, dot] of dots) {
        const at = joints[name];
        dot.visible = !!at;
        if (at) dot.position.set(at[0], at[1], at[2]);
        dot.material = DOT_PARTS[name] === picked ? pickedDot : plainDot;
      }
      // (the stool under her seat, its top at the pose's seat height, under her hips)
      const shown = heroine.poses.shownPose();
      stool.visible = shown?.support === 'seat' && heroine.poses.active;
      if (stool.visible && shown) {
        const h = shown.seat ?? 0.45, l = joints.hipL, r = joints.hipR;
        stool.scale.set(1, h, 1);
        stool.position.set(l && r ? (l[0] + r[0]) / 2 : 0, h / 2, l && r ? (l[2] + r[2]) / 2 - 0.03 : 0);
      }
      // (the panel follows a clip as it plays: its scrubber and PLAY / STOP, ten times a second)
      const now = performance.now();
      if (now - refreshAt > 100) { refreshAt = now; panel.refresh(); }
    }
    orbit.update();
    if (draw) renderer.render(scene, camera);
  }
  const showStatus = (): void => {
    if (!heroine) { status.textContent = ''; return; }
    const s = heroine.stats(), p = heroine.poses, shown = p.shownPose(), clip = p.clipNow();
    const what = clip ? `clip ${clip.clip.name} ${clip.t.toFixed(2)} s${clip.playing ? ' ▶' : ''}` : shown ? `pose ${shown.id === DRAFT_ID ? `${shown.name} (editing)` : shown.name}` : 'the game\'s own pose';
    status.textContent = `${who === 'john' ? 'John' : 'Mary'} · ${what}\n${s.triangles.toLocaleString()} triangles · detail ${s.detail}% · ${fps.toFixed(0)} FPS`;
  };

  // ---- the page's own loop, and hooks for scripts ------------------------------------------------------------------
  let held = asked.has('hold'), last = performance.now(), statusAt = 0;
  const loop = (now: number): void => {
    const raw = Math.max(0, (now - last) / 1000);
    last = now;
    if (!held && !document.hidden) {
      frame(Math.min(MAX_STEP, raw));
      if (raw > 0) fps += (1 / raw - fps) / 10;
      if (now - statusAt > 250) { statusAt = now; showStatus(); }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  paintBar();
  fillTry();
  await load(who);
  panel.refresh();

  (window as unknown as Record<string, unknown>).poseLab = {
    get heroine() { return heroine; }, get player() { return player(); }, panel, scene, camera, renderer, orbit, THREE, store,
    load: (w: Who) => load(w), demo,
    hold: (on: boolean) => { held = on; },
    /** run `frames` frames, drawing only the last (a software renderer takes about a second a picture) */
    advance: (frames: number, dt = 1 / 30) => { for (let k = 0; k < frames; k++) frame(dt, k === frames - 1); showStatus(); },
    step: (frames: number, dt = 1 / 30) => { for (let k = 0; k < frames; k++) frame(dt, false); },
    picture: () => { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.9); },
    clipsKnown: (): readonly PoseClip[] => allClips(),
    get loading() { return loading; },
  };
}

start().catch((error) => {
  const note = document.getElementById('note');
  if (note) note.textContent = `The pose builder did not start: ${String((error as Error)?.stack ?? error)}`;
  (window as unknown as Record<string, unknown>).poseLabError = String((error as Error)?.stack ?? error);
  console.error(error);
});
