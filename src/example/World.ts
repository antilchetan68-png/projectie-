// The example short, "How a Pile of Snow Becomes an Igloo": its world.
// We look at the back half of the igloo: it is cut open along z = 0 like the ground. The snowpack below is the Earth
// block with a snow look; the entrance tunnel is three cavities in it. For a new short replace everything here with
// that story's world, and keep the shape: constants at the top, cavities(t), camera keys, the class with update() and check().
import * as THREE from "three";
import { Earth, Cavity } from "../engine/earth";
import { Actor, Kit, Look, travel } from "../engine/actor";
import { Outline, dirtPile, applyCamera, CamKey, ramp, smooth, smoother, lerp, easeOutBack, clamp01 } from "../engine/fx";
import { Lamp, cookPot, Arrows, Trail, Plume } from "../engine/props";
import { skyTex, snowTex, snowGroundTex, furTex, puffTex, rng } from "../engine/tex";
import { lump, scatter, Footprints, rug, sled, spear, knife, rack, sack, detailReport } from "../engine/detail";
import { actorInside, actorOnGround, actorNotBuried, outlineFits, outlineSymmetric, outlineSmooth, cameraClear, cavitiesValid } from "../engine/checks";
import { C, SECONDS } from "./story";

// ---------- the dome: a paraboloid (steeper sides than a half ball), 7 rows of bricks and a cap
const R0 = 1.5, TH = 0.26, H = 2.05, HB = 0.2565;
const rIn = (y: number) => R0 * Math.sqrt(Math.max(0.03, 1 - y / H));
const P = (th: number, r: number, y: number) => [r * Math.cos(th), y, -r * Math.sin(th)] as [number, number, number];

/** a brick of a round wall: between two heights and two angles, inner and outer radius given at bottom and top */
const wedge = (ri0: number, ro0: number, ri1: number, ro1: number, y0: number, y1: number, t0: number, t1: number, segs = 4) => {
  const pos: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let s = 0; s < segs; s++) {
    const a = t0 + ((t1 - t0) * s) / segs, b = t0 + ((t1 - t0) * (s + 1)) / segs;
    quad(P(a, ro0, y0), P(b, ro0, y0), P(b, ro1, y1), P(a, ro1, y1));     // outside
    quad(P(b, ri0, y0), P(a, ri0, y0), P(a, ri1, y1), P(b, ri1, y1));     // inside
    quad(P(a, ri1, y1), P(a, ro1, y1), P(b, ro1, y1), P(b, ri1, y1));     // top
    quad(P(a, ro0, y0), P(a, ri0, y0), P(b, ri0, y0), P(b, ro0, y0));     // bottom
  }
  quad(P(t0, ri0, y0), P(t0, ro0, y0), P(t0, ro1, y1), P(t0, ri1, y1));   // the two ends
  quad(P(t1, ro0, y0), P(t1, ri0, y0), P(t1, ri1, y1), P(t1, ro1, y1));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const uv: number[] = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 0.4 + pos[i + 2] * 0.4, pos[i + 1] * 0.5);
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
};

type Brick = { mesh: THREE.Mesh; at: number; row: number };

// the sleeping bench, in one place: the mesh, the outline and the checks all read these
const BENCH = { x0: 0.02, x1: 1.28, y1: 0.5, depth: 1.0 };
// the cap brick: one set of numbers for the brick and for the outline around it
const CAP = { y0: 2.03, y1: 2.26, r0: 0.52, r1: 0.44 };
/** the outside of the dome in the cut plane: up the left side, over the cap, down the right side. Built from rIn(), the
 *  same function the bricks are made from, and mirrored point for point so it can not be lopsided. */
const domeOutline = (gap = 0.02): [number, number, number][] => {
  const left: [number, number][] = [];
  for (let y = 0; y < CAP.y0; y += 0.05) left.push([-(rIn(y) + TH + gap), y]);
  left.push([-(CAP.r0 + gap), CAP.y0], [-(CAP.r1 + gap), CAP.y1 + gap]);
  const right = left.map(([x, y]) => [-x, y] as [number, number]).reverse();
  return [...left, ...right].map(([x, y]) => [x, y, 0.04] as [number, number, number]);
};

const cavities = (t: number): Cavity[] => {
  const out: Cavity[] = [];
  const q = smooth(ramp(t, C.cut + 0.3, C.packed + 0.3));                                  // the pit the bricks are cut from
  if (q > 0) out.push({ x0: 2.9, x1: 4.3, y0: -0.02 - 0.6 * q, y1: 0 });
  const pit = smooth(ramp(t, C.tunnel + 0.2, C.tunnel + 0.9)), run = smooth(ramp(t, C.tunnel + 0.7, C.lower + 0.2)), up = smooth(ramp(t, C.lower, C.lower + 0.7));
  if (pit > 0) out.push({ x0: -4.4, x1: -3.6, y0: -0.02 - 0.98 * pit, y1: 0 });           // entrance tunnel: down, along, up into the floor
  if (run > 0) out.push({ x0: -3.6, x1: lerp(-3.6, -1.05, run), y0: -1.0, y1: -0.25 });
  if (up > 0) out.push({ x0: -1.05, x1: -0.45, y0: -1.0, y1: lerp(-0.25, 0, up) });
  return out;
};

