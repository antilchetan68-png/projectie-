// One word at a time, Title Case, centred at 52.4% of the height: switched on the word's start, no animation.
// The outline is a second copy of the word underneath (stroke only), which renders the same in every Chrome build;
// `paint-order` on HTML text did not work in the headless shell the Remotion CLI uses.
import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export type Word = { w: string; s: number; e: number };
const title = (w: string) => { const c = w.replace(/[.,!?;:]+$/g, ""); return c.charAt(0).toUpperCase() + c.slice(1); };
// Captions use Fredoka Bold (OFL licence, so it can be shipped), loaded from public/cutaway/caption.woff2 before the first
// frame. Loading it from a file makes every browser build draw the same letters: the CLI's headless shell does not find
// installed fonts by name.
export const CAPTION_FONT = "'CaptionRounded', 'Fredoka', 'Arial Rounded MT Bold', 'Nunito', Arial, sans-serif";
let fontReady: Promise<void> | null = null;
export const loadCaptionFont = () => (fontReady ??= (async () => {
  try { const f = new FontFace("CaptionRounded", `url(${staticFile("caption.woff2")})`, { weight: "700" }); await f.load(); document.fonts.add(f); } catch (e) { console.warn("caption font file not loaded, using the system fallback"); }
})());

export const OneWordCaptions: React.FC<{ words: Word[]; offset?: number }> = ({ words, offset = 0 }) => {
  const f = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const t = f / fps + offset + 0.5 / fps;
  let cur: Word | null = null;
  for (const w of words) { if (w.s <= t) cur = w; else break; }
  if (!cur) return null;
  const k = width / 1080;
  const base: React.CSSProperties = {
    position: "absolute", left: 0, right: 0, top: "52.4%", transform: "translateY(-50%)", textAlign: "center",
    fontFamily: CAPTION_FONT, fontWeight: 700, fontSize: 74 * k, lineHeight: 1, letterSpacing: 0.5 * k, whiteSpace: "nowrap",
  };
  const text = title(cur.w);
  return (
    <AbsoluteFill>
      <div style={{ ...base, color: "rgba(22,17,15,0.95)", WebkitTextStroke: `${11 * k}px rgba(22,17,15,0.95)`, filter: `drop-shadow(0 ${4 * k}px ${5 * k}px rgba(0,0,0,0.5))` }}>{text}</div>
      <div style={{ ...base, color: "#fff" }}>{text}</div>
    </AbsoluteFill>
  );
};
