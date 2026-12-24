import type * as T from 'three';
import type { Quality } from '../world';
import { RAIL, ground, seeded } from './geography';
import { Stone, crag, mineralMaps, sides, vault, type Point } from './fortress-stone';
import { brook } from './railway-brook';

const west = 60, east = 471, pitch = 58;
const { x: crossing, u, deck } = RAIL;
const granite = 0xd7c3ac, cap = 0xffe8cb, iron = 0x384043;

/** Time can be supplied by the local encounter clock in either ride. */
export function trainPosition(time: number) {
  const phase = ((time - 105 + 27.5) % 55 + 55) % 55 - 27.5;
  return crossing + 17 * phase;
}

function portals(bridge: Stone, rock: Stone, trim: Stone) {
  const rand = seeded(1810);
  for (const side of sides) {
    const x = side < 0 ? west : east;
    // The survey slopes upward behind each opening. Begin the dark tunnel
    // liner inside the face and bury it in the hillside beyond the track.
    trim.block(x + side * 8, deck - .4, u, 1, 10.1, 10.4, 0x171b1c);
    vault(bridge, x, u, deck + 4.7, 4.6, 4.6, 8, deck + 12, 1.15, granite, cap, 17, true);
    bridge.block(x, deck + 11.9, u, 8.66, 1, 21, cap);
    for (const s of sides) {
      bridge.block(x, deck - 16, u + s * 7.3, 8, 28, 5.4, granite);
      bridge.block(x, deck - 3, u + s * 5.18, 8.33, 7.7, 1.14, cap);
      bridge.block(x - side * 3, deck - 19, u + s * 10, 10, 29, 4, granite, .72, 4.8, 3.2);
      bridge.block(x - side * 3, deck + 10, u + s * 10, 5, .82, 3.6, cap);
      for (let i = 0; i < 10; i++) {
        const offset = 13 + rand() * 22;
        crag(rock, rand, x + side * (rand() * 18 - 9), u + s * offset, 11,
          36 + rand() * 30, 5 + rand() * 9, Math.min(offset - 7, 12), 0xafa590, side * -.26);
      }
    }
    for (let i = -2; i <= 2; i++) {
      crag(rock, rand, x + side * 14, u + i * 6, 43, 26 + rand() * 14, 8, 9.5, 0x9f9b86);
    }
  }
}

// This minor branch is too shallow to mirror the mountains. Its gravel toes
// and the graded ravine use the same cross sections. Lift colour at the shoals.
function millwater(rock: Stone, water: Stone, near: boolean) {
  const rand = seeded(146091);
  const section = (v: number, side: number) => {
    const b = brook(v), q = Math.sin(v * .22 + side);
    const at = (t: number, above: number): Point => [b.x + side * b.half * t, b.y + above, v];
    const x = b.x + side * b.half * 2.2;
    return [
      at(0, 0), at(.49 + q * .09, 0), at(.9, 0),
      at(1.05, .26 + .13 * q), at(1.27, .61 + .22 * q),
      [x, ground(x, -v) - .55, v] as Point,
    ];
  };
  const colours = [0x336d78, 0x528c91, 0x91c9b9, 0xf6e6c8, 0xb4ad85, 0x697543];
  for (const s of sides) {
    let a = section(1612, s);
    for (let v = 1614; v <= 1920; v += 2) {
      const b = section(v, s);
      for (let i = 0; i + 1 < a.length; i++) {
        const k = .96 + .09 * Math.sin(v * .29 + i);
        const c = colours[i], d = colours[i + 1];
        const strip = [a[i], b[i], b[i + 1], a[i + 1]];
        (i < 2 ? water : rock).face(s > 0 ? strip.reverse() : strip, s > 0 ? [d, d, c, c] : [c, c, d, d], k);
      }
      if (near && v > 1630 && rand() < .61) {
        const p = b[2 + Math.floor(rand() * 2)], r = .1 + rand() ** 2 * 1.15;
        const [x, y] = p;
        rock.prism([[x - r, y - .4, v], [x, y - .5, v - r], [x + r, y - .5, v], [x, y - .5, v + r]],
          [[x - .5*r, y + .33*r, v], [x, y + .44*r, v - .71*r],
            [x + .42*r, y + .47*r, v], [x, y + .55*r, v + .57*r]], rand() > .5 ? 0xb3a38b : 0xe7d4be);
      }
      a = b;
    }
  }
  for (let i = 0; i < 13; i++) {
    crag(rock, rand, 319 + rand() * 18, 1913 + rand() * 9, 1, 4 + rand() * 7,
      4 + rand() * 4, 3 + rand() * 6, 0xb9ac9c);
  }
}

