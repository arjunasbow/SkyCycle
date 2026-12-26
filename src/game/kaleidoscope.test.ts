import { expect, it } from 'vitest';
import * as THREE from 'three';
import { initialFlight } from './flight';
import { CHAPTER_STARTS, FLOW, JOURNEY_LENGTH, chapterAt, corridorRadius, distanceAt, inCorridor, initialFlow, lotusOpening, routeX, routeY, stepFlow, stepTunnel, tunnelHint } from './kaleidoscope';
import { createWorld } from './world';
import { approachingRingLight } from './kaleidoscope-scene';

function pose(d = 0) { return { ...initialFlight(), x: routeX(d), y: routeY(d) - 3.2, z: 110 - d }; }
function advance(flow: ReturnType<typeof initialFlow>, seconds: number, outside = false) {
  const s = pose(); if (outside) s.y += 30;
  for (let i = 0; i < Math.round(seconds * 60); i++) { s.elapsed += 1 / 60; stepFlow(flow, s, 1 / 60); }
}
it('detects the curved corridor and uses a dead band at both boundaries', () => {
  for (const d of [0, 400, 1380, 2760, 40000]) {
    const s = pose(d); expect(inCorridor(s, false)).toBe(true);
    s.y += corridorRadius(d); expect(inCorridor(s, true)).toBe(true); expect(inCorridor(s, false)).toBe(false);
    s.y += FLOW.tolerance + .01; expect(inCorridor(s, true)).toBe(false);
    s.y = routeY(d) - 3.2 - corridorRadius(d) - 1; expect(inCorridor(s, true)).toBe(false);
  }
});
it('scores accumulated seconds, advances capped multipliers and rewards re-entry without removing points', () => {
  const flow = initialFlow(); advance(flow, 5); expect(flow.score).toBe(100);
  advance(flow, 10); expect(flow.multiplier).toBe(2); expect(flow.score).toBe(400);
  advance(flow, 15); expect(flow.multiplier).toBe(3); expect(flow.score).toBe(1100);
  advance(flow, 1, true); expect(flow.score).toBe(1100); expect(flow.charge).toBeCloseTo(28);
  advance(flow, 1); expect(flow.multiplier).toBe(3); expect(flow.ripple).toBeGreaterThan(-100);
  advance(flow, 3, true); expect(flow.multiplier).toBe(1); expect(flow.streak).toBe(0); expect(flow.score).toBe(1100);
  advance(flow, 4); expect(flow.score).toBe(1200);
});
it('freezes every flow field on pause and rejects frame gaps; stale input earns no points', () => {
  const flow = initialFlow(); advance(flow, 14); const before = { ...flow };
  stepFlow(flow, pose(2800), 1 / 60, false); stepFlow(flow, pose(2800), 10);
  expect(flow).toEqual(before);
  for (let i = 0; i < 240; i++) stepFlow(flow, pose(), 1 / 60, true, false);
  expect(flow.score).toBe(before.score); expect(flow.multiplier).toBe(1);
});
it('retains a 3x multiplier when continuous progress crosses 15 seconds after a brief excursion', () => {
  const flow = initialFlow(); advance(flow, 30); advance(flow, 1, true); advance(flow, 16);
  expect(flow.multiplier).toBe(3);
  for (const d of [1380, 2760]) expect(Math.abs(routeY(d + 1) - routeY(d))).toBeLessThan(.011);
});
it('supports a full journey at modest continuous effort with the existing flight model', () => {
  const s = initialFlight(), flow = initialFlow(); let inside = 0, min = 2, max = 0;
  for (let i = 0; i < 60 * 400; i++) {
    const effort = tunnelHint(s); min = Math.min(min, effort); max = Math.max(max, effort);
    stepTunnel(s, effort, 1 / 60); stepFlow(flow, s, 1 / 60);
    if (inCorridor(s, false)) inside++;
  }
  expect(inside / (60 * 400)).toBeGreaterThan(.98);
  expect(min).toBeGreaterThan(.82); expect(max).toBeLessThan(1.18);
  expect(distanceAt(s.z)).toBeGreaterThan(JOURNEY_LENGTH * 2); expect(flow.score).toBeGreaterThan(10000);
});
it('visits the six chambers at the challenge thresholds and repeats them in Scenic', () => {
  for (const lap of [0,1,80]) for(const [i,d] of CHAPTER_STARTS.entries()) {
    expect(chapterAt(lap*JOURNEY_LENGTH+d+.001)).toBe(i);
    if(i>0) expect(chapterAt(lap*JOURNEY_LENGTH+d-.001)).toBe(i-1);
  }
});
it('guarantees a safe lotus aperture before arrival and gives a once-per-encounter flow bonus', () => {
  expect(lotusOpening(600, 0)).toBe(0); expect(lotusOpening(40, 0)).toBeGreaterThanOrEqual(.8);
  expect(lotusOpening(0, 30)).toBe(1);
  const flow = initialFlow(); advance(flow, 30); const score = flow.score;
  stepFlow(flow, pose(2761), 1 / 60); expect(flow.score).toBe(score + 1500);
  stepFlow(flow, pose(2762), 1 / 60); expect(flow.score).toBe(score + 1500);
  stepFlow(flow, pose(2761 + JOURNEY_LENGTH), 1 / 60); expect(flow.score).toBe(score + 3000);
});
it('keeps scene pools bounded across unlimited chapters and disposes all resources at every quality', () => {
  for (const quality of ['low', 'medium', 'high'] as const) {
    const world = createWorld(quality, 'kaleidoscope'); expect(world.targets).toHaveLength(0);
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(); let disposed = 0, batches = 0, batchDisposals = 0;
    world.scene.traverse(o => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) { geometries.add(o.geometry); for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m); }
      if (o instanceof THREE.InstancedMesh) { batches++; o.addEventListener('dispose', () => batchDisposals++); }
    });
    const children = world.scene.children.length;
    const flow = initialFlow();
    for (let d = 0; d < 100000; d += 411) { world.bike.position.set(routeX(d), routeY(d) - 3.2, 110 - d); world.updateTunnel!(d / 20, flow, false); }
    world.updateTunnel!(5000, flow, true); world.resetTargets(); expect(world.scene.children).toHaveLength(children);
    for (const g of geometries) g.addEventListener('dispose', () => disposed++);
    for (const m of materials) m.addEventListener('dispose', () => disposed++);
    world.dispose(); expect(disposed).toBe(geometries.size + materials.size); expect(batchDisposals).toBe(batches); expect(world.scene.children).toHaveLength(0);
    const valley = createWorld('low', 'valley', 'classic'), space = createWorld('low', 'space'), road = createWorld('low', 'road');
    expect(valley.targets).toHaveLength(26); expect(space.targets).toEqual(valley.targets); expect(road.targets).toHaveLength(0);
    valley.dispose(); space.dispose(); road.dispose();
  }
});

