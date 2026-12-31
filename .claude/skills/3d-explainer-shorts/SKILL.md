---
name: 3d-explainer-shorts
description: 3D Explainer Shorts. Make a vertical 3D explainer short in the "How a [small thing] becomes [a big thing]" format. One continuous camera take through a single 3D world that is cut open like a model (earth, snow, a building) and keeps growing; things dig, rise and pop in on the spoken word; rigged people walk, kneel, sit and dance; one-word captions; a drawn outline on every "This is a ..."; synthesised sound and music. Built with three.js inside Remotion in this project folder, no image model and no API key. Covers pitching topics, the "If you... But... So... This is a..." script, building the world in code, the self-checks, sound and the final render. Use for "make a short", "a cutaway short", "how a X becomes Y", "pitch me ideas", "write the script", "build the world", "render the final", to set the project up or make its test video, or to continue a short in src/ or shorts/.
---

# 3D Explainer Shorts

Everything runs inside this project folder. The working example is "How a Pile of Snow Becomes an Igloo":
world and timeline in `src/example/`, script and voice in `shorts/example/`. Every new short is a copy of it with a
new story and a new world. The format, measured frame by frame from a reference short: `STYLE_GUIDE.md`.

The reference channel's videos are study material for the format only. Never copy its topics, lines or shots
(`TOPICS_ALREADY_DONE.md` lists them), never use its footage, and do not say its name inside a short.

**Every command is `node run.mjs ...`, run from the project folder.** `node run.mjs` alone lists them all. The
project brings its own Python environment and its own FFmpeg: never call `python`, `npx` or `ffmpeg` yourself.
`<name>` below is the short's name: lower-case letters and digits, such as `lighthouse`.

## How a short runs: three messages from the user, two stops

The user should not have to steer.

1. **"Set it up"** (INSTALL.md): section 0. Check the computer, install what is missing after a yes, then **ask** whether
   to make the test video and, on a yes, build the full example short. Stop after that.
2. **"Pitch me ideas" / "make me a short":** sections 1 and 2. Pitch, wait for the pick (a number is enough),
   research it, write `SCRIPT.md` and `READ_THIS.txt`, show the narration and the flags. **Stop.** The user records it.
3. **"Here is my recording"** (or "use the stand-in voice" for a draft): sections 3 to 8 **without stopping and
   without asking**: word times, timeline, world, check stills, self-check, sound, render, full-size frames,
   reviewer. Say in one line what each stage produced.
   End with one report: where the file is, its length, what the checks and the reviewer found and what you fixed,
   and what you did not verify (you cannot hear the sound: say so).

Stop in the middle of step 3 only if the recording does not match the script. Never stop to ask "shall I continue?".

## 0. Before the first short

- `node run.mjs check` lists what is found and missing. Show the list, ask before `node run.mjs setup`.
- **The test video.** When everything is installed, ask the user one yes-or-no question: make the test video now?
  It is the full example short (the igloo, 70 seconds, voice and sound, about 4 minutes on a mid-range graphics card). On a yes:
  `node run.mjs example`, then tell them the file, its length and the time it took, open it if you can, and
  look at three full-size frames yourself (`node run.mjs frames example 20,47,67`). Never render it without the yes,
  and never replace it with a short clip: `node run.mjs example --test` (3 seconds, half size, no sound) is only for
  finding the fault when the full one fails. "Make the test video" later means the same command.
- `node run.mjs speed` says which graphics device draws the frames and how long a video takes on this computer.
  Software drawing works, but on the test computer it was about 14 times slower: the speed check put the example at about 45 minutes instead of 4. Tell the user which one they have and the estimate.
- No API key and no image model. Two things download by themselves on first use: the speech model that times a
  recording (484 MB) and the stand-in voice (338 MB). Say so before the first run of each. The people are one CC0
  rigged model (`public/mannequin.glb`), everything else is generated in code.

## 1. Topic

- The title is always **"How a [small, ordinary thing] Becomes [the big, known thing]"**. The viewer builds it
  themselves, step by step, and every step fixes the problem the last step caused.
- Good topics have **5 to 7 named parts** that each solve a problem you can see (a trapdoor, a vent, a keystone),
  one "not a mistake" detail with a physical reason, and something to cut open: underground, inside a hill, inside a
  wall, a hull, a dome.
- Decide early **where the story happens**: mostly below the surface or mostly above it. It sets the framing (section 5).
- Check `TOPICS_ALREADY_DONE.md` and search YouTube. Skip what the reference channel made and what this user made.
- Pitch 10 to 20: the title, the first sentence, the named parts, the "not a mistake" detail, the closing animal.

