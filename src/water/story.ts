// The water short: "Zameen ke neeche chhupa samandar" (the hidden ocean under the ground). Its timeline.
// Pure data, no three.js. Every beat is a word cue from the Hindi voice (words.json, roman hindi), never a number
// of seconds, so a new recording re-times the film. The voice is shorts/water/voice/voice.mp3 (water.mp3 from Drive).
import { makeCues, Word } from "../engine/cues";
import words from "./words.json";

export const WORDS = words as Word[];
const { T, L, end } = makeCues(WORDS);
export const SECONDS = end + 2.0;

export const C = {
  start: 0,
  sochte: T("sochte ho"),
  kueinPaani: T("kuein ka paani"),
  bilkulNahi: L(1),
  sach: T("sach ye hai"),
  samandar: T("chhupa hua samandar"),
  uparDekho: L(2),
  sookhi: T("sookhi dikhti hai"),
  kuchhNahi: T("kuchh hai nahi"),
  baarish: L(3),
  sponge: T("sponge ki tarah"),
  sokh: T("sokh leti hai"),
  lekinPaani: L(4),
  neecheNeeche: T("neeche aur neeche"),
  utarta: T("utarta rehta hai"),
  mitti: L(5),
  ret: T("ret se"),
  patthar: T("patthar ki"),
  guzarta: T("guzarta hua"),
  thehar: T("thehar jaata hai"),
  chattan: T("kadi chattan hai"),
  aageNahi: T("aage nahi"),
  badhta: T("badhta rehta hai"),
  saal: T("saal dar saal"),
  bhandaar: T("paani ka bhandaar"),
  chadhta: T("chadhta kaise hai"),
  kuaanKhoda: T("kuaan khoda jaata hai"),
  uthta: T("upar uthta hai"),
  straw: T("straw se juice"),
  juiceUpar: T("juice upar aata hai"),
  bada: T("kitna bada hai"),
  pata: T("pata hai"),
  dharti: L(13),
  percent99: T("99%"),
  suno: T("aur suno"),
  percent94: T("94%"),
  hazaar: T("hazaar saal se bhi puraana hai"),
  sadiyon: T("sadiyon puraana ho"),
  chinta: T("chinta ki baat bhi hai"),
  chauthai: T("chauthai zameeni paani"),
  bharat: T("Bharat nikaalta hai"),
  punjab: L(17),
  zyada: T("zyada ho chuka hai"),
  isliye: L(18),
  jaaneDo: T("jaane do"),
  concrete: T("concrete bichhakar"),
  matRoko: T("mat roko"),
  badhaai: L(19),
  samandar2: T("chhupa samandar"),
  yaad: T("yaad rakhna"),
  uparNahi: T("upar se nahi aata"),
  neecheAata: T("neeche se aata hai"),
  follow: L(21),
  raaz: T("chhupa raaz dikhaunga"),
  end,
};

export const FLASHES: number[] = [];

export const LABELS = [
  { t0: C.percent99 - 0.1, t1: C.percent99 + 1.9, text: "99%" },
  { t0: C.percent94 - 0.1, t1: C.percent94 + 2.0, text: "94%" },
  { t0: C.chauthai - 0.1, t1: C.chauthai + 2.1, text: "1/4" },
];

export type SoundEvent = { t: number; kind: string; gain?: number; dur?: number; pan?: number; f?: number };
const moves = [C.sach, C.uparDekho, C.baarish, C.mitti, C.thehar, C.bhandaar, C.kuaanKhoda, C.straw, C.dharti, C.chinta, C.isliye, C.badhaai, C.yaad];
export const SOUND: SoundEvent[] = [
  { t: C.samandar - 0.1, kind: "boom", gain: -16, f: 70 },
  { t: C.baarish + 0.2, kind: "hiss", dur: C.lekinPaani - C.baarish + 1, gain: -18 },
  { t: C.sponge, kind: "pop", gain: -10, f: 480 },
  { t: C.chattan, kind: "thud", gain: -9, f: 75 },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: C.saal - 0.8 + i * 0.2, kind: "bubbles", gain: -16, pan: i % 2 ? 0.3 : -0.3 })),
  { t: C.bhandaar - 0.05, kind: "swish", gain: -14 },
  { t: C.uthta, kind: "bubbles", gain: -12 },
  { t: C.straw, kind: "pop", gain: -10, f: 620 },
  { t: C.juiceUpar, kind: "riser", gain: -16 },
  { t: C.percent99 - 0.05, kind: "pop", gain: -9, f: 700 },
  { t: C.percent94 - 0.05, kind: "pop", gain: -9, f: 560 },
  { t: C.chauthai - 0.05, kind: "pop", gain: -9, f: 440 },
  { t: C.isliye + 0.1, kind: "hiss", dur: 3.5, gain: -18 },
  { t: C.matRoko, kind: "thud", gain: -10, f: 85 },
  { t: C.badhaai - 0.2, kind: "riser", gain: -15 },
  { t: C.badhaai, kind: "chime", gain: -9 },
  ...moves.map((t, i) => ({ t: t + 0.1, kind: "whoosh", gain: -16, dur: 0.5 + 0.08 * (i % 3) })),
];
// (its own music: gentle, a plucked marimba feel under the voice)
export const MUSIC = { bpm: 92, chords: [[57, 61, 64, 68], [53, 57, 60, 65], [50, 54, 57, 62], [55, 59, 62, 67]], roots: [33, 29, 26, 31], timbre: "marimba", under: -20, lift: 6 };
