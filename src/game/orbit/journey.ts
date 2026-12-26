import { DEFAULT_RIDE_SECONDS, clamp, type FlightControls, type FlightState } from '../flight';
import { CHECKPOINT_SECONDS } from '../pace-challenge';
import * as T from 'three';

export const BEACON_COUNT = DEFAULT_RIDE_SECONDS / CHECKPOINT_SECONDS;
export const HOME_TARGETS = 7;
export const SCENIC_LOOP = 316;
export const homecoming = (cleared: number) => cleared >= HOME_TARGETS;
export const spaceHold = (cleared: number) => (homecoming(cleared) ? 25 : 10);

const places = [
  [0, 'Earth', 'Low Earth Orbit'],
  [45, 'Luna', 'Lunar flyby'],
  [85, 'Saturn', 'The Rings of Ice'],
  [155, 'The Cosmic Ocean', 'Beyond the Milky Way'],
  [235, 'The Einstein Ring', 'Gravitational lens'],
] as const;
const latestFirst = [...places].reverse();

export function locationAt(elapsed: number) {
  const t = elapsed % SCENIC_LOOP;
  const [start, title, subtitle] = latestFirst.find(([start]) => start <= t)!;
  return { title, subtitle, age: t - start };
}

// Time, distance down the same axis and speed at each knot. A monotone
// Hermite curve lets us compress the long crossings without changing heading.
const course = [
  [0, 0, 3],
  [10, 43, 6],
  [30, 252, 16],
  [45, 540, 18],
  [60, 739, 8],
  // Clear the lunar limb and the far edge of the rings before the
  // star trails start at 75 and 145 seconds, even at wide aspect ratios.
  [68, 811, 11],
  [74, 896, 17],
  [80, 990, 16],
  [100, 1290, 12],
  [115, 1465, 12],
  [125, 1585, 14],
  [135, 1750, 21],
  [143, 1930, 21],
  [150, 2070, 19],
  [165, 2330, 16],
  [200, 2830, 12],
  [225, 3120, 14],
  [230, 3220, 22],
  [250, 3600, 15],
  [280, 3950, 8],
  [300, 4070, 4],
] as const;

export function distanceAt(time: number) {
  if (time <= 0) return time * 3;
  if (time >= 300) return 4070 + (time - 300) * 4;
  let i = 1;
  while (time > course[i][0]) i++;
  const [t0, d0, v0] = course[i - 1],
    [t1, d1, v1] = course[i];
  const dt = t1 - t0,
    u = (time - t0) / dt;
  return d0 + (d1 - d0) * u * u * (3 - 2 * u) + dt * u * (1 - u) * ((1 - u) * v0 - u * v1);
}

// In orbit thrust acts along the track. Banking can steer a few metres
// either side, but neither a cadence change nor a missed leg changes altitude.
type OrbitalFlight = FlightState & { orbitLead?: number };

export function stepOrbit(f: OrbitalFlight, input: FlightControls, effort: number, assisted: boolean) {
  const dt = 1 / 60;
  const smooth = (x: number, to: number, k: number) => T.MathUtils.lerp(x, to, 1 - Math.exp(-dt * k));
  f.thrust = smooth(f.thrust, clamp(effort, 0, 1.5), 6);
  f.speed = clamp(f.speed + dt * (6 * f.thrust - 0.014 * f.speed * f.speed), 0, 30);
  f.bank = smooth(f.bank, assisted ? 0 : input.steer * 0.24, 3);
  f.heading = smooth(f.heading, f.bank * 0.36, 2);
  f.pitch = smooth(f.pitch, input.pitch * 0.065, 2);
  f.x = smooth(f.x, 48 * f.heading, 1.2);
  f.y = smooth(f.y, 45 + 40 * f.pitch, 1.2);
  // A bounded lead over the cruise clock. Changes in power take effect
  // immediately, then settle back towards cruise with no rewind on coasting.
  const cruise = Math.sqrt(6 / 0.014);
  f.orbitLead = smooth(f.orbitLead ?? 0, 2.6 * (f.speed / cruise - 1), 0.23);
  f.elapsed += dt;
}

export function travelTime(f: OrbitalFlight, interpolation = 0) {
  const time = f.elapsed + interpolation;
  const t = time % SCENIC_LOOP;
  const margin = Math.min(t, Math.abs(80 - t), Math.abs(150 - t), Math.abs(230 - t), Math.max(0, 300 - t));
  return time + (f.orbitLead ?? 0) * T.MathUtils.smoothstep(margin, 0, 10);
}

export function orbitPose(camera: T.PerspectiveCamera, bike: T.Group, f: FlightState, time: number, post: number) {
  const t = time % SCENIC_LOOP;
  const loop = t > 310 ? t - SCENIC_LOOP : t;
  const control = T.MathUtils.smoothstep(loop, 7, 14) * (1 - T.MathUtils.smoothstep(t, 283, 300));
  camera.position.set(f.x * control, (f.y - 45) * control, -distanceAt(loop + post));
  camera.rotation.set(f.pitch * control, -f.heading * control, 0, 'YXZ');
  bike.position.set(0, -9.6, -26).applyQuaternion(camera.quaternion).add(camera.position);
  bike.rotation.set(f.pitch * control, -f.heading * control, -f.bank * control, 'YXZ');
}
