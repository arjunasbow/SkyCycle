import * as T from 'three';
import { Workshop, tau, sin, cos, type Point } from './craft';

export const bay = 28.2,
  floor = -7;
export const spans = [15, 11, 14, 30, 21],
  heights = [9, 8, 11, 29, 13];
const tiles = [2, 3, 0, 1, 7];

export function pillar(w: Workshop, x: number, z: number, h: number, r: number, ch: number, n: number) {
  const shaft = [6, 6, 4, 7, 7][ch];
  w.turn(
    x,
    0,
    z,
    [
      [floor, 1.9 * r, 0],
      [floor + 0.55, 1.9 * r, 5],
      [floor + 1.6, 1.45 * r, tiles[ch]],
      [floor + 1.95, 1.55 * r, 5],
      [floor + 2.35, r, 5],
      [h - 2.8, 0.78 * r, shaft],
      [h - 2.5, 1.14 * r, 5],
      [h - 1.6, 1.46 * r, tiles[ch]],
      [h - 0.7, 1.83 * r, 5],
      [h, 1.86 * r, tiles[ch]],
      [h + 0.18, 1.92 * r, 5],
    ],
    n
  );
}

export function dome(w: Workshop, x: number, y: number, z: number, r: number, tile: number, small = false) {
  w.turn(
    x,
    y,
    z,
    [
      [0, r, 0],
      [r * 0.24, r, 2],
      [r * 0.31, r * 1.1, 5],
      [r * 0.45, r, 5],
    ],
    24
  );
  for (let i = 0; i < 16; i++) {
    w.patch(
      tile,
      small ? 2 : 4,
      small ? 4 : 8,
      0xffffff,
      (u, v) => {
        const a = ((u + i) * tau) / 16,
          b = v * Math.PI * 0.61,
          s = r * (sin(b) ** 1.5 + 0.035 * sin(u * Math.PI));
        return [x + s * cos(a), y + r * (0.45 + 1.36 * (1 - v)), z + s * sin(a)];
      },
      (u, v) => 0.6 + 0.54 * sin(u * Math.PI) + 0.23 * cos(i * 0.39) + 0.28 * (1 - v)
    );
  }
  w.turn(
    x,
    y,
    z,
    [
      [r * 1.72, 0.16 * r, 0],
      [1.84 * r, 0.23 * r, 5],
      [2 * r, 0.07 * r, 5],
      [2.12 * r, 0.14 * r, 13],
      [2.52 * r, 0, 5],
    ],
    12
  );
}

export function entrance() {
  const w = new Workshop();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (24 + 31 * i),
        z = -i * 18;
      pillar(w, x, z, 36 - i * 6, 4.2, 1, 16);
      dome(w, x, 36 - i * 6, z, 7, 0);
      w.arch(x + s * 15, 14, z - 10, 15, 19, 4, 2);
      w.patch(0, 4, 3, 0x6974b1, (u, v) => [x + s * u * 32, 34 - i * 6 - v * (41 - i * 6), z - 14]);
      if (i === 2) pillar(w, x + s * 30, z - 10, 14, 2, 1, 10);
      w.patch(8, 2, 2, 0xffffff, (u, v) => [x + s * u * 30, 32 - v * 40, z - 13]);
    }
  }
  w.arch(0, 6, 0, 18, 26, 8, 2, false, 12, 72);
  w.arch(0, 6, -6, 16, 24, 4, 5);
  w.patch(0, 6, 1, 0xeee3d2, (u, v) => [(u - 0.5) * 53, 41 - 8 * v, -16]);
  dome(w, 0, 38, -24, 31, 0);
  w.reflect(floor);
  return w.finish();
}

