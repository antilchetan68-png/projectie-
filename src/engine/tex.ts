// Procedural textures drawn on canvases: no image files, no downloads. Everything is seeded, so every render is identical.
import * as THREE from "three";

export const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const canvas = (w: number, h = w) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")!] as const;
};
const rgb = (r: number, g: number, b: number, a = 1) => `rgba(${Math.max(0, Math.min(255, r)) | 0},${Math.max(0, Math.min(255, g)) | 0},${Math.max(0, Math.min(255, b)) | 0},${a})`;

/** draw something at (x,y) and at its wrapped copies so the texture tiles */
const wrap = (size: number, x: number, y: number, rad: number, draw: (x: number, y: number) => void) => {
  for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
    const X = x + dx, Y = y + dy;
    if (X > -rad && X < size + rad && Y > -rad && Y < size + rad) draw(X, Y);
  }
};

const finish = (c: HTMLCanvasElement, repeat = true, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
};

/** red clay: grain at three sizes, small stones with a lit top and a shadowed underside. Returns colour map + bump map. */
export const soilTex = (seed = 1, base: [number, number, number] = [172, 78, 50]) => {
  const S = 1024, r = rng(seed);
  const [c, g] = canvas(S); const [cb, gb] = canvas(S);
  g.fillStyle = rgb(...base); g.fillRect(0, 0, S, S);
  gb.fillStyle = "#808080"; gb.fillRect(0, 0, S, S);
  for (let i = 0; i < 110; i++) {                                   // soft mottling
    const x = r() * S, y = r() * S, rad = 50 + r() * 150, dark = r() < 0.5;
    wrap(S, x, y, rad, (X, Y) => {
      const gr = g.createRadialGradient(X, Y, 0, X, Y, rad);
      gr.addColorStop(0, dark ? rgb(base[0] * 0.7, base[1] * 0.68, base[2] * 0.68, 0.2) : rgb(base[0] * 1.16, base[1] * 1.18, base[2] * 1.12, 0.18));
      gr.addColorStop(1, rgb(base[0], base[1], base[2], 0));
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, rad, 0, 7); g.fill();
    });
  }
  for (let i = 0; i < 90000; i++) {                                 // grain: most of the texture is this
    const x = r() * S, y = r() * S, k = 0.62 + r() * 0.7, s = r() < 0.8 ? 1 : 2;
    g.fillStyle = rgb(base[0] * k, base[1] * k, base[2] * k, 0.55); g.fillRect(x, y, s, s);
    if (i % 3 === 0) { gb.fillStyle = k > 1 ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.3)"; gb.fillRect(x, y, s + 1, s + 1); }
  }
  for (let i = 0; i < 3400; i++) {                                  // small stones
    const x = r() * S, y = r() * S, rad = 0.9 + r() * r() * r() * 7, k = 1.0 + r() * 0.42, tan = r() < 0.35;
    wrap(S, x, y, rad + 3, (X, Y) => {
      g.fillStyle = rgb(base[0] * 0.42, base[1] * 0.38, base[2] * 0.38, 0.6);
      g.beginPath(); g.ellipse(X + rad * 0.2, Y + rad * 0.45, rad, rad * 0.8, 0, 0, 7); g.fill();
      g.fillStyle = tan ? rgb(base[0] * k * 1.05, base[1] * k * 1.45, base[2] * k * 1.5, 0.95) : rgb(base[0] * k, base[1] * k * 1.1, base[2] * k * 1.05, 0.95);
      g.beginPath(); g.ellipse(X, Y, rad, rad * 0.8, 0, 0, 7); g.fill();
      const gr = gb.createRadialGradient(X, Y, 0, X, Y, rad + 1);
      gr.addColorStop(0, "rgba(255,255,255,0.95)"); gr.addColorStop(1, "rgba(128,128,128,0)");
      gb.fillStyle = gr; gb.beginPath(); gb.arc(X, Y, rad + 1, 0, 7); gb.fill();
    });
  }
  for (let i = 0; i < 260; i++) {                                   // little pits
    const x = r() * S, y = r() * S, rad = 2 + r() * 5;
    wrap(S, x, y, rad, (X, Y) => {
      const gr = gb.createRadialGradient(X, Y, 0, X, Y, rad); gr.addColorStop(0, "rgba(0,0,0,0.7)"); gr.addColorStop(1, "rgba(128,128,128,0)");
      gb.fillStyle = gr; gb.beginPath(); gb.arc(X, Y, rad, 0, 7); gb.fill();
      g.fillStyle = rgb(base[0] * 0.6, base[1] * 0.55, base[2] * 0.55, 0.35); g.beginPath(); g.arc(X, Y, rad * 0.8, 0, 7); g.fill();
    });
  }
  return { map: finish(c), bump: finish(cb, true, false) };
};

