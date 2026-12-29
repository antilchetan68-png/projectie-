// Word cues: every move in the film is placed on a spoken word, never on a fixed second, so a new recording re-times
// the whole film by replacing words.json.
export type Word = { w: string; s: number; e: number; line?: number };
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, "");

export const makeCues = (words: Word[]) => {
  const toks = words.map((w) => norm(w.w));
  /** start time of the first word of `phrase` (its nth occurrence, 1-based); `end: true` gives the end of its last word */
  const T = (phrase: string, nth = 1, end = false): number => {
    const p = phrase.split(/\s+/).map(norm).filter(Boolean);
    let seen = 0;
    for (let i = 0; i + p.length <= toks.length; i++) {
      if (p.every((x, k) => toks[i + k] === x)) { seen++; if (seen === nth) return end ? words[i + p.length - 1].e : words[i].s; }
    }
    throw new Error(`cue not found in the words: "${phrase}" (#${nth})`);
  };
  /** start time of script line n (0-based) */
  const L = (n: number) => { const w = words.find((x) => x.line === n); if (!w) throw new Error("no line " + n); return w.s; };
  const end = words[words.length - 1].e;
  return { T, L, end };
};
