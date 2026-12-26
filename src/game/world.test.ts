import { expect, it } from 'vitest';
import * as THREE from 'three';
import { createWorld } from './world';
import { initialRace } from './race';
it('makes side balloons collectible and reuses one bounded hit-effect pool', () => {
  const world = createWorld('low');
  expect(world.targets).toHaveLength(26); expect(world.targetObjects).toHaveLength(26);
  expect(world.targets.filter(t => t.bonus && t.kind === 'balloon')).toHaveLength(6);
  world.celebrate(0); world.targets[0].hit = true; world.update(0, 1, .1);
  const pools: THREE.Points[] = []; world.scene.traverse(o => { if (o instanceof THREE.Points) pools.push(o); });
  expect(pools).toHaveLength(1); expect(pools[0].geometry.getAttribute('position').count).toBe(24);
  expect(world.targetObjects[0].visible).toBe(false); expect(pools[0].visible).toBe(true);
  world.update(1, 1, .9); expect(pools[0].visible).toBe(false);
  world.resetTargets(); expect(world.targetObjects[0].visible).toBe(true); world.dispose();
});
it('builds a road pack without flight targets and shows the timed finish only near the end', () => {
  const world = createWorld('low', 'road'), race = initialRace();
  expect(world.targets).toHaveLength(0); expect(world.propeller.visible).toBe(false);
  let riders = 0; world.scene.traverse(o => { if (o.name === 'simulated-racer') riders++; }); expect(riders).toBe(5);
  expect(world.scene.getObjectByName('race-road')).toBeInstanceOf(THREE.Mesh);
  world.updateRace!(race, true); expect(world.scene.getObjectByName('race-finish')!.visible).toBe(false);
  race.elapsed = 295; race.speed = 6; world.updateRace!(race, true);
  const finish = world.scene.getObjectByName('race-finish')!;
  expect(finish.visible).toBe(true); expect(finish.position.z).toBe(80);
  world.updateRace!(race, false); expect(finish.visible).toBe(false);
  race.elapsed = 300; world.updateRace!(race, true); expect(finish.position.z).toBe(110);
  world.dispose(); expect(world.scene.children).toHaveLength(0);
});
it('has an unobstructed space route with a lunar globe and a continuous ring plane', () => {
  const space = createWorld('low', 'space');
  expect(space.targets).toHaveLength(0);
  const get=(name:string)=>space.scene.getObjectByName(name);
  for(const name of ['background-asteroids','navigation-light','orbital-beacon','sputnik-companion','ring-ice','tranquillity-basin']) expect(get(name)).toBeUndefined();
  expect(get('starfield')).toBeInstanceOf(THREE.Points);
  expect((get('lunar-approach') as THREE.Mesh).geometry).toBeInstanceOf(THREE.SphereGeometry);
  expect((get('saturn-rings') as THREE.Mesh).geometry).toBeInstanceOf(THREE.RingGeometry);
  expect(get('saturn-rings')!.position).toEqual(get('saturn')!.position);
  const camera=new THREE.PerspectiveCamera(60,16/9,.3,1700);
  const show=(time:number)=>space.spaceView!(camera,space.bike,time,0,false,false);
  show(63); expect(get('lunar-approach')!.visible).toBe(true);
  show(85); expect(get('lunar-approach')!.visible).toBe(false);
  for(let t=85;t<=143;t++){
    show(t);
    expect(get('saturn-rings')!.visible).toBe(true);
  }
  show(165); expect(get('binary')!.visible).toBe(true);
  show(200); expect(get('spiral-galaxy')!.visible).toBe(true);
  show(245); expect(get('einstein-ring')!.visible).toBe(true);
  space.dispose(); expect(space.scene.children).toHaveLength(0);
});
