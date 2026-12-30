import { CatmullRomCurve3, Vector3 } from 'three';
import { assistedSteering, BIKE_HIT_HEIGHT, clamp, DEFAULT_RIDE_SECONDS, stepFlight, type FlightControls, type FlightState, type Target } from '../flight';
import { bell, CIRCUIT, ease, ground, MAIN_BRIDGE, mix, roadAt } from './geography';
import type { RaceState, RoadRide } from '../race';

// The flight integrator works in a moving air mass. Along-track metres occupy
// 110-z, lateral metres x, and level flight y=45. The same transform places
// gates, rider, camera, bird, feedback, and the passer visible from the road.
export const NEUTRAL = 45;
export const SCENE_SCALE = 1.54;
export const OFFICIAL_LINE = 14;
export const LAP_METRES = CIRCUIT / SCENE_SCALE;
// The centre of the hub is .505 m ahead of the frame origin, radius .343 m.
export const START_STATION = OFFICIAL_LINE - (.505 + .343) * SCENE_SCALE;
export const RACE_CODA = 3.8;
export const SKY_CODA = 28;
export const LAKE_CODA = 14;
const amberWay = [
  // West meadow, runway, pear trees, water and mill bridge
  [-320, -330, 9.2], [-320, -162, 18], [-299, 2, 39], [-260, 182, 59],
  [-169, 320, 52], [-72, 462, 26], [-22, 586, 10], [-18, 646, 6.4],
  [-18, 680, 6.4], [-18, 717, 6.4],
  // Approach Marienfels from the water, see the west face of the church
  [7, 808, 21], [61, 907, 39], [76, 993, 49], [55, 1112, 52],
  [-4, 1253, 37], [-18, 1366, 27], [0, 1460, 23], [73, 1550, 33],
  [165, 1650, 30], [206, 1730, 21], [210, 1780, 19], [210, 1810, 19],
  [210, 1851, 19], [173, 1954, 30], [64, 2070, 52],
  // Across the river for a three-quarter view of the long ridge
  [-84, 2207, 79], [-128, 2365, 107], [-91, 2500, 130], [43, 2684, 157],
  [134, 2800, 173], [160, 2883, 169], [160, 2920, 169], [160, 2980, 169],
  [160, 3055, 170], [161, 3108, 173], [140, 3240, 162],
  [179, 3403, 126], [122, 3560, 84], [-25, 3750, 59],
  [-97, 3890, 37], [-108, 4030, 29], [-44, 4155, 36],
  [52, 4320, 51], [64, 4420, 61], [20, 4550, 60],
  // Lake reveal and a long scenic turn for the return crossing
  [-67, 4613, 42], [-175, 4650, 29], [-289, 4715, 23], [-333, 4850, 20], [-228, 5020, 26], [-186, 5290, 16],
  [38, 5560, 21], [306, 5820, 46], [353, 6100, 79],
  [240, 6320, 99], [10, 6390, 114], [-211, 6210, 100],
  [-278, 5940, 57], [-114, 5580, 38], [151, 5310, 27],
  [291, 5050, 16], [287, 4850, 40], [159, 4610, 72],
];
// A true loop, including a wide teardrop behind the hangar. The reverse journey
// looks through the open court toward the abbey and out of the gorge downstream.
const outboundEnd = amberWay.findIndex(([, u]) => u === 6390);
const route = [
  ...amberWay,
  ...amberWay.slice(1, amberWay.findIndex(([, u]) => u === 4550)).reverse(),
  [-320, -315, 31], [-288, -534, 48], [-404, -711, 66],
  [-591, -675, 60], [-637, -477, 58], [-529, -325, 45],
  [-409, -446, 29], [-340, -414, 14],
];
const curve = new CatmullRomCurve3(route.map(([x, u, y]) => new Vector3(x, y, -u)), true);
curve.arcLengthDivisions = route.length * 100;
export const FLIGHT_LENGTH = curve.getLength();
const steps = Math.ceil(FLIGHT_LENGTH * .5);
const line = curve.getSpacedPoints(steps);
const wrapped = (metres: number) => ((metres % FLIGHT_LENGTH) + FLIGHT_LENGTH) % FLIGHT_LENGTH;
const segment = (metres: number) => wrapped(metres) / FLIGHT_LENGTH * steps;
function point(metres: number) {
  const pos = segment(metres), k = Math.floor(pos), a = line[k], b = line[k + 1], t = pos - k;
  return { x: mix(a.x,b.x,t), y: mix(a.y,b.y,t), z: mix(a.z,b.z,t) };
}
function locate(u: number, returning = false) {
  const start = returning ? steps - 1 : 0, inc = returning ? -1 : 1;
  for (let i = start; i >= 0 && i < steps; i += inc) {
    const a = -line[i].z, b = -line[i + 1].z;
    if (returning ? a >= u && u >= b : a <= u && u <= b) {
      return (i + (u - a) / (b - a)) * FLIGHT_LENGTH / steps;
    }
  }
  throw new Error('Station outside the flight path');
}
export const PASS = {
  mill: locate(680), abbey: locate(970), bridge: locate(1460), rail: locate(1810),
  gate: locate(2920), exit: locate(3070), falls: locate(3820), lake: locate(4500), village: locate(4650),
  returnBridge: locate(1460, true), returnMill: locate(680, true),
  turn: curve.getLengths(curve.arcLengthDivisions)[outboundEnd * 100],
};
export const courseDistance = (f: Pick<FlightState,'z'>) => 110 - f.z;

