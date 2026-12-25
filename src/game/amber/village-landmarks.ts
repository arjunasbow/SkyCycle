import { Masonry, PLINTH, TAU, WEST, clay, gold, ivory, paint, slate, white } from './village-masonry';
import { seeded } from './geography';
import { surface } from './landscape';
import { crag, Stone } from './fortress-stone';

const sides = [-1, 1];
const corn = 0xffdc89, ashlar = 0xcbb99b, enamel = 0x729ed6, copper = 0x839fa9;

// The tower stands on the chamfered plinth of the nave. A sequence of progressively
// narrower stages, pilasters, a clock apron, an open bell lantern and a silver helm
// should read even against the hills from the opposite bank.
function bellTower(m: Masonry) {
  function mould(y: number, width: number, h: number, colour = ivory) {
    m.block(0, 0, y, width, width, h, colour, paint.ivory, .69);
  }
  function stage(y: number, size: number, height: number, art: typeof paint.portal) {
    for (let i = 0; i < 4; i++) m.at(0, 0, i * Math.PI / 2, () => {
      const d = -size / 2;
      m.wall(0, d, y, size, height, white, i && art === paint.portal ? paint.saint : art, .87, .87);
      for (const side of sides) {
        const x = side * (size * .5 - .72);
        m.block(x, d, y, 1.09, .78, height, 0xd7e3ed, paint.ivory, .79);
        m.block(x, d - .39, y + .33, .71, .31, height - 1, ivory);
        m.block(x, d - .44, y + height - 1.03, 1.37, .82, .24, ivory);
        m.block(x, d - .4, y + height - .79, .87, .89, .52, silverBlue);
        m.block(x, d - .46, y + .4, 1.12, .91, .21, ivory);
      }
    });
    mould(y + height - .41, size + 1.43, .28, silverBlue);
    mould(y + height - .14, size + 1.92, .35);
    mould(y + height + .21, size + 2.12, .17, slate);
  }
  const silverBlue = 0xb4cce1;
  mould(10.27, 11.84, .71);
  stage(10.98, 10.74, 11.13, paint.portal);
  stage(22.49, 9.91, 8.53, paint.oculus);
  stage(31.4, 9.04, 12.74, paint.belfry);
  mould(44.51, 8.76, 2.54, enamel);
  mould(47.04, 9.42, .29);
  for (let i = 0; i < 4; i++) m.at(0, 0, i * Math.PI / 2, () => {
    // The clock projects through the cornice rather than sitting flat on a wall.
    m.disc(0, -5.72, 44.65, 2.83, slate, paint.ivory);
    m.disc(0, -5.79, 44.65, 2.62, ivory, paint.ivory);
    m.disc(0, -5.87, 44.65, 2.34, white, paint.dial, 28);
    // Golden urns punctuate each terrace where the tower steps back.
    for (const [d, y, h] of [[5.47, 22.49, 2.28], [5.06, 31.4, 2], [4.67, 44.52, 2.34]]) {
      m.turn(-d, -d, y, [[0, .38], [.47, .28], [.91, .48], [1.32, .21], [h, 0]], ivory, 6);
      m.turn(-d, -d, y + h - .41, [[0, .08], [.1, .2], [.43, 0]], gold, 6);
    }
    m.turn(-3.55, -3.55, 47.31, [[0, .63], [1.3, .46], [1.55, .66], [3.78, .14], [4.38, 0]], ivory);
    m.block(0, -4.16, 45, 1.22, 1.65, 1.45, silverBlue);
  });
  const facets = 16;
  m.turn(0, 0, 47.33, [[0, 5.34], [.42, 4.9], [.89, 4.05], [2.4, 3.03], [3.04, 2.21], [3.41, 2.02]], copper, facets);
  m.turn(0, 0, 50.74, [[0, 2.19], [.48, 2.41], [.67, 1.86]], ivory, facets);
  m.turn(0, 0, 51.4, [[0, 1.28], [2.65, 1.28]], 0x3e4958);
  for (let i = 0; i < 8; i++) m.at(0, 0, TAU * i / 8, () => {
    m.turn(0, -1.68, 51.36, [[0, .28], [2.57, .21]], ivory, 6);
  });
  m.turn(0, 0, 53.82, [[0, 2.04], [.25, 2.41], [.61, 2.29]], silverBlue, facets);
  m.turn(0, 0, 54.42, [[0, 2.22], [.54, 2.38], [1.38, 1.99], [2.33, .97], [2.89, .48], [4.4, .11]], copper, facets);
  m.turn(0, 0, 58.55, [[0, .23], [.49, .6], [.87, .54], [1.2, .14], [3.9, .084]], gold, 10);
  m.block(0, 0, 61.2, .21, 2.43, .29, gold);
  m.block(0, 0, 61.2, 1.16, .21, .29, gold);
}

