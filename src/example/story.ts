// The example short, "How a Pile of Snow Becomes an Igloo": its timeline. Pure data: no three.js here, so scripts can
// read it too (scripts/sound.mjs turns SOUND and MUSIC into the events file the sound mix is built from).
// For a new short keep the structure and replace the cues, the labels, the sound events and the music.
import { makeCues, Word } from "../engine/cues";
import words from "./words.json";

export const WORDS = words as Word[];
const { T, L, end } = makeCues(WORDS);
export const SECONDS = end + 2.0;

export const C = {
  start: 0, crumble: L(1), lean: T("lean on it"), cut: L(2), packed: T("packed hard"),
  straight: L(3), never: T("can never close"), spiral: L(4), leaning: T("each one leaning"), last: T("a last brick"), locks: T("locks the top"), dome: T("This is a dome"),
  wind: L(5), tunnel: L(6), lower: T("lower than the floor"), coldAir: T("Cold air is heavy"), trap: T("This is a cold trap"),
  floor: L(7), bench: L(8), warm: T("warm air"), platform: T("This is a sleeping platform"),
  breath: L(9), poke: L(10), hole: T("small hole"), vent: T("This is a vent"),
  dark: L(11), slab: L(12), ice: T("clear ice"), window: T("This is a window"),
  lamp: L(13), light: T("light a lamp"), melts: T("melts a little"), shell: T("hard shell"), forty: T("forty"),
  shape: L(14), halfBall: T("half ball"), steeper: T("rise steeper"), chain: T("hanging chain"), press: T("press on each other"), buckles: T("nothing buckles"),
  add: L(15), fur: T("caribou fur"), kettle: T("kettle"), dog: T("sled dog"), congrats: L(16), end,
};

export const FLASHES: number[] = [];
export const LABELS = [{ t0: C.forty - 0.1, t1: C.forty + 1.7, text: "+40°C" }];

export type SoundEvent = { t: number; kind: string; gain?: number; dur?: number; pan?: number; f?: number };
const moves = [C.cut - 0.1, C.spiral - 0.1, C.wind - 0.15, C.tunnel + 0.1, C.bench - 0.1, C.poke - 0.1, C.slab - 0.1, C.lamp - 0.15, C.shape - 0.1, C.add - 0.1, C.congrats - 0.25];
export const SOUND: SoundEvent[] = [
  { t: 0, kind: "gust", dur: C.cut - 0.2, gain: -11 },                                   // wind over the open snow
  { t: C.lean + 0.1, kind: "crunch", gain: -8 }, { t: C.lean + 0.45, kind: "thud", gain: -12, f: 80 },
  { t: C.cut + 0.5, kind: "scrape", dur: C.straight - C.cut - 0.7, gain: -10 },          // sawing bricks
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: C.packed - 0.9 + i * 0.22, kind: "crunch", gain: -13 })),
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ t: C.straight + 0.15 + i * 0.16, kind: "crunch", gain: -13, pan: i % 2 ? 0.3 : -0.3 })),
  ...Array.from({ length: 22 }, (_, i) => ({ t: C.spiral + 0.25 + i * ((C.last - C.spiral - 0.3) / 22), kind: "crunch", gain: -14, pan: Math.sin(i) * 0.4 })),
  { t: C.locks + 0.05, kind: "thud", gain: -7, f: 70 },
  { t: C.wind + 0.1, kind: "gust", dur: C.tunnel - C.wind + 0.6, gain: -8 },
  { t: C.tunnel + 0.3, kind: "scrape", dur: C.coldAir - C.tunnel - 0.6, gain: -10 },
  { t: C.bench + 0.35, kind: "crunch", gain: -10 }, { t: C.bench + 0.6, kind: "thud", gain: -12, f: 75 },
  { t: C.hole, kind: "pop", gain: -9, f: 520 }, { t: C.hole + 0.3, kind: "hiss", dur: 1.6, gain: -16 },
  { t: C.ice - 0.05, kind: "pop", gain: -9, f: 760 }, { t: C.ice + 0.1, kind: "glass", gain: -12 },
  { t: C.light + 0.25, kind: "riser", gain: -16 }, { t: C.shell, kind: "glass", gain: -13 },
  { t: C.forty - 0.1, kind: "pop", gain: -9, f: 640 },
  { t: C.fur, kind: "pop", gain: -10, f: 560 }, { t: C.kettle, kind: "pop", gain: -10, f: 630 }, { t: C.dog, kind: "pop", gain: -10, f: 700 },
  ...[C.dome, C.trap, C.platform, C.vent, C.window, C.halfBall, C.steeper + 0.2].map((t) => ({ t: t - 0.05, kind: "swish", gain: -14 })),
  ...moves.map((t, i) => ({ t: t + 0.1, kind: "whoosh", gain: -15, dur: 0.5 + 0.08 * (i % 3) })),
  { t: C.congrats - 0.35, kind: "riser", gain: -15 }, { t: C.congrats + 0.02, kind: "chime", gain: -9 },
  { t: C.congrats + 0.6, kind: "gust", dur: 2.6, gain: -15 },
];
// its own music: slower, A minor, a glassy pluck instead of the marimba
export const MUSIC = { bpm: 88, chords: [[57, 60, 64, 69], [53, 57, 60, 65], [55, 60, 64, 67], [55, 59, 62, 67]], roots: [33, 29, 36, 31], timbre: "glass", under: -20, lift: 6 };
