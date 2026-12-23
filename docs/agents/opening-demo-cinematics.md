# The opening demo, part 5: cinematics and presentation (notes for CLAUDE.md)

Branch `demo-cinematics`. The story's camera, voices, sounds and screen, made for every chapter to come.
Nothing is downloaded but `voices.json` (and the voice files, once there are any).

## How a chapter writer uses the shots, in ten lines

```ts
import { faceClose, riseAndReveal } from '../cinema/shots';
await story.withControl('the reveal', 'cinematic', async () => {           // buttons fade, bars slide in
  await story.camera.play(riseAndReveal(story.player, columnMiddle));       // waits for the move to end
  void story.camera.play(faceClose(marcus, { from: 24 }));                  // a cut; `glide: 0.8` goes over smoothly
  await story.speak(LINE);
  story.camera.twoShot(() => story.player.eye, () => marcus.head(v), 'b');  // over John's shoulder, on Marcus
  await story.camera.handBack(0.6);                                         // into the player's eyes, or behind him
});                                                                         // the control, given back
```

Set `story.player.setView(yaw)` before the hand-back if the player should look some other way than their body faces. A
`Conversation` with `view: 'talk'` does its two-shots and hand-back by itself; `view: 'cinematic'` takes shots by name.
When to use which shot is at the top of `story/cinema/shots.ts`: overShoulder, faceClose, bothFaces, orbitBehind,
riseAndReveal, pullBack, lookBack, handClose, watchFrom, passFaces, screenClose.

## Files (under `Game/src/`)

- `story/cinema/storyCamera.ts` `ShotCamera`: plays shots, glides, two-shots, the hand-back.
- `story/cinema/shots.ts` the ready-made shots; `stagedShot.ts` what they are made of (a shot worked out each frame, a face
  placed in the picture); `picture.ts` one picture of the camera, as angles; `shotBodies.ts` who it must keep out of.
- `story/cinema/soundKit.ts` `Desk`: the buses, the room's echo, ducking, the limiter; `ambience.ts` each place's air.
- `world/prologue/caveSounds.ts` everything that happens, on that desk (every old call kept).
- `story/cinema/voices.ts` `StoryVoices`: the voice files, and how each `via` is heard.
- `story/cinema/signalPicture.ts` the signal drawn; `signalBeat.ts` tells what is drawn when it is heard.
- `story/cinema/lettering.ts` the game's own letters; `titleReveal.ts` the title and the chapter's card.
- `ui/storyOverlay.ts`, `.css` the screen; `ui/miniMap.ts` fades instead of popping, closes its big view;
  `world/prologue/groundArrows.ts` gone in a blink when the story takes the picture.
- `Game/public/audio/voices/voices.json` the voices' index, empty.

## How it works, where it matters

- THE HAND-BACK lands on the game's camera AS IT IS NOW. FIRST PERSON: round the side of his head at 29 cm from its middle, in
  from the front, turned his way before it arrives. The eyes of the first person are a little INSIDE his head, so his head is
  hidden (`onActive(false)`) in the last moment, when all of it is behind the lens: nobody sees it go.
  THIRD PERSON: in to arm's length, round him, and out behind. Somebody or something in between: round people; past a pillar or a
  corner of rock it cannot go round, it cuts and glides the rest. A glide too quick to follow is given more time
  (`GLIDE.turn`, `GLIDE.travel`).
- THE LINE: a talk picks its side as it begins (room from the walls, nobody in the way, the side the camera is on) and keeps it.
  `overShoulder` and `bothFaces` count their side from the pair, so shots written one by one agree too.
- FACES sit above the middle, clear of the subtitle; a squarer screen gets a wider lens (`FRAMED_FOR`).
- SUBTITLES in play lie in the widest free space between the controls, looked for as each line begins, wherever the player has
  put them. Five ways of being heard, five looks.
