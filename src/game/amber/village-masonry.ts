import * as T from 'three';
import type { Quality } from '../world';

type Panel = [x: number, y: number, w: number, h: number];
type Point = [x: number, y: number, u: number];
type Profile = [height: number, radius: number][];
const square = (i: number, j: number): Panel => [256 * i, 256 * j, 256, 256];
export const paint = {
  stone: [0, 0, 512, 256], roof: [512, 0, 512, 256], paving: [1024, 0, 512, 256],
  plaster: square(6, 0), ivory: [1890, 122, 64, 34],
  dial: square(0, 1), portal: square(1, 1), saint: square(2, 1), belfry: square(3, 1),
  oculus: square(4, 1), nave: square(5, 1), arms: square(6, 1), wheel: square(7, 1),
  cloister: square(4, 2), arcade: square(5, 2), rose: square(6, 2), timber: square(7, 2),
  boards: square(4, 3), foliage: square(5, 3),
  inn: [1536, 768, 512, 128], band: [1536, 896, 512, 128]
} satisfies Record<string, Panel>;
export const windowBay = (palette: number, style: number): Panel => [128 * palette, 512 + style * 128, 128, 128];
export const TAU = Math.PI * 2;
export const WEST = -Math.PI * .5;
export const ivory = 0xfff8ea, gold = 0xf2bc59, white = 0xffffff, clay = 0xd86945, slate = 0x566981;
export const PLINTH = 6.96;

export function villagePaint(quality: Quality) {
  let map: T.Texture | null = null;
  const ready = new Promise<T.Texture[]>((resolve, reject) => {
    if (typeof document === 'undefined') return resolve([]);
    map = new T.TextureLoader().load(new URL('./village.webp', import.meta.url).href,
      texture => resolve([texture]), undefined, reject);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = quality === 'high' ? 4 : 2;
  });
  const material = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide });
  material.name = 'Marienfels • limewash and pigment';
  return { material, ready };
}

// One indexed mesh per district. Build in metres of easting, height, river station.
// Panels share the painted sheet in scripts/amber-village.html. UVs are inset for
// mipmaps. Recesses and ground courses darken in the vertex colours on every tier.
export class Masonry {
  private positions: number[] = [];
  private colours: number[] = [];
  private uv: number[] = [];
  private indices: number[] = [];
  private colour = new T.Color();
  private east = 0;
  private station = 0;
  private angle = 0;
  private sin = 0;
  private cos = 1;

  at(x: number, u: number, angle: number, draw: () => void) {
    const { east, station, angle: oldAngle, sin, cos } = this;
    this.east += x * cos - u * sin;
    this.station += u * cos + x * sin;
    this.angle += angle;
    this.sin = Math.sin(this.angle);
    this.cos = Math.cos(this.angle);
    draw();
    this.east = east; this.station = station; this.angle = oldAngle;
    this.sin = sin; this.cos = cos;
  }

  private vertex(p: Point, tile: Panel, s: number, t: number, light: number) {
    const [x, y, u] = p;
    const c = this.colour;
    this.positions.push(this.east + x * this.cos - u * this.sin, y, -(this.station + u * this.cos + x * this.sin));
    this.colours.push(c.r * light, c.g * light, c.b * light);
    this.uv.push((tile[0] + 4 + s * (tile[2] - 8)) / 2048, 1 - (tile[1] + 4 + (1 - t) * (tile[3] - 8)) / 1024);
  }

  quad(a: Point, b: Point, c: Point, d: Point, colour: number, tile = paint.ivory, bottom = 1, top = 1, inset = 0) {
    const n = this.positions.length / 3;
    this.colour.setHex(colour);
    this.vertex(a, tile, 0, 0, bottom); this.vertex(b, tile, 1, 0, bottom);
    this.vertex(c, tile, 1 - inset, 1, top); this.vertex(d, tile, inset, 1, top);
    this.indices.push(n, n + 1, n + 2);
    if (c !== d && inset !== .5) this.indices.push(n, n + 2, n + 3);
  }