// Side galleries and transverse arches have separate rhythms.
export function arcade(ch: number, compact: boolean, gate: boolean) {
  const w = new Workshop(),
    x = spans[ch],
    h = heights[ch],
    tile = tiles[ch];
  const n = compact ? 10 : 16;
  if (gate) {
    w.arch(0, h, 0, x, ch === 3 ? 39 : x * 1.13, ch === 3 ? 4 : 2.6, tile, false, ch === 1 ? 10 : 0, ch === 1 ? 64 : 32);
    if (ch === 1 || ch === 2) w.arch(0, h - 0.6, -2, x - 0.72, x * 1.13, 1.65, 5);
    if (ch === 4) for (let j = 1; j <= 3; j++) w.arch(0, h + j * 3, -j * 4, x + j * 4, 25 + j * 5, 2, j % 2 ? 5 : 1);
    for (const s of [-1, 1]) pillar(w, s * x, 0, h, ch === 3 ? 2.45 : 1.12, ch, n);
    if (ch < 4) w.reflect(floor);
    return w.finish();
  }
  for (const s of [-1, 1]) {
    if (ch === 0) {
      pillar(w, s * 29, 0, 5, 0.7, ch, 8);
      w.patch(2, 2, 1, 0x979eeb, (u, v) => [s * (19 + v * 21), floor + 0.36, -bay * u]);
      w.patch(5, 1, 1, 0xffcb76, (u, v) => [s * 19, floor + 0.37 - 0.53 * v, -bay * u]);
      w.patch(5, 1, 1, 0xffcb76, (u, v) => [s * (19 + v * 0.45), floor + 0.38, -bay * u]);
      w.arch(s * 29, 5, -bay / 2, bay / 2, 11, 1.35, tile, true, 0, 16);
      continue;
    }
    const xx = s * x;
    if (ch !== 4) w.arch(xx, h, -bay / 2, bay / 2, ch === 3 ? 20 : 12, 2.4, tile, true);
    if (ch === 1 || ch === 2) {
      for (let j = 1; j <= (compact ? 1 : 2); j++) {
        const wall = s * (x + j * 12);
        pillar(w, wall, 0, h, 0.8, ch, 8);
        w.arch(wall, h, -bay / 2, bay / 2, 12, 2.1, j === 1 ? 5 : tile, true, 0, 16);
      }
      // Two superposed galleries behind pierced gilt screens.
      for (let j = 0; j < 4; j++) {
        w.patch(
          ch === 1 ? 3 : 8,
          2,
          3,
          0xffefbf,
          (u, v) => [s * (x + (ch === 1 ? 17 : 5)), h + 9 - v * (h + 16), (-bay * (u + j)) / 4],
          (u, v) => 0.24 + sin(v * Math.PI) * 0.52
        );
        w.patch(tile, 1, 2, 0x927ead, (u, v) => [s * (x + 38), 20 - 27 * v, (-bay * (u + j)) / 4]);
        if (ch === 1) {
          const X = s * (x + 5),
            Z = (-bay * j) / 4;
          pillar(w, X, Z, 4, 0.48, ch, 8);
          w.arch(X, 4, Z - bay / 8, bay / 8, 5, 0.95, 5, true, 0, 16);
          w.patch(3, 2, 3, 0xdfd7ff, (u, v) => [X, 17 - 10 * v, Z - (bay * u) / 4]);
        } else {
          for (let k = 0; k < 4; k++)
            w.patch(8, 1, 1, 0xffdd85, (u, v) => [s * (x + 4.8), 18 - (v + k) * 6.25, (-bay * (u + j)) / 4]);
        }
      }
    }
    if (ch === 3) {
      for (let j = 0; j < 3; j++) pillar(w, xx + s * (j - 1) * 2, -3, h + 6, 1.15, ch, 10);
      w.patch(
        1,
        3,
        5,
        0xa18cae,
        (u, v) => [s * 35, 52 - v * 60, -bay * u],
        (u, v) => 0.32 + 0.25 * sin(v * 15)
      );
    }
    if (ch === 4) {
      // The second flight of steps runs upside down.
      for (let j = 0; j < 34; j++) {
        const step = (u: number, v: number, drop: number): Point => {
          const a = (j + u) * 0.052,
            r = 28 + v * 6;
          return [s * (42 - r * cos(a)), s * (j * 0.78 - 7 - drop), -r * sin(a)];
        };
        w.patch(5, 1, 1, 0xddb383, (u, v) => step(u, v, 0));
        w.patch(7, 1, 1, 0xd3c6ff, (u, v) => step(0, u, v * 1.5));
        w.patch(1, 1, 1, 0xc0adff, (u, v) => step(u, 0, v * 2));
      }
      w.turn(
        s * 40,
        17 * s,
        -30,
        [
          [0, 6, 0],
          [0.54, 8.3, 5],
          [1.3, 8.3, 0],
          [1.6, 0.02, 5],
        ],
        12
      );
      for (let j = 0; j < 5; j++) {
        const a = j * 0.33,
          X = s * (45 + 38 * sin(a)),
          Y = j * 6 - 7,
          Z = -48 * (1 - cos(a));
        w.arch(X, Y, Z, 7, 11, 1.3, 1, false, 0, 16);
        pillar(w, X - s * 7, Z, Y + 8, 0.83, 4, 8);
      }
    }
  }
  if (ch === 1 || ch === 2 || ch === 3) {
    for (let j = 0; j < 8; j++)
      w.patch(
        tile,
        5,
        3,
        0xffffff,
        (u, v) => {
          const a = ((u + j) * Math.PI) / 8;
          return [(x + 3) * cos(a), h + (ch === 3 ? 45 : x + 6) * sin(a), -bay * v];
        },
        (u, v) => 0.21 + 0.4 * sin(v * Math.PI) + 0.26 * sin(u * Math.PI)
      );
    if (ch === 1)
      for (const s of [-1, 1])
        for (let row = 0; row < 3; row++)
          for (let i = 0; i < 6; i++) {
            const y = h + 7 + row * 3;
            w.turn(
              s * (x - 2.4 * row),
              y,
              (-(i + 0.5) * bay) / 6,
              [
                [-4 - (i % 2), 0, 0],
                [-1.4, 1.5, 3],
                [-1.2, 1.65, 5],
                [1, 2.5, 3],
                [4, 2.8, 2],
              ],
              6
            );
          }
  }
  if (ch === 0) w.reflect(floor);
  return w.finish();
}

