// The detail kit: what turns a plain shape into a made thing.
//   1. solids with soft, uneven edges instead of bare boxes (`rbox`, `lump`, `rough`)
//   2. loose bits on the ground (`scatter`) and tracks (`Footprints`)
//   3. a shelf of props that are each built from several parts (`crate`, `barrel`, `sack`, `logPile`, `ladder`,
//      `shovel`, `bucket`, `stool`, `rug`, `sled`, `rack`, `spear`, `knife`)
//   4. `detailReport`: counts the parts of every named thing, so a thing made of one bare shape is found before a render
// Everything is built from code. Sizes are metres. Each prop stands on y = 0 with its middle at x = 0, z = 0.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng, woodTex, barkTex, furTex } from "./tex";

const noise = (x: number, y: number, z: number, f: number, o: number[]) =>
  Math.sin(x * f + o[0]) * Math.sin(y * f * 1.3 + o[1]) + 0.6 * Math.sin(z * f * 1.9 + o[2]) * Math.sin(x * f * 0.7 + o[1]) + 0.4 * Math.sin(y * f * 2.3 + o[0]) * Math.sin(z * f + o[2]);

/** Push every vertex in or out along its normal by smooth noise: a hand-made surface instead of a machined one.
 *  Use it on shapes with shared, smooth normals (spheres, cylinders, cones, lathes, `rbox`), not on a bare BoxGeometry. */
export const rough = <G extends THREE.BufferGeometry>(g: G, amount = 0.01, seed = 1, freq = 6): G => {
  const r = rng(seed), o = [r() * 9, r() * 9, r() * 9];
  const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = amount * noise(x, y, z, freq, o);
    p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k);
  }
  if (g.index) g.computeVertexNormals();
  return g;
};

/** A box with rounded edges: for anything sawn, cast or built (planks, crates, furniture, bricks, tools). */
export const rbox = (w: number, h: number, d: number, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)));

/** A soft, uneven block: for anything cut, packed or stuffed by hand (snow and clay blocks, stone, hay, a mattress).
 *  `wobble` is how far the surface moves (metres), `seg` how finely the faces are divided. */
export const lump = (w: number, h: number, d: number, wobble = 0.012, seed = 1, seg = 6, tile = 1) => {
  const b = new THREE.BoxGeometry(w, h, d, seg, seg, seg); b.deleteAttribute("normal"); b.deleteAttribute("uv");
  const g = mergeVertices(b, 1e-4);
  const r = rng(seed), o = [r() * 9, r() * 9, r() * 9], p = g.attributes.position as THREE.BufferAttribute, f = 5 / Math.max(w, h, d, 0.3);
  const pinch = Math.min(w, h, d) * 0.06;                               // corners pulled in a little: no knife edge
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ex = Math.abs(x) / (w / 2), ey = Math.abs(y) / (h / 2), ez = Math.abs(z) / (d / 2);
    const edge = [ex, ey, ez].filter((e) => e > 0.999).length;          // 1 = on a face, 2 = on an edge, 3 = a corner
    const c = edge >= 2 ? pinch * (edge - 1) : 0, len = Math.hypot(x, y, z) || 1, k = wobble * noise(x, y, z, f * 6, o);
    p.setXYZ(i, x - (x / len) * c + (x / len) * k, y - (y / len) * c + (y / len) * k * 0.6, z - (z / len) * c + (z / len) * k);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal as THREE.BufferAttribute, uv: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.push(p.getX(i) * tile, p.getZ(i) * tile); else if (ax >= az) uv.push(p.getZ(i) * tile, p.getY(i) * tile); else uv.push(p.getX(i) * tile, p.getY(i) * tile);
  }
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
};

/** Loose bits on the ground (snow lumps, stones, clods, rubble): `n` flattened lumps as ONE mesh, so hundreds cost
 *  nothing. `keep(x, z)` says where they may lie: keep them off paths, holes and the floor of rooms. */