## 2. Script (the format is strict)

1. **"If you [one simple act], you have a [thing]."** First word at 0.0 s. No intro, no date, no name.
2. **Five to seven rounds of "But [problem]." "So you [fix]."**, and when the fix has a name: **"This is a [name]."**
   (4 to 6 times). Second person, present tense, short spoken clauses.
3. **One scale-up line** starting with "Now" (more levels, more rooms, one number).
4. **"And [that detail] is not [x] by mistake."** plus the physical reason in one sentence.
5. **"Add a [thing], a [thing], and a [animal that does something funny]."**
6. **"Congratulations. You have built [the thing]."** The film ends 2 seconds later. No outro.

- Length: **260 to 290 words** for about 70 seconds. The reference speaks 242 words a minute.
- One picture per sentence: if you cannot say what moves on screen during a sentence, rewrite the sentence.
- A thing may only be mentioned after it exists on screen (a lamp cannot "use up the air" before it is lit).
- Every factual claim gets a source in `SCRIPT.md`. Flag anything from a single or thin source. The closing props
  and the animal are decoration: say so.
- `node run.mjs new <name>` makes the folders. Write `shorts/<name>/SCRIPT.md` (script, facts table with
  source and note per claim) and `shorts/<name>/voice/READ_THIS.txt` (one sentence group per line, nothing else).
- No angle brackets, placeholders or stage directions in `READ_THIS.txt`: a text-to-speech voice reads them as noise.
- **Stop and get the user's approval of the script before building anything.**

## 3. Voice and word times

The voice lives in `shorts/<name>/voice/`. There are four ways to supply it, and the user chooses:

| Voice | File in `shorts/<name>/voice/` | Command |
|---|---|---|
| A clean recording of `READ_THIS.txt` | `voice.mp3` (or .wav, .m4a, .flac) | `node run.mjs voice <name>` |
| A text-to-speech file of `READ_THIS.txt` | `voice.mp3` (the same place) | `node run.mjs voice <name>` |
| A raw recording with retakes, false starts and talk between the lines | `voice_raw.mp3` (or .wav, .m4a, .flac) | `node run.mjs voice <name>` |
| The stand-in voice, for drafts and tests only | made by the command | `node run.mjs standin <name>` |

1. A file that lies somewhere else: `node run.mjs voice <name> <file>` copies it into place and times it
   (`--raw` after the file when it is a read with retakes).
2. `voice` hears the audio with a speech model and takes the spelling from the script. It writes
   `shorts/<name>/voice/words.json` and the copy the film reads, `src/<name>/words.json`. It prints how many words it
   had to place by guess, and `LINES THAT DO NOT MATCH THE SCRIPT` when a line was not heard: then the recording
   differs from the script. Stop and show the user.
3. A raw recording is cleaned first: the best take of every line is kept (the last complete one), fillers and dead
   air go, and the result is `voice.wav` next to it. `MISSING LINES` means a line of the script is not in the
   recording at all: stop and tell the user which lines.
4. **The stand-in voice** is one computer voice, the same in every AI Quest style. Its first use downloads 338 MB:
   say so before you run it. It writes the same `words.json` files (inside a line the word times are estimates, so
   captions can be a little early or late). A video made with it says `STAND-IN VOICE` in its log. It is for drafts
   and tests only: never tell the user such a video is ready to publish.
5. `make` (section 8) uses the voice that was put into the folder last. A recording that arrives after a stand-in
   replaces it; `node run.mjs standin <name>` after a recording goes back to the stand-in.

## 4. The timeline: `src/<name>/story.ts`

Pure data, no three.js. It holds:

- `C`: **every beat as a word cue.** `T("fit a wooden hatch")` is the start time of that phrase, `L(3)` the start of
  the fourth line of READ_THIS.txt (`L` counts from 0). **Never write a time as a number of seconds.** A new recording then re-times the film.
- `LABELS`: big yellow number labels (at most one or two per short), `FLASHES`: times of explosion flashes.
- `SOUND`: the sound events (section 7), `MUSIC`: tempo, four chords, bass notes, lead sound.

A cue that is not found stops the build with the phrase it looked for. Phrases must match the script word for word.
All shorts of this project load together, so one short whose timeline does not fit its words yet stops every still
and every render, also of the other shorts. A new short still holds the example's timeline: once its voice is timed,
write its `story.ts` before you render anything.

## 5. The world: `src/<name>/World.ts`

One class. `update(t, cam, scene)` poses the whole world for time `t` (it must give the same result whenever it is
called: no state that depends on the previous frame). `check(t, cam)` returns what is wrong at time `t` (section 6).

