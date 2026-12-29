// Effects and helpers: easing, camera keys, explosion, drawn outline, dirt pile.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng, puffTex, soilTex } from "./tex";

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const smoother = (x: number) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const ramp = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const easeOutBack = (x: number) => { x = clamp01(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

/** Camera keys: the camera holds a key's pose until the next key's `t - move` and then eases to it in `move` seconds. */
export type CamKey = { t: number; move?: number; pos: [number, number, number]; look: [number, number, number]; fov?: number; ease?: "smooth" | "linear" };
const va = new THREE.Vector3(), vb = new THREE.Vector3();
export const applyCamera = (cam: THREE.PerspectiveCamera, keys: CamKey[], t: number, drift = 0.012) => {
  let i = 0;
  while (i < keys.length - 1 && t >= keys[i + 1].t) i++;
  const prev = keys[i], next = keys[i + 1];
  if (next) {
    // prev moves into next during [next.t - move, next.t]; before that the camera rests on prev
    const move = Math.min(next.move ?? 1, next.t - prev.t);
    const raw = clamp01((t - (next.t - move)) / move);
    const u = next.ease === "linear" ? raw : smoother(raw);
    va.set(...prev.pos).lerp(vb.set(...next.pos), u); cam.position.copy(va);
    va.set(...prev.look).lerp(vb.set(...next.look), u);
    cam.fov = lerp(prev.fov ?? 40, next.fov ?? 40, u);
  } else { cam.position.set(...prev.pos); va.set(...prev.look); cam.fov = prev.fov ?? 40; }
  // slow breathing drift so held shots are never frozen
  cam.position.x += Math.sin(t * 0.37) * drift * 6; cam.position.y += Math.sin(t * 0.29 + 1) * drift * 3;
  cam.lookAt(va);
  cam.updateProjectionMatrix();
};

/** Explosion: a fireball that swells and shrinks, dark smoke that rises and stays, clods that fly. */
export class Explosion {
  root = new THREE.Group();
  private ball: THREE.Mesh; private glow: THREE.Sprite; private smoke: THREE.Sprite[] = []; private clods: THREE.Mesh[] = [];
  private sv: { dx: number; dz: number; vy: number; size: number; delay: number }[] = [];
  private cv: { vx: number; vy: number; vz: number }[] = [];
  light = new THREE.PointLight(0xffb060, 0, 60, 1.6);
  constructor(public at: [number, number, number], public t0: number, public size = 1, seed = 5) {
    const r = rng(seed), puff = puffTex(9);
    this.root.position.set(...at);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff8a3c, toneMapped: false, fog: false }));
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0xffc27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.root.add(this.ball, this.glow, this.light);
    this.light.position.y = 1.5;
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0x2a2a2e, transparent: true, depthWrite: false, fog: false }));
      this.smoke.push(sp); this.root.add(sp);
      this.sv.push({ dx: (r() - 0.5) * 5, dz: (r() - 0.5) * 3, vy: 1.6 + r() * 2.6, size: 3 + r() * 4, delay: r() * 0.25 });
    }
    const cm = new THREE.MeshStandardMaterial({ color: 0x6b3323, roughness: 1 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06 + r() * 0.1, 1), cm); m.castShadow = false;
      this.clods.push(m); this.root.add(m);
      const a = r() * Math.PI * 2, sp = 3 + r() * 6;
      this.cv.push({ vx: Math.cos(a) * sp, vy: 7 + r() * 8, vz: Math.sin(a) * sp * 0.6 });
    }
  }
  /** returns the screen-flash strength (0..1) for this frame */
  update(t: number) {
    const u = t - this.t0, S = this.size;
    this.root.visible = u >= 0 && u < 9;
    if (!this.root.visible) return 0;
    const grow = u < 0.12 ? smooth(u / 0.12) : 1 - smooth((u - 0.18) / 0.42);
    this.ball.scale.setScalar(Math.max(0.001, 2.4 * S * grow)); this.ball.position.y = 1.6 * S;
    this.ball.visible = u < 0.62;
    const g = Math.max(0, 1 - u / 0.5);
    this.glow.scale.setScalar(16 * S * (0.4 + g)); this.glow.position.y = 2 * S; (this.glow.material as THREE.SpriteMaterial).opacity = g * 0.9;
    this.light.intensity = 900 * g * S;
    this.smoke.forEach((sp, i) => {
      const v = this.sv[i], w = u - v.delay;
      sp.visible = w > 0;
      const k = 1 - Math.exp(-w * 1.4);
      sp.position.set(v.dx * (0.4 + k), 1 + v.vy * k * 2.4 * S, v.dz);
      sp.scale.setScalar(v.size * S * (0.5 + k * 1.3));
      (sp.material as THREE.SpriteMaterial).opacity = 0.62 * smooth(w / 0.15) * (1 - smooth((w - 3.5) / 5));
    });
    this.clods.forEach((m, i) => {
      const v = this.cv[i];
      m.visible = u > 0.05 && u < 1.6;
      m.position.set(v.vx * u, 1 + v.vy * u - 0.5 * 9.8 * u * u * 1.4, v.vz * u);
      if (m.position.y < 0) m.visible = false;
      m.rotation.set(u * 5 + i, u * 3, 0);
    });
    return u < 0.2 ? [0.55, 0.8, 0.7, 0.5, 0.3, 0.15][Math.min(5, Math.floor(u / 0.034))] : 0;
  }
}

