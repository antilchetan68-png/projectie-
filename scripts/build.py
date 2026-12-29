"""Kept so that notes written for versions 1.0 and 1.1 keep working. The whole chain is one command now:

  node run.mjs make <short>

It takes the voice lying in shorts/<short>/voice/ (voice.mp3, voice_raw.mp3 or the stand-in), writes its log to
out/<short>/make.log and ends with a line starting DONE or FAILED at:.

The old form still works and does the same:  <project python> scripts/build.py <short> [voice file]
(the voice file is copied to shorts/<short>/voice/ first)."""
import os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if len(sys.argv) < 2:
    raise SystemExit("usage: node run.mjs make <short>")
cmd = [os.environ.get("AIQUEST_NODE") or "node", os.path.join(ROOT, "run.mjs"), "make", sys.argv[1]]
if len(sys.argv) > 2:
    cmd += ["--voice", os.path.abspath(sys.argv[2])]
print("(scripts/build.py is now: node run.mjs make " + sys.argv[1] + ")", flush=True)
sys.exit(subprocess.run(cmd, cwd=ROOT).returncode)
