import { CHECKPOINT_SECONDS, GATE_TIME, type PaceChallenge } from './pace-challenge';
import { DEFAULT_RIDE_SECONDS, BIKE_HIT_HEIGHT, clamp, courseEffortHint, stepFlight, type FlightState } from './flight';

// Distances are continuous; recycling visuals never changes the rider's coordinates.
export const JOURNEY_LENGTH = 2880;
export type Scenery = 'tunnels' | 'palace';
export const CHAPTERS = ['Aurora', 'Prism', 'Liquid Glass', 'Luminous Garden', 'Starlace', 'The Great Mandala'] as const;
export const PALACE_CHAPTERS = ['The Crystal Garden', 'The Hall of a Thousand Mirrors', 'The Peacock Gallery',
  'The Cathedral of Colours', 'The Infinite Palace', 'The Great Mandala'] as const;
const cruise = 9.4;
export const CHAPTER_STARTS = [0,45,90,135,180,240].map(t=>t*cruise);
export const MANDALA_DISTANCE = 2425;
export const FLOW = { interval: 5, points: 100, doubleAt: 15, tripleAt: 30, resetAfter: 3, drain: 2, tolerance: .8, lotusBonus: 500 };
export const distanceAt = (z: number) => 110 - z;
export function chapterAt(distance: number) {
  const phase = Math.max(0,distance) % JOURNEY_LENGTH;
  let index = 0;
  while (index+1 < CHAPTER_STARTS.length && phase >= CHAPTER_STARTS[index+1]) index++;
  return index;
}
export function chamberAt(distance: number) {
  const phase = ((distance % JOURNEY_LENGTH) + JOURNEY_LENGTH) % JOURNEY_LENGTH;
  // Preserve both original Scenic scoring windows independently of the new scenery.
  const separation = Math.min(Math.abs(phase - 1380), Math.abs(phase - LOTUS_DISTANCE));
  return separation < 210 ? (1 + Math.cos(separation / 210 * Math.PI)) / 2 : 0;
}
export function routeX(distance: number) { return Math.sin(distance / 340) * 42 + Math.sin(distance / 810) * 22; }
export function routeY(distance: number) {
  // Chamber encounters are near the crests, where the route is almost level.
  const frequency = Math.PI * 4 / JOURNEY_LENGTH;
  return 48.2 + (Math.cos((distance + 60) * frequency) - Math.cos(60 * frequency)) * 8;
}
export const corridorRadius = (distance: number) => 11 + chamberAt(distance) * 7;
export function inCorridor(s: Pick<FlightState, 'x' | 'y' | 'z'>, wasInside: boolean) {
  const d = distanceAt(s.z), radius = corridorRadius(d) + (wasInside ? FLOW.tolerance : -FLOW.tolerance);
  return Math.hypot(s.x - routeX(d), s.y + BIKE_HIT_HEIGHT - routeY(d)) <= radius;
}
export function tunnelHint(s: FlightState) {
  const d = distanceAt(s.z) + Math.max(35, s.speed * 3);
  return courseEffortHint(s, { x: routeX(d), y: routeY(d), z: 110 - d, radius: 11, hit: false, kind: 'ring' });
}
/** Uses unchanged lift/effort physics; assistance acts only on horizontal steering. */
export function stepTunnel(s: FlightState, effort: number, dt: number) {
  const ahead = Math.max(30, s.speed * 2), dx = routeX(distanceAt(s.z) + ahead) - s.x;
  const steer = clamp((Math.atan2(dx, ahead) - s.heading) * 4 - s.bank * .9, -1, 1);
  stepFlight(s, { steer, pitch: 0 }, effort, dt, 4);
}
export interface FlowState {
  resonance: number;
  bloom?: number; // Undefined in unlimited Scenic mode.
  score: number; inside: boolean; streak: number; charge: number; outside: number;
  accumulated: number; multiplier: number; ripple: number; wave: number; lastLotus: number;
}
export const initialFlow = (): FlowState => ({ resonance: 0, score: 0, inside: true, streak: 0, charge: 0, outside: 0, accumulated: 0, multiplier: 1, ripple: -100, wave: -100, lastLotus: -1 });
export function lotusOpening(distanceTo: number, flow: number) {
  const approach = clamp((540 - distanceTo) / 500, 0, 1);
  // Guaranteed aperture well before arrival, independently of performance.
  return clamp(approach * (.8 + .2 * clamp(flow / 30, 0, 1)), 0, 1);
}
/** Call with simulation time only. Invalid/large gaps and pause accrue nothing. */
export function stepFlow(flow: FlowState, s: FlightState, dt: number, running = true, activeInput = true) {
  if (!running || !Number.isFinite(dt) || dt <= 0 || dt > .1) return;
  const inside = flow.bloom !== undefined || inCorridor(s, flow.inside), previouslyInside = flow.inside;
  flow.inside = inside;
  if (inside && !previouslyInside) flow.ripple = s.elapsed;
  if (inside && activeInput) {
    if (flow.outside > 0) flow.streak = 0;
    flow.outside = 0;
    const before = flow.streak;
    flow.streak += dt; flow.charge = Math.min(30, flow.charge + dt);
    flow.multiplier = Math.max(flow.multiplier, flow.streak + 1e-8 >= FLOW.tripleAt ? 3 : flow.streak + 1e-8 >= FLOW.doubleAt ? 2 : 1);
    if (before < 30 && flow.streak >= 30) flow.wave = s.elapsed;
    if (flow.bloom === undefined) {
      flow.accumulated += dt;
      if (flow.accumulated + 1e-8 >= FLOW.interval) {
        flow.accumulated = Math.max(0, flow.accumulated - FLOW.interval);
        flow.score += FLOW.points * flow.multiplier;
      }
    }
  } else {
    flow.outside += dt; flow.charge = Math.max(0, flow.charge - dt * FLOW.drain);
    if (flow.outside + 1e-8 >= FLOW.resetAfter) { flow.streak = 0; flow.multiplier = 1; }
  }
  if (flow.bloom !== undefined) return;
  const d = distanceAt(s.z), encounter = Math.floor((d - LOTUS_DISTANCE) / JOURNEY_LENGTH);
  if (encounter >= 0 && encounter > flow.lastLotus) {
    flow.lastLotus = encounter;
    if (inside && activeInput && flow.charge >= 15) { flow.score += FLOW.lotusBonus * flow.multiplier; flow.wave = s.elapsed; }
  }
}

