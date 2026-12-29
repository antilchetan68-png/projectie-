// Checks a world can run on itself at every moment of the film, so geometry mistakes are found by the machine and not by
// the viewer. A world implements `check(t)` and returns a list of problems in plain words; `scripts/check.mjs`
// runs it over the whole film in a few seconds. Add a check for every mistake that ever reached a render.
import * as THREE from "three";
import type { Actor } from "./actor";
import type { Cavity } from "./earth";

const v = new THREE.Vector3();
const BODY = ["DEF-head", "DEF-handL", "DEF-handR", "DEF-footL", "DEF-footR", "DEF-spine003", "DEF-hips"];
const cm = (m: number) => `${Math.round(m * 100)} cm`;

/** Is every tracked part of a visible actor inside a volume? `outside(p)` returns how many metres p is outside (0 or less = inside). */
export const actorInside = (name: string, where: string, actor: Actor, outside: (p: THREE.Vector3) => number, tol = 0.03, parts = BODY): string[] => {
  if (!actor.root.visible) return [];
  actor.root.updateMatrixWorld(true);
  let worst = 0, part = "";
  for (const b of parts) { const o = actor.bone(b); if (!o) continue; o.getWorldPosition(v); const d = outside(v); if (d > worst) { worst = d; part = b.replace("DEF-", ""); } }
  return worst > tol ? [`${name} sticks out of ${where} by ${cm(worst)} (${part})`] : [];
};

/** Feet may go below the surface only inside a cavity that is open at that spot. */
export const actorOnGround = (name: string, actor: Actor, cavities: Cavity[], cavDepth: number, tol = 0.08): string[] => {
  if (!actor.root.visible) return [];
  actor.root.updateMatrixWorld(true);
  for (const b of ["DEF-footL", "DEF-footR", "DEF-hips"]) {
    const o = actor.bone(b); if (!o) continue; o.getWorldPosition(v);
    if (v.y >= -tol) continue;
    const inCav = cavities.some((c) => v.x > c.x0 - 0.05 && v.x < c.x1 + 0.05 && v.y > c.y0 - 0.1 && v.y < c.y1 + 0.1 && v.z < 0.1 && v.z > -(c.d ?? cavDepth) - 0.1);
    if (!inCav) return [`${name} is ${cm(-v.y)} under the ground with no hole there (${b.replace("DEF-", "")})`];
  }
  return [];
};

/** An outline has to hug the thing it names: its bounding box may differ from the target's by at most `tol` on each side. */
export const outlineFits = (name: string, pts: [number, number, number][], box: { x0: number; x1: number; y0: number; y1: number }, tol = 0.1): string[] => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const o = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const off = Math.max(Math.abs(o.x0 - box.x0), Math.abs(o.x1 - box.x1), Math.abs(o.y0 - box.y0), Math.abs(o.y1 - box.y1));
  return off > tol ? [`outline "${name}" is off its target by ${cm(off)}`] : [];
};

/** An outline of a symmetric thing has to be symmetric: every point needs a mirror point across x = axis. */
export const outlineSymmetric = (name: string, pts: [number, number, number][], axis = 0, tol = 0.03): string[] => {
  let worst = 0;
  for (const p of pts) { let best = Infinity; for (const q of pts) best = Math.min(best, Math.hypot(q[0] - (2 * axis - p[0]), q[1] - p[1])); worst = Math.max(worst, best); }
  return worst > tol ? [`outline "${name}" is lopsided by ${cm(worst)}`] : [];
};

/** The path of an outline may not jump: a long straight segment across a curved thing is almost always a mistake. */
export const outlineSmooth = (name: string, pts: [number, number, number][], maxStep: number): string[] => {
  let worst = 0;
  for (let i = 1; i < pts.length; i++) worst = Math.max(worst, Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return worst > maxStep ? [`outline "${name}" has a straight jump of ${cm(worst)}`] : [];
};

/** The camera may be below the surface or behind the cut only while it is inside a cavity (a fly-through). */
export const cameraClear = (cam: THREE.Camera, cavities: Cavity[], cavDepth: number): string[] => {
  const p = cam.position;
  if (p.z > 0.05 && p.y > -1000) return [];
  const inCav = cavities.some((c) => p.x > c.x0 && p.x < c.x1 && p.y > c.y0 && p.y < c.y1 + 0.3 && p.z > -(c.d ?? cavDepth));
  if (p.y > 0.05 && p.z <= 0.05) return [];                       // above ground behind the cut plane: allowed (outside shots)
  return inCav ? [] : [`the camera is inside solid ground at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`];
};

/** Collapse per-moment problems into "problem (from 46.5 s to 61.0 s)". */
export const summarize = (found: { t: number; problem: string }[]) => {
  const by = new Map<string, number[]>();
  for (const f of found) { const key = f.problem.replace(/by \d+ cm/, "by N cm"); if (!by.has(key)) by.set(key, []); by.get(key)!.push(f.t); }
  const worst = (key: string) => { let w = 0; for (const f of found) if (f.problem.replace(/by \d+ cm/, "by N cm") === key) { const m = f.problem.match(/by (\d+) cm/); if (m) w = Math.max(w, +m[1]); } return w; };
  return [...by.entries()].map(([key, ts]) => `${key.replace("by N cm", `by up to ${worst(key)} cm`)} (${ts[0].toFixed(1)} s to ${ts[ts.length - 1].toFixed(1)} s)`);
};

/** No leg or hand of a visible actor may be buried in a solid thing (a bench, a wall). `depth(p)` returns how many
 *  metres p is inside the thing (0 or less = outside). */
export const actorNotBuried = (name: string, what: string, actor: Actor, depth: (p: THREE.Vector3) => number, tol = 0.05, parts = ["DEF-footL", "DEF-footR", "DEF-shinL", "DEF-shinR", "DEF-handL", "DEF-handR"]): string[] => {
  if (!actor.root.visible) return [];
  actor.root.updateMatrixWorld(true);
  let worst = 0, part = "";
  for (const b of parts) { const o = actor.bone(b); if (!o) continue; o.getWorldPosition(v); const d = depth(v); if (d > worst) { worst = d; part = b.replace("DEF-", ""); } }
  return worst > tol ? [`${name} is buried in ${what} by ${cm(worst)} (${part})`] : [];
};

/** A cavity written with its ends the wrong way round has a negative size and is dropped without a word: say so.
 *  (A cavity that is still growing from nothing has size 0 and is fine.) */
export const cavitiesValid = (cavities: Cavity[]): string[] => {
  for (const c of cavities) if (c.x1 < c.x0 - 1e-6 || c.y1 < c.y0 - 1e-6) return [`a cavity has its ends swapped (x ${c.x0.toFixed(2)} to ${c.x1.toFixed(2)}, y ${c.y0.toFixed(2)} to ${c.y1.toFixed(2)})`];
  return [];
};
