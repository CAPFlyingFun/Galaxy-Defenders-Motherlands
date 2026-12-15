// ============================================================================
// clothingTest.ts -- THE CLOTHING LIBRARY IN PLAIN three.js (clothing-test.html; development server only).
//
// Loads the TOTL exports' Mary and John (exports/totl-legacy/: the same bodies, texture layout and skeletons TOTL runs)
// through exports/totl-legacy/totlCharacters.ts, and dresses them with outfits from exports/clothing-library/ through
// exports/clothing-library/clothingLibrary.ts ONLY: nothing of Galaxy Defenders, as another game would. For the
// library's tests and pictures (scripts in /tmp drive `window.clothingTest`).
//   ?mary=Female/ARCH-Research-Suit-M1   ?john=Male/Black-Suit-Any-Colour   ?palette=brightOrange   ?belly=100
//   ?pregnant=1 (Pregnancy on: her navel out, the body's own pregnant_N targets)   ?clip=idle   ?view=front|back|side|three
// ============================================================================
import * as THREE from 'three';
import { loadTotlCharacter, TOTL_PALETTES, type TotlInstance } from '../../../exports/totl-legacy/totlCharacters';
import { loadOutfit, wearOutfit, type WornOutfit } from '../../../exports/clothing-library/clothingLibrary';
import maryGlb from '../../../exports/totl-legacy/mary.glb?url';
import maryMask from '../../../exports/totl-legacy/mary-palette-mask.png?url';
import johnGlb from '../../../exports/totl-legacy/john.glb?url';
import johnMask from '../../../exports/totl-legacy/john-palette-mask.png?url';

/** The repo's root as the development server hands it out (its /@fs/ address, read off a file's): the library and GDM's
 *  own pictures, which the outfits point at. */
import helperUrl from '../../../exports/clothing-library/clothingLibrary.ts?url';
const REPO = helperUrl.replace(/exports\/clothing-library\/clothingLibrary\.ts.*$/, '');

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
  const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 100);

  const who: Record<string, [string, string]> = {};
  if (asked.has('mary')) who.mary = [maryGlb, maryMask];
  if (asked.has('john')) who.john = [johnGlb, johnMask];
  const instances: Record<string, TotlInstance> = {}, worn: Record<string, WornOutfit> = {};
  const outfits: Record<string, Awaited<ReturnType<typeof loadOutfit>>> = {};
  const ids = Object.keys(who);
  for (const [i, id] of ids.entries()) {
    const character = await loadTotlCharacter(who[id][0], who[id][1]);
    const one = character.instance(null);
    one.root.position.x = (i - (ids.length - 1) / 2) * 0.9;
    scene.add(one.root);
    const folder = `${REPO}exports/clothing-library/${asked.get(id)}/`;
    const outfit = outfits[id] = await loadOutfit(folder, { gdm: REPO });
    worn[id] = wearOutfit(one.root, outfit);
    const palette = asked.get('palette');
    if (palette) worn[id].setPalette(palette in TOTL_PALETTES ? TOTL_PALETTES[palette as keyof typeof TOTL_PALETTES].accent : palette);
    const belly = Number(asked.get('belly') ?? 0);
    // (Pregnancy is its own setting beside the belly, as in GDM and the builder: on, her navel stands out)
    one.setPregnant(asked.get('pregnant') === '1');
    one.setBelly(belly);
    worn[id].setBelly(belly);
    one.play(asked.get('clip') ?? 'idle', 0);
    instances[id] = one;
  }
  // THE VIEW: the camera round them at their middle
  const view = asked.get('view') ?? 'front';
  const turn = { front: 0, three: Math.PI / 4, side: Math.PI / 2, back: Math.PI }[view] ?? 0;
  const distance = Number(asked.get('distance') ?? 4.6);
  camera.position.set(Math.sin(turn) * distance, 1.0, Math.cos(turn) * distance);
  camera.lookAt(0, 0.88, 0);
  // (?cam=x,y,z,tx,ty,tz: the camera exactly, for a close look)
  const cam = asked.get('cam')?.split(',').map(Number);
  if (cam?.length === 6) { camera.position.set(cam[0], cam[1], cam[2]); camera.lookAt(cam[3], cam[4], cam[5]); }
  const clock = new THREE.Clock();
  const draw = (): void => { renderer.render(scene, camera); };
  // (stepped by the test script: on a software renderer the clock is not the frame's)
  (window as unknown as Record<string, unknown>).clothingTest = {
    instances, worn, camera, renderer, scene,
    step(seconds: number) { for (const one of Object.values(instances)) one.update(seconds); draw(); },
    look(x: number, y: number, z: number, tx: number, ty: number, tz: number) { camera.position.set(x, y, z); camera.lookAt(tx, ty, tz); draw(); },
    picture() { draw(); return renderer.domElement.toDataURL('image/jpeg', 0.9); },
    /** Take off what `id` wears and put on another outfit (its folder in the library), as `?palette` and `?belly` say. */
    async swap(id: string, folderInLibrary: string, palette: string | null = null, belly = 0) {
      worn[id]?.remove();
      outfits[id]?.dispose();
      outfits[id] = await loadOutfit(`${REPO}exports/clothing-library/${folderInLibrary}/`, { gdm: REPO });
      worn[id] = wearOutfit(instances[id].root, outfits[id]);
      if (palette) worn[id].setPalette(palette);
      instances[id].setBelly(belly);
      worn[id].setBelly(belly);
      instances[id].update(0.01);
      draw();
    },
  };
  status.textContent = `${ids.map((id) => `${id}: ${asked.get(id)}`).join('  ')}`;
  for (const one of Object.values(instances)) one.update(0.5);
  draw();
  if (!asked.has('hold')) renderer.setAnimationLoop(() => { const dt = clock.getDelta(); for (const one of Object.values(instances)) one.update(dt); draw(); });
}

start().catch((error) => {
  const status = document.getElementById('status');
  if (status) status.textContent = `failed: ${String((error as Error)?.stack ?? error)}`;
  (window as unknown as Record<string, unknown>).clothingTestError = String((error as Error)?.stack ?? error);
  console.error(error);
});
