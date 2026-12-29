// Check stills.  node run.mjs stills <short> <frames | --every 1.5>     (that command also tiles them on sheets)
// Directly:      node scripts/stills.mjs <outPrefix> <frame,frame,... | every:<seconds>> [scale] [CompositionId]
//   e.g. node scripts/stills.mjs out/igloo/a_ 30,120,210 0.4 IglooCutaway
// Bundles once and renders each frame with the same browser the final render uses (Remotion's own), so a still
// shows the same fonts and outlines as the film. Browser warnings and errors are printed.
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
const [prefix, frames, scale = "0.5", id = "ExampleCutaway"] = process.argv.slice(2);
if (!prefix || !frames) { console.log("usage: node scripts/stills.mjs <outPrefix> <frame,frame,... | every:<seconds>> [scale] [CompositionId]"); process.exit(1); }
fs.mkdirSync(path.dirname(path.resolve(prefix + "x")), { recursive: true });
const chromiumOptions = process.platform === "win32" ? { gl: "angle" } : {};
const inputProps = { audio: false };
const t00 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.tsx"), publicDir: path.resolve("public") });
console.log("bundle", ((Date.now() - t00) / 1000).toFixed(1) + " s");
const composition = await selectComposition({ serveUrl, id, chromiumOptions, inputProps });
const seen = new Set();
const onBrowserLog = (l) => { if ((l.type === "error" || l.type === "warning") && !/THREE\.(Clock|WebGLShadowMap)|GL renderer/.test(l.text) && !seen.has(l.text)) { seen.add(l.text); console.log(`[${l.type}]`, l.text.slice(0, 300)); } };
// "every:1.5" = one still every 1.5 seconds over the whole film
let list;
if (frames.startsWith("every:")) {
  const step = Math.max(1, Math.round(Number(frames.slice(6)) * composition.fps));
  list = [];
  for (let f = 0; f < composition.durationInFrames; f += step) list.push(f);
} else list = frames.split(",").map(Number);
const written = [];
for (const f of list) {
  const t0 = Date.now();
  const output = `${prefix}${String(f).padStart(5, "0")}.jpg`;
  await renderStill({ composition, serveUrl, frame: f, output, imageFormat: "jpeg", jpegQuality: 90, scale: Number(scale),
    chromiumOptions, timeoutInMilliseconds: 240000, onBrowserLog, inputProps });
  written.push(output);
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + " s");
}
// run.mjs asks for the list of files so it can tile exactly these stills
if (process.env.AIQUEST_STILLS_LIST) fs.writeFileSync(process.env.AIQUEST_STILLS_LIST, JSON.stringify(written));
