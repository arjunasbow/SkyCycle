import { expect, it } from 'vitest';
import * as THREE from 'three';
import { createWorld } from './world';
import { MANDALA_DISTANCE, mandalaGapAt, LOTUS_DISTANCE, lotusGapAt, lotusDistanceAt } from './mandala-encounter';
import { JOURNEY_LENGTH, initialFlow, routeX, routeY } from './kaleidoscope';
import { cyclingCadence } from './tunnel-rider';
import type { BikeState } from '../bike/types';
import { andromedaTexture } from './andromeda';
it('opens the tunnel about fifteen seconds before the mandala and restores it after passage on every lap', () => {
  for (const lap of [0, 1, 10]) {
    const centre = MANDALA_DISTANCE + lap * JOURNEY_LENGTH;
    expect(mandalaGapAt(centre - 400)).toBe(0);
    expect(mandalaGapAt(centre - 300)).toBe(1);
    expect(mandalaGapAt(centre)).toBe(1);
    expect(mandalaGapAt(centre + 190)).toBe(0);
    const world = createWorld('low', 'kaleidoscope'), flow = initialFlow();
    world.bike.position.set(routeX(centre), routeY(centre) - 3.2, 110 - centre); world.updateTunnel!(60, flow, false);
    const mandala = world.scene.getObjectByName('kaleidoscope-mandala')!;
    expect(mandala.position.x).toBeCloseTo(routeX(centre)); expect(mandala.position.y).toBeCloseTo(routeY(centre));
    const rings = world.scene.getObjectByName('kaleidoscope-rings') as THREE.InstancedMesh;
    const matrix = new THREE.Matrix4(); rings.getMatrixAt(12, matrix);
    expect(new THREE.Vector3().setFromMatrixScale(matrix).x).toBeLessThan(.01);
    const galaxy = world.scene.getObjectByName('kaleidoscope-side-galaxy')!;
    expect(galaxy.position.x - mandala.position.x).toBeGreaterThan(100);
    expect(world.scene.getObjectByName('mandala-open-centre')).toBeDefined();
    world.dispose();
  }
});
it('keeps the detailed rider pedalling in opposite phases, and freezes or resets without jumps', () => {
  const world = createWorld('low', 'kaleidoscope');
  const left = world.bike.getObjectByName('rider-shoe--1')!, right = world.bike.getObjectByName('rider-shoe-1')!;
  const initial = left.position.clone();
  world.update(1, 1, .1, 60);
  expect(left.position.equals(initial)).toBe(false);
  expect(left.position.y + right.position.y).toBeCloseTo(1.9);
  const moving = left.position.clone(); world.update(2, 1, 0, 80); expect(left.position).toEqual(moving);
  world.update(3, 1, .1, 0); expect(left.position).toEqual(moving);
  world.resetTargets(); expect(left.position).toEqual(initial);
  expect(world.bike.name).toBe('The Wiesenau Flyer');
  expect(world.bike.getObjectByName('Leather flying coat, cap and brass goggles')).toBeInstanceOf(THREE.Mesh);
  expect(world.bike.getObjectByName('Silk muffler')).toBeInstanceOf(THREE.Mesh);
  const wings = world.bike.getObjectByName('Brass nacelle and leather panniers') as THREE.Mesh;
  wings.geometry.computeBoundingBox();
  expect(wings.geometry.boundingBox!.min.x).toBeLessThan(-2.4);
  expect(wings.geometry.boundingBox!.max.x).toBeGreaterThan(2.4);
  expect(world.propeller.name).toBe('Walnut propeller');
  world.dispose();
});
it('uses only fresh cadence while connected and a bounded estimate for power-only input', () => {
  const state = { status: 'connected', sample: { cadence: 80, cadenceAt: 1000, timestamp: 1000 } } as BikeState;
  expect(cyclingCadence(state, 1100, 90)).toBe(80);
  expect(cyclingCadence(state, 5000, 90)).toBe(0);
  expect(cyclingCadence({ ...state, status: 'disconnected' }, 1100, 90)).toBe(0);
  expect(cyclingCadence({ ...state, sample: { timestamp: 1000 } }, 1100, 90)).toBe(90);
  expect(cyclingCadence({ ...state, sample: { timestamp: 1000 } }, 1100, 300)).toBe(150);
});
it('uses curved, smoothly shaded individual feathers with bounded quality-scaled detail', () => {
  for (const quality of ['low', 'high'] as const) {
    const world = createWorld(quality, 'kaleidoscope');
    const wing = world.scene.getObjectByName('paradise-wing-1') as THREE.InstancedMesh;
    expect(wing.count).toBe(quality === 'low' ? 8 : 14);
    const positions = wing.geometry.getAttribute('position'); let min = Infinity, max = -Infinity;
    for (let i = 0; i < positions.count; i++) { min = Math.min(min, positions.getY(i)); max = Math.max(max, positions.getY(i)); }
    expect(max - min).toBeGreaterThan(.1); expect(wing.geometry.getAttribute('normal')).toBeDefined();
    expect(world.scene.getObjectByName('paradise-crest')).toBeDefined(); world.dispose();
  }
});

