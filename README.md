# 3D Explainer Shorts, made by Claude

Give Claude Code this folder and it makes vertical "How a [small thing] becomes [a big thing]" shorts: one
continuous camera take through a 3D world that is cut open like a model and keeps growing. Holes dig themselves,
walls rise brick by brick, people walk, kneel, sit and dance, every word gets its caption, and every "This is a ..."
gets a line drawn around the thing. You pick the idea and record the voice. Claude does the rest.

**Claude, if you were asked to set this up or install it: open `INSTALL.md` and follow it step by step.**

The zip contains the skill, the whole project and one finished short as a working example
("How a Pile of Snow Becomes an Igloo") with a computer voice as a stand-in.

## What you need

| | |
|---|---|
| **Claude Code** | Runs on a paid Claude plan. |
| **Node.js 20.19 or newer, Python 3.10 to 3.12** | You do not have to install them yourself: Claude checks which are missing and installs them, after it asks. No FFmpeg install is needed: the project brings its own. |
| **A graphics card helps** | The short is drawn in 3D. Without one it still works, but about 14 times slower on the test computer: about 45 minutes for the example instead of 4, by the speed check. |
| **Your voice** | A phone recording is fine, also one with retakes. Text-to-speech works too. A built-in stand-in voice makes drafts. |
| **Disk space** | About 1.3 GB for the tools and about 0.5 GB more for the render cache once videos are made, plus about 500 MB the first time a voice is timed (the speech model) and about 340 MB the first time the stand-in voice is used. |

No API key and no image generator: the world, the textures, the sound effects and the music are all made in code.

Made and tested on Windows. On a Mac it needs macOS 14 or newer (Apple Silicon) or macOS 13 or newer (Intel); not
tested there. Linux is not tested either.

## Install (3 steps)

1. Make a new, empty folder and put `3d-explainer-shorts-v1.2.zip` in it.
2. Open Claude Code in that folder.
3. Type the first prompt below.

## The three prompts

That is all you type. The skill already knows the rest.

**1. Set it up**
```
Set up the skill from the zip in this folder.
```
Claude unpacks the zip and follows the install guide inside it (`INSTALL.md`). It lists what is on your computer and what is missing and installs what is missing after you say yes.
Then it asks whether to make the test video. Say yes: it builds the full example short (the igloo, 70 seconds,
with voice and sound) in about 4 minutes on a computer with a mid-range graphics card, so you see that everything works on your computer before you start.

**2. Idea and script**
```
Use the 3D Explainer Shorts skill. Pitch me 20 ideas for a short.
```
Answer with the number you like. Claude researches it, writes the script with a source for every fact, flags
anything doubtful, and stops. Record the script it gives you (quick and clear, no long pauses) and put the file in
the folder.

**3. Make the short**
```
My recording is voice.mp3. Make the short.
```
The voice can be any of four things. Tell Claude which one you have:

- **A clean recording** of the script (mp3, wav, m4a or flac).
- **A raw recording with retakes.** Read straight through, repeat a line when you slip, and do not edit anything.
  Say "my raw recording is ...": the best take of every line is kept and the rest is cut out.
- **A text-to-speech file** of the script.
- **The stand-in voice**, for a draft: "use the stand-in voice". It is a computer voice for tests only, so record
  your own before you publish. Its first use downloads 338 MB.

Claude now runs the whole chain without asking you anything: the time of every word, the timeline, the 3D world,
check pictures, its own error checks, the sound, the render and a last look at the result. Your short is in
`out/<name>/<name>.mp4`, 1080x1920 at 60 frames a second, ready to upload.

**If something looks wrong afterwards**, say it in plain words. That one thing is fixed and a check is added so it
cannot come back.
```
At 0:32 the man sitting on the bench sticks through the wall.
```

## Make it yours (three more prompts)

**Your corner**
```
From now on every idea comes from one field: <yours>.
Write that into the skill, and add what I have already made to the list of topics done.
```