export function flightLine(s: number) {
  const p = point(s), a = point(s - 4), b = point(s + 4);
  const heading = Math.atan2(b.x - a.x, a.z - b.z);
  const grade = (b.y - a.y) / 8;
  return { ...p, heading, grade };
}
export function localPoint(s: number, x: number, elevation: number) {
  const p = flightLine(s);
  return { ...p, x: p.x + x * Math.cos(p.heading), y: p.y + elevation - NEUTRAL,
    z: p.z + x * Math.sin(p.heading) };
}
export function flightPose(f: FlightState) {
  const s = courseDistance(f);
  const pos = localPoint(s, f.x, f.y);
  const a = flightLine(s - 18), b = flightLine(s + 18);
  const bend = Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading));
  return { ...pos, heading: pos.heading + f.heading, pitch: f.pitch + Math.atan(pos.grade) * .68,
    bank: clamp(f.bank + bend * .62, -.55, .55) };
}

const fixedGates = [680, 1460, 1810, 2920, 3060];
export function amberCourse(arcade = false): Target[] {
  const anchors = fixedGates.flatMap(u => [locate(u), locate(u, true)]).sort((a,b) => a - b);
  const targets: Target[] = [];
  let i = 0;
  function gate(s: number, fixed: boolean) {
    const p = flightLine(s);
    const balloon = !fixed && i % 7 === 5 && p.y > 32;
    const blue = fixed || (!balloon && i % 5 === 3);
    const x = fixed ? 0 : 4.6 * Math.sin(.89 * i);
    const y = NEUTRAL + BIKE_HIT_HEIGHT + (fixed ? 0 : Math.sin(i * 1.32) * (blue ? 4.7 : 2.8));
    targets.push({ x, y, z: 110 - s, radius: 6, hit: false, kind: balloon ? 'balloon' : 'ring', blue });
    i++;
  }
  let last = -54;
  for (const anchor of [...anchors, FLIGHT_LENGTH + 36]) {
    const count = Math.max(1, Math.round((anchor - last) / 144));
    for (let j = 1; j < count; j++) gate(mix(last, anchor, j / count), false);
    if (anchor < FLIGHT_LENGTH) gate(anchor, true);
    last = anchor;
  }
  // The blue gate over the castle's far wall closes the scored course.
  // Leave the entire gorge and lake free of targets on a timed ride.
  if (arcade) return targets.filter(t => 110 - t.z <= PASS.exit);
  // Optional balloons lie off the automatic line, in open air. They never
  // steer the bike, count as missed gates or reset the robin's streak.
  for (const [u,x,dy] of [[54,55,17],[1040,-58,11],[2320,54,10],[3360,-53,18],[4860,65,21],[5420,-60,19]]) {
    const s = locate(u);
    targets.push({ x, y: NEUTRAL + dy, z: 110-s, radius: 13, hit: false, kind: 'balloon',
      balloonRadii: [12,16,12], balloonOffsetY: 0, bonus:true });
  }
  return targets;
}

/**
 * Leave thrust, pitch, steering response and speed to stepFlight. A graduated
 * updraft around the route centre limits long-term drift in relative height.
 * Ground and masonry constrain travel only close to the surveyed openings.
 */
