# The dome wave, step 1a (branch `dome-wave-wip`, 2026-11-28)

Notes for CLAUDE.md, for whoever merges this branch. Written as CLAUDE.md is written.

## What was asked

CLAUDE.md, "The game (decided with Joshua, 2026-11-16)": "1a = one playable wave (a couple of enemy types, two turrets,
dome damage, Blaze fighting, the minimap ring); 1b = the rest of the five-wave mission", on the COMMANDER DIRECTION (the
rooftop turrets about 65% of the work, the heroine fights, repairs and boosts; a breach a recoverable crisis; the HUD
minimap opens a full-screen Command Radar, a 2D overlay, the game paused while it is open; the sections on Joshua's
11-stop scale, always with the number shown) and the lessons (object pools, difficulty checked by simulation).

## What was built (the town map only: Settings -> WORLD -> Map, or `?map=town`)

- START WAVE (a gold pill under the dome ring, top right; shown only while no wave runs). "⚠ WAVE 1 INCOMING" and a
  horn, 3 s, then the groups.
- WAVE 1 (`mission/waveTuning.ts` `WAVE_ONE`): ten groups over about two minutes, 56 enemies, each group sent at ONE dome
  section, chosen as its time comes by what it is for: a section the FLAK covers, one the LANCE covers, one NEITHER
  covers (a GAP: hers to defend), anywhere, or a BREACH (a broken section if there is one). Once a section is broken,
  half of the groups after it turn for the hole (`BREACH_PULL`). The 9th, a heavy group at a gap, breaks that section
  unless she stops it.
- TWO ENEMY KINDS, the reference's own (`ETYPES` in docs/reference/galaxy-defenders-mother-overlord.html):
  - WISP, the fast small flyer: 10 HP, 30 m/s, 1.6 m round, a plum dart with swept fins and a hot pink glow; sways
    7 m either side of its line; 9 HP off a section when it hits.
  - TANK, the slow tough one: 90 HP, 11 m/s, 3.4 m round, a dark green armoured pod with a glowing green belt and eye;
    19 HP off a section (the reference's +10).
  They appear 270-330 m out and 70-150 m up, at a slant to their section, and fly a straight line to a point on its
  glass (its sway fading over the last 50 m so it hits where it aimed). The damage numbers are the reference's
  `domeHit(8 + 0.6 x wave, +10 tank)`.
- THE DOME (the existing `world/dome.ts`): a hit takes the section's HP (its glass cracks and reddens: the dome's own
  shader); at 0 it SHATTERS (its glass breaks away cell by cell, 70 shards fall and tumble, a crash of glass) and
  enemies flying at it go straight through. DomeSection gained `heal(amount)`.
- THE CITY CORE: a long teal crystal floating 30 m over the plaza, two rings turning round it, a column of light down
  to a ring on the plaza (nothing solid: she walks through the column). 150 HP. An enemy through a broken section
  dives in and CIRCLES it (14-20 m out), zapping it now and then (a wisp 2 HP every 1.6 s, a tank 5 every 2 s; a red
  zap line, a buzz, the core flashing red, an alarm). The core shades from teal to red as it is hurt and flickers under
  35 %. At 0 the wave is LOST (a great burst, the crystal gone until the next wave).