const CAM: CamKey[] = [
  { t: 0, pos: [-1.4, 1.9, 9.5], look: [0.3, 0.9, 0] },
  { t: C.crumble - 0.2, move: 2.5, pos: [-1.1, 1.8, 9.0], look: [0.3, 0.9, 0] },
  { t: C.crumble + 0.7, move: 0.8, pos: [-0.3, 1.4, 7.0], look: [0.4, 0.7, 0] },
  { t: C.cut - 0.1, move: 1.4, pos: [-0.2, 1.4, 6.8], look: [0.4, 0.7, 0] },
  { t: C.cut + 0.9, move: 1.0, pos: [2.4, 1.7, 8.0], look: [3.0, 0.5, -0.2] },
  { t: C.straight - 0.1, move: 1.6, pos: [2.5, 1.6, 7.7], look: [3.0, 0.5, -0.2] },
  { t: C.straight + 0.85, move: 0.95, pos: [-0.6, 1.9, 9.0], look: [0, 1.0, -0.2] },
  { t: C.spiral - 0.1, move: 1.3, pos: [-0.8, 1.9, 8.8], look: [0, 1.0, -0.2] },
  { t: C.last + 0.4, move: C.last + 0.5 - C.spiral, pos: [2.2, 2.4, 8.6], look: [0, 1.1, -0.4] },      // slow arc while the spiral rises
  { t: C.dome + 0.5, move: 1.0, pos: [0, 1.5, 9.6], look: [0, 1.15, 0] },
  { t: C.wind - 0.1, move: 0.9, pos: [0, 1.5, 9.4], look: [0, 1.15, 0] },
  { t: C.wind + 0.85, move: 0.95, pos: [-3.2, 1.4, 7.6], look: [-1.2, 0.8, -0.2] },
  { t: C.tunnel + 0.1, move: 1.0, pos: [-3.3, 1.4, 7.4], look: [-1.2, 0.8, -0.2] },
  { t: C.tunnel + 1.1, move: 1.0, pos: [-2.2, 0.6, 9.6], look: [-2.0, 0.25, 0] },
  { t: C.floor - 0.1, move: 4.5, pos: [-2.0, 0.6, 9.2], look: [-1.9, 0.25, 0] },
  { t: C.floor + 0.85, move: 0.95, pos: [0.5, 1.1, 6.6], look: [0.45, 0.8, -0.2] },
  { t: C.breath - 0.1, move: 5.0, pos: [0.6, 1.1, 6.3], look: [0.5, 0.8, -0.2] },
  { t: C.breath + 0.9, move: 1.0, pos: [0.2, 1.4, 7.8], look: [0.15, 1.1, -0.2] },
  { t: C.poke + 0.9, move: 0.9, pos: [0.9, 1.9, 5.8], look: [0.75, 1.6, -0.1] },
  { t: C.dark - 0.1, move: 1.6, pos: [0.95, 1.9, 5.6], look: [0.75, 1.6, -0.1] },
  { t: C.dark + 0.8, move: 0.9, pos: [0.2, 1.3, 8.2], look: [0.2, 1.05, -0.2] },
  { t: C.slab + 0.9, move: 0.9, pos: [4.4, 1.3, 5.6], look: [0.9, 0.85, -0.5] },
  { t: C.lamp - 0.1, move: 2.2, pos: [4.5, 1.3, 5.4], look: [0.9, 0.85, -0.5] },
  { t: C.lamp + 0.95, move: 1.05, pos: [0.3, 1.1, 6.2], look: [0.3, 0.9, -0.2] },
  { t: C.shell - 0.1, move: 2.0, pos: [0.25, 1.1, 6.0], look: [0.25, 0.9, -0.2] },
  { t: C.shell + 1.0, move: 1.1, pos: [-0.6, 1.6, 10.8], look: [-0.3, 1.1, 0] },
  { t: C.shape - 0.1, move: 2.0, pos: [-0.6, 1.6, 10.6], look: [-0.3, 1.1, 0] },
  { t: C.shape + 0.9, move: 1.0, pos: [0, 1.4, 9.4], look: [0, 1.15, 0] },
  { t: C.add - 0.1, move: 7.0, pos: [0, 1.45, 9.0], look: [0, 1.15, 0] },
  { t: C.add + 0.85, move: 0.95, pos: [-1.0, 0.5, 8.8], look: [-1.0, 0.2, 0] },
  { t: C.congrats - 0.25, move: 3.0, pos: [-1.0, 0.55, 8.5], look: [-1.0, 0.2, 0] },
  { t: C.congrats + 0.9, move: 1.15, pos: [-5.2, 2.4, 11.5], look: [-0.9, 0.9, -0.4] },
  { t: SECONDS, move: 3.0, pos: [-4.8, 2.3, 11.2], look: [-0.9, 0.9, -0.4] },
];

const BUILDER: Look = { top: 0x8a5a3a, bottom: 0x5d4b3c, skin: 0xcfa27a, shoes: 0x3b2f28, hat: "hood", hatColor: 0x8a5a3a, height: 1.68, cuffs: 0xd8c8b0, mitts: 0x4a3526, belt: 0x3b2f28 };

/** blowing snow: streaks that cross the frame from left to right */
class Streaks {
  root = new THREE.Group();
  private ps: { sp: THREE.Sprite; y: number; z: number; ph: number; sp_: number }[] = [];
  constructor(n = 80, seed = 3) {
    const r = rng(seed), tex = puffTex(9);
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, depthWrite: false, fog: false }));
      this.ps.push({ sp, y: 0.05 + r() * r() * 3.2, z: -4 + r() * 5.5, ph: r(), sp_: 7 + r() * 6 }); this.root.add(sp);
    }
  }
  set(amount: number, t: number, cx: number) {
    this.root.visible = amount > 0.01;
    for (const p of this.ps) {
      const u = (((t * p.sp_) / 18 + p.ph) % 1 + 1) % 1;
      p.sp.position.set(cx - 9 + u * 18, p.y + 0.15 * Math.sin(u * 9 + p.ph * 20), p.z);
      p.sp.scale.set(2.2 + p.sp_ * 0.16, 0.1, 1);
      (p.sp.material as THREE.SpriteMaterial).opacity = 0.9 * amount * Math.sin(Math.PI * u);
    }
  }
}

