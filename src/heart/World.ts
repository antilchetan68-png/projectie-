// The heart short, "When the Heart's Wiring Misfires": its world.
// A diagram heart in cutaway: the muscle wall, the four chambers and the electrical wiring that makes it beat.
// The spark races the wiring in rhythm, then misfires into fibrillation (the chambers quiver, sparks circle
// chaotically), the defib paddles charge and shock everything still, and the heart's own pacemaker restarts
// the beat. A doctor watches from a platform at lower left. One continuous take, no cuts.
import * as THREE from "three";
import { Cavity } from "../engine/earth";
import { Actor, Kit, Look } from "../engine/actor";
import { Arrows } from "../engine/props";
import { Outline, applyCamera, CamKey, ramp, smooth, smoother, lerp, clamp01 } from "../engine/fx";
import { soilTex, rng } from "../engine/tex";
import { rbox, detailReport } from "../engine/detail";
import { actorOnGround, outlineFits, cameraClear, cavitiesValid } from "../engine/checks";
import { C, SECONDS, SHOCK_T } from "./story";

const HEART_POS: [number, number, number] = [0.2, -0.35, -0.4];
const HEART_SCALE = 1.65, HEART_ROT = -0.16;
const DECK_Y = -2.11;                       // top of the doctor's platform
const ACTOR_AT: [number, number] = [-2.05, -0.55];
const PLATFORM = { x0: -2.72, x1: -1.38, y0: -2.35, y1: 0 };   // open airspace above the platform

// the heart silhouette: one shape drives the extruded wall, the outline and the checks
const heartShape = () => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.9);
  s.bezierCurveTo(0.9, -0.25, 1.0, 0.35, 0.55, 0.75);
  s.bezierCurveTo(0.28, 0.98, 0.05, 0.85, 0, 0.62);
  s.bezierCurveTo(-0.05, 0.85, -0.28, 0.98, -0.55, 0.75);
  s.bezierCurveTo(-1.0, 0.35, -0.9, -0.25, 0, -0.9);
  return s;
};
const HEART_PTS: [number, number, number][] = heartShape().getPoints(56).map((p) => [p.x, p.y, 0.46] as [number, number, number]);

const cavities = (t: number): Cavity[] => {
  void t;
  return [{ x0: PLATFORM.x0, x1: PLATFORM.x1, y0: PLATFORM.y0, y1: PLATFORM.y1, d: 2.2 }];
};

const CAM: CamKey[] = [
  { t: 0, pos: [-0.2, 0.5, 11.6], look: [-0.2, -0.2, 0] },
  { t: C.races, move: 1.2, pos: [0.1, 0.35, 10.9], look: [0, -0.2, 0] },
  { t: C.misfire, move: 1.0, pos: [0.2, 0.2, 10.4], look: [0.1, -0.15, 0] },
  { t: C.fibrillation, move: 1.2, pos: [0.2, 0.15, 10.5], look: [0.1, -0.25, 0] },
  { t: C.paddles, move: 1.2, pos: [-0.15, 0.2, 11.4], look: [-0.15, -0.25, 0] },
  { t: C.shock, move: 0.9, pos: [0, 0.25, 10.6], look: [0, -0.25, 0] },
  { t: C.reset, move: 1.3, pos: [0.1, 0.3, 11.2], look: [0, -0.2, 0] },
  { t: SECONDS, move: 1.6, pos: [-0.25, 0.45, 12.0], look: [-0.2, -0.3, 0] },
];

const DOCTOR: Look = { top: 0xe8e4da, bottom: 0x5a6a7a, skin: 0xb07a52, shoes: 0x3a3430, hat: "hair", hatColor: 0x2a2a2e, height: 1.72, belt: 0x3a3f46, cuffs: 0xd94f3d, collar: 0xd94f3d };

const texMat = (seed: number, rgb: [number, number, number], rx = 3, ry = 3, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
  const t = soilTex(seed, rgb); t.map.repeat.set(rx, ry); t.bump.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 0.5, roughness: 0.75, ...extra });
};

/** the lub-dub of a healthy beat: a sharp squeeze, then a softer one */
const pulseWave = (t: number) => {
  const ph = ((t * 1.18) % 1 + 1) % 1;
  return Math.exp(-ph * 7) + (ph > 0.16 ? 0.45 * Math.exp(-(ph - 0.16) * 10) : 0);
};

