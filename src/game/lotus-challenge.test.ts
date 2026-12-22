import { expect, it } from 'vitest';
import { InstancedMesh, Matrix4, Mesh, MeshBasicMaterial } from 'three';
import { DEFAULT_CALIBRATION, initialFlight } from './flight';
import { distanceAt, initialFlow, routeX, stepLotusRide } from './kaleidoscope';
import { LOTUS_DISTANCE } from './mandala-encounter';
import { PaceChallenge } from './pace-challenge';
import { createWorld } from './world';

function ride() {
  const quest = new PaceChallenge(DEFAULT_CALIBRATION), bike = initialFlight(), flow = initialFlow();
  const advance = (seconds: number, pace: number) => {
    const passes = [];
    for (let i = 0; i < seconds * 60; i++) {
      const pass = stepLotusRide(quest, bike, flow, pace);
      if (pass) passes.push(pass);
    }
    return passes;
  };
  return { quest, bike, flow, advance };
}

it('crosses each blue marker at its scoring tick and opens the lotus at exactly goal', () => {
  const { quest, bike, flow, advance } = ride();
  const world = createWorld('low', 'kaleidoscope');
  const markers = world.scene.getObjectByName('lotus-checkpoints') as InstancedMesh;
  expect(markers.geometry.type).toBe('OctahedronGeometry');
  const matrix = new Matrix4();
  expect(markers.count).toBe(9);
  for (let i = 0; i < markers.count; i++) {
    expect(advance(30, 1)).toEqual([{ index: i+1, percent: 100 }]);
    markers.getMatrixAt(i, matrix);
    expect(matrix.elements[12] - routeX(distanceAt(bike.z))).toBeCloseTo(5.8);
    expect(matrix.elements[14]).toBeCloseTo(bike.z);
    expect(quest.score).toBe(100 * (i+1));
    expect(flow.bloom).toBe(0);
  }
  advance(10, 0);
  expect(flow.bloom).toBeGreaterThan(0);
  expect(flow.bloom).toBeLessThan(1);
  advance(2, 0);
  expect(distanceAt(bike.z)).toBeCloseTo(LOTUS_DISTANCE);
  expect(flow.bloom).toBe(1);
  expect(flow.score).toBe(900);
  world.bike.position.set(bike.x, bike.y, bike.z);
  world.updateTunnel!(282, flow, true);
  expect(world.scene.getObjectByName('kaleidoscope-paradise-bird')!.visible).toBe(true);
  advance(17, 0);
  expect(flow.score).toBe(900);
  advance(1, 0);
  expect(bike.elapsed).toBe(300);
  expect(flow).toMatchObject({ bloom: 1, score: 1400 });
  world.bike.position.set(bike.x, bike.y, bike.z);
  world.updateTunnel!(300, flow, true);
  expect(markers.visible).toBe(false);
  expect(world.scene.getObjectByName('cosmic-dawn')!.visible).toBe(true);
  expect(world.scene.getObjectByName('dawn-sun')!.visible).toBe(true);
  expect(world.scene.getObjectByName('kaleidoscope-paradise-bird')!.visible).toBe(false);
  expect(world.scene.getObjectByName('kaleidoscope-lotus')!.visible).toBe(false);
  expect(world.scene.getObjectByName('kaleidoscope-rings')!.visible).toBe(false);
  const earth = world.scene.getObjectByName('dawn-earth') as Mesh;
  const position = earth.position.clone();
  world.updateTunnel!(300, flow, true);
  expect(earth.position).toEqual(position);
  const map = (earth.material as MeshBasicMaterial).map!;
  let released = 0;
  map.addEventListener('dispose', () => released++);
  advance(1, 1);
  expect(quest.score).toBe(1400);
  const heart = world.scene.getObjectByName('lotus-botanical-heart')!;
  expect(heart.userData.aperture).toBe(19);
  world.updateTunnel!(300, {...flow, bloom: 0}, false);
  expect(heart.userData.aperture).toBe(.35);
  expect(world.scene.getObjectByName('cosmic-dawn')!.visible).toBe(false);
  expect(world.scene.getObjectByName('kaleidoscope-lotus')!.visible).toBe(true);
  world.updateTunnel!(0, {...initialFlow(), bloom: 0}, false);
  expect(markers.visible).toBe(true);
  expect(world.scene.getObjectByName('kaleidoscope-rings')!.visible).toBe(true);
  world.updateTunnel!(0, initialFlow(), false);
  expect(markers.visible).toBe(false);
  world.dispose();
  expect(released).toBe(1);
});

it('stays clear of the closed flower below goal and ignores a late sprint', () => {
  const { quest, bike, flow, advance } = ride();
  advance(270, .9999);
  advance(30, 2);
  expect(quest.percent).toBe(99.9);
  expect(flow).toMatchObject({ bloom: 0, score: 0 });
  expect(distanceAt(bike.z)).toBeLessThan(LOTUS_DISTANCE - 100);
  expect(bike.speed).toBe(0);
});

it('awards the dawn bonus after recovery without retroactive marker points', () => {
  const { quest, flow, advance } = ride();
  advance(30, 0);
  advance(270, 1.2);
  expect(quest.percent).toBeGreaterThan(100);
  expect(flow).toMatchObject({ bloom: 1, score: 1300 });
});
