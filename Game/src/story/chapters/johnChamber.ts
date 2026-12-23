// ============================================================================
// johnChamber.ts -- THE PROLOGUE, SCENES 2 AND 3: "THE CHAMBER" AND "THE SEAL" (John), as steps that read like the draft.
//
// Joshua's opening demo, Draft 2 (docs/plan/OPENING_DEMO_DRAFT_2.md; the words are story/data/scene2.ts and scene3.ts).
//
//   SCENE 2   reveal      the camera rises from John's shoulder: the whole round room, three tiny people. They greet him.
//             symbols     SCAN the three symbols on the column, a line after each; TALK to Marcus, Lena and Theo, once each.
//             mechanism   EXAMINE the broken mechanism. Marcus and Lena come over to see.
//             compare     COMPARE its symbols with the passage's (ui/comparePanel.ts). "Almost like… instructions."
//             warning     the scanner's amber light on John's face; the symbols light one by one, the camera with the light
//                         round the wall past each face: Theo, Lena, Marcus, John.
//   SCENE 3   run         "Everyone, back to the entrance!" Theo, then Marcus, out; the barrier starts down; Lena behind John.
//             fall        a block lands behind John; the quick look back; HELP LENA.
//             carry       her arm over his shoulder: the player walks them both to the door as the gap shrinks.
//             through     "Give me your hand!" She is through. It slams. Black; the torch rolls to a stop; his hand takes it.
//             alone       his radio, breaking up; then nothing.
//             arch        a slab sinks across the room. FIND ANOTHER WAY OUT.
//             ledge       the camera pulls back, and back: his light one small dot over an enormous tunnel. The signal.
//             lightsOut   the tiny lights go out toward him. "One more day, Blaze." Black. The pulse. The title.
//
// SCENE 3 CANNOT BE FAILED, AND LENA ALWAYS GETS OUT. The barrier is not on a clock: how far it is down is worked out from HOW
// FAR THEY STILL HAVE TO GO (`carry`), so it is down to room for one exactly as they get there, whether that takes ten
// seconds or forty. A player who stands still, or goes the wrong way, is not waited for: after a moment JOHN GOES ON BY
// HIMSELF for a few metres and the stick is theirs again; the third time, he goes all the way (`onByHimself`). The same rule
// runs him to the doorway if the player will not run, and turns him round if the player will not turn round for Lena.
//
// LEFT OPEN ON PURPOSE (Joshua, 2026-12-23): what sealed the chamber, what the signal is, whether the team got out of the
// caves. Nothing here says.
//
// PLACES IN THE ROOM are said as a clock's hand would: `round` is the angle from the doorway (0) round the room, `r` the
// metres from its middle. Everything is worked out from the chamber's own points (its doorway, its mechanism, its arch), so a
// chamber built differently behind the same names is played the same.
// ============================================================================
import * as THREE from 'three';
import type { CastMember, CharacterId, GroundSpot, ScanReport, Shot, StandSpot, StoryPlayer, StoryPoint } from '../contracts';
import { THE_SIGNAL } from '../contracts';
import type { StoryDirector } from '../engine/storyDirector';
import type { StoryStep } from '../engine/chapterRunner';
import { offerTalk } from '../engine/interactions';
import { faceClose, overShoulder } from '../cinema/shots';
import { place, staged } from '../cinema/stagedShot';
import { Picture, ease } from '../cinema/picture';
import type { Chamber } from '../../world/prologue/chamber';
import { COLUMN_SYMBOLS } from '../../world/prologue/chamber';
import { ComparePanel, type CompareRow } from '../../ui/comparePanel';
import {
  AFTER_SCAN, CHIP_2, COLUMN, COLUMN_REPORTS, EXAMINED, INVESTIGATE, SOLVED, TALKS, THE_REVEAL, THE_WARNING, WARNING_REPORT,
} from '../data/scene2';
import {
  ALONE, ANOTHER_WAY, CHIP_3, COME_ON, GOT_YOU, LENA_FALLS, NOT_BEFORE, NOT_OURS, NO_NO, ONE_MORE_DAY, REACH_EXIT, RUN, SIGNAL,
  SIGNAL_REPORT, TITLE, WHAT_PLACE, YOUR_HAND,
} from '../data/scene3';
import type { PrologueWorld } from './johnPrologue';

type John = StoryStep<PrologueWorld>;

// ---- GAME TUNING (metres, seconds, radians) ----------------------------------------------------------------------------

/** The structure's energy: asleep, more with each scan, at the warning, and with every symbol lit. */
const ENERGY = { asleep: 0.18, scan: 0.08, warned: 0.75, full: 1 } as const;
/** Where the team stand in Scene 2 (how far round from the doorway, how far from the middle), and `atColumn`, how near he counts as being at it: Marcus back from the column where he sees everyone, Lena close in to it, Theo by the camp turned to the wall. Then, once the mechanism
 *  is found, Lena and Marcus come round to see, one either side of the way there; the light passes them in this order. */
const PLACES = { atColumn: 4.6, marcus: [0.42, 5.4], lenaClose: 3.35, lenaComes: [-1.35, 4.5], marcusComes: [-2.35, 5.0] } as const;
/** THE REVEAL: how far in he walks (from the middle), where the camera ends (from the middle, and up), when it leaves his shoulder,
 *  how long it all takes and how long it rests at the end. */
const REVEAL = { walksTo: 10.2, back: 14.1, up: 7.6, after: 1.3, seconds: 8, rests: 0.7 } as const;
/** The light round the wall: how long it takes, and how the camera stands to each face (metres in front of it, how high). */
const PASSING = { seconds: 8.4, hold: 0.42, front: 1.15, eye: 1.2, lens: 44 } as const;

/** THE RUN: a block falls with John this far from the doorway; Lena is this far behind him; and the barrier is this far down.
 *  The block is `falling` seconds in the air, and he looks back after `turnAt` of them: he sees it land behind her. */
const RUNNING = { fallAt: 10.2, behind: 2.3, barrier: 0.3, barrierIn: 9, speed: 3.4, falling: 1.15, turnAt: 0.5, clearOf: 1.4 } as const;
/** HELP LENA: this much further off than he has been, he stops himself; with no help this long, he goes to her himself. */
const HELP = { reach: 2.1, away: 1.5, patience: 6 } as const;
/** The poses he takes after the slam (heroine/poses: the builder's own library): on his hands and knees, and up on his knees. */
const DOWN = 'core-12-all-fours', KNEELING = 'core-11-kneeling-on-heels';
/** THE ONE SMALL LIGHT that can be lent to a face (flashlight.ts `lendSpill`): his torch's own light come back off what it
 *  shines on, the scanner's amber and its message, the column's blue, the symbols' green. */
const LIGHTS = { torch: 0xffd9b0, amber: 0xffa726, message: 0x7fd8e8, column: 0x8fb6ff, symbols: 0x9fe8dc } as const;
/** THE CARRY: how fast two go on three feet; where they stop short of the doorway; the gap there (room for one, stooping). */
const CARRY = { speed: 0.92, stop: 1.25, gap: 0.98, beside: 0.5 } as const;
/** ON BY HIMSELF: after so long with no headway, or this far the wrong way, for so many metres; the third time, all the way. */
const HIMSELF = { patience: 1.6, again: 0.9, wrongWay: 0.7, leg: 2.4, tries: 3 } as const;

/** Once round the signal, its silence too. */
const ROUND = THE_SIGNAL.beats.length * THE_SIGNAL.beat + THE_SIGNAL.rest;

// ---- THE STEPS ------------------------------------------------------------------------------------------------------------

/** 1. The reveal. */
const reveal: John = {
  id: 'reveal', scene: 2, says: [THE_REVEAL],
  start: (w) => w.underground.startFor(2),
  async run(story, w) {
    const { chamber } = w.underground;
    asTheyStand(story, w);
    story.overlay.showChip(CHIP_2, 5);
    await story.cinematic('the reveal', () => riseOverTheRoom(story, w), { back: 1.2 });
    for (const member of team(story)) member.face(story.player);
    // (he need not stand and listen: at the column already, he can scan it while they finish)
    await Promise.race([story.play(THE_REVEAL), story.until(() => away(story.player, chamber.centre) < PLACES.atColumn)]);
    toWork(story, chamber);
  },
  skip(story, w) { asTheyStand(story, w); toWork(story, w.underground.chamber); },
};

