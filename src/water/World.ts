// The water short, "Zameen ke neeche chhupa samandar": its world.
// A village well on dry ground, and the ground cut open below it like a model: topsoil, sand, cracked rock and a
// hard rock floor, with the hidden groundwater body resting on the rock. The well shaft, the rain that soaks in
// like a sponge, the straw-and-juice glass, the pumping warning and the concrete slab all happen in this one take.
// Coordinates and shape follow the example: constants at the top, cavities(t), camera keys, update() and check().
import * as THREE from "three";
import { Earth, Cavity } from "../engine/earth";
import { Actor, Kit, Look, travel } from "../engine/actor";
import { Outline, applyCamera, CamKey, ramp, smooth, smoother, lerp, easeOutBack, clamp01 } from "../engine/fx";
import { Arrows } from "../engine/props";
import { skyTex, soilTex, groundTex2, rng } from "../engine/tex";
import { lump, rbox, scatter, Footprints, bucket, detailReport } from "../engine/detail";
import { actorOnGround, outlineFits, cameraClear, cavitiesValid } from "../engine/checks";
import { C, SECONDS } from "./story";

// ---------- the cut-open underground window and its layers (one set of numbers, used by mesh, outline and checks)
const WIN = { x0: -4.3, x1: 4.3, y0: -4.6, y1: -0.02 };
const SOIL_Y = -0.70, SAND_Y = -1.55, ROCK_Y = -2.75;                    // layer boundaries under the surface
const AQUIFER = { x0: -4.0, x1: 4.0, yb: ROCK_Y + 0.03, full: -2.00 };  // groundwater body resting on the hard rock
const WELL = { x: 1.6, shaftX0: 1.22, shaftX1: 1.98, waterX0: 1.35, waterX1: 1.85 };
const SLAB0 = { x: -2.3, z: -1.45, w: 1.6, d: 0.62, slideTo: -3.55 };
const SPONGE_AT = [-0.9, -0.55] as [number, number];
const GLASS_AT = [2.78, -0.55] as [number, number];
const WELL_SPOT: [number, number] = [0.45, -0.95], DRY_SPOT: [number, number] = [-0.85, -0.85], GLASS_SPOT: [number, number] = [2.45, -0.95], PUMP_SPOT: [number, number] = [-2.95, -0.75], SLAB_SPOT: [number, number] = [-1.38, -0.78];

const cavities = (t: number): Cavity[] => {
  void t;
  return [{ x0: WIN.x0, x1: WIN.x1, y0: WIN.y0, y1: WIN.y1 }];
};

/** the groundwater level (metres): rain recharges it, pumping draws it down, the last rain brings it back */
const waterLevel = (t: number) =>
  -2.55
  + 0.13 * smooth(ramp(t, C.baarish + 1, C.sokh + 1.5))
  + 0.14 * smooth(ramp(t, C.mitti, C.guzarta + 1))
  + 0.28 * smooth(ramp(t, C.thehar, C.saal + 1))
  - 0.48 * smooth(ramp(t, C.chinta + 1, C.zyada + 0.5))
  + 0.33 * smooth(ramp(t, C.isliye + 1, C.matRoko + 1.5));

const CAM: CamKey[] = [
  { t: 0, pos: [-0.6, 1.7, 11.8], look: [0.2, -0.9, 0] },
  { t: C.sach, move: 1.2, pos: [-0.9, 0.7, 8.4], look: [-0.4, -1.7, 0] },
  { t: C.uparDekho + 1.2, move: 1.4, pos: [-1.6, 1.5, 8.0], look: [-1.3, -0.4, 0] },
  { t: C.baarish, move: 1.0, pos: [-1.7, 1.3, 8.6], look: [-1.2, -1.2, 0] },
  { t: C.mitti, move: 1.6, pos: [0.1, 0.3, 7.9], look: [0.0, -1.9, 0] },
  { t: C.thehar, move: 1.2, pos: [0.5, -0.1, 7.3], look: [0.3, -2.3, 0] },
  { t: C.bhandaar, move: 1.4, pos: [0.2, 0.5, 9.2], look: [0, -2.0, 0] },
  { t: C.kuaanKhoda, move: 1.2, pos: [1.8, 0.9, 7.8], look: [1.6, -1.3, 0] },
  { t: C.straw - 1.2, move: 1.0, pos: [2.7, 1.3, 6.9], look: [2.7, -0.4, 0] },
  { t: C.dharti, move: 1.6, pos: [0.4, 1.1, 11.2], look: [0.4, -1.5, 0] },
  { t: C.suno, move: 1.2, pos: [-0.8, 0.7, 8.8], look: [-0.6, -2.1, 0] },
  { t: C.chinta, move: 1.4, pos: [-2.9, 1.3, 8.0], look: [-2.8, -0.9, 0] },
  { t: C.punjab, move: 1.2, pos: [-1.2, 0.9, 9.4], look: [-1.2, -1.7, 0] },
  { t: C.isliye, move: 1.4, pos: [-1.5, 1.4, 8.4], look: [-1.5, -1.1, 0] },
  { t: C.concrete, move: 1.0, pos: [-1.9, 1.1, 7.6], look: [-1.8, -1.0, 0] },
  { t: C.badhaai, move: 1.8, pos: [-0.4, 1.6, 11.6], look: [0, -1.3, 0] },
  { t: C.yaad, move: 1.4, pos: [1.2, 1.3, 9.2], look: [1.0, -0.9, 0] },
  { t: SECONDS, move: 2.0, pos: [1.0, 1.4, 9.6], look: [0.9, -1.0, 0] },
];

const VILLAGER: Look = { top: 0xd97b3f, bottom: 0x8a6f4d, skin: 0xb07a52, shoes: 0x4b3626, hat: "hair", hatColor: 0x1c1713, height: 1.70, belt: 0x5a3a22, cuffs: 0xe8dcc0, collar: 0x8a3b2a };
const DANCER_LOOK: Look = { top: 0x3f7fbf, bottom: 0x6b5a44, skin: 0xb07a52, shoes: 0x4b3626, hat: "hair", hatColor: 0x1c1713, height: 1.68, belt: 0x3a2c1c, cuffs: 0xd8c8b0, collar: 0xf2c33c };

