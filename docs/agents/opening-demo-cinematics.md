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
  from the front, turned his way before it arrives; his head is hidden only once the picture is his eyes (`onActive(false)`).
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

MEASUREMENTS

## Known limits

LIMITS

## For the lead

LEAD
