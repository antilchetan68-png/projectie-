// Starts a new short from the example:  node run.mjs new <name>   (letters and digits, e.g. lighthouse)
// (node scripts/new_short.mjs <name> still works)
// Copies the example's timeline, world and composition (src/example -> src/<name>), makes shorts/<name>/ with an
// empty script and voice folder, and registers the composition <Name>Cutaway in src/index.tsx.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const name = (process.argv[2] || "").toLowerCase();
if (!/^[a-z][a-z0-9]*$/.test(name) || name === "example" || name === "engine") {
  console.log("usage: node run.mjs new <name>   (letters and digits, starts with a letter)");
  process.exit(1);
}
const Comp = name[0].toUpperCase() + name.slice(1) + "Cutaway";
const src = path.join(root, "src", name);
if (fs.existsSync(src)) { console.log(`src/${name} already exists`); process.exit(1); }

fs.mkdirSync(src, { recursive: true });
for (const f of fs.readdirSync(path.join(root, "src", "example"))) fs.copyFileSync(path.join(root, "src", "example", f), path.join(src, f));
const sh = path.join(root, "shorts", name);
for (const d of ["voice", "audio"]) fs.mkdirSync(path.join(sh, d), { recursive: true });
fs.mkdirSync(path.join(root, "out", name), { recursive: true });
fs.writeFileSync(path.join(sh, "SCRIPT.md"), `# How a ... Becomes ...\n\nStatus: script not written yet.\n\n## The script\n\n## Facts and where they come from\n\n| Line | Claim | Source | Note |\n|---|---|---|---|\n`);
fs.writeFileSync(path.join(sh, "voice", "READ_THIS.txt"), "");

const indexTsx = path.join(root, "src", "index.tsx");
let t = fs.readFileSync(indexTsx, "utf8");
if (!t.includes(`"${Comp}"`)) {
  const U = name.toUpperCase();
  t = t.replace("// NEW IMPORTS", `import { Short as ${Comp}, FRAMES as ${U}_FRAMES, FPS as ${U}_FPS } from "./${name}/Short";\n// NEW IMPORTS`);
  t = t.replace("{/* NEW COMPOSITIONS */}", `<Composition id="${Comp}" component={${Comp}} durationInFrames={${U}_FRAMES} fps={${U}_FPS} width={1080} height={1920} />\n    {/* NEW COMPOSITIONS */}`);
  fs.writeFileSync(indexTsx, t);
}
console.log(`New short "${name}" (composition ${Comp}).
  script and voice   shorts/${name}/SCRIPT.md, shorts/${name}/voice/READ_THIS.txt
  timeline           src/${name}/story.ts     replace the cues, the labels, the sound events and the music
  world              src/${name}/World.ts     replace the world: ground look, cavities, camera keys, people, props, checks
  words              src/${name}/words.json   still the example's: node run.mjs voice ${name} (a recording) or node run.mjs standin ${name} (a draft) replaces it
  the recording      shorts/${name}/voice/voice.mp3 (a clean read or a text-to-speech file) or voice_raw.mp3 (a read with retakes)
The copies still hold the example's story (the igloo). Replace it; keep the structure and the check() method.`);
