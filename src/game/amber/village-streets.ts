import * as T from 'three';
import { seeded } from './geography';
import { Masonry, PLINTH, TAU, WEST, clay, gold, ivory, paint, slate, white, windowBay } from './village-masonry';

const both = [-1, 1];
const plaster = [0xffe6b4, 0xedb791, 0xfff4d9, 0xe39782, 0xf9c362, 0xe7b6ac, 0xe1dcba, 0xf5cc8b];
const roofs = [0xf08754, 0xe47c53, 0xe06f48, 0xa35745, 0xbd6746, 0xe58258, 0xba6a55];
const lintel = 0xffedcc, walnut = 0x7d503a, iron = 0x34493f, green = 0x587d38;

// Coordinates, street frontage, depth, storeys, owner's paint, roof, orientation.
// The winding alleys have distinct doorways, garden gaps and stepped cornices.
type Parcel = [number, number, number, number, number, number, 'hip' | 'gable' | 'cross' | 'inn' | 'wood', number];
const parcels: Parcel[] = [
  // Toll house, customs yard and carriage lane.
  [135, 874, 13, 9, 2, 0, 'wood', 86], [133, 892, 16, 11, 3, 5, 'hip', 93],
  [170, 878, 19, 12, 3, 4, 'hip', -84], [169, 896, 11, 12, 2, 2, 'cross', -91],
  [185, 870, 12, 11, 2, 1, 'cross', -84], [187, 891, 20, 13, 2, 6, 'wood', -93],
  [192, 909, 21, 12, 3, 0, 'gable', 6], [213, 914, 14, 11, 2, 5, 'hip', -3],
  [212, 889, 13, 10, 2, 2, 'wood', 83], [226, 894, 11, 11, 2, 3, 'cross', -12],
  [229, 918, 15, 11, 3, 7, 'gable', -92], [182, 923, 11, 9, 2, 1, 'cross', -7],
  [167, 923, 10, 10, 2, 6, 'hip', -83], [132, 928, 14, 10, 2, 2, 'wood', 87],
  // The abbey steps face a gap in the waterside houses. The market fans out
  // on either side of the inn, leaving an uninterrupted view of the tower.
  [185, 1012, 23, 12, 3, 7, 'inn', -88], [185, 1031, 11, 11, 3, 5, 'cross', -95],
  [210, 1008, 24, 11, 3, 2, 'hip', -3], [207, 1026, 16, 13, 2, 3, 'gable', 7],
  [229, 1010, 12, 10, 2, 1, 'wood', 176], [230, 1028, 13, 13, 3, 4, 'cross', -84],
  [133, 1038, 13, 10, 2, 0, 'hip', 90], [132, 1054, 14, 12, 3, 6, 'cross', 94],
  [168, 1049, 15, 11, 3, 3, 'gable', -87], [168, 1063, 10, 12, 2, 2, 'cross', -90],
  [169, 1079, 17, 13, 3, 4, 'hip', -94], [132, 1085, 16, 11, 2, 1, 'gable', 85],
  [134, 1101, 12, 9, 2, 5, 'cross', 94],
  // The upper lane turns behind a small court and into the vines.
  [190, 1052, 18, 12, 2, 0, 'wood', 11], [207, 1059, 23, 10, 2, 7, 'hip', -85],
  [225, 1053, 18, 12, 2, 2, 'gable', -11], [225, 1074, 14, 12, 2, 1, 'cross', -82],
  [192, 1083, 14, 13, 3, 6, 'hip', 88], [207, 1093, 12, 11, 2, 2, 'cross', 9],
  [226, 1094, 18, 12, 2, 5, 'wood', 7], [183, 1103, 19, 11, 2, 2, 'gable', -6],
  [170, 1120, 19, 12, 2, 1, 'wood', -81], [168, 1138, 11, 12, 3, 0, 'cross', -88],
  [171, 1157, 17, 11, 2, 6, 'hip', -96], [131, 1133, 13, 9, 2, 2, 'wood', 87],
  [207, 1125, 16, 13, 2, 7, 'gable', 8], [192, 1146, 16, 11, 2, 2, 'hip', -79],
  [223, 1141, 18, 12, 2, 3, 'wood', 18], [208, 1159, 17, 12, 2, 0, 'cross', 4]
];