export function flyAmber(f: FlightState, input: FlightControls, effort: number, dt: number, auto: boolean, targets: Target[], arcade = false) {
  const before = courseDistance(f);
  if (!f.elapsed && effort <= 0) f.speed = 0;
  const steer = auto ? assistedSteering(f, targets) : input.steer;
  stepFlight(f, { steer, pitch: input.pitch }, effort, dt);
  // Glide down from the castle to the village. Ease into the remaining
  // distance/time ratio, so different approaches arrive together at five
  // minutes. Never accelerate a late rider into an abrupt dash.
  if (arcade && before >= PASS.exit) {
    const remaining = PASS.village - before;
    const seconds = Math.max(dt, DEFAULT_RIDE_SECONDS - f.elapsed + dt);
    const glide = ease(PASS.exit, PASS.exit + 160, before);
    const speed = mix(f.speed, clamp(remaining / seconds, 0, 34), glide);
    f.z = 110 - Math.min(PASS.village, before + speed * dt);
    // Retain pitch and lateral controls in the gorge. Ease the rider
    // level for the church fly-by as the lake opens out.
    const arrival = ease(PASS.lake - 220, PASS.village - 100, before);
    const center = Math.exp(-dt * arrival * .55);
    f.x *= center;
    f.heading *= center;
    f.bank *= center;
    f.pitch *= center;
    const level = Math.exp(-dt * arrival * 4.4);
    f.y = mix(NEUTRAL, f.y, level);
    f.verticalSpeed *= level;
  }
  const s = courseDistance(f), p = flightLine(s), u = -p.z;
  const mill = bell(u, 680, 39, 130);
  const rail = bell(u, 1810, 57, 134);
  const castle = bell(u, 2995, 135, 249);
  const town = bell(u, 1010, 141, 245);
  const bridge = bell(u, 1460, 28, 118);
  // Squeeze the guidance envelope gradually on the approach. Steering remains
  // available within each opening. Unassisted excursions can still miss a gate.
  const half = Math.min(mix(116, 17, mill), mix(116, 16, rail), mix(116, 10, castle),
    mix(116, 29, town), mix(116, 32, bell(u, 3900, 530, 770)));
  f.x = clamp(f.x, -half, half);
  const pos = localPoint(s, f.x, f.y);
  const altitude = f.y - NEUTRAL;
  f.y -= altitude * (1 - Math.exp(-dt * (input.pitch === 0 ? (arcade ? .19 : .127) : .051)));
  const floor = Math.max(ground(pos.x, pos.z) + 1.7, 1.6, 18.5 * bridge, 162 * castle,
    9 * rail, 17 * bell(u, 1595, 68, 128), 6 * town);
  const ceiling = Math.min(mix(270, 9, mill), mix(270, 30, rail), mix(270, 176, castle));
  const y = clamp(p.y + f.y - NEUTRAL, floor, Math.max(floor, ceiling));
  if (y === floor && f.verticalSpeed < 0 || y === ceiling && f.verticalSpeed > 0) f.verticalSpeed = 0;
  f.y = NEUTRAL + y - p.y;
}

export function loopFlight(f: FlightState) {
  if (courseDistance(f) < FLIGHT_LENGTH) return false;
  f.z += FLIGHT_LENGTH;
  return true;
}

/** The grid and finish share the same stripe. After the photo every
 * rider rolls forward by the same amount, preserving even tiny gaps. */
export function roadProjection(race: RoadRide, coda = 0): RaceState {
  const offset = race.finishDistance ? START_STATION : 0;
  const roll = race.winner ? 9 * coda : 0;
  const station = (distance: number) => offset + distance * SCENE_SCALE + roll;
  return { ...race, distance:station(race.distance), elapsed:race.elapsed+coda,
    finishDistance: race.finishDistance && !race.photo ? station(race.finishDistance) : undefined,
    riders:race.riders.map(r=>({...r,distance:station(r.distance)})) };
}

export function pelotonDistance(s: number) {
  // Phase the pack to the long bridge. Reset only while it is out of sight
  // around the far ends of the lake and meadow.
  const ahead = wrapped(s);
  const anchor = ahead < PASS.turn ? PASS.bridge : PASS.returnBridge;
  return MAIN_BRIDGE + (ahead - anchor) * .49;
}

export function flypast(metres: number) {
  const delta = ((metres - MAIN_BRIDGE) % CIRCUIT + CIRCUIT * 1.5) % CIRCUIT - CIRCUIT * .5;
  // Distance-local staging keeps a slow or fast group under the same rotor.
  return { delta, s: PASS.bridge + delta * (delta < 0 ? .58 : 1.12), visible: Math.abs(delta) < 280 };
}

export function roadPose(f: FlightState, race: RaceState) {
  const p = roadAt(race.distance * SCENE_SCALE + (race.finishDistance ? START_STATION : 0));
  Object.assign(f, { x: p.x, y: p.y, z: p.z, heading:p.heading, pitch:Math.atan(p.grade),
    bank:clamp(p.curvature * 6, -.15, .15), speed:race.speed, elapsed:race.elapsed, thrust:race.speed / 6.5 });
}