export const scatter = (mat: THREE.Material, n: number, area: { x0: number; x1: number; z0: number; z1: number }, size: [number, number] = [0.05, 0.2], seed = 1,
  keep: (x: number, z: number) => boolean = () => true, y = 0) => {
  const r = rng(seed), g = rough(new THREE.SphereGeometry(1, 10, 7), 0.16, seed, 2.3);
  const m = new THREE.InstancedMesh(g, mat, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let k = 0;
  for (let i = 0; i < n * 6 && k < n; i++) {
    const x = area.x0 + r() * (area.x1 - area.x0), z = area.z0 + r() * (area.z1 - area.z0), s = size[0] + r() * r() * (size[1] - size[0]), ry = r() * 6.3, sx = 0.8 + r() * 0.9;
    if (!keep(x, z)) continue;
    q.setFromEuler(e.set(0, ry, 0));
    M.compose(new THREE.Vector3(x, y + s * 0.12, z), q, new THREE.Vector3(s * sx, s * 0.5, s)); m.setMatrixAt(k++, M);
  }
  m.count = k; m.castShadow = true; m.receiveShadow = true; m.name = "scatter";
  return m;
};

/** A line of footprints along a path on the ground: shallow dark ovals, left and right in turn. `upTo` (metres) lets
 *  the track grow behind a walking person. */
export class Footprints {
  root = new THREE.Group(); total = 0;
  private marks: { m: THREE.Mesh; d: number }[] = [];
  constructor(pts: [number, number][], color = 0x8fa6c6, step = 0.34, y = 0.012, opacity = 0.55) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }), geo = new THREE.CircleGeometry(1, 12);
    let side = 1;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), head = Math.atan2(bx - ax, bz - az);
      for (let d = step / 2; d < len; d += step) {
        const u = d / len, m = new THREE.Mesh(geo, mat); side = -side;
        m.rotation.set(-Math.PI / 2, 0, -head); m.scale.set(0.05, 0.11, 1);
        m.position.set(ax + (bx - ax) * u + Math.cos(head) * 0.09 * side, y, az + (bz - az) * u - Math.sin(head) * 0.09 * side);
        this.marks.push({ m, d: this.total + d }); this.root.add(m);
      }
      this.total += len;
    }
    this.root.name = "footprints";
  }
  set(upTo: number) { for (const k of this.marks) k.m.visible = k.d <= upTo; }
}

// ---------------------------------------------------------------- the prop shelf
const std = (color: number, roughness = 0.9, map?: THREE.Texture) => new THREE.MeshStandardMaterial(map ? { color, roughness, map } : { color, roughness });
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const done = (g: THREE.Group, name: string) => { g.name = name; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
const cyl = (r0: number, r1: number, h: number, mat: THREE.Material, seg = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
let _wood: THREE.Texture | null = null; const wood = () => (_wood ??= woodTex(5));

/** a wooden crate: plank sides with gaps, corner posts, a brace and nail heads */
export const crate = (w = 0.6, h = 0.45, d = 0.45, color = 0xc9a26e) => {
  const g = new THREE.Group(), plank = std(color, 0.95, wood()), post = std(new THREE.Color(color).multiplyScalar(0.8).getHex(), 0.95, wood()), nail = std(0x3a3a3c, 0.5);
  const rows = Math.max(2, Math.round(h / 0.14)), ph = h / rows;
  for (let i = 0; i < rows; i++) for (const sz of [-1, 1]) {
    g.add(at(new THREE.Mesh(rbox(w, ph - 0.012, 0.022, 0.006), plank), 0, ph * (i + 0.5), (d / 2 - 0.011) * sz));
    g.add(at(new THREE.Mesh(rbox(0.022, ph - 0.012, d - 0.05, 0.006), plank), (w / 2 - 0.011) * sz, ph * (i + 0.5), 0));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(at(new THREE.Mesh(rbox(0.05, h + 0.01, 0.05, 0.008), post), (w / 2 - 0.02) * sx, h / 2, (d / 2 - 0.02) * sz));
    for (let i = 0; i < rows; i++) g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 4), nail), (w / 2 - 0.02) * sx, ph * (i + 0.5), (d / 2 + 0.006) * sz));
  }
  g.add(at(new THREE.Mesh(rbox(Math.hypot(w - 0.1, h - 0.06), 0.05, 0.016, 0.005), post), 0, h / 2, d / 2 + 0.006, 0, 0, Math.atan2(h - 0.06, w - 0.1)));
  g.add(at(new THREE.Mesh(rbox(w - 0.03, 0.02, d - 0.03, 0.005), plank), 0, h - 0.01, 0));
  return done(g, "crate");
};

