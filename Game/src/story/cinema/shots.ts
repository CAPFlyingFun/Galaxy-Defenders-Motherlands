// ============================================================================
// shots.ts -- READY-MADE SHOTS a chapter asks for in one line (played by storyCamera.ts).
//
//     await story.withControl('the reveal', 'cinematic', async () => {
//       await story.camera.play(riseAndReveal(story.player, column));     // up from his shoulder: the whole room
//       void story.camera.play(faceClose(marcus));                        // cut to Marcus
//       await story.speak(line);
//       await story.camera.handBack();                                    // into the player's eyes, or behind him
//     });
//
//   WHEN TO USE WHICH
//   overShoulder   somebody speaking to somebody, or looking at something: past the listener's shoulder.
//   faceClose      what is said matters more than where: a face, chest up or closer. `from` lights it differently.
//   bothFaces      two people and what is between them, from the side: how a talk begins, or a big belly is shown.
//   orbitBehind    giving a character to the player: from their face, round to behind them.
//   riseAndReveal  a place seen for the first time: up from a shoulder until all of it is in view.
//   pullBack       how small somebody is: back, and back, until they are a dot.
//   lookBack       a quick look over a shoulder at something behind.
//   handClose      a hand and what it holds or takes: a mug, the torch, a hand reached out.
//   watchFrom      a camera left standing in a place, turning with somebody as they come: a way in, seen from inside.
//   passFaces      along a row of faces, one after another, as something reaches each of them.
//   screenClose    a flat thing filling the picture: a carving, a screen.
//
// EACH IS WORKED OUT FROM THE PEOPLE AS THEY STAND NOW, every frame: their own heights, the way they face, where they walk.
// `who` is one of the cast or `story.player`. All take `seconds` (how long the move lasts), `glide` (seconds to go over from
// the picture before; 0, a cut) and `drift` (a hand-held camera: 0.01 calm, 0.04 running). Angles are in DEGREES here, as a
// director would say them; round somebody, 0 is in front of their face, 90 their left, 180 behind them.
// ============================================================================
import * as THREE from 'three';
import type { CastMember, Shot, StoryPlayer, StoryPoint } from '../contracts';
import { EYES_UP, halfWide, lensFor, place, staged, type StagedShot } from './stagedShot';
import { Picture, clamp, ease, lerp, short } from './picture';

/** Anybody a shot can be of. */
export type Subject = CastMember | StoryPlayer;
/** What every shot here takes. */
export interface ShotOptions {
  readonly seconds?: number;
  readonly glide?: number;
  readonly drift?: number;
  /** How much height the picture shows at them, metres: 0.45 a face, 0.95 chest up, 1.9 all of them. */
  readonly shows?: number;
}

const DEG = Math.PI / 180;
/** (the calm breath of a camera on a shoulder: every shot of people has it unless it asks for another) */
const CALM = 0.006;

const isPlayer = (s: Subject): s is StoryPlayer => 'eye' in s;
/** Somebody's eyes now. */
function eyesOf(s: Subject, out: THREE.Vector3): THREE.Vector3 { return isPlayer(s) ? out.copy(s.eye) : s.head(out); }
function pointOf(p: StoryPoint | Subject, out: THREE.Vector3): THREE.Vector3 {
  if (typeof p === 'function') return out.copy(p());
  return p instanceof THREE.Vector3 ? out.copy(p) : eyesOf(p, out);
}
/** `anchor` for a shot of somebody: their eyes, which are always in the open. */
const headAnchor = (s: Subject): (() => THREE.Vector3) => { const v = new THREE.Vector3(); return () => eyesOf(s, v); };

/** The way `round` degrees round somebody (0 their front, 90 their left), as a direction along the floor. */
function wayRound(yaw: number, round: number, out: THREE.Vector3): THREE.Vector3 {
  const a = yaw + round * DEG;
  return out.set(Math.sin(a), 0, Math.cos(a));
}

// ---- TALKING -----------------------------------------------------------------------------------------------------------------

/**
 * OVER THE LISTENER'S SHOULDER, by their two heads: the speaker's face a little to one side, the back of the listener's head
 * just in at the other edge. `side` 1: the camera on the picture's left of the listener. Everything is found from where the
 * two stand: how far to the side the camera must be for both to sit in the picture so, whatever is between them.
 */
