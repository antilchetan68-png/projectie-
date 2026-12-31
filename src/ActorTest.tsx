// Test sheet for the rigged person: a row of actors, each in one clip, on a 1 m grid, with the clip name under it.
//   node scripts/stills.mjs out/actors_ 40 1 ActorTest
// Put the clips you want to look at in CLIPS (the full list of 46 is in public/mannequin-clips.txt) and the looks you
// want to try in LOOKS. Look at a clip here BEFORE placing it in a world: a clip can face another way or bring its
// own height (the sitting clips seat the hips 0.5 m up with the feet on the floor).
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Actor, Kit, Look, loadKit } from "./engine/actor";

const CLIPS = ["Walk_Loop", "Sitting_Idle_Loop", "Crouch_Idle_Loop", "Fixing_Kneeling", "PickUp_Table", "Idle_Loop", "Jump_Loop", "Dance_Loop"];
const LOOKS: Look[] = [
  { top: 0x7f8463, bottom: 0x7b805f, skin: 0xd9b08c, hat: "helmet", hatColor: 0x6c7155, pack: true },
  { top: 0x8a5a3a, bottom: 0x5d4b3c, skin: 0xcfa27a, hat: "hood", hatColor: 0x8a5a3a },
  { top: 0x2f3440, bottom: 0x262a33, skin: 0xcfa27a, hat: "cone" },
  { top: 0xf0efe8, bottom: 0x34404e, skin: 0xd9b08c, bareArms: true, shorts: true, hat: "hair" },
];
const SPACING = 1.15;

const Inner: React.FC<{ kit: Kit }> = ({ kit }) => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const world = useMemo(() => {
    const root = new THREE.Group();
    root.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.position.set(-4, 8, 6); root.add(sun);
    root.add(new THREE.GridHelper(20, 20, 0x444444, 0x999999));
    // a red pole 1.7 m tall and a seat 0.5 m high, for scale
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.7, 0.03), new THREE.MeshBasicMaterial({ color: 0xff0000 })); pole.position.set(-((CLIPS.length - 1) / 2) * SPACING - 0.6, 0.85, 0); root.add(pole);
    const actors = CLIPS.map((c, i) => { const a = new Actor(kit, LOOKS[i % LOOKS.length]); a.root.position.set((i - (CLIPS.length - 1) / 2) * SPACING, 0, 0); root.add(a.root); return a; });
    return { root, actors };
  }, [kit]);
  world.actors.forEach((a, i) => a.pose(CLIPS[i], f / 30));
  camera.position.set(0, 1.5, 9.5); camera.lookAt(0, 0.9, 0);
  return <primitive object={world.root} dispose={null} />;
};

export const ActorTest: React.FC = () => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [h] = useState(() => delayRender("kit"));
  useEffect(() => { loadKit().then((k) => { setKit(k); continueRender(h); }); }, [h]);
  return (
    <AbsoluteFill style={{ background: "#dde3ea" }}>
      {kit && <ThreeCanvas width={1920} height={1080} camera={{ fov: 30, near: 0.1, far: 100 }}><Inner kit={kit} /></ThreeCanvas>}
      <AbsoluteFill style={{ display: "flex", flexDirection: "row", justifyContent: "center", alignItems: "flex-end", paddingBottom: 150, fontFamily: "Arial, sans-serif", fontSize: 22, color: "#222" }}>
        {CLIPS.map((c) => <div key={c} style={{ width: 222, textAlign: "center" }}>{c}</div>)}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
