// Small things that live in the world: lamps, termite mounds, beds, a cooking pot, a hammock, a frog, water, arrows,
// smoke that fills tunnels, mist, a river. All built from code.
import * as THREE from "three";
import { rng, puffTex, soilTex, woodTex } from "./tex";
import { clamp01, smooth } from "./fx";

let _puff: THREE.Texture | null = null;
const puff = () => (_puff ??= puffTex(9));

/** oil lamp: a bright bulb, a soft glow and a warm point light. `level` 0..1 */
export class Lamp {
  root = new THREE.Group();
  private bulb: THREE.Mesh; private glow: THREE.Sprite; light: THREE.PointLight;
  constructor(x: number, y: number, z = -0.35, private power = 8) {
    this.root.position.set(x, y, z);
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff3d0, toneMapped: false, fog: false }));
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: 0xffb060, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.light = new THREE.PointLight(0xffa860, 0, 5.5, 1.7);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.05, 8), new THREE.MeshStandardMaterial({ color: 0x3a3028 })); base.position.y = -0.05;
    this.root.add(this.bulb, this.glow, this.light, base);
  }
  set(level: number, t = 0) {
    const fl = level * (0.93 + 0.07 * Math.sin(t * 23) * Math.sin(t * 7.3));
    this.root.visible = level > 0.001;
    this.bulb.scale.setScalar(0.35 + 0.65 * fl);
    this.glow.scale.setScalar(0.1 + 0.62 * fl); (this.glow.material as THREE.SpriteMaterial).opacity = 0.42 * fl;
    this.light.intensity = this.power * fl;
  }
}

export const termiteMound = (seed = 1, h = 1.15) => {
  const r = rng(seed);
  const g = new THREE.ConeGeometry(0.42, h, 14, 8);
  const p = g.attributes.position as THREE.BufferAttribute;
  const o = [r() * 6, r() * 6, r() * 6];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.16 * Math.sin(y * 9 + o[0]) * Math.sin(Math.atan2(z, x) * 3 + o[1]) + 0.08 * Math.sin(y * 21 + o[2]);
    p.setXYZ(i, x * k, y + h / 2, z * k);
  }
  g.computeVertexNormals();
  const tex = soilTex(23, [176, 104, 62]); tex.map.repeat.set(2, 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex.map, bumpMap: tex.bump, bumpScale: 1.5, roughness: 1 }));
  m.castShadow = true;
  return m;
};

export const bed = (white = false) => {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.5), new THREE.MeshStandardMaterial({ color: white ? 0xd9d6cc : 0x8a7a55, roughness: 0.9 })); frame.position.y = 0.08;
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.48), new THREE.MeshStandardMaterial({ color: white ? 0xf2f0ea : 0xcfc39c, roughness: 1 })); sheet.position.y = 0.185;
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.36), new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 1 })); pillow.position.set(-0.2, 0.23, 0);
  g.add(frame, sheet, pillow);
  return g;
};

/** cooking pot on three stones with a small fire; `rice` shows a white heap on top */
export const cookPot = (rice = false) => {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.72), new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.6, metalness: 0.3 }));
  pot.position.y = 0.2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.014, 8, 20), new THREE.MeshStandardMaterial({ color: 0x38383c, roughness: 0.5, metalness: 0.4 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.285;
  g.add(pot, rim);
  if (rice) { const heap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 1 })); heap.position.y = 0.275; heap.scale.y = 0.6; g.add(heap); }
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 8), new THREE.MeshBasicMaterial({ color: 0xff7a2a, toneMapped: false })); fire.position.y = 0.07; fire.name = "fire";
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.11, 8), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false })); core.position.y = 0.06;
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0x77706a, roughness: 1 })); const a = (i / 3) * Math.PI * 2; s.position.set(Math.cos(a) * 0.12, 0.03, Math.sin(a) * 0.12); g.add(s); }
  g.add(fire, core);
  return g;
};

/** a hammock slung between two points: a crescent of cloth seen from the side, with a little depth */
export const hammock = (a: [number, number, number], b: [number, number, number], sag = 0.5) => {
  const N = 24, sh = new THREE.Shape();
  const top = (u: number) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 0.45 * 4 * u * (1 - u)];
  const bot = (u: number) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u) - 0.03];
  for (let i = 0; i <= N; i++) { const [x, y] = top(i / N); if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y); }
  for (let i = N; i >= 0; i--) { const [x, y] = bot(i / N); sh.lineTo(x, y); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false });
  g.translate(0, 0, a[2] - 0.15);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xa9b890, roughness: 1 }));
  // scale pops happen about the hammock's own middle, not the world origin
  const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2 - sag * 0.5;
  g.translate(-cx, -cy, -a[2]); m.position.set(cx, cy, a[2]);
  return m;
};