it('opens a separate lotus approach, retains its centre until passed, and wraps the gap smoothly across laps', () => {
  expect(lotusGapAt(0)).toBe(0);
  for (const lap of [0, 1, 5]) {
    const centre = LOTUS_DISTANCE + lap * JOURNEY_LENGTH;
    expect(lotusGapAt(centre - 400)).toBe(0); expect(lotusGapAt(centre - 300)).toBe(1);
    expect(lotusGapAt(centre + 100)).toBe(1); expect(lotusGapAt(centre + 190)).toBe(0);
    expect(lotusDistanceAt(centre + 100)).toBe(centre);
  }
  expect(lotusGapAt(JOURNEY_LENGTH - .001)).toBeCloseTo(lotusGapAt(JOURNEY_LENGTH + .001), 5);
  const world = createWorld('low', 'kaleidoscope');
  const flower = world.scene.getObjectByName('kaleidoscope-lotus')!;
  const whorls = [0,1,2].map(i=>flower.getObjectByName('lotus-whorl-'+i) as THREE.InstancedMesh);
  expect(whorls.map(layer=>layer.count)).toEqual([16,12,10]);
  expect(whorls[0].geometry).not.toBeInstanceOf(THREE.SphereGeometry);
  expect(whorls[0].geometry.getAttribute('normal')).toBeDefined();
  world.bike.position.set(routeX(LOTUS_DISTANCE), routeY(LOTUS_DISTANCE) - 3.2, 110 - LOTUS_DISTANCE);
  world.updateTunnel!(140, initialFlow(), true);
  const m = new THREE.Matrix4();
  for(const layer of whorls) for(let j=0;j<layer.count;j++) {
    layer.getMatrixAt(j,m);
    expect(Math.hypot(m.elements[12],m.elements[13])).toBeGreaterThan(20);
  }
  world.dispose();
});

it('parts the botanical seed head into a clear central passage, even without flow charge', () => {
  const world = createWorld('low', 'kaleidoscope'), flow = initialFlow();
  const update = (ahead: number) => { const d = LOTUS_DISTANCE - ahead; world.bike.position.set(routeX(d), routeY(d) - 3.2, 110 - d); world.updateTunnel!(130, flow, true); };
  update(300);
  const heart = world.scene.getObjectByName('lotus-botanical-heart')!;
  expect(heart.userData.aperture).toBeLessThan(1);
  expect(world.scene.getObjectByName('lotus-stamens')).toBeDefined();
  expect(world.scene.getObjectByName('lotus-inner-petal-crown')).toBeDefined();
  update(40); expect(heart.userData.aperture).toBeCloseTo(19);
  const pod = world.scene.getObjectByName('lotus-seed-pod') as THREE.Mesh, vertices = pod.geometry.getAttribute('position');
  for (let i = 0; i < vertices.count; i++) expect(Math.hypot(vertices.getX(i), vertices.getY(i))).toBeGreaterThan(18.99);
  const seeds = world.scene.getObjectByName('lotus-seed-pits') as THREE.InstancedMesh, matrix = new THREE.Matrix4(), position = new THREE.Vector3();
  for (let i = 0; i < seeds.count; i++) { seeds.getMatrixAt(i, matrix); position.setFromMatrixPosition(matrix); expect(Math.hypot(position.x, position.y)).toBeGreaterThan(19.6); }
  update(-20); expect(heart.userData.aperture).toBeCloseTo(19);
  world.dispose();
});
it('generates a bounded soft stellar disk with a warm core, transparent edges and dusty variation', () => {
  for (const quality of ['low', 'medium', 'high'] as const) {
    const texture = andromedaTexture(quality), { width, height } = texture.image, data = texture.image.data!;
    expect(width).toBe(quality === 'low' ? 128 : quality === 'medium' ? 256 : 384); expect(height).toBe(width);
    const centre = (Math.floor(height / 2) * width + Math.floor(width / 2)) * 4;
    expect(data[centre]).toBeGreaterThan(data[centre + 2]); expect(data[centre + 3]).toBeGreaterThan(200); expect(data[3]).toBe(0);
    const sample = (x: number, y: number) => { const i = ((Math.floor(y * .5 * height + height / 2)) * width + Math.floor(x * .5 * width + width / 2)) * 4; return data[i] + data[i + 1] + data[i + 2]; };
    expect(sample(.35, 0)).not.toBe(sample(0, .35)); texture.dispose();
  }
});
it('releases the generated galaxy texture when switching worlds', () => {
  const world = createWorld('low', 'kaleidoscope');
  const disk = world.scene.getObjectByName('andromeda-dusty-disk') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  expect(disk.material.map).toBeInstanceOf(THREE.DataTexture);
  let disposed = 0; disk.material.map!.addEventListener('dispose', () => disposed++); world.dispose(); expect(disposed).toBe(1);
});
