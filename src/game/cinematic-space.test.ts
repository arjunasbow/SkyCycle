import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createWorld, type Quality } from './world';
import { DEFAULT_CALIBRATION, initialFlight } from './flight';
import { PaceChallenge } from './pace-challenge';
import {
  BEACON_COUNT,
  stepOrbit,
  travelTime,
  distanceAt,
  orbitPose,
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
    const flight = initialFlight();
    for (let i = 0; i < 330; i++) {
      orbitPose(camera, world.bike, flight, i, 0);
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

it('uses only three crossings, with a quiet alternative at each one', () => {
  const world = createWorld('low', 'space');
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 1700);
  const jump = world.scene.getObjectByName('hyperspace')!;
  const show = (t: number, quiet = false) => world.spaceView!(camera, world.bike, t, 0, false, quiet);
  for (const time of [80, 150, 230]) {
    show(time);
    expect(jump.visible).toBe(true);
    show(time, true);
    expect(jump.visible).toBe(false);
    expect(world.scene.getObjectByName('interstellar-dusk')!.visible).toBe(true);
    show(time + 5);
    expect(jump.visible).toBe(false);
  }
  for (const time of [45, 120, 170, 300]) {
    show(time);
    expect(jump.visible).toBe(false);
  }
  world.dispose();
});

it('clears the route before each jump and carries the lit Sun through the lower left', () => {
  const world = createWorld('low', 'space');
  const f = initialFlight();
  const camera = new THREE.PerspectiveCamera(60, 844 / 390, 0.3, 1700);
  const show = (t: number) => {
    orbitPose(camera, world.bike, f, t, 0);
    world.spaceView!(camera, world.bike, t, 0, false, false);
    camera.updateMatrixWorld();
    world.scene.updateMatrixWorld();
  };
  const get = (name: string) => world.scene.getObjectByName(name)!;
  // Even the farthest points of these meshes have passed the camera
  // before they are retired. This also covers ultrawide displays.
  for (const [t, name] of [[74, 'lunar-approach'], [144, 'saturn-rings']] as const) {
    show(t);
    const bounds = new THREE.Box3().setFromObject(get(name), true);
    expect(bounds.min.z).toBeGreaterThan(camera.position.z);
  }
  for (const t of [75, 145, 225]) {
    show(t);
    for (const name of ['lunar-approach', 'saturn', 'shepherd', 'saturn-rings', 'spiral-galaxy',
      'magellanic-cloud', 'deep-field', 'binary', 'einstein-ring', 'hyperspace']) {
      expect(get(name).visible, name + ' at ' + t).toBe(false);
    }
    expect(get('starfield').visible).toBe(true);
  }
  const sun = get('first-light') as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  for (const aspect of [0.56, 1.78, 2.4]) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    let previous = new THREE.Vector3();
    for (let t = 20; t <= 42; t++) {
      show(t);
      const screen = sun.getWorldPosition(new THREE.Vector3()).project(camera);
      expect(screen.x).toBeLessThan(previous.x);
      expect(screen.y).toBeLessThan(previous.y);
      expect(sun.material.uniforms.fade.value).toBe(1);
      previous = screen;
    }
    expect(previous.x).toBeLessThan(-1);
    expect(previous.y).toBeLessThan(-1);
  }
  world.dispose();
});

it('runs both endings after scoring closes and restores orbit for replay and unlimited riding', () => {
  const world = createWorld('low', 'space', 'enhanced', true);
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 1700);
  const visible = (name: string) => world.scene.getObjectByName(name)!.visible;
  const show = (elapsed: number, post = 0, earned = false) => {
    orbitPose(camera, world.bike, initialFlight(), elapsed, post);
    world.update(elapsed, 1, 1 / 60, 80);
    world.spaceView!(camera, world.bike, elapsed, post, earned, false);
  };
  for (const [t, name] of [
    [0, 'Earth'],
    [45, 'Luna'],
    [85, 'Saturn'],
    [155, 'The Cosmic Ocean'],
    [235, 'The Einstein Ring'],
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
  for (let frame = 0; frame <= 180; frame++) {
    show(300, frame / 60);
    expect(visible('einstein-ring') && visible('distant-lens')).toBe(false);
  }
  show(300, spaceHold(0));
  expect(visible('last-spiral') && visible('distant-lens')).toBe(true);
  expect(visible('blue-marble')).toBe(false);
  show(300, 4.6, true);
  expect(world.bike.visible || visible('pale-blue-dot') || visible('einstein-ring')).toBe(false);
  show(300, 7, true);
  expect(visible('pale-blue-dot')).toBe(true);
  show(300, spaceHold(HOME_TARGETS), true);
  expect(visible('blue-marble') && visible('first-light')).toBe(true);
  expect(world.bike.visible).toBe(false);
  for (const t of [311, 312, 313, 314, 315]) {
    show(t);
    const outgoing = visible('last-spiral') || visible('distant-lens');
    const incoming = visible('blue-marble') || visible('lunar-approach') || visible('orbital-observatory');
    expect(outgoing && incoming).toBe(false);
  }
  for (const t of [0, SCENIC_LOOP, SCENIC_LOOP * 3]) {
    show(t);
    expect(world.bike.visible && visible('orbital-observatory')).toBe(true);
  }
  world.dispose();
});

it('keeps forward motion and a level bike through coasting, surges and jump boundaries', () => {
  for (const cadence of [0, 0.9, 1, 1.5, -1]) {
    const f = initialFlight();
    let previous = 0;
    for (let i = 1; i <= 18000; i++) {
      const effort = cadence < 0 ? (i % 600 < 300 ? 0 : 1.5) : cadence;
      stepOrbit(f, { steer: 0, pitch: 0 }, effort, true);
      f.elapsed = i / 60;
      const t = travelTime(f);
      const distance = distanceAt(t);
      if (distance <= previous || distance - previous > 0.8) throw new Error('Discontinuous flight at ' + t);
      previous = distance;
      if ([80, 150, 230, 300].includes(f.elapsed)) expect(t).toBe(f.elapsed);
    }
    expect(f.y).toBe(45);
    expect(f.x).toBe(0);
    expect(f.heading).toBe(0);
  }
});

it('flies through a fixed scene and allows effort and steering to change the view', () => {
  const world = createWorld('low', 'space');
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 1700);
  const fixed = ['lunar-approach', 'saturn', 'saturn-rings', 'spiral-galaxy', 'einstein-ring'].map(
    (name) => world.scene.getObjectByName(name)!,
  );
  const f = initialFlight();
  const pose = (t: number) => {
    orbitPose(camera, world.bike, f, t, 0);
    world.spaceView!(camera, world.bike, t, 0, false, false);
    world.scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    return fixed.map((o) => o.matrixWorld.clone());
  };
  const initial = pose(0);
  for (const t of [29, 45, 65, 112, 137, 182, 214, 274, 299]) expect(pose(t)).toEqual(initial);
  pose(45);
  const alignment = fixed[0].position.clone().project(camera).x;
  const slow = initialFlight();
  for (let i = 0; i < 2700; i++) {
    stepOrbit(f, { steer: 1, pitch: 0 }, 1.4, false);
    stepOrbit(slow, { steer: 0, pitch: 0 }, 0.5, false);
  }
  expect(travelTime(f)).toBeGreaterThan(travelTime(slow));
  expect(pose(45)).toEqual(initial);
  expect(fixed[0].position.clone().project(camera).x).toBeLessThan(alignment);
  expect(camera.rotation.z).toBe(0);
  world.dispose();
});
