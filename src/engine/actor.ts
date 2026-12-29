// Rigged people. One CC0 model (Quaternius, Universal Animation Library, standard: a mannequin with 46 animation clips)
// is loaded once; every Actor is a clone with its own colours, props on bones and its own pose per frame.
// Clothing is painted per vertex from the bone each vertex follows: head and hands get skin, the rest gets cloth.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { staticFile } from "remotion";

export type Kit = { scene: THREE.Object3D; clips: Record<string, THREE.AnimationClip>; height: number };
export const loadKit = async (file = "mannequin.glb"): Promise<Kit> => {
  const gltf = await new GLTFLoader().loadAsync(staticFile(file));
  const clips: Record<string, THREE.AnimationClip> = {};
  for (const c of gltf.animations) clips[c.name] = c;
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  return { scene: gltf.scene, clips, height: box.max.y - box.min.y };
};

export type Look = {
  top: number; bottom: number; skin: number; shoes?: number; height?: number; bulk?: number;
  hat?: "helmet" | "cone" | "hair" | "hood" | "none"; facePos?: [number, number, number]; hatColor?: number; pack?: boolean; packColor?: number; bareArms?: boolean; shorts?: boolean;
  /** clothing parts, each a colour: a belt with a buckle, soft cuffs at wrists and ankles, mittens, a collar or scarf */
  belt?: number; cuffs?: number; mitts?: number; collar?: number;
};

const SKIN = /head|hand|f_|thumb/i;
const LEG = /hips|thigh|shin/i;
const FOOT = /foot|toe/i;
const ARM = /forearm/i;