export const frog = () => {
  const g = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: 0x5fae3a, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), green); body.scale.set(1.15, 0.72, 1); body.position.y = 0.045;
  g.add(body);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf4f4e8, roughness: 0.4 })); eye.position.set(0.045, 0.095, 0.035 * sx);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0x101010 })); pupil.position.set(0.062, 0.1, 0.04 * sx);
    const leg = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), green); leg.scale.set(1.3, 0.5, 0.8); leg.position.set(-0.045, 0.02, 0.07 * sx);
    g.add(eye, pupil, leg);
  }
  return g;
};

/** still water filling rectangles (x0,x1,yBottom) up to a level that can rise */
export class Water {
  root = new THREE.Group();
  private boxes: { mesh: THREE.Mesh; x0: number; x1: number; yb: number }[] = [];
  constructor(rects: { x0: number; x1: number; yb: number }[], private depth = 0.7) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x2f4a3c, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.93 });
    for (const r of rects) { const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat); this.boxes.push({ mesh, ...r }); this.root.add(mesh); }
  }
  set(level: number) {
    for (const b of this.boxes) {
      const h = level - b.yb; b.mesh.visible = h > 0.005;
      if (!b.mesh.visible) continue;
      b.mesh.scale.set(b.x1 - b.x0, h, this.depth - 0.02); b.mesh.position.set((b.x0 + b.x1) / 2, b.yb + h / 2, -this.depth / 2);
    }
  }
}

/** white arrows that travel along a path (air, gas). `p` = how far the stream has reached (0..1), `t` animates them */
export class Arrows {
  root = new THREE.Group();
  private arrows: THREE.Mesh[] = []; private pts: THREE.Vector3[]; private lens: number[] = []; private total = 0;
  constructor(pts: [number, number, number][], n = 4, size = 0.3, color = 0xf2f6ff) {
    this.pts = pts.map((p) => new THREE.Vector3(...p));
    for (let i = 0; i < this.pts.length - 1; i++) { const l = this.pts[i].distanceTo(this.pts[i + 1]); this.lens.push(l); this.total += l; }
    const s = new THREE.Shape();
    s.moveTo(0, 0.5); s.lineTo(0.5, -0.05); s.lineTo(0.2, -0.05); s.lineTo(0.2, -0.5); s.lineTo(-0.2, -0.5); s.lineTo(-0.2, -0.05); s.lineTo(-0.5, -0.05); s.closePath();
    const geo = new THREE.ShapeGeometry(s);
    const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat.clone()); m.scale.setScalar(size); this.arrows.push(m); this.root.add(m); }
  }
  private at(d: number, out: THREE.Vector3) {
    let acc = 0;
    for (let i = 0; i < this.lens.length; i++) {
      if (d <= acc + this.lens[i] || i === this.lens.length - 1) { const u = clamp01((d - acc) / this.lens[i]); out.copy(this.pts[i]).lerp(this.pts[i + 1], u); return Math.atan2(this.pts[i + 1].y - this.pts[i].y, this.pts[i + 1].x - this.pts[i].x); }
      acc += this.lens[i];
    }
    return 0;
  }
  set(alpha: number, t: number, speed = 2.2) {
    this.root.visible = alpha > 0.01;
    const v = new THREE.Vector3();
    this.arrows.forEach((m, i) => {
      const d = (((t * speed + (i / this.arrows.length) * this.total) % this.total) + this.total) % this.total;
      const ang = this.at(d, v);
      m.position.copy(v); m.rotation.z = ang - Math.PI / 2;
      const edge = Math.min(d, this.total - d) / 0.35;
      (m.material as THREE.MeshBasicMaterial).opacity = alpha * clamp01(edge);
    });
  }
}

