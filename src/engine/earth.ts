// The cut-open block of earth. The cut face is the plane z = 0, the ground surface is y = 0, earth fills z < 0, y < 0.
// A cavity is an axis-aligned rectangle on the cut face (x0..x1, y0..y1) that reaches `d` metres into the block.
// Cavities are not carved with CSG: the face and the ground discard their pixels inside every rectangle (in the shader),
// and each cavity gets its own inward-facing walls. A wall pixel that borders another cavity is discarded as well, so
// shafts and tunnels join without a wall between them. Rectangles may change every frame, which is how things "dig".
import * as THREE from "three";
import { soilTex, groundTex2 } from "./tex";

export type Cavity = { x0: number; y0: number; x1: number; y1: number; d?: number };
const MAX = 48;

type Patch = { rects: THREE.Vector4[]; count: { value: number } };

/** How the ground looks. Everything is optional; the defaults are red clay under a dry forest floor. */
export type EarthLook = {
  face?: { map: THREE.Texture; bump: THREE.Texture }; faceTile?: number; faceBump?: number;   // the cut face
  ground?: THREE.Texture; groundTile?: number;                                               // the surface
  band?: number; bandColor?: [number, number, number];                                       // lighter band under the surface (0 = none)
  deepColor?: [number, number, number]; deepFrom?: number; deepTo?: number;                  // tint reached between these depths (metres, negative)
  strata?: number;                                                                           // strength of horizontal layers on the face (snowpack)
  wallColor?: number; farColor?: number;
};
type PatchOpts = { band?: number; bandColor?: [number, number, number]; deepColor?: [number, number, number]; deepFrom?: number; deepTo?: number; strata?: number };
const patch = (mat: THREE.MeshStandardMaterial, mode: "face" | "top" | "wall", opts: PatchOpts = {}): Patch => {
  const rects = Array.from({ length: MAX }, () => new THREE.Vector4());
  const count = { value: 0 };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRects = { value: rects };
    sh.uniforms.uCount = count;
    sh.uniforms.uBand = { value: opts.band ?? 0 };
    sh.uniforms.uBandCol = { value: new THREE.Vector3(...(opts.bandColor ?? [0.30, 0.135, 0.05])) };
    sh.uniforms.uDeepCol = { value: new THREE.Vector3(...(opts.deepColor ?? [0.42, 0.42, 0.42])) };
    sh.uniforms.uDeepRange = { value: new THREE.Vector2(opts.deepFrom ?? -10, opts.deepTo ?? -55) };
    sh.uniforms.uStrata = { value: opts.strata ?? 0 };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrm = normalize(mat3(modelMatrix) * normal);");
    const test = mode === "face" ? "if (inCav(vWPos.xy)) discard;"
      : mode === "top" ? "if (inCav(vWPos.xz)) discard;"
      : "if (abs(vWNrm.z) < 0.5 && inCav(vWPos.xy - vWNrm.xy * 0.03)) discard;";
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vWPos; varying vec3 vWNrm;
uniform vec4 uRects[${MAX}]; uniform int uCount; uniform float uBand; uniform vec3 uBandCol; uniform vec3 uDeepCol; uniform vec2 uDeepRange; uniform float uStrata;
bool inCav(vec2 p) {
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uCount) break;
    vec4 r = uRects[i];
    if (p.x > r.x && p.x < r.z && p.y > r.y && p.y < r.w) return true;
  }
  return false;
}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${test}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
{
  // lighter, ribbed top-soil band under the surface, then clay that darkens slowly with depth
  float edge = -0.62 - 0.06 * sin(vWPos.x * 3.7) - 0.03 * sin(vWPos.x * 11.3 + 1.3);
  float band = smoothstep(edge - 0.05, edge + 0.05, vWPos.y) * uBand;
  float rib = 0.90 + 0.07 * sin(vWPos.x * 17.0 + 2.5 * sin(vWPos.x * 4.3)) + 0.05 * sin(vWPos.x * 53.0 + 3.0 * sin(vWPos.y * 9.0));
  vec3 topsoil = uBandCol * rib * (0.9 + 0.25 * smoothstep(-0.65, 0.0, vWPos.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, topsoil * (0.55 + 0.9 * diffuseColor.r), band);
  // horizontal layers (packed snow, sediment) and a tint that sets in with depth
  float layer = 0.5 + 0.5 * sin(vWPos.y * 11.0 + 0.8 * sin(vWPos.x * 0.6) + 0.4 * sin(vWPos.x * 2.3));
  diffuseColor.rgb *= 1.0 - uStrata * 0.16 * smoothstep(0.35, 0.9, layer);
  diffuseColor.rgb *= mix(vec3(1.0), uDeepCol, smoothstep(uDeepRange.x, uDeepRange.y, vWPos.y));
}`);
  };
  return { rects, count };
};

export class Earth {
  root = new THREE.Group();
  private face: Patch; private top: Patch; private wall: Patch;
  private wallGeo = new THREE.BufferGeometry();
  private wallMesh: THREE.Mesh;
  faceMat: THREE.MeshStandardMaterial; topMat: THREE.MeshStandardMaterial; wallMat: THREE.MeshStandardMaterial;
  constructor(public width = 160, public depthY = 70, public back = 120, public cavDepth = 1.0, look: EarthLook = {}) {
    const soil = look.face ?? soilTex(11, [134, 78, 60]);
    const tile = look.faceTile ?? 2.4; // metres per texture repeat
    const po: PatchOpts = { bandColor: look.bandColor, deepColor: look.deepColor, deepFrom: look.deepFrom, deepTo: look.deepTo, strata: look.strata };
    const mk = (w: number, h: number) => {
      const m = soil.map.clone(); m.repeat.set(w / tile, h / tile); m.needsUpdate = true;
      const b = soil.bump.clone(); b.repeat.set(w / tile, h / tile); b.needsUpdate = true;
      return [m, b] as const;
    };
    const [fm, fb] = mk(width, depthY);
    this.faceMat = new THREE.MeshStandardMaterial({ map: fm, bumpMap: fb, bumpScale: look.faceBump ?? 2.4, roughness: 0.95, metalness: 0 });
    this.face = patch(this.faceMat, "face", { ...po, band: look.band ?? 1 });
    const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depthY), this.faceMat);
    faceMesh.position.set(0, -depthY / 2, 0);
    faceMesh.receiveShadow = true;
    this.root.add(faceMesh);

    const gTile = look.groundTile ?? 9;
    const gmap = look.ground ?? groundTex2(21).map; gmap.repeat.set(width / gTile, back / gTile);
    // no bump map on the ground: with one, the shader threw away ground pixels in long stripes behind every hole
    this.topMat = new THREE.MeshStandardMaterial({ map: gmap, roughness: 1, metalness: 0 });
    this.top = patch(this.topMat, "top");
    const topMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, back), this.topMat);
    topMesh.rotation.x = -Math.PI / 2;
    topMesh.position.set(0, 0, -back / 2);
    topMesh.receiveShadow = true;
    this.root.add(topMesh);

    // far ground beyond the block so the horizon is not an edge
    const far = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1200), new THREE.MeshStandardMaterial({ color: look.farColor ?? 0x77693a, roughness: 1 }));
    far.rotation.x = -Math.PI / 2; far.position.set(0, -0.05, -back - 500);
    this.root.add(far);

    // inner cover: the same face seen from inside the earth. It is single-sided, so the outside camera never sees it,
    // but a camera flying through a tunnel sees a closed wall instead of open air.
    const cover = new THREE.Mesh(new THREE.PlaneGeometry(width, depthY), new THREE.MeshStandardMaterial({ map: fm, roughness: 1, color: look.wallColor ?? 0x8a7a72 }));
    cover.rotation.y = Math.PI; cover.position.set(0, -depthY / 2, 0);
    this.root.add(cover);

    const [wm, wb] = mk(tile, tile);
    this.wallMat = new THREE.MeshStandardMaterial({ map: wm, bumpMap: wb, bumpScale: 0.6, roughness: 1, metalness: 0, color: look.wallColor ?? 0x8a7a72, side: THREE.DoubleSide });
    this.wall = patch(this.wallMat, "wall", { ...po, band: (look.band ?? 1) * 0.8 });
    this.wallMesh = new THREE.Mesh(this.wallGeo, this.wallMat);
    this.wallMesh.frustumCulled = false;
    this.wallMesh.receiveShadow = true;
    this.root.add(this.wallMesh);
  }

  /** call every frame with the current cavities */
  set(cavs: Cavity[]) {
    const live = cavs.filter((c) => c.x1 - c.x0 > 0.004 && c.y1 - c.y0 > 0.004).slice(0, MAX);
    const D = this.cavDepth;
    live.forEach((c, i) => {
      this.face.rects[i].set(c.x0, c.y0, c.x1, c.y1);
      this.wall.rects[i].set(c.x0, c.y0, c.x1, c.y1);
      // the ground opens only where a cavity reaches the surface
      if (c.y1 >= -0.001) this.top.rects[i].set(c.x0, -(c.d ?? D), c.x1, 0.5); else this.top.rects[i].set(0, 0, 0, 0);
    });
    this.face.count.value = this.wall.count.value = this.top.count.value = live.length;

    const pos: number[] = [], nor: number[] = [], uv: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[], n: number[], uvOf: (p: number[]) => [number, number]) => {
      for (const p of [a, b, c, a, c, d]) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); const t = uvOf(p); uv.push(t[0], t[1]); }
    };
    const T = 2.4;
    for (const c of live) {
      const d = -(c.d ?? D);
      quad([c.x0, c.y0, d], [c.x1, c.y0, d], [c.x1, c.y1, d], [c.x0, c.y1, d], [0, 0, 1], (p) => [p[0] / T, p[1] / T]);            // back
      quad([c.x0, c.y0, 0], [c.x0, c.y0, d], [c.x0, c.y1, d], [c.x0, c.y1, 0], [1, 0, 0], (p) => [p[2] / T, p[1] / T]);            // left wall
      quad([c.x1, c.y0, d], [c.x1, c.y0, 0], [c.x1, c.y1, 0], [c.x1, c.y1, d], [-1, 0, 0], (p) => [p[2] / T, p[1] / T]);           // right wall
      quad([c.x0, c.y0, 0], [c.x1, c.y0, 0], [c.x1, c.y0, d], [c.x0, c.y0, d], [0, 1, 0], (p) => [p[0] / T, p[2] / T]);            // floor
      if (c.y1 < -0.001) quad([c.x0, c.y1, d], [c.x1, c.y1, d], [c.x1, c.y1, 0], [c.x0, c.y1, 0], [0, -1, 0], (p) => [p[0] / T, p[2] / T]); // ceiling
    }
    this.wallGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    this.wallGeo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    this.wallGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  }
}