export class Actor {
  root = new THREE.Group();          // position and heading (y rotation)
  private model: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private bones: Record<string, THREE.Object3D> = {};
  constructor(private kit: Kit, look: Look) {
    this.model = cloneSkinned(kit.scene);
    const s = (look.height ?? 1.74) / kit.height;
    this.model.scale.set(s * (look.bulk ?? 1), s, s * (look.bulk ?? 1));
    this.root.add(this.model);
    this.model.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones[o.name] = o;
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      m.frustumCulled = false; m.castShadow = true; m.receiveShadow = false;
      const g = m.geometry.clone(); m.geometry = g;
      const idx = g.getAttribute("skinIndex"), wt = g.getAttribute("skinWeight");
      const names = m.skeleton.bones.map((b) => b.name);
      const col = new Float32Array(idx.count * 3);
      const cTop = new THREE.Color(look.top), cBot = new THREE.Color(look.bottom), cSkin = new THREE.Color(look.skin), cShoe = new THREE.Color(look.shoes ?? 0x4b4438);
      const c = new THREE.Color();
      for (let i = 0; i < idx.count; i++) {
        let best = 0, bw = -1;
        for (let k = 0; k < 4; k++) { const w = wt.getComponent(i, k); if (w > bw) { bw = w; best = idx.getComponent(i, k); } }
        const n = names[best] ?? "";
        if (SKIN.test(n)) c.copy(cSkin);
        else if (FOOT.test(n)) c.copy(cShoe);
        else if (LEG.test(n)) c.copy(look.shorts && /shin/i.test(n) ? cSkin : cBot);
        else if (look.bareArms && ARM.test(n)) c.copy(cSkin);
        else c.copy(cTop);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const joint = Array.isArray(m.material) ? false : (m.material as THREE.Material).name === "M_Joints";
      m.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, color: joint ? 0xeeeeee : 0xffffff });
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    // props ride on bones; sizes are in metres and undo the model's scale
    const add = (bone: string, mesh: THREE.Object3D) => { const b = this.bones[bone]; if (b) { mesh.scale.multiplyScalar(1 / s); b.add(mesh); } };
    // a face: two dark eyes and brows just under the hat line. Small, but it turns a mannequin into a person.
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1614, roughness: 0.6 });
    const face = new THREE.Group();
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), dark); eye.scale.set(1.15, 1, 0.6); eye.position.set(0.036 * sx, 0, 0);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.007, 0.01), dark); brow.position.set(0.037 * sx, 0.024, -0.002); brow.rotation.z = -0.12 * sx;
      face.add(eye, brow);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshStandardMaterial({ color: new THREE.Color(look.skin).multiplyScalar(0.9), roughness: 0.8 }));
    nose.scale.set(0.8, 1.2, 1); nose.position.set(0, -0.028, 0.008); face.add(nose);
    face.position.set(...(look.facePos ?? [0, 0.125, 0.098])); add("DEF-head", face);
    const hat = look.hat ?? "none";
    if (hat === "helmet") {
      // a helmet big enough to hide the mannequin's bare skull: only the face shows under the brim
      const mat = new THREE.MeshStandardMaterial({ color: look.hatColor ?? look.top, roughness: 0.8 });
      const g = new THREE.Group();
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mat); dome.scale.set(1, 0.98, 1.14); dome.castShadow = true;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.182, 0.022, 24), mat); brim.scale.set(1, 1, 1.14); brim.position.y = -0.018;
      g.add(dome, brim); g.position.set(0, 0.2, 0.012); add("DEF-head", g);
    } else if (hat === "cone") {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.15, 24), new THREE.MeshStandardMaterial({ color: look.hatColor ?? 0xd9c79a, roughness: 0.9 }));
      cone.position.set(0, 0.27, 0); cone.castShadow = true; add("DEF-head", cone);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshStandardMaterial({ color: 0x1c1a19, roughness: 1 }));
      hair.position.set(0, 0.135, -0.012); add("DEF-head", hair);
    } else if (hat === "hood") {
      // a parka hood: a shell around the head that is open at the face, with a thin fur edge around the opening
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.142, 22, 14, Math.PI / 2 + 0.78, Math.PI * 2 - 1.56, 0, Math.PI * 0.8),
        new THREE.MeshStandardMaterial({ color: look.hatColor ?? look.top, roughness: 1, side: THREE.DoubleSide }));
      hood.scale.set(1, 1.04, 1.08); hood.position.set(0, 0.125, -0.012); hood.castShadow = true; add("DEF-head", hood);
      const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 22), new THREE.MeshStandardMaterial({ color: 0xcdbb9c, roughness: 1 }));
      ruff.scale.set(1, 1.12, 1); ruff.position.set(0, 0.125, 0.092); add("DEF-head", ruff);
    } else if (hat === "hair") {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.121, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), new THREE.MeshStandardMaterial({ color: look.hatColor ?? 0x2a211b, roughness: 1 }));
      hair.scale.set(1, 1, 1.06); hair.position.set(0, 0.135, -0.014); add("DEF-head", hair);
    }
    if (look.pack) {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.2), new THREE.MeshStandardMaterial({ color: look.packColor ?? 0xa9a883, roughness: 0.9 }));
      pack.position.set(0, 0.02, -0.2); pack.castShadow = true; add("DEF-spine003", pack);
    }
    // clothing parts ride on bones too. A bone runs along its own y axis; a ring around a limb is a torus turned flat.
    const cloth = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 });
    const ring = (r: number, tube: number, c: number) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 18), cloth(c)); m.rotation.x = Math.PI / 2; m.castShadow = true; return m; };
    if (look.belt !== undefined) {
      const b = ring(0.148, 0.022, look.belt); b.scale.set(1, 0.78, 1.5); b.position.set(0, 0.1, 0.005); add("DEF-hips", b);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.014), new THREE.MeshStandardMaterial({ color: 0xc9b37a, roughness: 0.4, metalness: 0.6 })); buckle.position.set(0, 0.1, 0.125); add("DEF-hips", buckle);
    }
    if (look.cuffs !== undefined) for (const sd of ["L", "R"]) {
      const w = ring(0.043, 0.02, look.cuffs); w.position.set(0, 0.24, 0); add("DEF-forearm" + sd, w);
      const a = ring(0.058, 0.024, look.cuffs); a.position.set(0, 0.36, 0); add("DEF-shin" + sd, a);
    }
    if (look.mitts !== undefined) for (const sd of ["L", "R"]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), cloth(look.mitts)); m.scale.set(0.95, 1.7, 0.7); m.position.set(0, 0.085, 0); m.castShadow = true; add("DEF-hand" + sd, m);
    }
    if (look.collar !== undefined) { const c = ring(0.078, 0.03, look.collar); c.scale.set(1, 1.1, 1.3); c.position.set(0, 0.035, 0.005); add("DEF-neck", c); }
  }
  bone(name: string) { return this.bones[name]; }
  has(clip: string) { return !!this.kit.clips[clip]; }
  duration(clip: string) { return this.kit.clips[clip]?.duration ?? 1; }

  /** Put the body in the pose of `clip` at `time` seconds (looping), optionally blended with a second clip. */
  pose(clip: string, time: number, clip2?: string, time2 = 0, blend = 0) {
    this.mixer.stopAllAction();
    const set = (name: string, t: number, w: number, loop = true) => {
      const c = this.kit.clips[name]; if (!c || w <= 0) return;
      const a = this.mixer.clipAction(c);
      a.reset(); a.setLoop(THREE.LoopRepeat, Infinity); a.enabled = true; a.setEffectiveTimeScale(1); a.setEffectiveWeight(w);
      a.time = loop ? ((t % c.duration) + c.duration) % c.duration : Math.min(Math.max(t, 0), c.duration - 0.001);
      a.play();
    };
    const oneShot = (n: string) => !/Loop/.test(n);
    set(clip, time, 1 - blend, !oneShot(clip));
    if (clip2) set(clip2, time2, blend, !oneShot(clip2));
    this.mixer.update(0);
  }
}

