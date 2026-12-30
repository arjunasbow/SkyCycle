import { carveBrook } from './railway-brook';

/**
 * The Marienfels survey. World metres, Y up. Station u = -z increases up-river.
 * No renderer dependencies, so the flight, road, scenery and tests use the same
 * banks, elevations and arc lengths. Road distances are never time-warped.
 */
export const saturate = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function ease(a: number, b: number, v: number) {
  const t = saturate((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const bell = (v: number, centre: number, inner: number, outer: number) =>
  1 - ease(inner, outer, Math.abs(v - centre));
export const region = (x: number, u: number, cx: number, cu: number, w: number, h: number, fade: number) =>
  bell(x, cx, w, w + fade) * bell(u, cu, h, h + fade);
export function seeded(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function hash(i: number, j: number) {
  let n = Math.imul(i, 307981) ^ Math.imul(j, 428293);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}
export function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y);
  const a = ease(0, 1, x - i), b = ease(0, 1, y - j);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}

// Tangent-limited cubic interpolation avoids overshooting a bank or a gate.
export function profile(knots: readonly (readonly number[])[], column: number) {
  const X = (i: number) => knots[i][0], Y = (i: number) => knots[i][column];
  const slope = (i: number) => (Y(i + 1) - Y(i)) / (X(i + 1) - X(i));
  const last = knots.length - 1;
  const tangent = knots.map((_, i) => {
    if (!i || i === last) return 0;
    const a = slope(i - 1), b = slope(i);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
  return (x: number) => {
    if (x <= X(0)) return Y(0);
    if (x >= X(last)) return Y(last);
    let lo = 0, hi = last;
    while (lo + 1 < hi) {
      const m = (lo + hi) >> 1;
      if (x < X(m)) hi = m; else lo = m;
    }
    const d = X(hi) - X(lo), t = (x - X(lo)) / d;
    return mix(Y(lo), Y(hi), t * t * (3 - 2 * t)) + d * t * (1 - t) * (tangent[lo] * (1 - t) - tangent[hi] * t);
  };
}

// A quieter reach off the quay, a dogleg around the railway promontory,
// two rock narrows, then the drowned valley of the high lake.
const thalweg = [
  [-2200, -180, 90], [-1200, 350, 103], [-520, 32, 127], [-140, 101, 109],
  [90, 75, 135], [380, -74, 103], [680, -18, 94], [850, 10, 109],
  [1200, 10, 109], [1350, 19, 110], [1460, 0, 114], [1810, -194, 91],
  [1980, -221, 88], [2250, -56, 103], [2510, -86, 127], [2800, -205, 97],
  [2975, -131, 90], [3160, 76, 97], [3330, 182, 91], [3560, 138, 82],
  [3800, -52, 72], [4030, -124, 67], [4240, 12, 72], [4440, 68, 87],
  [4580, 80, 219], [4750, 10, 458], [5090, -144, 630], [5440, -89, 705],
  [5860, 114, 735], [6220, 204, 586], [6650, 62, 521], [7020, -40, 260],
  [7220, -220, 100], [8000, -369, 64], [9800, 260, 74]
];
const centre = profile(thalweg, 1), width = profile(thalweg, 2);
export function river(u: number) {
  const wild = (1 - bell(u, 1070, 390, 515)) * (u < 4460 ? 1 : 3.5);
  return { x: centre(u) + wild * 7 * noise(37, u * .009), half: width(u) + wild * 9 * noise(71, u * .012) };
}

export const HALF_ROAD = 7.6;
type Point = { x: number; y: number; z: number };
type RoadSample = Point & { s: number };
const stations: RoadSample[] = [{ x: 150, y: 7, z: -1020, s: 0 }];
type Control = [x: number, u: number, y: number];
function arc(b: Control, c: Control, end: Control) {
  let prev = stations[stations.length - 1];
  const a = { ...prev };
  const n = Math.ceil(1.4 * (Math.hypot(a.x - b[0], a.z + b[1]) + Math.hypot(b[0] - c[0], b[1] - c[1]) + Math.hypot(c[0] - end[0], c[1] - end[1])));
  for (let i = 1; i <= n; i++) {
    const t = i / n, h = 1 - t;
    const val = (p: number, j: number) => h ** 3 * p + 3 * h * t * (h * b[j] + t * c[j]) + t ** 3 * end[j];
    const x = val(a.x, 0), y = val(a.y, 2), z = -val(-a.z, 1);
    const s = prev.s + Math.hypot(x - prev.x, z - prev.z, y - prev.y);
    stations.push(prev = { x, y, z, s });
  }
}
// Connected cubic road easements with horizontal tangents on both bridges.
arc([150, 974, 7], [150, 937, 7], [150, 890, 7]);
arc([150, 840, 7], [174, 830, 9.5], [174, 770, 13]);
arc([174, 720, 15.92], [155, 680, 18.5], [102, 680, 18.5]);
arc([32, 680, 18.5], [-64, 680, 18.5], [-142, 680, 18.5]);
arc([-201, 680, 18.5], [-209, 635, 14], [-265, 635, 11.5]);
arc([-319, 635, 9.09], [-350, 679, 8], [-327, 736, 8.5]);
arc([-296, 813, 9.18], [-215, 806, 10], [-208, 904, 15]);
arc([-202, 988, 19.29], [-289, 1003, 26], [-276, 1107, 27]);
arc([-266, 1187, 27.77], [-181, 1207, 18], [-189, 1280, 15]);
arc([-197, 1353, 12], [-225, 1460, 13], [-146, 1460, 13]);
arc([-49, 1460, 13], [54, 1460, 13], [146, 1460, 13]);
arc([214, 1460, 13], [197, 1605, 23], [275, 1605, 27]);
arc([361, 1605, 31.41], [398, 1533, 35], [346, 1491, 35]);
arc([305, 1458, 35], [280, 1473, 31], [276, 1400, 26]);
arc([272, 1327, 21], [200, 1361, 18], [174, 1293, 14]);
arc([156, 1246, 11.24], [150, 1214, 7], [150, 1150, 7]);
arc([150, 1100, 7], [150, 1050, 7], [150, 1020, 7]);
export const CIRCUIT = stations[stations.length - 1].s;
export const lapDistance = (distance: number) => ((distance % CIRCUIT) + CIRCUIT) % CIRCUIT;
function sample(distance: number) {
  const d = lapDistance(distance);
  let lo = 0, hi = stations.length - 1;
  while (lo + 1 < hi) {
    const m = (lo + hi) >> 1;
    if (d < stations[m].s) hi = m; else lo = m;
  }
  const a = stations[lo], b = stations[hi], t = (d - a.s) / (b.s - a.s);
  return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t) };
}
export function roadAt(distance: number, lane = 0) {
  const p = sample(distance), a = sample(distance - 2.5), b = sample(distance + 2.5);
  const heading = Math.atan2(b.x - a.x, a.z - b.z);
  const curvature = Math.atan2((a.z - p.z) * (b.x - p.x) - (p.z - b.z) * (p.x - a.x),
    (a.z - p.z) * (p.z - b.z) + (p.x - a.x) * (b.x - p.x)) / 2.5;
  return { x: p.x + Math.cos(heading) * lane, y: p.y - .08 * (lane / HALF_ROAD) ** 2,
    z: p.z + Math.sin(heading) * lane, heading, grade: (b.y - a.y) / 5, curvature };
}

// Index short chords in 32 m cells for the thousands of bank, tree and road-cut
// queries at build time. Precise unrestricted lookups are only used by landmarks.
const grid = new Map<number, number[]>();
const stride = 4;
for (let i = 0; i < stations.length - 1; i += stride) {
  const { x, z } = stations[i];
  for (let a = Math.floor((x - 44) / 32); a <= Math.floor((x + 44) / 32); a++)
    for (let b = Math.floor((z - 44) / 32); b <= Math.floor((z + 44) / 32); b++) {
      const key = a * 4096 + b, bin = grid.get(key);
      if (bin) bin.push(i); else grid.set(key, [i]);
    }
}
function nearest(x: number, z: number, full = false) {
  const bin = grid.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32));
  let best = Infinity, s = 0, y = 0;
  if (bin || full) {
    const count = full ? Math.ceil((stations.length - 1) / stride) : bin!.length;
    for (let k = 0; k < count; k++) {
      const i = full ? k * stride : bin![k], a = stations[i], b = stations[Math.min(i + stride, stations.length - 1)];
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = saturate(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
      const d2 = (a.x + t * dx - x) ** 2 + (a.z + t * dz - z) ** 2;
      if (d2 < best) { best = d2; s = mix(a.s, b.s, t); y = mix(a.y, b.y, t); }
    }
  }
  return { gap: Math.sqrt(best), s, y };
}
export const station = (x: number, z: number) => nearest(x, z, true).s;
/** Local vegetation exclusion query; distances beyond 40 m may return Infinity. */
export const roadGap = (x: number, z: number) => nearest(x, z).gap;
// A small shelf under the beeches. The bank otherwise drops steeply out
// of sight behind the verge, even from the rider's elevated camera.
const clearing = roadAt(1151,-25);
export function foxGlade(x:number,z:number) {
  const radius = Math.hypot((x-clearing.x)/17, (z-clearing.z)/23);
  return 1-ease(.55,1.25,radius);
}
export const MAIN_BRIDGE = station(0, -1460);
export const MILL_BRIDGE = station(-18, -680);
export function bridgeSpan(x: number, u: number) {
  return Math.abs(u - 680) < 32 && Math.abs(x + 18) < 114 || Math.abs(u - 1460) < 32 && Math.abs(x) < 136;
}

export const AIRFIELD = { x: -320, u: -330, y: 8 };
export const RAIL = { x: 210, u: 1810, deck: 54 };
export const CASTLE = { x: 160, u: 2995, floor: 160 };
export const CASCADE = { x: 56, u: 3820, height: 93 };
export function vineyardFoot(u: number) {
  return 245 + 16 * Math.sin((u - 900) * .013) + 57 * ease(1210, 1450, u) + 67 * ease(1400, 1610, u);
}
export function vineyard(x: number, u: number) {
  const edge = vineyardFoot(u);
  return x > edge && x < edge + 173 && u > 740 && u < 1670 && Math.hypot(x - 331, u - 1080) > 74;
}
function eastBank(x: number, u: number, h: number) {
  const v = vineyardFoot(u);
  const base = 7 + 25 * ease(1150, 1510, u);
  const rise = (.43 + .06 * Math.sin(u * .018)) * Math.max(0, x - v);
  h = mix(h, base + rise, region(x - v, u, 63, 1210, 101, 430, 80));
  const r = Math.hypot(x - 331, (u - 1080) * .83);
  h = mix(h, 80, bell(r, 0, 17, 91));
  h = mix(h, 6.8, region(x, u, 184, 1020, 56, 160, 38));
  // A stone quay, with a steep face separating the shelf from the water.
  if (x < 140) h = mix(h, mix(-2, 6.8, ease(118, 122, x)), bell(u, 1025, 175, 207));
  return h;
}

export function ground(x: number, z: number) {
  const u = -z, { x: mid, half } = river(u);
  const bank = Math.abs(x - mid) - half;
  if (bank < -10) return -5;
  const gorge = ease(2380, 3400, u) * (1 - ease(4410, 4800, u));
  const upper = ease(2580, 4930, u);
  const valley = ease(2640, 3320, u);
  const buttress = noise((x + 80*noise(x*.005,u*.003)) * .0028, u * .0037);
  const floodplain = 134 + 145 * (1 - ease(370, 1750, u)) - gorge * 86
    + 51 * noise(x * .002, u * .003) + valley*86*buttress + (x < mid ? 30 : -12);
  const foot = Math.max(0, bank - Math.max(10, floodplain));
  const fine = noise(x * .0237, u * .021);
  const ridges = .71 + .3 * noise(x * .0028, u * .0033) + .13 * noise(x * .008, u * .009)
    + .052 * fine + .024 * noise(x * .054, u * .043)
    + valley * (.15*noise(x*.005+u*.002,u*.0034) + .067 * noise((x-u)*.014,(u+x)*.006));
  let h = (6 + 8 * noise(x * .006, u * .005) + 1.65 * fine) * ease(-6, 55, bank)
    + (1 - Math.exp(-foot / (344+valley*112))) * (346 + 267 * upper + 126 * gorge) * ridges;
  h += 9 * ease(35, 185, bank);
  h = mix(bank * .18, Math.max(h, 1 + .04 * bank), ease(0, 24, bank));
  if (u < 850) {
    // Grass strip surrounded by a broad back meadow for the scenic turn.
    h = mix(h, 11 + 4 * fine + 5 * noise(x * .007, u * .006), region(x,u,-494,-535,183,211,182));
    h = mix(h, AIRFIELD.y, region(x, u, -320, -32, 50, 365, 102));
    h = mix(h, 8.2, region(x, u, -383, 568, 59, 49, 56));
  }
  if (x > 100 && u > 650 && u < 1740) h = eastBank(x, u, h);
  if (u > 1490 && u < 2240 && x > -105 && x < 685) {
    // The railway spans a narrow tributary. The shoulders hide its tunnel mouths.
    const flank = Math.max(72 - x, x - 459);
    const cutting = 4 + 2.2 * noise(x * .02, u * .01) + 104 * ease(-26, 63, flank);
    h = mix(h, cutting, region(x, u, 257, 1810, 238, 50, 131));
    const ravine = region(x + .47 * Math.max(u - 1880, 0), u, 233, 1840, 112, 166, 112);
    h = mix(h, Math.min(h, 4 + 1.8 * fine + .15 * Math.max(0, u - 1950)), ravine);
    // The railway meadow falls gently away below the vineyard road. Keep
    // the whole arcade in view from the inside of its first climbing bend.
    const meadow = region(x, u, 209, 1615, 65, 58, 76);
    h = mix(h, Math.min(h, 9.5 + 2.4 * fine + .04 * (1610-u)), meadow);
    h = mix(h, 4, region(x, u, 210, 1810, 29, 66, 70));
  }
  if (u > 1600 && u < 2000) h = carveBrook(x, u, h);
  if (u > 2450 && u < 3320) {
    const r = Math.abs(x - 160 - 16 * Math.sin((u - 2980) * .011));
    const spine = bell(r, 0, 37, 183) * ease(2690,2898,u) * (1-ease(3095,3240,u));
    h = mix(h, 126 + 5.2 * fine + 5 * noise(x * .01, u * .01), spine);
  }
  if (u > 3350 && u < 4670) {
    const fall = region(x, u, CASCADE.x + 106, CASCADE.u, 92, 28, 155);
    h = mix(h, CASCADE.height + 6 * fine, fall * ease(-4, 51, bank));
  }
  // A gentler wooded apron behind St. Leonhard. The bank swings west
  // rapidly here, so a rise measured only across x creates a sheer wall.
  if (x < mid && u > 4230 && u < 5320) {
    const shelter = bell(u, 4720, 174, 490) * ease(48, 147, bank) * (1 - ease(186, 680, bank));
    h = mix(h, 11 + (bank-50)*(.32 + .07*fine), shelter);
  }
  if (u > 533 && u < 1660 && Math.abs(x) < 450) {
    const road = nearest(x, z);
    if (road.gap < 36) {
      const bridge = Math.abs(u - 680) < 36 ? Math.abs(x + 18) - 114 :
        Math.abs(u - 1460) < 36 ? Math.abs(x) - 136 : 25;
      h = mix(h, road.y - .20, ease(-5, -.8, bridge) * bell(road.gap, 0, 10.1, 32));
    }
    if (u>890 && u<970) h = mix(h, 16.8 + .035*(u-930), foxGlade(x,z)*ease(10,18,road.gap));
  }
  // Neither the railway cutting nor the foundation of the upper keep may
  // lift the submerged edge of the terrain strip out of the water.
  return u>1490&&bank<35 ? mix(Math.min(h,bank*.19),h,ease(-1,34,bank)) : h;
}