/** 2 and 3. The three symbols, and the team to talk to before and between the scans. */
const symbols: John = {
  id: 'symbols', scene: 2, says: [...AFTER_SCAN, ...Object.values(TALKS)],
  start: (w) => w.underground.startFor(2),
  async run(story, w) {
    const { chamber } = w.underground;
    story.quest.begin(INVESTIGATE, nextSymbol(story, chamber));
    story.addScannables(chamber.symbols, COLUMN_REPORTS);
    story.hint('Three symbols round the column: look at one and tap SCAN', 7);
    const talksOver = offerTalks(story, w);
    const said: Promise<void>[] = [];
    for (let n = 1; n <= COLUMN.length; n++) {
      await story.until(() => story.scannedOf(COLUMN) >= n);
      story.quest.line(`Scan the symbols on the column · ${n} / ${COLUMN.length}`);
      story.quest.to(nextSymbol(story, chamber));
      // (each scan wakes it a little: the light moves faster, the hum rises)
      void energyTo(story, w, ENERGY.asleep + ENERGY.scan * n, 1.5);
      await story.wait(0.5);
      said.push(story.play(AFTER_SCAN[n - 1]));
    }
    await Promise.all(said);
    talksOver();
  },
  skip(story, w) {
    const { chamber } = w.underground;
    story.quest.begin(INVESTIGATE);
    story.addScannables(chamber.symbols, COLUMN_REPORTS);
    for (const id of COLUMN) story.markScanned(id);
    setEnergy(w, ENERGY.asleep + ENERGY.scan * 3);
  },
};

/** 4. The broken mechanism, examined. */
const mechanism: John = {
  id: 'mechanism', scene: 2, says: [EXAMINED],
  start: (w) => atMechanism(w.underground.chamber, 0.8),   // (within reach of it: the prompt is there as the player starts here)
  async run(story, w) {
    const { chamber } = w.underground;
    // (whoever has not been talked to still can be, until it is examined)
    const talksOver = offerTalks(story, w);
    comeOver(story, chamber);
    story.quest.line('Examine the damaged control mechanism');
    story.quest.to(atMechanism(chamber));
    let examined = false;
    story.offer({
      id: 'mechanism', at: chamber.mechanismAt, word: 'EXAMINE', reach: 2.3,
      act: () => {
        examined = true;
        w.sounds.scanner('start');
        story.overlay.showReport(MECHANISM_REPORT, { rows: [[...COLUMN_SYMBOLS]], known: new Set(), reconstructed: 0.7 }, 9);
      },
    });
    await story.until(() => examined);
    story.withdraw('mechanism');
    talksOver();
    // HE LEANS IN OVER IT while he says what it is: tapped from a couple of metres off, the player may be looking right past
    // it. The view comes back on it, so the next thing to do (COMPARE) is in front of them.
    const dials = chamber.mechanismAt;
    await story.cinematic('the mechanism', async () => {
      story.player.face(dials);
      story.player.lookAt(dials);
      void story.camera.play(overTheDials(chamber));
      await story.wait(0.8);
      await story.play(EXAMINED);
    }, { back: 0.8, view: () => ({ yaw: toward(story.player, dials), pitch: -0.42 }) });
  },
  skip(story, w) { cameOver(story, w.underground.chamber); },
};

/** ...and its symbols matched to the ones from the passage: the easy puzzle. */
const compare: John = {
  id: 'compare', scene: 2, says: [SOLVED],
  start: (w) => atMechanism(w.underground.chamber),
  async run(story, w) {
    const { chamber } = w.underground;
    story.quest.line('Compare the symbols with earlier finds');
    story.quest.to(atMechanism(chamber));
    story.hint('Tap COMPARE at the mechanism', 6);
    const panel = new ComparePanel(story.overlay.top, COMPARE);
    panel.onSolved = (row) => { chamber.lightSymbol(row, 0.55); w.sounds.chime(row); };
    panel.onWrong = () => w.sounds.buzz();
    panel.onClosed = () => { story.panelOpen = false; };
    story.offer({
      id: 'compare', at: chamber.mechanismAt, word: 'COMPARE', reach: 2.6,
      act: () => { story.overlay.closeDisplay(); panel.show(); story.panelOpen = true; w.sounds.scanner('start'); },
    });
    await story.until(() => panel.done && !panel.open);
    story.panelOpen = false;
    story.withdraw('compare');
    panel.dispose();
    story.quest.finish();
    story.overlay.showReport(COMPARISON_REPORT, { rows: [[...COLUMN_SYMBOLS]], known: new Set(COLUMN_SYMBOLS), reconstructed: 1 }, 7);
    await story.wait(0.6);
    for (const id of ['marcus', 'lena'] as const) story.cast.get(id)?.face(story.player);
    await story.play(SOLVED);
  },
  skip(story, w) {
    for (let k = 0; k < 3; k++) w.underground.chamber.lightSymbol(k, 0.55);
    story.quest.finish();
  },
};

/** 5. The warning, and the symbols lighting one by one round the room. */
const warning: John = {
  id: 'warning', scene: 2, says: [THE_WARNING],
  start: (w) => atMechanism(w.underground.chamber),
  async run(story, w) {
    const { chamber } = w.underground;
    story.overlay.closeDisplay();
    await story.cinematic('the warning', async () => {
      await amberOnHisFace(story, w);
      await lightRoundTheWall(story, w);
      // A DEEP RUMBLE: it goes straight on into the run
      void energyTo(story, w, ENERGY.full, 2.5);
      w.sounds.rumble(4.5, 0.95);
      story.shake(0.025, 4);
      chamber.shed(5);
      await story.wait(1.6);
    }, { back: 0.7 });
  },
  skip(_story, w) {
    const { chamber } = w.underground;
    setEnergy(w, ENERGY.full);
    for (let k = 0; k < 3; k++) chamber.lightSymbol(k);
    for (let k = 0; k < chamber.friezeSymbols; k++) chamber.lightFrieze(k);
  },
};

/** SCENE 3. 1. Run. */
const run: John = {
  id: 'run', scene: 3, says: [RUN, LENA_FALLS],
  start: (w) => atMechanism(w.underground.chamber),
  async run(story, w) {
    const { chamber } = w.underground, { player } = story;
    story.overlay.showChip(CHIP_3, 4);
    // THE CHAMBER SHAKES HARD: stones fall, the light flickers, and he is thrown off balance a moment
    w.sounds.rumble(6, 1);
    story.shake(0.075, 3.6);
    chamber.shed(12);
    chamber.dropStones(player.x, player.z, 5);
    w.flashlight.flicker([0.1, 0.18, 0.6, 0.7, 1.4, 1.5], true);
    const lena = story.cast.get('lena'), door = beforeDoor(chamber, CARRY.stop);
    handsFree(story);
    await story.withControl('thrown', 'held', () => story.wait(0.5));
    void story.play(RUN, {}, { cutIn: true });
    everyoneOut(story, w);
    if (lena) keepBehind(story, chamber, lena);
    startBarrier(w, story);
    story.quest.begin(REACH_EXIT, chamber.doorAt);
    // (down slowly while they run; the rest of its way is theirs: `carry`)
    const from = story.now;
    let running = true;
    void story.until(() => { barrierTo(w, Math.min(1, (story.now - from) / RUNNING.barrierIn) * RUNNING.barrier); return !running; });
    await onByHimself(story, {
      left: () => wayLength(player, wayTo(chamber, player, door)), way: () => wayTo(chamber, player, door), speed: RUNNING.speed,
      there: () => away(player, chamber.doorAt) < RUNNING.fallAt,
    });
    running = false;
  },
  skip(story, w) {
    const { chamber } = w.underground, theo = story.cast.get('theo'), marcus = story.cast.get('marcus');
    handsFree(story);
    if (theo) theo.shown = false;
    marcus?.place(behindDoor(chamber, 1.7));
    startBarrier(w, story);
    barrierTo(w, RUNNING.barrier);
    story.quest.begin(REACH_EXIT, chamber.doorAt);
  },
};

/** 2. Lena falls. */
const fall: John = {
  id: 'fall', scene: 3, checkpoint: false, says: [LENA_FALLS, GOT_YOU],
  start: (w) => beforeDoor(w.underground.chamber, RUNNING.fallAt - 1.8),
  async run(story, w) {
    const { player } = story, lena = story.cast.get('lena');
    if (!lena) return;
    // THE QUICK LOOK BACK, as it comes down: Lena running, the block landing behind her, her on the floor, the column blazing
    // behind it all. Then he is turned to her.
    const down = blockBehindHer(story, w, lena);
    await story.wait(RUNNING.turnAt);
    await story.cinematic('the look back', async () => {
      player.lookAt(headOf(lena));
      void story.camera.play(overHisShoulder(story, lena));
      await down;
      void story.play(LENA_FALLS);
      await story.wait(1.5);
    }, { back: 0.45, view: () => ({ yaw: toward(player, lena), pitch: -0.12 }) });
    story.quest.line('Help Lena');
    story.quest.to(lena);
    await helpHer(story, lena);
    await upWithHer(story, w, lena);
  },
  skip(story, w) {
    const lena = story.cast.get('lena');
    if (!lena) return;
    const { chamber } = w.underground;
    void chamber.dropBlock(...blockSpot(chamber), true);
    void lena.pose('helped', 0);
    lena.follow(besideHim(story));
  },
};

