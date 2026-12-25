import type * as T from 'three';
import type { Quality } from '../world';
import { CASTLE, mix, seeded } from './geography';
import { Stone, mineralMaps, sides, vault, type Plan, type Point } from './fortress-stone';
import { fortressRidge } from './fortress-rock';
import { paintCourt } from './fortress-court';

const granite = 0xc3ac91, ochre = 0xd7ae87, lime = 0xffe6c6, slate = 0x706967;
const timber = 0x583a26, dark = 0x342c28;
const gate = CASTLE.u - 75;

/** Broken curtain, with a different collapse profile for each length of wall.
 * The two faces share all the jogs of the exposed rubble core between them. */
function curtain(m: Stone, from: Plan, to: Plan, base: number, profile: number[],
                 width = 2.8, tint = granite) {
  const dx = to[0] - from[0], du = to[1] - from[1], length = Math.hypot(dx, du);
  const rand = seeded(Math.abs(Math.round(from[0] * 5743 + from[1])));
  const point = (t: number, y: number, side: number): Point =>
    [from[0] + dx * t + side * du / length, y, from[1] + du * t - side * dx / length];
  const n = Math.max(profile.length - 1, Math.ceil(length / 1.65));
  let prev: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i + (i && i < n ? .65 * rand() - .325 : 0)) / n;
    const k = t * (profile.length - 1), j = Math.min(profile.length - 2, Math.floor(k));
    const top = mix(profile[j], profile[j + 1], k - j) + rand() * .57;
    const h = Math.min(.61, (top - base) * .17), b = width * .5;
    const row = [point(t, base, -b), point(t, top - h, -b), point(t, top - rand() * .54, -b + rand() * .34),
      point(t, top - rand() * .54, b - rand() * .34), point(t, top - h, b), point(t, base, b)];
    if (i) for (let p = 0; p < row.length - 1; p++) {
      const col = [.63, .97, .9, .92, .99, .66];
      m.face([row[p], prev[p], prev[p + 1], row[p + 1]], tint,
        [col[p], col[p], col[p + 1], col[p + 1]]);
    }
    if (!i || i === n) m.face(row, tint);
    prev = row;
  }
}

// Steep hipped roofs over the gate and kitchens. A negative hip exposes the
// end gables of the chapel. The bargeboards follow the same inclined planes.
function roof(m: Stone, rock: Stone, x: number, y: number, u: number,
              w: number, l: number, h: number, hip: number, tint: number) {
  const p = (s: number, t: number): Point => [x + s * (w * .5 + .54), y, u + t * (l * .5 + .54)];
  const r = (t: number): Point => [x, y + h, u + t * (l / 2 - hip)];
  for (const s of sides) {
    rock.face([p(s, -s), p(s, s), r(s), r(-s)], tint, [.75, .79, 1.12, 1.06]);
    if (hip > 0) rock.face([p(s, s), p(-s, s), r(s)], tint, [.74, .83, 1.12]);
    else {
      const end = u + s * l * .5;
      m.face([[x + s * w * .5, y, end], [x - s * w * .5, y, end], [x, y + h, end]], lime);
    }
    rock.beam(p(-1, s), r(s), .21, tint);
    rock.beam(p(1, s), r(s), .21, tint);
  }
  rock.beam(r(-1), r(1), .26, tint);
  rock.block(x, y - .42, u, w + 1.06, .42, l + 1.06, timber);
}

function turret(stone: Stone, rock: Stone, x: number, u: number, bottom: number, r: number,
                eaves: number, roofHeight: number) {
  const n = 12;
  const ring = (radius: number, y: number): Point[] =>
    Array.from({ length: n }, (_, j) => [x + radius * Math.cos(j * 2 * Math.PI / n), y,
      u + radius * Math.sin(j * 2 * Math.PI / n)]);
  stone.prism(ring(r * 1.09, bottom), ring(r, eaves - 1), ochre, .54);
  stone.prism(ring(r, eaves - 1.1), ring(r + .68, eaves), lime, .62);
  rock.prism(ring(r + 1, eaves), ring(.16, eaves + roofHeight), slate, .72);
}

function gatehouse(stone: Stone, rock: Stone) {
  // A high gate between two separate teeth of rock, large enough for the
  // rider, propeller, accompanying robin and follow camera in both directions.
  const x = CASTLE.x;
  vault(stone, x, gate, 178, 19, 19, 8, 201, 2.2, ochre, lime, 31);
  stone.block(x, 200.97, gate, 39, .87, 8.86, 0xcbac8b);
  for (const s of sides) {
    stone.block(x + s * 23, 150, gate, 8, 51, 8, ochre, .63);
    stone.block(x + s * 20.12, 156, gate, 2.25, 22.05, 8.53, lime);
    stone.block(x + s * 21.71, 176.96, gate, 5.84, 1.04, 9.18, lime);
    stone.block(x + s * 21.42, 155, gate, 5.75, 7.07, 9.76, 0xb99d81, .61, 4.77, 9.15);
  }
  curtain(stone, [139, 2916.8], [181, 2916.8], 201.74, [205.3, 205, 202.9, 203, 202, 205, 205.5], 1.75, ochre);
  curtain(stone, [139, 2923.2], [181, 2923.2], 201.74, [204, 202.4, 203, 202.6, 204, 203.8], 1.75, ochre);

  // The original guard room survives on the west spur. Across the opening
  // only the three high sides of the eastern guard tower remain.
  stone.block(129.5, 151, 2921.5, 18.5, 55, 22, granite, .58);
  stone.block(129.5, 205.4, 2921.5, 19.2, .92, 22.73, 0xd8bc9c);
  roof(stone, rock, 129.5, 206.27, 2921.5, 19, 22.6, 13, 6.7, slate);
  turret(stone, rock, 133.6, 2909.4, 149, 5.92, 187.6, 10.77);
  stone.block(190, 149, 2920, 20, 43.8, 20.9, 0xcfa88c, .58);
  curtain(stone, [181, 2911], [199, 2911], 192, [209, 208, 203, 203, 197, 200], 3.65, ochre);
  curtain(stone, [181.2, 2909.8], [181.2, 2930.2], 192, [209, 209, 206, 211.5, 211, 210], 3.1, ochre);
  curtain(stone, [198.3, 2911], [198.3, 2930.7], 192, [199, 194, 193, 196, 205], 3, 0xb68a6b);
  curtain(stone, [180, 2929.5], [199, 2929.5], 192, [210, 206, 201, 199, 205], 3.23, granite);
}