function nave(m: Masonry) {
  // Eight bays of clerestory with alternate round lights, deep wall ribs and
  // a faceted chancel. Lower roofs project beneath the clerestory.
  m.block(198.6, 964, 10, 44, 19.8, 11.04, corn, paint.plaster);
  for (const s of sides) {
    const u = 964 + s * 9.9;
    for (let i = 0; i < 7; i++) {
      const x = 179.73 + i * 6.37;
      m.wall(x, u, 21.04, 6.37, 10.48, white, i % 3 ? paint.nave : paint.rose);
      m.block(x - 3.17, u, 20.86, .73, .89, 10.69, ivory);
    }
    m.block(198.55, u, 31.03, 45.6, 1.21, .57, ivory);
    m.block(198.55, u, 31.6, 45.8, 1.27, .21, 0xdcaf62);
    m.block(198.55, u + s * .63, 10.28, 43.8, 4.8, 7.72, 0xffd882, paint.plaster);
    m.roof(198.55, u + s * .63, 18, 44.37, 5.4, 2.5, 2.3, clay);
  }
  m.block(176.64, 964, 20.91, 1.12, 19.8, 10.7, corn, paint.plaster);
  m.block(220.6, 964, 20.91, .58, 19.8, 10.7, corn, paint.plaster);
  m.roof(198.6, 964, 31.81, 46, 21.67, 9.91, 4.12, 0xdc6641);
  m.block(198.6, 964, 41.49, 37.85, .44, .53, 0xef946a);
  m.turn(220.57, 964, 10.26, [[0, 8.21], [19, 8.21], [19.34, 8.61], [19.68, 8.61]], corn, 10, paint.plaster);
  m.turn(220.57, 964, 29.94, [[0, 8.86], [7, 0]], clay, 10, paint.roof);
  for (let i = 0; i < 4; i++) m.at(220.57, 964, (1.5 + i) * Math.PI / 5, () => {
    m.wall(0, -7.91, 18.72, 4.66, 9.71, white, paint.nave);
  });
  m.turn(209, 964, 41.49, [[0, .23], [2.89, .09]], gold, 6);
  m.block(209, 964, 43.24, .24, 1.83, .25, gold);
}

