import type { Calibration } from './flight';

export const CHECKPOINT_SECONDS = 30;
export const CHECKPOINT_COUNT = 9;
export const GATE_TIME = CHECKPOINT_SECONDS * CHECKPOINT_COUNT;
// Count simulation steps so a sample on a boundary belongs to exactly one stretch.
const stretch = CHECKPOINT_SECONDS * 60;
const epsilon = 1e-10;
function goalPercent(ratio: number) {
  if (Math.abs(ratio - 1) <= epsilon) return 100;
  const rounded = Math.round(ratio * 1000) / 10;
  return ratio < 1 ? Math.min(99.9, rounded) : Math.max(100.1, rounded);
}

export class PaceChallenge {
  private ticks = 0;
  private total = 0;
  private interval = 0;
  cleared = 0;
  score = 0;
  get elapsed() { return this.ticks / 60; }
  get qualified() { return this.elapsed >= CHECKPOINT_SECONDS * this.count && this.average >= 1 - epsilon; }
  constructor(readonly goal: Calibration, private readonly count = CHECKPOINT_COUNT) {}
  get stretchPercent() {
    const samples = this.ticks % stretch;
    return samples ? goalPercent(this.interval / samples) : undefined;
  }
  get average() { return this.ticks ? this.total / Math.min(this.ticks, stretch * this.count) : 0; }
  get percent() { return goalPercent(this.average); }
  step(pace: number) {
    this.ticks++;
    if (this.ticks <= stretch * this.count) {
      this.total += pace;
      this.interval += pace;
      if (this.ticks % stretch === 0) {
        const effort = this.interval / stretch;
        if (effort >= 1 - epsilon) {
          this.cleared++;
          this.score += 100;
        }
        this.interval = 0;
        return { index: this.ticks / stretch, percent: goalPercent(effort) };
      }
    }
  }
}
