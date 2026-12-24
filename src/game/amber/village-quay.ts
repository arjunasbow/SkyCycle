import * as T from 'three';
import type { Quality } from '../world';
import { seeded } from './geography';
import { Batch } from './paint';
import { surface } from './landscape';
import { Masonry, PLINTH, TAU, WEST, gold, ivory, paint, slate } from './village-masonry';

const limestone = 0xe9d5b3, oak = 0xa57951, iron = 0x38423e;
const both = [-1, 1];

// Rows of footings, an irregular coping, parapets, a real stair down to the
// pontoon and two moored hulls. This is the eastern bank, facing west.
export function quay(m: Masonry, close: Masonry) {
  const rand = seeded(9491);
  for (let i = 0; i < 32; i++) {
    const u = 867 + i * 10;
    const colour = i % 4 === 1 ? 0xdec8a8 : limestone;
    m.at(118, u, WEST, () => {
      m.wall(0, 0, -2.2, 10, PLINTH + 2.2, colour, paint.stone, .29);
      m.wall(0, -.19, -.58, 10, 1.56, 0x97856a, paint.stone, .42);
      m.block(0, -.09, PLINTH - .44, 10, .93, .43, 0xd2c3ad);
      m.block(-4.84, .04, 1, .95, .76, 5.57, limestone, paint.stone);
      if (u !== 957 && u !== 967) {
        m.block(0, .45, PLINTH, 10, .76, .86, 0xdbcab1, paint.stone);
        m.block(0, .45, PLINTH + .86, 10, .94, .18, 0xe3d7be);
        m.block(-4.79, .46, PLINTH, .77, 1, 1.28, 0xe3d7be);
      }
    });
  }
  for (const u of [862, 1182]) m.wall(125, u, -1.6, 14, PLINTH + 1.6, limestone, paint.stone, .57);
  // A stone balustrade returns around the top landing. Steps face downstream.
  m.block(115.91, 957.94, -.54, 4.65, 11.88, 7.5, limestone, paint.stone);
  for (let i = 0; i < 30; i++) {
    const h = PLINTH - (i + 1) * .19, u = 964.16 + .49 * i;
    m.block(115.62, u, -.58, 4.56, .49, h + .58, 0xcbb89d);
    m.block(113.48, u, h - .18, .52, .49, .99, limestone);
  }
  for (const u of [953, 963.2]) m.block(113.65, u, PLINTH, .71, .72, 1.63, limestone);
  m.block(113.68, 958.17, PLINTH, .61, 11.65, .96, limestone, paint.stone);
  m.block(115.51, 952.28, PLINTH, 4.19, .56, .96, limestone, paint.stone);
  m.block(118.45, 969.52, PLINTH, .81, 5.12, .91, limestone, paint.stone);
  m.block(112.77, 981.13, -.48, 10.96, 5.16, 1.73, 0xcebd9f, paint.stone);
  m.block(105.02, 981, -.17, 5.34, 31.56, 1.21, oak, paint.boards);
  for (const s of both) for (let i = 0; i < 6; i++) {
    const u = 966.2 + i * 5.95;
    m.turn(105 + s * 2.57, u, -.7, [[0, .29], [2.77, .23], [2.85, .27], [3, 0]], 0x594638, 6);
  }
  for (let k = 0; k < 2; k++) m.at(99.62, 974 + k * 15, k === 1 ? .07 : -.04, () => {
    const hull = k ? 0x4b6a78 : 0x823e33;
    const len = k ? 4.48 : 5.77;
    const sections = [[-1, .14], [-.61, 1.18], [.18, 1.54], [.76, 1.19], [1, .45]];
    for (let i = 0; i < sections.length - 1; i++) {
      const [a, wa] = sections[i], [b, wb] = sections[i + 1];
      const u = a * len, v = b * len;
      for (const s of both) {
        m.quad([wa * s * .75, -.27, u], [wb * s * .75, -.27, v], [wb * s, .83, v], [wa * s, .83, u], hull);
        m.quad([wa * s, .83, u], [wb * s, .83, v], [wb * s, 1.11, v], [wa * s, 1.11, u], ivory);
      }
      m.quad([-wa, .84, u], [wa, .84, u], [wb, .84, v], [-wb, .84, v], oak, paint.boards);
    }
    for (const s of both) m.wall(0, s * len, -.26, s > 0 ? .9 : .28, 1.37, hull);
    if (!k) {
      m.block(0, .68, .84, 2.41, 5.22, 1.43, ivory);
      for (const side of both) {
        for (let i = 0; i < 4; i++) m.block(side * 1.21, -.97 + i * 1.08, 1.35, .09, .83, .68, slate);
        m.block(0, .68 + side * 2.62, 1.35, 1.9, .1, .68, slate);
      }
      m.block(0, .69, 2.27, 2.86, 5.62, .22, 0xfff0ce);
      m.turn(0, 1.16, 2.48, [[0, .096], [2.37, .049]], 0xe7d9bc, 5);
      for (let i = 0; i < 3; i++) m.wall(.74, 1.17, 4.1 + i * .24, 1.41, .24, i === 1 ? ivory : 0xb13432);
    } else for (let i = 0; i < 4; i++) m.block(0, -1.89 + i * 1.31, .87, 2.39, .52, .22, 0xecdcbf);
  });
  // Promenade ampel, resting places and stone tubs.
  for (const u of [878, 901, 931, 953, 975, 998, 1026, 1051, 1074, 1098, 1126, 1157]) {
    const x = 120.29 + rand() * .54;
    lamp(close, x, u);
    close.at(x + 1.07, u + 2.63, -WEST, () => {
      close.block(0, 0, PLINTH + .44, 2.97, .68, .17, oak, paint.boards);
      close.block(0, .39, PLINTH + .62, 2.97, .11, .57, oak, paint.boards);
      for (const s of both) close.block(1.09 * s, 0, PLINTH, .18, .56, .45, iron);
    });
  }
}