/** ...and he walks them both to the door. */
const carry: John = {
  id: 'carry', scene: 3, checkpoint: false, says: [YOUR_HAND],
  start: (w) => beforeDoor(w.underground.chamber, RUNNING.fallAt - 0.4),
  async run(story, w) {
    const { chamber } = w.underground, { player } = story, lena = story.cast.get('lena'), marcus = story.cast.get('marcus');
    const stop = beforeDoor(chamber, CARRY.stop, 0.25), way = (): GroundSpot[] => wayTo(chamber, player, stop);
    const left = (): number => wayLength(player, way());
    lena?.lookAt(null);
    story.quest.line('Get her to the door');
    story.quest.to(chamber.doorAt);
    player.reach(1, waistOf(lena, player));
    // THE GAP IS HOW FAR THEY STILL HAVE TO GO: as high as the doorway where they start, room for one where they stop
    const all = Math.max(1, left()), from = chamber.barrier, to = downFor(chamber, CARRY.gap);
    let nearest = all, walking = true, shudder = story.now + 2;
    void story.until(() => {
      nearest = Math.min(nearest, left());
      barrierTo(w, from + (to - from) * Math.pow(1 - Math.min(1, nearest / all), 0.85));
      if (story.now > shudder) {
        shudder = story.now + 3.2;
        w.sounds.rumble(2.6, 0.6); w.sounds.grind(3, 0.6);
        story.shake(0.022, 2); chamber.shed(3.5);
      }
      // (Marcus down on his knees on the other side as they come: a face and a hand to walk toward)
      if (marcus && nearest < 4.5 && marcus.radius > 0) reachIn(chamber, marcus, lena);
      return !walking;
    });
    await story.withControl('helping Lena', 'walk', () => onByHimself(story, { left, way, speed: CARRY.speed, there: () => left() < 0.35 }), { speedMost: CARRY.speed });
    walking = false;
  },
  skip(story, w) {
    const { chamber } = w.underground, marcus = story.cast.get('marcus');
    barrierTo(w, downFor(chamber, CARRY.gap));
    if (marcus) reachIn(chamber, marcus, story.cast.get('lena') ?? null);
  },
};

/** 3. The gap closes. */
const through: John = {
  id: 'through', scene: 3, checkpoint: false, says: [YOUR_HAND, COME_ON, NO_NO],
  start: (w) => beforeDoor(w.underground.chamber, CARRY.stop, 0.25),
  async run(story, w) {
    await story.cinematic('the gap closes', async () => {
      await sheIsThrough(story, w);
      await inTheDust(story, w);
    }, { back: 0.9, view: () => ({ yaw: beforeDoor(w.underground.chamber, 1).yaw, pitch: 0 }) });
    story.quest.drop();
  },
  skip(story, w) {
    for (const member of team(story)) { member.follow(null); member.shown = false; }
    w.underground.chamber.onSealed = null;
    barrierTo(w, 1);
    story.player.reach(1, null);
    story.quest.drop();
  },
};

/** 4. Alone. */
const alone: John = {
  id: 'alone', scene: 3, says: [ALONE, NOT_BEFORE],
  start: (w) => beforeDoor(w.underground.chamber, 2.4),
  async run(story, w) {
    await story.wait(1.2);
    await story.play(ALONE);
    // (static, then nothing)
    w.sounds.brokenRadio(1.6);
    await story.wait(2.8);
  },
};

/** ...stone grinds behind the walls, and across the room a slab sinks. */
const arch: John = {
  id: 'arch', scene: 3, says: [NOT_BEFORE, WHAT_PLACE],
  start: (w) => beforeDoor(w.underground.chamber, 2.4),
  async run(story, w) {
    const { chamber } = w.underground, { player } = story;
    w.sounds.grind(3.2, 0.35);
    story.shake(0.012, 3);
    await story.wait(2.2);
    await w.underground.openArch();
    w.sounds.grind(6.6, 1);
    story.shake(0.03, 6.4);
    chamber.shed(6);
    story.quest.to(chamber.archAt);
    // (said as he sees it; and if he has not turned round to the noise by the time it is open, John does)
    const sees = (): boolean => Math.cos(player.viewYaw - toward(player, chamber.archAt)) > 0.75;
    await story.until(() => chamber.archOpen || (chamber.archSunk > 0.35 && sees()));
    if (sees()) await story.play(NOT_BEFORE);
    else {
      const there = chamber.archAt.clone().setY(2.2);
      await story.cinematic('the archway', async () => {
        player.face(there);
        player.lookAt(there);
        void story.camera.play(overShoulder(() => there, player, { glide: 0.7 }));
        await story.wait(0.7);
        await story.play(NOT_BEFORE);
      }, { back: 0.9, view: () => ({ yaw: toward(player, there), pitch: 0 }) });
    }
    story.quest.begin(ANOTHER_WAY, chamber.archAt);
    await story.until(() => chamber.archOpen && outOf(chamber, player) > 0.9);
  },
  async skip(story, w) {
    await w.underground.openArch(true);
    story.quest.begin(ANOTHER_WAY, w.underground.chamber.ledgeEdgeAt);
  },
};

/** 5. The ledge. */
const ledge: John = {
  id: 'ledge', scene: 3, says: [WHAT_PLACE, SIGNAL, NOT_OURS],
  start: (w) => {
    const { archAt, archOut } = w.underground.chamber;
    return { x: archAt.x + archOut.x * 0.6, z: archAt.z + archOut.z * 0.6, yaw: Math.atan2(archOut.x, archOut.z) };
  },
  async run(story, w) {
    const out = w.underground.chamber.archOut, yaw = Math.atan2(out.x, out.z);
    await story.cinematic('the ledge', () => smallerAndSmaller(story, w), { back: 1, view: () => ({ yaw, pitch: -0.2 }) });
    story.quest.finish();
    await story.wait(0.4);
    // AN UNKNOWN SIGNAL: it draws itself on the scanner's display, and is heard
    w.sounds.scanner('start');
    story.overlay.showReport(SIGNAL_REPORT, null, 11);
    const quiet = signalOnScanner(story, w);
    await story.play(SIGNAL);
    await story.wait(1.4);
    await story.play(NOT_OURS);
    quiet();
  },
  skip(story) { story.quest.finish(); },
};

/** ...the lights below go out, row by row, toward him. Black. The title. */
const lightsOut: John = {
  id: 'lightsOut', scene: 3, says: [ONE_MORE_DAY],
  start: (w) => onTheEdge(w.underground.chamber),
  async run(story, w) {
    // (he sees them go: the view is the player's, he stands where he is)
    const claim = story.control.claim('the lights', 'held');
    // (row by row from the furthest, toward him; then the old place's own light, behind him)
    const dark = w.underground.lightsOut(5.5).then(() => lightsTo(story, w, 0, 1.6));
    await story.wait(3.4);
    story.overlay.closeDisplay();
    claim.release();
    await story.cinematic('one more day', () => oneMoreDay(story, w, dark), { keepPicture: true });
    // BLACK. A low mechanical pulse: three, a gap, one. THE TITLE.
    const held = story.control.claim('the title', 'cinematic');
    await story.wait(1.4);
    w.sounds.setPulse(true);
    await story.wait(ROUND + 0.2);
    // (it lands on the pulse as it comes round again)
    story.overlay.showTitle([...TITLE]);
    await story.wait(ROUND + 5.5);
    story.overlay.showCard('PROLOGUE COMPLETE', ['John is sealed beneath the island.', 'Next: Day 10 · A.R.C.H. Headquarters (Mary)'], [
      { label: 'Continue', act: () => { w.sounds.setPulse(false); story.overlay.hideCard(); held.release(); w.toHeadquarters(); } },
      { label: 'Play again', act: () => { w.sounds.setPulse(false); w.playAgain(); } },
    ], true);
  },
};

/** SCENES 2 AND 3 (Scene 1's steps are johnPrologue.ts'). */
export const CHAMBER_STEPS: readonly John[] = [reveal, symbols, mechanism, compare, warning, run, fall, carry, through, alone, arch, ledge, lightsOut];

// ---- WHAT THE SCANNER SAYS (PROVISIONAL) ---------------------------------------------------------------------------------

