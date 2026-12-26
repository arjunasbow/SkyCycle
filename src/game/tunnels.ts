import * as T from 'three';
import type { Quality } from './world';
import { instancePool, smooth, tau, sin, cos, type Art } from './palace/craft';
import { chapterAt, corridorRadius, JOURNEY_LENGTH, routeX, routeY, type FlowState } from './kaleidoscope';

// One winding of the glass is built from identical pairs of mirrored sectors.
// Depth varies across and along the sector, so the two edges separate in flight.
function winding(
  tile: number,
  folds: number,
  steps: number,
  rows: number,
  profile: (angle: number, across: number, wave: number) => [number, number]
) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let k = 0; k < folds; k++) {
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps,
          v = j / rows;
        const a = (tau * (k + u)) / folds;
        const [r, z] = profile(a, 2 * v - 1, cos(u * tau));
        const n = pos.length / 3;
        pos.push(cos(a) * r, sin(a) * r, z);
        uv.push(0.002 + 0.996 * u, 1 - (tile + 0.012 + 0.976 * v) / 6);
        if (j < rows && i < steps) indices.push(n, n + 1, n + steps + 1, n + 1, n + steps + 2, n + steps + 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function light(map: T.Texture) {
  const m = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
    toneMapped: false,
    blending: T.AdditiveBlending,
  });
  m.forceSinglePass = true;
  return m;
}

// Each pulse travels from 440 m ahead to 120 m behind the rider. The last wave
// releases the rider into open space before the first layer of the mandala.
const PULSE_SECONDS = 10;
export function approachingRingLight(ahead: number, time: number, distance: number, reduced: boolean) {
  if (reduced) return 0;
  const phase = ((distance % JOURNEY_LENGTH) + JOURNEY_LENGTH) % JOURNEY_LENGTH;
  const cycle = time / PULSE_SECONDS;
  const centre = 440 - (cycle - Math.floor(cycle)) * 560;
  return Math.exp(-(((ahead - centre) / 38) ** 2)) * (1 - smooth(phase, 1990, 2160));
}

// The interval between two successive rings stays at five metres in every
// section. The coloured glass, on the other hand, has its own rhythm.
const spacing = [5, 3, 3, 4, 3];
const prominence = [1, 0.09, 0.13, 0.16, 0.07];
const folds = [8, 6, 5, 10, 6];
const filters = [0xffffff, 0xffc583, 0xaaffff];
const tones = [
  [0x15eedc, 0x7482ff, 0xfb87d9],
  [0xf465bf, 0xffac55, 0x9652ff],
  [0x24f7af, 0x27ccff, 0x985aff],
  [0xffab5c, 0xff3d92, 0xffebad],
  [0x927aff, 0x56ceff, 0xffc073],
];