function arcade(bridge: Stone, details: Stone) {
  const top = deck - 1.2;
  for (let i = -3; i <= 3; i++) {
    const x = crossing + pitch * i;
    vault(bridge, x, u, 24, 23, 23, 9, top, 1.8, granite, cap, 29);
  }
  for (let i = -3; i <= 4; i++) {
    const x = crossing + (i - .5) * pitch;
    bridge.block(x, -6, u, 16, 29, 13, 0xb9ad96, .52, 12, 9);
    bridge.block(x, 1, u, 17, 7, 14, 0x968971, .62, 15.6, 12.6);
    bridge.block(x, 8, u, 16, 1.15, 13, cap, .75, 15, 12);
    bridge.block(x, 22.8, u, 12, 13.2, 9, granite);
    bridge.block(x, 22.62, u, 12.4, 1.38, 9.94, cap);
    // Relief arches cut right through the spandrels above each pier.
    vault(bridge, x, u, 43, 3.48, 3.48, 9, top, .75, granite, 0xf1dabb, 13);
    for (const s of sides) {
      bridge.block(x + s * 4.74, 36, u, 2.52, top - 36, 9, granite);
      bridge.block(x, 35.5, u + s * 4.51, 7.8, .88, .68, cap);
      bridge.block(x, deck - 1.4, u + s * 4.68, 3, 2.62, 1.56, 0xc8bc9c);
      bridge.block(x, deck + 1.22, u + s * 4.68, 3.45, .35, 1.94, cap);
    }
  }
  bridge.block(265.5, top - .08, u, 417, .99, 10.35, cap);
  details.block(265.5, deck - .35, u, 415, .18, 8.45, 0x60564a);
  for (const s of sides) {
    details.block(265.5, deck - .21, u + s * 1.1, 415, .21, .22, iron);
    bridge.block(265.5, deck - .26, u + s * 4.52, 415, .98, .73, 0xc0ad96);
    bridge.block(265.5, deck + .72, u + s * 4.52, 415, .24, .91, cap);
    for (let i = -3; i <= 3; i++) {
      const centre = crossing + pitch * i;
      for (let j = -2; j <= 2; j++) {
        const x = centre + j * 10;
        bridge.block(x, deck - 2.7, u + s * 4.58, .92, 1.46, 1.05, 0xdacca9, .74, 1.1, 1.6);
      }
    }
  }
}

// A short scarlet regional express. One rigid draw for a straight stretch of
// line. At each end its whole length fits inside the surveyed rock shoulder.
function express(detail: boolean) {
  const train = new Stone('paint');
  const red = 0xdd241d, cream = 0xffe7bb, roof = 0xb9b3a5, blue = 0x233d50;
  for (let i = 0; i < 4; i++) {
    const x = 30 - i * 20;
    const power = i === 0;
    train.block(x, .12, 0, 17.4, .94, 3.3, 0x22262b);
    train.block(x, .88, 0, 19.34, 3.54, 4.18, red, .73);
    train.block(x, 4.41, 0, 19.42, .61, 4.26, roof, .64, 18.96, 3.45);
    train.block(x, 1.14, 0, 19.41, .15, 4.27, cream);
    if (i) train.block(x + 10, 1.24, 0, 1.05, 2.92, 2.51, iron);
    for (const s of sides) {
      train.block(x, 2.15, s * 2.1, 19.28, 1.78, .08, power ? red : cream);
      train.block(x, 2.19, s * 2.17, 19.28, .18, .07, cream);
      for (const t of sides) {
        train.block(x + t * 5.9, .04, s * 1.73, 4.48, .98, .45, iron);
        train.block(x + t * 8.09, 1.32, s * 2.18, 1.7, 2.79, .09, red);
        train.block(x + t * 8.09, 2.58, s * 2.26, 1.23, 1.27, .09, blue);
      }
      for (let k = -3; k <= 3; k++) {
        if (power && k !== 3 && k !== -3) {
          train.block(x + k * 2, 2.68, s * 2.19, 1.62, .68, .14, iron);
          continue;
        }
        const window = x + k * 2;
        train.block(window, 2.52, s * 2.15, 1.64, 1.25, .1, k % 3 ? blue : 0x476475);
        if (detail) train.block(window, 3.54, s * 2.23, 1.63, .18, .06, 0x8ea7b0);
      }
      if (power) {
        train.block(x + 9.67, 2.57, s * .94, .08, 1.35, 1.59, blue);
        train.block(x + 9.71, 1.68, s * 1.48, .14, .54, .58, 0xfff0c0);
      }
    }
    if (power) {
      train.block(x, 5, 0, 14, .58, 2.92, iron);
      for (const s of sides) {
        const a: Point = [x - 3.2, 5.5, s * .76];
        const b: Point = [x + 1.4, 6.7, s * .66];
        const c: Point = [x - 2.4, 7.84, s * .55];
        train.beam(a, b, .115, iron);
        train.beam(b, c, .095, iron);
      }
      train.block(x - 2.4, 7.82, 0, .51, .12, 3.33, iron);
    } else {
      train.block(x, 5, 0, 8.5, .21, 2.28, 0x8e8879);
      if (i === 3) {
        train.block(x - 9.69, 1.03, 0, .29, 3.19, 1.85, iron);
        train.block(x - 9.84, 1.36, 0, .12, 2.49, 1.42, 0x883126);
        train.block(x - 9.91, 2.52, 0, .09, 1.21, 1.16, blue);
        for (const s of sides) train.block(x - 9.72, 1.54, s * 1.64, .19, .35, .37, 0xffad6b);
      }
    }
  }
  return train;
}

export function addRailway(scene: T.Scene, quality: Quality, road: boolean) {
  const bridge = new Stone(), rock = new Stone('gneiss'), trim = new Stone('paint');
  arcade(bridge, trim);
  portals(bridge, rock, trim);
  millwater(rock, trim, !road && quality !== 'low');
  bridge.mesh(scene, quality, 'amber-railway-viaduct');
  rock.mesh(scene, quality, 'amber-railway-portals');
  trim.mesh(scene, quality, 'amber-railway-track');
  const train = express(!road && quality !== 'low').mesh(scene, quality, 'amber-railway-express');
  train.position.set(0, deck, -u);
  const update = (time: number, _reduced: boolean) => {
    const x = trainPosition(time);
    train.visible = x >= west - 46 && x <= east + 46;
    train.position.x = x;
  };
  update(0, false);
  return Object.assign(update, { ready: mineralMaps(scene) });
}
