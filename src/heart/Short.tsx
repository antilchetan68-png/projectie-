// The example short's composition. A new short's copy only changes what it imports.
import { makeShort } from "../engine/Short";
import { World } from "./World";
import { WORDS, SECONDS, FLASHES, LABELS } from "./story";

export const FPS = 60;
export const FRAMES = Math.round(SECONDS * FPS);
export const Short = makeShort({
  seconds: SECONDS, fps: FPS, words: WORDS, flashes: FLASHES, labels: LABELS, background: "#dde8f4",
  grade: "saturate(1.18) contrast(1.12)", make: (kit) => new World(kit),
});