export const LOTUS_DISTANCE = 2760;
export const LOTUS_PASS = 282;
export const DAWN_BONUS = 500;
// The last marker is 222 m from the flower. Accelerate continuously to the
// crossing, then glide at the exit speed along the axis of the aperture.
export const markerDistance = (index: number) => index * CHECKPOINT_SECONDS * cruise;

export function stepLotusRide(quest: PaceChallenge, s: FlightState, flow: FlowState, pace: number) {
  const checkpoint = quest.step(pace);
  s.elapsed = quest.elapsed;
  const finale = DEFAULT_RIDE_SECONDS - GATE_TIME;
  const t = clamp((s.elapsed - GATE_TIME) / finale, 0, 1);
  let d = cruise * (Math.min(s.elapsed, GATE_TIME) + finale / 3 * (1 - (1 - t) ** 3));
  s.speed = cruise * (1 - t) ** 2;
  if (quest.qualified) {
    const duration = LOTUS_PASS - GATE_TIME;
    const acceleration = 2 * (LOTUS_DISTANCE - cruise * LOTUS_PASS) / duration ** 2;
    const elapsed = s.elapsed - GATE_TIME;
    const ramp = Math.min(elapsed, duration);
    s.speed = cruise + acceleration * ramp;
    d = cruise * GATE_TIME + elapsed * s.speed - .5 * acceleration * ramp ** 2;
  }
  const route = Math.min(d, LOTUS_DISTANCE);
  const alignment = clamp((LOTUS_DISTANCE - route) / 100, 0, 1);
  s.x = routeX(route);
  s.y = routeY(route) - BIKE_HIT_HEIGHT;
  s.z = 110 - d;
  s.heading = alignment * Math.atan2(routeX(route + 1) - routeX(route - 1), 2);
  s.pitch = alignment * Math.atan2(routeY(route + 1) - routeY(route - 1), 2);
  s.thrust = clamp(pace, 0, 1.5);
  const bloom = clamp((s.elapsed - 275) / 6, 0, 1);
  flow.bloom = quest.qualified ? bloom * bloom * (3 - 2 * bloom) : 0;
  // Only decorative motion follows sustained calibrated effort. Going faster
  // than the goal never increases this response.
  const target = clamp(1 - (1 - pace) / .22, 0, 1);
  flow.resonance += (target - flow.resonance) / (60 * (target > flow.resonance ? 9 : 5));
  stepFlow(flow, s, 1 / 60, true, pace > 0);
  if (quest.qualified && s.elapsed === DEFAULT_RIDE_SECONDS) quest.score += DAWN_BONUS;
  flow.score = quest.score;
  if (checkpoint && checkpoint.percent >= 100) flow.ripple = s.elapsed;
  return checkpoint;
}
