import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createWorld, type Quality } from './world';
import { initialValleyCompanion, stepValleyCompanion } from './valley-companion';
import {
  initialFlight,
  assistedSteering,
  stepFlight,
  collectTargets,
  courseEffortHint,
  wrapCourse,
} from './flight';
import { HOME_TARGETS, homecoming, locationAt, spaceHold, SCENIC_LOOP } from './orbit/journey';

it.each<Quality>(['low', 'medium', 'high'])(
  'retains the bike and releases the whole voyage at %s',
  async (quality) => {
    const world = createWorld(quality, 'space', 'enhanced', true);
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 1700);
    expect(world.bike.name).toBe('cinematic-space-bike');
    expect(world.bike.getObjectByName('rocket-thrusters')).toBeDefined();
    expect(world.bike.getObjectByName('winged-wheel')).toBeDefined();
    expect(world.propeller.visible).toBe(false);
    const shoe = world.bike.getObjectByName('rider-shoe-1')!,
      before = shoe.position.clone();
    world.update(1, 1, 1 / 60, 80);
    expect(shoe.position).not.toEqual(before);
    const geometry = new Set<THREE.BufferGeometry>(),
      materials = new Set<THREE.Material>(),
      instances: THREE.InstancedMesh[] = [];
    let count = 0;
    world.scene.traverse((o) => {
      count++;
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        geometry.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
      }
      if (o instanceof THREE.InstancedMesh) instances.push(o);
    });
    const textures = await world.ready!;
    const spies = [...geometry, ...materials, ...instances, ...textures].map((resource) =>
      vi.spyOn(resource, 'dispose'),
    );
    const state = initialValleyCompanion();
    for (let i = 0; i < 330; i++) {
      world.updateSpace!(i, state, false);
      world.update(i, 1, 1 / 60, 80);
      world.spaceView!(camera, world.bike, i, 0, false, false);
    }
    let after = 0;
    world.scene.traverse(() => after++);
    expect(after).toBe(count);
    world.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledOnce();
  },
);

it('allows laps and missed beacons while following half-second, rounded 50 W guidance', () => {
  const world = createWorld('low', 'space');
  const flight = initialFlight();
  let effort = 0,
    hits = 0,
    score = 0,
    laps = 0;
  for (let tick = 0; tick < 300 * 60; tick++) {
    const prev = { ...flight };
    const next = world.targets.find((t) => !t.bonus && !t.hit && t.z < flight.z);
    if (tick % 30 === 0) effort = Math.round(50 * courseEffortHint(flight, next)) / 50;
    stepFlight(flight, { steer: assistedSteering(flight, world.targets), pitch: 0 }, effort, 1 / 60);
    score += collectTargets(prev, flight, world.targets, () => hits++);
    if (wrapCourse(flight, world.targets)) laps++;
  }
  expect(laps).toBe(2);
  expect(score).toBeGreaterThan(5200);
  expect(hits).toBeGreaterThan(2 * HOME_TARGETS);
  expect(homecoming(HOME_TARGETS - 1)).toBe(false);
  expect(homecoming(HOME_TARGETS)).toBe(true);
  world.dispose();
});