// A small secondary UV set keeps contact shading still, even in the Low tier.
// Only the paving receives it. Shadow maps handle moving light on the buildings.
export function paving(scene: T.Scene, palette: T.MeshLambertMaterial) {
  const floor = new Masonry();
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
  if (canvas) { canvas.width = 256; canvas.height = 704; }
  const g = canvas?.getContext('2d');
  if (g) {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 704);
    g.scale(2, 2); g.translate(-112, -840);
  }
  function shade(x: number, u: number, w: number, d: number, angle = 0) {
    if (!g) return;
    g.save();
    g.translate(x, u); g.rotate(angle);
    g.fillStyle = '#302525';
    g.shadowColor = '#101020'; g.shadowBlur = 7;
    g.fillRect(-w / 2, -d / 2, w, d);
    g.restore();
  }
  for (const [x, u, w, d, , , , a] of parcels) shade(x, u, w, d, a * Math.PI / 180);
  shade(199, 961, 66, 60); shade(163, 964, 5, 11);
  shade(166, 1022, 5, 5); shade(133.5, 910, 10, 11); shade(166, 910, 10, 11);
  const surface = palette.clone();
  if (canvas) {
    const ao = new T.CanvasTexture(canvas);
    ao.channel = 1; ao.flipY = false;
    surface.aoMap = ao; surface.aoMapIntensity = .98;
  }
  for (let u = 862; u < 1175; u += 8) {
    const margin = (s: number) => 7.59 + Math.max(0, 886 - s, s - 1150) * .19;
    for (const s of both) for (let i = 0; i < (s > 0 ? 8 : 2); i++) {
      const col = i <= 1 ? 0xf3e7d5 : 0xe7d6b7;
      const edge = (v: number, j: number) => s > 0 ? (j ? 158 + 10 * j : 150 + margin(v))
        : (j ? 142 - 12 * j : 150 - margin(v));
      floor.quad([edge(u, i), PLINTH, u], [edge(u, i + 1), PLINTH, u],
        [edge(u + 8, i + 1), PLINTH, u + 8], [edge(u + 8, i), PLINTH, u + 8], col, paint.paving);
    }
  }
  floor.mesh(scene, 'market paving', surface, 770, false, true);
  return shade;
}

// Low-relief boxes sit just above the painted shutters. The small repeated
// flowers remain legible as a band of colour when seen from the river.
function geraniums(m: Masonry, x: number, u: number, y: number, w: number, red: number) {
  m.block(x, u, y, w, .46, .22, walnut);
  m.block(x, u, y + .17, w + .1, .53, .2, green, paint.foliage);
  for (let i = 0; i < 4; i++) {
    m.turn(x + (i - 1.5) * w / 4, u - .13, y + .22, [[0, .13], [.16, .22], [.31 + .07 * (i % 2), 0]],
      i === 2 ? 0xff8a66 : red, 4);
  }
}

function balcony(m: Masonry, y: number, d: number, width: number) {
  m.block(0, d - .56, y - .29, width, 1.43, .28, walnut, paint.boards);
  m.block(0, d - 1.21, y + .84, width, .15, .16, walnut);
  for (const s of both) m.block(s * (width - .12) / 2, d - .62, y, .13, 1.26, .97, walnut);
  const count = Math.ceil(width / .45);
  for (let j = 0; j < count; j++) m.block(((j + .5) / count - .5) * width, d - 1.2, y, .21, .1, .87, walnut);
  for (let j = -1; j <= 1; j++) geraniums(m, j * width * .32, d - 1.36, y + .61, width * .27, 0xe73c3d);
}