/** a wetting front: a translucent slab anchored at its top (yTop) that grows downward as scale.y grows */
const wetBox = (x0: number, x1: number, yTop: number, yBot: number, color: number, opacity: number, z = -0.09) => {
  const g = new THREE.BoxGeometry(x1 - x0, 1, 0.10); g.translate(0, -0.5, 0);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.4, depthWrite: false }));
  m.position.set((x0 + x1) / 2, yTop, z); m.userData.full = yTop - yBot; m.scale.y = 0.001;
  return m;
};

/** a zigzag crack of thin dark segments on the cut face */
const crack = (pts: [number, number][], z = -0.125) => {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x38302a, roughness: 1 });
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], len = Math.hypot(bx - ax, by - ay);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(len + 0.03, 0.045, 0.03), mat);
    seg.position.set((ax + bx) / 2, (ay + by) / 2, z); seg.rotation.z = Math.atan2(by - ay, bx - ax);
    g.add(seg);
  }
  return g;
};

class Rain {
  root = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private drops: { x: number; z: number; speed: number; ph: number }[] = [];
  private M = new THREE.Matrix4(); private q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.13)); private v = new THREE.Vector3(); private s = new THREE.Vector3(1, 1, 1);
  constructor(n = 150, seed = 5) {
    const r = rng(seed);
    const geo = new THREE.BoxGeometry(0.016, 0.44, 0.016);
    const mat = new THREE.MeshBasicMaterial({ color: 0xa8d4ff, transparent: true, opacity: 0.8, fog: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) this.drops.push({ x: -3.5 + r() * 4.6, z: -2.0 + r() * 2.3, speed: 3.2 + r() * 1.6, ph: r() });
    this.root.add(this.mesh);
  }
  set(amount: number, t: number) {
    this.root.visible = amount > 0.02;
    (this.mesh.material as THREE.MeshBasicMaterial).opacity = 0.8 * amount;
    if (!this.root.visible) return;
    this.drops.forEach((d, i) => {
      const fall = (((t * d.speed + d.ph * 3.05) % 3.05) + 3.05) % 3.05;
      this.v.set(d.x + fall * 0.13, 3.25 - fall, d.z);
      this.s.set(1, 1, 1); this.M.compose(this.v, this.q, this.s); this.mesh.setMatrixAt(i, this.M);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

class Droplets {
  root = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private drops: { x: number; speed: number; ph: number }[] = [];
  private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(n = 46, seed = 9) {
    const r = rng(seed);
    const geo = new THREE.SphereGeometry(0.052, 10, 8);
    const mat = new THREE.MeshStandardMaterial({ color: 0x4db2f2, emissive: 0x1a5f9e, emissiveIntensity: 0.55, roughness: 0.2, transparent: true, opacity: 0.95 });
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) this.drops.push({ x: -3.1 + r() * 4.2, speed: 0.10 + r() * 0.09, ph: r() });
    this.root.add(this.mesh);
  }
  set(amount: number, t: number) {
    this.root.visible = amount > 0.02;
    if (!this.root.visible) return;
    this.drops.forEach((d, i) => {
      const u = (((t * d.speed + d.ph) % 1) + 1) % 1;
      const y = lerp(-0.08, -2.62, u);
      const wig = y < SAND_Y ? 0.30 : 0.10;
      this.v.set(d.x + wig * Math.sin(y * 4.2 + d.ph * 20), y, -0.06);
      const sc = amount * (1 - smooth(ramp(u, 0.94, 1)));
      this.s.set(sc, sc * 1.35, sc); this.M.compose(this.v, this.q, this.s); this.mesh.setMatrixAt(i, this.M);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class World {
  root = new THREE.Group();
  exposure = 0.74;
  private earth: Earth;
  private sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  private hemi = new THREE.HemisphereLight(0xdcebff, 0xb09a72, 1.0);
  private fog = new THREE.Fog(0xd7e6f5, 55, 260);
  private skyMat: THREE.MeshBasicMaterial;
  private rain = new Rain(); private droplets = new Droplets();
  private villager: Actor; private dancer: Actor;
  private aquifer: THREE.Mesh; private aquiferTop: THREE.Mesh; private wellWater: THREE.Mesh; private waterMat: THREE.MeshStandardMaterial;
  private soilWet: THREE.Mesh; private sandWet: THREE.Mesh; private rockWet: THREE.Mesh;
  private stormCloud: THREE.Group; private puddle: THREE.Mesh;
  private wellBucket: THREE.Group; private wellBucketWater: THREE.Mesh;
  private sponge: THREE.Group; private spongeBody: THREE.Group; private spongeMat: THREE.MeshStandardMaterial;
  private glassGrp: THREE.Group; private juice: THREE.Mesh; private strawJuice: THREE.Mesh;
  private pumps: THREE.Group; private pumpHandle: THREE.Group; private pumpStream: THREE.Mesh; private pumpBucketWater: THREE.Mesh;
  private slab: THREE.Group;
  private downArrows: Arrows; private crackArrows: Arrows; private wellArrows: Arrows; private runoffArrows: Arrows; private pumpArrows: Arrows;
  private oBhandaar: Outline; private oWell: Outline;
  private tracks: Footprints[] = [];

  constructor(kit: Kit) {
    const R = this.root;
    const faceTex = soilTex(11, [150, 96, 62]);
    this.earth = new Earth(70, 16, 140, 1.4, {
      face: faceTex, faceTile: 2.6, faceBump: 1.6, ground: groundTex2(21).map, groundTile: 9, band: 0.55,
      bandColor: [0.62, 0.48, 0.30], deepColor: [0.46, 0.43, 0.40], deepFrom: -2.8, deepTo: -6.5, strata: 0.2,
      wallColor: 0x9a8a7a, farColor: 0xbfae8a,
    });
    R.add(this.earth.root, this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 12; sc.bottom = -10; sc.near = 1; sc.far = 140;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.sun.position.set(-7, 24, 38); this.sun.target.position.set(0, -1, -3);
    this.skyMat = new THREE.MeshBasicMaterial({ map: skyTex("#3570c4", "#82b2e6", "#ddeaf6", 0.45, 17), side: THREE.BackSide, fog: false, toneMapped: false });
    R.add(new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), this.skyMat));

    // far hills and trees, for the wide shots
    const hillMat = new THREE.MeshStandardMaterial({ color: 0xa9bc9c, roughness: 1 });
    const hr = rng(31);
    for (let i = 0; i < 6; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), hillMat); h.scale.set(30 + hr() * 34, 3.2 + hr() * 4.5, 18); h.position.set(-85 + i * 32 + hr() * 12, -2.0, -85 - hr() * 30); R.add(h); }
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 1 });
    const leafMats = [0x4d7a3a, 0x5d8a44, 0x3f6d34].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
    [-13, -8.5, 8.5, 13, -18, 18].forEach((x, i) => {
      const g = new THREE.Group(), s = 0.9 + hr() * 0.7;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.14 * s, 1.6 * s, 8), trunkMat); trunk.position.y = 0.8 * s; g.add(trunk);
      for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(lump(1.25 * s, 0.95 * s, 1.25 * s, 0.05, 40 + i * 3 + k, 5, 1.2), leafMats[(i + k) % 3]); c.position.set((hr() - 0.5) * 0.9 * s, (1.8 + k * 0.45) * s, (hr() - 0.5) * 0.9 * s); c.castShadow = true; g.add(c); }
      g.position.set(x, 0, -13 - hr() * 6); R.add(g);
    });

    // ---- the layered earth inside the cut window: topsoil, sand, cracked rock, hard rock floor
    const layerMat = (seed: number, base: [number, number, number], rx: number, ry: number) => {
      const tx = soilTex(seed, base); tx.map.repeat.set(rx, ry); tx.bump.repeat.set(rx, ry);
      return new THREE.MeshStandardMaterial({ map: tx.map, bumpMap: tx.bump, bumpScale: 1.1, roughness: 1 });
    };
    const layer = (y0: number, y1: number, mat: THREE.Material, name = "") => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(WIN.x1 - WIN.x0, y1 - y0, 0.95), mat);
      m.position.set(0, (y0 + y1) / 2, -0.62); m.receiveShadow = true; if (name) m.name = name; R.add(m); return m;
    };
    layer(SOIL_Y, -0.03, layerMat(41, [138, 92, 58], 5, 1));
    layer(SAND_Y, SOIL_Y, layerMat(42, [196, 158, 102], 5, 1.5));
    layer(ROCK_Y, SAND_Y, layerMat(43, [128, 104, 86], 5, 2));
    layer(WIN.y0, ROCK_Y, layerMat(44, [92, 88, 84], 5, 1));
    R.add(crack([[-2.4, -1.58], [-2.75, -1.95], [-2.35, -2.30], [-2.70, -2.68]]));
    R.add(crack([[-0.7, -1.58], [-0.35, -1.90], [-0.75, -2.25], [-0.50, -2.60]]));
    R.add(crack([[0.9, -1.58], [1.20, -2.00], [0.85, -2.35], [1.10, -2.70]]));

    // wetting fronts (grow downward with the rain journey) and the groundwater body itself
    this.soilWet = wetBox(-3.4, 1.1, -0.04, SOIL_Y, 0x35485c, 0.40);
    this.sandWet = wetBox(-3.4, 1.1, SOIL_Y, SAND_Y, 0x4a6a86, 0.38);
    this.rockWet = wetBox(-2.7, 0.9, SAND_Y, ROCK_Y + 0.05, 0x2b7fd4, 0.30);
    R.add(this.soilWet, this.sandWet, this.rockWet);
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0x1f7fd4, emissive: 0x0a3d66, emissiveIntensity: 0.35, roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.90 });
    const aquGeo = new THREE.BoxGeometry(AQUIFER.x1 - AQUIFER.x0, 1, 0.52); aquGeo.translate(0, 0.5, 0);
    const aquTex = soilTex(77, [38, 120, 205]); aquTex.map.repeat.set(3, 1); this.waterMat.map = aquTex.map; this.waterMat.bumpMap = aquTex.bump; this.waterMat.bumpScale = 0.4; this.waterMat.needsUpdate = true;
    this.aquifer = new THREE.Mesh(aquGeo, this.waterMat); this.aquifer.position.set(0, AQUIFER.yb, -0.34); this.aquifer.name = "groundwater";
    const wellGeo = new THREE.BoxGeometry(WELL.waterX1 - WELL.waterX0, 1, 0.42); wellGeo.translate(0, 0.5, 0);
    this.wellWater = new THREE.Mesh(wellGeo, this.waterMat); this.wellWater.position.set((WELL.waterX0 + WELL.waterX1) / 2, AQUIFER.yb, -0.28);
    this.aquiferTop = new THREE.Mesh(new THREE.BoxGeometry(AQUIFER.x1 - AQUIFER.x0, 0.035, 0.54), new THREE.MeshStandardMaterial({ color: 0x7cc4ff, emissive: 0x2a7fd4, emissiveIntensity: 0.6, roughness: 0.1, transparent: true, opacity: 0.95 }));
    this.aquiferTop.position.set(0, -2.55, -0.34);
    R.add(this.aquifer, this.wellWater, this.aquiferTop);

    // the well shaft hole in the cut face, with a stone lining down its sides
    const dark = new THREE.Mesh(new THREE.BoxGeometry(WELL.shaftX1 - WELL.shaftX0, -0.03 - AQUIFER.yb, 0.30), new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 1 }));
    dark.position.set((WELL.shaftX0 + WELL.shaftX1) / 2, (AQUIFER.yb - 0.03) / 2 - 0.015, -0.30); R.add(dark);
    const stoneMats = [0x9a8d7c, 0x8a7c68, 0xa89a84].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
    const sr = rng(53);
    for (let i = 0; i < 9; i++) for (const sx of [WELL.shaftX0 + 0.07, WELL.shaftX1 - 0.07]) {
      const s = new THREE.Mesh(lump(0.15, 0.26, 0.10, 0.008, 60 + i * 2 + (sx > WELL.x ? 1 : 0), 3, 1), stoneMats[Math.floor(sr() * 3)]);
      s.position.set(sx + (sr() - 0.5) * 0.02, -0.25 - i * 0.28, -0.12); s.rotation.z = (sr() - 0.5) * 0.12; s.castShadow = true; R.add(s);
    }

    // ---- the surface well: stone ring, posts, crossbar, rope and bucket
    const well = new THREE.Group(); well.name = "well";
    const stoneTex = soilTex(61, [146, 130, 112]); stoneTex.map.repeat.set(3, 1);
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex.map, bumpMap: stoneTex.bump, bumpScale: 0.8, roughness: 1, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.66, 0.80, 20, 1, true), stoneMat); ring.position.y = 0.40; well.add(ring);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 10, 24), stoneMats[0]); rim.rotation.x = Math.PI / 2; rim.position.y = 0.81; well.add(rim);
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.56, 20), new THREE.MeshStandardMaterial({ color: 0x14202c, roughness: 0.4 })); mouth.rotation.x = -Math.PI / 2; mouth.position.y = 0.16; well.add(mouth);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.9 });
    for (const sx of [-0.78, 0.78]) { const post = new THREE.Mesh(rbox(0.11, 1.55, 0.11, 0.02), woodMat); post.position.set(sx, 0.78, 0); well.add(post); }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.75, 10), woodMat); bar.rotation.z = Math.PI / 2; bar.position.y = 1.48; well.add(bar);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 6), new THREE.MeshStandardMaterial({ color: 0xc9b083, roughness: 1 })); rope.position.y = 1.28; well.add(rope);
    this.wellBucket = bucket(0x9aa0a4); this.wellBucket.position.y = 0.86; well.add(this.wellBucket);
    this.wellBucketWater = new THREE.Mesh(new THREE.CircleGeometry(0.115, 14), new THREE.MeshStandardMaterial({ color: 0x3f9be0, roughness: 0.1 }));
    this.wellBucketWater.rotation.x = -Math.PI / 2; this.wellBucketWater.position.y = 0.20; this.wellBucket.add(this.wellBucketWater);
    well.position.set(WELL.x, 0, -0.55);
    well.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    R.add(well);
    // a full bucket waiting by the well and a second bucket near the pumps share the detail kit bucket
    const sideBucket = bucket(0x7d8287); sideBucket.position.set(2.45, 0, -1.15); R.add(sideBucket);

    // dry cracks in the surface ground from the first frame
    const crackMat = new THREE.MeshBasicMaterial({ color: 0x4a3826, transparent: true, opacity: 0.8 });
    const cr = rng(71);
    for (let i = 0; i < 12; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.3 + cr() * 0.5, 0.006, 0.035), crackMat);
      seg.position.set(-3.6 + cr() * 6.4, 0.012, -0.35 - cr() * 1.7); seg.rotation.y = cr() * Math.PI; R.add(seg);
    }
    this.puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 24), (() => { const pt = soilTex(78, [90, 170, 235]); return new THREE.MeshStandardMaterial({ map: pt.map, bumpMap: pt.bump, bumpScale: 0.3, color: 0x9fd0ff, transparent: true, opacity: 0.7, roughness: 0.15 }); })());
    this.puddle.rotation.x = -Math.PI / 2; this.puddle.position.set(-1.3, 0.02, -0.62); this.puddle.scale.set(0.001, 0.001, 1); this.puddle.name = "puddle"; R.add(this.puddle);

    // loose stones everywhere except the paths, the well, the slab and the props
    const keep = (x: number, z: number) =>
      Math.hypot(x - WELL.x, z + 0.55) > 0.95 && !(x > -3.3 && x < -1.3 && z > -1.85 && z < -1.05) &&
      Math.hypot(x - SPONGE_AT[0], z - SPONGE_AT[1]) > 0.65 && Math.hypot(x - GLASS_AT[0], z - GLASS_AT[1]) > 0.6 &&
      Math.hypot(x + 3.45, z + 0.65) > 0.6 && !(Math.abs(z + 0.85) < 0.38 && x > -4 && x < 3.2) && !(z < -1.2 && z > -1.7 && x > 0.2 && x < 2.6);
    const stoneScatterMat = new THREE.MeshStandardMaterial({ map: stoneTex.map, color: 0xbfae96, roughness: 1 });
    R.add(scatter(stoneScatterMat, 150, { x0: -6, x1: 6, z0: -4.5, z1: -0.12 }, [0.04, 0.15], 7, keep));

    // ---- the sponge (the analogy prop, pops in on its word)
    this.sponge = new THREE.Group(); this.sponge.name = "sponge";
    const spongeTex = soilTex(31, [214, 164, 52]); spongeTex.map.repeat.set(2, 1);
    this.spongeMat = new THREE.MeshStandardMaterial({ map: spongeTex.map, bumpMap: spongeTex.bump, bumpScale: 0.7, roughness: 1 });
    this.spongeBody = new THREE.Group();
    const spongeMesh = new THREE.Mesh(rbox(0.95, 0.38, 0.55, 0.07), this.spongeMat); spongeMesh.position.y = 0.19; this.spongeBody.add(spongeMesh);
    const scrub = new THREE.Mesh(rbox(0.9, 0.07, 0.5, 0.03), new THREE.MeshStandardMaterial({ color: 0x3f7a4a, roughness: 1 })); scrub.position.y = 0.41; this.spongeBody.add(scrub);
    const poreMat = new THREE.MeshStandardMaterial({ color: 0x9a741f, roughness: 1 });
    const pr = rng(33);
    for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.028 + pr() * 0.025, 8, 6), poreMat); p.scale.z = 0.4; p.position.set(-0.4 + pr() * 0.8, 0.08 + pr() * 0.26, 0.28); this.spongeBody.add(p); }
    this.sponge.add(this.spongeBody);
    this.sponge.position.set(SPONGE_AT[0], 0, SPONGE_AT[1]);
    this.sponge.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    R.add(this.sponge);

    // ---- the juice glass with a straw (pops in on "straw")
    this.glassGrp = new THREE.Group(); this.glassGrp.name = "juice glass";
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.30, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
    const glassBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.27, 0.95, 22, 1, true), glassMat); glassBody.position.y = 0.52; this.glassGrp.add(glassBody);
    const glassBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.07, 22), glassMat); glassBase.position.y = 0.035; this.glassGrp.add(glassBase);
    const rimG = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.016, 8, 26), glassMat); rimG.rotation.x = Math.PI / 2; rimG.position.y = 0.995; this.glassGrp.add(rimG);
    const juiceGeo = new THREE.CylinderGeometry(0.305, 0.25, 0.78, 20); juiceGeo.translate(0, 0.39, 0);
    this.juice = new THREE.Mesh(juiceGeo, new THREE.MeshStandardMaterial({ color: 0xf58a2a, transparent: true, opacity: 0.92, roughness: 0.25 }));
    this.juice.position.y = 0.08; this.glassGrp.add(this.juice);
    const strawCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, 0.45, 0), new THREE.Vector3(0.10, 0.95, 0), new THREE.Vector3(0.26, 1.22, 0), new THREE.Vector3(0.50, 1.26, 0)]);
    const straw = new THREE.Mesh(new THREE.TubeGeometry(strawCurve, 16, 0.045, 10, false), new THREE.MeshStandardMaterial({ color: 0xe84a6f, roughness: 0.45 }));
    this.glassGrp.add(straw);
    const strawJuiceGeo = new THREE.CylinderGeometry(0.020, 0.020, 0.55, 8); strawJuiceGeo.translate(0, 0.275, 0);
    this.strawJuice = new THREE.Mesh(strawJuiceGeo, new THREE.MeshStandardMaterial({ color: 0xf58a2a, roughness: 0.3 }));
    this.strawJuice.position.set(0.085, 0.42, 0); this.glassGrp.add(this.strawJuice);
    this.glassGrp.position.set(GLASS_AT[0], 0, GLASS_AT[1]);
    R.add(this.glassGrp);

    // ---- the concrete slab on the back of the yard (there from the first frame; the actor slides it aside at the end)
    this.slab = new THREE.Group(); this.slab.name = "concrete slab";
    const concTex = soilTex(81, [168, 164, 156]); concTex.map.repeat.set(2, 1);
    const slabMesh = new THREE.Mesh(rbox(SLAB0.w, 0.14, SLAB0.d, 0.02), new THREE.MeshStandardMaterial({ map: concTex.map, bumpMap: concTex.bump, bumpScale: 0.5, roughness: 0.95 }));
    slabMesh.position.y = 0.07; this.slab.add(slabMesh);
    const loopMat = new THREE.MeshStandardMaterial({ color: 0x5a5e62, roughness: 0.5, metalness: 0.6 });
    for (const sx of [-0.5, 0.5]) { const loop = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 16, Math.PI), loopMat); loop.position.set(sx, 0.14, 0); this.slab.add(loop); }
    const slabCrack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.008, 0.03), crackMat); slabCrack.position.set(0.1, 0.145, 0.05); slabCrack.rotation.y = 0.5; this.slab.add(slabCrack);
    this.slab.position.set(SLAB0.x, 0, SLAB0.z);
    this.slab.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    R.add(this.slab);

    // ---- pumps: a hand pump and a borewell motor (pop in on the warning)
    this.pumps = new THREE.Group(); this.pumps.name = "pumps";
    const iron = new THREE.MeshStandardMaterial({ color: 0x3d4a52, roughness: 0.45, metalness: 0.65 });
    const ironRed = new THREE.MeshStandardMaterial({ color: 0xa03c2e, roughness: 0.55, metalness: 0.3 });
    const hp = new THREE.Group(); hp.name = "hand pump";
    const hpBase = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 0.14, 16), iron); hpBase.position.y = 0.07; hp.add(hpBase);
    const hpPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.05, 12), ironRed); hpPipe.position.y = 0.63; hp.add(hpPipe);
    const hpHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), ironRed); hpHead.position.y = 1.18; hp.add(hpHead);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.44, 10), iron); spout.rotation.x = Math.PI / 2 - 0.35; spout.position.set(0, 1.02, 0.22); hp.add(spout);
    this.pumpHandle = new THREE.Group(); this.pumpHandle.position.set(0, 1.22, -0.05);
    const lever = new THREE.Mesh(rbox(0.07, 0.06, 1.05, 0.02), ironRed); lever.position.set(0, 0.10, -0.48); this.pumpHandle.add(lever);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.30, 10), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.8 })); grip.rotation.z = Math.PI / 2; grip.position.set(0, 0.16, -0.95); this.pumpHandle.add(grip);
    hp.add(this.pumpHandle);
    hp.position.set(-3.45, 0, -0.65); this.pumps.add(hp);
    const pumpBucket = bucket(0x8a9094); pumpBucket.position.set(-3.45, 0, -0.20); this.pumps.add(pumpBucket);
    this.pumpBucketWater = new THREE.Mesh(new THREE.CircleGeometry(0.115, 14), new THREE.MeshStandardMaterial({ color: 0x3f9be0, roughness: 0.1 }));
    this.pumpBucketWater.rotation.x = -Math.PI / 2; this.pumpBucketWater.position.y = 0.12; pumpBucket.add(this.pumpBucketWater);
    const streamGeo = new THREE.CylinderGeometry(0.020, 0.028, 0.62, 8); streamGeo.translate(0, -0.31, 0);
    this.pumpStream = new THREE.Mesh(streamGeo, new THREE.MeshStandardMaterial({ color: 0x6fc0f5, transparent: true, opacity: 0.85, roughness: 0.1 }));
    this.pumpStream.position.set(-3.45, 0.94, -0.20); this.pumps.add(this.pumpStream);
    this.pumps.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    R.add(this.pumps);

    // ---- storm cloud and rain
    this.stormCloud = new THREE.Group(); this.stormCloud.name = "storm cloud";
    const cloudMats = [0xd8dee6, 0xb9c4d2, 0xe8edf3].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
    const clr = rng(91);
    for (let i = 0; i < 8; i++) {
      const c = new THREE.Mesh(lump(1.1 + clr() * 0.9, 0.55 + clr() * 0.3, 0.8, 0.04, 90 + i, 5, 1.1), cloudMats[i % 3]);
      c.position.set(-1.9 + clr() * 3.6, (clr() - 0.5) * 0.35, -1.7 + (clr() - 0.5) * 0.9); this.stormCloud.add(c);
    }
    this.stormCloud.position.set(-1.4, 3.4, 0);
    R.add(this.stormCloud, this.rain.root, this.droplets.root);

    // ---- arrows: the water's journey down, through the cracks, up the well, up the pump pipe, off the slab
    this.downArrows = new Arrows([[-0.9, 0.25, -0.01], [-0.9, -1.5, -0.01], [-0.62, -2.55, -0.01]], 4, 0.24, 0xcfe9ff);
    this.crackArrows = new Arrows([[-0.62, -1.55, -0.01], [-0.95, -1.95, -0.01], [-0.48, -2.30, -0.01], [-0.72, -2.62, -0.01]], 3, 0.20, 0xbfe3ff);
    this.wellArrows = new Arrows([[WELL.x, -2.45, 0.03], [WELL.x, -1.2, 0.03], [WELL.x, -0.10, 0.03]], 3, 0.22, 0xd6efff);
    this.pumpArrows = new Arrows([[-3.45, -2.45, -0.02], [-3.45, -1.0, -0.02], [-3.45, 0.30, -0.02]], 4, 0.22, 0xcfe9ff);
    this.runoffArrows = new Arrows([[-2.35, 0.22, -0.95], [-3.15, 0.10, -0.80], [-3.55, 0.03, -0.70]], 2, 0.16, 0xcfe9ff);
    R.add(this.downArrows.root, this.crackArrows.root, this.wellArrows.root, this.pumpArrows.root, this.runoffArrows.root);

    // ---- outlines for the two reveals
    this.oBhandaar = new Outline([[AQUIFER.x0, AQUIFER.yb, 0.03], [AQUIFER.x1, AQUIFER.yb, 0.03], [AQUIFER.x1, AQUIFER.full, 0.03], [AQUIFER.x0, AQUIFER.full, 0.03]], true, 0.05);
    this.oWell = new Outline([[WELL.shaftX0 - 0.14, AQUIFER.yb, 0.03], [WELL.shaftX1 + 0.14, AQUIFER.yb, 0.03], [WELL.shaftX1 + 0.14, 0.95, 0.03], [WELL.shaftX0 - 0.14, 0.95, 0.03]], true, 0.045);
    R.add(this.oBhandaar.root, this.oWell.root);

    // ---- people and their tracks
    this.villager = new Actor(kit, VILLAGER); this.dancer = new Actor(kit, DANCER_LOOK);
    R.add(this.villager.root, this.dancer.root);
    this.tracks = [
      new Footprints([[0.45, -0.95], [-0.85, -0.85]], 0x6b5638, 0.34, 0.012, 0.5),
      new Footprints([[-0.85, -0.85], [0.45, -0.95]], 0x6b5638, 0.34, 0.012, 0.5),
      new Footprints([[0.45, -0.95], [1.15, -1.5], [2.15, -1.5], [2.45, -0.95]], 0x6b5638, 0.34, 0.012, 0.5),
      new Footprints([[2.45, -0.95], [2.2, -1.5], [1.1, -1.5], [0.4, -0.95], [-1.2, -0.95], [-2.95, -0.75]], 0x6b5638, 0.34, 0.012, 0.5),
      new Footprints([[-2.95, -0.75], [-1.9, -0.7], [-1.38, -0.78]], 0x6b5638, 0.34, 0.012, 0.5),
      new Footprints([[-1.38, -0.78], [0.45, -0.95]], 0x6b5638, 0.34, 0.012, 0.5),
    ];
    this.tracks.forEach((k) => R.add(k.root));
  }

  update(t: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    scene.fog = this.fog;
    const cavs = cavities(t);
    this.earth.set(cavs);
    const fade = (t0: number, hold: number) => 1 - smooth(ramp(t, t0 + hold, t0 + hold + 0.3));
    const pop = (o: THREE.Object3D, at: number, s = 1) => { const u = easeOutBack(ramp(t, at - 0.02, at + 0.2)); o.visible = u > 0.01; o.scale.setScalar(Math.max(0.001, u) * s); };

    // rain comes twice: the recharge rain, and the rain at the end
    const rainAmt = Math.min(1,
      smooth(ramp(t, C.baarish - 0.2, C.baarish + 0.6)) * (1 - smooth(ramp(t, C.thehar + 1, C.aageNahi + 1))) +
      smooth(ramp(t, C.isliye - 0.2, C.isliye + 0.6)) * (1 - smooth(ramp(t, C.badhaai, C.badhaai + 1.5))));
    const dropAmt = Math.min(1,
      smooth(ramp(t, C.baarish + 0.5, C.sponge)) * (1 - smooth(ramp(t, C.chattan, C.aageNahi))) +
      smooth(ramp(t, C.matRoko, C.badhaai)) * (1 - smooth(ramp(t, C.badhaai + 1, C.follow))));
    this.rain.set(rainAmt, t);
    this.droplets.set(dropAmt, t);
    const cloudAmt = Math.max(rainAmt, 0.30 * smooth(ramp(t, C.uparDekho + 2, C.baarish)));
    this.stormCloud.visible = cloudAmt > 0.03;
    this.stormCloud.scale.setScalar(0.45 + 0.65 * cloudAmt);
    this.sun.intensity = 2.6 - 0.55 * rainAmt;
    this.hemi.intensity = 1.0 - 0.18 * rainAmt;
    this.skyMat.color.setRGB(1 - 0.30 * rainAmt, 1 - 0.26 * rainAmt, 1 - 0.16 * rainAmt);

    // wetting fronts grow down through soil, sand and cracked rock, in the order the voice names them
    const grow = (m: THREE.Mesh, u: number) => { m.scale.y = Math.max(0.001, u) * (m.userData.full as number); m.visible = u > 0.005; };
    grow(this.soilWet, smooth(ramp(t, C.baarish + 0.3, C.sokh + 1.5)));
    grow(this.sandWet, smooth(ramp(t, C.mitti + 0.3, C.ret + 1.8)));
    grow(this.rockWet, smooth(ramp(t, C.guzarta, C.thehar + 1.2)));
    const pud = smooth(ramp(t, C.baarish + 0.4, C.sokh + 1.2)) * (1 - 0.55 * smooth(ramp(t, C.chinta + 2, C.isliye)));
    this.puddle.visible = pud > 0.02;
    this.puddle.scale.set(Math.max(0.001, 1.15 * pud), Math.max(0.001, 0.45 * pud), 1);

    // groundwater: the hidden body glows at the reveal, then its level follows recharge and pumping
    const level = waterLevel(t);
    this.aquifer.visible = level > AQUIFER.yb + 0.01; this.aquifer.scale.y = Math.max(0.001, level - AQUIFER.yb);
    this.wellWater.visible = level > AQUIFER.yb + 0.01; this.wellWater.scale.y = Math.max(0.001, level - AQUIFER.yb);
    this.aquiferTop.visible = this.aquifer.visible; this.aquiferTop.position.y = level + 0.01;
    const glow = 0.30 + 0.75 * smooth(ramp(t, C.sach, C.samandar + 0.5)) * (1 - 0.45 * smooth(ramp(t, C.bhandaar, C.chinta)));
    this.waterMat.emissiveIntensity = glow;
    const bucketFull = smooth(ramp(t, C.uthta, C.juiceUpar));
    this.wellBucketWater.visible = bucketFull > 0.03; this.wellBucketWater.scale.setScalar(Math.max(0.001, bucketFull));

    // sponge: pops in on its word, then squashes and darkens as it soaks
    pop(this.sponge, C.sponge);
    const soaked = smooth(ramp(t, C.sponge + 0.4, C.sokh + 1.2));
    this.spongeBody.scale.y = 1 - 0.35 * soaked;
    this.spongeMat.color.setRGB(1 - 0.35 * soaked, 1 - 0.42 * soaked, 1 - 0.30 * soaked);

    // juice glass: pops in as the actor walks to it, juice climbs the straw on "upar aata hai"
    pop(this.glassGrp, C.uthta + 0.3);
    const glassFade = 1 - smooth(ramp(t, C.dharti + 2.5, C.dharti + 3.5));
    this.glassGrp.scale.multiplyScalar(Math.max(0.001, glassFade)); this.glassGrp.visible = glassFade > 0.02;
    const juiceUp = smooth(ramp(t, C.juiceUpar - 0.3, C.juiceUpar + 0.5));
    this.juice.scale.y = lerp(0.30, 1, juiceUp);
    this.strawJuice.scale.y = Math.max(0.001, juiceUp);

    // pumps: pop in on the warning, handle works, stream flows, bucket fills, level falls (waterLevel does the falling)
    pop(this.pumps, C.chinta);
    const pumping = smooth(ramp(t, C.chinta + 1, C.chinta + 2.5)) * (1 - smooth(ramp(t, C.isliye - 1, C.isliye)));
    this.pumpHandle.rotation.x = 0.35 * pumping * Math.sin(t * 2.4);
    this.pumpStream.visible = pumping > 0.03; this.pumpStream.scale.y = Math.max(0.001, pumping);
    const pumpBucketAmt = smooth(ramp(t, C.chinta + 3, C.zyada));
    this.pumpBucketWater.visible = pumpBucketAmt > 0.03; this.pumpBucketWater.scale.setScalar(Math.max(0.001, pumpBucketAmt));

    // concrete slab: rain runs off it until the actor slides it aside on "mat roko"
    const slide = smooth(ramp(t, C.matRoko - 0.5, C.matRoko + 0.6));
    this.slab.position.x = lerp(SLAB0.x, SLAB0.slideTo, slide);
    const spill = rainAmt * (1 - slide);
    this.runoffArrows.set(spill * 0.9, t, 1.6);

    // journey arrows
    this.downArrows.set(smooth(ramp(t, C.lekinPaani - 0.2, C.lekinPaani + 0.4)) * (1 - smooth(ramp(t, C.guzarta, C.thehar + 1))), t, 1.7);
    this.crackArrows.set(smooth(ramp(t, C.guzarta - 0.2, C.guzarta + 0.4)) * (1 - smooth(ramp(t, C.aageNahi, C.badhta))), t, 1.5);
    const wellFlow = Math.max(
      smooth(ramp(t, C.uthta - 0.2, C.uthta + 0.3)) * (1 - smooth(ramp(t, C.straw + 1, C.percent99))),
      smooth(ramp(t, C.yaad, C.yaad + 0.4)) * (1 - smooth(ramp(t, C.follow, C.follow + 1))));
    this.wellArrows.set(wellFlow, t, 1.4);
    this.pumpArrows.set(pumping, t, 1.8);

    // outlines on the two reveals
    this.oBhandaar.set(smoother(ramp(t, C.bhandaar - 0.05, C.bhandaar + 0.75)), fade(C.bhandaar, 1.6));
    this.oWell.set(smoother(ramp(t, C.kuaanKhoda - 0.05, C.kuaanKhoda + 0.7)), fade(C.kuaanKhoda, 1.8));

    // footprints grow behind each walk
    const trackU = [C.uparDekho, C.lekinPaani, C.uthta, C.hazaar, C.isliye, C.badhaai + 0.4];
    const trackDur = [1.4, 1.4, 2.4, 5.0, 1.6, 1.8];
    this.tracks.forEach((k, i) => k.set(k.total * smooth(ramp(t, trackU[i], trackU[i] + trackDur[i]))));

    // ---- the villager
    const v = this.villager; v.root.visible = true;
    if (t < C.uparDekho) {
      v.root.position.set(WELL_SPOT[0], 0, WELL_SPOT[1]); v.root.rotation.y = 1.25;
      v.pose("Interact", t, "Idle_Talking_Loop", t, 0.15 * smooth(ramp(t, 2.2, 2.7)));
    } else if (t < C.uparDekho + 1.5) {
      travel(v, [WELL_SPOT, DRY_SPOT], C.uparDekho, 1.05, t);
    } else if (t < C.lekinPaani) {
      v.root.position.set(DRY_SPOT[0], 0, DRY_SPOT[1]);
      if (t < C.sokh + 1.2) { v.root.rotation.y = 0.30; v.pose("Crouch_Idle_Loop", t, "Idle_Loop", t, 1 - smooth(ramp(t, C.baarish + 1, C.baarish + 1.6))); }
      else { v.root.rotation.y = 0.45; v.pose("Interact", t, "Idle_Talking_Loop", t, 0.35 * smooth(ramp(t, C.mitti, C.mitti + 0.5)) * (1 - smooth(ramp(t, C.ret, C.ret + 0.5)))); }
    } else if (t < C.lekinPaani + 1.5) {
      travel(v, [DRY_SPOT, WELL_SPOT], C.lekinPaani, 1.0, t);
    } else if (t < C.uthta + 0.2) {
      v.root.position.set(WELL_SPOT[0], 0, WELL_SPOT[1]); v.root.rotation.y = 1.25; v.pose("Interact", t);
    } else if (t < C.uthta + 2.6) {
      travel(v, [WELL_SPOT, [1.15, -1.5], [2.15, -1.5], GLASS_SPOT], C.uthta + 0.2, 1.3, t);
    } else if (t < C.hazaar) {
      v.root.position.set(GLASS_SPOT[0], 0, GLASS_SPOT[1]); v.root.rotation.y = 1.05; v.pose("Interact", t);
    } else if (t < C.hazaar + 5.2) {
      travel(v, [GLASS_SPOT, [2.2, -1.5], [1.1, -1.5], [0.4, -0.95], [-1.2, -0.45], PUMP_SPOT], C.hazaar, 1.3, t);
    } else if (t < C.isliye) {
      v.root.position.set(PUMP_SPOT[0], 0, PUMP_SPOT[1]); v.root.rotation.y = -1.35; v.pose("Interact", t * 0.9, "Idle_Talking_Loop", t, 0.12);
    } else if (t < C.isliye + 1.7) {
      travel(v, [PUMP_SPOT, [-1.9, -0.7], SLAB_SPOT], C.isliye, 1.1, t);
    } else if (t < C.badhaai + 0.4) {
      v.root.position.set(SLAB_SPOT[0], 0, SLAB_SPOT[1]); v.root.rotation.y = -2.15;
      v.pose("Fixing_Kneeling", 1.0 + ((t - (C.isliye + 1.7)) % 3), "Idle_Loop", t, 1 - smooth(ramp(t, C.isliye + 1.7, C.isliye + 2.1)));
    } else if (t < C.badhaai + 2.4) {
      travel(v, [SLAB_SPOT, WELL_SPOT], C.badhaai + 0.4, 1.15, t);
    } else {
      v.root.position.set(WELL_SPOT[0], 0, WELL_SPOT[1]);
      v.root.rotation.y = lerp(0.9, 1.25, smooth(ramp(t, C.yaad, C.neecheAata)));
      v.pose("Interact", t * 0.9, "Idle_Talking_Loop", t, t < C.follow ? 0 : 0.15);
    }
    void clamp01;

    // ---- the dancer at the congratulations
    const d = this.dancer;
    d.root.visible = t >= C.badhaai + 0.3;
    if (d.root.visible) {
      d.root.position.set(-1.9, 0, -2.0); d.root.rotation.y = 0.6;
      d.root.scale.setScalar(easeOutBack(ramp(t, C.badhaai + 0.3, C.badhaai + 0.6)));
      d.pose("Dance_Loop", t);
    }

    applyCamera(cam, CAM, t, 0.005);
  }

  check(t: number, cam: THREE.PerspectiveCamera): string[] {
    const out: string[] = [];
    const cavs = cavities(t);
    out.push(...cavitiesValid(cavs));
    out.push(...actorOnGround("the villager", this.villager, cavs, 1.4), ...actorOnGround("the dancer", this.dancer, cavs, 1.4));
    out.push(...cameraClear(cam, cavs, 1.4));
    // nobody walks through the well ring or the concrete slab
    for (const [nm, a] of [["the villager", this.villager], ["the dancer", this.dancer]] as const) {
      if (!a.root.visible) continue;
      const p = a.root.position;
      if (Math.hypot(p.x - WELL.x, p.z + 0.55) < 0.85) out.push(`${nm} walks through the well (centre distance ${Math.round(Math.hypot(p.x - WELL.x, p.z + 0.55) * 100)} cm)`);
      const sx0 = this.slab.position.x - SLAB0.w / 2 - 0.30, sx1 = this.slab.position.x + SLAB0.w / 2 + 0.30;
      if (p.x > sx0 && p.x < sx1 && p.z > SLAB0.z - SLAB0.d / 2 - 0.30 && p.z < SLAB0.z + SLAB0.d / 2 + 0.30 && Math.abs(p.x - SLAB_SPOT[0]) > 0.01)
        out.push(`${nm} walks through the concrete slab`);
    }
    if (t < 0.01) {
      out.push(...detailReport(this.root));
      const bPts: [number, number, number][] = [[AQUIFER.x0, AQUIFER.yb, 0.03], [AQUIFER.x1, AQUIFER.yb, 0.03], [AQUIFER.x1, AQUIFER.full, 0.03], [AQUIFER.x0, AQUIFER.full, 0.03]];
      out.push(...outlineFits("groundwater bhandaar", bPts, { x0: AQUIFER.x0, x1: AQUIFER.x1, y0: AQUIFER.yb, y1: AQUIFER.full }, 0.05));
      const wPts: [number, number, number][] = [[WELL.shaftX0 - 0.14, AQUIFER.yb, 0.03], [WELL.shaftX1 + 0.14, AQUIFER.yb, 0.03], [WELL.shaftX1 + 0.14, 0.95, 0.03], [WELL.shaftX0 - 0.14, 0.95, 0.03]];
      out.push(...outlineFits("well", wPts, { x0: WELL.shaftX0 - 0.14, x1: WELL.shaftX1 + 0.14, y0: AQUIFER.yb, y1: 0.95 }, 0.05));
    }
    return out;
  }
}
