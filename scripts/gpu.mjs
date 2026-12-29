// The speed check.   node run.mjs speed [--software]        (node scripts/gpu.mjs still works)
// Says which graphics device draws the frames, then renders two short pieces of the example exactly the way the final
// render does (full size, 60 frames a second, three browser tabs at once) and works out how long a whole video takes
// on this computer. --software draws without the graphics card, to show what a computer without one would do.
// A name with a graphics card in it (NVIDIA, AMD, Intel, Apple) is fast. "SwiftShader", "llvmpipe" or "Basic Render"
// means software drawing: it works, many times slower.
import { bundle } from "@remotion/bundler";
import { makeCancelSignal, renderMedia, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { create } from "../aiquest/run-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const k = create(root);
const forced = process.argv.includes("--software");
const gl = forced ? "swangle" : process.platform === "win32" ? "angle" : null;
const chromiumOptions = gl ? { gl } : {};
const inputProps = { audio: false };
const TABS = 3;               // the final render uses --concurrency 3
const WARM = 6;               // the first frames of each tab build the world: not counted
const PIECE = 120;            // frames per piece
const BUDGET = forced ? 90 : 60;   // seconds a piece may take after its warm-up; a slow computer stops early
const GIVE_UP = 300;          // seconds to wait for the warm-up frames

console.log(`Speed check: two short pieces of the example at full size${forced ? ", drawn in software (no graphics card)" : ""}. This takes one to four minutes.`);
const serveUrl = await bundle({ entryPoint: path.join(root, "src", "index.tsx"), publicDir: path.join(root, "public") });
const composition = await selectComposition({ serveUrl, id: "ExampleCutaway", chromiumOptions, inputProps });
let device = null;
const onBrowserLog = (l) => { const m = l.text.match(/GL renderer: (.*)/); if (m) device = m[1]; };

async function piece(first) {
  const out = path.join(os.tmpdir(), `aiquest-3d-speed-${process.pid}-${first}.mp4`);
  const { cancelSignal, cancel } = makeCancelSignal();
  const t0 = Date.now();
  let warmAt = null, warmFrames = 0, lastAt = t0, last = 0, stopped = false, timer = setTimeout(() => { stopped = true; cancel(); }, GIVE_UP * 1000);
  try {
    await renderMedia({
      composition, serveUrl, codec: "h264", crf: 21, imageFormat: "jpeg", concurrency: TABS, frameRange: [first, first + PIECE - 1], outputLocation: out,
      chromiumOptions, inputProps, timeoutInMilliseconds: 300000, cancelSignal, onBrowserLog, logLevel: "error",
      onProgress: ({ renderedFrames }) => {
        if (renderedFrames <= last) return;
        last = renderedFrames; lastAt = Date.now();
        if (warmAt === null && renderedFrames >= WARM) {
          warmAt = lastAt; warmFrames = renderedFrames;
          clearTimeout(timer); timer = setTimeout(() => { stopped = true; cancel(); }, BUDGET * 1000);
        }
      },
    });
  } catch (e) {
    if (!stopped) throw e;
  } finally {
    clearTimeout(timer);
    fs.rmSync(out, { force: true });
  }
  // counted: the frames after the warm-up. If the warm-up never ended, count what there is from the start.
  return warmAt !== null && last > warmFrames
    ? { frames: last - warmFrames, seconds: (lastAt - warmAt) / 1000 }
    : { frames: last, seconds: (lastAt - t0) / 1000 };
}

const total = composition.durationInFrames;
const pieces = [];
for (const at of [0.25, 0.75]) {
  const first = Math.min(Math.round(total * at), Math.max(0, total - PIECE));
  const p = await piece(first);
  console.log(`  frames from ${first}: ${p.frames} frames in ${p.seconds.toFixed(1)} s`);
  pieces.push(p);
}
const frames = pieces.reduce((a, p) => a + p.frames, 0), seconds = pieces.reduce((a, p) => a + p.seconds, 0);
if (!frames || !seconds) {
  console.log(`Graphics device: ${device ?? "not reported"}.`);
  console.log(`No frame was finished in ${GIVE_UP} seconds. This computer cannot draw the 3D frames at a usable speed${forced ? " in software" : ""}.`);
  process.exit(1);
}
const software = forced || /swiftshader|llvmpipe|software|basic render/i.test(device ?? "");
// the browser's long name ("ANGLE (NVIDIA, NVIDIA GeForce GTX 1080 (0x00001B80) Direct3D11 vs_5_0 ps_5_0, D3D11)") made short
const shortName = (d) => {
  if (!d) return "not reported";
  if (/swiftshader/i.test(d)) return "SwiftShader (software drawing)";
  const m = d.match(/^ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?(.+?)(?: \(0x[0-9A-Fa-f]+\))?(?: Direct3D.*| OpenGL.*|, .*)?\)$/);
  return m ? m[1].trim() : d;
};
k.speedReport({
  graphics: shortName(device), software, secPerVideoSec: (seconds / frames) * composition.fps,
  exampleSeconds: total / composition.fps, typicalSeconds: 70,
  note: "Add about a minute for the voice timing, the sound, the self-check and the start of the render.",
});