export function houses(m: Masonry, close: Masonry, road: boolean) {
  const rand = seeded(17492);
  for (const [x, u, w, d, levels, colour, shape, deg] of parcels) {
    const a = deg * Math.PI / 180;
    const floorH = 3.42 + rand() * .52, height = floorH * levels;
    const ledge = PLINTH + height, wall = plaster[colour];
    const tiles = roofs[Math.floor(rand() * roofs.length)];
    const rise = d * (.32 + .2 * rand()), inn = shape === 'inn';
    const hip = shape === 'hip' || inn ? Math.min(w * .39, d * .41) : shape === 'cross' ? 1.24 : 0;
    const bays = Math.max(3, Math.round(w / 3.48));
    const near = x < 179 || inn;
    m.at(x, u, a, () => {
      for (let face = 0; face < 4; face++) m.at(0, 0, face * Math.PI / 2, () => {
        const span = face % 2 ? d : w, offset = -.5 * (face % 2 ? w : d);
        const count = face % 2 ? Math.max(2, Math.round(span / 3.35)) : bays;
        const door = face ? -1 : inn ? 1 : Math.floor(rand() * count);
        for (let j = 0; j < levels; j++) {
          const y = PLINTH + j * floorH;
          for (let i = 0; i < count; i++) {
            const style = !j && i === door ? 2 : j && (i + colour + j) % 3 ? 1 : i % 2 ? 3 : 0;
            const tile = shape === 'wood' && j === levels - 1 ? paint.timber : windowBay(colour, style);
            m.wall(span * ((i + .5) / count - .5), offset, y, span / count, floorH, white, tile,
              j ? .98 : .55, j === levels - 1 ? .71 : 1);
          }
        }
        m.block(-span / 2, offset, PLINTH, .38, .44, height, lintel);
      });
      // Stone cellar course, projecting eaves and occasionally a horizontal string course.
      m.block(0, 0, PLINTH - .37, w + .13, d + .13, .57, 0xd7c9ae, paint.stone);
      m.block(0, 0, ledge - .27, w + .46, d + .46, .37, lintel);
      if (levels > 2) m.block(0, 0, PLINTH + floorH - .13, w + .23, d + .23, .24, ivory);
      if (shape === 'cross') {
        m.at(0, 0, Math.PI / 2, () => m.roof(0, 0, ledge + .1, d + .96, w + .94, Math.min(7.7, w * .48), 0, tiles, wall));
        m.wall(0, -d * .5 - .51, ledge + .29, 2.85, 2.15, white, windowBay(colour, 3));
      } else {
        m.roof(0, 0, ledge + .1, w + 1, d + 1, rise, hip, tiles, wall);
        if (w >= 14) for (const s of both) {
          m.block(s * w * .18, -d * .34, ledge + rise * .29, 1.82, d * .26, 1.46, white, windowBay(colour, 3));
          m.roof(s * w * .18, -d * .34, ledge + rise * .29 + 1.46, 2.12, d * .31, 1.09, .83, slate);
        }
      }
      const cx = shape === 'cross' ? 0 : (rand() - .5) * w * .51;
      const chimney = shape === 'cross' ? Math.min(7.7, w * .48) : rise;
      m.block(cx, .56, ledge + chimney - 2.54, 1.19, 1.08, 4.27, lintel, paint.plaster);
      m.block(cx, .56, ledge + chimney + 1.69, 1.39, 1.25, .28, 0x8c6854);
    });
    if (near) close.at(x, u, a, () => {
      const front = -d / 2;
      if (shape === 'wood' || inn || colour === 4) balcony(close, PLINTH + floorH, front, Math.min(w * .77, 9.9));
      else if (road) for (let j = 0; j < bays; j++) {
        geraniums(close, w * ((j + .5) / bays - .5), front - .18, PLINTH + floorH * 1.14, 1.71, 0xca2f30);
      }
      if (!inn) return;
      close.wall(0, front - .33, ledge - 3.19, 10.1, 2.55, white, paint.inn);
      close.block(0, front - .19, ledge - 3.27, 10.3, .25, 2.72, walnut);
      // The golden wheel also hangs perpendicularly from the corner.
      close.block(-9.45, front - 1.57, PLINTH + 6.43, .13, 3.26, .16, iron);
      close.block(-9.45, front - 2.26, PLINTH + 5.57, .15, .17, .88, iron);
      close.at(-9.45, front - 2.26, Math.PI / 2, () => {
        close.disc(0, 0, PLINTH + 4.68, 1.04, white, paint.wheel);
      });
      for (let i = 0; i < 23; i++) {
        const x0 = i * .88 - 10.12, end = x0 + .88;
        const tone = i % 2 ? ivory : 0xb84439;
        close.quad([x0, 9.86, front - 2.7], [end, 9.86, front - 2.7], [end, 10.47, front], [x0, 10.47, front], tone);
        close.wall(x0 + .44, front - 2.7, 9.58, .88, .3, tone);
      }
    });
  }
}