function outerWard(stone: Stone, rock: Stone) {
  curtain(stone, [129, 2927], [124, 2948], 151, [182, 180, 173, 166, 173]);
  curtain(stone, [124, 2947], [117, 2958], 151, [173, 172, 176, 183]);
  curtain(stone, [193, 2927], [193, 2956], 146, [185, 183, 175, 177, 174, 178], 3.4, ochre);
  // A roofless hall with three surviving windows, open all the way through.
  const x = 119;
  stone.block(x, 151, 2970, 3.4, 27, 27, granite);
  for (let i = -1; i <= 1; i++) {
    const u = 2970 + i * 8;
    vault(stone, x, u, 183, 2.56, 2.61, 3.4, 187.2, .54, granite, lime, 11, true);
    for (const s of sides) stone.block(x, 178, u + s * 3.28, 3.4, 9.2, 1.44, granite);
  }
  curtain(stone, [x, 2957], [x, 2982], 187.16, [193, 191, 188, 189, 190, 191.5], 3.4);
  for (const s of sides) {
    curtain(stone, [118, 2970 + s * 13.3], [133, 2970 + s * 13.3], 155,
      [192, 189, 183, 182, s < 0 ? 168 : 181], 3.4, 0xc59473);
  }
  curtain(stone, [115, 2983], [124, 3009], 151, [171, 168, 164, 163, 165, 162]);
  curtain(stone, [124, 3008], [128, 3028], 150, [164, 166, 162, 162, 168]);
  curtain(stone, [128, 3028], [134, 3055], 151, [168, 175, 174, 173, 169, 167], 2.6, ochre);
  curtain(stone, [133, 3055], [137, 3072], 148, [169, 168, 171, 168, 176], 3.5);
  curtain(stone, [137, 3071], [145, 3077], 152, [176, 172, 168, 164], 3.7);
  // The old kitchen and its two flues.
  stone.block(192.5, 146, 2971, 16, 33.25, 39, 0xe7bf94, .64);
  roof(stone, rock, 192.5, 179.1, 2971, 16, 39, 9.6, 6.2, 0x965945);
  for (const u of [2960, 2981]) {
    stone.block(195, 183, u, 2.1, 7.3, 2.23, lime);
    stone.block(195, 190.26, u, 2.5, .76, 2.64, 0x95513b);
  }
  curtain(stone, [196, 2988], [192, 3017], 151, [179, 175, 170, 172, 179, 186], 3.2);
}

function highRock(stone: Stone, rock: Stone) {
  // The broad south gable and apse sit above the court on a second spur.
  stone.block(196.5, 150, 3032, 23, 30, 43, 0xac896d, .62);
  stone.block(196.5, 179.83, 3031, 22, 18.32, 38, lime, .77);
  roof(stone, rock, 196.5, 198, 3031, 22, 38, 17.2, -.21, 0xa58164);
  turret(stone, rock, 184.4, 3013.2, 155, 6.2, 191.8, 9.12);
  // The unroofed upper keep, with a notch on the valley side.
  stone.block(195, 157, 3060, 24.7, 42, 26, granite, .56);
  curtain(stone, [184.3, 3049], [184.3, 3073], 198.8, [219, 218, 210, 204, 205, 216], 3.7, ochre);
  curtain(stone, [205, 3049], [205, 3073], 198.8, [216, 213, 214, 218, 217, 220], 3.7, ochre);
  curtain(stone, [183, 3071], [207, 3071], 198.8, [216, 214, 212, 217, 215, 220], 3.8, 0xdab289);
  curtain(stone, [184, 3049], [205, 3049], 198.8, [219, 216, 214, 210, 216], 3.6, 0xd8bd94);
  curtain(stone, [181, 3059], [179.5, 3079], 156, [183, 181, 177, 177, 172], 2.6, ochre);
}

export function addFortress(scene: T.Scene, quality: Quality, road: boolean) {
  const stone = new Stone(), rock = new Stone('gneiss');
  fortressRidge(rock, !road && quality !== 'low');
  gatehouse(stone, rock);
  outerWard(stone, rock);
  highRock(stone, rock);
  const panels=road?Promise.resolve([]):paintCourt(scene,quality,stone,rock);
  rock.mesh(scene, quality, 'amber-fortress-crags');
  stone.mesh(scene, quality, 'amber-fortress-curtain');
  return Promise.all([mineralMaps(scene),panels]).then(sets=>sets.flat());
}
