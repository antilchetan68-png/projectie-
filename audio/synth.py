"""Every sound of a short except the voice: effects and the music bed, synthesised here.
Nothing is a recording or a library track, so the result is yours to publish. Imported by mix.py."""
import numpy as np
from scipy import signal

SR = 48000
rs = np.random.RandomState(7)

def noise(dur): return rs.randn(int(dur * SR))
def bp(x, lo, hi): b, a = signal.butter(2, [lo / (SR / 2), hi / (SR / 2)], "band"); return signal.lfilter(b, a, x)
def lp(x, f): b, a = signal.butter(2, f / (SR / 2)); return signal.lfilter(b, a, x)
def hp(x, f): b, a = signal.butter(2, f / (SR / 2), "high"); return signal.lfilter(b, a, x)
def nrm(x, peak=0.5): return (x / (np.abs(x).max() + 1e-9) * peak).astype(np.float32)
def env(nn, a=0.01, r=0.2):
    e = np.ones(nn); na, nr = int(a * SR), int(r * SR)
    e[:na] = np.linspace(0, 1, na); e[-nr:] = np.linspace(1, 0, nr) ** 1.5; return e

# ---------- effects
def boom(size=1.0):
    d = 1.4; t = np.arange(int(d * SR)) / SR
    sub = np.sin(2 * np.pi * (70 * np.exp(-t * 5) + 34) * t) * np.exp(-t * 3.2)
    crack = lp(noise(d), 900) * np.exp(-t * 6) * 1.6 + lp(noise(d), 180) * np.exp(-t * 2.2) * 2.2
    return nrm(sub * 1.2 + crack, 0.7 * size)

def thud(f=62, d=0.32):
    t = np.arange(int(d * SR)) / SR
    return nrm(np.sin(2 * np.pi * (f * 1.6 * np.exp(-t * 30) + f) * t) * np.exp(-t * 13) + lp(noise(d), 300) * np.exp(-t * 40) * 0.6, 0.6)

def scrape(d):
    x = bp(noise(d), 500, 2600); t = np.arange(len(x)) / SR
    grit = 0.55 + 0.45 * np.clip(np.sin(2 * np.pi * 7.5 * t) + lp(noise(d), 30)[: len(x)] * 6, 0, 1)
    return nrm(x * grit * env(len(x), 0.08, 0.25), 0.28)

def hiss(d):
    x = hp(noise(d), 3500); return nrm(x * env(len(x), 0.25, 0.5), 0.16)

def wind(d):
    x = bp(noise(d), 180, 900); t = np.arange(len(x)) / SR
    return nrm(x * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * t)) * env(len(x), 0.5, 0.6), 0.3)

def bubbles(d):
    out = np.zeros(int(d * SR))
    for _ in range(int(d * 16)):
        t0 = rs.rand() * (d - 0.09); f = 380 + rs.rand() * 700; tt = np.arange(int(0.08 * SR)) / SR
        b = np.sin(2 * np.pi * (f + f * 2.4 * tt) * tt) * np.exp(-tt * 45); i = int(t0 * SR); out[i:i + len(b)] += b * (0.4 + rs.rand() * 0.6)
    return nrm(out * env(len(out), 0.05, 0.2), 0.3)

def _sweep(d, f0, f1, f2, q=1.2):
    """noise through a band-pass whose centre glides f0 -> f1 -> f2"""
    x = noise(d); nn = len(x); out = np.zeros(nn); hop = 256; zi = None
    for i in range(0, nn, hop):
        u = i / nn
        fc = f0 + (f1 - f0) * (u / 0.5) if u < 0.5 else f1 + (f2 - f1) * ((u - 0.5) / 0.5)
        lo, hi = max(40.0, fc / (1 + q)), min(SR / 2 - 200.0, fc * (1 + q))
        b, a = signal.butter(2, [lo / (SR / 2), hi / (SR / 2)], "band")
        if zi is None: zi = np.zeros(max(len(a), len(b)) - 1)
        out[i:i + hop], zi = signal.lfilter(b, a, x[i:i + hop], zi=zi)
    return out

def whoosh(d=0.5, bright=1.0):
    """stereo: sweeps left to right"""
    x = _sweep(d, 260, 2200 * bright, 520); t = np.linspace(0, 1, len(x))
    e = np.sin(np.pi * t) ** 1.6
    st = np.stack([x * e * (1 - 0.6 * t), x * e * (0.4 + 0.6 * t)], 1)
    return (st / (np.abs(st).max() + 1e-9) * 0.5).astype(np.float32)

