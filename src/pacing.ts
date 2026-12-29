// Pick the closest whole number of display refreshes per rendered frame.
// Anchor to the last actual draw so 59.94 Hz never drifts against a 30 Hz clock.
export class Pacing {
  last = -Infinity;
  cadence = 1000 / 60;
  take(now: number, delta: number, force = false) {
    if (delta > 4 && delta < 25) {
      this.cadence += 0.08 * (delta - this.cadence);
    }
    const ticks = Math.max(2, Math.round(1000 / (30 * this.cadence)));
    const threshold = Math.min(30, (ticks - 0.5) * this.cadence);
    if (!force && now - this.last < threshold) return false;
    this.last = now;
    return true;
  }
}