**Coordinates.** x runs left to right, y up, z towards the viewer. The world is cut open along the plane **z = 0**:
solid ground fills y < 0 behind it, the surface is y = 0. The camera stays in front of the cut (z > 0) except in a
fly-through. Units are metres. A person is 1.7 m.

**Engine, in `src/engine/` (read the file you use; do not rewrite it per short):**

| File | What it gives you |
|---|---|
| `cues.ts` | `makeCues(words)` -> `T(phrase, nth?)`, `L(line)`, `end` |
| `earth.ts` | `new Earth(width, depth, back, cavityDepth, look)`; call `earth.set(cavities)` every frame. A `Cavity` is a rectangle on the cut face `{x0, x1, y0, y1, d?}`; changing its numbers is the dig. Touching cavities join without a wall. `EarthLook` sets clay, snow, sand, rock: face and ground textures, band, depth tint, layers |
| `fx.ts` | `ramp, smooth, smoother, lerp, easeOutBack`; `CamKey` and `applyCamera`; `Outline` (the drawn line); `Explosion`; `dirtPile` |
| `props.ts` | `Lamp, Water, Arrows, Trail` (smoke or gas along a path), `Plume` (column or low mist), `termiteMound, bed, cookPot, hammock, frog, hose, basket, river` |
| `detail.ts` | the detail kit: `rbox` (a box with rounded edges), `lump` (a soft uneven block), `rough` (an uneven surface on any round shape), `scatter` (loose bits on the ground as one mesh), `Footprints`; props built from several parts each: `crate, barrel, sack, logPile, ladder, shovel, bucket, stool, rug, sled, rack, spear, knife`; `detailReport(root)` |
| `flora.ts` | `buildForest({wide, thin, bamboo, plants})` |
| `tex.ts` | textures drawn in code: `soilTex, groundTex2, snowTex, snowGroundTex, barkTex, woodTex, furTex, leafCardTex, plantTex, puffTex, skyTex`; `rng(seed)` |
| `actor.ts` | `Actor(kit, look)`, `actor.pose(clip, time, clip2?, time2?, blend?)`, `travel(actor, path, t0, speed, t, gait?)`. `Look`: top, bottom, skin, shoes, height, bulk, hat (`helmet`, `cone`, `hair`, `hood`, `none`), pack, and clothing parts that each take a colour: `belt`, `cuffs` (wrists and ankles), `mitts`, `collar` |
| `checks.ts` | the self-checks of section 6 |
| `Short.tsx` | `makeShort({...})`: the composition (canvas, flashes, labels, captions) |

New shapes a topic needs (a brick, a dome, an animal) are built from three.js primitives inside `World.ts`, as the
example does with its wedge bricks and its sled dog.

**The detail pass. Do it for every short, after the world works and before the check stills.** A world of bare
boxes and balls looks cheap however good the camera is. Detail costs nothing at render time when it is done this way:

1. **No bare box.** Anything sawn or built is an `rbox`; anything cut, packed or stuffed by hand is a `lump`; a
   round thing shaped by hand gets `rough`. `new THREE.BoxGeometry` is for things nobody looks at.
2. **Three sizes of form on every thing the script names or the camera stops at:** the big shape, the middle forms
   (a rim, a frame, legs, straps, a lid, a handle), and the small ones (nails, a wick, a knot, a fringe, a buckle).
   Take it from `detail.ts` when it is there; build it the same way when it is not. Give it a `name`.
3. **No two alike.** Things that repeat (bricks, planks, logs, sandbags) get three or four tints of one material and
   a little in-and-out or turn each, from `rng(seed)`.
4. **The ground is never empty.** `scatter` a few hundred loose bits that belong there (stones, clods, snow lumps,
   leaves), kept off paths, holes and floors with its `keep` function. People who walk leave `Footprints`.
5. **A camp around the subject:** two or three things that people of that place and time would have left lying
   about (tools, a load, a rack, a pile), standing where no path and no camera move goes through them.
6. **People wear something:** a hat, and at least two of `belt`, `cuffs`, `mitts`, `collar`, `pack`.
7. **Stay cheap.** Repeats go into one `scatter` or one shared material, a far thing gets fewer parts than a near
   one, and nothing gets a light of its own unless the script says it glows.

The example does all seven: tinted hand-cut blocks, a lumpy bench, a fur with a fringe, a stone lamp with oil and a
wick, a framed ice window, a loaded sled, a harpoon, a snow knife, a drying rack, loose snow and the builder's tracks.