export function abbey(m: Masonry) {
  // Rise from the quayside in three courses. The stairs actually reach the
  // threshold. The two projecting wings leave view corridors into the courts.
  for (let i = 0; i < 4; i++) m.at(198.5, 962.5, i * Math.PI / 2, () => {
    // Keep individual stones close to the same size on the four long returns.
    for (let k = -3; k <= 3; k++) m.wall(k * 9.5, -33.25, PLINTH - .12, 9.5, 3.38, 0xead6b2, paint.stone, .54);
    m.block(0, -33.28, 10, 66.8, .38, .32, ivory);
    for (let k = -3; k <= 3; k++) {
      if (i === 3 && !k) continue;
      m.block(k * 9.5, -33.33, PLINTH, .94, .46, 3.25, 0xe9dabc, paint.stone);
      m.block(k * 9.5, -33.33, 9.92, 1.12, .65, .31, 0xf0e3c9);
    }
  });
  m.block(198.5, 962.5, 10.27, 67, 67, .17, ivory, paint.paving);
  for (let i = 0; i < 17; i++) {
    m.block(160.32 + .31 * i, 964, PLINTH, .31, 10, (i + 1) * .205, 0xe7d9bb);
  }
  for (const side of sides) {
    const u = 964 + side * 5.15;
    for (let i = 0; i < 6; i++) m.block(160.45 + i * .88, u, PLINTH, .88, .6, 1.02 + i * .62, ashlar, paint.stone);
    m.turn(160.44, u, 7.96, [[0, .53], [.22, .29], [.54, .23], [1, .57], [1.19, .59], [1.31, .46]], ivory);
    m.turn(160.44, u, 9.26, [[0, .43], [.34, .55], [.78, .35], [.91, 0]], 0x728448, 8, paint.foliage);
    for (const k of sides) {
      const wing = 964 + side * (k > 0 ? 13 : 25);
      for (let i = 0; i < 11; i++) m.block(165.52, wing + i * .79 - 3.95, 10.43, .35, .31, .92, ivory);
      m.block(165.52, wing, 11.31, .52, 8.73, .2, 0xe6dec9);
    }
  }
  for (const [u, start, end, width] of [[937, 170, 230, 10.1], [988.5, 173, 230, 11.1]]) {
    const bays = 14, w = (end - start) / bays;
    for (let k = 0; k < bays; k++) {
      const x = start + w * (k + .5);
      for (const s of sides) {
        const front = u + s * width / 2;
        m.wall(x, front, 10.44, w, 4.3, white, paint.arcade, .72);
        for (let j = 0; j < 2; j++) m.wall(x, front, 14.74 + j * 3.68, w, 3.68, white, paint.cloister);
        if (k % 3 === 1) m.block(x - w * .5, front, 10.44, .4, .5, 11.62, ivory);
      }
    }
    for (const x of [start, end]) m.at(x, u, WEST, () => {
      for (let i = -1; i <= 1; i++) for (let j = 0; j < 3; j++) {
        m.wall(i * width / 3, 0, 10.44 + j * 3.88, width / 3, 3.88, white, j ? paint.cloister : paint.arcade);
      }
      for (const s of sides) m.block(s * width * .5, 0, 10.44, .51, .6, 11.64, ivory);
      m.block(0, 0, 22.07, width + .71, .72, .58, ivory);
    });
    const centre = (start + end) / 2;
    m.block(centre, u, 22.09, end - start + .4, width + .56, .55, ivory);
    m.roof(centre, u, 22.64, end - start + 1.27, width + 1.6, 5.57, 5.1, u < 960 ? 0xcd5b38 : 0xe3714d);
    for (let i = 0; i < 4; i++) {
      const x = start + 9.8 + i * 11.8;
      m.block(x, u, 27.1, 1.3, 1.22, 2.85, ivory, paint.plaster);
      m.block(x, u, 29.89, 1.54, 1.43, .32, slate);
      for (const s of sides) {
        m.block(x, u + s * 4.22, 23.58, 1.85, 2.4, 1.63, white, paint.cloister);
        m.roof(x, u + s * 4.22, 25.21, 2.31, 2.8, 1.16, 1.1, slate);
      }
    }
    // A gate lodge between each cloister and the tower.
    const lodge = u < 960 ? 947.1 : 978.4;
    m.block(176.4, lodge, 10.42, 11, 9.3, 8.24, 0xefbd75, paint.plaster);
    m.at(170.78, lodge, WEST, () => {
      for (let i = -1; i <= 1; i++) {
        m.wall(3.1 * i, 0, 10.39, 3.1, 4.02, white, paint.arcade);
        m.wall(3.1 * i, 0, 14.41, 3.1, 4.25, white, paint.cloister);
      }
    });
    m.block(176.4, lodge, 18.65, 11.43, 9.76, .42, ivory);
    m.roof(176.4, lodge, 19.07, 12, 10.6, 4.17, 3.8, clay);
  }
  nave(m);
  m.at(171, 964, WEST, () => bellTower(m));
}