/** dry jungle floor: tan and olive patches, grain, tyre-tread tracks, twigs, leaf litter. Returns colour map + bump map. */
export const groundTex2 = (seed = 2) => {
  const S = 1024, r = rng(seed);
  const [c, g] = canvas(S); const [cb, gb] = canvas(S);
  const B: [number, number, number] = [138, 124, 86];
  g.fillStyle = rgb(...B); g.fillRect(0, 0, S, S);
  gb.fillStyle = "#808080"; gb.fillRect(0, 0, S, S);
  const pal: [number, number, number][] = [[104, 110, 62], [164, 146, 104], [122, 112, 72], [92, 100, 56], [150, 130, 90], [118, 100, 70]];
  for (let i = 0; i < 300; i++) {
    const x = r() * S, y = r() * S, rad = 26 + r() * 120, p = pal[(r() * pal.length) | 0];
    wrap(S, x, y, rad, (X, Y) => {
      const gr = g.createRadialGradient(X, Y, 0, X, Y, rad);
      gr.addColorStop(0, rgb(p[0], p[1], p[2], 0.36)); gr.addColorStop(1, rgb(p[0], p[1], p[2], 0));
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, rad, 0, 7); g.fill();
    });
  }
  for (let i = 0; i < 70000; i++) {
    const k = 0.66 + r() * 0.66, x = r() * S, y = r() * S;
    g.fillStyle = rgb(B[0] * k, B[1] * k, B[2] * k, 0.5); g.fillRect(x, y, 1 + (r() < 0.2 ? 1 : 0), 1);
    if (i % 4 === 0) { gb.fillStyle = k > 1 ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.28)"; gb.fillRect(x, y, 2, 2); }
  }
  // tyre-tread tracks: two bands of chevrons along a gently curving path
  g.lineCap = "round"; gb.lineCap = "round";
  for (let tr = 0; tr < 2; tr++) {
    const y0 = S * (0.22 + 0.5 * tr + r() * 0.1), amp = 40 + r() * 50, ph = r() * 6;
    for (const off of [-34, 34]) for (let x = 0; x < S; x += 15) {
      const y = y0 + off + Math.sin((x / S) * Math.PI * 2 + ph) * amp, slope = Math.cos((x / S) * Math.PI * 2 + ph) * amp * ((Math.PI * 2) / S);
      const a = Math.atan(slope);
      wrap(S, x, y, 20, (X, Y) => {
        for (const sgn of [-1, 1]) {
          g.strokeStyle = rgb(92, 80, 54, 0.42); g.lineWidth = 4;
          g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a + sgn * 1.0) * 14, Y + Math.sin(a + sgn * 1.0) * 14); g.stroke();
          gb.strokeStyle = "rgba(0,0,0,0.5)"; gb.lineWidth = 4;
          gb.beginPath(); gb.moveTo(X, Y); gb.lineTo(X + Math.cos(a + sgn * 1.0) * 14, Y + Math.sin(a + sgn * 1.0) * 14); gb.stroke();
        }
      });
    }
  }
  for (let i = 0; i < 900; i++) {                                    // twigs and dry grass
    const x = r() * S, y = r() * S, a = r() * 7, l = 6 + r() * 30, light = r() < 0.6;
    g.strokeStyle = light ? rgb(190, 168, 116, 0.6) : rgb(72, 60, 38, 0.55); g.lineWidth = 1 + r() * 1.4;
    wrap(S, x, y, l, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); g.stroke(); });
  }
  for (let i = 0; i < 1500; i++) {                                   // fallen leaves and small stones
    const x = r() * S, y = r() * S, a = r() * 7, k = r();
    g.fillStyle = k < 0.4 ? rgb(84, 104, 46, 0.8) : k < 0.8 ? rgb(152, 114, 58, 0.78) : rgb(170, 160, 140, 0.85);
    wrap(S, x, y, 8, (X, Y) => { g.beginPath(); g.ellipse(X, Y, 3 + r() * 3.5, 1.6 + r(), a, 0, 7); g.fill(); });
  }
  return { map: finish(c), bump: finish(cb, true, false) };
};
/** kept for callers that only need the colour map */
export const groundTex = (seed = 2) => groundTex2(seed).map;