it('sweeps light at 140 m/s every ten seconds with six seconds of rest', () => {
  for (const start of [0, 10, 20]) {
    expect(approachingRingLight(300, start + 1, 400, false)).toBeCloseTo(1);
    expect(approachingRingLight(160, start + 2, 400, false)).toBeCloseTo(1);
    expect(approachingRingLight(20, start + 3, 400, false)).toBeCloseTo(1);
    for (const t of [4, 5, 7.5, 9.99]) {
      for (const ahead of [20, 160, 300]) expect(approachingRingLight(ahead, start + t, 400, false)).toBe(0);
    }
  }
  for (const d of [100, 1600, 1950]) expect(approachingRingLight(300, 1, d, false)).toBeCloseTo(1);
  for (const d of [2200, 2500]) expect(approachingRingLight(300, 1, d, false)).toBe(0);
  expect(approachingRingLight(300, 1, 400, true)).toBe(0);
});

it('keeps the tunnel fixed as incoming light and blue marker ripples cross the same stretch', () => {
  const world = createWorld('low', 'kaleidoscope'), flow = initialFlow();
  const rings = world.scene.getObjectByName('kaleidoscope-rings') as THREE.InstancedMesh;
  const threads = world.scene.getObjectByName('kaleidoscope-flow-ribbons') as THREE.Mesh;
  const positions = threads.geometry.getAttribute('position').array;
  for (const [i, name] of ['aurora', 'prism', 'liquid', 'bloom', 'starlace'].entries()) {
    const d = CHAPTER_STARTS[i] + 100;
    world.bike.position.set(routeX(d), routeY(d) - 3.2, 110 - d);
    const wall = world.scene.getObjectByName('tunnel-' + name) as THREE.InstancedMesh;
    world.updateTunnel!(8, flow, false);
    expect(wall.count).toBeGreaterThan(0);
    const glass = wall.instanceMatrix.array.slice(), ribbons = positions.slice();
    const frame = new THREE.Matrix4(), colour = new THREE.Color();
    rings.getMatrixAt(16, frame); // 20 m ahead
    rings.getColorAt(16, colour);
    for (const [time, ripple] of [[13, flow.ripple], [16, 16 - 20 / 85]]) {
      world.updateTunnel!(time, { ...flow, ripple }, false);
      const current = new THREE.Matrix4(), lit = new THREE.Color();
      rings.getColorAt(16, lit);
      expect(lit.r + lit.g + lit.b).toBeGreaterThan(colour.r + colour.g + colour.b);
      rings.getMatrixAt(16, current);
      expect(current).toEqual(frame);
      expect(wall.instanceMatrix.array).toEqual(glass);
      expect(positions).toEqual(ribbons);
    }
  }
  world.dispose();
});
it('replaces the dotted trail with a gliding bird and a stable exterior starfield', () => {
  const world = createWorld('low', 'kaleidoscope'), flow = initialFlow(); flow.streak = 30; flow.charge = 30;
  world.updateTunnel!(0, flow, true);
  const bird = world.scene.getObjectByName('kaleidoscope-paradise-bird')!;
  const stars = world.scene.getObjectByName('kaleidoscope-starfield') as THREE.Points;
  expect(world.scene.getObjectByName('kaleidoscope-trail')).toBeUndefined();
  expect(world.scene.getObjectByName('kaleidoscope-companions')).toBeUndefined();
  expect(stars.geometry.getAttribute('position').count).toBe(450);
  expect((stars.material as THREE.PointsMaterial).fog).toBe(false);
  world.bike.position.set(10, 80, -500); world.updateTunnel!(1, flow, false);
  expect(bird.visible).toBe(true); expect(bird.position.y).toBeGreaterThan(80);
  expect(stars.position).toEqual(world.bike.position);
  const before = bird.position.clone(); world.updateTunnel!(2, flow, false);
  expect(bird.position.y).not.toBe(before.y);
  world.bike.position.y -= 40; world.updateTunnel!(2, flow, false);
  expect(bird.position.y).toBeCloseTo(before.y - 40 + .7 * (Math.sin(1.44) - Math.sin(.72)) + .6 * (Math.sin(.328) - Math.sin(.164)));
  world.updateTunnel!(2, flow, true); const still = bird.position.clone();
  world.updateTunnel!(12, flow, true); expect(bird.position).toEqual(still);
  world.dispose();
});