def swish(d=0.26):
    x = _sweep(d, 1800, 5200, 7000, 0.6); t = np.linspace(0, 1, len(x)); return nrm(x * np.sin(np.pi * t) ** 2, 0.35)

def pop(f=620):
    d = 0.09; t = np.arange(int(d * SR)) / SR
    return nrm(np.sin(2 * np.pi * (f + f * 0.9 * np.exp(-t * 60)) * t) * np.exp(-t * 55), 0.5)

def _bell(f, d=1.1):
    t = np.arange(int(d * SR)) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 4.5) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 9) + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 16)
    return x * np.minimum(1, t / 0.004)

def chime():
    """closing chime: three rising notes and a soft chord"""
    notes = [(0.00, 783.99), (0.11, 987.77), (0.22, 1174.66), (0.36, 1567.98), (0.36, 1174.66), (0.36, 987.77)]
    out = np.zeros(int(1.9 * SR))
    for t0, f in notes:
        b = _bell(f, 1.4); i = int(t0 * SR); out[i:i + len(b)] += b * (0.6 if t0 >= 0.36 else 1.0)
    return nrm(out, 0.5)

def riser(d=0.35):
    t = np.arange(int(d * SR)) / SR; f = 300 * 2 ** (t / d * 1.5)
    return nrm(np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / d) ** 2 * 0.6 + hp(noise(d), 4000)[: len(t)] * (t / d) ** 3 * 0.25, 0.3)

# ---------- the music bed: marimba pattern, soft bass, pad and shaker at 96 bpm in D minor
def _mtof(m): return 440.0 * 2 ** ((m - 69) / 12)

def _marimba(f, d=0.5):
    t = np.arange(int(d * SR)) / SR
    return (np.sin(2 * np.pi * f * t) * np.exp(-t * 9) + 0.3 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 30) + 0.12 * np.sin(2 * np.pi * f * 10 * t) * np.exp(-t * 60)) * np.minimum(1, t / 0.002)

def music_bed(total):
    bpm = 96; beat = 60 / bpm; bar = 4 * beat
    out = np.zeros((int((total + 3) * SR), 2))
    def add(x, t0, g=1.0, pan=0.0):
        i = int(t0 * SR); x = x[: max(0, len(out) - i)]
        out[i:i + len(x), 0] += x * g * (1 - max(0, pan)); out[i:i + len(x), 1] += x * g * (1 + min(0, pan))
    chords = [[62, 65, 69, 72], [58, 62, 65, 70], [60, 65, 69, 72], [60, 64, 67, 72]]     # Dm, Bb, F, C
    roots = [38, 34, 41, 36]
    pats = [[0, 2, 1, 3, 2, 1, 0, 2], [0, 1, 2, 3, 1, 2, 3, 2], [3, 2, 1, 0, 2, 1, 3, 1]]
    shaker = hp(noise(0.05), 6000) * np.exp(-np.arange(int(0.05 * SR)) / SR * 70)
    for b in range(int(total / bar) + 2):
        ch = chords[b % 4]; t0 = b * bar; phrase = (b // 4) % 3
        for k, idx in enumerate(pats[phrase]):                              # marimba in eighth notes, light swing
            add(_marimba(_mtof(ch[idx] + 12)), t0 + k * beat / 2 + (0.018 if k % 2 else 0.0), 0.5 if k % 2 else 0.72, 0.25 if k % 2 else -0.2)
        if b >= 2:                                                          # bass on beats 1 and 3
            for k in (0, 2):
                t = np.arange(int(beat * 1.6 * SR)) / SR; f = _mtof(roots[b % 4])
                add((np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)) * np.exp(-t * 2.2) * np.minimum(1, t / 0.01), t0 + k * beat, 0.55)
        if b >= 4:                                                          # pad: the chord, very soft
            t = np.arange(int(bar * SR)) / SR; e = np.minimum(1, t / 0.6) * np.minimum(1, (bar - t) / 0.6)
            add(sum(np.sin(2 * np.pi * _mtof(n) * t + i) for i, n in enumerate(ch)) / 4 * e, t0, 0.22)
        if b >= 4 and phrase != 2:                                          # shaker on sixteenths
            for k in range(16): add(shaker, t0 + k * beat / 4, 0.10 if k % 4 else 0.18, 0.4)
    out = out[: int(total * SR)]
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)