/** a spray of many small leaves on a transparent card, with gaps so a crown is not a solid blob */
export const leafCardTex = (seed = 3, hue: [number, number, number] = [74, 104, 44]) => {
  const S = 512, r = rng(seed);
  const [c, g] = canvas(S);
  // a few twigs first
  g.strokeStyle = rgb(70, 60, 48, 0.9); g.lineWidth = 3; g.lineCap = "round";
  for (let i = 0; i < 7; i++) { const a = r() * 7, l = S * (0.2 + r() * 0.22); g.beginPath(); g.moveTo(S / 2, S / 2); g.quadraticCurveTo(S / 2 + Math.cos(a + 0.4) * l * 0.5, S / 2 + Math.sin(a + 0.4) * l * 0.5, S / 2 + Math.cos(a) * l, S / 2 + Math.sin(a) * l); g.stroke(); }
  const clumps = Array.from({ length: 11 }, () => { const a = r() * 7, d = Math.sqrt(r()) * S * 0.33; return [S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 40 + r() * 46]; });
  for (let i = 0; i < 620; i++) {
    const cl = clumps[(r() * clumps.length) | 0], a = r() * 7, d = Math.sqrt(r()) * cl[2];
    const x = cl[0] + Math.cos(a) * d, y = cl[1] + Math.sin(a) * d;
    const k = (i < 220 ? 0.5 : 0.72) + r() * 0.62;
    g.fillStyle = rgb(hue[0] * k, hue[1] * k, hue[2] * k);
    g.beginPath(); g.ellipse(x, y, 8 + r() * 6, 3.2 + r() * 2.4, r() * 7, 0, 7); g.fill();
  }
  return finish(c, false);
};

/** a low ground plant seen from above: a rosette of pointed leaves */
export const plantTex = (seed = 4, hue: [number, number, number] = [92, 138, 58]) => {
  const S = 256, r = rng(seed);
  const [c, g] = canvas(S);
  const n = 11 + ((r() * 5) | 0);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.5 + pass * 0.3, len = S * (pass ? 0.3 : 0.44) * (0.75 + r() * 0.3), w = S * 0.055 * (0.8 + r() * 0.5), k = (pass ? 1.0 : 0.72) + r() * 0.3;
    g.save(); g.translate(S / 2, S / 2); g.rotate(a);
    g.fillStyle = rgb(hue[0] * k, hue[1] * k, hue[2] * k);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -w, len, 0); g.quadraticCurveTo(len * 0.5, w, 0, 0); g.fill();
    g.strokeStyle = rgb(hue[0] * k * 1.3, hue[1] * k * 1.25, hue[2] * k * 1.3, 0.7); g.lineWidth = 1.2; g.beginPath(); g.moveTo(2, 0); g.lineTo(len * 0.92, 0); g.stroke();
    g.restore();
  }
  return finish(c, false);
};

export const barkTex = (seed = 4, base: [number, number, number] = [124, 114, 104]) => {
  const S = 512, r = rng(seed);
  const [c, g] = canvas(S);
  g.fillStyle = rgb(...base); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1500; i++) {
    const x = r() * S, k = 0.5 + r() * 0.8;
    g.strokeStyle = rgb(base[0] * k, base[1] * k, base[2] * k, 0.5);
    g.lineWidth = 1 + r() * 4;
    g.beginPath(); const y = r() * S, l = 30 + r() * 150;
    g.moveTo(x, y); g.bezierCurveTo(x + r() * 10 - 5, y + l * 0.3, x + r() * 10 - 5, y + l * 0.6, x + r() * 8 - 4, y + l); g.stroke();
  }
  for (let i = 0; i < 60; i++) {                                      // pale lichen patches
    const x = r() * S, y = r() * S, rad = 8 + r() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, "rgba(176,178,160,0.4)"); gr.addColorStop(1, "rgba(176,178,160,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  return finish(c);
};