- TWO ROOFTOP TURRETS (`TURRETS`), of the first four (Flak, Mortar, Laser Lance, Shield Projector), on OPPOSITE roof
  pads (city.ts's pads: FLAK on S2's, LANCE on S8's), each covering the sky 75 degrees either side of its own
  direction: five sections each, so S5 and S11 are covered by neither (the gaps). Simple models made in code
  (`waveModels.ts`): a base, a head that turns, a gun that tips; 2.6 rad/s, fires only once its aim is within 3
  degrees. THEY GUARD THE SKY OUTSIDE THE GLASS ONLY: a roof gun firing down into the dome would hit the city, so what
  gets in is hers and John's to stop.
  - FLAK: twin barrels, bursts of 5 shells 0.12 s apart then 1.1 s; shells at 160 m/s, led along their target's LINE
    (not its sway: led by the sway they went wide), bursting at the target's point or by any enemy they pass (3 m),
    10 damage full at the middle, half at 8 m. It aims at the thickest knot of enemies, the one nearest the glass.
  - LASER LANCE: one green beam held on one enemy, 10 damage a second rising to 40 over 2 s held (the reference's
    lance ramps); it keeps its target, else takes the nearest. A hum while it burns, sparks where it burns.
  On the pads they stand on, the floating gold "+" that marks a FREE pad is pressed down inside the turret's foot
  (city.ts `occupyPad`); the pad's disc and rim stay round it.
- BLAZE FIGHTING, AND JOHN: her shots (and John's) now HIT. Each shot from her muzzle toward her aim meets the first
  enemy near its line (it strays up to 0.7 degrees; an enemy counts as hit 1.4 times its radius out: a thumb's aim),
  4 damage, a white spark and a tick; its streak ends there (`DomeWave.shoot`). While a wave goes on her AUTO aim (and
  John's in AUTO) picks among the ENEMIES (`AimTargets`, world/targets.ts): within 200 m, most in front, nearer ones a
  little more, ones INSIDE THE DOME FIRST (at the core, and the turrets cannot shoot them). Out of a wave the old
  placeholder sky targets are back as before. Her aim on an enemy turns its glow gold.
- HER REPAIR (the task's "a simple hold-to-repair by the heroine at its foot"): within 14 m of the glass of a hurt
  section (hers, or a neighbour within 6 m of its edge along the wall) THE PROMPT says `REPAIR S5`; tapped, she repairs
  while she stays there (teal sparks from her hands to the glass over her, a rising hum): a broken section is first
  SEALED (`SEALING S5 40%`, 30 HP put in, then its glass grows back and nothing more gets through: "SECTION 5
  SEALED"), then healed to full (`REPAIRING S5 72%`), 12.5 HP a second, about 8 s from nothing. Tapped again, or
  walking off, stops it. (TEST TOOLS' "repair all" still mends the whole dome at once.)
- THE DOME RING (`waveHud.ts`, top right, left of the 🚽 / 🔄 / gear row): the twelve sections round a ring, each in its
  colour on JOSHUA'S 11-STOP SCALE WITH ITS NUMBER on it (a broken one charcoal with a dashed red edge); the core in the
  middle; the two turrets (gold flak, green lance); her (white) and John (blue) as arrows; every enemy a dot (pink
  wisps, green tanks, ringed white once inside). North up: the town's +Z at the top, its +X to the LEFT, as seen from
  above. It pulses red while a section is broken or anything is inside. Under it one line: `WAVE 1 · 34 LEFT · 0:58`.
  TAPPED: THE COMMAND RADAR, the whole screen, 2D, THE GAME PAUSED (main.ts's loop stands still as for the pause menu:
  no game time, sound suspended, the sticks let go): the dome big with every section's name (S1-S12) and number, each
  turret's sky as a soft wedge (FLAK COVER, LANCE COVER), the core's number, her and John by name, the enemies; beside
  it the wave's state and time, enemies left / in the sky / INSIDE, the core, the broken sections, the three weakest,
  each turret's roof and kills, hers and John's kills, and the 11-stop legend. RESUME ▶ closes it.
- THE 11-STOP SCALE (`HEALTH_STOPS`, `healthColour`): neon green #39ff14 (91-100), lime, olive green, olive brown,
  brown, rust brown, orange, red-orange, red (11-20), magenta #ff1fd2 (1-10), charcoal #2e2f33 (0, broken). MY READING
  OF HIS WORDS ("neon green at 100% down through browns, orange, red, magenta at 10%, charcoal at 0"): he sets the codes.
- THE END CARD: WAVE 1 CLEARED (core left, time) or CITY CORE LOST; who shot how many down (the turrets' share as a %),
  how many reached the glass, HP the dome lost, sections broken, how many got in. "Play again" / "Try again" (the dome
  and the core made whole, the wave from the start) and Close (back to before a wave, the dome as it was left).
- SOUNDS, ALL MADE IN CODE (`waveSounds.ts`, after the reference's own `sfx` and the prologue's caveSounds.ts): the
  flak's thud, a shell's crump in the sky, the lance's hum, her hit's tick, an enemy's pop (lower for a tank), a hit on
  the glass (thud and ring), a section shattering (a crash and falling tinkles), the core's zap and alarm, the horn,
  the win's notes, the core's fall, the repair's hum and the seal's chime. Quieter far off; a shortest gap between two of
  a kind (twelve shells bursting together are one crump). Through the game's one sound context and master volume.
- NOTICES at the top (the HUD's own): "⚠ SECTION 5 BREACHED: REPAIR AT ITS FOOT", "⚠ ENEMIES INSIDE THE DOME: DEFEND THE
  CORE" (at most every 12 s), "SECTION 5 SEALED", "SECTION 5 REPAIRED".
- OBJECT POOLS (the CLAUDE.md lesson): 48 wisps, 16 tanks, 40 shells, 64 bursts, 140 shards, 32 zaps, all made once;
  nothing is made while a wave runs (a group member whose pool is full waits for a free one). Each pool is ONE
  InstancedMesh drawing only its live ones (`count`), hidden when it has none.

## Files

- NEW `Game/src/mission/`: `waveTuning.ts` (every number, the plan, the 11-stop scale), `waveSim.ts` (the logic, no
  drawing: enemies, turrets, shells, core, repair, auto-aim pick, shots), `waveModels.ts` (the shapes in code),
  `waveView.ts` (the drawing and the effects' pools), `waveSounds.ts`, `waveHud.ts` + `waveHud.css` (ring, START WAVE,
  radar, end card), `domeWave.ts` (the one thing main.ts talks to). Fetched only on the town (its own 45 KB chunk).
- NEW `Game/scripts/sim_wave.ts`: the wave played headless 40 times for each way of playing (how to run it is at its top).
- SHARED, SMALL: `main.ts` (the wave made on the town; `targets` is now an `AimTargets`, the wave's or the sky's; a pick
  of -1, nothing to aim at, leaves her look free; John's AutoCombat gives no order then, and an order on an enemy shot
  down ends; both characters' shots go through `domeWave.shoot`; the REPAIR prompt; `domeWave.update` after the guns;
  the radar's pause beside the pause menu's; two readout lines; `gdm.domeWave`), `world/targets.ts` (the `AimTargets`
  interface, `SkyTargets.live`), `world/dome.ts` (`DomeSection.heal`), `world/city.ts` (`occupyPad`),
  `ui/layoutEditor.ts` (Dome ring and START WAVE in Edit controls). Nothing changes on the island, at home or in the
  prologue (the wave is not made there; their targets are the sky targets as before).

## Balance, checked by simulation (`scripts/sim_wave.ts`, 40 runs each)

  turrets alone            won 2 of 40 · a section broke in all 40 · core left 8 of 150 on average
  Blaze in the plaza       won 37 of 40 · turrets 70% of the kills (flak 33, lance 37), Blaze 30% · a breach in 31 of 40
  Blaze + John (AUTO)      won 40 of 40 · turrets 55%, Blaze 22%, John 24% · a breach in 3 of 40
  Blaze runs to repair     won 34 of 40 · turrets 72% · (20 s running there costs her fire at the core)

So the turrets do about the 65-70% the direction asks with her fighting, a breach (the crisis) happens most waves, and
the wave is won with her (her stand-in fires from the plaza in AUTO; the game's AUTO turns and reloads, so it is a
little kinder than the game). The first tries were off and were changed: Blaze did 62% (her guns 5 -> 4 a shot, a
little stray, a 200 m reach), the flak did 11% (led by the sway: now by the line; 5 shells, 10 damage, 8 m), and what
got in never reached the core (the turrets shot it in the dome: now the sky only).

## Measured in the built game (software test browser, 932 x 430, touch, the town, Blaze and John)

FPS there is 0-5 (software drawing): the frame rate is for his phone. What it draws:
- the frame with no wave: 121 draws, 322 K triangles (both characters; Blaze at the Auto detail the slow browser gives
  her); the wave's own meshes 11 draws, 3.8 K triangles (the two turrets 8, the core 3).
- AT THE WAVE'S BUSIEST (16 enemies up, 7 inside circling the core, shells, bursts, zaps): the frame 137 draws, 327 K
  triangles; the wave's own 17 draws, 7.7 K triangles. Usually 14-17 draws, 5-7 K.
- graphics est. 98 MB before, 99 MB during (its buffers and pools are a few hundred KB; no pictures at all).
- no errors in three runs.
WHAT WAS SEEN: START WAVE, "WAVE 1 INCOMING", the groups coming in from all round; the flak's bursts and the lance's
beam; enemies hitting a section (cracked, reddened glass, the ring's number falling through the 11-stop colours); a
section shattering (its glass gone, 70 shards falling, the ring's piece charcoal "0" with a dashed red edge); enemies in
through it circling and zapping the core; THE RADAR holding the game still (3.5 s open: 0.0 s of game time); REPAIR S5
at that section's foot (tapped: REPAIRING S5, its HP rising; broken while she stood there: SEALING, then "SECTION 5
SEALED"); both end cards. John in AUTO, standing by, fought on his own (11 of 48 in a run).
PICTURED (932 x 430, touch; kept outside the repo, /tmp/dome/pictures/): the HUD with the ring and START WAVE, the wave
starting, the flak firing (its twin barrels, a burst in the sky), the lance's beam burning a wisp, enemies hitting the
glass, a section at 6 HP cracked red, a section shattering, enemies circling the core (the one she aims at gold), the
ring with a section broken, the Command Radar (paused), her repair at the foot, both end cards (the won one by killing
the rest by hand, so its count is not a real game's).
ONE WAVE PLAYED OUT IN REAL FRAMES, Blaze and John in AUTO in the plaza, a breach FORCED at 0:52 (a gap section brought
to 4 HP as a group came) and nobody repairing it: 16 got in through it, the core fell at 2:03, shot down 48 (turrets
54%, Blaze 11, John 11). So an unrepaired breach early is a real crisis; her repair is what turns it round.

## Left for 1b (and later)

- The other four waves and the boss; the untimed calm build phase between waves; the pick-1-of-3 card after each;
  MP earned and spent in the mission, Shards kept (an economy, saved locally); more enemy kinds (the reference's pod,
  splitter, bomber, phantom, elites); bosses.
- Building turrets on the twelve pads (duplicates allowed), the Mortar and the Shield Projector, turret levels and their
  cards; the radar as the place to give orders (build, boost, send her).
- Her BOOST (the 10% of the direction), and her repair as a real animation (hands up to the glass, a tool).
- The two gaps are fixed by where the two turrets stand; with building, the player chooses.
- On Joshua's iPhone: the frame rate during a wave (all the pools full), and the sounds' loudness against her breathing.
- John's thought bubble (Show, the default while the brain is tested) can sit under the ring when his head is up there
  in view; the ring is drawn over it. Compact, or moving the ring in Edit controls, clears it.
- The 11-stop colours are mine from his words: he sends the codes.