it('actually brightens successive nearer ring instances as a light wave approaches', () => {
  const world = createWorld('low', 'kaleidoscope'), flow = initialFlow();
  world.bike.position.set(routeX(400), routeY(400) - 3.2, 110 - 400);
  const rings = world.scene.getObjectByName('kaleidoscope-rings') as THREE.InstancedMesh;
  const far = new THREE.Color(), near = new THREE.Color();
  world.updateTunnel!(1, flow, false);
  rings.getColorAt(72, far); rings.getColorAt(44, near); // 300 m and 160 m ahead
  expect(far.r + far.g + far.b).toBeGreaterThan(near.r + near.g + near.b);
  world.updateTunnel!(2, flow, false);
  rings.getColorAt(72, far); rings.getColorAt(44, near);
  expect(near.r + near.g + near.b).toBeGreaterThan(far.r + far.g + far.b);
  world.dispose();
});

it('flies the bird in only after thirty continuous seconds and requires a fresh streak after leaving', () => {
  const world = createWorld('low', 'kaleidoscope'), flow = initialFlow(), s = pose();
  const bird = world.scene.getObjectByName('kaleidoscope-paradise-bird')!;
  const tick = (seconds: number, outside = false) => {
    s.y = routeY(0) - 3.2 + (outside ? 40 : 0);
    for (let i = 0; i < Math.round(seconds * 60); i++) { s.elapsed += 1 / 60; stepFlow(flow, s, 1 / 60); }
    world.updateTunnel!(s.elapsed, flow, false);
  };
  world.updateTunnel!(0, flow, false); expect(bird.visible).toBe(false);
  tick(29.9); expect(bird.visible).toBe(false);
  tick(.2); expect(bird.visible).toBe(true);
  for (let i = 0; i < 21; i++) tick(.1);
  expect(bird.position.x - world.bike.position.x).toBeLessThan(7);
  const settled = bird.position.x; tick(.1, true); expect(bird.position.x).toBeGreaterThan(settled);
  for (let i = 0; i < 11; i++) tick(.1, true);
  expect(bird.visible).toBe(false);
  tick(29); expect(bird.visible).toBe(false); tick(1.1); expect(bird.visible).toBe(true);
  const position = bird.position.clone(); stepFlow(flow, s, 1 / 60, false); world.updateTunnel!(s.elapsed, flow, false); expect(bird.position).toEqual(position);
  world.updateTunnel!(0, initialFlow(), false); expect(bird.visible).toBe(false);
  world.dispose();
});