export const woodTex = (seed = 5) => {
  const S = 256, r = rng(seed);
  const [c, g] = canvas(S);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const k = 0.8 + r() * 0.35;
    g.fillStyle = rgb(92 * k, 62 * k, 44 * k); g.fillRect(0, (i * S) / n, S, S / n);
    for (let j = 0; j < 26; j++) {
      g.strokeStyle = rgb(60, 40, 28, 0.35); g.lineWidth = 1;
      const y = (i * S) / n + r() * (S / n);
      g.beginPath(); g.moveTo(0, y); g.lineTo(S, y + r() * 6 - 3); g.stroke();
    }
    g.fillStyle = rgb(30, 20, 14); g.fillRect(0, (i * S) / n, S, 4);
  }
  return finish(c);
};

export const bambooTex = () => {
  const [c, g] = canvas(64, 256);
  const gr = g.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, rgb(98, 132, 62)); gr.addColorStop(0.45, rgb(162, 188, 104)); gr.addColorStop(1, rgb(88, 122, 56));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  for (let y = 20; y < 256; y += 42) { g.fillStyle = rgb(70, 96, 44); g.fillRect(0, y, 64, 3); g.fillStyle = rgb(200, 214, 150, 0.6); g.fillRect(0, y + 3, 64, 2); }
  return finish(c);
};

/** soft round puff with lumps, white on transparent: tint it with the material colour */
export const puffTex = (seed = 6) => {
  const S = 128, r = rng(seed);
  const [c, g] = canvas(S);
  for (let i = 0; i < 26; i++) {
    const a = r() * 7, d = r() * S * 0.22, rad = S * (0.16 + r() * 0.16);
    const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,0.22)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  return finish(c, false);
};

/** sky for the inside of a dome (u around, v from zenith at the top to the horizon in the middle): a blue gradient and
 *  cumulus clouds with flat, slightly shaded bases. `clouds` 0..1 scales how many. */
export const skyTex = (top: string, mid: string, hor: string, clouds = 0.5, seed = 7) => {
  const W = 2048, H = 1024, r = rng(seed);
  const [c, g] = canvas(W, H);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, top); gr.addColorStop(0.3, mid); gr.addColorStop(0.5, hor); gr.addColorStop(1, hor);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const n = Math.round(46 * clouds);
  for (let i = 0; i < n; i++) {
    const cx = r() * W, base = H * (0.305 + r() * 0.15), w = 46 + r() * 120, hgt = w * (0.34 + r() * 0.2);
    const blobs = Array.from({ length: 16 }, () => { const u = r(); return [(u - 0.5) * w * 2, -Math.sin(Math.PI * u) * hgt * (0.35 + r() * 0.65), w * (0.16 + r() * 0.2)]; });
    for (const dx of [-W, 0, W]) {
      for (const pass of [0, 1]) for (const [bx, by, br] of blobs) {
        const x = cx + dx + bx, y = base + by + (pass ? 0 : br * 0.28);
        const g2 = g.createRadialGradient(x, y, br * 0.2, x, y, br);
        if (pass) { g2.addColorStop(0, "rgba(255,255,255,0.92)"); g2.addColorStop(0.7, "rgba(255,255,255,0.55)"); g2.addColorStop(1, "rgba(255,255,255,0)"); }
        else { g2.addColorStop(0, "rgba(168,182,204,0.6)"); g2.addColorStop(1, "rgba(168,182,204,0)"); }
        g.fillStyle = g2; g.beginPath(); g.arc(x, y, br, 0, 7); g.fill();
      }
    }
  }
  // haze band at the horizon so trees fade into it
  const hz = g.createLinearGradient(0, H * 0.44, 0, H * 0.52);
  hz.addColorStop(0, "rgba(255,255,255,0)"); hz.addColorStop(1, hor);
  g.fillStyle = hz; g.fillRect(0, H * 0.44, W, H * 0.08);
  const t = finish(c, false);
  t.wrapS = THREE.RepeatWrapping;
  return t;
};