const MECHANISM_REPORT: ScanReport = {
  title: 'A.R.C.H. FIELD SCANNER · CONTROL MECHANISM',
  lines: ['Three symbol dials · dial 2 cracked through, jammed', 'The dials carry the column’s three symbols', 'Residual power, from the central structure'],
};
const COMPARISON_REPORT: ScanReport = {
  title: 'A.R.C.H. SCANNER · COMPARISON',
  lines: ['All three match the passage inscriptions exactly', 'Inscription 1: the same three, in the same order', 'The frieze round the chamber: the same families, again and again'],
};
/** The puzzle: each dial's symbol beside a near-match, the match and another from the passage's walls. */
const COMPARE: readonly CompareRow[] = [
  { symbol: COLUMN_SYMBOLS[0], choices: [209, 205, 312] },
  { symbol: COLUMN_SYMBOLS[1], choices: [418, 433, 101] },
  { symbol: COLUMN_SYMBOLS[2], choices: [523, 109, 101] },
];

// ---- PLACES IN THE ROOM ----------------------------------------------------------------------------------------------------

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const away = (a: GroundSpot, b: GroundSpot): number => Math.hypot(a.x - b.x, a.z - b.z);
const toward = (from: GroundSpot, to: GroundSpot): number => Math.atan2(to.x - from.x, to.z - from.z);
const doorAngle = (ch: Chamber): number => toward(ch.centre, ch.doorAt);
/** How far round from the doorway a spot is, and the spot that far round and that far out. */
const roundOf = (ch: Chamber, p: GroundSpot): number => wrap(toward(ch.centre, p) - doorAngle(ch));
function spotAt(ch: Chamber, round: number, r: number): GroundSpot {
  const a = doorAngle(ch) + round;
  return { x: ch.centre.x + Math.sin(a) * r, z: ch.centre.z + Math.cos(a) * r };
}
/** In front of the mechanism, facing it (`more`: further back from it). */
function atMechanism(ch: Chamber, more = 0): StandSpot {
  const m = ch.mechanismAt, out = toward(ch.centre, m), d = 1.35 + more, p = { x: m.x + Math.sin(out) * d, z: m.z + Math.cos(out) * d };
  return { ...p, yaw: toward(p, m) };
}
/** THE DIALS CLOSE: from the side he works it from, over it and a little to one side, easing in. */
function overTheDials(ch: Chamber): Shot {
  const m = ch.mechanismAt, out = toward(ch.centre, m), ox = Math.sin(out), oz = Math.cos(out);
  const over = (far: number, up: number): THREE.Vector3 => new THREE.Vector3(m.x + ox * far + oz * 0.22, m.y + up, m.z + oz * far - ox * 0.22);
  return { from: over(0.86, 0.86), to: over(0.7, 0.74), look: m, seconds: 5, fov: 46, glide: 0.7, drift: 0.006 };
}
/** Inside the doorway, this far short of it and this far to the left of the way out, facing out. */
function beforeDoor(ch: Chamber, short: number, left = 0): StandSpot {
  const a = doorAngle(ch), ox = Math.sin(a), oz = Math.cos(a);
  return { x: ch.doorAt.x - ox * short + oz * left, z: ch.doorAt.z - oz * short - ox * left, yaw: a };
}
/** On the other side of it, this far on, facing back in. */
function behindDoor(ch: Chamber, on: number, left = 0): StandSpot { return { ...beforeDoor(ch, -on, left), yaw: wrap(doorAngle(ch) + Math.PI) }; }
/** How far out past the wall, through the arch, somebody is. */
const outOf = (ch: Chamber, p: GroundSpot): number => (p.x - ch.archAt.x) * ch.archOut.x + (p.z - ch.archAt.z) * ch.archOut.z;
/** At the ledge's end, looking out. */
function onTheEdge(ch: Chamber): StandSpot { const o = ch.archOut; return { x: ch.ledgeEdgeAt.x - o.x * 0.7, z: ch.ledgeEdgeAt.z - o.z * 0.7, yaw: Math.atan2(o.x, o.z) }; }
/** Where the block lies when the fall was not played: behind where Lena falls. */
function blockSpot(ch: Chamber): [number, number] { const p = beforeDoor(ch, RUNNING.fallAt + RUNNING.clearOf); return [p.x, p.z]; }

/** The way from one spot to another, going round the column if it is between them (`clear`: metres from its middle). */
function wayTo(ch: Chamber, from: GroundSpot, to: GroundSpot, clear = 3.75): GroundSpot[] {
  const c = ch.centre, dx = to.x - from.x, dz = to.z - from.z, n = Math.hypot(dx, dz);
  if (n < 1e-3) return [{ x: to.x, z: to.z }];
  const k = Math.max(0, Math.min(1, ((c.x - from.x) * dx + (c.z - from.z) * dz) / (n * n)));
  if (Math.hypot(from.x + dx * k - c.x, from.z + dz * k - c.z) >= clear) return [{ x: to.x, z: to.z }];
  // (round it the shorter way, a corner every 30 degrees, until the rest of the way is clear)
  const a = roundOf(ch, from), turn = wrap(roundOf(ch, to) - a), step = Math.sign(turn) * Math.min(Math.abs(turn), Math.PI / 6);
  const next = spotAt(ch, a + step, Math.max(clear + 0.45, Math.min(away(from, c), 5.2)));
  return Math.abs(turn) < 0.05 ? [{ x: to.x, z: to.z }] : [next, ...wayTo(ch, next, to, clear)];
}
function wayLength(from: GroundSpot, way: readonly GroundSpot[]): number {
  let sum = 0, at = from;
  for (const p of way) { sum += away(at, p); at = p; }
  return sum;
}
/** Only the first so many metres of a way. */
function firstOf(from: GroundSpot, way: readonly GroundSpot[], metres: number): GroundSpot[] {
  const out: GroundSpot[] = [];
  let at = from, left = metres;
  for (const p of way) {
    const d = away(at, p);
    if (d >= left) { const k = left / Math.max(1e-6, d); out.push({ x: at.x + (p.x - at.x) * k, z: at.z + (p.z - at.z) * k }); return out; }
    out.push(p); left -= d; at = p;
  }
  return out;
}

// ---- THE TEAM ----------------------------------------------------------------------------------------------------------------

const TEAM: readonly CharacterId[] = ['marcus', 'lena', 'theo'];
const team = (story: StoryDirector): CastMember[] => TEAM.flatMap((id) => story.cast.get(id) ?? []);
/** Where somebody's head is, asked each frame. */
function headOf(member: CastMember): StoryPoint { const v = new THREE.Vector3(); return () => member.head(v); }

/** As Scene 2 begins: each at their place, the structure asleep, John's light on. */
function asTheyStand(story: StoryDirector, w: PrologueWorld): void {
  const ch = w.underground.chamber, [marcus, lena, theo] = TEAM.map((id) => story.cast.get(id));
  setEnergy(w, ENERGY.asleep);
  if (!w.flashlight.on) w.flashlight.set(true);
  const back = spotAt(ch, ...PLACES.marcus);
  marcus?.place({ ...back, yaw: toward(back, ch.centre) });
  const close = spotAt(ch, roundOf(ch, ch.spots[1]), PLACES.lenaClose);
  lena?.place({ ...close, yaw: toward(close, ch.centre) });
  theo?.place({ ...ch.spots[2], yaw: toward(ch.centre, ch.spots[2]) + 0.35 });
  for (const member of team(story)) { member.shown = true; member.lookAt(null); }
}

/** Back to what they were doing: Marcus and Lena to the column, Theo to the rock. */
function toWork(story: StoryDirector, ch: Chamber): void {
  for (const member of team(story)) member.face(member.id === 'theo' ? toward(ch.centre, member) + 0.35 : ch.centre);
}

/** TALK, on whoever has not been talked to yet; the way to take the offers back. */
function offerTalks(story: StoryDirector, w: PrologueWorld): () => void {
  const offers = Object.values(TALKS).map((talk) => offerTalk(story, talk, { reach: 2.3, when: () => story.scanner.reading === null }));
  // (while one of them has him, his torch is on them and its light comes back on him: the one small light between the two;
  //  standing close, a weaker one: his own cheek burnt white beside Lena)
  let over = false, lent = false;
  const between = new THREE.Vector3(), { player } = story;
  void story.until(() => {
    const other = !over && story.control.mode === 'cinematic' ? team(story).sort((a, b) => away(player, a) - away(player, b))[0] : undefined;
    if (other && !lent) w.flashlight.lendSpill(() => between.set(player.x + (other.x - player.x) * 0.6, player.eye.y - 0.35, player.z + (other.z - player.z) * 0.6), LIGHTS.torch, 0.7 * Math.min(1, Math.max(0.25, (away(player, other) / 1.7) ** 2)));
    if (!other && lent) w.flashlight.lendSpill(null);
    lent = other !== undefined;
    return over;
  });
  return () => { over = true; for (const take of offers) take(); };
}

