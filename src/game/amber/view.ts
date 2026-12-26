import type { PerspectiveCamera } from 'three';
import { clamp, type FlightState } from '../flight';
import type { RaceState } from '../race';
import { courseDistance, flightLine, flightPose, flypast, START_STATION, PASS, RACE_CODA, SKY_CODA } from './course';
import { bell, CIRCUIT, ease, ground, lapDistance, MAIN_BRIDGE, MILL_BRIDGE, mix, roadAt } from './geography';

interface Point { x: number; y: number; z: number }
export interface Frame {
  eye: Point; focus: Point; roll: number; fov: number; veil: number; lift: number;
}
export interface AirFrame extends Frame { climbTime?: number; rider: ReturnType<typeof flightPose> }
export const amberFar = 11800;

export function frameCamera(camera: PerspectiveCamera, frame: Frame) {
  const {eye, focus, fov, roll} = frame;
  camera.position.copy(eye);
  camera.lookAt(focus.x, focus.y, focus.z);
  if (roll) camera.rotateZ(roll);
  // Keep the horizon in portrait. Limit the zoom change on very narrow screens.
  const degrees = 180 / Math.PI;
  const vertical = Math.min(87, 2 * degrees * Math.atan(Math.tan(fov / (2 * degrees)) / Math.min(1, camera.aspect)));
  if (Math.abs(camera.fov - vertical) > .001 || camera.far !== amberFar) {
    camera.far = amberFar;
    camera.fov = vertical;
    camera.updateProjectionMatrix();
  }
}

export function ridingView(visual: RaceState, dynamic: boolean, postlude: number): Frame {
  const d = visual.distance;
  const sprint = clamp(visual.speed / 6.5, 0, 1.25);
  const local = roadAt(d);
  // Cut to a fixed finish camera for the last few bike lengths, including
  // a breakaway far ahead of the player's chase camera.
  const remaining = visual.finishDistance
    ? CIRCUIT + START_STATION - Math.max(d,...visual.riders.map(r=>r.distance)) : Infinity;
  if (remaining < 24) {
    const after = ease(0,RACE_CODA,postlude);
    const eye = roadAt(START_STATION + 17 + 27*after, -5.8);
    const target = roadAt(START_STATION + postlude*8.4);
    return { eye:{x:eye.x, y:eye.y+3.45+4*after, z:eye.z},
      focus:{x:target.x,y:target.y+1.88,z:target.z},
      fov:49+after*9,roll:0,veil:0,lift:0 };
  }
  const bridge = flypast(d).delta;
  const glance = bell(bridge, -25, 16, 77);
  const rail = bell(lapDistance(d), 2151, 25, 89);
  const alongside = dynamic ? visual.riders.find(r=> Math.abs(r.distance - d)<9)?.lane ?? 0 : 0;
  const lane = .035 * alongside;
  const follow = (dynamic ? 6.25 + sprint * .8 : 6.75);
  const eye = roadAt(d - follow, lane);
  const ahead = roadAt(d + 13, lane * .4);
  const x = mix(ahead.x, local.x + 13 * Math.sin(local.heading), .46);
  const z = mix(ahead.z, local.z - 13 * Math.cos(local.heading), .46);
  const turn = (dynamic ? 5.2 : 1.1) * rail;
  return { eye: { x: eye.x, y: eye.y + 2.92 + rail * 1.35, z: eye.z },
    focus: { x:x - turn * Math.cos(local.heading), y: ahead.y + 1.78 + glance * 2.7 + rail * 2.2,
      z:z - turn * Math.sin(local.heading) },
    fov: dynamic ? 60 + sprint * 3.2 + glance * 2 : 60,
    roll: dynamic ? clamp(local.curvature, -.016, .016) : 0, lift: 0,
    veil: 0 };
}

function approach(f: FlightState, reduced: boolean): AirFrame {
  const s = courseDistance(f);
  const rider = flightPose(f), u = -rider.z;
  const crossing = bell(u, 1460, 28, 135);
  const under = bell(u, 680, 54, 120);
  const reveal = bell(u, 3114, 33, 155);
  const view = flightLine(s);
  const peek = flightLine(s + 63);
  const toRight = Math.cos(view.heading);
  const waterfall = bell(u, 3741, 42, 154);
  const village = bell(s, PASS.village - 42, 84, 172);
  const right = -village * 20 + bell(u, 965, 60, 184) * 23 * toRight + waterfall * (reduced?18:32)
    - bell(u, 4565, 55, 162)*14*toRight;
  const lift = 8.8 + crossing * 4.7 - under * 3.8 + 3.2 * reveal;
  const above = Math.max(0, view.grade) * 12;
  const follow = 19 + reveal * 4 - under * 3;
  const eye = {
    x: rider.x - Math.sin(rider.heading) * follow - waterfall*toRight*(reduced?2:8),
    y: rider.y + lift - above,
    z: rider.z + Math.cos(rider.heading) * follow - waterfall*Math.sin(view.heading)*(reduced?2:8),
  };
  eye.y = Math.max(eye.y, ground(eye.x, eye.z) + 2.5);
  for(const [x,station,w,h,top] of [[-18,680,12,16,14.4],[210,1810,16,18,37],[160,2995,13,101,186]]) {
    const enter = bell(-eye.z,station,h,h+58);
    eye.x=mix(eye.x,clamp(eye.x,x-w,x+w),enter);
    eye.y=mix(eye.y,Math.min(eye.y,top),enter);
  }
  const focus = {
    x: mix(rider.x + Math.sin(rider.heading)*45, peek.x, .38) + Math.cos(view.heading)*right,
    y: rider.y + 2.7 + clamp((peek.y - view.y)*.55, -9, 8) + f.pitch*15 - crossing*13 - reveal*17 + waterfall*10 - 5*village,
    z: mix(rider.z - Math.cos(rider.heading)*45, peek.z, .38) + Math.sin(view.heading)*right,
  };
  return { rider, eye, focus, fov: 57 + 3*under + 4*reveal + 7*waterfall, roll: reduced ? 0 : -.052*rider.bank, lift:0, veil:0 };
}