export function talkShot(of: StoryPoint, past: StoryPoint, side: 1 | -1, o: ShotOptions = {}): StagedShot {
  const s = new THREE.Vector3(), l = new THREE.Vector3(), shows = o.shows ?? 0.82;
  return staged(() => new Picture(), (out, { t, aspect }) => {
    pointOf(of, s); pointOf(past, l);
    let ux = l.x - s.x, uz = l.z - s.z;
    const apart = Math.max(0.05, Math.hypot(ux, uz));
    ux /= apart; uz /= apart;
    const back = 0.52, d = apart + back;
    // (a slow push in while they talk, a few hundredths: the picture is never dead)
    const fov = lensFor(shows * (1 - 0.07 * ease(t / 9)), d, 17, 46), half = halfWide(fov, aspect);
    // how far apart the two heads should look, and how far to the side that puts the camera
    const spread = Math.atan(0.24 * half) + Math.atan(0.93 * half);
    // (standing close together there is a most they can be apart in any picture, from this far to the side)
    let a = 0.12, b = Math.sqrt(back * d);
    for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (Math.atan(m / back) - Math.atan(m / d) < spread) a = m; else b = m; }
    out.fov = fov;
    // (at the listener's own eyes' height, whatever theirs: looking up or down at the speaker as the listener does, the
    //  listener's shoulder always in the picture)
    out.at.set(l.x + ux * back - uz * a * side, l.y - 0.02, l.z + uz * back + ux * a * side);
    place(out, s, { x: -0.24 * side, y: EYES_UP }, aspect);
  }, { glide: o.glide, drift: o.drift ?? CALM, seconds: o.seconds, anchor: past });
}

/**
 * OVER A SHOULDER at somebody, or at a thing. Two people talking keep their sides of the picture whichever of them it is on:
 * the side is the line's between them, not either one's (`side` 1 or -1 picks it for the whole talk).
 */
export function overShoulder(of: Subject | StoryPoint, past: Subject, o: ShotOptions & { readonly side?: 1 | -1 } = {}): Shot {
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  // (counted from the one whose name comes first, so both ways of a talk agree)
  const turned = 'id' in of && (of as Subject).id > past.id ? -1 : 1;
  return talkShot(() => pointOf(of, a), () => eyesOf(past, b), ((o.side ?? 1) * turned) as 1 | -1, o);
}

/** A FACE. `from`: degrees round from in front of it (their left +); `lift`: metres over (+) or under their eyes. */
export function faceClose(who: Subject, o: ShotOptions & { readonly from?: number; readonly lift?: number; readonly distance?: number; readonly push?: number } = {}): Shot {
  const e = new THREE.Vector3(), way = new THREE.Vector3(), shows = o.shows ?? 0.62, from = o.from ?? 24, far = o.distance ?? 1.25;
  return staged(() => new Picture(), (out, { k, aspect }) => {
    eyesOf(who, e); wayRound(who.yaw, from, way);
    const d = far * (1 - (o.push ?? 0) * k);
    out.at.copy(e).addScaledVector(way, d).setY(e.y + (o.lift ?? -0.02));
    out.fov = lensFor(shows, far, 17, 60);
    // (room in front of the face: it looks into the picture)
    place(out, e, { x: clamp(-from / 60, -1, 1) * 0.3, y: EYES_UP }, aspect);
  }, { glide: o.glide, drift: o.drift ?? CALM, seconds: o.seconds ?? (o.push ? 5 : undefined), anchor: headAnchor(who) });
}

/** BOTH OF THEM from the side, waist up, and whatever is between them. */
export function bothFaces(a: Subject, b: Subject, o: ShotOptions & { readonly side?: 1 | -1 } = {}): Shot {
  const p = new THREE.Vector3(), q = new THREE.Vector3(), mid = new THREE.Vector3();
  const turned = a.id > b.id ? -1 : 1, side = (o.side ?? 1) * turned;
  return staged(() => new Picture(), (out, { aspect }) => {
    eyesOf(a, p); eyesOf(b, q);
    const apart = Math.max(0.3, Math.hypot(q.x - p.x, q.z - p.z)), ux = (q.x - p.x) / apart, uz = (q.z - p.z) / apart;
    const shows = Math.max(o.shows ?? 1.15, (apart + 0.9) / aspect), far = clamp(shows * 1.7, 1.7, 5);
    mid.addVectors(p, q).multiplyScalar(0.5);
    out.at.set(mid.x + uz * far * side, mid.y - 0.12, mid.z - ux * far * side);
    out.fov = lensFor(shows, far, 20, 60);
    place(out, mid, { x: 0, y: 0.34 }, aspect);
  }, { glide: o.glide, drift: o.drift ?? CALM, seconds: o.seconds, anchor: headAnchor(a) });
}

// ---- THE ONE PLAYED -------------------------------------------------------------------------------------------------------------

