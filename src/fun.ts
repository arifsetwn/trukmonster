import type { Score } from "./rules.ts";
export const powers = [
  "Dino Raksasa",
  "Dino Mini",
  "Gravitasi Bulan",
  "Nitro Bebas",
  "Magnet Bintang",
  "Ban Mantul",
] as const;
export const gifts = [
  [7, 16],
  [-18, 20],
  [27, 14],
  [-6, -32],
  [-37, -32],
  [44, 32],
  [34, -18],
  [-24, -2],
];
export const stars = [
  [-5, 15],
  [-6, 10],
  [11, 16],
  [16, 15],
  [24, 18],
  [29, 22],
  [34, 26],
  [-22, 19],
  [-27, 21],
  [-32, 24],
  [-10, -8],
  [-10, -25],
  [8, -25],
  [18, -28],
  [26, -28],
  [43, 20],
  [44, 14],
  [-40, -22],
  [-35, -25],
  [-30, -28],
];
export const pins = Array.from({ length: 4 }, (_, row) =>
  Array.from({ length: row + 1 }, (_, i) => [
    13 + (i - row / 2) * 2.4,
    10 - row * 2.45,
  ]),
).flat();
export class Fun {
  age = 0;
  power: (typeof powers)[number] | null = null;
  remaining = 0;
  cooldown = 0;
  pulse = -1;
  origin = [0, 0];
  boxes = new Set<number>();
  collected = new Set<number>();
  fallen = new Map<number, number>();
  direction = 1;
  bounce = 0;
  rolls = 0;
  get size() {
    return this.power === "Dino Raksasa"
      ? 1.65
      : this.power === "Dino Mini"
        ? 0.62
        : 1;
  }
  tick(dt: number) {
    this.age += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.bounce -= dt;
    this.remaining = Math.max(0, this.remaining - dt);
    if (!this.remaining) this.power = null;
  }
  open(i: number) {
    if (this.boxes.has(i) || this.remaining > 0) return;
    this.boxes.add(i);
    this.power = powers[Math.floor(Math.random() * powers.length)];
    this.remaining = 7;
    return this.power;
  }
  title(score: Score) {
    if (this.fallen.size === pins.length) return "Raja Strike";
    if (this.rolls >= 2) return "Jago Guling";
    if (this.collected.size >= 4) return "Pemburu Bintang";
    if ((score.counts.Destruction || 0) >= 3) return "Raja Geprek";
    if (score.counts.Donut) return "Master Donat";
    if (score.counts["Big Air"]) return "Raja Lompat";
    if (this.fallen.size) return "Penakluk Pin";
    if (this.boxes.size) return "Pemburu Kejutan";
    if (this.pulse >= 0) return "Dino Paling Berisik";
    return "Penjelajah Arena";
  }
}
