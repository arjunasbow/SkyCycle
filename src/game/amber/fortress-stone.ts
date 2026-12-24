import * as T from 'three';
import type { Quality } from '../world';

// Survey coordinates throughout the model are [east, elevation, upstream].
// Inverting upstream only on upload lets walls, arches and cliffs share a plan.
export type Point = [number, number, number];
export type Plan = [number, number];
export const sides = [-1, 1];

type Finish = 'ashlar' | 'gneiss' | 'paint';
interface Palette {
  materials: Partial<Record<Finish, T.MeshLambertMaterial>>;
  uploads: Promise<T.Texture>[];
}
const surfaces = new WeakMap<T.Scene, Palette>();

// Original periodic maps from scripts/fortress-minerals.html. Weathering
// runs across many courses. Reuse both textures throughout a single ride.
function mineral(finish: Finish, quality: Quality, cache: Palette) {
  if (finish === 'paint' || typeof document === 'undefined') return null;
  const url = finish === 'ashlar' ? new URL('./fortress-ashlar.webp', import.meta.url)
    : new URL('./fortress-gneiss.webp', import.meta.url);
  let map!: T.Texture;
  cache.uploads.push(new Promise((resolve, reject) => {
    map = new T.TextureLoader().load(url.href, resolve, undefined, reject);
  }));
  map.name = 'Amber • ' + finish;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = quality === 'high' ? 4 : 2;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function mineralMaps(scene: T.Scene) {
  return Promise.all(surfaces.get(scene)?.uploads ?? []);
}

/** One opaque draw per finish, district and distance range. */
export class Stone {
  private positions: number[] = [];
  private colours: number[] = [];
  private indices: number[] = [];
  private uv: number[] = [];
  private colour = new T.Color();
  constructor(private readonly finish: Finish = 'ashlar') {}

  face(points: Point[], tint: number | number[], light: number | number[] = 1) {
    const start = this.positions.length / 3;
    if (typeof tint === 'number') this.colour.setHex(tint);
    const [a, b, c] = points;
    const ex = b[0] - a[0], ey = b[1] - a[1], eu = b[2] - a[2];
    const fx = c[0] - a[0], fy = c[1] - a[1], fu = c[2] - a[2];
    const nx = ey * fu - eu * fy, ny = eu * fx - ex * fu, nu = ex * fy - ey * fx;
    const flat = ny * ny > nx * nx + nu * nu, east = Math.abs(nx) > Math.abs(nu);
    const scale = this.finish === 'ashlar' ? 1 / 24 : 1 / 33;
    for (let i = 0; i < points.length; i++) {
      const [x, y, u] = points[i];
      this.positions.push(x, y, -u);
      if (typeof tint !== 'number') this.colour.setHex(tint[i]);
      const k = typeof light === 'number' ? light : light[i];
      this.colours.push(this.colour.r * k, this.colour.g * k, this.colour.b * k);
      if (this.finish !== 'paint') this.uv.push((east && !flat ? u : x) * scale, (flat ? u : y) * scale);
      if (i > 1) this.indices.push(start, start + i - 1, start + i);
    }
  }

  // Bottom elevation, then width, height and length. Quieter, darker footings.
  block(x: number, y: number, u: number, w: number, h: number, l: number,
        tint: number, foot = .83, topW = w, topL = l) {
    const ring = (a: number, b: number, v: number): Point[] => [
      [x - a, v, u - b], [x + a, v, u - b], [x + a, v, u + b], [x - a, v, u + b],
    ];
    this.prism(ring(w / 2, l / 2, y), ring(topW / 2, topL / 2, y + h), tint, foot);
  }

  prism(base: Point[], top: Point[], tint: number, foot = .85) {
    for (let i = 0; i < base.length; i++) {
      const j = (i + 1) % base.length;
      this.face([base[i], base[j], top[j], top[i]], tint, [foot, foot, 1, 1]);
    }
    this.face(top, tint);
    this.face(base.slice().reverse(), tint, foot * .75);
  }

  beam(a: Point, b: Point, radius: number, tint: number, tip = radius) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const e = new T.Vector3(Math.abs(d.y) < .99 ? 0 : 1, Math.abs(d.y) < .99 ? 1 : 0, 0)
      .cross(d).normalize();
    const f = new T.Vector3().crossVectors(d, e);
    const section = ([x, y, u]: Point, size: number): Point[] =>
      [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [
        x + size * (i * e.x + j * f.x), y + size * (i * e.y + j * f.y), u + size * (i * e.z + j * f.z),
      ]);
    this.prism(section(a, radius), section(b, tip), tint);
  }

  mesh(scene: T.Scene, quality: Quality, name: string, range?: number, parent: T.Object3D = scene) {
    const cache: Palette = surfaces.get(scene) ?? { materials: {}, uploads: [] };
    surfaces.set(scene, cache);
    const material = cache.materials[this.finish] ??= new T.MeshLambertMaterial({
      vertexColors: true, side: T.DoubleSide, map: mineral(this.finish, quality, cache),
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3));
    if (this.uv.length) geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    if (range) mesh.userData.amberRange = range;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}

// Full-depth barrel vault. The springing, soffit and both rims share the same
// boundary. The end piers are separate so adjacent arches can share a footing.
export function vault(stone: Stone, x: number, u: number, spring: number,
    radius: number, rise: number, depth: number, deck: number, width: number,
    wall: number, rim: number, count: number, cross = false) {
  const point = (dx: number, y: number, du: number): Point =>
    cross ? [x + du, y, u + dx] : [x + dx, y, u + du];
  const arc = (i: number, side: number, r = 0, extra = 0) => {
    const angle = Math.PI * i / count;
    return point(Math.cos(angle) * (radius + r), spring + Math.sin(angle) * (rise + r), side * (depth / 2 + extra));
  };
  for (let i = 0; i < count; i++) {
    const key = i === (count - 1) / 2;
    const project = width * (key ? .28 : .13);
    const outer = width * (key ? 1.31 : 1);
    const soffit = [arc(i, -1), arc(i + 1, -1), arc(i + 1, 1), arc(i, 1)];
    stone.face(cross ? soffit.reverse() : soffit, wall, .62);
    for (const s of sides) {
      const a = arc(i, s), b = arc(i + 1, s);
      const high = ([x, , u]: Point): Point => [x, deck, u];
      // Consistent outward normals matter for the bias of the shadow map,
      // including when the same opening is turned ninety degrees.
      const outward = (face: Point[]) => s * (cross ? -1 : 1) < 0 ? face.reverse() : face;
      stone.face(outward([a, b, high(b), high(a)]), wall);
      const low0 = arc(i, s, 0, project), low1 = arc(i + 1, s, 0, project);
      const top0 = arc(i, s, outer, project), top1 = arc(i + 1, s, outer, project);
      stone.face(outward([low0, low1, top1, top0]), rim, key ? 1.35 : .84 + (i * 11 % 7) * .043);
      stone.face(outward([low1, low0, a, b]), rim, .72);
      stone.face(outward([top0, top1, arc(i + 1, s, outer), arc(i, s, outer)]), rim);
      if (key) for (const k of [i, i + 1]) {
        stone.face([arc(k, s), arc(k, s, 0, project), arc(k, s, outer, project), arc(k, s, outer)], rim);
      }
    }
  }
}

// A split spur. Each layer has the same geological tilt but a different amount
// of overhang and iron staining, with the darkest value below the overhang.
export function crag(stone: Stone, rand: () => number, x: number, u: number,
    base: number, height: number, rx: number, ru: number, tint: number, shear = .3) {
  const count = 6 + Math.floor(rand() * 3), phase = rand();
  const outline = Array.from({ length: count }, (_, i) => {
    const angle = (i + rand() * .32) * 2 * Math.PI / count + phase;
    return [Math.sin(angle) * (.8 + .32 * rand()), Math.cos(angle) * (.78 + .34 * rand())];
  }).reverse();
  const a = .55 + rand() * .23;
  const levels = [[0, 1.31, .49], [a, 1.02, .87], [a + .04, .91, .55], [.93, .95, .96], [1, .77, 1]];
  let last: Point[] = [];
  for (let j = 0; j < levels.length; j++) {
    const [t, s, light] = levels[j];
    const ring: Point[] = outline.map(([i, k]) => [
      x + rx * (i * s + shear * (t - 1) + rand() * .07),
      base + height * t + (k * .22 + i * .12 + rand() * .16) * Math.min(height * .24, rx, ru),
      u + ru * (k * s - (t - 1) * .28 + rand() * .08),
    ]);
    if (j) for (let i = 0; i < count; i++) {
      const k = (i + 1) % count;
      const low = levels[j - 1][2], value = light * (.89 + rand() * .2);
      stone.face([last[i], last[k], ring[k], ring[i]], tint, [low, low, value, value]);
    }
    last = ring;
  }
  stone.face(last, tint);
}
