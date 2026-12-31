// The composition shared by every cutaway Short: one 3D take, flashes, number labels, one-word captions.
// A short supplies its story (cue times, flashes, labels) and a world class; nothing here knows about a topic.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Kit, loadKit } from "./actor";
import { OneWordCaptions, CAPTION_FONT, loadCaptionFont, Word } from "../Captions";
import { summarize } from "./checks";

export type CutawayWorld = { root: THREE.Object3D; exposure: number; update(t: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): void; check?(t: number, cam: THREE.PerspectiveCamera): string[] };
export type Label = { t0: number; t1: number; text: string; color?: string };
export type ShortSpec = {
  seconds: number; fps: number; words: Word[];
  flashes?: number[];                    // times of explosion-like white flashes
  labels?: Label[];                      // big number labels ("100+ KM")
  background?: string; grade?: string;   // page colour behind the canvas, CSS filter on the 3D layer
  voice?: string;                        // file in the public folder, played when the audio prop is not false
  make: (kit: Kit) => CutawayWorld;
};

export const makeShort = (spec: ShortSpec) => {
  const Inner: React.FC<{ kit: Kit }> = ({ kit }) => {
    const f = useCurrentFrame();
    const { fps } = useVideoConfig();
    const { camera, scene, gl } = useThree();
    const world = useMemo(() => spec.make(kit), [kit]);
    useMemo(() => { const c = gl.getContext(); const e = c.getExtension("WEBGL_debug_renderer_info"); console.warn("GL renderer: " + (e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER))); }, [gl]);
    // self-check (inputProps { check: true }): pose the world at every quarter second of the film, ask it what is wrong,
    // and print the answer once. scripts/check.mjs reads these lines.
    useMemo(() => {
      if (!(getInputProps() as { check?: boolean }).check) return;
      if (!world.check) { console.warn("CHECK-NONE this world has no check() yet"); return; }
      const found: { t: number; problem: string }[] = [];
      for (let t = 0; t <= spec.seconds; t += 0.25) { world.update(t, camera as THREE.PerspectiveCamera, scene); for (const problem of world.check(t, camera as THREE.PerspectiveCamera)) found.push({ t, problem }); }
      for (const line of summarize(found)) console.warn("CHECK-PROBLEM " + line);
      console.warn(`CHECK-DONE ${summarize(found).length} problems in ${Math.floor(spec.seconds / 0.25) + 1} moments`);
    }, [world]);
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    world.update(f / fps, camera as THREE.PerspectiveCamera, scene);
    gl.toneMappingExposure = world.exposure;
    return <primitive object={world.root} dispose={null} />;
  };
  const Short: React.FC = () => {
    const f = useCurrentFrame();
    const { fps, width, height } = useVideoConfig();
    const props = getInputProps() as { captions?: boolean; audio?: string | false };
    const [kit, setKit] = useState<Kit | null>(null);
    const [h] = useState(() => delayRender("kit and font"));
    useEffect(() => { Promise.all([loadKit(), loadCaptionFont()]).then(([k]) => { setKit(k); continueRender(h); }); }, [h]);
    const t = f / fps, k = width / 1080;
    const fl = (t0: number) => { const u = t - t0; return u >= 0 && u < 0.2 ? [0.55, 0.8, 0.7, 0.5, 0.3, 0.15][Math.min(5, Math.floor(u / 0.034))] : 0; };
    const flash = Math.max(0, ...(spec.flashes ?? []).map(fl));
    const audio = props.audio === false ? null : props.audio ?? spec.voice ?? null;
    return (
      <AbsoluteFill style={{ background: spec.background ?? "#aab4be" }}>
        {kit && (
          <AbsoluteFill style={{ filter: spec.grade ?? "saturate(0.93) contrast(1.06)" }}>
            <ThreeCanvas width={width} height={height} shadows gl={{ antialias: true, powerPreference: "high-performance" }} camera={{ fov: 40, near: 0.3, far: 2000 }}>
              <Inner kit={kit} />
            </ThreeCanvas>
          </AbsoluteFill>
        )}
        {flash > 0 && <AbsoluteFill style={{ background: "#ffe9c4", opacity: flash * 0.42, mixBlendMode: "screen" }} />}
        {(spec.labels ?? []).map((L, i) => {
          if (t < L.t0 || t > L.t1) return null;
          const lu = Math.min(1, (t - L.t0) / 0.14), lo = Math.min(1, (L.t1 - t) / 0.14);
          const s = Math.min(1 + 0.18 * Math.sin(Math.PI * lu) * (lu < 1 ? 1 : 0), 1.2) * Math.min(lu, lo);
          return (
            <AbsoluteFill key={i}>
              {[true, false].map((stroke) => (
                <div key={String(stroke)} style={{
                  position: "absolute", left: 0, right: 0, top: "22.5%", textAlign: "center", transform: `translateY(-50%) scale(${s})`,
                  fontFamily: CAPTION_FONT, fontWeight: 700, fontSize: 124 * k, lineHeight: 1, letterSpacing: 1 * k,
                  color: stroke ? "#2a2118" : L.color ?? "#fcd53a", WebkitTextStroke: stroke ? `${16 * k}px #2a2118` : undefined,
                  filter: stroke ? `drop-shadow(0 ${6 * k}px ${4 * k}px rgba(0,0,0,0.45))` : undefined,
                }}>{L.text}</div>
              ))}
            </AbsoluteFill>
          );
        })}
        {props.captions !== false && <OneWordCaptions words={spec.words} />}
        {audio && <Audio src={staticFile(audio)} />}
      </AbsoluteFill>
    );
  };
  return Short;
};