export function addTunnels(scene: T.Scene, quality: Quality, art: Art) {
  const low = quality === 'low',
    high = quality === 'high';
  const glass = light(art.ornament);
  glass.opacity = 0.76;
  const ribbon = light(art.ornament);
  ribbon.blending = T.NormalBlending;
  ribbon.opacity = 0.82;
  const trails = threads(scene, glass, low);
  const count = 90;
  const rings = new T.InstancedMesh(
    winding(5, 8, high ? 12 : low ? 6 : 8, 1, (_, v) => [1 + 0.105 * v, 0]),
    glass,
    count
  );
  rings.renderOrder = 2;
  rings.name = 'kaleidoscope-rings';
  rings.frustumCulled = false;
  rings.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(rings);
  const steps = high ? 20 : low ? 8 : 12;
  const shapes = [
    winding(0, 8, steps, 3, (_, v, w) => [1.45 + 0.22 * v + 0.14 * w, 0.11 * w + 0.18 * v]),
    winding(1, 6, 8, 2, (a, v) => {
      const facet = 1 / cos((a % (tau / 6)) - tau / 12);
      return [(1.24 + v * 0.23) * facet, v * 0.3];
    }),
    winding(2, 5, steps * 2, 4, (a, v, w) => [
      1.28 + 0.22 * w + 0.27 * v + 0.05 * cos(10 * a + 3 * v),
      0.18 * v + 0.22 * w,
    ]),
    winding(3, 10, steps, 4, (_, v, w) => [1.38 + 0.09 * w + v * (0.35 + 0.16 * w), 0.1 * w + 0.18 * v]),
    winding(4, 6, steps, 2, (_, v, w) => [1.45 + 0.22 * w + 0.3 * v, 0.14 * w + 0.12 * v]),
  ];
  const names = ['aurora', 'prism', 'liquid', 'bloom', 'starlace'];
  const rims = shapes.map((geo, i) => instancePool(scene, 'tunnel-' + names[i], geo, ribbon, count));
  // The hexagonal prism carries an additional counter-rotating outline on alternate rings.
  const outlines = [
    winding(5, 8, steps, 1, (_, v, w) => [1.25 + 0.22 * w + 0.056 * v, 0.21 * w]),
    winding(5, 6, 4, 1, (a, v) => [(1 + 0.08 * v) / cos((a % (tau / 6)) - tau / 12), 0]),
    winding(5, 5, steps * 2, 1, (_, v, w) => [1.18 + 0.21 * w + v * 0.09, 0.25 * w]),
    winding(5, 10, steps, 1, (_, v, w) => [1.27 + 0.24 * w + 0.073 * v, -0.19 * w]),
    winding(5, 6, steps, 1, (_, v, w) => [1.34 + 0.33 * w + 0.09 * v, 0.12 * w]),
  ].map((geo, i) => instancePool(scene, 'filament-' + names[i], geo, glass, i === 1 ? 2 * count : count));
  for (const p of outlines) p.batch.renderOrder = 1;
  const sparks = instancePool(
    scene,
    'tunnel-diamonds',
    new T.OctahedronGeometry(1),
    new T.MeshPhongMaterial({ shininess: 28, emissive: 0x412558, fog: false }),
    720
  );
  const gleam = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
    map: art.atlas,
    toneMapped: false,
  });
  const plane = new T.PlaneGeometry(1, 1);
  const uv = plane.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.875 + (uv.getX(i) - 0.5) * 0.2, 0.375 + (uv.getY(i) - 0.5) * 0.2);
  const glints = instancePool(scene, 'tunnel-stars', plane, gleam, 720);
  glints.batch.renderOrder = 3;
  const dummy = new T.Object3D(),
    tint = new T.Color(),
    white = new T.Color(0xe4fcff);
  const reach = high ? 310 : low ? 170 : 240;
  return (distance: number, time: number, flow: FlowState, reduced: boolean) => {
    const timed = flow.bloom !== undefined;
    const power = timed ? flow.resonance : flow.charge / 30;
    const t = reduced ? 0 : time;
    // A replay can reset the simulation before the next bike transform arrives.
    if (timed && time === 0) distance = 0;
    const first = Math.floor((distance - 60) / 5) * 5;
    trails(distance, t, flow, power, reduced);
    let visible = false;
    for (let i = count - 1; i >= 0; i--) {
      const d = first + i * 5,
        ahead = d - distance;
      const phase = ((d % JOURNEY_LENGTH) + JOURNEY_LENGTH) % JOURNEY_LENGTH;
      const open = smooth(phase, 1990, 2160);
      if (ahead < -32 || open === 1 || (timed && d >= JOURNEY_LENGTH)) {
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        rings.setMatrixAt(i, dummy.matrix);
        rings.setColorAt(i, tint.setRGB(0, 0, 0));
        continue;
      }
      visible = true;
      const ch = chapterAt(phase);
      const n = d / 5;
      const x = routeX(d),
        y = routeY(d),
        z = 110 - d;
      const yaw = -Math.atan2(routeX(d + 1) - routeX(d - 1), 2);
      const pitch = Math.atan2(routeY(d + 1) - routeY(d - 1), 2);
      const pulse = approachingRingLight(ahead, time, d, reduced);
      const age = time - flow.ripple;
      const wave = reduced ? 0 : Math.exp(-(((ahead - age * 85) / 30) ** 2)) * (1 - smooth(age, 1.3, 4));
      const breath = sin(t * 1.35 + d * 0.041);
      // Let sections open into the stars. Their silhouettes change with both
      // distance and phase, independently of the camera or the rider's speed.
      const window = (0.5 - 0.5 * cos(phase * 0.029)) ** 4;
      const radius = corridorRadius(d) * (1 + 0.056 * breath + 0.105 * pulse + 0.13 * wave + open * 3);
      const shell = radius * (1 + window * 0.86);
      const widen = 1 + 0.16 * sin(phase * 0.018) * window;
      const strength = ((1 - open) ** 2 * (1 - smooth(ahead, 25, 385))) / (1 + Math.max(0, ahead - 30) * 0.04) ** 1.35;
      // Preserve the approaching crest as the rings recede into the distance.
      const crest = (pulse * (1 - open) ** 2 * (1 - smooth(ahead, 310, 385))) / (1 + Math.max(0, ahead - 30) * 0.016);
      const spin = (ch % 2 ? -1 : 1) * (d * 0.012 + t * 0.064) + 0.23 * sin(d * 0.025 + t * 0.29);
      const colors = tones[ch];
      const index = Math.floor(phase / 5);
      const colour = colors[index % 3];
      const alternate = colors[(index + 1) % 3];
      const opacity = prominence[ch];
      dummy.position.set(x, y, z);
      dummy.rotation.set(pitch, yaw, spin, 'YXZ');
      dummy.scale.setScalar(radius);
      dummy.updateMatrix();
      rings.setMatrixAt(i, dummy.matrix);
      tint
        .setHex(colour)
        .lerp(white, 0.15 * pulse)
        .lerp(white, 0.45 * wave);
      tint.multiplyScalar(
        opacity * strength * (0.24 + 0.14 * power) + (0.36 + 0.62 * opacity) * crest + strength * 0.64 * wave
      );
      rings.setColorAt(i, tint);
      if (ahead >= reach) continue;
      const fade = strength * (1 - smooth(ahead, reach * 0.62, reach));
      const energy = fade * (0.39 + 0.12 * power + 0.17 * breath + 0.52 * pulse + 0.42 * wave);
      const turn = spin + 0.12 * sin(d * 0.04 - t * 0.2) * (1 - power);
      if (n % spacing[ch] === 0) {
        const filter = filters[Math.floor(index / spacing[ch]) % 3];
        rims[ch].put(x, y, z, shell, filter, energy, turn, yaw, pitch, shell * widen, radius);
      }
      if (ch === 1 || n % (ch === 0 ? 4 : 2) === 0) {
        outlines[ch].put(
          x,
          y,
          z,
          shell,
          colour,
          fade * (0.25 + 0.16 * power + 0.57 * pulse),
          -spin,
          yaw,
          pitch,
          shell * widen,
          radius
        );
        if (ch === 4 || (ch === 1 && n % 2 === 0)) {
          outlines[ch].put(x, y, z + 1, shell * 1.35, alternate, fade * (0.065 + 0.36 * power), spin, yaw, pitch);
        }
      }
      if (ahead > 145 || (low && n % 2)) continue;
      const points = folds[ch];
      for (let j = 0; j < points; j++) {
        const a = turn + (tau * j) / points;
        const r = radius * (1.24 + 0.18 * sin(d * 0.07 - t * 0.55));
        const size = (0.055 + 0.05 * power + 0.03 * pulse) * fade;
        const gx = x + r * cos(a),
          gy = y + r * sin(a);
        glints.put(gx, gy, z + 0.24, size * 9, alternate, 0.42 + 0.45 * pulse);
        sparks.put(gx, gy, z, size, alternate, 1.3, a, 0, 0, size, size * (ch === 1 ? 5 : 1.5));
      }
    }
    rings.visible = visible;
    rings.instanceMatrix.needsUpdate = rings.instanceColor!.needsUpdate = true;
    for (const pool of rims) pool.flush();
    for (const pool of outlines) pool.flush();
    sparks.flush();
    glints.flush();
  };
}