/** a barrel: bulged staves, two iron hoops, a sunk lid */
export const barrel = (h = 0.7, r = 0.24, color = 0xb98a55) => {
  const g = new THREE.Group(), prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) { const u = i / 12; prof.push(new THREE.Vector2(r * (0.82 + 0.18 * Math.sin(Math.PI * u)), h * u)); }
  const tex = wood().clone(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(5, 1); tex.needsUpdate = true;
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 20), std(color, 0.9, tex)));
  for (const u of [0.2, 0.8]) g.add(at(new THREE.Mesh(new THREE.TorusGeometry(r * (0.82 + 0.18 * Math.sin(Math.PI * u)) + 0.004, 0.012, 6, 24), std(0x3b3d40, 0.5)), 0, h * u, 0, Math.PI / 2));
  g.add(at(cyl(r * 0.8, r * 0.8, 0.02, std(new THREE.Color(color).multiplyScalar(0.85).getHex(), 0.95, wood()), 20), 0, h - 0.03, 0));
  return done(g, "barrel");
};

/** a filled sack, tied at the neck */
export const sack = (seed = 1, color = 0xcbb48a) => {
  const g = new THREE.Group(), cloth = std(color, 1);
  const body = new THREE.Mesh(rough(new THREE.SphereGeometry(0.2, 16, 12), 0.025, seed, 9), cloth); body.scale.set(1, 1.25, 0.85); body.position.y = 0.22;
  g.add(body, at(cyl(0.05, 0.075, 0.09, cloth, 10), 0, 0.5, 0), at(new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 14), std(0x6a5a40, 1)), 0, 0.47, 0, Math.PI / 2));
  return done(g, "sack");
};

/** a stack of logs lying along z, with bark and pale cut ends */
export const logPile = (n = 6, len = 0.9, r = 0.085, seed = 2) => {
  const g = new THREE.Group(), rr = rng(seed), bark = std(0xffffff, 1, barkTex(4, [118, 92, 70])), end = std(0xe3c898, 0.9);
  let row = 0, i = 0, per = Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2);
  while (i < n) {
    for (let k = 0; k < per && i < n; k++, i++) {
      const R = r * (0.85 + rr() * 0.3), log = new THREE.Group();
      log.add(at(cyl(R, R, len, bark, 10), 0, 0, 0, Math.PI / 2), at(cyl(R * 0.94, R * 0.94, len + 0.004, end, 10), 0, 0, 0, Math.PI / 2), at(cyl(R * 0.4, R * 0.4, len + 0.008, std(0xb99560, 0.9), 8), 0, 0, 0, Math.PI / 2));
      g.add(at(log, (k - (per - 1) / 2) * r * 2.05, r + row * r * 1.78, (rr() - 0.5) * 0.06));
    }
    row++; per--;
  }
  return done(g, "logPile");
};

/** a ladder that stands up along y */
export const ladder = (h = 2, w = 0.42, color = 0xb58c5a) => {
  const g = new THREE.Group(), m = std(color, 0.95, wood());
  for (const sx of [-1, 1]) g.add(at(new THREE.Mesh(rbox(0.045, h, 0.03, 0.008), m), (w / 2) * sx, h / 2, 0));
  for (let y = 0.25; y < h - 0.1; y += 0.28) g.add(at(cyl(0.016, 0.016, w + 0.03, m, 8), 0, y, 0, 0, 0, Math.PI / 2));
  return done(g, "ladder");
};