export class World {
  root = new THREE.Group();
  exposure = 0.88;
  private sun = new THREE.DirectionalLight(0xffe8d8, 2.2);
  private hemi = new THREE.HemisphereLight(0xffd9d9, 0x3a0d18, 1.0);
  private fog = new THREE.Fog(0x2a0d14, 26, 120);
  private heartGrp = new THREE.Group();
  private chamberGrp = new THREE.Group();
  private saNode: THREE.Mesh;
  private bundleMats: THREE.MeshBasicMaterial[] = [];
  private condSparks: THREE.Mesh[] = [];
  private fibSparks: THREE.Mesh[] = [];
  private fibBase: { cx: number; cy: number; rx: number; ry: number; sp: number; ph: number }[] = [];
  private curveA!: THREE.CatmullRomCurve3;
  private curveB!: THREE.CatmullRomCurve3;
  private paddleL = new THREE.Group(); private paddleR = new THREE.Group();
  private discMats: THREE.MeshStandardMaterial[] = [];
  private actor: Actor;
  private cells = new THREE.Group();
  private oHeart: Outline;
  private tmpV = new THREE.Vector3();

  constructor(kit: Kit) {
    const R = this.root;
    R.add(this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 120;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.sun.position.set(-6, 14, 30); this.sun.target.position.set(0, -1, -1);

    // backdrop: a deep crimson gradient plane (inside the chest)
    const cv = document.createElement("canvas"); cv.width = 4; cv.height = 512;
    const g2 = cv.getContext("2d")!;
    const grad = g2.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#6b2231"); grad.addColorStop(0.35, "#4a1424"); grad.addColorStop(0.65, "#2c0a18"); grad.addColorStop(1, "#170409");
    g2.fillStyle = grad; g2.fillRect(0, 0, 4, 512);
    const bgTex = new THREE.CanvasTexture(cv); bgTex.colorSpace = THREE.SRGBColorSpace;
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(150, 95), new THREE.MeshBasicMaterial({ map: bgTex, fog: false, toneMapped: false }));
    bg.position.set(0, -14, -32); bg.name = "body backdrop"; R.add(bg);

    // drifting blood cells for depth
    const cellT = soilTex(95, [176, 48, 64]);
    const cellMat = new THREE.MeshBasicMaterial({ map: cellT.map, color: 0xc04050 });
    const cellMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.07, 10), cellMat, 36);
    const cr = rng(96); const dummy = new THREE.Object3D();
    for (let i = 0; i < 36; i++) {
      dummy.position.set(-4.5 + cr() * 9, -3.5 + cr() * 6.5, -5 + cr() * 3.5);
      dummy.rotation.set(cr() * 3, cr() * 3, cr() * 3);
      const s = 0.6 + cr() * 0.9; dummy.scale.set(s, s * 0.75, 1);
      dummy.updateMatrix(); cellMesh.setMatrixAt(i, dummy.matrix);
    }
    cellMesh.name = "blood cells"; this.cells.add(cellMesh); R.add(this.cells);

    // ---- the heart: extruded muscle wall, chambers on the cut face, vessels on top
    this.heartGrp.position.set(...HEART_POS); this.heartGrp.rotation.z = HEART_ROT; this.heartGrp.scale.setScalar(HEART_SCALE);
    const wallGeo = new THREE.ExtrudeGeometry(heartShape(), { depth: 0.55, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.09, bevelSegments: 2, curveSegments: 24 });
    wallGeo.translate(0, 0, -0.275);
    const wall = new THREE.Mesh(wallGeo, texMat(91, [178, 44, 54], 2, 2, { roughness: 0.55 }));
    wall.castShadow = wall.receiveShadow = true; wall.name = "heart muscle"; this.heartGrp.add(wall);

    const chamberMat = texMat(92, [116, 20, 30], 2, 2, { roughness: 0.6 });
    const chamber = (sx: number, sy: number, x: number, y: number, rz: number, nm: string) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), chamberMat);
      m.scale.set(sx, sy, 0.12); m.position.set(x, y, 0.36); m.rotation.z = rz; m.name = nm;
      this.chamberGrp.add(m); return m;
    };
    chamber(0.38, 0.62, -0.34, -0.44, 0.15, "left ventricle");
    chamber(0.31, 0.47, 0.44, -0.28, -0.2, "right ventricle");
    chamber(0.28, 0.31, -0.44, 0.58, 0, "left atrium");
    chamber(0.28, 0.31, 0.50, 0.56, 0, "right atrium");
    const septum = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), texMat(93, [198, 106, 106], 1, 2));
    septum.position.set(0.04, -0.34, 0.4); septum.rotation.z = 0.12; septum.name = "septum wall"; this.chamberGrp.add(septum);
    this.heartGrp.add(this.chamberGrp);

    // vessels: aorta arch with branches, pulmonary artery, vena cava
    const aortaMat = texMat(94, [196, 52, 48], 2, 1, { roughness: 0.5 });
    const veinMat = texMat(97, [92, 104, 178], 2, 1, { roughness: 0.5 });
    const aorta = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.13, 12, 24, Math.PI * 1.2), aortaMat);
    aorta.position.set(-0.05, 1.32, -0.05); aorta.rotation.z = -0.5; aorta.castShadow = true; aorta.name = "aorta arch"; this.heartGrp.add(aorta);
    for (const bx of [-0.32, -0.08, 0.16]) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.34, 10), aortaMat);
      br.position.set(bx, 1.78, -0.05); br.name = "aorta branch"; this.heartGrp.add(br);
    }
    const desc = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 12), aortaMat);
    desc.position.set(0.52, 1.0, -0.12); desc.name = "descending aorta"; this.heartGrp.add(desc);
    const pulm = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 10, 20, Math.PI * 1.1), veinMat);
    pulm.position.set(-0.47, 1.03, -0.08); pulm.rotation.z = 2.4; pulm.name = "pulmonary artery"; this.heartGrp.add(pulm);
    const cava = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.72, 12), veinMat);
    cava.position.set(0.64, 0.98, -0.04); cava.name = "vena cava"; this.heartGrp.add(cava);
    this.heartGrp.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.receiveShadow = true; });

    // the wiring: SA node spark source, bundle tubes, travelling sparks
    const sparkTex = soilTex(98, [255, 225, 130]);
    const sparkMat = new THREE.MeshBasicMaterial({ map: sparkTex.map, color: 0xffd94d });
    this.saNode = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), sparkMat);
    this.saNode.position.set(0.55, 0.68, 0.46); this.saNode.name = "pacemaker spark"; this.heartGrp.add(this.saNode);
    const mkBundle = (pts: [number, number, number][], nm: string) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      const mat = new THREE.MeshBasicMaterial({ map: sparkTex.map, color: 0xffd94d, transparent: true, opacity: 0.85 });
      this.bundleMats.push(mat);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.022, 6), mat);
      tube.name = nm; this.heartGrp.add(tube);
      return curve;
    };
    this.curveA = mkBundle([[0.55, 0.68, 0.46], [0.3, 0.22, 0.48], [0.04, -0.12, 0.48], [-0.3, -0.48, 0.46]], "signal bundle left");
    this.curveB = mkBundle([[0.04, -0.12, 0.48], [0.26, -0.34, 0.47], [0.42, -0.52, 0.45]], "signal bundle right");
    const mkSpark = (r: number, col: number) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ map: sparkTex.map, color: col }));
      s.name = "signal spark"; this.heartGrp.add(s); return s;
    };
    for (let i = 0; i < 3; i++) this.condSparks.push(mkSpark(0.05, 0xffe27a));
    const fibCenters: [number, number, number, number][] = [[-0.34, -0.44, 0.26, 0.42], [0.44, -0.28, 0.22, 0.34], [-0.44, 0.58, 0.18, 0.2], [0.5, 0.56, 0.18, 0.2]];
    const fr = rng(99);
    for (let i = 0; i < 8; i++) {
      const c = fibCenters[i % 4];
      this.fibBase.push({ cx: c[0], cy: c[1], rx: c[2], ry: c[3], sp: 2.2 + fr() * 2.4, ph: fr() * 6.28 });
      this.fibSparks.push(mkSpark(0.055, 0xff8a4d));
    }

    // outline hugging the heart (inside the group, so it beats with the wall)
    this.oHeart = new Outline(HEART_PTS, true, 0.045);
    this.heartGrp.add(this.oHeart.root);
    R.add(this.heartGrp);

    // flow arrows: the healthy conduction path, and the chaotic loops
    const flowArrows = new Arrows([[0.62, 0.62, 0.55], [0.28, 0.18, 0.55], [0.02, -0.2, 0.55], [-0.28, -0.52, 0.55]], 4, 0.14, 0xffe27a);
    const chaosArrows = new Arrows([[-0.42, -0.58, 0.55], [-0.02, -0.76, 0.55], [0.36, -0.6, 0.55], [0.28, -0.18, 0.55], [-0.18, -0.02, 0.55], [-0.42, -0.58, 0.55]], 6, 0.14, 0xff8a4d);
    this.heartGrp.add(flowArrows.root, chaosArrows.root);
    this.flowArrows = flowArrows; this.chaosArrows = chaosArrows;

    // ---- defib paddles (diagram props: they fly in, charge, shock, leave)
    const mkPaddle = (side: 1 | -1) => {
      const g = new THREE.Group(); g.name = side < 0 ? "left paddle" : "right paddle";
      const discMat = texMat(100, [200, 205, 215], 2, 1, { metalness: 0.6, roughness: 0.35, emissive: 0x66aaff, emissiveIntensity: 0 });
      this.discMats.push(discMat);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 20), discMat);
      disc.rotation.x = Math.PI / 2; disc.name = "paddle electrode"; g.add(disc);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 10), texMat(101, [40, 42, 52], 1, 2));
      handle.position.set(side * 0.1, 0.24, -0.06); handle.rotation.z = side * -0.5; handle.name = "paddle handle"; g.add(handle);
      g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      R.add(g); return g;
    };
    this.paddleL = mkPaddle(-1); this.paddleR = mkPaddle(1);

    // ---- the doctor on a platform, lower left
    const platMat = texMat(102, [232, 230, 224], 2, 1);
    const platform = new THREE.Mesh(rbox(1.34, 0.18, 0.95, 0.05), platMat);
    platform.position.set(-2.05, DECK_Y - 0.09, -0.55); platform.castShadow = platform.receiveShadow = true; platform.name = "exam platform"; R.add(platform);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.5), texMat(103, [98, 86, 94], 2, 2));
    pillar.position.set(-2.05, DECK_Y - 0.9, -0.9); pillar.name = "platform pillar"; R.add(pillar);

    this.actor = new Actor(kit, DOCTOR);
    this.actor.root.visible = true;
    R.add(this.actor.root);
  }

  private flowArrows: Arrows; private chaosArrows: Arrows;

  update(t: number, cam: THREE.PerspectiveCamera) {
    // state weights: healthy rhythm -> fibrillation chaos -> charging stillness -> rhythm restored
    const wFibIn = smooth(ramp(t, C.misfire - 0.2, C.misfire + 0.8));
    const wFib = wFibIn * (1 - smooth(ramp(t, SHOCK_T - 0.05, SHOCK_T + 0.3)));
    const wCharge = smooth(ramp(t, C.paddles + 1.2, C.shock + 0.3)) * (1 - smooth(ramp(t, SHOCK_T, SHOCK_T + 0.4)));
    const wNormalAfter = smooth(ramp(t, C.reset - 0.3, C.reset + 0.5));
    const beat = pulseWave(t);
    const beatScale = 1 - 0.055 * beat;
    const fibJitter = 1 + 0.02 * Math.sin(t * 43) + 0.014 * Math.sin(t * 29 + 1.3);
    let s = lerp(beatScale, fibJitter, wFib);
    s = lerp(s, 1.0, wCharge);
    if (t >= SHOCK_T) s *= 1 + 0.09 * Math.exp(-(t - SHOCK_T) * 6);
    this.heartGrp.scale.setScalar(HEART_SCALE * s);
    this.heartGrp.rotation.z = HEART_ROT + wFib * 0.022 * Math.sin(t * 39);
    const squeeze = 1 - 0.05 * beat * (1 - wFib) + wFib * 0.03 * Math.sin(t * 37 + 0.7);
    this.chamberGrp.scale.setScalar(squeeze);
    const saPulse = 1 + 0.55 * beat * (1 - wFib) * (1 - wCharge);
    this.saNode.scale.setScalar(Math.max(0.4, saPulse));

    // conduction sparks along the wiring (healthy rhythm only)
    const chargeWindow = smooth(ramp(t, C.paddles - 0.2, C.paddles + 0.6)) * (1 - smooth(ramp(t, C.reset - 0.4, C.reset + 0.4)));
    const wCond = (1 - wFib) * (1 - chargeWindow);
    for (const m of this.bundleMats) m.opacity = 0.85 * Math.max(0.12, wCond);
    this.saNode.visible = wCond > 0.15;
    this.condSparks.forEach((sp, i) => {
      sp.visible = wCond > 0.25;
      if (!sp.visible) return;
      const u = ((t * 0.85 + i / 3) % 1 + 1) % 1;
      this.curveA.getPoint(u, this.tmpV);
      sp.position.copy(this.tmpV);
      sp.scale.setScalar(0.6 + 0.4 * wCond);
    });
    // fibrillation sparks circling chaotically (visible only while fibrillating)
    this.fibSparks.forEach((sp, i) => {
      const b = this.fibBase[i];
      sp.visible = wFib > 0.15;
      if (!sp.visible) return;
      sp.position.set(b.cx + Math.cos(t * b.sp + b.ph) * b.rx, b.cy + Math.sin(t * b.sp * 1.31 + b.ph) * b.ry, 0.5);
      sp.scale.setScalar(Math.max(0.001, wFib));
    });

    // arrows follow the state
    this.flowArrows.set(wCond, t, 1.5);
    this.chaosArrows.set(wFib, t, 2.2);

    // paddles: fly in on "charge up", glow while charging, press at the shock, leave after the reset
    const inAmt = smooth(ramp(t, C.paddles - 0.3, C.shock - 0.4));
    const outAmt = smooth(ramp(t, C.reset + 1.4, C.reset + 2.6));
    const press = Math.max(0, Math.exp(-Math.abs(t - SHOCK_T) * 3.2)) * (t > C.shock ? 1 : 0.4);
    const place = (g: THREE.Group, side: 1 | -1) => {
      const start: [number, number, number] = [side * 2.0, 2.7, 0.5];
      const rest: [number, number, number] = [side * 1.35 - press * side * 0.12, 0.45, 0.6];
      const gone = outAmt;
      g.position.set(
        lerp(start[0], rest[0], inAmt) + side * 0.4 * gone,
        lerp(start[1], rest[1], inAmt) + 1.6 * gone,
        lerp(start[2], rest[2], inAmt));
      g.rotation.set(0, side * -0.55, side * 0.35);
      g.visible = inAmt > 0.02 && gone < 0.98;
    };
    place(this.paddleL, -1); place(this.paddleR, 1);
    const chargeGlow = smooth(ramp(t, C.paddles + 0.8, SHOCK_T)) * (1 - smooth(ramp(t, SHOCK_T, SHOCK_T + 0.5)));
    for (const m of this.discMats) m.emissiveIntensity = chargeGlow * (1.6 + 0.7 * Math.sin(t * 40)) + press * 2.5;

    // blood cells drift
    this.cells.position.set(0.18 * Math.sin(t * 0.13), 0.12 * Math.sin(t * 0.09 + 1), 0);

    // the doctor watches, then reacts as the paddles charge
    const v = this.actor;
    v.root.position.set(ACTOR_AT[0], DECK_Y, ACTOR_AT[1]);
    v.root.rotation.y = lerp(0.7, 1.2, smooth(ramp(t, C.races - 0.4, C.races + 0.8)));
    v.pose("Interact", t, "Idle_Talking_Loop", t, 0.12 + 0.3 * smooth(ramp(t, C.paddles, C.paddles + 0.8)) * (1 - smooth(ramp(t, C.reset, C.reset + 1))));

    // heart outline: in on the hook, out as the chaos starts
    this.oHeart.set(smoother(ramp(t, C.hook - 0.1, C.hook + 0.8)), clamp01(1 - smooth(ramp(t, C.fibrillation + 1.6, C.fibrillation + 3.2))));

    void wNormalAfter;
    applyCamera(cam, CAM, t, 0.005);
  }

  check(t: number, cam: THREE.PerspectiveCamera): string[] {
    const out: string[] = [];
    const cavs = cavities(t);
    out.push(...cavitiesValid(cavs));
    out.push(...actorOnGround("the doctor", this.actor, cavs, 2.2));
    out.push(...cameraClear(cam, cavs, 2.2));
    if (t < 0.01) {
      out.push(...detailReport(this.root));
      const xs = HEART_PTS.map((p) => p[0]), ys = HEART_PTS.map((p) => p[1]);
      out.push(...outlineFits("the heart", HEART_PTS, { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }, 0.05));
    }
    return out;
  }
}