/** Natural ground speed of the looping gaits in metres per second for a 1.74 m figure (measured once, see NOTES.md). */
export const GAIT: Record<string, number> = { Walk_Loop: 1.0, Jog_Fwd_Loop: 3.4, Sprint_Loop: 6.0, Crouch_Fwd_Loop: 1.0, Walk_Formal_Loop: 1.0 };

/** Move an actor along a polyline at `speed` with the gait played at the matching rate. Returns true once started. */
export const travel = (a: Actor, pts: [number, number][], t0: number, speed: number, t: number, gait = "Walk_Loop", idle = "Idle_Loop", y = 0) => {
  const total = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  const dist = Math.min(total, Math.max(0, (t - t0) * speed));
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az);
    if (dist <= acc + len || i === pts.length - 2) {
      const u = len > 0 ? Math.min(1, (dist - acc) / len) : 1;
      a.root.position.set(ax + (bx - ax) * u, y, az + (bz - az) * u);
      let head = Math.atan2(bx - ax, bz - az);
      const blendA = (h1: number, h2: number, w: number) => { let d = h2 - h1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return h1 + d * w; };
      const R = 0.7;
      if (i < pts.length - 2 && (1 - u) * len < R) { const [cx, cz] = pts[i + 2]; head = blendA(head, Math.atan2(cx - bx, cz - bz), 0.5 * (1 - ((1 - u) * len) / R)); }
      else if (i > 0 && u * len < R) { const [px, pz] = pts[i - 1]; head = blendA(Math.atan2(ax - px, az - pz), head, 0.5 + 0.5 * ((u * len) / R)); }
      a.root.rotation.y = head;
      break;
    }
    acc += len;
  }
  const arrived = dist >= total - 1e-6;
  const rate = speed / (GAIT[gait] ?? 1.5);
  const since = arrived ? (t - t0) - total / speed : 0;       // seconds since arrival: blend to idle over 0.35 s
  const toIdle = Math.min(1, since / 0.35);
  a.pose(gait, Math.max(0, t - t0) * rate, idle, t, t < t0 ? 1 : toIdle);
  return t >= t0;
};