/** a shovel standing on its blade */
export const shovel = (len = 1.25, bladeColor = 0x6d7278) => {
  const g = new THREE.Group(), w = std(0xb58c5a, 0.9, wood());
  g.add(at(cyl(0.017, 0.017, len - 0.3, w, 8), 0, 0.3 + (len - 0.3) / 2, 0), at(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.013, 6, 12, Math.PI), w), 0, len, 0));
  const blade = new THREE.Mesh(rbox(0.2, 0.28, 0.012, 0.005), std(bladeColor, 0.45)); (blade.material as THREE.MeshStandardMaterial).metalness = 0.5;
  g.add(at(blade, 0, 0.15, 0), at(cyl(0.022, 0.03, 0.1, std(bladeColor, 0.5), 8), 0, 0.31, 0));
  return done(g, "shovel");
};

/** a bucket with a rim and a handle */
export const bucket = (color = 0x7d8287) => {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide });
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.105, 0.26, 18, 1, true), m), 0, 0.13, 0), at(cyl(0.105, 0.105, 0.012, m, 18), 0, 0.006, 0));
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 6, 22), m), 0, 0.26, 0, Math.PI / 2), at(new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.006, 6, 18, Math.PI), std(0x3a3a3c, 0.5)), 0, 0.26, 0, 0, 0, 0));
  return done(g, "bucket");
};

/** a three-legged stool */
export const stool = (h = 0.42, color = 0xa87c4c) => {
  const g = new THREE.Group(), m = std(color, 0.9, wood());
  g.add(at(cyl(0.17, 0.16, 0.04, m, 18), 0, h - 0.02, 0));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; g.add(at(cyl(0.02, 0.016, h - 0.03, m, 8), Math.cos(a) * 0.12, (h - 0.03) / 2, Math.sin(a) * 0.12, Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14)); }
  return done(g, "stool");
};

/** a hide or a rug lying flat: a soft uneven sheet with a ragged fringe at both ends. `tex` defaults to fur. */
export const rug = (w = 1.1, d = 0.8, tex?: THREE.Texture, tint = 0xffffff, seed = 3) => {
  const g = new THREE.Group(), map = tex ?? furTex(53), mat = std(tint, 1, map), rr = rng(seed);
  g.add(at(new THREE.Mesh(lump(w, 0.06, d, 0.012, seed, 8, 1.6), mat), 0, 0.03, 0));
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) {
    const l = 0.05 + rr() * 0.06;
    g.add(at(new THREE.Mesh(rbox(l, 0.02, d / 11, 0.006), mat), (w / 2 + l / 2 - 0.01) * sx, 0.018, -d / 2 + (d * (i + 0.5)) / 9, 0, 0, -0.25 * sx));
  }
  return done(g, "rug");
};

/** a sled: two runners that curl up at the front, cross slats, lashings where they meet */
export const sled = (len = 1.9, w = 0.55, color = 0xa9814f) => {
  const g = new THREE.Group(), m = std(color, 0.95, wood()), lash = std(0xe6dcc6, 1);
  for (const sz of [-1, 1]) {
    g.add(at(new THREE.Mesh(rbox(len, 0.11, 0.035, 0.01), m), 0, 0.055, (w / 2) * sz));
    g.add(at(new THREE.Mesh(rbox(0.3, 0.1, 0.035, 0.01), m), len / 2 + 0.11, 0.12, (w / 2) * sz, 0, 0, 0.55));
  }
  for (let x = -len / 2 + 0.12; x < len / 2 - 0.05; x += 0.2) {
    g.add(at(new THREE.Mesh(rbox(0.1, 0.022, w + 0.1, 0.006), m), x, 0.122, 0));
    for (const sz of [-1, 1]) g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 5, 10), lash), x, 0.105, (w / 2) * sz, 0, Math.PI / 2, 0));
  }
  return done(g, "sled");
};

