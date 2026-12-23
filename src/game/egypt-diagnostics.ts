// Per-ride sample totals only. No raw samples, identifiers, telemetry or network access.
export class RideFrames {
  private last = 0;
  private longest = 0;
  private slow = 0;
  private stalls = 0;
  private count = 0;
  private duration = 0;
  private windowTime = 0;
  private windowCount = 0;
  private worst = Infinity;

  pause() { this.last = 0; }

  sample(time: number) {
    const dt = time - this.last;
    const valid = this.last > 0 && dt > 0;
    this.last = time;
    if (!valid) return;
    this.count++;
    this.duration += dt;
    if (dt > 34) this.slow++;
    if (dt > 50) this.stalls++;
    this.longest = Math.max(this.longest, dt);
    this.windowTime += dt;
    this.windowCount++;
    if (this.windowTime >= 10000) {
      this.worst = Math.min(this.worst, this.windowCount * 1000 / this.windowTime);
      this.windowCount = this.windowTime = 0;
    }
  }

  summary() {
    if (!this.count) return 'Waiting for frames';
    const fps = this.count * 1000 / this.duration;
    const worst = Number.isFinite(this.worst) ? ' · worst 10 s ' + this.worst.toFixed(1) + ' fps' : '';
    return fps.toFixed(1) + ' fps over ' + (this.duration / 1000).toFixed(1) + ' s' + worst
      + ' · ' + this.slow + ' over 34 ms · ' + this.stalls + ' over 50 ms · peak ' + this.longest.toFixed(0) + ' ms';
  }
}

