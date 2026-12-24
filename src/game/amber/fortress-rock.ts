import { CASTLE, ground, mix, seeded } from './geography';
import { Stone, crag, sides, type Point } from './fortress-stone';

// The two ends of the rock are deliberately out of alignment. A saddle between
// the gate spur and the higher rock to the northeast takes the inner court.
const ledges = [
  // upstream, west edge, east edge, top of bedrock
  [2887, 136, 166, 152], [2894, 125, 185, 157], [2908, 118, 198, 159.8],
  [2921, 115, 200, 160], [2938, 122, 196, 160], [2952, 114, 198, 160],
  [2972, 108, 202, 160], [2987, 112, 199, 160], [3007, 122, 195, 160],
  [3021, 126, 202, 160], [3044, 123, 212, 160], [3062, 130, 211, 160],
  [3076, 132, 205, 160], [3083, 150, 203, 159.4], [3092, 180, 193, 153],
];
const rockPalette = [0xbbae95, 0xab9f90, 0xc99566, 0x91877c, 0xddc6a9, 0xd5b18f];

function ridgeCore(rocks: Stone) {
  const rand = seeded(2461);
  // A continuous foundation behind the detached flakes. Bury its apron
  // below the surveyed earth, even on the river-facing side of the crag.
  const edge: Point[] = [
    ...ledges.map(([u, x, , y]): Point => [x, y, u]),
    ...ledges.slice().reverse().map(([u, , x, y]): Point => [x, y, u]),
  ];
  const rings = [[0, 0, .66], [3, 5, .82], [6, 5.3, .46], [8, 9.4, .94], [7, 14.5, .64], [21, 28, .81], [34, 65, .49]];
  let previous = edge;
  for (let k = 1; k < rings.length; k++) {
    const [flare, drop, value] = rings[k];
    const current: Point[] = edge.map(([x, y, u]) => {
      const l = Math.hypot(x - CASTLE.x, (u - CASTLE.u) * .5);
      const X = x + (x - CASTLE.x) * flare / l + rand() * 2;
      const U = u + (u - CASTLE.u) * flare * .5 / l + rand() * 2;
      const Y = y - drop + (x - CASTLE.x) * .028 - 1.1 + rand() * .44;
      return [X, k === rings.length - 1 ? Math.min(ground(X, -U) - 7, Y) : Y, U];
    });
    for (let j = 0; j < edge.length; j++) {
      const i = (j + 1) % edge.length;
      const high = rings[k - 1][2], tint = rockPalette[(j + Math.floor(k / 3)) % rockPalette.length];
      rocks.face([current[j], previous[j], previous[i], current[i]], tint, [value, high, high, value]);
    }
    previous = current;
  }
}

// Turf, the worn path of exposed gravel, and darker stone under both eaves.
// Each band is shared by adjacent strips, without decals fighting the yard.
function yard(rocks: Stone) {
  const rand = seeded(622);
  const colours = [0x9a9267, 0x9f9e58, 0xc7c579, 0xdecc99, 0xe6d4a9, 0xdfd5ad, 0xcdbe89, 0xb7b471, 0x8e874f, 0x927c68];
  let prev: Point[] = [], shade: number[] = [];
  for (let k = 1; k < ledges.length; k++) {
    const a = ledges[k - 1], b = ledges[k];
    const steps = Math.ceil((b[0] - a[0]) / 3.8);
    for (let i = k === 1 ? 0 : 1; i <= steps; i++) {
      const [u, west, east, y] = a.map((v, j) => mix(v, b[j], i / steps));
      // At the narrow ends of the ridge the bands converge onto the rock.
      const centre = Math.max(west + 4, Math.min(east - 4, 159 + 3.6 * Math.sin((u - 2910) / 18)));
      const width = Math.min(east - centre, centre - west);
      const track = Math.min(4.6 + rand() * 1.6, width * .5);
      const row: Point[] = [west, mix(west, centre - track, .31), mix(west, centre - track, .71),
        centre - track, centre - .54 * track, centre + .64 * track, centre + track,
        mix(east, centre + track, .73), mix(east, centre + track, .4), east]
        .map((x, j) => [x, y + (j && j < 9 ? rand() * .092 - .042 : 0), u]);
      const value = row.map((_, j) => (.88 + rand() * .18) * (j <= 1 || j >= 8 ? .63 : 1));
      if (prev.length) for (let j = 1; j < row.length; j++) {
        rocks.face([prev[j - 1], prev[j], row[j], row[j - 1]],
          [colours[j - 1], colours[j], colours[j], colours[j - 1]],
          [shade[j - 1], shade[j], value[j], value[j - 1]]);
      }
      prev = row;
      shade = value;
    }
  }
}

export function fortressRidge(rocks: Stone, near: boolean) {
  ridgeCore(rocks);
  yard(rocks);
  const rand = seeded(1216);
  const flake = (x: number, u: number, top: number, rx: number, ru: number, tilt: number) => {
    const base = Math.min(top - 13, ground(x, -u)) - 14;
    crag(rocks, rand, x, u, base, top - base, rx, ru, rockPalette[Math.floor(rand() * rockPalette.length)], tilt);
  };
  // Fault planes of the gate spur, the high rock and the north tooth.
  for (const [x, u, top, rx, ru, tilt] of [
    [124, 2909, 172, 14, 14, .45], [114, 2917, 169, 11, 12, .48],
    [129, 2900, 161, 14, 13, .57], [194, 2916, 166, 15, 17, -.35],
    [113, 2968, 170, 12, 21, .5], [117, 2982, 167, 16, 13, .45],
    [196, 3028, 177, 14, 17, -.6], [201, 3054, 182, 17, 26, -.63],
    [198, 3072, 176, 12, 16, -.25], [184, 3075, 174, 9, 16, -.55],
    [137, 3060, 164, 7, 24, .45], [135, 3074, 161, 9, 14, .79],
  ]) flake(x, u, top, rx, ru, tilt);
  for (const s of sides) {
    for (let j = 0; j < 26; j++) {
      const index = 1 + j % (ledges.length - 2);
      const [u, west, east, h] = ledges[index];
      const x = (s < 0 ? west : east) + s * (5 + rand() * 12);
      if (Math.abs(x - CASTLE.x) < 27) continue;
      flake(x, u + rand() * 14 - 7, h - 4 - rand() * 18, 5 + rand() * 9, 6 + rand() * 9, -.64 * s);
    }
    if (near) for (let j = 0; j < 35; j++) {
      const [u, west, east, h] = ledges[1 + j % (ledges.length - 2)];
      const x = (s < 0 ? west : east) + s * (1 + rand() * 13);
      if (Math.abs(x - CASTLE.x) < 26) continue;
      crag(rocks, rand, x, u + rand() * 9, h - 14, 4 + rand() * 10, 2 + rand() * 4, 3 + rand() * 4,
        rockPalette[j % rockPalette.length], -s);
    }
  }
  for (let i = 0; i < 12; i++) {
    flake(130 + i * 5, 2897 + rand() * 8, 146 + rand() * 11, 6 + rand() * 5, 11, .33);
  }
  for (let i = 0; i < 14; i++) {
    flake(127 + i * 5, 3080 + rand() * 7, 144 + rand() * 10, 5 + rand() * 5, 9, .53);
  }
}