/** The mechanism is found: Lena goes round to see, and Marcus after her. */
function comeOver(story: StoryDirector, ch: Chamber): void {
  const lena = story.cast.get('lena'), marcus = story.cast.get('marcus');
  const go = (member: CastMember, [round, r]: readonly [number, number]): void => {
    const to = spotAt(ch, round, r);
    void member.walk(wayTo(ch, member, to)).then((there) => { if (there) member.face(ch.mechanismAt); });
  };
  if (lena) go(lena, PLACES.lenaComes);
  const from = story.now;
  // (not in the middle of being talked to)
  if (marcus) void story.until(() => story.now > from + 4 && story.control.mode !== 'cinematic').then(() => go(marcus, PLACES.marcusComes));
}
/** ...they are there. */
function cameOver(story: StoryDirector, ch: Chamber): void {
  for (const [id, [round, r]] of [['lena', PLACES.lenaComes], ['marcus', PLACES.marcusComes]] as const) {
    const to = spotAt(ch, round, r);
    story.cast.get(id)?.place({ ...to, yaw: toward(to, ch.mechanismAt) });
  }
}

/** Nothing in anybody's hands: they are about to run for it. */
function handsFree(story: StoryDirector): void { for (const member of team(story)) member.hold('none'); }

/** THEO RUNS, THEN MARCUS: out through the doorway. Theo is gone up the crack; Marcus stops just outside and turns back. */
function everyoneOut(story: StoryDirector, w: PrologueWorld): void {
  const { chamber, tunnel } = w.underground, theo = story.cast.get('theo'), marcus = story.cast.get('marcus');
  const up = (s: number): GroundSpot => { const p = tunnel.pointAt(s, { x: 0, z: 0, tx: 0, tz: 0 }); return { x: p.x, z: p.z }; };
  for (const member of team(story)) member.lookAt(null);
  if (theo) {
    const door = beforeDoor(chamber, 1.6, 0.2);
    void theo.walk([...wayTo(chamber, theo, door), beforeDoor(chamber, -0.4), up(tunnel.length - 3.5), up(tunnel.length - 8)], 'run').then((there) => { if (there) theo.shown = false; });
  }
  if (marcus) {
    marcus.face(story.player);
    void story.wait(1.3).then(() => {
      const wait = behindDoor(chamber, 1.7);
      void marcus.walk([...wayTo(chamber, marcus, beforeDoor(chamber, 1.6, -0.2)), beforeDoor(chamber, -0.4), wait], 'run').then(() => { marcus.face(wait.yaw); marcus.lookAt(() => story.player.eye); });
    });
  }
}

/** LENA RUNS BEHIND JOHN: to where he was a moment ago, never past him, as fast as he goes. */
function keepBehind(story: StoryDirector, ch: Chamber, lena: CastMember): void {
  const { player } = story, trail: GroundSpot[] = [{ x: player.x, z: player.z }], me = { x: lena.x, z: lena.z, yaw: lena.yaw };
  let last = story.now;
  lena.follow(() => {
    const dt = Math.min(0.25, story.now - last);
    last = story.now;
    if (away(player, trail[trail.length - 1]) > 0.2) trail.push({ x: player.x, z: player.z });
    // (the point on his trail that far back)
    let back = away(player, trail[trail.length - 1]), k = trail.length - 1;
    while (k > 0 && back < RUNNING.behind) { back += away(trail[k], trail[k - 1]); k--; }
    if (k > 0) trail.splice(0, k);
    const near = away(me, player) < RUNNING.behind, to = near ? me : wayTo(ch, me, trail[0])[0], d = away(me, to), step = Math.min(d, Math.min(5.4, 0.6 + away(me, trail[0]) * 3) * dt);
    if (d > 1e-3) { me.x += ((to.x - me.x) / d) * step; me.z += ((to.z - me.z) / d) * step; }
    me.yaw = d > 0.1 ? toward(me, to) : toward(me, player);
    return me;
  });
}

/**
 * A BLOCK FALLS BEHIND JOHN AS HE RUNS, just behind Lena, and takes her foot: she is down in front of it, facing the way out.
 * Where she will be is chosen as it begins to fall: `behind` him where he will have got to when he turns, the block `clearOf`
 * behind that; and she runs there, as fast as it takes, so it never comes down on her. Resolves as it lands.
 */
async function blockBehindHer(story: StoryDirector, w: PrologueWorld, lena: CastMember): Promise<void> {
  const { chamber } = w.underground, { player } = story, before = { x: player.x, z: player.z }, since = story.now;
  await story.nextFrame();
  const yaw = toward(player, chamber.doorAt), ux = Math.sin(yaw), uz = Math.cos(yaw), took = Math.max(1e-3, story.now - since);
  const speed = Math.min(6, Math.max(0, ((player.x - before.x) * ux + (player.z - before.z) * uz) / took)), on = Math.min(speed * RUNNING.turnAt - RUNNING.behind, -0.15);
  const falls: StandSpot = { x: player.x + ux * on, z: player.z + uz * on, yaw }, me: StandSpot & { x: number; z: number; yaw: number } = { x: lena.x, z: lena.z, yaw: lena.yaw };
  // (too far behind to get there in the time: she comes from nearer, unseen, he is looking the other way)
  if (away(me, falls) > 5) { me.x = falls.x - ux * 4; me.z = falls.z - uz * 4; }
  const from = { x: me.x, z: me.z }, start = story.now, landed = chamber.dropBlock(falls.x - ux * RUNNING.clearOf, falls.z - uz * RUNNING.clearOf);
  lena.follow(() => {
    const k = Math.min(1, (story.now - start) / (RUNNING.falling * 0.92));
    me.x = from.x + (falls.x - from.x) * k; me.z = from.z + (falls.z - from.z) * k;
    me.yaw = away(from, falls) > 0.3 ? toward(from, falls) : yaw;
    return me;
  });
  await Promise.race([landed, story.wait(RUNNING.falling + 0.6)]);
  w.sounds.slam(0.7);
  story.shake(0.06, 0.7);
  lena.follow(null);
  lena.place(falls);
  lena.lookAt(() => player.eye);
  void lena.pose('fallen', 0.35);
}

/** HELP LENA: until he does, or does it himself (he runs on: he stops, and turns round; he stands there: he goes to her). */
async function helpHer(story: StoryDirector, lena: CastMember): Promise<void> {
  const { player } = story, from = story.now, head = headOf(lena);
  let helped = false, nearest = away(player, lena);
  story.offer({ id: 'help lena', at: head, word: 'HELP LENA', reach: HELP.reach, act: () => { helped = true; } });
  await story.until(() => {
    const d = away(player, lena);
    nearest = Math.min(nearest, d);
    return helped || d > nearest + HELP.away || story.now - from > HELP.patience;
  });
  story.withdraw('help lena');
}

/** He gets her arm over his shoulder, and she is up on one good foot. */
async function upWithHer(story: StoryDirector, w: PrologueWorld, lena: CastMember): Promise<void> {
  const { chamber } = w.underground, { player } = story, yaw = toward(lena, chamber.doorAt), out = { x: Math.sin(yaw), z: Math.cos(yaw) };
  // (on her right: she will be at his left shoulder; his torch is in his right hand)
  const beside = { x: lena.x - out.z * CARRY.beside, z: lena.z + out.x * CARRY.beside }, mid = new THREE.Vector3();
  const lies: StandSpot = { x: lena.x, z: lena.z, yaw: lena.yaw };
  await story.cinematic('help Lena', async () => {
    player.lookAt(headOf(lena));
    // (held to her spot, she is not in his way: he goes right up to her)
    lena.follow(() => lies);
    // low, from the way out: the two of them, the column blazing behind
    const at = new THREE.Vector3(lena.x + out.x * 2.9 + out.z * 0.8, 0.85, lena.z + out.z * 2.9 - out.x * 0.8);
    void story.camera.play({ from: at, look: () => mid.set((player.x + lena.x) / 2, 0.93, (player.z + lena.z) / 2), fov: 49, drift: 0.02 });
    // (his torch's light comes back off the floor onto them)
    const before = new THREE.Vector3(lena.x + out.x * 1.5 + out.z * 0.5, 0.9, lena.z + out.z * 1.5 - out.x * 0.5);
    w.flashlight.lendSpill(() => before, LIGHTS.torch, 1.1);
    await player.walkTo(beside, 2.8);
    player.face(yaw);
    void story.play(GOT_YOU);
    await story.wait(0.35);
    void lena.pose('helped', 1.25);
    player.reach(1, waistOf(lena, player));
    await story.wait(1.35);
    lena.follow(besideHim(story));
    await story.wait(0.35);
    w.flashlight.lendSpill(null);
  }, { back: 0.6, view: () => ({ yaw, pitch: 0 }) });
}