/** A line that draws itself along a closed or open path of 3D points (the "This is a ..." outline). */
export class Outline {
  root = new THREE.Group();
  private segs: { mesh: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; start: number; len: number }[] = [];
  private total = 0;
  constructor(pts: [number, number, number][], closed = true, public thick = 0.05, color = 0xfac69e) {
    const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false });
    const P = pts.map((p) => new THREE.Vector3(...p));
    const n = closed ? P.length : P.length - 1;
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % P.length], len = a.distanceTo(b);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
      this.segs.push({ mesh, a, b, start: this.total, len }); this.total += len; this.root.add(mesh);
    }
  }
  /** p = how much is drawn (0..1), alpha = fade for the exit */
  set(p: number, alpha = 1) {
    this.root.visible = p > 0.001 && alpha > 0.01;
    const drawn = this.total * clamp01(p), th = this.thick * (0.4 + 0.6 * alpha);
    for (const s of this.segs) {
      const l = Math.min(s.len, Math.max(0, drawn - s.start));
      s.mesh.visible = l > 0.001;
      if (!s.mesh.visible) continue;
      const dir = s.b.clone().sub(s.a).normalize();
      // extend by half a thickness at both ends so corners close
      const mid = s.a.clone().addScaledVector(dir, l / 2);
      s.mesh.position.copy(mid);
      s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      s.mesh.scale.set(l + th, th, th);
    }
  }
}

/** A heap of loose soil that grows with `amount` (0..1). */
export const dirtPile = (seed = 3) => {
  const r = rng(seed);
  const ico = new THREE.IcosahedronGeometry(1, 4); ico.deleteAttribute("normal");
  const g = mergeVertices(ico, 1e-4);                     // shared corners, so the heap shades as one soft surface, not as facets
  const p = g.attributes.position as THREE.BufferAttribute;
  const off = Array.from({ length: 12 }, () => [r() * 6, r() * 6, r() * 6, 0.5 + r() * 2.5]);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let n = 0; for (const o of off) n += Math.sin(x * o[3] + o[0]) * Math.sin(y * o[3] + o[1]) * Math.sin(z * o[3] + o[2]);
    const k = 1 + 0.07 * n;
    p.setXYZ(i, x * k, Math.max(0, y) * k * 0.55, z * k * 0.85);
  }
  g.computeVertexNormals();
  const tex = soilTex(17, [150, 74, 54]); tex.map.repeat.set(1.4, 1.4);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex.map, bumpMap: tex.bump, bumpScale: 1.2, roughness: 1 }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
};
