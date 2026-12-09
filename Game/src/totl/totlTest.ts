// ============================================================================
// totlTest.ts -- THE TOTL EXPORTS IN PLAIN three.js (totl-test.html; development server only).
//
// Loads exports/totl-legacy/mary.glb and john.glb through exports/totl-legacy/totlCharacters.ts ONLY: nothing of
// Galaxy Defenders, as TOTL: Legacy will. For the export's tests and pictures (scripts in /tmp drive `window.totlTest`).
//   ?palette=brightOrange   ?belly=100   ?clip=jog   ?who=mary,john
// ============================================================================
import * as THREE from 'three';
import { loadTotlCharacter, type TotlInstance } from '../../../exports/totl-legacy/totlCharacters';

// (the files, as the development server hands them out from outside the game's folder)
import maryGlb from '../../../exports/totl-legacy/mary.glb?url';
import maryMask from '../../../exports/totl-legacy/mary-palette-mask.png?url';
import johnGlb from '../../../exports/totl-legacy/john.glb?url';
import johnMask from '../../../exports/totl-legacy/john-palette-mask.png?url';
const FILES: Record<string, [string, string]> = { mary: [maryGlb, maryMask], john: [johnGlb, johnMask] };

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
  const clock = new THREE.Clock();
  let held = false;
  const frame = (dt: number): void => { for (const one of Object.values(instances)) one.update(dt); renderer.render(scene, camera); };
  renderer.setAnimationLoop(() => { if (!held) frame(Math.min(0.05, clock.getDelta())); });
  status.textContent = `loaded ${who.join(' + ')} in ${seconds.toFixed(1)} s`;
  (window as unknown as Record<string, unknown>).totlTest = {
    THREE, renderer, scene, camera, instances, loaded, seconds,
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
