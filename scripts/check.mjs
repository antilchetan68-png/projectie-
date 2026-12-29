// The self-check.  node run.mjs selfcheck <short>      (node scripts/check.mjs <CompositionId>, e.g. ExampleCutaway, still works)
// Poses the world at every quarter second of the film inside one still render and prints what World.check() reports:
// a body through a wall, legs in a bench, a lopsided outline, a swapped cavity, a camera in the ground.
// Exit code 1 if there is a problem, so a build stops on it. It takes seconds: run it before every render.
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
const id = process.argv[2];
if (!id) { console.log("usage: node run.mjs selfcheck <short>   (or: node scripts/check.mjs <CompositionId>)"); process.exit(1); }
const chromiumOptions = process.platform === "win32" ? { gl: "angle" } : {};
const inputProps = { check: true, audio: false };
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.tsx"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, chromiumOptions, inputProps });
const lines = new Set();
// a name of its own per run, so two checks at the same time (two shorts, two styles) cannot write the same file
const still = path.join(os.tmpdir(), `aiquest-3d-check-${id}-${process.pid}.jpg`);
await renderStill({ composition, serveUrl, frame: 0, output: still, scale: 0.1, chromiumOptions, inputProps, timeoutInMilliseconds: 300000,
  onBrowserLog: (l) => { const m = l.text.match(/CHECK-(PROBLEM|DONE|NONE) .*/); if (m) lines.add(m[0]); } });
fs.rmSync(still, { force: true });
const problems = [...lines].filter((l) => l.startsWith("CHECK-PROBLEM")).map((l) => l.replace("CHECK-PROBLEM ", ""));
const done = [...lines].find((l) => l.startsWith("CHECK-DONE")) || [...lines].find((l) => l.startsWith("CHECK-NONE")) || "no check output";
for (const p of problems) console.log("  PROBLEM:", p);
console.log(`${id}: ${done.replace(/CHECK-(DONE|NONE) /, "")} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(problems.length || !done.includes("problems") ? 1 : 0);