function arch(m: Masonry, r: number, rise: number, spring: number, top: number, depth: number, n: number) {
  const d = depth / 2;
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI / n, b = (i + 1) * Math.PI / n;
    const ax = r * Math.cos(a), ay = spring + rise * Math.sin(a);
    const bx = r * Math.cos(b), by = spring + rise * Math.sin(b);
    m.quad([ax, ay, -d], [bx, by, -d], [bx, by, d], [ax, ay, d], 0x8c7661, paint.stone, .78, .78);
    for (const s of sides) {
      const z = s * d;
      const stone = i % 2 ? 0xd2c6af : 0xe0d4bd;
      const size = i === (n - 1) / 2 ? 1.58 : 1.02, face = z + s * .15;
      m.quad([ax, ay, z], [bx, by, z], [bx, top, z], [ax, top, z], 0xf0cd91, paint.ivory, .73, .81);
      m.quad([ax, ay, face], [bx, by, face], [bx + size * Math.cos(b), by + size * Math.sin(b), face],
        [ax + size * Math.cos(a), ay + size * Math.sin(a), face], stone);
    }
  }
}

export function gateway(m: Masonry) {
  m.at(150, 910, 0, () => {
    for (const s of sides) {
      const x = s * 13.34;
      m.block(x, 0, 6.56, 8.28, 10.5, 7.21, 0xdfceaf, paint.stone, .61);
      m.block(x, 0, 13.77, 8.28, 10.5, 9.72, 0xf2ce95, paint.plaster);
      m.block(x, 0, 13.16, 8.83, 11.04, .72, ivory);
      m.block(x, 0, 7.01, 8.85, 11.13, 1.27, 0xcbb599, paint.stone);
      for (const sign of sides) {
        const edge = sign * 5.25;
        for (let j = 0; j < 8; j++) {
          m.block(s * 9.81, edge, 7.08 + j * .75, .91 + (j % 2) * .27, .69, .72, 0xe1ceaa);
        }
        m.wall(x, edge + sign * .12, 16.25, 3.91, 5.7, white, paint.nave);
        m.block(x, edge, 15.91, 4.21, 1.26, .46, ivory);
      }
      if (s === 1) {
        m.block(x + 2, 0, 22.67, 6.99, 10.94, .87, 0xdeccac, paint.stone);
        for (const sign of sides) for (let j = 0; j < 3; j++) {
          m.block(x + 3.92 + j * .36, 4.65 * sign, 21.03 + j * .51, .92, .8, 1.17, ashlar);
        }
        m.block(x + 2, 0, 23.3, 6.8, 10.81, 4.36, 0xffe6bb, paint.plaster);
        m.block(x + 2, 0, 27.46, 7.42, 11.19, .47, ivory);
        m.roof(x + 2, 0, 27.92, 8, 11.8, 6.1, 3.76, 0xad513b);
        for (const sign of sides) for (const j of sides) {
          m.block(x + 2 + j * 1.65, sign * 5.42, 24.7, .68, .18, 1.62, 0x4c403b);
        }
      }
    }
    // The 18.4 m reveal is passable all the way through. The road and either
    // shoulder remain continuous under the shaded vault.
    arch(m, 9.2, 6.26, 13.77, 23.49, 10.5, 23);
    m.block(-2.87, 0, 23.47, 30.08, 11.25, .48, ivory);
    m.roof(-2.87, 0, 23.95, 30.91, 12.06, 5.82, 5.52, 0xc5593a);
    m.block(-2.87, 0, 29.59, 20.25, .48, .43, 0xd7815a);
    for (const s of sides) {
      m.wall(0, s * 5.72, 20.74, 3.59, 2.86, white, paint.arms);
      m.block(0, s * 5.24, 20.62, 4.04, .76, .24, ivory);
      m.block(0, s * 5.24, 23.41, 4.13, .86, .34, ivory);
      for (const j of sides) {
        m.block(j * 1.88, s * 5.42, 20.73, .24, .69, 2.78, ivory);
        m.wall(j * 5.17, s * 5.27, 21.73, 6.25, .81, white, paint.band);
        m.block(j * 7.41, s * 5.31, 19.56, .42, .24, 1.36, 0x6a4833);
      }
      for (let i = -5; i < 5; i++) {
        if (Math.abs(i) < 1.1) continue;
        m.block(i * 2.13, s * 5.45, 22.87, .61, .8, .83, 0xf4e4cc);
      }
    }
    m.turn(-17.05, 2.94, 6.78, [[0, 3.66], [9, 3.2], [16.26, 3.2]], 0xcbbfae, 12, paint.stone);
    m.turn(-17.05, 2.94, 23.04, [[0, 3.47], [.66, 3.52], [.76, 3.18]], ivory, 12);
    m.turn(-17.05, 2.94, 23.8, [[0, 3.71], [7.03, 0]], slate, 12, paint.roof);
    m.turn(-17.05, 2.94, 30.65, [[0, .2], [1.14, 0]], gold, 6);
  });
}