- THE SIGNAL: a pulse sounds in the MIDDLE of its beat (`pulseAt`), where its leaf is widest in the picture. All four voices
  play the same note, an A, octaves apart. `sounds.signal(...)` restarts any signal picture on screen, so call it with
  `showReport`. `sounds.setPulse(true)` then `overlay.showTitle(TITLE)`: the title waits for the pulse to come round and is
  whole 3 to 5 seconds after the call. Leave it 4 more before anything else.
- A PHONE'S SPEAKER plays nothing under about 150 Hz, so every deep sound has a body an octave or two up (`Desk.deep`).

## Measured

THE CAMERA, by simulation (the real `ShotCamera` and shots, 60 frames a second, 1,500 random scenes a run: a narrow passage, a
round room with a pillar, open ground; first and third person; heights 1.5-1.82 m, bellies up to 50 cm out; shots cut into shots,
hand-backs broken into): never in a head, a body, a belly or the rock; every hand-back landed exactly, the lens as it was; the
quickest frame of a hand-back 6.3 degrees of turn and 42 cm (third person, drawing back 6.5 m). Out of 1,700 hand-backs 7 to 9
cut past a pillar or somebody first. With `cameraRig.ts` itself: the phone turned, the field of view changed, the view button
pressed and time stopped in the middle of a shot, all handed back right.

THE HAND-BACK IN THE GAME (test browser, the story's clock slowed so that a frame is 10 to 20 ms; the lead's lines below laid on):

| Where, from | View | Takes | Quickest, a frame at 60 | Step onto the game's camera | After it, as the control comes back |
| --- | --- | --- | --- | --- | --- |
| Passage, his face / behind him | first | 1.07 / 0.59 s | 5.1 cm, 5.9° / 24 cm, 0.8° | 0.02 / 0.08 cm, 0° | 0.08 cm, 0° |
| Passage, his face / behind him | third | 1.60 / 0.72 s | 19.7 cm, 3.2° / 17.2 cm, 0.9° | 0.04 / 0.08 cm, 0° | 0 |
| Chamber, his face / a talk | first | 1.10 / 1.15 s | 5.2 cm, 5.9° / 18.7 cm, 5.5° (*) | 0.08 / 0.06 cm, 0° | 0.07 cm, 0° |
| Chamber, his face / a talk | third | 0.95 / 0.92 s | 9.8 cm, 5.4° / 13.3 cm, 5.4° | 0 | 0 |
| Office, her face / a talk | first | 1.09 / 1.17 s | 5.1 cm, 5.9° / 9.8 cm, 5.5° | 0.07 cm, 0° | 0.04 cm, 0° |
| Office, her face / a talk | third | 1.59 / 1.75 s | 20 cm, 3.2° / 18.2 cm, 2.9° | 0.01 cm, 0° | 0 |

(*) Before it went straight in from the front: it squeezed past Marcus. Not measured again there; the same talk in the office,
measured after, is 9.8 cm, and in the simulation about 11 cm. Coming round from behind him the picture never came nearer than 31 cm to the
middle of his head until it was in front of it.

Photographed at 0, 50, 70, 80, 90 and 97 % of the way into John's eyes: no head, no face from inside, no jump. (The first
photographs had his nose from the inside at 97 %: that is why his head goes as soon as it is behind the lens.)

TWO-SHOTS at 932 x 430, 667 x 375 and 1024 x 768, 0.9 to 2.3 m apart, 1.5 to 1.75 m tall, a 45 cm belly: the speaker's eyes at
0.24 of the way from the middle to the side and 0.24 up, always their own side; the listener at the other edge.

THE SOUND, rendered to files (full master volume; dBFS): nothing over -6.0, tremor, grinding, block and slam all at once
included. Voices about -17 (loudest 0.4 s), the passage -36, the chamber -20 fully awake, the office -46. Above 200 Hz (a phone's
speaker): a voice near by 14 dB over the chamber before it steps back, 22 dB in the gaps between words; one 13 m away 8 dB
over it. THE SIGNAL's onsets in all four voices: 0.42, 0.42, 0.84 s apart (the deep one 0.845). The pulse comes round every 3.6 s.