/** At his left shoulder, whichever way he turns (a little behind his turning, as somebody on one foot is). */
function besideHim(story: StoryDirector): () => StandSpot {
  const { player } = story, spot = { x: 0, z: 0, yaw: player.yaw };
  let last = story.now;
  return () => {
    const dt = Math.max(0, story.now - last);
    last = story.now;
    spot.yaw += wrap(player.yaw - spot.yaw) * (1 - Math.exp(-dt / 0.3));
    spot.x = player.x + Math.cos(spot.yaw) * CARRY.beside;
    spot.z = player.z - Math.sin(spot.yaw) * CARRY.beside;
    return spot;
  };
}
/** His hand at her far side, just over the hip. */
function waistOf(lena: CastMember | null | undefined, player: { readonly yaw: number }): StoryPoint | null {
  if (!lena) return null;
  const v = new THREE.Vector3();
  return () => v.set(lena.x + Math.cos(player.yaw) * 0.1 - Math.sin(player.yaw) * 0.13, 1.06, lena.z - Math.sin(player.yaw) * 0.1 - Math.cos(player.yaw) * 0.13);
}

/** Marcus, down on the other side, an arm in under the slab. */
function reachIn(ch: Chamber, marcus: CastMember, lena: CastMember | null | undefined): void {
  const at = behindDoor(ch, 0.95, -0.35);
  void marcus.walk([at]).then(() => marcus.face(at.yaw));
  if (away(marcus, at) > 1.5) marcus.place(at);
  void marcus.pose('reachThrough', 0.7);
  if (lena) marcus.lookAt(headOf(lena));
}

// ---- THE STRUCTURE AND THE BARRIER ---------------------------------------------------------------------------------------------

/** The nearest symbol not yet scanned: the floor in front of it. */
function nextSymbol(story: StoryDirector, ch: Chamber): GroundSpot | null {
  let best: GroundSpot | null = null;
  for (const s of ch.symbols) {
    if (story.isScanned(s.id)) continue;
    const spot = { x: s.at.x + s.facing.x * 2.5, z: s.at.z + s.facing.z * 2.5 };
    if (!best || away(story.player, spot) < away(story.player, best)) best = spot;
  }
  return best;
}

function setEnergy(w: PrologueWorld, to: number): void { w.underground.chamber.energy = to; w.sounds.setHum(to); }
/** The energy risen to `to` over `seconds`, the hum with it. */
async function energyTo(story: StoryDirector, w: PrologueWorld, to: number, seconds: number): Promise<void> {
  const from = w.underground.chamber.energy, start = story.now;
  await story.until(() => { const k = Math.min(1, (story.now - start) / seconds); setEnergy(w, from + (to - from) * k); return k >= 1; });
}
/** Every light of the place down (or up) to `to` over `seconds`. */
async function lightsTo(story: StoryDirector, w: PrologueWorld, to: number, seconds: number): Promise<void> {
  const from = 1 - to, start = story.now;
  await story.until(() => { const k = Math.min(1, (story.now - start) / seconds); w.underground.setLights(from + (to - from) * k); w.sounds.setHum(1 - k); return k >= 1; });
}

/** The barrier begins out of the lintel; its slam is heard and felt whenever it comes. */
function startBarrier(w: PrologueWorld, story: StoryDirector): void {
  const { chamber } = w.underground;
  chamber.onSealed = () => {
    w.sounds.slam(1);
    story.shake(0.06, 0.8);
    chamber.shed(4);
    const p = beforeDoor(chamber, 2);
    chamber.dropStones(p.x, p.z, 3);
  };
  chamber.startSeal();
  w.sounds.grind(8, 0.85);
}
/** It only ever comes down: this far, 0 up .. 1 shut. */
function barrierTo(w: PrologueWorld, down: number): void { const { chamber } = w.underground; if (down > chamber.barrier || down === 0) chamber.setBarrier(down); }
/** How far down leaves a gap of so many metres. */
const downFor = (ch: Chamber, gapLeft: number): number => { const open = ch.barrierGap / Math.max(0.01, 1 - ch.barrier); return Math.max(0, 1 - gapLeft / Math.max(0.1, open)); };

/** What `onByHimself` needs: how far is left, the way there, how fast he goes, and when it is done. */
interface Headway { readonly left: () => number; readonly way: () => GroundSpot[]; readonly speed: number; readonly there: () => boolean }

/**
 * THE PLAYER TAKES HIM THERE, OR HE GOES HIMSELF. While they make headway, nothing happens. With none for a moment, or the
 * wrong way, John goes on by himself for a few metres (the view is still theirs), and the stick is theirs again. The third
 * time, he goes all the way. So it is never a wait of more than a couple of seconds, and never a failure.
 */
async function onByHimself(story: StoryDirector, h: Headway): Promise<void> {
  const { player } = story;
  let best = h.left(), since = story.now, tries = 0;
  while (!h.there()) {
    await story.nextFrame();
    const left = h.left();
    if (left < best - 0.04) { best = left; since = story.now; continue; }
    if (left < best + HIMSELF.wrongWay && story.now - since < (tries ? HIMSELF.again : HIMSELF.patience)) continue;
    tries++;
    await story.withControl('on by himself', 'held', async () => {
      const legs = tries >= HIMSELF.tries ? h.way() : firstOf(player, h.way(), HIMSELF.leg);
      // (stopped the moment he is there: a leg may go on well past it)
      for (const to of legs) { if (h.there()) break; await Promise.race([player.walkTo(to, h.speed), story.until(h.there)]); }
      if (h.there()) void player.walkTo(player);
    });
    best = h.left(); since = story.now;
  }
}

// ---- THE SHOTS --------------------------------------------------------------------------------------------------------------------

/**
 * SCENE 2.1: at his shoulder as he walks in; then up, over his head and back to the wall over the doorway, until the whole
 * round room is in the picture: him small at its foot, three tiny people round the column.
 */
async function riseOverTheRoom(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const { chamber } = w.underground, { player, camera } = story, R = REVEAL, eye = player.eye;
  const inTo = spotAt(chamber, 0, R.walksTo), high = spotAt(chamber, 0, R.back), a = doorAngle(chamber), ox = Math.sin(a), oz = Math.cos(a);
  const top = new THREE.Vector3(chamber.centre.x, 4.2, chamber.centre.z), end = new THREE.Vector3(high.x, R.up, high.z), look = new THREE.Vector3(), at = new THREE.Vector3();
  player.lookAt(top);
  const shot = staged(() => new Picture(), (out, { t }) => {
    const k = ease((t - R.after) / (R.seconds - R.after - R.rests));
    // from behind his left shoulder, going with him...
    at.set(eye.x + ox * 1.05 + oz * 0.42, eye.y + 0.12, eye.z + oz * 1.05 - ox * 0.42);
    out.at.lerpVectors(at, end, k);
    // (up before back: over his head, not through it)
    out.at.y = at.y + (end.y - at.y) * Math.pow(k, 0.8);
    out.fov = 46 + 16 * k;
    out.aimAt(look.set(chamber.centre.x + ox * 2 * k, 2.7 - 1.7 * k, chamber.centre.z + oz * 2 * k));
    out.roll = 0;
  }, { seconds: R.seconds, drift: 0.008, anchor: () => eye });
  const risen = camera.play(shot);
  void player.walkTo(inTo, 1.2).then(() => player.face(chamber.centre));
  await story.wait(4.2);
  // (they have seen him)
  for (const member of team(story)) { member.face(player); member.lookAt(() => player.eye); }
  story.cast.get('marcus')?.gesture('wave');
  await risen;
  for (const member of team(story)) member.lookAt(null);
}

/** Where he holds a scanner to read it, in his left hand: so far ahead of him and under his eyes, whichever way he turns. */
function beforeHisChest(player: StoryPlayer, ahead: number, under: number): () => THREE.Vector3 {
  const at = new THREE.Vector3();
  return () => at.set(player.x + Math.sin(player.yaw) * ahead + Math.cos(player.yaw) * 0.1, player.eye.y - under, player.z + Math.cos(player.yaw) * ahead - Math.sin(player.yaw) * 0.1);
}
/** So far in front of somebody who faces this way, and so far up. */
const FRONT = new THREE.Vector3();
const inFrontOf = (yaw: number, far: number, up: number): THREE.Vector3 => FRONT.set(Math.sin(yaw) * far, up, Math.cos(yaw) * far);

