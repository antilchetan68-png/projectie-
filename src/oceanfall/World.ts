// The oceanfall short, "A Waterfall Inside the Ocean": its world.
// A vertical cut through the sea between Greenland and Iceland: cold Arctic water rides over warmer Atlantic
// water along the top, sinks onto a rock sill, then pours over the edge of an underwater cliff and falls
// three thousand metres (schematic scale) to the basin floor. A research ship and its sailor sit on the
// surface for scale; a submersible watches from the deep basin. One continuous camera take sells the fall.
import * as THREE from "three";
import { Cavity } from "../engine/earth";
import { Actor, Kit, Look } from "../engine/actor";
import { Outline, applyCamera, CamKey, ramp, smooth, smoother, lerp, easeOutBack, clamp01 } from "../engine/fx";
import { Arrows } from "../engine/props";
import { soilTex, woodTex, rng } from "../engine/tex";
import { lump, rbox, detailReport } from "../engine/detail";
import { actorOnGround, outlineFits, cameraClear, cavitiesValid } from "../engine/checks";
import { C, SECONDS } from "./story";

const SURF = 0;                       // the sea surface
const IFACE = -0.8;                  // warm water above, cold water below
const SILL = -1.58;                   // top of the rock sill the cold water slides along
const CLIFF_X = 1.28;                 // the underwater cliff edge
const BASIN_Y = -4.35;                // the basin floor, a whole scene-height below the sill
const COLUMN = { x0: 1.32, x1: 1.98, y0: -4.37, y1: -1.5 };   // the falling water, hugging the cliff face
const DECK_Y = 0.335;                 // ship deck height for the sailor's feet
const SHIP_AT: [number, number, number] = [-1.45, 0, -0.8];
const ACTOR_AT: [number, number] = [-0.9, -0.6];             // x, z on the ship's front deck
const SUB_AT: [number, number, number] = [2.55, -3.0, -0.55];

const cavities = (t: number): Cavity[] => {
  void t;
  return [
    { x0: -4.57, x1: CLIFF_X, y0: -4.6, y1: SILL, d: 2.2 },
    { x0: CLIFF_X, x1: 4.5, y0: -4.65, y1: BASIN_Y, d: 2.2 },
  ];
};

const CAM: CamKey[] = [
  { t: 0, pos: [-0.2, 1.7, 13.4], look: [0.1, -0.9, 0] },
  { t: C.greenland - 0.3, move: 1.2, pos: [-0.2, 0.8, 9.8], look: [0, -1.6, 0] },
  { t: C.sinks, move: 1.2, pos: [0.4, 0.1, 8.6], look: [0.5, -2.2, 0] },
  { t: C.pours, move: 1.3, pos: [1.0, -0.6, 7.8], look: [1.25, -2.6, 0] },
  { t: C.spill, move: 1.3, pos: [1.0, -1.7, 7.9], look: [1.35, -3.9, 0] },
  { t: C.darkness, move: 1.5, pos: [0.3, -1.5, 10.2], look: [0.7, -2.7, 0] },
  { t: SECONDS, move: 1.8, pos: [0, 0.4, 13.2], look: [0.1, -1.9, 0] },
];

const SAILOR: Look = { top: 0x2e7f8f, bottom: 0x39404d, skin: 0xb07a52, shoes: 0x2b2b2e, hat: "hair", hatColor: 0x1c1713, height: 1.72, belt: 0x22252b, cuffs: 0xf2c33c, collar: 0x22404d };

const texMat = (seed: number, rgb: [number, number, number], rx = 4, ry = 4, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
  const t = soilTex(seed, rgb); t.map.repeat.set(rx, ry); t.bump.repeat.set(rx, ry);
  return { tex: t, mat: new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 0.5, roughness: 0.9, ...extra }) };
};

