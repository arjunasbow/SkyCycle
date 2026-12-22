import { PaceChallenge, GATE_TIME } from './pace-challenge';
export { CHECKPOINT_SECONDS as COLUMN_SECONDS, CHECKPOINT_COUNT as COLUMN_COUNT, GATE_TIME } from './pace-challenge';

export const ASCENT_TIME = 288;
export type EgyptResult = 'riding' | 'sealed' | 'chamber' | 'stars';

export class EgyptChallenge extends PaceChallenge {
  get columns() { return this.cleared; }
  get result(): EgyptResult {
    if (this.elapsed < GATE_TIME) return 'riding';
    if (!this.qualified) return 'sealed';
    return this.percent > 100 ? 'stars' : 'chamber';
  }
  override step(pace: number) {
    const checkpoint = super.step(pace);
    if (this.elapsed === ASCENT_TIME && this.result === 'stars') this.score += 500;
    return checkpoint;
  }
}

export function routeSeconds(time: number, result?: EgyptResult) {
  if (result === 'sealed' && time > GATE_TIME) {
    // Ease to a stop just before the sealed door.
    return GATE_TIME + 7 * (1 - Math.exp(-(time - GATE_TIME) / 7));
  }
  return time;
}
