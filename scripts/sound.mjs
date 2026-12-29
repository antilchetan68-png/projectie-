// Sound events of a short.  node scripts/sound.mjs <short>     e.g. example
// Reads src/<short>/story.ts (bundled with esbuild; there is no three.js in it) and writes the sound events, the music
// settings and the total length to shorts/<short>/audio/events.json for audio/mix.py.
import { build } from "esbuild";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { pathToFileURL } from "node:url";
const name = process.argv[2];
if (!name) { console.log("usage: node scripts/sound.mjs <short>"); process.exit(1); }
const tmp = path.join(os.tmpdir(), `cutaway-story-${name}-${Date.now()}.mjs`);
await build({ entryPoints: [path.resolve(`src/${name}/story.ts`)], bundle: true, format: "esm", platform: "node", outfile: tmp, logLevel: "error" });
const m = await import(pathToFileURL(tmp).href);
fs.unlinkSync(tmp);
const dir = path.resolve(`shorts/${name}/audio`);
fs.mkdirSync(dir, { recursive: true });
const events = { total: m.SECONDS, sound: [...m.SOUND].sort((a, b) => a.t - b.t), music: m.MUSIC, cues: m.C };
fs.writeFileSync(path.join(dir, "events.json"), JSON.stringify(events, null, 1));
const kinds = {};
for (const e of events.sound) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
console.log(`${name}: ${events.total.toFixed(2)} s, ${events.sound.length} sound events`, kinds);
