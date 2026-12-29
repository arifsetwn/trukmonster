export const points = {
  Destruction: 50,
  Bintang: 25,
  Pin: 30,
  Strike: 250,
  "Big Air": 300,
  "Perfect Landing": 250,
  Drift: 100,
  Donut: 200,
  Wheelie: 150,
  Frontflip: 500,
  Backflip: 500,
  "Double Backflip": 1500,
};
type Stunt = keyof typeof points;
export const empty = () => ({ x: 0, gas: false, brake: false, boost: false });
export function stickInput(x: number, y: number) {
  const steering =
    Math.sign(x) * Math.min(1, Math.max(0, (Math.abs(x) - 0.12) / 0.58));
  return { x: steering, gas: y < -0.25, brake: y > 0.32, boost: false };
}
export class Score {
  total = 0;
  nitro = 50;
  chain = 0;
  best = 0;
  last = -10;
  peak = 0;
  counts: Partial<Record<Stunt, number>> = {};
  seen = new Set<string>();
  award(name: Stunt, id: string, t: number) {
    const key = name + id;
    if (t >= 120 || this.seen.has(key)) return 0;
    this.seen.add(key);
    this.counts[name] = (this.counts[name] || 0) + 1;
    this.chain = t - this.last <= 4 ? this.chain + 1 : 1;
    this.last = t;
    this.best = Math.max(this.best, this.chain);
    this.nitro = Math.min(100, this.nitro + 10);
    const n = points[name] * Math.min(5, this.chain);
    this.total += n;
    return n;
  }
}
export class Detector {
  air = 0;
  land = 0;
  grounded = false;
  slip = 0;
  gap = 0;
  yaw = 0;
  cool = 0;
  donut = false;
  wheelie = 0;
  pitch = 0;
  tick(
    dt: number,
    w: number,
    up: number,
    speed: number,
    angle: number,
    turn: number,
    rear: boolean,
    pitchRate: number,
    award: (n: Stunt) => void,
  ) {
    if (!w && this.grounded) {
      this.air += dt;
      this.land = 0;
      this.pitch += pitchRate * dt;
    }
    if (up < 0) {
      this.air = this.pitch = this.land = 0;
      this.grounded = false;
    }
    if (w >= 3 && up > 0) {
      this.grounded = true;
      if (this.air >= 0.6) {
        if (up >= 0.85) this.land += dt;
        else this.land = 0;
        if (this.land >= 0.25 || up < 0.85) {
          award("Big Air");
          if (this.land >= 0.25) award("Perfect Landing");
          if (this.pitch >= 11.9) award("Double Backflip");
          else if (Math.abs(this.pitch) >= 5.95)
            award(this.pitch > 0 ? "Backflip" : "Frontflip");
          this.air = this.pitch = this.land = 0;
        }
      } else this.air = this.pitch = 0;
    } else this.land = 0;
    if (rear && up > 0.35) {
      if (this.wheelie < 0.8 && (this.wheelie += dt) >= 0.8) award("Wheelie");
    } else this.wheelie = 0;
    this.cool -= dt;
    if (w >= 2 && speed >= 2 && speed <= 8 && Math.abs(turn) > speed / 6) {
      if (this.yaw * turn < 0) this.yaw = 0;
      this.yaw += turn * dt;
      if (Math.abs(this.yaw) >= 2 * Math.PI && this.cool <= 0) {
        award("Donut");
        this.donut = true;
        this.yaw = 0;
        this.cool = 1;
      }
    } else this.yaw = 0;
    if (w >= 2 && speed >= 5 && angle >= 15 && angle <= 70) {
      this.slip += dt;
      this.gap = 0;
    } else if ((this.gap += dt) > 0.3 && !this.yaw) {
      if (this.slip >= 1 && !this.donut) award("Drift");
      this.slip = 0;
      this.donut = false;
    }
  }
}