/** a sled dog asleep, curled up: built from a few rounded shapes */
const sledDog = () => {
  const g = new THREE.Group();
  const grey = new THREE.MeshStandardMaterial({ color: 0x7f8891, roughness: 1 }), white = new THREE.MeshStandardMaterial({ color: 0xeef1f4, roughness: 1 }), dark = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12), grey); body.scale.set(1.5, 0.72, 1.0); body.position.set(0, 0.14, 0);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), white); belly.scale.set(1.35, 0.5, 0.9); belly.position.set(0.02, 0.08, 0.06);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), grey); head.scale.set(1.15, 0.9, 1); head.position.set(-0.3, 0.13, 0.1);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), white); muzzle.scale.set(1.5, 0.8, 0.9); muzzle.position.set(-0.4, 0.09, 0.12);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), dark); nose.position.set(-0.485, 0.1, 0.125);
  g.add(body, belly, head, muzzle, nose);
  for (const sz of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 8), grey); ear.position.set(-0.27, 0.235, 0.1 + 0.055 * sz); ear.rotation.z = 0.2; g.add(ear);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.006), dark); eye.position.set(-0.36, 0.155, 0.1 + 0.07 * sz); g.add(eye);   // closed eyes
  }
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 14, Math.PI * 1.2), grey); tail.rotation.x = Math.PI / 2; tail.position.set(0.26, 0.1, 0.12); g.add(tail);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), white); tip.position.set(0.16, 0.1, 0.22); g.add(tip);
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
};

export class World {
  root = new THREE.Group();
  exposure = 0.7;
  private earth: Earth;
  private sun = new THREE.DirectionalLight(0xfff1dc, 2.7);
  private hemi = new THREE.HemisphereLight(0xdcebff, 0xc4d4ea, 1.05);
  private fog = new THREE.Fog(0xd4e3f3, 60, 420);
  private skyMat: THREE.MeshBasicMaterial;
  private stars: THREE.Points; private aurora: THREE.Sprite[] = [];
  private bricks: Brick[] = []; private key: THREE.Mesh; private doorBricks: Brick[] = [];
  private loose = dirtPile(4); private quarry: { mesh: THREE.Mesh; at: number; gone: number; home: THREE.Vector3 }[] = [];
  private streaks = new Streaks(130);
  private builder: Actor; private dancer: Actor;
  private bench: THREE.Mesh; private fur: THREE.Object3D; private pillow: THREE.Mesh; private kettle = cookPot(false); private dog = sledDog();
  private shellMat: THREE.MeshStandardMaterial; private iceSlab: THREE.Group; private beam: THREE.Mesh; private ventSlot: THREE.Mesh;
  private lamp = new Lamp(0.22, 0.62, -0.42, 4); private dish: THREE.Group; private inside = new THREE.PointLight(0xfff0d8, 0, 6, 1.6);
  private sled = sled(1.9, 0.55); private spear = spear(1.7); private knife = knife(0.5); private rack = rack(0.4, 0.7, [0x8a5a3a, 0xd8c8b0]); private tracks: Footprints[] = [];
  private haze: Trail; private vapor = new Plume(14, 0xf4f8fc, 21, false, 2.4, 0.5);
  private cold: Arrows; private warm: Arrows; private ventAir: Arrows; private pressL: Arrows; private pressR: Arrows;
  private domeOutline: [number, number, number][] = [];
  private benchOutline: [number, number, number][] = [];
  private oGap: Outline[]; private oDome: Outline; private oTrap: Outline; private oBench: Outline; private oVent: Outline; private oWin: Outline; private oBall: Outline; private oShape: Outline;