export function fountain(m: Masonry, close: Masonry) {
  const bronze = 0x497e71, sandstone = 0xe6c6a4;
  m.at(166, 1022, 0, () => {
    m.turn(0, 0, PLINTH, [[0, 3.42], [.19, 3.42], [.23, 3.14], [.41, 3.14], [.44, 2.65],
      [1.32, 2.79], [1.44, 2.92], [1.59, 2.92], [1.61, 2.54], [1.35, 2.54]], sandstone, 12, paint.plaster);
    m.turn(0, 0, 8.37, [[0, 2.6], [0, .03]], 0x4caab0, 12);
    m.turn(0, 0, 8.29, [[0, .86], [.36, .86], [.65, .49], [1.38, .42], [1.52, .6], [1.78, 1.49],
      [1.99, 1.64], [2.12, 1.64], [2.12, .43], [2.76, .27], [3.11, .33], [3.62, .92], [3.71, .98], [3.75, .04]], bronze, 14);
    m.turn(0, 0, 12, [[0, .28], [.25, .43], [.58, .31], [.74, 0]], gold, 10);
    for (let i = 0; i < 8; i++) m.at(0, 0, TAU * i / 8, () => {
      m.quad([-.06, 8.3, -1.87], [.06, 8.3, -1.87], [.054, 10.37, -1.61], [-.054, 10.37, -1.61], 0xbce9eb);
      m.quad([-.05, 10.35, -1.16], [.05, 10.35, -1.16], [.04, 12.02, -.91], [-.04, 12.02, -.91], 0xc6f3f5);
    });
  });
  // Cafe chairs, tables and umbrella gores. No props intrude into the race lanes.
  for (const [x, u, col] of [[173, 1004, 0xcc5643], [171, 1011, 0x417469], [174, 1019, 0xc96642], [173, 1027, 0xde9948]]) {
    close.at(x, u, .27 * u, () => {
      close.turn(0, 0, PLINTH, [[0, .54], [.22, .15], [1.12, .12], [1.12, 1.07], [1.25, 1.07], [1.25, .06], [3.81, .06]], walnut, 8);
      for (let i = 0; i < 12; i++) {
        const a = TAU * i / 12, b = TAU * (i + 1) / 12;
        const h = PLINTH + 3.12;
        close.quad([2.63 * Math.sin(a), h, -2.63 * Math.cos(a)], [2.63 * Math.sin(b), h, -2.63 * Math.cos(b)],
          [0, h + .72, 0], [0, h + .72, 0], i % 2 ? ivory : col);
      }
      for (let j = 0; j < 3; j++) close.at(0, 0, j * TAU / 3, () => {
        close.block(0, -1.41, PLINTH + .58, .66, .64, .12, walnut);
        close.block(0, -1.72, PLINTH + .63, .67, .1, .72, 0xa3653c, paint.boards);
        for (const s of both) close.block(.24 * s, -1.4, PLINTH, .09, .42, .61, iron);
      });
    });
  }
}
