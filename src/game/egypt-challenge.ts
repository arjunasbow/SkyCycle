import type { Calibration } from './flight';

export const COLUMN_SECONDS = 30;
export const COLUMN_COUNT = 9;
export const GATE_TIME = COLUMN_SECONDS * COLUMN_COUNT;
export const ASCENT_TIME = 288;
export type EgyptResult = 'riding' | 'sealed' | 'chamber' | 'stars';

// Count simulation steps so a sample on a boundary belongs to exactly one stretch.
const stretch = COLUMN_SECONDS * 60;
const epsilon = 1e-10;
function goalPercent(ratio: number) {
  if (Math.abs(ratio - 1) <= epsilon) return 100;
  const rounded = Math.round(ratio * 1000) / 10;
  return ratio < 1 ? Math.min(99.9, rounded) : Math.max(100.1, rounded);
}

export class EgyptChallenge {
  private ticks = 0;
  private total = 0;
  private interval = 0;
  columns = 0;
  score = 0;
  result: EgyptResult = 'riding';
  constructor(readonly goal: Calibration) {}
  get average() { return this.ticks ? this.total / Math.min(this.ticks, stretch * COLUMN_COUNT) : 0; }
  get percent() { return goalPercent(this.average); }
  step(pace: number) {
    this.ticks++;
    if (this.ticks <= stretch * COLUMN_COUNT) {
      this.total += pace;
      this.interval += pace;
      if (this.ticks % stretch === 0) {
        const effort = this.interval / stretch;
        if (effort >= 1 - epsilon) {
          this.columns++;
          this.score += 100;
        }
        this.interval = 0;
        if (this.ticks === stretch * COLUMN_COUNT) {
          this.result = this.average < 1 - epsilon ? 'sealed' : this.average > 1 + epsilon ? 'stars' : 'chamber';
        }
        return { pair: this.ticks / stretch, percent: goalPercent(effort) };
      }
    }
    if (this.ticks === ASCENT_TIME * 60 && this.result === 'stars') this.score += 500;
  }
}

export function routeSeconds(time: number, result?: EgyptResult) {
  if (result === 'sealed' && time > GATE_TIME) {
    // Ease to a stop just before the sealed door.
    return GATE_TIME + 7 * (1 - Math.exp(-(time - GATE_TIME) / 7));
  }
  return time;
}
