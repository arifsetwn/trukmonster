const heights = [432, 540, 720] as const;

// Samples cover five seconds of active gameplay. Wait longer to upgrade
// than to downgrade, especially after a higher profile proved too costly.
export class Quality {
  private level = 1;
  private slow = 0;
  private stable = 0;
  private retryAfter = 6;
  auto = true;

  get height() {
    return heights[this.level];
  }

  get label() {
    return (this.auto ? "Auto " : "") + this.height + "p";
  }

  cycle() {
    if (this.auto) {
      this.auto = false;
      this.level = 2;
    } else if (this.level > 0) {
      this.level--;
    } else {
      this.auto = true;
      this.level = 1;
    }
    this.slow = this.stable = 0;
    this.retryAfter = 6;
  }

  sample(fps: number, p95: number, long: number) {
    if (!this.auto) return;
    const overloaded = fps < 23 || p95 > 58;
    // Stable 25 fps is also a good result on 50 Hz panels.
    const smooth = fps >= 24.5 && p95 <= 43 && long === 0;
    this.slow = overloaded ? this.slow + 1 : 0;
    this.stable = smooth ? this.stable + 1 : 0;
    if (this.level > 0 && (this.slow >= 2 || fps < 18 || long >= 2)) {
      this.level--;
      this.retryAfter = 12;
    } else if (
      this.level < heights.length - 1 &&
      this.stable >= this.retryAfter
    ) {
      this.level++;
      this.retryAfter = 6;
    } else return;
    this.slow = this.stable = 0;
  }
}