// A smaller, broken hilltop watch with two fragments of curtain wall. The
// castle in the next reach remains considerably longer and higher.
export function highWatch(m: Masonry) {
  const rand = seeded(441);
  const rocks = new Stone('gneiss');
  // The same banded rock as the stronghold, now eroded down the western face.
  for (let i = 0; i < 27; i++) {
    const a = i * TAU / 27, r = 10 + rand() * 15;
    const x = 331 + r * Math.cos(a), u = 1080 + r * Math.sin(a) * 1.28;
    const h = surface(x, -u);
    crag(rocks, rand, x, u, h - 11, 12 + rand() * 5, 3.8 + rand() * 4, 4.7 + rand() * 5,
      i % 2 ? 0xa99984 : 0xcbb597, .47);
  }
  m.at(331, 1080, -.37, () => {
    m.block(4, 2, 79, 8, 9, 15.6, ashlar, paint.stone);
    m.block(4, 5.64, 94.58, 8, 1.79, 5.14, 0xd7c9a9, paint.stone);
    m.block(.92, 1.28, 94.58, 1.89, 7.44, 3.27, ashlar, paint.stone);
    for (let i = 0; i < 3; i++) {
      m.block(.62 + i * 2.98, 5.64, 99.69, 1.24, 1.79, .8 + rand() * 2.6, 0xd7c9a9, paint.stone);
      m.block(-.15, -.31 + i * 2.16, 90.67, .24, .68, 2.42, 0x53463b);
    }
    m.at(-6, -1, WEST, () => {
      arch(m, 2.1, 2.27, 83.18, 87.6, 1.54, 9);
      for (const side of sides) m.block(side * 5.31, 0, 79, 6.42, 1.54, side > 0 ? 9.89 : 8.74, ashlar, paint.stone);
    });
    m.block(1, -8.67, 79, 14.61, 1.78, 6.14, 0xcbb495, paint.stone);
    m.turn(-7, 7, 79, [[0, 3.45], [12, 3.18], [12.4, 2.61]], 0xcdbca3, 10, paint.stone);
    m.turn(-7, 7, 91.4, [[0, 2.61], [-4, 2.61], [-4, 0]], 0x665950, 10, paint.stone);
    for (let i = 0; i < 8; i++) m.at(-7, 7, i * TAU / 10, () => {
      m.block(0, -2.91, 91.26, 1.82, .72, .42 + rand() * 1.74, 0xd2bc9e, paint.stone);
    });
  });
  return rocks;
}