it('runs both endings after scoring closes and restores orbit for replay and unlimited riding', () => {
  const world = createWorld('low', 'space', 'enhanced', true);
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 1700);
  const visible = (name: string) => world.scene.getObjectByName(name)!.visible;
  const show = (elapsed: number, post = 0, earned = false) => {
    world.bike.position.set(0, 45, 110);
    world.update(elapsed, 1, 1 / 60, 80);
    world.spaceView!(camera, world.bike, elapsed, post, earned, false);
  };
  for (const [t, name] of [
    [0, 'Earth'],
    [45, 'Luna'],
    [80, 'The Asteroid Belt'],
    [120, 'Saturn'],
    [170, 'The Stellar Nursery'],
    [230, 'The Cosmic Ocean'],
  ] as const) {
    expect(locationAt(t)).toEqual({ title: name, subtitle: expect.any(String), age: 0 });
  }
  show(300);
  const lens = world.scene.getObjectByName('einstein-ring')!;
  const finish = lens.position.clone();
  show(300, 0.001, true);
  expect(lens.position.distanceTo(finish)).toBeLessThan(0.001);
  show(300, 0.001, false);
  expect(lens.position.distanceTo(finish)).toBeLessThan(0.001);
  show(300, spaceHold(0));
  expect(visible('last-spiral') && visible('einstein-ring')).toBe(true);
  expect(visible('blue-marble')).toBe(false);
  expect(world.targetObjects.every((o) => !o.visible)).toBe(true);
  show(300, 4.6, true);
  expect(world.bike.visible || visible('pale-blue-dot') || visible('einstein-ring')).toBe(false);
  show(300, 7, true);
  expect(visible('pale-blue-dot')).toBe(true);
  show(300, spaceHold(HOME_TARGETS), true);
  expect(visible('blue-marble') && visible('first-light')).toBe(true);
  expect(world.bike.visible).toBe(false);
  for (const t of [0, SCENIC_LOOP, SCENIC_LOOP * 3]) {
    show(t);
    expect(world.bike.visible && visible('orbital-observatory')).toBe(true);
    expect(world.targetObjects[0].visible).toBe(true);
  }
  world.dispose();
});

it('earns Sputnik after 30 active route seconds, loses it outside and resets the wait', () => {
  const world = createWorld('low', 'space'),
    state = initialValleyCompanion(),
    pose = initialFlight(),
    satellite = world.scene.getObjectByName('sputnik-companion')!;
  for (let i = 0; i < 1799; i++) stepValleyCompanion(state, pose, pose, world.targets, 1 / 60);
  world.updateSpace!(29.9, state, false);
  expect(satellite.visible).toBe(false);
  stepValleyCompanion(state, pose, pose, world.targets, 1 / 60);
  world.updateSpace!(30, state, false);
  expect(satellite.visible).toBe(true);
  for (let i = 1; i < 150; i++) world.updateSpace!(30 + i / 60, state, false);
  const paused = satellite.position.clone(),
    rotation = satellite.quaternion.clone();
  world.updateSpace!(32.483333333333334, state, false);
  expect(satellite.position.distanceTo(paused)).toBeLessThan(1e-8);
  expect(satellite.quaternion.angleTo(rotation)).toBeLessThan(1e-6);
  stepValleyCompanion(state, pose, { ...pose, y: 100 }, world.targets, 1 / 60);
  for (let i = 0; i < 70; i++) world.updateSpace!(33 + i / 60, state, false);
  expect(satellite.visible).toBe(false);
  for (let i = 0; i < 1799; i++) stepValleyCompanion(state, pose, pose, world.targets, 1 / 60);
  world.updateSpace!(63, state, false);
  expect(satellite.visible).toBe(false);
  stepValleyCompanion(state, pose, pose, world.targets, 1 / 60);
  world.updateSpace!(64, state, true);
  expect(satellite.visible).toBe(true);
  const quiet = satellite.position.clone();
  world.updateSpace!(84, state, true);
  expect(satellite.position).toEqual(quiet);
  world.resetSpace!();
  expect(satellite.visible).toBe(false);
  world.dispose();
});

it('keeps the path to the bike clear above the basin and under both arches', () => {
  const world = createWorld('medium', 'space');
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 1700);
  const terrain = world.scene.getObjectByName('tranquillity-basin')!;
  const belt = world.scene.getObjectByName('background-asteroids')!.parent!;
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(), 0, 34);
  for (let t = 51; t < 122; t += 0.5) {
    world.spaceView!(camera, world.bike, t, 0, false, false);
    const group = t < 80 ? terrain : belt;
    group.updateWorldMatrix(true, true);
    for (const x of [-0.11, 0, 0.11]) {
      ray.ray.direction.set(x, -0.25, -1).normalize();
      expect(ray.intersectObject(group, true).length, 'obstruction at ' + t).toBe(0);
    }
  }
  world.dispose();
});
