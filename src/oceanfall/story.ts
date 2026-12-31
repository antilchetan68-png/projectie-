// The oceanfall short, "A Waterfall Inside the Ocean": its timeline. Pure data, no three.js, so scripts can
// read it too (scripts/sound.mjs turns SOUND and MUSIC into the events file the sound mix is built from).
// Every beat is a word cue from the English voice (words.json), never a number of seconds.
import { makeCues, Word } from "../engine/cues";
import words from "./words.json";

export const WORDS = words as Word[];
const { T, L, end } = makeCues(WORDS);
export const SECONDS = end + 2.0;

export const C = {
  start: 0,
  hook: T("waterfall inside the ocean"),
  falls: T("three thousand meters"),
  greenland: T("greenland and iceland"),
  arctic: T("freezing arctic"),
  drifts: T("drifts above warmer"),
  sinks: T("so it sinks"),
  pours: T("pours over the edge"),
  river: T("a river falling"),
  spill: T("three million cubic"),
  rivers: T("every river on earth"),
  sunlight: L(6),
  shipSees: T("no ship ever sees"),
  darkness: T("total darkness"),
  hidden: T("hidden inside the ocean"),
  end,
};

export const FLASHES: number[] = [];

export const LABELS = [
  { t0: C.hook - 0.25, t1: C.hook + 2.3, text: "3,000 m" },
  { t0: C.spill - 0.1, t1: C.spill + 2.1, text: "3M m3/s" },
];

export type SoundEvent = { t: number; kind: string; gain?: number; dur?: number; pan?: number; f?: number };
const moves = [C.greenland - 0.2, C.sinks - 0.1, C.pours - 0.15, C.spill - 0.1, C.darkness - 0.2, C.hidden - 0.25];
export const SOUND: SoundEvent[] = [
  { t: 0.12, kind: "whoosh", gain: -11, dur: 1.2 },                                  // the impossible opening
  { t: C.greenland - 0.1, kind: "swish", gain: -13 },                                // cold water drifts in
  ...moves.map((t) => ({ t, kind: "whoosh" as const, gain: -16, dur: 0.7 })),        // camera-move breaths
  { t: C.sinks + 0.2, kind: "bubbles", gain: -15, dur: 1.6 },                        // sinking begins
  { t: C.pours - 0.1, kind: "riser", gain: -12, dur: 1.8 },                          // the pour over the edge
  { t: C.spill, kind: "gust", gain: -13, dur: 2.2 },                                 // the volume reveal
  { t: C.darkness - 0.3, kind: "boom", gain: -10, dur: 2.2, f: 55 },                 // total darkness below
  { t: C.hidden, kind: "chime", gain: -12 },                                         // the hidden waterfall
];

export const MUSIC = { bpm: 76, chords: [[57, 61, 64, 68], [53, 57, 60, 65], [50, 54, 57, 62], [55, 59, 62, 67]], roots: [33, 29, 26, 31], timbre: "marimba", under: -22, lift: 4 };
