"""Sound for any cutaway Short from its story's event list: voice + synthesised effects + a synthesised music bed, at -14 LUFS.

  node run.mjs sound <short>      does both steps. Directly:
  node scripts/sound.mjs <short>                       -> shorts/<short>/audio/events.json
  node run.mjs py audio/mix.py <voice file> <events.json> <out_dir>

Each event is {t, kind, gain (dB), dur, pan, f}. Kinds: whoosh swish pop thud scrape boom gust wind hiss bubbles crunch
glass riser chime. Nothing is a recording or a library track."""
import sys, os, json, re, subprocess
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import synth
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from aiquest.ffmpeg import need
from synth import SR

voice_path, events_path, out_dir = sys.argv[1:4]
os.makedirs(out_dir, exist_ok=True)
E = json.load(open(events_path))
TOTAL = E["total"]; n = int(TOTAL * SR)
db = lambda x: 10 ** (x / 20)

def load(path):
    tmp = os.path.join(out_dir, "_dec.wav")
    subprocess.run([need(), "-v", "error", "-y", "-i", path, "-ar", str(SR), "-ac", "2", tmp], check=True)
    a, _ = sf.read(tmp, dtype="float32"); os.remove(tmp); return a

def lufs(a):
    tmp = os.path.join(out_dir, "_l.wav"); sf.write(tmp, a, SR)
    r = subprocess.run([need(), "-hide_banner", "-nostats", "-i", tmp, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    os.remove(tmp)
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r.stderr)[-1])

def make(ev):
    k, d, f = ev["kind"], ev.get("dur"), ev.get("f")
    if k == "whoosh": return synth.whoosh(d or 0.5)
    if k == "swish": return synth.swish(d or 0.26)
    if k == "pop": return synth.pop(f or 620)
    if k == "thud": return synth.thud(f or 62, d or 0.32)
    if k == "scrape": return synth.scrape(d or 1.0)
    if k == "boom": return synth.boom(1.0)
    if k == "gust": return synth.gust(d or 2.0)
    if k == "wind": return synth.wind(d or 2.0)
    if k == "hiss": return synth.hiss(d or 1.0)
    if k == "bubbles": return synth.bubbles(d or 0.9)
    if k == "crunch": return synth.crunch()
    if k == "glass": return synth.glass()
    if k == "riser": return synth.riser(d or 0.35)
    if k == "chime": return synth.chime()
    raise SystemExit("unknown sound kind: " + k)

fx = np.zeros((n, 2), np.float32); counts = {}
for ev in E["sound"]:
    a = make(ev); counts[ev["kind"]] = counts.get(ev["kind"], 0) + 1
    if a.ndim == 1: a = np.stack([a, a], 1)
    i = int(max(0, ev["t"]) * SR); a = a[: max(0, n - i)]
    g = db(ev.get("gain", -12)); pan = ev.get("pan", 0.0)
    fx[i:i + len(a), 0] += a[:, 0] * g * min(1, 1 - pan); fx[i:i + len(a), 1] += a[:, 1] * g * min(1, 1 + pan)

voice = load(voice_path)
v = np.zeros((n, 2), np.float32); v[: min(n, len(voice))] = voice[:n]
vI, _ = lufs(v); v *= db(-16.0 - vI)
M = E.get("music", {})
m = synth.music_bed2(TOTAL, M.get("bpm", 96), M.get("chords"), M.get("roots"), M.get("timbre", "marimba"))
if len(m) < n: m = np.vstack([m, np.zeros((n - len(m), 2), np.float32)])
m = m[:n].copy(); mI, _ = lufs(m)
m *= db(-16.0 + M.get("under", -20) - mI)
frame = int(0.05 * SR); nf = n - n % frame
e = np.sqrt((v[:nf, 0] ** 2).reshape(-1, frame).mean(1)); quiet = e < db(-45)
gain = np.zeros(len(quiet)); run = 0
for i, qq in enumerate(quiet):
    run = run + 1 if qq else 0
    if run >= 8: gain[i - run + 1: i + 1] = M.get("lift", 6)
gain = np.convolve(gain, np.ones(6) / 6, "same")
m *= db(np.interp(np.arange(n), np.arange(len(gain)) * frame, gain))[:, None]
fade = np.ones(n); fi, fo = int(0.6 * SR), int(1.0 * SR); fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
m *= fade[:, None]; fx *= fade[:, None]
mix = v + fx + m
I, _ = lufs(mix); mix *= db(-14.0 - I); mix = np.tanh(mix / 0.9) * 0.9
I2, P2 = lufs(mix)
for name, a in [("mix", mix), ("stem_voice", v), ("stem_sfx", fx), ("stem_music", m)]:
    sf.write(os.path.join(out_dir, name + ".wav"), a, SR)
fI, _ = lufs(fx); mI2, _ = lufs(m)
# how often something other than the voice gets close to it
w = int(0.5 * SR)
rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
close = [round(i * 0.5, 1) for i in range(n // w)
         if rms(v[i * w:(i + 1) * w]) > -40 and max(rms(fx[i * w:(i + 1) * w]), rms(m[i * w:(i + 1) * w])) - rms(v[i * w:(i + 1) * w]) > -6]
log = (f"total {TOTAL:.2f}s | mix {I2:.1f} LUFS, peak {P2:.1f} dBFS | sfx stem {fI:.1f} LUFS | music stem {mI2:.1f} LUFS | "
       f"music {M.get('bpm', 96)} bpm {M.get('timbre', 'marimba')} | events {counts} | half-seconds within 6 dB of the voice: {len(close)} of {n // w} {close}")
open(os.path.join(out_dir, "mix_log.txt"), "w").write(log + "\n"); print(log)