/** packed snow seen in section: near-white with fine grain and a few ice lenses. Returns colour map + bump map. */
export const snowTex = (seed = 51) => {
  const S = 1024, r = rng(seed);
  const [c, g] = canvas(S); const [cb, gb] = canvas(S);
  g.fillStyle = rgb(232, 240, 250); g.fillRect(0, 0, S, S);
  gb.fillStyle = "#808080"; gb.fillRect(0, 0, S, S);
  for (let i = 0; i < 120; i++) {
    const x = r() * S, y = r() * S, rad = 50 + r() * 170, blue = r() < 0.6;
    wrap(S, x, y, rad, (X, Y) => {
      const gr = g.createRadialGradient(X, Y, 0, X, Y, rad);
      gr.addColorStop(0, blue ? "rgba(196,214,238,0.30)" : "rgba(255,255,255,0.35)"); gr.addColorStop(1, "rgba(220,232,246,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, rad, 0, 7); g.fill();
    });
  }
  for (let i = 0; i < 60000; i++) {
    const x = r() * S, y = r() * S, k = r();
    g.fillStyle = k < 0.5 ? "rgba(255,255,255,0.6)" : "rgba(186,204,228,0.45)"; g.fillRect(x, y, 1 + (r() < 0.25 ? 1 : 0), 1);
    if (i % 3 === 0) { gb.fillStyle = k < 0.5 ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.25)"; gb.fillRect(x, y, 2, 2); }
  }
  for (let i = 0; i < 26; i++) {                                    // thin ice lenses
    const y = r() * S, x = r() * S, w = 80 + r() * 260;
    wrap(S, x, y, w, (X, Y) => { g.fillStyle = "rgba(170,196,226,0.5)"; g.fillRect(X, Y, w, 1.5 + r() * 2); });
  }
  return { map: finish(c), bump: finish(cb, true, false) };
};

/** a snow surface: white with soft blue hollows, wind ridges and glitter */
export const snowGroundTex = (seed = 52) => {
  const S = 1024, r = rng(seed);
  const [c, g] = canvas(S);
  g.fillStyle = rgb(240, 245, 252); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 200; i++) {
    const x = r() * S, y = r() * S, rad = 40 + r() * 150, blue = r() < 0.55;
    wrap(S, x, y, rad, (X, Y) => {
      const gr = g.createRadialGradient(X, Y, 0, X, Y, rad);
      gr.addColorStop(0, blue ? "rgba(198,216,240,0.34)" : "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(230,238,250,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, rad, 0, 7); g.fill();
    });
  }
  g.lineCap = "round";
  for (let i = 0; i < 240; i++) {                                   // wind ridges, all leaning the same way
    const x = r() * S, y = r() * S, l = 30 + r() * 110, a = 0.18 + (r() - 0.5) * 0.2;
    wrap(S, x, y, l, (X, Y) => {
      g.strokeStyle = "rgba(178,200,230,0.42)"; g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(X, Y + 3); g.lineTo(X + Math.cos(a) * l, Y + 3 + Math.sin(a) * l); g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); g.stroke();
    });
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.9)" : "rgba(190,208,234,0.5)"; g.fillRect(r() * S, r() * S, 1, 1); }
  return finish(c);
};

/** fur: dense short strokes in browns */
export const furTex = (seed = 53, base: [number, number, number] = [124, 92, 62]) => {
  const S = 256, r = rng(seed);
  const [c, g] = canvas(S);
  g.fillStyle = rgb(...base); g.fillRect(0, 0, S, S);
  g.lineCap = "round";
  for (let i = 0; i < 5000; i++) {
    const x = r() * S, y = r() * S, k = 0.55 + r() * 0.8, a = Math.PI / 2 + (r() - 0.5) * 0.7, l = 4 + r() * 8;
    g.strokeStyle = rgb(base[0] * k, base[1] * k, base[2] * k, 0.8); g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return finish(c);
};