/** SCENE 2.5: THE WARNING. The scanner held up in front of him, its amber light on his face; then whoever speaks. */
async function amberOnHisFace(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const { player, camera } = story, [said, marcusSays, johnSays, lenaSays] = THE_WARNING.lines;
  const marcus = story.cast.get('marcus'), lena = story.cast.get('lena'), held = beforeHisChest(player, 0.42, 0.3);
  player.hold('scanner', 1);
  player.reach(1, held);
  player.face(player.yaw);
  player.lookAt(held);
  w.flashlight.lendSpill(held, LIGHTS.amber, 0.45);
  w.sounds.warning();
  story.overlay.showReport(WARNING_REPORT, null, 8);
  void energyTo(story, w, ENERGY.warned, 6);
  void camera.play(faceClose(player, { from: 30, lift: -0.17, shows: 0.5, push: 0.14, seconds: 6.5 }));
  await story.speak(said);
  // (whoever speaks is lit: the one small light goes with the picture, the column's blue on Marcus, the scanner's on John)
  if (marcus) {
    const face = headOf(marcus) as () => THREE.Vector3, lit = new THREE.Vector3();
    marcus.face(player);
    w.flashlight.lendSpill(() => lit.copy(face()).add(inFrontOf(marcus.yaw, 0.8, 0.45)), LIGHTS.column, 1);
    void camera.play(faceClose(marcus, { from: -26, shows: 0.62 }));
    player.face(marcus);
    player.lookAt(face);
  }
  await story.speak(marcusSays);
  w.flashlight.lendSpill(held, LIGHTS.amber, 0.45);
  void camera.play(faceClose(player, { from: 24, shows: 0.6 }));
  await story.speak(johnSays);
  if (lena) { lena.face(player); void camera.play(faceClose(lena, { from: 24, shows: 0.6 })); }
  await story.speak(lenaSays);
  w.flashlight.lendSpill(null);
  story.overlay.closeDisplay();
  player.reach(1, null);
  player.hold('none', 1);
}

/**
 * SCENE 2.5: THE LIGHT GOES ROUND THE WALL, symbol by symbol from the doorway, and the camera goes with it, from inside the
 * room looking out and up: past Theo, past Lena, past Marcus, to John, each turned to the column and lit blue by it as the
 * wall behind them lights.
 */
async function lightRoundTheWall(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const { chamber } = w.underground, { player, camera } = story, count = chamber.friezeSymbols;
  const top = new THREE.Vector3(chamber.centre.x, 4.6, chamber.centre.z);
  for (const member of team(story)) { member.face(chamber.centre); member.lookAt(top); }
  player.face(chamber.centre);
  player.lookAt(top);
  void energyTo(story, w, 0.92, PASSING.seconds);
  for (let k = 0; k < 3; k++) { chamber.lightSymbol(k); w.sounds.chime(k); }
  // who it passes, each as far round from the doorway as they stand, the same way round all along
  const heads = [story.cast.get('theo'), story.cast.get('lena'), story.cast.get('marcus')].flatMap((m) => (m ? [{ at: m as GroundSpot, head: headOf(m) as () => THREE.Vector3 }] : []));
  heads.push({ at: player, head: () => player.eye });
  const onward = (p: GroundSpot): number => { const a = roundOf(chamber, p); return a > 0.05 ? a - Math.PI * 2 : a; };
  const start = story.now, shot = passing(chamber, heads.map((h) => ({ round: onward(h.at), r: away(h.at, chamber.centre), head: h.head })));
  void camera.play(shot.shot);
  // (the symbols' light on each face as they are passed: the small light goes with the camera)
  const by = new THREE.Vector3();
  w.flashlight.lendSpill(() => { const p = shot.placeAt(story.now - start); return by.set(p.x, 1.9, p.z); }, LIGHTS.symbols, 1.3);
  // THE LIGHT, a little ahead of the camera; and the other way round from the doorway too, to meet it
  const symbolAt = (round: number): number => { const share = ((round + Math.PI) / (Math.PI * 2)) % 1; return Math.floor(((share + 1) % 1) * count); };
  const lit = new Set<number>();
  let front = 0, chimed = 0;
  await story.until(() => {
    const t = story.now - start, to = shot.roundAt(t) - 0.42;
    for (; front > to; front -= (Math.PI * 2) / count / 2) {
      const k = symbolAt(front);
      if (lit.has(k)) continue;
      lit.add(k);
      chamber.lightFrieze(k);
      if (++chimed % 7 === 0) w.sounds.chime(3 + (chimed / 7) % 7);
    }
    return t >= PASSING.seconds;
  });
  for (let k = 0; k < count; k++) if (!lit.has(k)) chamber.lightFrieze(k);
  w.flashlight.lendSpill(null);
}

/** The camera of that moment: round the column at each one's distance, low, looking up past their face to the wall. */
function passing(ch: Chamber, faces: readonly { round: number; r: number; head: () => THREE.Vector3 }[]): { shot: Shot; roundAt(t: number): number; placeAt(t: number): GroundSpot } {
  const n = faces.length, a = new Picture(), b = new Picture(), smooth = (k: number): number => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
  const one = (k: number, out: Picture, aspect: number): Picture => {
    const { round, r, head } = faces[k], p = spotAt(ch, round + 0.1, Math.max(1.75, r - PASSING.front));
    out.at.set(p.x, PASSING.eye, p.z);
    out.fov = PASSING.lens;
    // (the face low and to one side, the wall over it: the light comes from the other)
    place(out, head(), { x: 0.16, y: -0.2 }, aspect);
    return out;
  };
  // from the wall by the doorway to the first of them, then from each to the next, resting a moment on each
  const legs = n + 0.4, along = (t: number): { k: number; u: number } => {
    const s = Math.max(0, Math.min(n, (t / PASSING.seconds) * legs)), k = Math.min(n - 1, Math.floor(s));
    return { k, u: s >= n ? 1 : smooth((s - k) / (1 - PASSING.hold)) };
  };
  const between = (k: number, u: number): { round: number; r: number } => {
    const from = k === 0 ? { round: 0.35, r: 6 } : { round: faces[k - 1].round, r: Math.max(1.75, faces[k - 1].r - PASSING.front) }, to = { round: faces[k].round, r: Math.max(1.75, faces[k].r - PASSING.front) };
    return { round: from.round + (to.round - from.round) * u, r: from.r + (to.r - from.r) * u };
  };
  const shot = staged(() => new Picture(), (out, { t, aspect }) => {
    const { k, u } = along(t), here = between(k, u), p = spotAt(ch, here.round + 0.1, here.r);
    if (k === 0) { a.at.set(p.x, PASSING.eye, p.z); a.fov = PASSING.lens; a.yaw = doorAngle(ch) + 0.35; a.pitch = 0.42; } else one(k - 1, a, aspect);
    one(k, b, aspect);
    out.at.set(p.x, PASSING.eye, p.z);
    out.fov = PASSING.lens;
    out.yaw = a.yaw + wrap(b.yaw - a.yaw) * u;
    out.pitch = a.pitch + (b.pitch - a.pitch) * u;
    // (looking up at the wall between two of them, down to a face as it comes)
    out.pitch += Math.sin(Math.PI * u) * 0.1;
    out.roll = 0;
  }, { drift: 0.006, glide: 0.8 });
  const now = (t: number): { round: number; r: number } => { const { k, u } = along(t); return between(k, u); };
  return { shot, roundAt: (t) => now(t).round, placeAt: (t) => { const { round, r } = now(t); return spotAt(ch, round + 0.1, r); } };
}

/** SCENE 3.3: room for one. Marcus's hand under the slab; John pushes her through; "John, come on!"; and it slams. */
async function sheIsThrough(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const { chamber } = w.underground, { player, camera } = story, lena = story.cast.get('lena'), marcus = story.cast.get('marcus');
  const inside = (short: number, left: number, y: number): THREE.Vector3 => { const p = beforeDoor(chamber, short, left); return new THREE.Vector3(p.x, y, p.z); };
  const him = beforeDoor(chamber, CARRY.stop, -0.3);
  // down low, to one side of them: the slab, the dark under it, his face and his hand
  void camera.play(fromHere(inside(2.7, 1.45, 0.62), inside(2.35, 1.25, 0.58), marcus ? headOf(marcus) : inside(-0.6, 0, 0.6), { seconds: 3, fov: 42, drift: 0.025 }));
  player.face(him.yaw);
  void player.walkTo(him, CARRY.speed);
  await story.play(YOUR_HAND);
  if (lena) {
    // she stoops, his hand on her back, and goes under
    const back = new THREE.Vector3();
    lena.follow(null);
    lena.lookAt(null);
    void lena.pose('crouch', 0.45);
    player.lookAt(headOf(lena));
    player.reach(1, () => back.set(lena.x - Math.sin(him.yaw) * 0.12, 0.85, lena.z - Math.cos(him.yaw) * 0.12));
    // (from their other side: her going under, his face behind her)
    void camera.play({ from: inside(2.15, 1.75, 1.0), look: inside(0.4, -0.1, 0.72), fov: 50, drift: 0.03 });
    await story.wait(0.3);
    const closing = closeTo(story, w, 0.8, 2.2), over = behindDoor(chamber, 1.25, -0.45);
    void marcus?.pose('crouch', 0.5);
    void marcus?.walk([behindDoor(chamber, 1.5, 0.45)]);
    await Promise.race([lena.walk([beforeDoor(chamber, 0.45, 0.05), behindDoor(chamber, 0.7, -0.1), over]), story.wait(3.2)]);
    await closing;
    player.reach(1, null);
    // she is through, turned back, her hand out to him
    lena.place(behindDoor(chamber, 0.95, -0.2));
    lena.lookAt(() => player.eye);
    void lena.pose('reachThrough', 0.35);
  }
  // (from the floor: her face under the edge of it until the last moment)
  const beside = inside(1.35, 0.7, 0.24);
  void camera.play(fromHere(beside, beside, lena ? headOf(lena) : inside(-0.6, 0, 0.5), { fov: 40, drift: 0.03 }));
  const closing = closeTo(story, w, 0.58, 2.6);
  await story.wait(0.25);
  await story.play(COME_ON);
  await closing;
  // THE SLAM. Black.
  await closeTo(story, w, 0, 0.2);
  story.overlay.fade(1, 0.05);
  for (const member of team(story)) { member.follow(null); member.shown = false; }
  await story.wait(0.5);
}