export function flyingView(f: FlightState, reduced: boolean, postlude = 0, earned = false): AirFrame {
  if (!postlude) return approach(f,reduced);
  // A late rider can run out of time before reaching the lake. A short
  // dissolve brings them to the same village without fast-forwarding the ride.
  const late = courseDistance(f) < PASS.village - 1;
  const cut = late ? 2 : 0;
  const fade = late ? ease(0,cut,postlude) * (1 - ease(cut,cut+1.6,postlude)) : 0;
  if (postlude < cut) return { ...approach(f,reduced), veil:fade, climbTime:0 };
  const landing = late ? { ...f, x:0, y:45, z:110-PASS.village, bank:0, heading:0, pitch:0 } : f;
  if (!earned) {
    const sail = postlude - cut;
    const frame = approach({ ...landing, z:landing.z - sail*12 }, reduced);
    frame.veil = fade;
    frame.fov -= ease(0,14,sail) * 4.5;
    return frame;
  }
  const time = Math.min(SKY_CODA, (postlude-cut)*SKY_CODA/(SKY_CODA-cut));
  const veil = ease(4.7,6.28,time) * (1 - ease(6.7,10.35,time));
  if (time < 6.5) {
    const frame = approach(landing,reduced);
    const climb = ease(0,12,time);
    const delta = 128 * ease(0,9,time);
    const heading = frame.rider.heading;
    for (const p of [frame.eye,frame.rider,frame.focus]) {
      p.x += delta * Math.sin(heading);
      p.z -= delta * Math.cos(heading);
      p.y += 570 * climb;
    }
    const pitchUp = (reduced ? .12 : .33)*ease(.15,5,time);
    frame.rider.pitch += pitchUp;
    frame.focus.y += 47*pitchUp;
    frame.eye.y -= 13*pitchUp;
    frame.climbTime = time;
    frame.veil = Math.max(veil,fade);
    return frame;
  }
  // The reversal of view occurs in the cloud. The camera looks downstream
  // over the actual lake, castle, railway and road. No diorama or image plate.
  const t = ease(8,28,time);
  const eye = { x: 930 - 1680*t, y: 830+420*Math.sin(Math.PI*t)-54*t, z: -6190 + 2580*t };
  const focus = { x: -166 + 377*t, y: 60, z: -3500 + 1820*t };
  const heading = Math.atan2(focus.x - eye.x, eye.z - focus.z);
  const angle = Math.atan2(eye.y - focus.y, Math.hypot(focus.x-eye.x,focus.z-eye.z));
  const lead = 23 + 14*t;
  const rider = { x:eye.x + Math.sin(heading)*lead + 4.2*t, z:eye.z - Math.cos(heading)*lead,
    y:eye.y - 3 - lead*Math.tan(angle+.16), heading, grade:0, bank:reduced ? 0 : -.065, pitch:.05 };
  return { rider, eye, focus, roll:0, fov:59 - 15*t, veil, lift:1, climbTime:time };
}

const airLabels: [number,string][] = [
  [-330, 'Wiesenau  ·  Flying field'], [405,'Mühlbrücke'], [787,'Marienfels  ·  The blue abbey'],
  [1275,'Steinbrücke'], [1550,'Falkenbach viaduct'], [2415,'Burg Falkenstein'],
  [3385,'The green gorge'], [3680,'Silberfall'], [4460,'Spiegelsee'], [4590,'St. Leonhard am Spiegelsee'],
];
export function flyingLabel(f: FlightState, postlude = 0, earned = false) {
  // Wait for the cloud to clear before naming the return over the valley.
  if (postlude > 0) return earned && postlude >= 12 && postlude < 18 ? 'The Way Home' : undefined;
  const u = -flightLine(courseDistance(f)).z;
  return airLabels.find(([start]) => u >= start && u <= start+123)?.[1];
}
const roadLabels: [number,string][] = [
  [0,'Marienfels  ·  Market square'], [197,'The apricot lane'], [MILL_BRIDGE-128,'Mühlbrücke'],
  [741,'Wiesenau  ·  Flying field'], [1110,'Fuchsenwald'], [MAIN_BRIDGE-164,'Steinbrücke'],
  [MAIN_BRIDGE+153,'Falkenbach viaduct'], [2290,'The wine terraces'], [CIRCUIT-204,'Marienfels  ·  Abbey quay'],
];
export function ridingLabel(m: number) {
  const d = lapDistance(m);
  return roadLabels.find(([start]) => d >= start && d <= start+57)?.[1];
}