function lamp(m: Masonry, x: number, u: number) {
  m.turn(x, u, PLINTH, [[0, .29], [.59, .25], [.76, .095], [3.99, .079], [4.24, .33]], iron, 6);
  m.turn(x, u, PLINTH + 4.23, [[0, .26], [.83, .43]], 0xffe6a3, 4);
  m.turn(x, u, PLINTH + 5.05, [[0, .54], [.46, .06], [.61, 0]], iron, 4);
  m.turn(x, u, PLINTH + 5.55, [[0, .09], [.2, 0]], gold, 4);
}

// Chestnuts of different ages along the quay and apricots in the courtyards.
// The gaps around the abbey are deliberately wider to preserve its river view.
const gardens = [
  [123, 874, 11], [125, 890, 9], [136, 903, 7], [124, 921, 13],
  [126, 942, 10], [136, 948, 8], [123, 971, 8], [128, 990, 11],
  [123, 1019, 14], [136, 1024, 10], [124, 1057, 11], [131, 1070, 12],
  [123, 1092, 12], [133, 1115, 9], [124, 1129, 12], [132, 1153, 13],
  [175, 865, 11], [194, 876, 11], [228, 878, 14], [199, 927, 9],
  [162, 938, 9], [163, 982, 8], [169, 999, 9], [170, 1033, 9],
  [196, 1023, 11], [222, 1038, 9], [188, 1065, 12], [211, 1079, 10],
  [163, 1096, 8], [181, 1118, 10], [218, 1111, 12], [195, 1167, 14],
  [162, 1170, 9], [229, 1161, 12], [175, 1131, 7],
];
const leaf = [0xd6e8ac, 0xf6ffda, 0xf9ffd8, 0xecce7a, 0xfffddc, 0xf2ea84, 0xe7fec2, 0xff9949];

// Each sunlit cluster folds over a curved patch at its own angle. The trunks
// and boughs stay three-dimensional when looking down on the landing.
function spray(b: Batch, tile: number, x: number, y: number, u: number, r: number, yaw: number, tilt: number,
  colour: number, gain: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const v = Math.cos(tilt), t = Math.sin(tilt);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const h = r * .42 * (1 - i * i - j * j);
    const dx = i * r, dz = h * v - j * r * t;
    const k = b.vertex(x + c * dx - s * dz, y + j * r * v + h * t, -u + s * dx + c * dz,
      colour, gain * (.89 + .12 * j), (tile + .5 + i * .487) * .25, (.5 + j * .487) * .25 + .25);
    if (i > -1 && j > -1) b.quad(k - 4, k - 3, k, k - 1);
  }
}