/** SCENE 3.2: back over John's shoulder and down at Lena, wide enough for the column blazing behind her. */
function overHisShoulder(story: StoryDirector, lena: CastMember): Shot {
  const { player } = story, her = new THREE.Vector3(), eye = player.eye;
  return staged(() => new Picture(), (out, { k, aspect }) => {
    lena.head(her);
    const d = Math.max(0.1, away(player, lena)), ux = (lena.x - player.x) / d, uz = (lena.z - player.z) / d, on = 0.1 + 0.3 * k;
    out.at.set(eye.x + ux * on + uz * 0.44, eye.y - 0.12, eye.z + uz * on - ux * 0.44);
    out.fov = 62 - 6 * k;
    // (her low in the picture, over the subtitle; the light over her)
    place(out, her, { x: -0.08, y: -0.26 }, aspect);
  }, { glide: 0.32, drift: 0.03, seconds: 2.4, anchor: () => eye });
}

/** A shot from a place that is in the open, whatever stands between it and what it looks at (a face under the slab, and then the
 *  slab): the camera is not brought in for it. */
function fromHere(from: THREE.Vector3, to: THREE.Vector3, look: StoryPoint, more: { readonly seconds?: number; readonly fov: number; readonly drift: number }): Shot {
  return staged(() => new Picture(), (out, { k }) => {
    out.at.lerpVectors(from, to, k);
    out.fov = more.fov;
    out.aimAt(typeof look === 'function' ? look() : look);
    out.roll = 0;
  }, { seconds: more.seconds, drift: more.drift, anchor: () => from });
}

/** The gap brought down to so many metres over so many seconds. */
async function closeTo(story: StoryDirector, w: PrologueWorld, metres: number, seconds: number): Promise<void> {
  const { chamber } = w.underground, from = chamber.barrier, to = metres <= 0 ? 1 : downFor(chamber, metres), start = story.now;
  await story.until(() => { const k = Math.min(1, (story.now - start) / seconds); barrierTo(w, from + (to - from) * k); return k >= 1; });
}

/** SCENE 3.3: dust. The torch rolls to a stop and lights a solid wall of stone. He is on his hands and knees; his hand takes it. */
async function inTheDust(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const { chamber } = w.underground, { player, camera } = story, torch = beforeDoor(chamber, 2.0, -0.45), him = beforeDoor(chamber, 2.75, -0.1);
  const inside = (short: number, left: number, y: number): THREE.Vector3 => { const p = beforeDoor(chamber, short, left); return new THREE.Vector3(p.x, y, p.z); };
  // (thrown down by it, while it is black)
  player.place(him);
  player.face(him.yaw);
  player.pose(DOWN, 0);
  // from the floor beside him: the slab, the torch in front of it, his arm
  void camera.play({ from: inside(3.25, -1.55, 0.24), to: inside(3.1, -1.4, 0.3), look: inside(0.6, 0.15, 0.36), seconds: 6, fov: 44, drift: 0.004 });
  const stopped = w.stage.dropLamp({ x: torch.x, z: torch.z, yaw: torch.yaw - 0.12 }, 1.5);
  await story.wait(0.35);
  chamber.shed(7);
  story.overlay.fade(0, 1.2);
  await Promise.race([stopped, story.wait(3)]);
  await story.wait(1.3);
  // (his hand comes down on it)
  const lamp = new THREE.Vector3(torch.x, 0.05, torch.z);
  player.lookAt(lamp);
  player.reach(-1, lamp);
  await story.wait(1.1);
  w.stage.pickUpLamp();
  player.reach(-1, null);
  w.sounds.click();
  // up on his knees, looking at the stone where the way out was
  player.pose(KNEELING, 0.9);
  player.lookAt(inside(0, 0, 1.3));
  // (his torch on the slab in front of him, its light back on his face)
  const back = new THREE.Vector3();
  w.flashlight.lendSpill(() => back.copy(player.eye).add(inFrontOf(him.yaw, 0.9, -0.25)), LIGHTS.torch, 0.9);
  void camera.play(faceClose(player, { from: 34, shows: 0.75 }));
  await story.wait(0.7);
  await story.play(NO_NO);
  w.flashlight.lendSpill(null);
  player.pose(null, 0.9);
}

/** SCENE 3.5: close behind him as he walks out; then back, and back, until he is one small light over all of it. */
async function smallerAndSmaller(story: StoryDirector, w: PrologueWorld): Promise<void> {
  const { chamber } = w.underground, { player, camera } = story, edge = onTheEdge(chamber), out = chamber.archOut, side = chamber.archSide;
  const behind = new THREE.Vector3(), ahead = new THREE.Vector3(), beyond = new THREE.Vector3(edge.x + out.x * 30, -6, edge.z + out.z * 30);
  const behindHim = (glide?: number): Shot => ({
    from: () => behind.copy(player.eye).addScaledVector(out, -1.05).addScaledVector(side, 0.3).setY(player.eye.y + 0.1),
    look: () => ahead.copy(player.eye).addScaledVector(out, 6).setY(player.eye.y - 0.5), fov: 48, glide, drift: 0.012,
  });
  void camera.play(behindHim(0.8));
  player.lookAt(beyond);
  await player.walkTo(edge, 1.15);
  player.face(edge.yaw);
  await story.wait(0.8);
  // (the place's own way out over the drop: places that hold up; from his face, to one small light)
  const { from, to, look, lookTo } = w.underground.pullBack;
  const back = camera.play({ from, to, look, lookTo, fov: 46, fovTo: 62, seconds: 11, drift: 0.01 });
  await story.wait(5.2);
  void story.play(WHAT_PLACE);
  await back;
  await story.wait(1.6);
  // (a cut, back to just behind him: from out there it would be a long flight)
  void camera.play(behindHim());
  await story.wait(1.2);
}

/** SCENE 3.5: he looks at Mary's message on the scanner; the torch dies; black. */
async function oneMoreDay(story: StoryDirector, w: PrologueWorld, dark: Promise<void>): Promise<void> {
  const { player, camera } = story, held = beforeHisChest(player, 0.4, 0.34);
  player.hold('scanner', 1);
  player.reach(1, held);
  player.face(onTheEdge(w.underground.chamber).yaw);
  player.lookAt(held);
  w.flashlight.lendSpill(held, LIGHTS.message, 0.28);
  void camera.play(faceClose(player, { from: 26, lift: -0.06, shows: 0.52, push: 0.1, seconds: 7 }));
  await story.wait(1.6);
  await story.play(ONE_MORE_DAY);
  await story.wait(0.6);
  w.flashlight.flicker([0.12, 0.26, 0.38, 0.8, 0.95, 1.5, 1.58, 2.0], true);
  await story.wait(1.1);
  w.flashlight.lendSpill(null);
  await story.wait(0.9);
  w.flashlight.set(false);
  w.underground.setLights(0);
  story.overlay.fade(1, 0.2);
  player.reach(1, null);
  player.hold('none', 1);
  await dark;
}

/** THE SIGNAL on his scanner, heard again and again until the returned way is called. */
function signalOnScanner(story: StoryDirector, w: PrologueWorld): () => void {
  let on = true, next = story.now;
  void story.until(() => { if (on && story.now >= next) { next = story.now + ROUND; w.sounds.signal(THE_SIGNAL, 'scanner'); } return !on; });
  return () => { on = false; };
}
