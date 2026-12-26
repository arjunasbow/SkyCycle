import { expect, it } from 'vitest';
import * as T from 'three';
import { createWorld } from '../world';
import { DEFAULT_CALIBRATION, initialFlight } from '../flight';
import { CHAPTERS, chapterAt, distanceAt, initialFlow, stepLotusRide } from '../kaleidoscope';
import { PaceChallenge } from '../pace-challenge';
import { palaceView } from './camera';

function simulation() {
  const bike = initialFlight(),
    flow = initialFlow(),
    goal = new PaceChallenge(DEFAULT_CALIBRATION);
  flow.bloom = 0;
  return {
    bike,
    flow,
    goal,
    advance(to: number, effort: number) {
      while (goal.elapsed < to) stepLotusRide(goal, bike, flow, effort);
    },
  };
}

it('follows all six thresholds at the calibrated pace and caps ornamental response at goal', () => {
  const ride = simulation(),
    sprint = simulation(),
    below = simulation();
  for (const [chapter, t] of [0, 45, 90, 135, 180, 240].entries()) {
    ride.advance(t, 1);
    sprint.advance(t, 1.5);
    below.advance(t, 0.8);
    expect(CHAPTERS[chapterAt(distanceAt(ride.bike.z))]).toBe(CHAPTERS[chapter]);
    expect(sprint.flow.resonance).toBe(ride.flow.resonance);
    expect(sprint.bike.z).toBe(ride.bike.z);
    expect(below.bike.z).toBe(ride.bike.z);
  }
  expect(ride.flow.resonance).toBeGreaterThan(0.99);
  expect(below.flow.resonance).toBeLessThan(0.1);
  expect(ride.flow.ripple).toBe(240);
  expect(below.flow.ripple).toBeLessThan(0);
});

it.each(['tunnels', 'palace'] as const)(
  'bounds all active %s buffers through the route and disposes every inlay once',
  async (scenery) => {
    const world = createWorld('high', 'kaleidoscope', 'enhanced', true, scenery);
    const ride = simulation();
    const maps = await world.ready!;
    expect(maps.map((m) => m.name)).toEqual([
      'inlay',
      scenery === 'palace' ? 'rose' : 'prism',
      'harmony',
      'spiral',
      'nebula',
    ]);
    const disposed: string[] = [];
    maps.forEach((m) => m.addEventListener('dispose', () => disposed.push(m.name)));
    const seen = new Set<string>();
    for (let second = 0; second <= 300; second++) {
      ride.advance(second, 1);
      const { x, y, z } = ride.bike;
      world.bike.position.set(x, y, z);
      world.updateTunnel!(second, ride.flow, false);
      world.scene.traverseVisible((o) => {
        if (!(o instanceof T.InstancedMesh)) return;
        seen.add(o.name);
        if (o.count > o.instanceMatrix.count || (o.instanceColor && o.count > o.instanceColor.count)) {
          throw new Error(`${o.name} overflow at second ${second}`);
        }
      });
    }
    const expected =
      scenery === 'tunnels'
        ? ['tunnel-aurora', 'tunnel-prism', 'tunnel-liquid', 'tunnel-bloom', 'tunnel-starlace']
        : ['crystal-blossom', 'palace-gallery-1', 'peacock-fans', 'rose-passages', 'armillary'];
    for (const name of [...expected, 'mandala-jewels', 'lotus-whorl-2']) expect(seen.has(name), name).toBe(true);
    world.dispose();
    expect(disposed.sort()).toEqual(maps.map((m) => m.name).sort());
  }
);

it('holds the flower closed below goal and restores a clean opening vista on replay', () => {
  const world = createWorld('low', 'kaleidoscope', 'enhanced', true, 'palace');
  const ride = simulation();
  const cam = new T.PerspectiveCamera(60, 390 / 844, 0.3, 1700),
    look = new T.Vector3(),
    focus = new T.Vector3();
  ride.advance(299, 0.99);
  const { x, y, z } = ride.bike;
  world.bike.position.set(x, y, z);
  world.updateTunnel!(299, ride.flow, false);
  palaceView(ride.bike, cam, cam.position, look, focus, true, false, 'palace');
  const rays = world.scene.getObjectByName('lotus-evening-light')!;
  expect(rays.visible).toBe(true);
  expect(world.scene.getObjectByName('cosmic-dawn')!.visible).toBe(false);
  expect(cam.zoom).toBeLessThan(0.5);
  const fresh = simulation();
  world.bike.position.set(0, 45, 110);
  world.updateTunnel!(0, fresh.flow, false);
  palaceView(fresh.bike, cam, cam.position, look, focus, true, false, 'palace');
  expect(cam.zoom).toBeCloseTo(cam.aspect / 0.62);
  expect(world.scene.getObjectByName('kaleidoscope-lotus')!.visible).toBe(false);
  expect(world.scene.getObjectByName('palace-gatehouse')!.visible).toBe(true);
  world.dispose();
});

it('freezes decorative motion under reduced effects while retaining the earned opening', () => {
  const world = createWorld('medium', 'kaleidoscope'),
    ride = simulation();
  ride.advance(245, 1);
  const { x, y, z } = ride.bike;
  world.bike.position.set(x, y, z);
  world.updateTunnel!(245, ride.flow, true);
  const ring = world.scene.getObjectByName('mandala-petal-layer-1')!;
  const before = ring.rotation.z;
  world.updateTunnel!(247, ride.flow, true);
  expect(ring.rotation.z).toBe(before);
  world.updateTunnel!(247, ride.flow, false);
  expect(ring.rotation.z).not.toBe(before);
  ride.advance(282, 1);
  world.bike.position.set(ride.bike.x, ride.bike.y, ride.bike.z);
  world.updateTunnel!(282, ride.flow, true);
  expect(world.scene.getObjectByName('lotus-botanical-heart')!.userData.aperture).toBe(19);
  expect(world.scene.getObjectByName('cosmic-dawn')!.visible).toBe(true);
  world.dispose();
});