/** a drying rack: two pairs of crossed poles, a bar, and things hanging from it (one per colour) */
export const rack = (w = 0.9, h = 1.0, hang: number[] = [0x8a5a3a, 0xd8c8b0, 0x6b4a34]) => {
  const g = new THREE.Group(), m = std(0x9c7a4e, 0.95, wood());
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(cyl(0.014, 0.018, h * 1.06, m, 8), (w / 2) * sx, h / 2, 0.11 * sz, -0.22 * sz, 0, 0));
  g.add(at(cyl(0.013, 0.013, w + 0.16, m, 8), 0, h - 0.03, 0, 0, 0, Math.PI / 2));
  hang.forEach((c, i) => {
    const x = -w / 2 + (w * (i + 0.5)) / hang.length, len = 0.2 + (i % 2) * 0.08;
    g.add(at(new THREE.Mesh(lump(0.11, len, 0.05, 0.008, 7 + i, 4), std(c, 1)), x, h - 0.06 - len / 2, 0), at(cyl(0.004, 0.004, 0.05, std(0xe6dcc6, 1), 5), x, h - 0.035, 0));
  });
  return done(g, "rack");
};

/** a spear or harpoon standing upright: shaft, point, a wrapped grip and a coil of line */
export const spear = (len = 1.7) => {
  const g = new THREE.Group();
  g.add(at(cyl(0.013, 0.015, len, std(0x9c7a4e, 0.9, wood()), 8), 0, len / 2, 0), at(new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.14, 6), std(0xdfe3e6, 0.4)), 0, len + 0.07, 0));
  g.add(at(cyl(0.018, 0.018, 0.16, std(0x4a3a2c, 1), 8), 0, len * 0.55, 0), at(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14), std(0xe6dcc6, 1)), 0.03, len * 0.7, 0, 0.3, 0, 0.2));
  return done(g, "spear");
};

/** a long knife or saw, point down (a snow knife, a machete): pale blade, dark wrapped handle */
export const knife = (len = 0.5, bladeColor = 0xe9e4d6) => {
  const g = new THREE.Group();
  g.add(at(new THREE.Mesh(rbox(0.045, len * 0.7, 0.008, 0.003), std(bladeColor, 0.5)), 0, len * 0.35, 0), at(cyl(0.016, 0.016, len * 0.3, std(0x4a3a2c, 1), 8), 0, len * 0.85, 0));
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 5, 10), std(0x2b211a, 1)), 0, len * 0.71, 0, Math.PI / 2));
  return done(g, "knife");
};

// ---------------------------------------------------------------- the detail report
/** Counts the parts of every NAMED thing under `root` (set `mesh.name` or `group.name` on each thing the script names
 *  or the camera stops at). A thing with fewer than `min` parts and no texture is one bare shape: it gets a line.
 *  The self-check prints these lines; they do not block a render, they tell you where to add detail. */
export const detailReport = (root: THREE.Object3D, min = 3): string[] => {
  const out: string[] = [];
  const visit = (o: THREE.Object3D) => {
    if (o.name && !/^(scatter|footprints|DEF-|MCH-|ORG-|root|Armature|mannequin)/i.test(o.name) && !(o as THREE.Bone).isBone && !(o as THREE.SkinnedMesh).isSkinnedMesh) {
      let parts = 0, textured = false;
      o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; parts++; const mat = m.material as THREE.MeshStandardMaterial; if (mat && (mat.map || mat.bumpMap)) textured = true; });
      if (parts > 0 && parts < min && !textured) out.push(`plain: "${o.name}" is ${parts} bare shape${parts > 1 ? "s" : ""} with no texture. Give it parts (rim, legs, straps, lid) or a surface.`);
      return;                                                               // a named thing is judged as a whole
    }
    o.children.forEach(visit);
  };
  visit(root);
  return out;
};