/** FROM THEIR FACE, ROUND TO BEHIND THEM: the player is given them. `start`: degrees round it begins at; `way` 1 by their left. */
export function orbitBehind(who: Subject, o: ShotOptions & { readonly start?: number; readonly way?: 1 | -1; readonly near?: number; readonly far?: number } = {}): Shot {
  const e = new THREE.Vector3(), way = new THREE.Vector3(), start = o.start ?? 18, side = o.way ?? -1;
  return staged(() => new Picture(), (out, { k, aspect }) => {
    eyesOf(who, e);
    const round = lerp(start, 180, k) * side, d = lerp(o.near ?? 1.05, o.far ?? 2.5, ease(k));
    wayRound(who.yaw, round, way);
    out.at.copy(e).addScaledVector(way, d).setY(e.y + lerp(-0.12, 0.5, ease(k)));
    out.fov = lerp(lensFor(o.shows ?? 0.6, o.near ?? 1.05), 52, ease(k * 1.2));
    place(out, e, { x: 0.2 * side * (1 - k), y: lerp(EYES_UP, 0.05, k) }, aspect);
  }, { glide: o.glide, drift: o.drift ?? CALM, seconds: o.seconds ?? 3.2, anchor: headAnchor(who) });
}

/**
 * UP FROM THEIR SHOULDER UNTIL A WHOLE PLACE IS IN VIEW. `look`: what the place is about (a pillar's middle); `up`, `back`:
 * how far it rises and draws back.
 */
export function riseAndReveal(who: Subject, look: StoryPoint, o: ShotOptions & { readonly up?: number; readonly back?: number; readonly side?: 1 | -1 } = {}): Shot {
  const e = new THREE.Vector3(), at = new THREE.Vector3(), side = o.side ?? 1;
  return staged(() => new Picture(), (out, { k, aspect }) => {
    eyesOf(who, e); pointOf(look, at);
    let ux = at.x - e.x, uz = at.z - e.z;
    const n = Math.max(0.1, Math.hypot(ux, uz)); ux /= n; uz /= n;
    const back = lerp(0.62, o.back ?? 2.6, k), aside = lerp(0.34, 0.1, k) * side;
    out.at.set(e.x - ux * back + uz * aside, e.y + lerp(0.02, o.up ?? 2.6, k), e.z - uz * back - ux * aside);
    out.fov = lerp(40, 62, ease(k * 1.15));
    place(out, at, { x: 0, y: lerp(0.1, 0.12, k) }, aspect);
  }, { glide: o.glide, drift: o.drift ?? CALM, seconds: o.seconds ?? 5, anchor: headAnchor(who) });
}

/**
 * BACK, AND BACK, UNTIL THEY ARE A DOT. `way`: degrees round them it goes (180: straight back behind them; 0: out in front,
 * over a drop they stand at the edge of). It goes further each second than the one before, so it never seems to slow.
 */
export function pullBack(who: Subject, o: ShotOptions & { readonly to?: number; readonly up?: number; readonly way?: number; readonly begin?: number; readonly fov?: number } = {}): Shot {
  const e = new THREE.Vector3(), way = new THREE.Vector3(), near = o.begin ?? 1.3, far = o.to ?? 60, up = o.up ?? far * 0.18;
  // (the way is theirs as it begins: they may turn while it runs)
  let yaw: number | null = null;
  return staged(() => new Picture(), (out, { k, t, aspect }) => {
    if (yaw === null || t === 0) yaw = who.yaw;
    eyesOf(who, e); wayRound(yaw, o.way ?? 180, way);
    const d = near * Math.pow(far / near, k);
    out.at.copy(e).addScaledVector(way, d).setY(e.y + 0.12 + up * ((d - near) / (far - near)));
    out.fov = lerp(44, o.fov ?? 58, k);
    place(out, e, { x: 0, y: lerp(EYES_UP, 0.1, k) }, aspect);
  }, { glide: o.glide, drift: o.drift ?? 0, seconds: o.seconds ?? 7, anchor: headAnchor(who) });
}

/** A QUICK LOOK BACK over their shoulder at something behind. Keep `glide` short: it is a snap of the head. */
export function lookBack(who: Subject, at: Subject | StoryPoint, o: ShotOptions & { readonly side?: 1 | -1 } = {}): Shot {
  const p = new THREE.Vector3(), e = new THREE.Vector3(), side = o.side ?? 1;
  return staged(() => new Picture(), (out, { k, aspect }) => {
    eyesOf(who, e); pointOf(at, p);
    let ux = p.x - e.x, uz = p.z - e.z;
    const n = Math.max(0.1, Math.hypot(ux, uz)); ux /= n; uz /= n;
    out.at.set(e.x + ux * lerp(0.1, 0.45, k) + uz * 0.44 * side, e.y - 0.1, e.z + uz * lerp(0.1, 0.45, k) - ux * 0.44 * side);
    out.fov = lerp(50, 42, k);
    place(out, p, { x: 0, y: 0.12 }, aspect);
  }, { glide: o.glide ?? 0.32, drift: o.drift ?? 0.03, seconds: o.seconds ?? 2.5, anchor: headAnchor(who) });
}

// ---- THINGS -----------------------------------------------------------------------------------------------------------------------