**Your look**
```
Give my shorts their own look: <colours, time of day, weather>.
Show me three test pictures of the example in that look before you change anything else.
```

**One improvement per short**
```
Write what we fixed today into the skill as one short rule,
and add a check for it if a check can catch it.
```

## What is in the zip

```
.claude/skills/3d-explainer-shorts/SKILL.md   the skill: every stage, every command, every rule
CLAUDE.md, INSTALL.md                   what Claude reads when it opens the folder
STYLE_GUIDE.md                          the format, measured frame by frame from a reference short
src/engine/                             the 3D engine: cut-open ground, people, props, the detail kit, camera, captions, checks
src/example/                            the example short: its timeline (story.ts) and its world (World.ts)
shorts/example/                         the example's script with sources and its stand-in voice
audio/                                  the sound: every effect and the music are synthesised here
run.mjs                                 every command: node run.mjs check, setup, speed, example, new, standin, voice, make, status ...
scripts/                                the tools behind it: word timing, check pictures, self-check, sound, speed check
aiquest/                                tools shared by all AI Quest styles: stand-in voice, speech model, retake cleaner, FFmpeg
public/                                 the rigged person (one file) and the caption font
studio.json, studio/                    what AI Quest Studio reads about this style; nothing else uses them
```

## What's new

Version 1.2 (3 December 2026)

- **1.2 (3 Dec 2026): one command file, a stand-in voice, raw recordings, no FFmpeg install.** Everything runs
  through `node run.mjs ...` now. The same stand-in voice as in every AI Quest style makes a draft before you
  record. A raw recording with retakes is cleaned up by itself. FFmpeg no longer has to be installed. `make` writes
  a log you can follow, and the speed check estimates the render time for your computer. The style works with
  AI Quest Studio. The pictures are the same as in 1.1. To update: put the new zip in your project folder and type
  the setup prompt again; your shorts, your topics and your rules are kept.
- **1.1 (2 Dec 2026): more detailed assets.** A detail kit (`src/engine/detail.ts`): soft and rounded shapes instead of
  bare boxes, loose bits on the ground, footprints, thirteen props built from several parts each, and belts, cuffs,
  mittens and collars for the people. The skill now does a detail pass on every short and a check reports any named
  thing that is still a bare shape. The igloo example shows all of it. It renders as fast as before.
  Shorts made with 1.0 keep working; ask Claude "do the detail pass on <name>" to bring one up to date.
- 1.0: first release.

## Fair use of this

- The format is modelled on the "You Made It" channel's shorts. This project is not connected to that channel and
  contains none of its footage, pictures or sound. Do not copy its topics, lines or shots (`TOPICS_ALREADY_DONE.md`
  lists its topics so Claude avoids them).
- The example is there to study, render and take apart. Make your own topics for your own channel.
- The person is the mannequin from Quaternius' "Universal Animation Library" (CC0, public domain). The caption font
  is Fredoka Bold (SIL Open Font License). Both licences are in `public/`.
- All sound effects and the music are generated by the code in `audio/`. They are yours to publish.

## If something breaks

- **"python" opens the Microsoft Store (Windows):** install Python 3.12 (`winget install Python.Python.3.12`) and tell Claude.
- **You have Python 3.13 or newer only:** the project needs 3.10, 3.11 or 3.12. Claude installs 3.12 next to it.
- **The test video fails on the first try:** tell Claude "make the test video" again; the first run downloads the speech model.
- **Rendering is very slow:** ask Claude "run the speed check". If the answer is software drawing, the computer has
  no usable graphics card for the browser. It still works, but a short then takes about 45 minutes instead of about 4.
- **A line of your raw recording is reported missing:** record that line again at the end of the same file, or
  give Claude a clean recording.
- **Something passes through a wall, floats or is in the wrong place:** tell Claude where and when. It fixes it and
  adds a check.
