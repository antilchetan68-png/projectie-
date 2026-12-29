// Kept so that notes written for versions 1.0 and 1.1 keep working. Everything is in run.mjs now:
//   node scripts/setup.mjs            ->  node run.mjs check
//   node scripts/setup.mjs --install  ->  node run.mjs setup
//   node scripts/setup.mjs --example  ->  node run.mjs example
//   node scripts/setup.mjs --test     ->  node run.mjs example --test
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const map = { "": ["check"], "--install": ["setup"], "--example": ["example"], "--test": ["example", "--test"] };
const args = map[process.argv[2] ?? ""];
if (!args) {
  console.log("usage: node run.mjs check | setup | example | example --test");
  process.exit(1);
}
console.log(`(scripts/setup.mjs is now: node run.mjs ${args.join(" ")})`);
process.exit(spawnSync(process.execPath, [path.join(root, "run.mjs"), ...args], { stdio: "inherit", cwd: root }).status ?? 1);