# ---------- wind, snow, glass, and a music bed with its own tempo, chords and lead per short
def gust(d):
    """wind over open ground: low noise that swells and fades unevenly"""
    x = bp(noise(d), 120, 700) + 0.5 * bp(noise(d), 700, 2400); t = np.arange(len(x)) / SR
    swell = 0.45 + 0.35 * np.sin(2 * np.pi * 0.31 * t + 1.0) + 0.2 * np.sin(2 * np.pi * 0.83 * t)
    return nrm(x * np.clip(swell, 0.05, None) * env(len(x), min(0.6, d / 3), min(0.8, d / 3)), 0.3)

def crunch():
    """one footstep or one block set down in snow"""
    d = 0.16; x = bp(noise(d), 900, 5200); t = np.arange(len(x)) / SR
    grains = np.clip(lp(noise(d), 180)[: len(x)] * 9, 0, 1)
    return nrm(x * grains * np.exp(-t * 26) + lp(noise(d), 260)[: len(x)] * np.exp(-t * 40) * 0.5, 0.4)

def glass():
    """a small glassy ping (ice)"""
    d = 0.9; t = np.arange(int(d * SR)) / SR
    x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) * a for f, k, a in [(2093, 7, 1.0), (3136, 10, 0.5), (4186, 14, 0.3), (5274, 20, 0.15)])
    return nrm(x * np.minimum(1, t / 0.002), 0.35)

def _glass_pluck(f, d=0.7):
    t = np.arange(int(d * SR)) / SR
    return (np.sin(2 * np.pi * f * t) * np.exp(-t * 6) + 0.4 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 11) + 0.18 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t * 18)) * np.minimum(1, t / 0.003)

def music_bed2(total, bpm=96, chords=None, roots=None, timbre="marimba"):
    chords = chords or [[62, 65, 69, 72], [58, 62, 65, 70], [60, 65, 69, 72], [60, 64, 67, 72]]
    roots = roots or [38, 34, 41, 36]
    lead = _glass_pluck if timbre == "glass" else _marimba
    beat = 60 / bpm; bar = 4 * beat
    out = np.zeros((int((total + 3) * SR), 2))
    def add(x, t0, g=1.0, pan=0.0):
        i = int(t0 * SR); x = x[: max(0, len(out) - i)]
        out[i:i + len(x), 0] += x * g * (1 - max(0, pan)); out[i:i + len(x), 1] += x * g * (1 + min(0, pan))
    if timbre == "glass": pats = [[0, 2, 3, 2, 1, 2, 3, 1], [3, 1, 2, 0, 3, 2, 1, 2], [0, 3, 2, 1, 0, 2, 3, 2]]
    else: pats = [[0, 2, 1, 3, 2, 1, 0, 2], [0, 1, 2, 3, 1, 2, 3, 2], [3, 2, 1, 0, 2, 1, 3, 1]]
    shaker = hp(noise(0.05), 6000) * np.exp(-np.arange(int(0.05 * SR)) / SR * 70)
    for b in range(int(total / bar) + 2):
        ch = chords[b % 4]; t0 = b * bar; phrase = (b // 4) % 3
        for k, idx in enumerate(pats[phrase]):
            add(lead(_mtof(ch[idx] + 12)), t0 + k * beat / 2 + (0.018 if k % 2 else 0.0), 0.5 if k % 2 else 0.72, 0.25 if k % 2 else -0.2)
        if b >= 2:
            for k in (0, 2):
                t = np.arange(int(beat * 1.6 * SR)) / SR; f = _mtof(roots[b % 4])
                add((np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)) * np.exp(-t * 2.2) * np.minimum(1, t / 0.01), t0 + k * beat, 0.55)
        if b >= 4:
            t = np.arange(int(bar * SR)) / SR; e = np.minimum(1, t / 0.6) * np.minimum(1, (bar - t) / 0.6)
            add(sum(np.sin(2 * np.pi * _mtof(n) * t + i) for i, n in enumerate(ch)) / 4 * e, t0, 0.24)
        if b >= 4 and phrase != 2 and timbre != "glass":
            for k in range(16): add(shaker, t0 + k * beat / 4, 0.10 if k % 4 else 0.18, 0.4)
    out = out[: int(total * SR)]
    return (out / (np.abs(out).max() + 1e-9) * 0.5).astype(np.float32)
