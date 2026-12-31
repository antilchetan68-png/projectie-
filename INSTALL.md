# Install the 3D Explainer Shorts skill (instructions for Claude)

The user has `3d-explainer-shorts-v1.2.zip` in a folder and asked you to set it up. Do these steps in order. Work only inside this
folder, and run every command from it.

**First: is this an update?** If `.claude/skills/3d-explainer-shorts/SKILL.md` already exists in this folder, the user
has the skill and is installing a newer zip. Then do NOT unpack over the folder (it would wipe their list of shorts,
their topics and the rules they added). Go to "Updating an older project" at the end of this file instead.

1. **Unpack** the zip into this folder, so that `.claude/skills/3d-explainer-shorts/SKILL.md`, `run.mjs` and
   `package.json` sit here.
   - Windows PowerShell: `Expand-Archive -Path 3d-explainer-shorts-v1.2.zip -DestinationPath . -Force`
   - macOS / Linux: `unzip -o 3d-explainer-shorts-v1.2.zip`
2. **Check the computer:** `node run.mjs check`. Show the user the list it prints: what is found, what is missing.
3. **Missing Node.js or Python? Install them yourself.** The project needs Node.js 20.19 or newer and Python 3.10,
   3.11 or 3.12 (3.13 and newer do not work: install 3.12 next to it). Nothing else: FFmpeg comes with the project.
   The user may never have heard of these tools, so do not hand them a command to run.
   - Say which of the two are missing and that they cost nothing, and ask once: "Install these for you?".
   - After a yes, run the command for their system, one tool at a time:
     - Windows: `winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements`,
       `winget install --id Python.Python.3.12 -e --accept-package-agreements --accept-source-agreements`.
       Windows may show its own "allow this app to make changes" window; tell the user to click Yes.
     - macOS: `brew install node`, `brew install python@3.12`.
     - Linux: the same two packages with the system's package manager.
   - If Node.js itself is missing, `run.mjs` cannot run yet: install Node.js first, then run the check.
   - Run `node run.mjs check` again. A tool you just installed can still show as missing because this terminal
     has the old PATH. Then ask the user to close Claude Code, open it again in this folder and type
     `Follow INSTALL.md.` You carry on from this step.
   - Only if the install command itself is not available or fails (no winget, no Homebrew, no rights on a work
     computer): give the user the download page (https://nodejs.org, https://www.python.org/downloads/) and wait
     until they say it is installed.
4. **Ask once more, for the project's own packages.** Say exactly what `setup` will add (the Remotion and three.js
   packages in `node_modules`, a Python environment in `.venv` with the speech-to-text, the stand-in voice, the
   sound tools and FFmpeg, and Remotion's small render browser: about 1.3 GB in total) and ask "Install these?".
   Only after a yes: `node run.mjs setup`. It ends with `SETUP DONE`. Then run `node run.mjs check` once more and
   show the list: every line must say "found" (the two lines marked "optional" are models that download by
   themselves when they are first used).
5. **Ask whether to make the test video.** Everything is installed now. Ask the user one yes-or-no question (use
   your question tool with a Yes and a No button if you have one, otherwise ask in the chat):

   > Everything is installed. Shall I make the test video now? It is the full example short, "How a Pile of Snow
   > Becomes an Igloo": 70 seconds, with voice and sound. It takes about 4 minutes on a mid-range graphics card and shows
   > that everything works on your computer. The first run also downloads the speech model (484 MB).

   - **On yes:** `node run.mjs example`. This is the real thing, not a short clip: it times every word
     of the example's voice, builds the sound, runs the self-check, renders all 4,188 frames at 1080x1920 and
     60 frames a second, and joins picture and sound. It prints `STEP 1/7` to `STEP 7/7` and its last line starts
     with `DONE out/example/example.mp4` or `FAILED at:`. `node run.mjs status example` shows how far it is. When
     it ends, tell the user the file, its length and how long it took, and open it if you can. Then look at three
     full-size frames of it yourself (`node run.mjs frames example 20,47,67`) and say what you saw. The example's
     voice is a computer stand-in: say that too.
   - **If it fails:** run `node run.mjs example --test` (3 seconds, half size, no sound). If that works, the
     rendering is fine and the fault is in the voice or sound step: read the lines above `FAILED at:` in
     `out/example/make.log` and fix it. If it also fails, run it once more, then report the error.
   - **On no:** do not render anything. Say they can ask for it later with "make the test video".
6. **Say how fast this computer is:** `node run.mjs speed` (one to four minutes). One line for the user: a graphics
   card (fast) or software drawing (works, many times slower), and the estimate it prints for a whole video.
7. **Tell the user what to type next:** `Use the 3D Explainer Shorts skill. Pitch me 20 ideas for a short.`

From now on, in this folder: for anything about a short, read `.claude/skills/3d-explainer-shorts/SKILL.md` and
follow it. `CLAUDE.md` in this folder tells future sessions the same.

## Updating an older project (version 1.0 or 1.1)

The folder already holds the user's project and `3d-explainer-shorts-v1.2.zip` lies in it. The update replaces what came in the old
zip, keeps what is theirs, and backs up every file it replaces.

1. **Unpack the new zip into a new folder `_update/` inside the project folder.** Never over the project itself.
   - Windows PowerShell: `Expand-Archive -Path 3d-explainer-shorts-v1.2.zip -DestinationPath _update -Force`
   - macOS / Linux: `unzip -o 3d-explainer-shorts-v1.2.zip -d _update`
2. **Run `node _update/run.mjs update`** from the project folder. It does the file work and then removes `_update/`:
   - Every file that is in the new zip replaces the old one. The old copy goes to `_backup/<today's date>/` first.
   - `TOPICS_ALREADY_DONE.md` is kept as it is (it lists the user's own shorts).
   - `src/index.tsx` is replaced and the lines that register the user's shorts are carried over into the new file.
   - Files that are not in the zip are never touched: the user's shorts in `src/<name>/` and `shorts/<name>/`,
     their recordings, everything in `out/`.
   - Read what it prints. Under `TO MERGE` it lists what is left for you.
3. **Do the merges it lists.**
   - `SKILL.md`: add the rules it printed to section 9 of the new `.claude/skills/3d-explainer-shorts/SKILL.md`.
     Then read the old file in `_backup/<date>/.claude/skills/3d-explainer-shorts/SKILL.md` once more for anything
     else the user had written into it (their field, their look) and carry that over too. Show the user the list
     of what you carried over.
   - `src/ActorTest.tsx`: only the list of clips at the top is the user's. Put their list into the new file.
   - Ask once whether anything in `src/engine/` was changed for their shorts (a new prop, a new look). If yes,
     compare the backup with the new file and bring that change into the new file.
4. **Install the new packages:** say that the packages changed (the stand-in voice and the project's own FFmpeg are
   new) and that this installs again, then `node run.mjs setup`. It ends with `SETUP DONE`.
5. **Check:** `node run.mjs check`: every line must say "found". Then `node run.mjs typecheck`, and
   `node run.mjs selfcheck <name>` for each of the user's shorts. Report the results.
6. **Their recordings:** from this version on, a short's voice lives in `shorts/<name>/voice/`. For each short they
   want to render again: `node run.mjs voice <name> <their recording file>` puts the recording there and times it.
7. Tell them what is new (README, "What's new") and that the old files are in `_backup/`.
