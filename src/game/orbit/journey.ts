import { DEFAULT_RIDE_SECONDS } from '../flight';
import { CHECKPOINT_SECONDS } from '../pace-challenge';
import type { ValleyCompanionState } from '../valley-companion';

export const BEACON_COUNT = DEFAULT_RIDE_SECONDS / CHECKPOINT_SECONDS;
export const HOME_TARGETS = 7;

export function stepSputnik(state: ValleyCompanionState, pedalling: boolean) {
  state.streak = pedalling ? state.streak + 1 / 60 : 0;
  state.earned = state.streak + 1e-8 >= CHECKPOINT_SECONDS;
}

export const SCENIC_LOOP = 316;
export const homecoming = (cleared: number) => cleared >= HOME_TARGETS;
export const spaceHold = (cleared: number) => (homecoming(cleared) ? 25 : 10);

const places = [
  [0, 'Earth', 'Low Earth Orbit'],
  [45, 'Luna', 'The Sea of Tranquillity'],
  [80, 'The Asteroid Belt', 'Between Mars and Jupiter'],
  [120, 'Saturn', 'The Rings of Ice'],
  [170, 'The Stellar Nursery', 'Interstellar Space'],
  [230, 'The Cosmic Ocean', 'Beyond the Milky Way'],
] as const;
const latestFirst = [...places].reverse();

export function locationAt(elapsed: number) {
  const t = elapsed % SCENIC_LOOP;
  const [start, title, subtitle] = latestFirst.find(([start]) => start <= t)!;
  return { title, subtitle, age: t - start };
}