export class World {
  root = new THREE.Group();
  exposure = 0.82;
  private sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  private hemi = new THREE.HemisphereLight(0xdcebff, 0x1a4a6b, 1.05);
  private fog = new THREE.Fog(0x14496b, 26, 120);
  private ship = new THREE.Group();
  private sub = new THREE.Group();
  private actor: Actor;
  private surfMap: THREE.Texture;
  private colMap: THREE.Texture;
  private colMat: THREE.MeshStandardMaterial;
  private sillMat: THREE.MeshStandardMaterial;
  private ifaceMat: THREE.MeshStandardMaterial;
  private coneMat: THREE.MeshBasicMaterial;
  private streaks: THREE.InstancedMesh;
  private streakMat: THREE.MeshBasicMaterial;
  private drops: { x: number; z: number; speed: number; ph: number }[] = [];
  private driftArrows: Arrows; private sillArrows: Arrows; private downArrows: Arrows; private spreadArrows: Arrows;
  private oFalls: Outline;
  private dummy = new THREE.Object3D();

  constructor(kit: Kit) {
    const R = this.root;
    R.add(this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 140;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.sun.position.set(-7, 22, 36); this.sun.target.position.set(0, -2, -1);

    // backdrop: one tall gradient sphere, sky at the top melting into the deep
    const cv = document.createElement("canvas"); cv.width = 4; cv.height = 512;
    const g2 = cv.getContext("2d")!;
    const grad = g2.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#dceefb"); grad.addColorStop(0.18, "#9fc9e8"); grad.addColorStop(0.32, "#5da8cf");
    grad.addColorStop(0.46, "#2b7ba8"); grad.addColorStop(0.62, "#14507c"); grad.addColorStop(0.82, "#0a3355"); grad.addColorStop(1, "#04182e");
    g2.fillStyle = grad; g2.fillRect(0, 0, 4, 512);
    const bgTex = new THREE.CanvasTexture(cv); bgTex.colorSpace = THREE.SRGBColorSpace;
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(150, 95), new THREE.MeshBasicMaterial({ map: bgTex, fog: false, toneMapped: false }));
    bg.position.set(0, -14, -32);
    bg.name = "sea and sky backdrop"; R.add(bg);

    // ---- rock: the sill plateau with its cliff face, and the basin floor below the fall
    const rockA = texMat(51, [92, 96, 104], 6, 3);
    const plateau = new THREE.Mesh(new THREE.BoxGeometry(CLIFF_X + 4.57, SILL + 4.6, 1.5), rockA.mat);
    plateau.position.set((CLIFF_X - 4.57) / 2, (SILL - 4.6) / 2, -0.75); plateau.name = "rock sill";
    const rockB = texMat(52, [88, 84, 80], 4, 1);
    const basinFloor = new THREE.Mesh(new THREE.BoxGeometry(4.5 - CLIFF_X, 0.3, 1.5), rockB.mat);
    basinFloor.position.set((CLIFF_X + 4.5) / 2, BASIN_Y - 0.15, -0.75); basinFloor.name = "basin floor";
    plateau.receiveShadow = basinFloor.receiveShadow = true;
    const bottomSlab = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.8, 1.5), rockB.mat);
    bottomSlab.position.set(0, BASIN_Y - 0.4, -0.75); bottomSlab.receiveShadow = true; bottomSlab.name = "deep rock base"; R.add(bottomSlab);
    R.add(plateau, basinFloor);
    const rr = rng(53);
    for (let i = 0; i < 12; i++) {
      const onSill = i < 4;
      const b = new THREE.Mesh(lump(0.3 + rr() * 0.5, 0.18 + rr() * 0.25, 0.3 + rr() * 0.4, 0.08, 60 + i, 5, 1.3), i % 2 ? rockA.mat : rockB.mat);
      b.position.set(onSill ? -4 + rr() * 4.6 : 1.5 + rr() * 2.7, onSill ? SILL - 0.03 : BASIN_Y + 0.02, -0.35 - rr() * 0.8);
      b.rotation.y = rr() * 3; b.castShadow = b.receiveShadow = true; b.name = "boulder"; R.add(b);
    }

    // ---- the water masses (transparent, textured, front faces aligned at the cut)
    const warm = texMat(61, [52, 150, 175], 7, 1, { transparent: true, opacity: 0.42, roughness: 0.3, depthWrite: false });
    const warmBox = new THREE.Mesh(new THREE.BoxGeometry(8.8, -IFACE, 1.5), warm.mat);
    warmBox.position.set(0, IFACE / 2, -0.75); warmBox.renderOrder = 2; warmBox.name = "warm layer"; R.add(warmBox);
    const cold = texMat(62, [16, 84, 140], 6, 1, { transparent: true, opacity: 0.8, roughness: 0.35, depthWrite: false });
    const coldBox = new THREE.Mesh(new THREE.BoxGeometry(CLIFF_X + 4.3, SILL - IFACE, 1.5), cold.mat);
    coldBox.position.set((CLIFF_X - 4.3) / 2, (IFACE + SILL) / 2, -0.75); coldBox.renderOrder = 3; coldBox.name = "cold layer"; R.add(coldBox);
    const deep = texMat(63, [24, 96, 155], 3, 3, { transparent: true, opacity: 0.78, roughness: 0.4, depthWrite: false });
    const basinBox = new THREE.Mesh(new THREE.BoxGeometry(4.3 - CLIFF_X, BASIN_Y - IFACE, 1.5), deep.mat);
    basinBox.position.set((CLIFF_X + 4.3) / 2, (IFACE + BASIN_Y) / 2, -0.75); basinBox.renderOrder = 3; basinBox.name = "deep basin"; R.add(basinBox);
    const iface = texMat(65, [170, 225, 245], 8, 1, { transparent: true, opacity: 0.5, roughness: 0.2, depthWrite: false, emissive: 0x2a6a8a, emissiveIntensity: 0.35 });
    this.ifaceMat = iface.mat;
    const ifaceBox = new THREE.Mesh(new THREE.BoxGeometry(CLIFF_X + 4.3, 0.05, 1.5), iface.mat);
    ifaceBox.position.set((CLIFF_X - 4.3) / 2, IFACE - 0.02, -0.75); ifaceBox.renderOrder = 4; ifaceBox.name = "the meeting line"; R.add(ifaceBox);

    // the cold stream sliding along the sill toward the edge
    const sillT = texMat(66, [110, 190, 230], 3, 1, { transparent: true, opacity: 0.3, roughness: 0.25, depthWrite: false, emissive: 0x1a5a80, emissiveIntensity: 0.4 });
    this.sillMat = sillT.mat;
    const sillStream = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.07, 0.9), sillT.mat);
    sillStream.position.set(0.05, SILL + 0.035, -0.75); sillStream.renderOrder = 4; sillStream.name = "cold stream on the sill"; R.add(sillStream);

    // the falling column itself (top-anchored so it can pour in by scaling)
    const colT = texMat(64, [110, 205, 245], 1, 3, { transparent: true, opacity: 0.88, roughness: 0.25, depthWrite: false, emissive: 0x1a5a80, emissiveIntensity: 0.5 });
    this.colMat = colT.mat; this.colMap = colT.tex.map;
    const colGeo = new THREE.BoxGeometry(COLUMN.x1 - COLUMN.x0, COLUMN.y1 - COLUMN.y0, 1.1);
    colGeo.translate(0, -(COLUMN.y1 - COLUMN.y0) / 2, 0);
    const column = new THREE.Mesh(colGeo, colT.mat);
    column.position.set((COLUMN.x0 + COLUMN.x1) / 2, COLUMN.y1, -0.75); column.renderOrder = 5; column.name = "the falling water"; R.add(column);
    this.columnMesh = column;

    // sea surface with a slow drift
    const surfT = texMat(67, [70, 165, 195], 7, 2, { transparent: true, opacity: 0.85, roughness: 0.25, depthWrite: false });
    this.surfMap = surfT.tex.map;
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 3.0), surfT.mat);
    surf.rotation.x = -Math.PI / 2; surf.position.set(0, SURF + 0.02, -0.9); surf.renderOrder = 2; surf.name = "sea surface"; R.add(surf);

    // drifting motes in the warm water
    const mr = rng(71); const mpos: number[] = [];
    for (let i = 0; i < 90; i++) mpos.push(-4.2 + mr() * 8.4, -0.15 - mr() * 0.55, -1.3 + mr() * 1.1);
    const mgeo = new THREE.BufferGeometry(); mgeo.setAttribute("position", new THREE.Float32BufferAttribute(mpos, 3));
    const motes = new THREE.Points(mgeo, new THREE.PointsMaterial({ color: 0xcfeaf5, size: 0.045, transparent: true, opacity: 0.55, depthWrite: false }));
    motes.renderOrder = 3; motes.name = "drifting motes"; R.add(motes);

    // falling streaks inside the column
    const sr = rng(72);
    for (let i = 0; i < 130; i++) this.drops.push({ x: COLUMN.x0 + 0.05 + sr() * (COLUMN.x1 - COLUMN.x0 - 0.1), z: -1.2 + sr() * 0.85, speed: 2.0 + sr() * 1.3, ph: sr() });
    const streakTex = soilTex(76, [200, 238, 255]);
    this.streakMat = new THREE.MeshBasicMaterial({ map: streakTex.map, color: 0xd8f2ff, transparent: true, opacity: 0, depthWrite: false });
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.42, 0.035), this.streakMat, this.drops.length);
    this.streaks.renderOrder = 6; this.streaks.name = "falling streaks"; this.streaks.frustumCulled = false; R.add(this.streaks);

    // ---- coasts: Greenland (left, snowy) and Iceland (right, dark)
    const coastL = texMat(81, [105, 108, 100], 3, 2);
    const snowT = texMat(82, [240, 244, 248], 3, 2);
    const gl = new THREE.Mesh(lump(1.6, 1.25, 1.3, 0.1, 81, 7, 1.2), coastL.mat);
    gl.scale.y = 0.72; gl.position.set(-3.35, 0.1, -1.35); gl.castShadow = gl.receiveShadow = true; gl.name = "Greenland coast"; R.add(gl);
    const glSnow = new THREE.Mesh(lump(1.15, 0.7, 0.95, 0.08, 82, 7, 1.2), snowT.mat);
    glSnow.scale.y = 0.6; glSnow.position.set(-3.4, 0.72, -1.35); glSnow.castShadow = true; glSnow.name = "Greenland snow"; R.add(glSnow);
    const coastR = texMat(83, [82, 84, 88], 3, 2);
    const ic = new THREE.Mesh(lump(1.25, 0.85, 1.1, 0.1, 83, 7, 1.2), coastR.mat);
    ic.scale.y = 0.68; ic.position.set(3.4, 0.08, -1.4); ic.castShadow = ic.receiveShadow = true; ic.name = "Iceland coast"; R.add(ic);
    const icSnow = new THREE.Mesh(lump(0.7, 0.4, 0.6, 0.06, 84, 7, 1.2), snowT.mat);
    icSnow.scale.y = 0.55; icSnow.position.set(3.45, 0.5, -1.4); icSnow.castShadow = true; icSnow.name = "Iceland snow"; R.add(icSnow);

    // ---- the research ship (the sailor's ground, and the scale reference)
    this.ship.name = "research ship"; this.ship.position.set(...SHIP_AT);
    const hullT = texMat(71, [150, 60, 44], 3, 1);
    const hull = new THREE.Mesh(rbox(1.7, 0.34, 0.62, 0.05), hullT.mat); hull.position.y = 0.14; hull.name = "ship hull"; this.ship.add(hull);
    const deckTex = woodTex(5); deckTex.wrapS = deckTex.wrapT = THREE.RepeatWrapping; deckTex.repeat.set(3, 1);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.04, 0.54), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.9 }));
    deck.position.y = 0.315; deck.name = "ship deck"; this.ship.add(deck);
    const railT = texMat(74, [120, 92, 60], 2, 1);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.05, 0.04), railT.mat); rail.position.set(0, 0.36, 0.26); rail.name = "ship rail"; this.ship.add(rail);
    const cabT = texMat(72, [235, 238, 240], 2, 1);
    const cabin = new THREE.Mesh(rbox(0.55, 0.42, 0.5, 0.03), cabT.mat); cabin.position.set(-0.45, 0.55, 0); cabin.name = "ship cabin"; this.ship.add(cabin);
    const winT = texMat(75, [30, 48, 64], 1, 1);
    for (const wx of [-0.58, -0.38]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.02), winT.mat);
      win.position.set(wx, 0.62, 0.26); win.name = "cabin window"; this.ship.add(win);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 1.1, 8), railT.mat); mast.position.set(0.58, 0.85, 0); mast.name = "ship mast"; this.ship.add(mast);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.3, 12), winT.mat); funnel.position.set(-0.72, 0.9, 0); funnel.name = "ship funnel"; this.ship.add(funnel);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.015), hullT.mat); flag.position.set(0.69, 1.32, 0); flag.name = "ship flag"; this.ship.add(flag);
    this.ship.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    R.add(this.ship);

    // ---- the submersible watching from the deep basin
    this.sub.name = "submersible"; this.sub.position.set(...SUB_AT);
    const subT = texMat(73, [235, 185, 55], 3, 2);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), subT.mat);
    body.scale.set(1.5, 0.85, 0.85); body.name = "sub hull"; this.sub.add(body);
    const sail = new THREE.Mesh(rbox(0.36, 0.2, 0.3, 0.04), subT.mat); sail.position.set(0.05, 0.3, 0); sail.name = "sub sail"; this.sub.add(sail);
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 14), winT.mat);
    port.rotation.z = Math.PI / 2; port.position.set(-0.48, 0.02, 0); port.name = "sub viewport"; this.sub.add(port);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.3), subT.mat);
      fin.position.set(0.5, 0.05, s * 0.2); fin.name = "sub fin"; this.sub.add(fin);
    }
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.4), winT.mat); skid.position.set(0, -0.3, 0); skid.name = "sub skid"; this.sub.add(skid);
    const coneT = soilTex(77, [255, 240, 180]);
    this.coneMat = new THREE.MeshBasicMaterial({ map: coneT.map, color: 0xffe9a8, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 20, 1, true), this.coneMat);
    cone.rotation.z = -Math.PI / 2; cone.position.set(-1.25, 0.02, 0); cone.renderOrder = 7; cone.name = "headlight cone"; this.sub.add(cone);
    this.sub.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    cone.castShadow = false;
    R.add(this.sub);

    // ---- flow arrows: drift, sill slide, the fall, the spread
    this.driftArrows = new Arrows([[-3.5, -0.5, -0.25], [-1.4, -0.5, -0.25], [0.8, -0.5, -0.25]], 4, 0.2, 0xbfe9ff);
    this.sillArrows = new Arrows([[-1.7, -1.4, -0.25], [0.1, -1.4, -0.25], [1.1, -1.4, -0.25]], 4, 0.18, 0xd8f4ff);
    this.downArrows = new Arrows([[1.65, -1.7, -0.2], [1.65, -2.6, -0.2], [1.65, -3.5, -0.2], [1.65, -4.1, -0.2]], 5, 0.24, 0xd8f4ff);
    this.spreadArrows = new Arrows([[1.8, -4.1, -0.25], [2.8, -4.1, -0.25], [3.9, -4.1, -0.25]], 4, 0.2, 0xbfe9ff);
    R.add(this.driftArrows.root, this.sillArrows.root, this.downArrows.root, this.spreadArrows.root);

    // outline around the falling water for its reveal
    this.oFalls = new Outline([[COLUMN.x0 - 0.06, -4.4, 0.06], [COLUMN.x1 + 0.06, -4.4, 0.06], [COLUMN.x1 + 0.06, COLUMN.y1 + 0.03, 0.06], [COLUMN.x0 - 0.06, COLUMN.y1 + 0.03, 0.06]], true, 0.05);
    R.add(this.oFalls.root);

    // the sailor on deck
    this.actor = new Actor(kit, SAILOR);
    this.actor.root.visible = true;
    R.add(this.actor.root);
  }

  private columnMesh!: THREE.Mesh;

  update(t: number, cam: THREE.PerspectiveCamera) {
    const driftAmt = smooth(ramp(t, C.arctic - 0.2, C.arctic + 0.8));
    const sinkAmt = smooth(ramp(t, C.sinks - 0.2, C.sinks + 0.6));
    const pourAmt = smooth(ramp(t, C.pours - 0.5, C.pours + 0.7));
    const spillAmt = smooth(ramp(t, C.spill - 0.2, C.spill + 0.9));

    // sea surface drift and the column's downward scroll
    this.surfMap.offset.x = (t * 0.02) % 1; this.surfMap.offset.y = (t * 0.007) % 1;
    this.columnMesh.scale.y = Math.max(0.001, pourAmt);
    this.columnMesh.visible = pourAmt > 0.02;
    if (pourAmt > 0.02) this.colMap.offset.y = (-t * 0.45) % 1;
    this.ifaceMat.opacity = 0.24 + 0.09 * Math.sin(t * 1.7) * driftAmt + 0.04 * (1 - driftAmt);
    this.sillMat.opacity = 0.25 + 0.55 * sinkAmt;

    // falling streaks (only once the water pours)
    const SPAN = 2.52;
    this.streaks.visible = pourAmt > 0.03;
    this.streakMat.opacity = 0.9 * pourAmt;
    if (this.streaks.visible) {
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        const fall = (((t * d.speed + d.ph * SPAN) % SPAN) + SPAN) % SPAN;
        this.dummy.position.set(d.x, -1.78 - fall, d.z);
        this.dummy.scale.set(1, 0.6 + pourAmt * 0.7, 1);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.streaks.setMatrixAt(i, this.dummy.matrix);
      }
      this.streaks.instanceMatrix.needsUpdate = true;
    }

    // ship bobbing, sailor riding the deck
    const bobY = 0.03 * Math.sin(t * 0.9 + 1);
    this.ship.position.y = bobY;
    this.ship.rotation.z = 0.018 * Math.sin(t * 0.9);
    const v = this.actor;
    v.root.position.set(ACTOR_AT[0], DECK_Y + bobY, ACTOR_AT[1]);
    v.root.rotation.y = lerp(0.5, 1.15, smooth(ramp(t, C.greenland - 0.6, C.greenland + 0.9)));
    v.pose("Interact", t, "Idle_Talking_Loop", t, 0.15 * smooth(ramp(t, C.greenland - 0.3, C.greenland + 0.6)));

    // submersible: pops in as the scale proof, then hovers with its light on the falls
    const subIn = easeOutBack(clamp01(ramp(t, C.spill - 0.3, C.spill + 0.5)));
    this.sub.scale.setScalar(Math.max(0.001, subIn));
    this.sub.position.y = SUB_AT[1] + 0.05 * Math.sin(t * 0.6);
    this.sub.rotation.z = 0.03 * Math.sin(t * 0.5 + 2);
    this.coneMat.opacity = 0.13 + 0.03 * Math.sin(t * 1.3);

    // flow arrows by beat
    this.driftArrows.set(driftAmt * (1 - smooth(ramp(t, C.sinks + 1, C.sinks + 3))), t, 1.2);
    this.sillArrows.set(sinkAmt * (1 - smooth(ramp(t, C.pours + 1, C.pours + 2.5))), t, 1.4);
    this.downArrows.set(pourAmt * (1 - 0.45 * smooth(ramp(t, C.hidden, C.hidden + 1))), t, 1.6);
    this.spreadArrows.set(spillAmt, t, 1.3);

    // outline on the falling water from its reveal until the payoff
    this.oFalls.set(smoother(ramp(t, C.pours - 0.05, C.pours + 0.7)), clamp01(1 - Math.max(0, t - C.hidden - 0.3) / 1.4));

    applyCamera(cam, CAM, t, 0.005);
  }

  check(t: number, cam: THREE.PerspectiveCamera): string[] {
    const out: string[] = [];
    const cavs = cavities(t);
    out.push(...cavitiesValid(cavs));
    out.push(...actorOnGround("the sailor", this.actor, cavs, 2.2));
    out.push(...cameraClear(cam, cavs, 2.2));
    if (t < 0.01) {
      out.push(...detailReport(this.root));
      const pts: [number, number, number][] = [[COLUMN.x0 - 0.06, -4.4, 0.06], [COLUMN.x1 + 0.06, -4.4, 0.06], [COLUMN.x1 + 0.06, COLUMN.y1 + 0.03, 0.06], [COLUMN.x0 - 0.06, COLUMN.y1 + 0.03, 0.06]];
      out.push(...outlineFits("the falling water", pts, { x0: COLUMN.x0 - 0.06, x1: COLUMN.x1 + 0.06, y0: -4.4, y1: COLUMN.y1 + 0.03 }, 0.05));
    }
    return out;
  }
}