export function seedPetal(tile: number, compact: boolean) {
  const w = new Workshop();
  w.patch(
    tile,
    compact ? 4 : 6,
    compact ? 7 : 9,
    0xffffff,
    (u, v) => {
      const t = 1 - v,
        b = 2 * u - 1;
      return [b * 0.36 * sin(t * Math.PI) ** 0.64, t, 0.32 * sin(t * Math.PI) * (1 - b * b) + 0.16 * t * t];
    },
    (u, v) => 0.74 + 0.44 * sin(u * Math.PI) + 0.29 * v
  );
  return w.finish();
}

export function radialGlass(
  map: T.Texture,
  inner: number,
  outer: number,
  cut: number,
  edge: number,
  depth: number,
  n: number
) {
  const p: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    col: number[] = [];
  for (let j = 0; j <= 5; j++)
    for (let i = 0; i <= n; i++) {
      const a = (tau * i) / n,
        t = j / 5,
        r = inner + t * (outer - inner),
        f = cut + t * (edge - cut);
      const relief = sin(a * 16) * sin(t * Math.PI);
      p.push(r * cos(a), r * sin(a), depth * (relief * 0.34 + sin(t * Math.PI) + t * 0.5));
      uv.push(0.5 + 0.5 * f * cos(a), 0.5 + 0.5 * f * sin(a));
      const b = 1.14 + 0.24 * relief + 0.31 * sin(t * Math.PI);
      col.push(b, b, b);
      const k = j * (n + 1) + i;
      if (j < 5 && i < n) idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ map, vertexColors: true, side: T.DoubleSide, alphaTest: 0.32, toneMapped: false })
  );
}
