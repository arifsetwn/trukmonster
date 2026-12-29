// Original 16-bar arcade loop. Run with Node and ffmpeg to rebuild the bundled track.
import { execFileSync } from "node:child_process";
const rate = 32000,
  beat = 60 / 128,
  bar = beat * 4;
const pcm = new Float32Array(rate * bar * 16);
const tau = 2 * Math.PI;
let seed = 73;
const noise = () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2147483648 - 1;
function sound(start, duration, fn) {
  const offset = Math.round(rate * start);
  for (let j = 0; j < duration * rate; j++) {
    const t = j / rate;
    pcm[(offset + j) % pcm.length] +=
      fn(t) * Math.min(1, t * 400, (duration - t) * 100);
  }
}
function note(at, n, len, level, kind) {
  const w = tau * 440 * 2 ** ((n - 69) / 12);
  sound(at, len, (t) => {
    const x = t * w;
    if (kind === "bass")
      return (
        level *
        (Math.sin(x) + 0.34 * Math.sin(x * 2) + 0.13 * Math.sin(3 * x)) *
        Math.exp(-3 * t)
      );
    if (kind === "pluck")
      return (
        level *
        (Math.sin(x) + 0.33 * Math.sin(2 * x) + 0.16 * Math.sin(x * 3)) *
        Math.exp(-10 * t)
      );
    return (
      level *
      (Math.sin(x + 0.04 * Math.sin(t * 32)) +
        0.26 * Math.sin(x * 2) +
        0.12 * Math.sin(3 * x)) *
      Math.exp(-4 * t)
    );
  });
}
const chords = [
  [38, 62, 66, 69],
  [33, 61, 64, 69],
  [35, 62, 66, 71],
  [31, 59, 62, 67],
];
const hooks = [
  [74, 78, 81, 0, 78, 76, 74, 0],
  [73, 0, 76, 78, 0, 76, 73, 69],
  [71, 74, 78, 0, 81, 0, 78, 74],
  [79, 78, 76, 0, 74, 0, 71, 0],
  [78, 0, 81, 83, 81, 78, 76, 0],
  [76, 73, 0, 69, 73, 76, 0, 0],
  [71, 74, 0, 78, 83, 81, 78, 0],
  [79, 0, 78, 76, 74, 0, 69, 73],
];
for (let i = 0; i < 16; i++) {
  const start = i * bar,
    [root, ...chord] = chords[i % 4];
  for (let j = 0; j < 8; j++) {
    const at = start + (j * beat) / 2;
    if (j % 2 === 0 || (j === 7 && i % 4 === 3))
      sound(
        at,
        0.22,
        (t) =>
          0.36 *
          Math.sin(tau * (48 * t + 2.3 * (1 - Math.exp(-45 * t)))) *
          Math.exp(-16 * t),
      );
    if (j % 4 === 2)
      sound(
        at,
        0.17,
        (t) =>
          (noise() * 0.19 + 0.09 * Math.sin(tau * 190 * t)) * Math.exp(-19 * t),
      );
    sound(at, j % 2 ? 0.09 : 0.04, (t) => noise() * 0.046 * Math.exp(-42 * t));
    note(at, root + [0, 12, 0, 7, 0, 12, 7, 12][j], 0.195, 0.19, "bass");
    if (j % 2) for (const n of chord) note(at, n, 0.19, 0.053, "pluck");
    const n = hooks[i % 8][j];
    if (n && (i < 8 || i >= 12)) {
      note(at, n, 0.208, 0.13, "lead");
      note(at + beat * 0.75, n, 0.18, 0.027, "lead");
    } else if (i >= 8 && i < 12)
      note(at, chord[j % 3] + 12, 0.18, 0.092, "pluck");
  }
}
execFileSync(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "f32le",
    "-ar",
    String(rate),
    "-ac",
    "1",
    "-i",
    "pipe:0",
    "-codec:a",
    "libmp3lame",
    "-b:a",
    "96k",
    "public/raptor-rally.mp3",
  ],
  { input: Buffer.from(pcm.buffer) },
);