// Carry pairs of light threads down the entire curve, through the gaps between
// the rings. Rebuild only the active 5 m spans in a single dynamic mesh.
function threads(scene: T.Scene, glass: T.MeshBasicMaterial, low: boolean) {
  const segments = low ? 32 : 46;
  const paths = low ? 6 : 12;
  const size = (segments + 1) * paths * 2;
  const xyz = new T.BufferAttribute(new Float32Array(size * 3), 3).setUsage(T.DynamicDrawUsage);
  const colour = new T.BufferAttribute(new Float32Array(size * 3), 3).setUsage(T.DynamicDrawUsage);
  const uv = new T.BufferAttribute(new Float32Array(size * 2), 2);
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j < paths; j++) {
      const k = (i * paths + j) * 2;
      uv.setXY(k, 0.5, 0.002);
      uv.setXY(k + 1, 0.5, 1 / 6 - 0.002);
      if (i < segments) {
        const b = k + paths * 2;
        indices.push(k, k + 1, b, b, b + 1, k + 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', xyz);
  // Unlit double-sided strips. WebGPU expects the attribute at compile time.
  const normals = new T.BufferAttribute(new Float32Array(size * 3), 3);
  for (let i = 0; i < size; i++) normals.setXYZ(i, 0, 0, 1);
  geo.setAttribute('normal', normals);
  geo.setAttribute('color', colour);
  geo.setAttribute('uv', uv);
  geo.setIndex(indices);
  const mat = glass.clone();
  mat.vertexColors = true;
  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'kaleidoscope-flow-ribbons';
  mesh.frustumCulled = false;
  scene.add(mesh);
  const tint = new T.Color();
  return (distance: number, time: number, flow: FlowState, power: number, reduced: boolean) => {
    const start = Math.floor(distance / 5) * 5 - 30;
    let active = false;
    for (let i = 0; i <= segments; i++) {
      const d = start + i * 5,
        ahead = d - distance;
      const phase = ((d % JOURNEY_LENGTH) + JOURNEY_LENGTH) % JOURNEY_LENGTH;
      const release = 1 - smooth(phase, 1990, 2130);
      const envelope =
        (flow.bloom !== undefined && d >= JOURNEY_LENGTH ? 0 : release) *
        (1 - smooth(ahead, 25, segments * 5 - 30)) *
        smooth(phase, 0, 45);
      if (envelope > 0) active = true;
      const radius = corridorRadius(d);
      const x = routeX(d),
        y = routeY(d);
      const pulse = approachingRingLight(ahead, time, d, reduced);
      const wave = reduced ? 0 : Math.exp(-(((ahead - (time - flow.ripple) * 85) / 38) ** 2));
      const bloom = 0.5 - 0.5 * cos(d * 0.029);
      const a = d * 0.016 + time * 0.045;
      const twist = 0.57 * sin(a * 1.35);
      const r = radius * (1.55 + 0.24 * cos(a * 3) + 0.58 * (1 - release));
      const width = 0.036 + 0.026 * pulse;
      const palette = tones[Math.min(4, chapterAt(phase))];
      for (let j = 0; j < paths; j++) {
        const k = (i * paths + j) * 2,
          sign = j % 2 ? -1 : 1;
        const angle = (tau * Math.floor(j / 2)) / (paths / 2) + sign * twist + 0.32 * sin(a);
        const intensity =
          envelope * (0.065 + 0.36 * bloom ** 3 + 0.24 * pulse + 0.23 * power) * (sign === 1 ? 1 : 0.1 + 0.9 * power);
        tint.setHex(palette[j % 3]).multiplyScalar(intensity);
        tint.b += wave * envelope * 0.8;
        xyz.setXYZ(k, x + r * cos(angle - width), y + r * sin(angle - width), 110 - d);
        xyz.setXYZ(k + 1, x + r * cos(angle + width), y + r * sin(angle + width), 110 - d);
        colour.setXYZ(k, tint.r, tint.g, tint.b);
        colour.setXYZ(k + 1, tint.r, tint.g, tint.b);
      }
    }
    mesh.visible = active;
    if (active) {
      xyz.needsUpdate = colour.needsUpdate = true;
    }
  };
}
