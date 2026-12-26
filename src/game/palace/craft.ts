import * as T from 'three';
import type { Scenery } from '../kaleidoscope';

export const tau = Math.PI * 2;
export const smooth = T.MathUtils.smoothstep;
export type Point = [number, number, number];
export const { sin, cos } = Math;

export function loadArt(scenery: Scenery) {
  const pending: Promise<void>[] = [];
  function panel(name: string) {
    // Geometry and simulation tests run without a DOM.
    const texture = new T.Texture();
    if (typeof document !== 'undefined') {
      pending.push(
        new T.ImageLoader().loadAsync(`./palace/${name}.webp`).then((image) => {
          texture.image = image;
          texture.needsUpdate = true;
        })
      );
    }
    texture.name = name;
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
  const maps = {
    atlas: panel('inlay'),
    ornament: panel(scenery === 'palace' ? 'rose' : 'prism'),
    mandala: panel('harmony'),
    spiral: panel('spiral'),
    nebula: panel('nebula'),
  };
  const all = Object.values(maps);
  return {
    ...maps,
    ready: Promise.all(pending).then(() => all),
    dispose() {
      all.forEach((t) => t.dispose());
    },
  };
}
export type Art = ReturnType<typeof loadArt>;

// Build each architectural module once. The sixteen inlays share one material.
// Coordinates follow the artist's convention, with v=0 at the top of a tile.
export class Workshop {
  private p: number[] = [];
  private uv: number[] = [];
  private colours: number[] = [];
  private faces: number[] = [];
  private tint = new T.Color();

  patch(
    tile: number,
    nx: number,
    ny: number,
    colour: number,
    shape: (u: number, v: number) => Point,
    light: (u: number, v: number) => number = () => 1
  ) {
    const start = this.p.length / 3;
    this.tint.setHex(colour);
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          v = j / ny,
          b = light(u, v);
        this.p.push(...shape(u, v));
        this.uv.push(((tile % 4) + 0.009 + u * 0.982) / 4, 1 - (Math.floor(tile / 4) + 0.009 + v * 0.982) / 4);
        this.colours.push(this.tint.r * b, this.tint.g * b, this.tint.b * b);
        if (i < nx && j < ny) {
          const a = start + j * (nx + 1) + i,
            c = a + nx + 1;
          this.faces.push(a, c, a + 1, a + 1, c, c + 1);
        }
      }
  }

  turn(x: number, y: number, z: number, profile: [number, number, number][], sides: number, colour = 0xffffff) {
    for (let i = 1; i < profile.length; i++) {
      const [a, r] = profile[i - 1],
        [b, s, tile] = profile[i];
      this.patch(
        tile,
        sides,
        1,
        colour,
        (u, v) => {
          const radius = r * v + s * (1 - v);
          return [x + radius * cos(u * tau), y + b + (a - b) * v, z + radius * sin(u * tau)];
        },
        (u, v) => (0.68 + 0.28 * cos(tau * u - 2) + 0.32 * cos(3 * tau * u) + 0.14 * cos(7 * tau * u)) * (1 - 0.38 * v)
      );
    }
  }

  // A scalloped archivolt, with a recessed soffit and two raised gilt mouldings.
  arch(
    x: number,
    y: number,
    z: number,
    span: number,
    rise: number,
    width: number,
    tile: number,
    side = false,
    scallops = 0,
    segments = 32
  ) {
    const edge = (t: number, trim: number, depth: number): Point => {
      const a = t * Math.PI,
        r = scallops ? 0.3 * width * Math.abs(sin(scallops * a)) : 0;
      const dx = (span + trim + r) * cos(a) * (1 + 0.23 * sin(a));
      const dy = (rise + trim + r) * sin(a) * (1 - 0.24 * Math.abs(cos(a)));
      return side ? [x + depth, y + dy, z + dx] : [x + dx, y + dy, z + depth];
    };
    for (let i = 0; i < 4; i++) {
      const t = (u: number) => (u + i) / 4;
      this.patch(
        tile,
        segments / 4,
        2,
        0xffffff,
        (u, v) => edge(t(u), width * (1 - v), 0),
        (u, v) => 0.65 + 0.29 * sin(9 * t(u)) + 0.18 * cos(tau * v)
      );
      this.patch(
        5,
        segments / 4,
        1,
        0xdac6bc,
        (u, v) => edge(t(u), 0, -width * v),
        (u) => 0.58 + 0.35 * sin(t(u) * 13)
      );
    }
    for (const k of [0, 0.92])
      this.patch(
        5,
        segments,
        1,
        0xffedb5,
        (u, v) => edge(u, (k + 0.08 * v) * width, 0.07),
        (u) => 1.5 + cos(u * 23)
      );
  }

  // Reflect the lower-order silhouette about the pool. Reusing the same UVs
  // gives real parallax through the water without a second full-scene pass.
  reflect(floor: number) {
    const size = this.p.length,
      count = this.faces.length;
    for (let i = 0; i < size; i += 3) {
      this.p.push(this.p[i], 2 * floor - this.p[i + 1], this.p[i + 2]);
      this.uv.push(this.uv[(i / 3) * 2], this.uv[(i / 3) * 2 + 1]);
      this.colours.push(this.colours[i] * 0.32, this.colours[i + 1] * 0.45, this.colours[i + 2] * 0.63);
    }
    for (let i = 0; i < count; i++) this.faces.push(this.faces[i] + size / 3);
  }

  finish() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.faces);
    g.computeVertexNormals();
    return g;
  }
}

export function instancePool(scene: T.Object3D, name: string, geo: T.BufferGeometry, mat: T.Material, capacity: number) {
  const batch = new T.InstancedMesh(geo, mat, capacity);
  batch.name = name;
  batch.frustumCulled = false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.setColorAt(0, new T.Color());
  batch.instanceColor!.setUsage(T.DynamicDrawUsage);
  scene.add(batch);
  const object = new T.Object3D(),
    tint = new T.Color();
  let n = 0;
  return {
    batch,
    put(
      x: number,
      y: number,
      z: number,
      scale: number,
      colour = 0xffffff,
      brightness = 1,
      roll = 0,
      yaw = 0,
      pitch = 0,
      sy = scale,
      sz = scale
    ) {
      if (n >= capacity) throw new RangeError(`Palace instance capacity exceeded for ${name}`);
      object.position.set(x, y, z);
      object.scale.set(scale, sy, sz);
      object.rotation.set(pitch, yaw, roll, 'YXZ');
      object.updateMatrix();
      batch.setMatrixAt(n, object.matrix);
      batch.setColorAt(n++, tint.setHex(colour).multiplyScalar(brightness));
    },
    flush() {
      batch.visible = n > 0;
      batch.count = n;
      if (n) {
        batch.instanceMatrix.needsUpdate = true;
        batch.instanceColor!.needsUpdate = true;
      }
      n = 0;
    },
  };
}
