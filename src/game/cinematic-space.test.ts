import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createWorld, type Quality } from './world';
import { initialValleyCompanion } from './valley-companion';
import { DEFAULT_CALIBRATION } from './flight';
import { PaceChallenge } from './pace-challenge';
import {
  BEACON_COUNT,
  stepSputnik,
  HOME_TARGETS,
  homecoming,
  locationAt,
  spaceHold,
  SCENIC_LOOP,
} from './orbit/journey';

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

it('scores ten independent legs, including the last tick, with no aiming or surplus carryover', () => {
  const challenge = new PaceChallenge(DEFAULT_CALIBRATION, BEACON_COUNT);
  const legs = [75, 45, 50, 50, 45, 50, 50, 45, 50, 50];
  for (const [i, watts] of legs.entries()) {
    expect(challenge.stretchPercent).toBeUndefined();
    for (let tick = 0; tick < 1800; tick++) {
      // The final leg recovers from a slow first half.
      const power = i < 9 ? watts : tick < 900 ? 40 : 60;
      const checkpoint = challenge.step(power / 50);
      if (tick === 899 && i === 9) expect(challenge.stretchPercent).toBe(80);
      if (tick === 1799) expect(checkpoint).toEqual({ index: i + 1, percent: watts * 2 });
      else if (checkpoint) throw new Error('Early checkpoint');
    }
    expect(homecoming(challenge.cleared)).toBe(i === 9);
  }
  expect(challenge.elapsed).toBe(300);
  expect(challenge.cleared).toBe(HOME_TARGETS);
  expect(challenge.score).toBe(700);
  for (let tick = 0; tick < 1800; tick++) challenge.step(2);
  expect(challenge.score).toBe(700);
});

it('anchors the paired lights to the chase camera and keeps scenic rides clear', () => {
  const world = createWorld('low', 'space');
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 1700);
  const stations = world.scene.getObjectsByProperty('name', 'orbital-beacon');
  expect(stations).toHaveLength(2);
  const show = (time: number, quiet = false, arcade = true) => {
    world.spaceView!(camera, world.bike, time, 0, false, quiet, arcade);
    camera.updateMatrixWorld();
    return stations.map((o) => o.getWorldPosition(new THREE.Vector3()).project(camera).x);
  };
  const bearings = show(27);
  expect(bearings[0]).toBeCloseTo(-bearings[1]);
  camera.position.set(45, 200, -2200);
  camera.rotation.set(0.25, 1, 0.2);
  expect(show(27)[0]).toBeCloseTo(bearings[0]);
  expect(show(29)[1]).toBeGreaterThan(bearings[1]);
  show(29, false, false);
  expect(stations.every((o) => !o.visible)).toBe(true);
  const jump = world.scene.getObjectByName('hyperspace')!;
  for (const t of [80, 120, 170, 230]) {
    show(t);
    expect(jump.visible).toBe(true);
    show(t, true);
    expect(jump.visible).toBe(false);
    show(t + 3);
    expect(jump.visible).toBe(false);
  }
  show(45);
  expect(jump.visible).toBe(false);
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
  expect(!visible('orbital-beacon')).toBe(true);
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
    expect(visible('orbital-beacon')).toBe(false);
  }
  world.dispose();
});

it('earns Sputnik after 30 seconds of pedalling, loses it when coasting and resets the wait', () => {
  const world = createWorld('low', 'space'),
    state = initialValleyCompanion(),
    satellite = world.scene.getObjectByName('sputnik-companion')!;
  for (let i = 0; i < 1799; i++) stepSputnik(state, true);
  world.updateSpace!(29.9, state, false);
  expect(satellite.visible).toBe(false);
  stepSputnik(state, true);
  world.updateSpace!(30, state, false);
  expect(satellite.visible).toBe(true);
  for (let i = 1; i < 150; i++) world.updateSpace!(30 + i / 60, state, false);
  const paused = satellite.position.clone(),
    rotation = satellite.quaternion.clone();
  world.updateSpace!(32.483333333333334, state, false);
  expect(satellite.position.distanceTo(paused)).toBeLessThan(1e-8);
  expect(satellite.quaternion.angleTo(rotation)).toBeLessThan(1e-6);
  stepSputnik(state, false);
  for (let i = 0; i < 70; i++) world.updateSpace!(33 + i / 60, state, false);
  expect(satellite.visible).toBe(false);
  for (let i = 0; i < 1799; i++) stepSputnik(state, true);
  world.updateSpace!(63, state, false);
  expect(satellite.visible).toBe(false);
  stepSputnik(state, true);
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