/** A HAND, close, from past it looking back at them. `hand`: where it is (`() => member.hand(-1, v)`), or a mug, a lens. */
export function handClose(hand: StoryPoint, of: Subject, o: ShotOptions & { readonly from?: number; readonly lift?: number; readonly distance?: number } = {}): Shot {
  const h = new THREE.Vector3(), way = new THREE.Vector3(), far = o.distance ?? 0.75;
  return staged(() => new Picture(), (out, { aspect }) => {
    pointOf(hand, h); wayRound(of.yaw, o.from ?? 40, way);
    out.at.copy(h).addScaledVector(way, far).setY(h.y + (o.lift ?? 0.2));
    out.fov = lensFor(o.shows ?? 0.42, far, 17, 60);
    place(out, h, { x: 0, y: 0.08 }, aspect);
  }, { glide: o.glide, drift: o.drift ?? 0.004, seconds: o.seconds, anchor: headAnchor(of) });
}

/** LEFT STANDING at a spot in the world, turning with somebody as they come. */
export function watchFrom(spot: THREE.Vector3, who: Subject, o: ShotOptions & { readonly fov?: number; readonly fovTo?: number } = {}): Shot {
  const e = new THREE.Vector3();
  return staged(() => new Picture(), (out, { k, aspect }) => {
    eyesOf(who, e);
    out.at.copy(spot);
    out.fov = o.shows ? lensFor(o.shows, spot.distanceTo(e)) : lerp(o.fov ?? 40, o.fovTo ?? o.fov ?? 40, k);
    place(out, e, { x: 0, y: 0.16 }, aspect);
  }, { glide: o.glide, drift: o.drift ?? CALM, seconds: o.seconds, anchor: headAnchor(who) });
}

/** ALONG A ROW OF FACES, each held a moment, `seconds` for all of them; from outside them, looking in at each. */
export function passFaces(who: readonly Subject[], o: ShotOptions & { readonly from?: number; readonly distance?: number } = {}): Shot {
  const e = new THREE.Vector3(), way = new THREE.Vector3(), a = new Picture(), b = new Picture(), far = o.distance ?? 1.15, last = who.length - 1;
  const one = (s: Subject, out: Picture, aspect: number): Picture => {
    eyesOf(s, e); wayRound(s.yaw, o.from ?? 22, way);
    out.at.copy(e).addScaledVector(way, far);
    out.fov = lensFor(o.shows ?? 0.66, far);
    place(out, e, { x: 0, y: EYES_UP }, aspect);
    return out;
  };
  return staged(() => new Picture(), (out, { t, aspect }) => {
    // (its own pace: slow on each face, quick between two)
    const along = clamp(t / (o.seconds ?? who.length * 1.7)) * last, k = Math.min(last - 1, Math.floor(along)), u = last > 0 ? ease((along - Math.max(0, k) - 0.18) / 0.64) : 0;
    one(who[Math.max(0, k)], a, aspect); one(who[Math.min(last, Math.max(0, k) + 1)], b, aspect);
    out.at.lerpVectors(a.at, b.at, u);
    out.fov = lerp(a.fov, b.fov, u);
    out.yaw = a.yaw + short(b.yaw - a.yaw) * u;
    out.pitch = lerp(a.pitch, b.pitch, u);
    out.roll = 0;
  }, { glide: o.glide, drift: o.drift ?? CALM, seconds: o.seconds ?? who.length * 1.7, anchor: who[0] ? headAnchor(who[0]) : undefined });
}

/**
 * A FLAT THING FILLING THE PICTURE: `at` its middle, `facing` the way it faces, `wide` and `tall` how big it is (metres).
 * `reader`: whoever stands in front of it; the camera goes between them and it, with a wider lens.
 */
export function screenClose(at: THREE.Vector3, facing: THREE.Vector3, wide: number, o: ShotOptions & { readonly tall?: number; readonly fill?: number; readonly push?: number; readonly reader?: Subject } = {}): Shot {
  const n = new THREE.Vector3(), e = new THREE.Vector3();
  return staged(() => new Picture(), (out, { k, aspect }) => {
    // (all of it inside the bars, whichever way it is longer)
    const fill = o.fill ?? 0.72, shows = Math.max(wide / fill / aspect, (o.tall ?? 0) / fill) * (1 - (o.push ?? 0.06) * k);
    n.copy(facing).normalize();
    const room = o.reader ? eyesOf(o.reader, e).sub(at).dot(n) - 0.5 : Infinity, far = Math.max(0.2, Math.min(shows / (2 * Math.tan(17 * DEG)), room));
    out.at.copy(at).addScaledVector(n, far);
    out.fov = lensFor(shows, far, 17, 80);
    place(out, at, { x: 0, y: 0.06 }, aspect);
  }, { glide: o.glide, drift: o.drift ?? 0.003, seconds: o.seconds ?? 5 });
}