**How things appear** (measured on the reference): a hole lengthens from its opening in 0.3 to 1.0 s; a prop pops
in over 0.13 to 0.2 s with a small overshoot (`easeOutBack`) on its word; an outline draws itself in 0.5 to 0.7 s
starting on "This", and is gone about 1 s after the sentence; arrows travel along the path of the air, the smoke
or the force. Nothing made earlier disappears: the world only grows.

**Camera.** One take, never a cut. About one move per sentence, placed on the first word of a "But" or "So" and
finished in 0.8 to 1.2 s; between moves the camera holds with a slight drift. A `CamKey` is `{t, move, pos, look}`:
the camera rests on the previous key until `t - move`, then eases to this one.

**Framing.** Width of the frame at the cut face is 0.41 x the camera's distance, height 0.73 x.
- Story **below** the surface: the surface line sits at about 47% of the height; look at a point below it.
- Story **above** the surface: the surface line sits at about 65%; look at a point 1 m up. Otherwise the top third
  holds the subject and half the frame is empty ground.
- The subject fills at least a third of the frame height in every shot. Captions sit at 52%: keep faces out of that band.

**People.** One rigged model with 46 clips, recoloured per actor. The loops run in place: `travel()` moves the
figure and plays the gait at the right rate. Clips checked so far:

| Clip | What it does | Note |
|---|---|---|
| `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop` | gaits, in place | natural speeds 1.0, 3.4, 6.0 m/s |
| `Idle_Loop`, `Idle_Talking_Loop`, `Interact` | standing | |
| `Crouch_Idle_Loop` | crouching low, hands near the ground | |
| `Fixing_Kneeling` | kneeling, working with the hands | start at 1.0 s into the clip |
| `PickUp_Table` | bends to pick something up | one-shot |
| `Sitting_Idle_Loop`, `Sitting_Talking_Loop` | sits on an invisible seat **0.5 m high, feet on the floor** | the root stays on the floor: put the hips over the edge of the seat. Never lift the figure onto the seat |
| `Jump_Start`, `Jump_Loop`, `Jump_Land` | jump; the loop flails | |
| `Dance_Loop` | the closing dance | |
| `Push_Loop`, `Driving_Loop`, `Swim_*`, `Roll`, `Death01`, others | not checked | look at them on the test sheet first |

**Before using a clip you have not used, look at it:** `node run.mjs actors` (edit the clip list at the top of
`src/ActorTest.tsx`; the picture is `out/actors_00040.jpg`). A clip can face another way or carry its own height.

## 6. Checking: stills, the self-check, full-size frames, a reviewer

In this order, every time:

1. **Check stills across the whole film**, one every 1.5 s at 40% size, tiled on sheets:
   `node run.mjs stills <name> --every 1.5`. It prints the sheets it made (`out/<name>/a_sheet1.jpg` ...).
   Look at every sheet. Fix what is wrong in the world file, not in the picture.
2. **The self-check:** `node run.mjs selfcheck <name>`. It poses the world at every quarter second and prints what
   `World.check()` reports. It takes seconds. It must print "0 problems" before any render.
3. **Stills at the changed beats** at 50% or more: `node run.mjs stills <name> 300,1260 --scale 0.5 --name b`
   (frame numbers: seconds times 60).
4. **Render** (section 8), then **pull three full-size frames of the FINAL file** and look at them:
   `node run.mjs frames <name> 20,47,67` (seconds). Small sheets hide font, face and outline faults.
5. **A fresh reviewer agent** gets one frame per sentence and two questions only: "Does this make physical sense?"
   and "Is anything or anyone passing through something solid?". Fix what it finds.

**Write a check for everything the world could get wrong.** `World.check()` uses these, and gets a new line whenever
a mistake reaches a still:

| Check | Catches |
|---|---|
| `actorInside(name, where, actor, outside)` | a body part through the wall of something it is inside (a dome, a room, a tunnel) |
| `actorNotBuried(name, what, actor, depth)` | legs or hands inside a solid (a bench, a block) |
| `actorOnGround(name, actor, cavities, depth)` | feet under the surface where there is no hole |
| `outlineFits(name, points, box)` | an outline that is off its target |
| `outlineSymmetric(name, points)` | a lopsided outline of a symmetric thing |
| `outlineSmooth(name, points, maxStep)` | an outline that jumps straight across a curve |
| `cavitiesValid(cavities)` | a cavity with its ends swapped (it would be dropped silently) |
| `detailReport(root)` (from `detail.ts`, once at t = 0) | a named thing that is one or two bare shapes with no texture |
| `cameraClear(cam, cavities, depth)` | a camera inside solid ground |

## 7. Sound