export function townTrees(scene: T.Scene, m: Masonry, close: Masonry, shade: (x: number, u: number, w: number, d: number) => void,
  quality: Quality, canopy?: T.Texture) {
  const random = seeded(38955);
  const low = quality === 'low';
  const foliage = new Batch();
  for (const [x, u, h] of gardens) {
    shade(x, u, 2.3, 2.3);
    const r = .41 * h;
    m.block(x, u, PLINTH, r * .6, r * .6, .16, 0x65713e, paint.foliage);
    m.turn(x, u, PLINTH + .11, [[0, h * .038], [h * .72, h * .012]], 0x775840, 6);
    const tint = Math.floor(random() * leaf.length);
    const phase = random() * TAU;
    for (let j = 0; j < 12; j++) {
      const a = phase + 2.4 * j, outer = j < 7;
      const spread = r * (outer ? .49 + .19 * random() : .28);
      const radius = r * (.62 + .18 * random());
      const height = PLINTH + h * ((outer ? .55 : .74) + random() * .14);
      if (low && j >= 10) continue;
      const dx = Math.cos(a), du = Math.sin(a);
      const px = x + dx * spread, pu = u + du * spread;
      if (outer && !(j % 2)) m.at(x, u, a, () => {
        const base = PLINTH + .28 * h;
        const point = (angle: number, tip: boolean): [number, number, number] => {
          const radius = h * (tip ? .006 : .019);
          return [(tip ? spread : 0) + Math.cos(angle) * radius, tip ? height : base, Math.sin(angle) * radius];
        };
        for (let i = 0; i < 4; i++) {
          const k = TAU * i / 4, l = k + TAU / 4;
          m.quad(point(k, false), point(l, false), point(l, true), point(k, true), 0x724b39);
        }
      });
      if (canopy) {
        const tintScale = (outer ? .85 : 1.36) + .38 * (-dx * .78 - du * .5);
        spray(foliage, [0, 1, 3][j % 3], px, height, pu, radius, -Math.PI * .5 - a, outer ? .24 : .96, leaf[tint], tintScale);
      } else if (j < 7) {
        m.turn(px, pu, height - radius, [[0, 0], [radius, radius], [2 * radius, 0]], 0x709a44, 5, paint.foliage, a);
      }
    }
  }
  if (canopy) {
    for (let i = 0; i < 42; i++) {
      const a = i * 2.4, r = 11 + random() * 22;
      const x = 331 + r * Math.cos(a), u = 1080 + r * Math.sin(a) * 1.21;
      const y = surface(x, -u);
      for (let j = 0; j < 3; j++) spray(foliage, j ? 0 : 1, x, y + 2, u, 2.4 + random() * 3, a + j, .42, leaf[i % 7], .97);
    }
    const material = new T.MeshBasicMaterial({ map: canopy, alphaTest: .39, vertexColors: true, side: T.DoubleSide });
    const leaves = foliage.mesh(scene, material, 'Marienfels • orchard crowns', true, false);
    leaves.userData.amberRange = 970;
  }
  for (const [x, u] of [[139, 892], [161, 917], [161, 951], [161, 976], [139, 1002], [162, 1038], [138, 1065], [161, 1115], [139, 1146]]) {
    lamp(close, x, u);
    const cx = x < 150 ? x - .24 : x + .24;
    close.turn(cx, u + 1.66, PLINTH, [[0, .67], [.77, .89], [.88, .98], [1.01, .94]], 0xc67652, 8);
    close.turn(cx, u + 1.66, PLINTH + .92, [[0, .78], [.28, 1.04], [.89, .66], [1.04, 0]], 0x719441, 7, paint.foliage);
    for (let k = 0; k < 8; k++) {
      const a = k * 2.4, r = k < 6 ? .76 : .39;
      close.turn(cx + r * Math.cos(a), u + 1.66 + r * Math.sin(a), PLINTH + (k < 6 ? 1.38 : 1.72),
        [[0, .1], [.19, .31], [.36, 0]], k % 3 ? 0xef4944 : 0xf6cc70, 4);
    }
  }
}