/** smoke or gas that fills a run of tunnel: puffs along a path, revealed up to `reach` metres */
export class Trail {
  root = new THREE.Group();
  private puffs: { sp: THREE.Sprite; d: number; base: THREE.Vector3; size: number; ph: number }[] = [];
  total = 0;
  constructor(pts: [number, number, number][], step = 0.28, size = 0.95, color = 0x8f9296, seed = 4, private opacity = 0.5) {
    const r = rng(seed), P = pts.map((p) => new THREE.Vector3(...p));
    for (let i = 0; i < P.length - 1; i++) {
      const len = P[i].distanceTo(P[i + 1]), n = Math.max(1, Math.round(len / step));
      for (let k = 0; k < n; k++) {
        const base = P[i].clone().lerp(P[i + 1], (k + r()) / n);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color, transparent: true, depthWrite: false, fog: false, rotation: r() * 6 }));
        this.puffs.push({ sp, d: this.total + (len * k) / n, base, size: size * (0.75 + r() * 0.6), ph: r() * 6 }); this.root.add(sp);
      }
      this.total += len;
    }
  }
  set(reach: number, t: number, alpha = 1) {
    this.root.visible = reach > 0.01 && alpha > 0.01;
    for (const p of this.puffs) {
      const a = smooth((reach - p.d) / 0.8) * alpha;
      p.sp.visible = a > 0.01;
      p.sp.position.set(p.base.x + 0.07 * Math.sin(t * 1.3 + p.ph), p.base.y + 0.05 * Math.sin(t * 1.7 + p.ph * 2), p.base.z);
      p.sp.scale.setScalar(p.size * (0.9 + 0.12 * Math.sin(t * 0.9 + p.ph)));
      (p.sp.material as THREE.SpriteMaterial).opacity = this.opacity * a;
    }
  }
}

/** a rising column of smoke (cooking fire seen from far away) or, with `flat`, a low spreading mist */
export class Plume {
  root = new THREE.Group();
  private ps: { sp: THREE.Sprite; ph: number; dx: number; dz: number; size: number }[] = [];
  constructor(n = 26, color = 0xe9ecee, seed = 6, private flat = false, private height = 16, private opacity = 0.5) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color, transparent: true, depthWrite: false, fog: false, rotation: r() * 6 }));
      this.ps.push({ sp, ph: r(), dx: r() - 0.5, dz: r() - 0.5, size: 0.7 + r() * 0.8 }); this.root.add(sp);
    }
  }
  set(amount: number, t: number) {
    this.root.visible = amount > 0.01;
    for (const p of this.ps) {
      const u = (((t * (this.flat ? 0.07 : 0.16) + p.ph) % 1) + 1) % 1;
      if (this.flat) {
        p.sp.position.set(p.dx * 9 * (0.3 + u), 0.25 + 0.25 * p.size, p.dz * 5 - 1.5);
        p.sp.scale.set(3.4 * p.size * (0.6 + u), 0.9 * p.size, 1);
        (p.sp.material as THREE.SpriteMaterial).opacity = this.opacity * amount * Math.sin(Math.PI * u);
      } else {
        p.sp.position.set(p.dx * (0.3 + 2.6 * u) + 1.2 * u * u, u * this.height, p.dz * (0.3 + 1.5 * u));
        p.sp.scale.setScalar((0.5 + 3.6 * u) * p.size);
        (p.sp.material as THREE.SpriteMaterial).opacity = this.opacity * amount * smooth(u / 0.08) * (1 - smooth((u - 0.55) / 0.45));
      }
    }
  }
}

export const hose = (pts: [number, number, number][], radius = 0.035) => {
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 30, radius, 8, false), new THREE.MeshStandardMaterial({ color: 0x2c2f2c, roughness: 0.7 }));
  m.castShadow = true; return m;
};

export const basket = () => {
  const g = new THREE.Group();
  const wood = woodTex(8);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.2, 14, 1, true), new THREE.MeshStandardMaterial({ map: wood, color: 0xd8b98a, roughness: 1, side: THREE.DoubleSide }));
  const soil = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x7a3a28, roughness: 1 })); soil.scale.y = 0.5; soil.position.y = 0.08; soil.name = "soil";
  g.add(b, soil); return g;
};

export const river = (x0: number, x1: number, zFar = -60) => {
  const g = new THREE.Group();
  const w = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, -zFar + 0.02), new THREE.MeshStandardMaterial({ color: 0x3f6a72, roughness: 0.15, metalness: 0.2 }));
  w.rotation.x = -Math.PI / 2; w.position.set((x0 + x1) / 2, 0.015, zFar / 2); w.receiveShadow = true;
  g.add(w); return g;
};