  constructor(kit: Kit) {
    const R = this.root;
    const snow = snowTex(51);
    this.earth = new Earth(220, 40, 160, 0.8, {
      face: snow, faceTile: 3, faceBump: 1.0, ground: snowGroundTex(52), groundTile: 10, band: 0,
      deepColor: [0.42, 0.6, 0.92], deepFrom: 0.05, deepTo: -2.6, strata: 0.4, wallColor: 0x8fabd2, farColor: 0xf4f8fd,
    });
    R.add(this.earth.root, this.hemi, this.sun, this.sun.target, this.inside);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 140;
    this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.sun.position.set(-6, 27, 40); this.sun.target.position.set(0, 0.5, -3);
    this.inside.position.set(0.2, 1.1, -0.5);
    this.skyMat = new THREE.MeshBasicMaterial({ map: skyTex("#2f6bb8", "#7fb0e2", "#d6e6f5", 0.5, 17), side: THREE.BackSide, fog: false, toneMapped: false });
    R.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), this.skyMat));
    // stars and aurora for the end
    const r = rng(99), sp: number[] = [];
    for (let i = 0; i < 500; i++) { const a = r() * Math.PI * 2, e = 0.08 + r() * 1.3, d = 800; sp.push(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    R.add(this.stars);
    const puff = puffTex(9);
    for (let i = 0; i < 7; i++) {
      const a = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: i % 2 ? 0x5dffb0 : 0x7af0d0, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      a.position.set(-150 + i * 48 + r() * 20, 70 + r() * 40, -330); a.scale.set(150, 60 + r() * 50, 1); this.aurora.push(a); R.add(a);
    }
    // far hills
    const hillMat = new THREE.MeshStandardMaterial({ color: 0xf2f6fc, roughness: 1 });
    for (let i = 0; i < 10; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), hillMat); h.scale.set(30 + r() * 40, 5 + r() * 9, 22 + r() * 20); h.position.set(-170 + i * 38 + r() * 14, -1.5, -95 - r() * 55); R.add(h); }

    // ---- bricks
    const brickMat = new THREE.MeshStandardMaterial({ map: snow.map, bumpMap: snow.bump, bumpScale: 0.6, color: 0xf3f7ff, roughness: 0.95, side: THREE.DoubleSide });
    // no two blocks are alike: four tints of the same snow, and each block sits a little in or out of the wall
    const tints = [0xf3f7ff, 0xe8effb, 0xfafcff, 0xe2ebf9].map((c) => { const m = brickMat.clone(); m.color.setHex(c); return m; });
    const jr = rng(77);
    for (let k = 0; k < 8; k++) {
      const y0 = k * HB, y1 = y0 + HB, ri0 = rIn(y0), ri1 = rIn(y1), m = Math.max(2, Math.round((Math.PI * ri0) / 0.56)), d = Math.PI / m, off = (k % 2) * 0.5;
      for (let j = 0; j <= m; j++) {
        const a = Math.max(0, (j - off) * d), b = Math.min(Math.PI, (j + 1 - off) * d);
        if (b - a < 0.05) continue;
        const gap = 0.012, jit = -0.006 + jr() * 0.018;
        const mesh = new THREE.Mesh(wedge(ri0 + jit, ri0 + TH + jit, ri1 + jit, ri1 + TH + jit, y0 + 0.006, y1 - 0.006, a + (a > 0 ? gap : 0), b - (b < Math.PI ? gap : 0)), tints[Math.floor(jr() * 4)]);
        mesh.castShadow = true; mesh.receiveShadow = true; R.add(mesh);
        const isDoor = k <= 3 && (a + b) / 2 > Math.PI - 0.42;
        const brick = { mesh, at: 0, row: k };
        (isDoor ? this.doorBricks : this.bricks).push(brick);
      }
    }
    // order: the first two rows go up as the "straight wall", the rest as the spiral; within a row from left to right
    const low = this.bricks.filter((b) => b.row <= 1), high = this.bricks.filter((b) => b.row > 1);
    low.forEach((b, i) => (b.at = C.straight + 0.1 + (i * (C.never - C.straight - 0.1)) / low.length));
    high.forEach((b, i) => (b.at = C.spiral + 0.15 + (i * (C.last - C.spiral - 0.35)) / high.length));
    this.doorBricks.forEach((b, i) => (b.at = C.lower + 0.15 + i * 0.14));
    this.key = new THREE.Mesh(wedge(0, CAP.r0, 0, CAP.r1, CAP.y0, CAP.y1, 0, Math.PI, 8), brickMat); this.key.castShadow = true; R.add(this.key);

    // ---- loose snow, the quarry bricks
    this.loose.material = new THREE.MeshStandardMaterial({ map: snow.map, color: 0xf6f9ff, roughness: 1 }); this.loose.position.set(0, -0.02, -0.7); R.add(this.loose);
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(lump(0.62, 0.3, 0.3, 0.008, 20 + i, 4, 1.2), tints[i % 4]); mesh.castShadow = true; mesh.receiveShadow = true; R.add(mesh);
      this.quarry.push({ mesh, at: C.cut + 0.7 + i * ((C.straight - C.cut - 1.0) / 6), gone: C.straight + 0.2 + i * 0.25, home: new THREE.Vector3(2.15 + (i % 2) * 0.05, 0.15 + Math.floor(i / 2) * 0.31, -0.5 - (i % 2) * 0.34) });
    }
    R.add(this.streaks.root);

    // ---- people
    this.builder = new Actor(kit, BUILDER); this.dancer = new Actor(kit, BUILDER); R.add(this.builder.root, this.dancer.root);

    // ---- inside: bench, fur, kettle, lamp, ice shell, window, vent
    this.bench = new THREE.Mesh(lump(BENCH.x1 - BENCH.x0, BENCH.y1, BENCH.depth, 0.01, 5, 8, 0.7), brickMat); this.bench.name = "sleeping platform"; this.bench.castShadow = true; this.bench.receiveShadow = true; R.add(this.bench);
    const fur = furTex(53); fur.repeat.set(2, 2);
    this.fur = rug(1.0, 0.84, fur); this.fur.name = "fur"; this.fur.position.set(0.66, BENCH.y1, -0.5);
    this.pillow = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.5, 4, 10), new THREE.MeshStandardMaterial({ map: fur, color: 0xd8c8b0, roughness: 1 })); this.pillow.rotation.x = Math.PI / 2; this.pillow.position.set(1.12, 0.62, -0.5);
    this.kettle.position.set(-0.2, 0, -0.42); this.dog.position.set(-2.35, -1.0, -0.42); this.kettle.name = "kettle"; this.dog.name = "sled dog";
    R.add(this.fur, this.pillow, this.kettle, this.dog, this.lamp.root);
    // the lamp: a stone bowl with a rim, oil in it and a wick along the front edge
    const stone = new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.9, side: THREE.DoubleSide });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.012, 6, 20), stone); rim.rotation.x = Math.PI / 2; rim.position.y = -0.017;
    const oil = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshStandardMaterial({ color: 0xe6d49a, roughness: 0.25 })); oil.rotation.x = -Math.PI / 2; oil.position.y = -0.032;
    const wick = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.012, 0.014), new THREE.MeshStandardMaterial({ color: 0x2a231c, roughness: 1 })); wick.position.set(0, -0.022, 0.085);
    this.dish = new THREE.Group(); this.dish.name = "lamp";
    this.dish.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), stone), rim, oil, wick); this.dish.position.set(0.22, 0.6, -0.42); R.add(this.dish);
    const prof: THREE.Vector2[] = []; for (let i = 0; i <= 24; i++) { const y = (H * i) / 24; prof.push(new THREE.Vector2(Math.max(0.02, rIn(y) - 0.014), y)); }
    this.shellMat = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0, side: THREE.BackSide, roughness: 0.9, depthWrite: false });
    R.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 28, Math.PI / 2, Math.PI), this.shellMat));
    const wy0 = 0.52, wy1 = 1.02, wa = 0.16, wb = 0.74;
    // the window: a slab of clear ice set in a frame of packed snow
    this.iceSlab = new THREE.Group(); this.iceSlab.name = "ice window";
    this.iceSlab.add(new THREE.Mesh(wedge(rIn(wy0) - 0.025, rIn(wy0) + TH + 0.025, rIn(wy1) - 0.025, rIn(wy1) + TH + 0.025, wy0, wy1, wa, wb),
      new THREE.MeshStandardMaterial({ color: 0x9fd6ff, transparent: true, opacity: 0.85, roughness: 0.05, emissive: 0x3f9be0, emissiveIntensity: 0.7, side: THREE.DoubleSide })));
    const frame = (y0: number, y1: number, a: number, b: number) => this.iceSlab.add(new THREE.Mesh(wedge(rIn(y0) - 0.04, rIn(y0) + TH + 0.04, rIn(y1) - 0.04, rIn(y1) + TH + 0.04, y0, y1, a, b, 2), tints[2]));
    frame(wy0 - 0.05, wy0, wa - 0.03, wb + 0.03); frame(wy1, wy1 + 0.05, wa - 0.03, wb + 0.03); frame(wy0, wy1, wa - 0.03, wa); frame(wy0, wy1, wb, wb + 0.03);
    R.add(this.iceSlab);
    this.beam = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.34), new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.beam.position.set(0.72, 0.42, -0.42); this.beam.rotation.z = 0.56; R.add(this.beam);
    const ang = Math.atan2(0.83, 1);
    this.ventSlot = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.085, 0.02), new THREE.MeshBasicMaterial({ color: 0x2b3c55 })); this.ventSlot.position.set(0.8, 1.665, 0.006); this.ventSlot.rotation.z = ang; R.add(this.ventSlot);
    this.vapor.root.position.set(0.96, 1.8, -0.05); R.add(this.vapor.root);
    this.haze = new Trail([[-1.0, 0.5, -0.5], [-0.3, 1.2, -0.5], [0.5, 1.5, -0.5], [0.9, 0.9, -0.5], [0.1, 0.6, -0.5]], 0.2, 0.9, 0x9aa4b4, 31, 0.3); R.add(this.haze.root);

    // ---- the camp around it: a loaded sled, a harpoon, the snow knife, a drying rack, loose snow, the builder's tracks
    this.sled.position.set(3.3, 0, -3.6); this.sled.rotation.y = 0.5;
    const load = rug(1.1, 0.4, fur, 0xd8c8b0, 9); load.position.set(-0.2, 0.135, 0); const bag = sack(4, 0x8a6a48); bag.scale.setScalar(0.8); bag.position.set(0.55, 0.13, 0); this.sled.add(load, bag);
    this.spear.position.set(2.45, -0.08, -3.2); this.spear.rotation.z = 0.1;
    this.knife.position.set(2.72, -0.06, -1.0); this.knife.rotation.z = -0.25; this.knife.name = "snow knife";
    this.rack.position.set(-0.2, 0, -1.05); this.rack.name = "drying rack";
    const lumpMat = new THREE.MeshStandardMaterial({ map: snow.map, color: 0xf7faff, roughness: 1 });
    // loose snow lies everywhere except on the dome, the paths, the two pits, the dancer's spot and the sled
    const clear = (x: number, z: number) => Math.hypot(x, z) > R0 + TH + 0.25 && !(z > -2.0 && x > 0 && x < 5.6) && !(z > -1.1 && x > -4.8 && x < -3.3) && Math.hypot(x + 3.1, z + 1.9) > 0.7 && Math.hypot(x - 3.3, z + 3.6) > 1.3;
    R.add(scatter(lumpMat, 230, { x0: -11, x1: 11, z0: -9, z1: -0.2 }, [0.05, 0.34], 7, clear));
    this.tracks = [new Footprints([[5.2, -1.08], [0.95, -0.82]]), new Footprints([[0.95, -0.82], [3.6, -1.22]]), new Footprints([[3.6, -1.22], [2.4, -1.66], [1.71, -1.4]])];
    R.add(this.sled, this.spear, this.knife, this.rack, ...this.tracks.map((k) => k.root));

    // ---- arrows and outlines
    this.cold = new Arrows([[-0.75, 0.9, 0.06], [-0.75, -0.62, 0.06], [-3.2, -0.62, 0.06]], 4, 0.26, 0x9fd4ff);
    this.warm = new Arrows([[0.75, 0.62, 0.06], [0.75, 1.5, 0.06]], 2, 0.26, 0xffb468);
    this.ventAir = new Arrows([[0.45, 1.38, 0.06], [0.8, 1.665, 0.06], [1.25, 2.05, 0.06]], 3, 0.2, 0xf2f6ff);
    const side = (sx: number) => { const pts: [number, number, number][] = []; for (let i = 0; i <= 8; i++) { const y = 2.0 - (2.0 * i) / 8; pts.push([sx * (rIn(y) + TH / 2), y, 0.06]); } return pts; };
    this.pressL = new Arrows(side(-1), 4, 0.22, 0xffffff); this.pressR = new Arrows(side(1), 4, 0.22, 0xffffff);
    R.add(this.cold.root, this.warm.root, this.ventAir.root, this.pressL.root, this.pressR.root);
    const topOf = (sx: number) => sx * (rIn(0.6) + TH / 2);
    this.oGap = [-1, 1].map((sx) => new Outline([[topOf(sx), 0.62, 0.04], [topOf(sx), 3.4, 0.04]], false, 0.045, 0xfac69e));
    this.domeOutline = domeOutline();
    this.oDome = new Outline(this.domeOutline, false, 0.05);
    this.oShape = new Outline(this.domeOutline, false, 0.05);
    const ball: [number, number, number][] = []; for (let i = 0; i <= 30; i++) { const a = Math.PI * (1 - i / 30); ball.push([Math.cos(a) * (R0 + TH), Math.sin(a) * (R0 + TH), 0.05]); }
    this.oBall = new Outline(ball, false, 0.04, 0xffffff);
    this.oTrap = new Outline([[-4.45, 0.02, 0.04], [-4.45, -1.05, 0.04], [-0.4, -1.05, 0.04], [-0.4, 0.02, 0.04], [-1.1, 0.02, 0.04], [-1.1, -0.2, 0.04], [-3.55, -0.2, 0.04], [-3.55, 0.02, 0.04]], true, 0.045);
    this.benchOutline = [[BENCH.x0 - 0.02, 0.0, 0.04], [BENCH.x0 - 0.02, BENCH.y1 + 0.02, 0.04], [BENCH.x1, BENCH.y1 + 0.02, 0.04], [BENCH.x1, 0.0, 0.04]];
    this.oBench = new Outline(this.benchOutline, true, 0.04);
    const vs = 0.17, vc = [0.8, 1.665];
    this.oVent = new Outline([[vc[0] - 0.24, vc[1] - vs, 0.04], [vc[0] + 0.24, vc[1] - vs, 0.04], [vc[0] + 0.24, vc[1] + vs, 0.04], [vc[0] - 0.24, vc[1] + vs, 0.04]].map(([x, y, z]) => { const dx = x - vc[0], dy = y - vc[1]; return [vc[0] + dx * Math.cos(ang) - dy * Math.sin(ang), vc[1] + dx * Math.sin(ang) + dy * Math.cos(ang), z] as [number, number, number]; }), true, 0.03);
    const wr = (y: number) => rIn(y) + TH + 0.05;
    this.oWin = new Outline([P(wa - 0.03, wr(wy0), wy0 - 0.03), P(wb + 0.03, wr(wy0), wy0 - 0.03), P(wb + 0.03, wr(wy1), wy1 + 0.03), P(wa - 0.03, wr(wy1), wy1 + 0.03)], true, 0.035);
    R.add(...this.oGap.map((o) => o.root), this.oDome.root, this.oShape.root, this.oBall.root, this.oTrap.root, this.oBench.root, this.oVent.root, this.oWin.root);
  }

  update(t: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    scene.fog = this.fog;
    this.earth.set(cavities(t));
    const fade = (t0: number, hold: number) => 1 - smooth(ramp(t, t0 + hold, t0 + hold + 0.3));

    // ---- dusk at the end: stars, aurora, a dark blue sky
    const night = smooth(ramp(t, C.congrats + 0.2, C.congrats + 1.6));
    this.sun.intensity = lerp(2.7, 0.35, night); this.sun.color.setRGB(lerp(1, 0.6, night), lerp(0.95, 0.72, night), lerp(0.86, 1, night));
    this.hemi.intensity = lerp(1.05, 0.34, night);
    this.fog.color.setRGB(lerp(0.83, 0.07, night), lerp(0.89, 0.1, night), lerp(0.95, 0.2, night));
    this.skyMat.color.setRGB(lerp(1, 0.1, night), lerp(1, 0.14, night), lerp(1, 0.3, night));
    (this.stars.material as THREE.PointsMaterial).opacity = night;
    this.aurora.forEach((a, i) => { (a.material as THREE.SpriteMaterial).opacity = night * (0.2 + 0.1 * Math.sin(t * 0.9 + i * 1.7)); });

    // ---- wind: strong at the start, again when it blows in through the door
    const wind = Math.max(1 - smooth(ramp(t, C.cut - 0.5, C.cut + 0.8)), smooth(ramp(t, C.wind - 0.2, C.wind + 0.3)) * (1 - smooth(ramp(t, C.lower + 0.3, C.lower + 1.4))), 0.25 * night);
    this.streaks.set(wind, t, cam.position.x * 0.5);

    // ---- loose pile that crumbles
    const crumble = smooth(ramp(t, C.lean, C.lean + 0.5)), cleared = smooth(ramp(t, C.cut - 0.3, C.cut + 0.6));
    const ps = 1 - cleared;
    this.loose.visible = ps > 0.01; this.loose.scale.set(lerp(1.15, 1.7, crumble) * ps, lerp(1.6, 0.4, crumble) * ps, 1.0 * ps);

    // ---- bricks cut from the pit, stacked, then used up
    for (const q of this.quarry) {
      const u = ramp(t, q.at, q.at + 0.3), gone = smooth(ramp(t, q.gone, q.gone + 0.25));
      q.mesh.visible = u > 0 && gone < 0.99;
      q.mesh.position.set(lerp(3.6, q.home.x, smooth(u)), lerp(-0.3, q.home.y, smooth(u)) + 0.5 * Math.sin(Math.PI * u), q.home.z);
      q.mesh.scale.setScalar(Math.max(0.001, 1 - gone));
    }
    // ---- the wall and the spiral: each brick drops into place on its time
    const place = (b: Brick) => { const u = ramp(t, b.at, b.at + 0.26); b.mesh.visible = u > 0; b.mesh.position.y = (1 - easeOutBack(u)) * 0.55; };
    this.bricks.forEach(place); this.doorBricks.forEach(place);
    const ku = ramp(t, C.last + 0.3, C.locks + 0.15); this.key.visible = ku > 0; this.key.position.y = (1 - smooth(ku)) * 1.1;
    this.oGap.forEach((o) => o.set(smoother(ramp(t, C.never - 0.05, C.never + 0.6)), fade(C.never, 1.0)));
    this.oDome.set(smoother(ramp(t, C.dome - 0.05, C.dome + 0.75)), fade(C.dome, 1.1));

    // ---- tunnel: cold air sinks into it
    this.cold.set(smooth(ramp(t, C.coldAir - 0.1, C.coldAir + 0.3)) * (1 - smooth(ramp(t, C.floor - 0.3, C.floor + 0.2))), t, 1.8);
    this.oTrap.set(smoother(ramp(t, C.trap - 0.05, C.trap + 0.7)), fade(C.trap, 1.3));

    // ---- bench, warm air
    const bu = smooth(ramp(t, C.bench + 0.25, C.bench + 0.9));
    this.bench.visible = bu > 0.01; this.bench.scale.set(1, Math.max(0.001, bu), 1); this.bench.position.set((BENCH.x0 + BENCH.x1) / 2, (BENCH.y1 / 2) * bu, -BENCH.depth / 2);
    this.warm.set(smooth(ramp(t, C.warm - 0.2, C.warm + 0.2)) * (1 - smooth(ramp(t, C.breath - 0.3, C.breath + 0.2))), t, 1.2);
    this.oBench.set(smoother(ramp(t, C.platform - 0.05, C.platform + 0.6)), fade(C.platform, 1.5));

    // ---- stale air, then the vent
    const stale = smooth(ramp(t, C.breath + 0.2, C.poke)) * (1 - smooth(ramp(t, C.hole + 0.5, C.vent + 0.8)));
    this.haze.set(this.haze.total, t, stale);
    const vent = easeOutBack(ramp(t, C.hole - 0.02, C.hole + 0.2));
    this.ventSlot.visible = vent > 0.01; this.ventSlot.scale.setScalar(Math.max(0.001, vent));
    this.ventAir.set(smooth(ramp(t, C.hole + 0.2, C.hole + 0.5)) * (1 - smooth(ramp(t, C.dark - 0.3, C.dark + 0.2))), t, 1.6);
    this.vapor.set(smooth(ramp(t, C.hole + 0.25, C.hole + 0.8)) * (0.35 + 0.65 * (1 - smooth(ramp(t, C.dark, C.dark + 1)))), t);
    this.oVent.set(smoother(ramp(t, C.vent - 0.05, C.vent + 0.5)), fade(C.vent, 1.0));

    // ---- dark inside, then the window; later the ice shell
    const darkness = smooth(ramp(t, C.dark - 0.1, C.dark + 0.5)) * (1 - smooth(ramp(t, C.ice, C.ice + 0.5)));
    const iced = smooth(ramp(t, C.melts, C.shell + 0.4));
    this.shellMat.color.setRGB(lerp(0, 0.62, iced), lerp(0, 0.82, iced), lerp(0, 1, iced));
    this.shellMat.opacity = Math.max(0.6 * darkness, 0.26 * iced); this.shellMat.roughness = lerp(0.9, 0.08, iced);
    const win = easeOutBack(ramp(t, C.ice - 0.05, C.ice + 0.22));
    this.iceSlab.visible = win > 0.01; this.iceSlab.scale.setScalar(Math.max(0.001, lerp(0.9, 1, win)));
    (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.16 * smooth(ramp(t, C.ice + 0.1, C.ice + 0.6)) * (1 - 0.6 * night);
    this.oWin.set(smoother(ramp(t, C.window - 0.05, C.window + 0.5)), fade(C.window, 1.2));

    // ---- the lamp
    const lit = smooth(ramp(t, C.light + 0.3, C.light + 0.7));
    this.lamp.set(lit * (0.9 + 0.4 * night), t); this.dish.visible = lit > 0.01 || t > C.lamp;
    this.inside.intensity = 1.1 * lit + 3.2 * night * lit;

    // ---- the shape: a half ball for comparison, then the real, steeper outline; bricks press down along it
    this.oBall.set(smoother(ramp(t, C.halfBall - 0.1, C.halfBall + 0.6)), fade(C.halfBall, C.chain - C.halfBall + 1.2));
    this.oShape.set(smoother(ramp(t, C.steeper - 0.1, C.steeper + 0.8)), fade(C.steeper, C.buckles - C.steeper + 0.8));
    const press = smooth(ramp(t, C.press - 0.2, C.press + 0.3)) * (1 - smooth(ramp(t, C.add - 0.3, C.add + 0.2)));
    this.pressL.set(press, t, 1.3); this.pressR.set(press, t, 1.3);

    // ---- fur, kettle, dog
    const pop = (o: THREE.Object3D, at: number, s = 1) => { const u = easeOutBack(ramp(t, at - 0.02, at + 0.2)); o.visible = u > 0.01; o.scale.setScalar(Math.max(0.001, u) * s); };
    pop(this.fur, C.fur); pop(this.pillow, C.fur + 0.08); pop(this.kettle, C.kettle, 1.15); pop(this.dog, C.dog, 1.25);
    // ---- tracks grow behind the builder; the knife and the rack arrive with their beats
    this.tracks[0].set(t * 2.9); this.tracks[1].set((t - C.cut) * 2.75); this.tracks[2].set((t - C.straight) * 3.2);
    pop(this.knife, C.cut + 0.2); pop(this.rack, C.kettle + 0.12);

    // ---- the builder
    const b = this.builder;
    b.root.visible = true;
    if (t < C.crumble) { const arrive = 1.5; if (t < arrive) travel(b, [[5.2, -1.0], [0.95, -0.75]], 0, 2.9, t, "Jog_Fwd_Loop"); else { b.root.position.set(0.95, 0, -0.75); b.root.rotation.y = -Math.PI / 2; b.pose("Crouch_Idle_Loop", t, "Idle_Loop", t, 1 - smooth(ramp(t, arrive, arrive + 0.4))); } }
    else if (t < C.cut) { b.root.position.set(0.95, 0, -0.75); b.root.rotation.y = -Math.PI / 2; b.pose("Idle_Loop", t, "Crouch_Idle_Loop", t, 1 - smooth(ramp(t, C.lean + 0.3, C.lean + 0.8))); }
    else if (t < C.straight) { const arrive = C.cut + 1.0; if (t < arrive) travel(b, [[0.95, -0.75], [3.6, -1.15]], C.cut, 2.75, t); else { b.root.position.set(3.6, 0, -1.15); b.root.rotation.y = 0.2; b.pose("Fixing_Kneeling", 1.0 + ((t - arrive) % 3), "Idle_Loop", t, 1 - smooth(ramp(t, arrive, arrive + 0.4))); } }
    else if (t < C.spiral - 0.2) travel(b, [[3.6, -1.15], [2.4, -1.6], [0.1, -0.75]], C.straight, 3.2, t);
    else if (t < C.floor) { b.root.position.set(0.1, 0, -0.75); b.root.rotation.y = Math.sin(t * 0.9) * 0.9 + 0.2; b.pose(t < C.wind ? "Interact" : "Idle_Loop", t * 0.9); }
    else if (t < C.bench + 0.6) { b.root.position.set(0.55, 0, -0.6); b.root.rotation.y = 0.3; b.pose("Crouch_Idle_Loop", t, "Idle_Loop", t, 1 - smooth(ramp(t, C.floor, C.floor + 0.5))); }
    else { const up = smooth(ramp(t, C.bench + 0.6, C.bench + 1.1)); b.root.position.set(lerp(0.55, 0.08, up), 0, lerp(-0.6, -0.5, up)); b.root.rotation.y = lerp(0.3, -Math.PI / 2, up); b.pose("Sitting_Idle_Loop", t, "Crouch_Idle_Loop", t, 1 - up); }
    const d = this.dancer; d.root.visible = t >= C.congrats + 0.5;
    if (d.root.visible) { d.root.position.set(-3.1, 0, -1.9); d.root.rotation.y = 0.7; d.root.scale.setScalar(easeOutBack(ramp(t, C.congrats + 0.5, C.congrats + 0.8))); d.pose("Dance_Loop", t); }

    applyCamera(cam, CAM, t, 0.005);
    void clamp01;
  }

  /** What is wrong at this moment? Called by the self-check for every quarter second of the film. */
  check(t: number, cam: THREE.PerspectiveCamera): string[] {
    const out: string[] = [];
    const cavs = cavities(t);
    out.push(...cavitiesValid(cavs));
    // once the dome is closed, the builder has to be inside it: no part of the body through the snow
    const domeOutside = (p: THREE.Vector3) => (p.y > H ? p.y - H : Math.hypot(p.x, p.z) - (rIn(Math.max(0, p.y)) - 0.02));
    if (t > C.locks + 0.4) out.push(...actorInside("the builder", "the dome", this.builder, domeOutside));
    out.push(...actorOnGround("the builder", this.builder, cavs, 0.8), ...actorOnGround("the dancer", this.dancer, cavs, 0.8));
    // the bench is solid snow: legs go over its edge, not through it
    if (this.bench.visible && t > C.bench + 1.2) out.push(...actorNotBuried("the builder", "the bench", this.builder, (p) => Math.min(p.x - BENCH.x0, BENCH.x1 - p.x, BENCH.y1 - p.y, -p.z, p.z + BENCH.depth)));
    out.push(...cameraClear(cam, cavs, 0.8));
    if (t < 0.01) {   // things that do not change over time are checked once
      out.push(...detailReport(this.root));                                    // every named thing is more than one bare shape
      const box = { x0: -(R0 + TH), x1: R0 + TH, y0: 0, y1: CAP.y1 };
      out.push(...outlineFits("sleeping platform", this.benchOutline, { x0: BENCH.x0, x1: BENCH.x1, y0: 0, y1: BENCH.y1 }, 0.05));
      out.push(...outlineFits("dome", this.domeOutline, box, 0.06), ...outlineSymmetric("dome", this.domeOutline), ...outlineSmooth("dome", this.domeOutline, 0.95));
    }
    return out;
  }
}