  wall(x: number, u: number, y: number, width: number, height: number, colour: number, tile = paint.ivory, bottom = 1, top = 1) {
    const a = x - width / 2, b = x + width / 2;
    this.quad([a, y, u], [b, y, u], [b, y + height, u], [a, y + height, u], colour, tile, bottom, top);
  }

  // A block without its buried face. Caps underneath balconies are supplied separately.
  block(x: number, u: number, y: number, w: number, l: number, h: number, colour: number,
    tile = paint.ivory, shade = .86, cap = true) {
    const a = x - w / 2, b = x + w / 2, d = u - l / 2, e = u + l / 2, t = y + h;
    this.wall(x, d, y, w, h, colour, tile, shade);
    this.wall(x, e, y, w, h, colour, tile, shade);
    for (const edge of [a, b]) this.quad([edge, y, d], [edge, y, e], [edge, t, e], [edge, t, d], colour, tile, shade);
    if (cap) this.quad([a, t, d], [b, t, d], [b, t, e], [a, t, e], colour, tile);
  }

  // The ridge can be shortened for a half-hip, or reduced to a point for turrets.
  roof(x: number, u: number, y: number, w: number, l: number, rise: number, hip: number, colour: number, gable = ivory) {
    const a = x - w / 2, b = x + w / 2, d = u - l / 2, e = u + l / 2, t = y + rise;
    const r: Point = [b - hip, t, u], s: Point = [a + hip, t, u];
    for (const edge of [d, e]) this.quad([a, y, edge], [b, y, edge], r, s, colour, paint.roof, .84, 1, hip / w);
    const material = hip ? paint.roof : paint.plaster;
    for (const end of [r, s]) {
      const px = end === r ? b : a;
      this.quad([px, y, d], [px, y, e], end, end, hip ? colour : gable, material, .81, 1, .5);
    }
    this.quad([a, y, d], [b, y, d], [b, y, e], [a, y, e], 0x674331);
  }

  // Shared turned profiles for vases, lanterns, posts, chimneys and copper finials.
  turn(x: number, u: number, y: number, profile: Profile, colour: number, sides = 8, tile = paint.ivory, phase = 0) {
    const n = this.positions.length / 3, stride = sides + 1;
    this.colour.setHex(colour);
    for (let j = 0; j < profile.length; j++) {
      const [dy, r] = profile[j];
      for (let i = 0; i <= sides; i++) {
        const a = phase + TAU * i / sides;
        this.vertex([x + r * Math.sin(a), y + dy, u - r * Math.cos(a)], tile,
          i / sides, j / (profile.length - 1), j === 0 ? .7 : 1);
        if (j && i) {
          const k = n + stride * (j - 1) + i - 1;
          if (profile[j - 1][1]) this.indices.push(k, k + 1, k + stride);
          if (r) this.indices.push(k + 1, k + stride + 1, k + stride);
        }
      }
    }
  }

  disc(x: number, u: number, y: number, radius: number, colour: number, tile: Panel, sides = 20) {
    const n = this.positions.length / 3;
    this.colour.setHex(colour);
    this.vertex([x, y, u], tile, .5, .5, 1);
    for (let i = 0; i < sides; i++) {
      const a = TAU * i / sides, dx = Math.cos(a), dy = Math.sin(a);
      this.vertex([x + radius * dx, y + radius * dy, u], tile, .5 + dx * .5, .5 + dy * .5, 1);
      this.indices.push(n, n + i + 1, n + (i + 1) % sides + 1);
    }
  }

  mesh(scene: T.Scene, name: string, material: T.Material, range = Infinity, cast = true, floor = false) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    // Three byte RGB attributes violate WebGPU's four-byte buffer alignment.
    g.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    if (floor) {
      const uv = [];
      for (let i = 0; i < this.positions.length; i += 3) uv.push((this.positions[i] - 112) / 128, (-this.positions[i + 2] - 840) / 352);
      g.setAttribute('uv1', new T.Float32BufferAttribute(uv, 2));
    }
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new T.Mesh(g, material);
    mesh.name = 'Marienfels • ' + name;
    mesh.receiveShadow = true;
    mesh.castShadow = cast;
    if (isFinite(range)) mesh.userData.amberRange = range;
    scene.add(mesh);
    return mesh;
  }
}
