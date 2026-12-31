// The heart short, "When the Heart's Wiring Misfires": its timeline. Pure data, no three.js, so scripts can
// read it too (scripts/sound.mjs turns SOUND and MUSIC into the events file the sound mix is built from).
// Every beat is a word cue from the English voice (words.json), never a number of seconds.
import { makeCues, Word } from "../engine/cues";
import words from "./words.json";

export const WORDS = words as Word[];
const { T, L, end } = makeCues(WORDS);
export const SECONDS = end + 2.0;

export const C = {
  start: 0,
  hook: T("heart runs on electricity"),
  spark: T("tiny spark"),
  races: T("spark races through"),
  rhythm: T("perfect rhythm"),
  misfire: T("wiring misfires"),
  quiver: T("just quivers"),
  fibrillation: T("called fibrillation"),
  paddles: T("charge up the paddles"),
  shock: T("controlled shock"),
  reset: T("every cell resets"),
  pacemaker: T("own pacemaker"),
  returns: T("rhythm returns"),
  end,
};

// the defibrillator discharge lands just after the word "shock"
export const SHOCK_T = C.shock + 0.85;

export const FLASHES: number[] = [SHOCK_T];

export const LABELS = [
  { t0: C.fibrillation - 0.1, t1: C.fibrillation + 1.9, text: "FIBRILLATION", color: "#ff7a5e" },
];

export type SoundEvent = { t: number; kind: string; gain?: number; dur?: number; pan?: number; f?: number };
const moves = [C.races - 0.2, C.misfire - 0.1, C.fibrillation - 0.15, C.paddles - 0.2, C.shock - 0.1, C.reset - 0.2];
const beatsBefore = Array.from({ length: 8 }, (_, i) => ({ t: C.spark + i * 0.85, kind: "thud" as const, gain: -13, f: 75 }));
const beatsAfter = Array.from({ length: 7 }, (_, i) => ({ t: C.reset + 0.4 + i * 0.85, kind: "thud" as const, gain: -13, f: 75 }));
export const SOUND: SoundEvent[] = [
  { t: 0.12, kind: "whoosh", gain: -11, dur: 1.2 },
  ...beatsBefore,
  ...moves.map((t) => ({ t, kind: "whoosh" as const, gain: -16, dur: 0.7 })),
  { t: C.misfire, kind: "riser", gain: -13, dur: 1.6 },
  { t: C.quiver + 0.3, kind: "hiss", gain: -17, dur: Math.max(0.5, C.paddles - C.quiver - 0.6) },
  { t: C.paddles + 1, kind: "riser", gain: -13, dur: Math.max(0.5, SHOCK_T - C.paddles - 1) },
  { t: SHOCK_T, kind: "boom", gain: -7, dur: 1.2, f: 85 },
  { t: SHOCK_T + 0.05, kind: "thud", gain: -10, f: 60 },
  ...beatsAfter,
  { t: C.returns, kind: "chime", gain: -12 },
];

export const MUSIC = { bpm: 88, chords: [[57, 61, 64, 68], [53, 57, 60, 65], [50, 54, 57, 62], [55, 59, 62, 67]], roots: [33, 29, 26, 31], timbre: "marimba", under: -21, lift: 5 };
