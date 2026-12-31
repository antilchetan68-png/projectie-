// Trees and plants built from code: wide many-trunked trees with branches and hanging roots, slender straight trees,
// bamboo clumps, low ground plants. All trunks are one merged mesh per material, all leaves one instanced mesh and all
// ground plants another, so a whole forest is five draw calls.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng, barkTex, leafCardTex, bambooTex, plantTex } from "./tex";

export type ForestSpec = {
  seed: number;
  wide: [number, number, number][];      // [x, z, scale]
  thin: [number, number, number][];      // [x, z, height]
  bamboo: [number, number, number][];    // [x, z, stems]
  plants: { n: number; x: [number, number]; z: [number, number]; keepOut?: [number, number, number][] }; // keepOut [x, z, r]
};

type Card = { m: THREE.Matrix4; c: THREE.Color };

/** every card is lit as if it faced the sky: randomly turned cards otherwise go black on the far side of a crown */
const skyLit = (mat: THREE.MeshStandardMaterial) => {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <defaultnormal_vertex>", `#include <defaultnormal_vertex>
transformedNormal = normalize((viewMatrix * vec4(-0.25, 1.0, 0.35, 0.0)).xyz);`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", `vec3 normal = normalize(vNormal);
vec3 nonPerturbedNormal = normal;`);
  };
  return mat;
};

const instanced = (cards: Card[], tex: THREE.Texture, shadows: boolean) => {
  const mat = skyLit(new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }));
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, cards.length);
  cards.forEach((l, i) => { inst.setMatrixAt(i, l.m); inst.setColorAt(i, l.c); });
  inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.castShadow = shadows; inst.receiveShadow = false; inst.frustumCulled = false;
  if (shadows) inst.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  return inst;
};

export const buildForest = (spec: ForestSpec) => {
  const r = rng(spec.seed);
  const root = new THREE.Group();
  const trunks: THREE.BufferGeometry[] = [], stems: THREE.BufferGeometry[] = [];
  const leaves: Card[] = [], plants: Card[] = [];
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const card = (list: Card[], x: number, y: number, z: number, size: number, tone: number, tint: [number, number, number], mode: "free" | "flat" | "up" = "free") => {
    if (mode === "flat") e.set(-Math.PI / 2 + (r() - 0.5) * 0.5, r() * Math.PI * 2, (r() - 0.5) * 0.3, "YXZ");
    else if (mode === "up") e.set((r() - 0.5) * 0.3, r() * Math.PI * 2, (r() - 0.5) * 0.3);
    else e.set((r() - 0.5) * 1.3, r() * Math.PI * 2, (r() - 0.5) * 0.9);
    q.setFromEuler(e); v.set(x, y, z); s.set(size, size, size);
    list.push({ m: new THREE.Matrix4().compose(v, q, s), c: new THREE.Color().setRGB(tint[0] * tone, tint[1] * tone, tint[2] * tone) });
  };
  const LEAF: [number, number, number] = [1.0, 1.0, 0.82];
  const tube = (pts: THREE.Vector3[], rad: number, x: number, z: number, seg = 14) => {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, rad, 7, false);
    g.translate(x, 0, z); trunks.push(g);
  };
  /** a clump of leaf cards around a point; cards near the top are brighter, the underside darker */
  const clump = (cx: number, cy: number, cz: number, rad: number, n: number, sizeK = 1) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.pow(r(), 0.55) * rad, up = (r() - 0.42) * rad * 0.9;
      const tone = (0.78 + 0.4 * (up / (rad * 0.9) + 0.42)) * (0.85 + r() * 0.3);
      card(leaves, cx + Math.cos(a) * d, cy + up, cz + Math.sin(a) * d, (1.25 + r() * 0.95) * sizeK, tone, LEAF);
    }
  };

  for (const [x, z, sc] of spec.wide) {
    // a twisted core of thick stems with flared roots
    const hubY = (2.6 + r() * 0.8) * sc, core = 3 + ((r() * 2) | 0);
    for (let i = 0; i < core; i++) {
      const a = (i / core) * Math.PI * 2 + r() * 0.6, tw = 0.9 + r() * 0.8;
      tube([
        new THREE.Vector3(Math.cos(a) * 1.15 * sc, -0.25, Math.sin(a) * 1.15 * sc),
        new THREE.Vector3(Math.cos(a + tw * 0.3) * 0.55 * sc, 0.5 * sc, Math.sin(a + tw * 0.3) * 0.55 * sc),
        new THREE.Vector3(Math.cos(a + tw * 0.7) * 0.34 * sc, hubY * 0.55, Math.sin(a + tw * 0.7) * 0.34 * sc),
        new THREE.Vector3(Math.cos(a + tw) * 0.22 * sc, hubY, Math.sin(a + tw) * 0.22 * sc),
      ], (0.24 + r() * 0.08) * sc, x, z, 16);
    }
    // branches reaching out and up, each ending in a clump of leaves; some drop a hanging root
    const nb = 5 + ((r() * 3) | 0);
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * Math.PI * 2 + r() * 0.7, R = (2.4 + r() * 2.2) * sc, top = hubY + (1.5 + r() * 1.9) * sc;
      const mid = new THREE.Vector3(Math.cos(a) * R * 0.5, hubY + (top - hubY) * 0.72, Math.sin(a) * R * 0.5);
      const endP = new THREE.Vector3(Math.cos(a) * R, top, Math.sin(a) * R);
      tube([new THREE.Vector3(Math.cos(a) * 0.12 * sc, hubY - 0.25 * sc, Math.sin(a) * 0.12 * sc), mid, endP], (0.1 + r() * 0.05) * sc, x, z, 10);
      clump(x + endP.x, endP.y + 0.3 * sc, z + endP.z, 1.9 * sc, 34);
      clump(x + mid.x, mid.y + 0.9 * sc, z + mid.z, 1.5 * sc, 14);
      if (r() < 0.55) {
        const u = 0.55 + r() * 0.35, px = Math.cos(a) * R * u, pz = Math.sin(a) * R * u, py = hubY + (top - hubY) * (0.6 + 0.35 * u);
        tube([new THREE.Vector3(px, py, pz), new THREE.Vector3(px + (r() - 0.5) * 0.3, py * 0.5, pz + (r() - 0.5) * 0.3), new THREE.Vector3(px + (r() - 0.5) * 0.2, -0.2, pz + (r() - 0.5) * 0.2)], 0.04 * sc, x, z, 6);
      }
    }
    clump(x, hubY + 2.6 * sc, z, 2.6 * sc, 46);                              // crown over the middle
  }
  for (const [x, z, h] of spec.thin) {
    const lean = (r() - 0.5) * 0.5;
    tube([new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(lean * 0.3, h * 0.5, 0), new THREE.Vector3(lean, h, (r() - 0.5) * 0.4)], 0.1 + r() * 0.03, x, z, 8);
    for (let i = 0; i < 3; i++) {
      const a = r() * Math.PI * 2, R = 0.9 + r() * 0.9;
      tube([new THREE.Vector3(lean, h - 0.6, 0), new THREE.Vector3(lean + Math.cos(a) * R, h + 0.5 + r() * 0.8, Math.sin(a) * R)], 0.045, x, z, 4);
    }
    clump(x + lean, h + 0.6, z, 1.9, 44, 0.9);
  }
  for (const [x, z, n] of spec.bamboo) {
    for (let i = 0; i < n; i++) {
      const h = 7 + r() * 5, rad = 0.035 + r() * 0.03;
      const g = new THREE.CylinderGeometry(rad * 0.7, rad, h, 6, 1);
      g.translate(0, h / 2, 0);
      g.rotateZ((r() - 0.5) * 0.16); g.rotateX((r() - 0.5) * 0.16);
      const a = r() * Math.PI * 2, d = r() * 0.9;
      g.translate(x + Math.cos(a) * d, -0.05, z + Math.sin(a) * d);
      stems.push(g);
      if (i % 2 === 0) card(leaves, x + Math.cos(a) * d, h - r() * 2.5, z + Math.sin(a) * d, 0.9 + r() * 0.5, 1.0 + r() * 0.3, [0.95, 1.1, 0.7]);
    }
  }
  const P = spec.plants;
  for (let i = 0; i < P.n; i++) {
    const x = P.x[0] + r() * (P.x[1] - P.x[0]), z = P.z[0] + r() * (P.z[1] - P.z[0]);
    if (P.keepOut?.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr)) continue;
    const size = 0.5 + r() * 0.55, tone = 0.62 + r() * 0.3;
    card(plants, x, 0.035 + r() * 0.02, z, size, tone, [0.95, 0.92, 0.8], "flat");
    if (r() < 0.3) { card(plants, x, size * 0.22, z, size * 0.6, tone * 1.05, [0.95, 0.92, 0.8], "up"); }
  }

  const bark = barkTex(31); bark.repeat.set(2, 5);
  const trunkMesh = new THREE.Mesh(mergeGeometries(trunks), new THREE.MeshStandardMaterial({ map: bark, roughness: 1 }));
  trunkMesh.castShadow = true; trunkMesh.receiveShadow = true; root.add(trunkMesh);
  if (stems.length) {
    const bt = bambooTex(); bt.repeat.set(1, 8);
    const stemMesh = new THREE.Mesh(mergeGeometries(stems), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.8 }));
    stemMesh.castShadow = true; root.add(stemMesh);
  }
  root.add(instanced(leaves, leafCardTex(41, [104, 128, 66]), true));
  if (plants.length) root.add(instanced(plants, plantTex(47, [84, 118, 56]), false));
  void s;
  return root;
};
