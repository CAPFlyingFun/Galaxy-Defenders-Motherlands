// ============================================================================
// totlTest.ts -- THE TOTL EXPORTS IN PLAIN three.js (totl-test.html; development server only).
//
// Loads exports/totl-legacy/mary.glb and john.glb through exports/totl-legacy/totlCharacters.ts ONLY: nothing of
// Galaxy Defenders, as TOTL: Legacy will. For the export's tests and pictures (scripts in /tmp drive `window.totlTest`).
//   ?palette=brightOrange   ?belly=100   ?clip=jog   ?who=mary,john
//   ?appearance=aurora|nathan or ?eyes=#3f74b0&skin=#9c6c48&brows=#3a2a20&hair_colour=golden-blonde (totlAppearance.ts)
// ============================================================================
import * as THREE from 'three';
import { loadTotlCharacter, type TotlInstance } from '../../../exports/totl-legacy/totlCharacters';

// (the files, as the development server hands them out from outside the game's folder)
import maryGlb from '../../../exports/totl-legacy/mary.glb?url';
import maryMask from '../../../exports/totl-legacy/mary-palette-mask.png?url';
import johnGlb from '../../../exports/totl-legacy/john.glb?url';
import johnMask from '../../../exports/totl-legacy/john-palette-mask.png?url';
const FILES: Record<string, [string, string]> = { mary: [maryGlb, maryMask], john: [johnGlb, johnMask] };
// (the appearance kit: exports/totl-legacy/appearance/, made by Game/scripts/make_totl_appearance.py)
import { addAppearance, addHairColour, loadAppearanceKit } from '../../../exports/totl-legacy/totlAppearance';
import kitJson from '../../../exports/totl-legacy/appearance/appearance.json?url';
import maryFace from '../../../exports/totl-legacy/appearance/mary-face.png?url';
import maryFaceJson from '../../../exports/totl-legacy/appearance/mary-face.json?url';
import marySkin from '../../../exports/totl-legacy/appearance/mary-skin.png?url';
import johnFace from '../../../exports/totl-legacy/appearance/john-face.png?url';
import johnFaceJson from '../../../exports/totl-legacy/appearance/john-face.json?url';
import johnSkin from '../../../exports/totl-legacy/appearance/john-skin.png?url';
const KIT_FILES: Record<string, string> = {
  'appearance/appearance.json': kitJson,
  'appearance/mary-face.png': maryFace, 'appearance/mary-face.json': maryFaceJson, 'appearance/mary-skin.png': marySkin,
  'appearance/john-face.png': johnFace, 'appearance/john-face.json': johnFaceJson, 'appearance/john-skin.png': johnSkin,
};

async function start(): Promise<void> {
  const asked = new URLSearchParams(location.search);
  const status = document.getElementById('status')!;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2030);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4036, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const grid = new THREE.GridHelper(10, 20, 0x556080, 0x343c52);
  scene.add(grid);
  const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.05, 100);
  camera.position.set(0, 1.1, 4.2);
  camera.lookAt(0, 0.95, 0);

  const who = (asked.get('who') ?? 'mary,john').split(',');
  const t0 = performance.now();
  const loaded: Record<string, Awaited<ReturnType<typeof loadTotlCharacter>>> = {};
  for (const id of who) loaded[id] = await loadTotlCharacter(FILES[id][0], FILES[id][1]);
  const seconds = (performance.now() - t0) / 1000;
  const instances: Record<string, TotlInstance> = {};
  who.forEach((id, i) => {
    const one = loaded[id].instance(asked.get('palette'));
    one.root.position.x = (i - (who.length - 1) / 2) * 0.9;
    scene.add(one.root);
    if (asked.has('belly')) one.setBelly(Number(asked.get('belly')));
    one.play(asked.get('clip') ?? 'idle', 0);
    instances[id] = one;
  });
  // THE APPEARANCE (?appearance=aurora|nathan, or ?eyes= ?skin= ?brows=): the kit on each one's body material
  const looks: Record<string, ReturnType<typeof addAppearance>> = {};
  if (asked.has('appearance') || asked.has('eyes') || asked.has('skin') || asked.has('brows') || asked.has('hair_colour')) {
    const doc = await (await fetch(kitJson)).json();
    for (const id of who) {
      const kit = await loadAppearanceKit((file) => KIT_FILES[file], id as 'mary' | 'john');
      let body: THREE.MeshStandardMaterial | null = null, hairMat: THREE.MeshStandardMaterial | null = null;
      instances[id].root.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && !Array.isArray(m) && m.name === 'body') body = m;
        if (m && !Array.isArray(m) && m.name === 'hair') hairMat = m;
      });
      // (her hair's colour: ?hair_colour=<key>, or the preset's)
      const hairKey = asked.get('hair_colour') ?? (asked.get('appearance') ? doc.defaults[asked.get('appearance')!]?.appearance.hair.colour : null);
      if (hairMat) addHairColour(hairMat, kit).set(kit.hairColours.find((c) => c.key === hairKey) ?? null);
      if (!body) continue;
      looks[id] = addAppearance(body, kit);
      const named = asked.get('appearance');
      const preset = named ? doc.defaults[named]?.appearance : null;
      const eye = preset ? doc.eyes.find((e: { key: string }) => e.key === preset.eyes) : null;
      const skin = preset ? doc.skin.find((e: { key: string }) => e.key === preset.skin) : null;
      const hair = preset ? doc.hair.colours.find((e: { key: string }) => e.key === preset.hair.colour) : null;
      looks[id].set({
        eyesOuter: asked.get('eyes') ?? eye?.outer ?? null, eyesInner: asked.get('eyes') ? null : eye?.inner ?? null,
        skin: asked.get('skin') ?? skin?.colour ?? null, brows: asked.get('brows') ?? (hair ? hair.brows : null),
      });
    }
  }
  const clock = new THREE.Clock();
  let held = false;
  const frame = (dt: number): void => { for (const one of Object.values(instances)) one.update(dt); renderer.render(scene, camera); };
  renderer.setAnimationLoop(() => { if (!held) frame(Math.min(0.05, clock.getDelta())); });
  status.textContent = `loaded ${who.join(' + ')} in ${seconds.toFixed(1)} s`;
  (window as unknown as Record<string, unknown>).totlTest = {
    THREE, renderer, scene, camera, instances, loaded, seconds, looks,
    hold: (on: boolean) => { held = on; },
    advance: (time: number) => { frame(time); },
    picture: () => { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.92); },
    info: () => renderer.info.render,
  };
}

start().catch((error) => {
  document.getElementById('status')!.textContent = String((error as Error)?.stack ?? error);
  (window as unknown as Record<string, unknown>).totlTestError = String((error as Error)?.stack ?? error);
});