THE VOICES' LOADING: of 20 lines asked for, 7 fetched, two at a time; a 3 s line is 281 KB unpacked, 8 kept at most (2.2 MB);
a missing file, a missing index and a broken one are silent lines and no error.

THE OLD SCENES 3 AND 4 played to their end on this branch with `scripts/play_demo.py 3`: no errors. Pictures of every shot and
screen: /tmp/story/cinematics/ on the build machine.

## Known limits

- NOT HEARD ON A PHONE, and not by a person at all: the sounds were made and balanced by measuring. Joshua's ears come first.
- John's face is black in the passage: his torch points away from him, and there is no other light. A shot of his face "lit from
  below" needs the torch tipped up toward it for that moment (the story's or the flashlight's part, not the camera's).
- NO FOOTSTEPS: nothing tells the story when a foot lands, and steps out of time are worse than none.
- In play a subtitle fits itself to the controls as each line begins, not while one is being dragged in Edit controls.
- On a phone as small as 667 x 375 the sticks leave little room: a long line there goes over them, in more and shorter lines.
- The title's and cards' motion runs on the page's own clock: paused in the middle of it, it plays on behind the pause menu.

## For the lead

**1. `story/stage.ts`** (measured with exactly this, laid on from the test page; without it the picture lands well and then the
view jumps as the control comes back, because the game's camera is only turned to the player's way after the glide):

```ts
import { StoryVoices } from './cinema/voices';
import { bodiesOf } from './cinema/shotBodies';
// constructor: `voices: new SilentVoices()` becomes
voices: new StoryVoices(parts.sounds, this.shots.now)
// constructor, beside `this.shots.onActive`: the game's camera turned to the player's way BEFORE the picture glides to it
this.shots.onHandBack = () => { this.player.giveBackView(); this.viewGiven = true; };
// a field, and the last line of onControl
private viewGiven = false;
if (!cinematic) { if (!this.viewGiven) this.player.giveBackView(); this.viewGiven = false; }
// the view is theirs again as soon as the picture is on its way back (their head follows it, so the eyes are where it lands)
get viewFree(): boolean { return this.story.control.mode !== 'cinematic' || this.shots.handingBack; }
// join(): who the camera keeps out of, a big belly too, and the ceiling
this.shots.bodies = bodiesOf(this.player, this.story.cast, () => game.body.hands?.bellyAhead() ?? 0);
this.shots.highest = game.rig.cameraCeiling ?? Infinity;
```

**2. `story/stages/undergroundStage.ts`**: `this.shots.lowest = -Infinity;` in the constructor (its own walls know the floor,
and the ledge's pull-back may go below it), and in `stepPlace`, where he is, for the sound:

```ts
const { x, z } = this.game!.feet, c = this.place.chamber, past = (x - c.centre.x) * c.archOut.x + (z - c.centre.z) * c.archOut.z;
this.sounds.setPlace(c.archOpen && past > c.radius + 0.5 ? 'ledge' : c.inRealm(x, z) ? 'chamber' : 'passage');
```

**3. `story/stages/headquartersStage.ts`**, in `stepPlace`: `this.sounds.setPlace('office');` (Until these two are in, the sounds
guess: `setHum` means the chamber, `setRoomTone` the office, and nothing means the ledge.)

**4. Agent 1, `storyDirector.ts`**: `speak`: `this.overlay.say(speakerName(line.who), line.text, via);`; `play`, first line:
`void this.voices.load(conversation.lines.map((l) => l.id));`.

**5. The voice files**: `Game/public/audio/voices/<line id>.mp3`, one channel, and `voices.json` `{ "lines": { "s1-dark-1": 2.31, ... } }`
in the order they are spoken (the next two are fetched while one is heard). Record them CLEAN and close: the radio, the
recording and the scanner's ring are made here.

**6. If wanted, Settings -> SOUND -> Voices**: `StoryVoices.setVolume(0..1)`.