All sound except the voice is synthesised (`audio/synth.py`); nothing is a recording or a library track.

- `SOUND` in `story.ts` lists the events next to the cues: `{t, kind, gain, dur, pan, f}`. Kinds: `whoosh` (camera
  moves, not all of them: about one per 7 s), `swish` (an outline draws), `pop` (something pops in), `thud`,
  `crunch`, `scrape` (digging, sawing), `boom`, `gust`, `wind`, `hiss`, `bubbles`, `glass`, `riser`, `chime` (on
  "Congratulations").
- `MUSIC`: give each short its own tempo, four chords, bass notes and lead (`marimba` or `glass`).
- `node run.mjs sound <name>` writes `shorts/<name>/audio/events.json` and mixes it with the voice into
  `shorts/<name>/audio/out/` at -14 LUFS. It prints how many half-seconds something comes within 6 dB of the voice.
  More than about one in fifteen: lower the gains.
- You cannot hear. Say in the report that the mix was measured, not listened to.

## 8. Render

`node run.mjs make <name>` does it all in one go: word times of the voice in `shorts/<name>/voice/`, sound events,
mix, self-check (stops on a problem), render, picture and sound joined, a one-frame-a-second sheet. The result is
`out/<name>/<name>.mp4`.

- It writes everything to `out/<name>/make.log`, prints `STEP 1/7` to `STEP 7/7`, and its last line starts with
  `DONE out/<name>/<name>.mp4` or `FAILED at: <step>`.
- A render takes minutes. Start it, then look in with `node run.mjs status <name>`: the last log lines and
  `STATE: RUNNING`, `FINISHED` or `FAILED`.
- When the log says `STAND-IN VOICE`, tell the user the video is a draft.

1080x1920, 60 fps. A 70 s short is about 4,200 frames: about 3 minutes on a mid-range graphics card. `node run.mjs speed` gives the estimate
for this computer.

## 9. Rules. Every one of these came from a real mistake.

**One set of numbers per thing.** A bench, a cap brick, a window: its sizes are written once as a constant, and the
mesh, the outline around it and the checks all read that constant. An outline typed separately from the thing it
names will be off. Outlines of curved things are generated from the same function as the geometry, sampled every
5 cm, and mirrored point for point when the thing is symmetric.

**Bodies and solids.** Nobody passes through a wall, a bench or the ground. Every enclosure an actor is inside gets
an `actorInside` check, every solid an actor touches gets `actorNotBuried`. Clips carry their own offsets (the
sitting clip seats the hips 0.5 m up): look at a clip on the test sheet before you place it.

**Cavities.** `x0 < x1` and `y0 < y1`, always. A reversed cavity has a negative size and never appears.

**Time.** Beats are word cues. No number of seconds anywhere in the world file except short offsets from a cue.

**The first frame.** The subject is visible and readable at 0.0 s. No flash, no explosion and no fade in the first
half second.

**Light.** The sun shines in through the open cut (it stands on the camera's side), or the inside is half in shadow.
A point light near a figure stays under about 1.2 at 1 m, or the figure turns white. Inside a tunnel flight a small
lamp travels with the camera.

**Tones.** The surface, the cut face and the sky are three clearly different tones. Pale on pale on pale reads as
fog. In the widest shot the haze thins out with the camera's distance, or the frame is all haze.

**Sprites.** Smoke puffs seen end-on along a tunnel add up to a solid wall: thin them to a tenth while the camera
is inside.

**Hats.** A hat or hood leaves the face free and sits above the eyes. Check it on the test sheet.

**The ground has no bump map.** With one, the ground was thrown away in long stripes behind every hole. The cut
face may have one.

**Captions.** One word at a time, Title Case, at 52% of the height, switched on the word's start. The font is loaded
from `public/caption.woff2` before the first frame, so every browser draws the same letters.

**The same browser for stills and render.** The scripts use Remotion's own browser for both. A still made in another
browser can show a font or an outline the render does not have.

**Plain assets.** A member asked for more detailed assets (2 Dec 2026): the first version built props from one or
two bare shapes. Every short now gets the detail pass of section 5, every thing the script names carries a `name`,
and `detailReport(this.root)` in `World.check()` reports any named thing that is still a bare shape. Look at one
close still of each named thing before the render.

**Files.** Write code and long text with the file tools. Do not paste Python or TypeScript through a shell heredoc:
quotes and backslashes get changed on the way and the file breaks.

**Honesty.** Never invent a fact, a number or a result. Say what you did not verify: the sound was not listened to,
the film was checked on stills, a source was thin.

**After every short:** write what went wrong into this section as one short rule, and add a check for it if a
check can catch it.
