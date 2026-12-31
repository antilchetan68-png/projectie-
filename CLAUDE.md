# 3D Explainer Shorts studio

This folder makes vertical 3D "How a [small thing] becomes [a big thing]" shorts: one continuous camera take through
a world that is cut open like a model and keeps growing, rigged people, one-word captions, a drawn outline on every
"This is a ...", the user's own voice-over and synthesised sound and music. three.js inside Remotion. No image
model, no API key.

**Use the 3D Explainer Shorts skill** (`.claude/skills/3d-explainer-shorts/SKILL.md`) for anything about a short: ideas, the
script, the timeline, the world, the checks, sound and the final render. Read `STYLE_GUIDE.md` before the first short.

**Every command is `node run.mjs ...`**, run from this folder (`node run.mjs` alone lists them). The project has its
own Python environment and its own FFmpeg: never call `python`, `npx` or `ffmpeg` directly.

## Where things live
- `src/engine/`: the shared engine. Read the file you use. Do not rewrite it for one short.
- `src/example/`: the template for every new short (`story.ts`, `World.ts`, `Short.tsx`). `node run.mjs new <name>` copies it.
- `shorts/<name>/`: `SCRIPT.md` (script, sources, flags), `voice/` (READ_THIS.txt, the voice, words.json), `audio/` (events and mix).
- `run.mjs`: every command. `scripts/` and `audio/`: the tools behind it. `aiquest/`: tools shared by all AI Quest
  styles (stand-in voice, speech model, retake cleaner, FFmpeg). Do not edit `aiquest/`.
- `out/<name>/`: check stills, sheets, the log of the last `make` and the finished video `out/<name>/<name>.mp4`.

## The voice (four ways, the user chooses)
- A clean recording or a text-to-speech file: `shorts/<name>/voice/voice.mp3` (or .wav, .m4a, .flac).
- A raw recording with retakes: `shorts/<name>/voice/voice_raw.mp3` (or .wav, .m4a, .flac). It is cleaned by itself.
- `node run.mjs voice <name>` times the recording lying there. `node run.mjs voice <name> <file>` copies a file from
  elsewhere into place first (`--raw` for a read with retakes).
- The stand-in voice, for drafts and tests only: `node run.mjs standin <name>`. Its first use downloads 338 MB: say
  so first. A video that carries it is a draft, never one to publish.

## Rules
- The user approves the script before anything is built. Every fact has a source in `SCRIPT.md`; thin sources are flagged.
- Every beat is tied to a spoken word (`story.ts`), never to a number of seconds.
- One take: the camera never cuts, and nothing built earlier disappears.
- One set of numbers per thing: the mesh, the outline around it and its checks read the same constant.
- Nobody passes through a wall, a bench or the ground. `node run.mjs selfcheck <name>` must print "0 problems" before a render.
- `node run.mjs make <name>` renders the final; `node run.mjs status <name>` shows how far it is.
- After a render, look at three full-size frames of the final file (`node run.mjs frames <name> 20,47,67`). Small sheets hide faults.
- All sound except the voice is synthesised in `audio/`. Final: 1080x1920, 60 fps, -14 LUFS.
- Write code with the file tools, never through a shell heredoc.
- Say what was not verified (you cannot hear the mix; the film was checked on stills).
- The reference channel's videos are for studying the format only. Never copy its topics, lines or shots.

## AI Quest Studio

When a prompt says it comes from AI Quest Studio, follow the STUDIO RULES in that prompt: print its markers,
never ask a question in chat (stop with a marker instead), and write the results to the job files it names.
Where those rules and this file differ, the STUDIO RULES win. `studio.json` in this folder describes this style
to the studio; nothing else reads it.

## Lessons

`LESSONS.md` in this folder holds what earlier fixes taught, one short rule per line. If it exists, read it before
you write a script or build a video, and follow it. AI Quest Studio adds a rule to it after every fix; outside the
studio, add one yourself when a fix could come back. It is not part of the zip, so an update never replaces it.
