import * as THREE from 'three';
import { addKaleidoscope } from './kaleidoscope-scene';
import { propellerBike } from './amber/flyer';
import { createDetailedCyclingRig } from './tunnel-rider';
import { upgradeRoadBike } from './cinematic-bike';
import type { FlowState, Scenery } from './kaleidoscope';
import { BALLOON_OFFSET_Y, BALLOON_RADII, createCourse, type Target } from './flight';
import { beacons, suit } from './orbit/craft';
import { addSpaceScenery } from './space';
import { addSputnik } from './sputnik';
import { addRoadScenery } from './road';
import { addEnhancedValley } from './enhanced-valley';
import { addValleyWildlife } from './valley-wildlife';
import { addValleyRace, nearValleyRace } from './valley-race';
import type { ValleyCompanionState } from './valley-companion';
import type { RaceState } from './race';
export type Quality = 'low' | 'medium' | 'high';
export type ValleyStyle = 'classic' | 'enhanced';
export const parseValleyStyle = (value: string | null): ValleyStyle => value === 'classic' ? 'classic' : 'enhanced';
export type Environment = 'valley' | 'space' | 'road' | 'kaleidoscope' | 'egypt';
export const riverX = (z: number) => -105 + Math.sin(z * .0034) * 65;
export function terrainHeight(x: number, z: number) {
  const d = Math.abs(x - riverX(z));
  return Math.max(-2, (Math.sin(x * .017 + z * .003) * 6 + Math.cos(z * .011) * 4) * Math.min(1, d / 90) + Math.max(0, d - 220) * .2 - 2);
}
const colors = { ground: 0x96af7c, tree: 0x466e55, trunk: 0x716b4d, water: 0x62aaa3, roof: 0xbc7054, cream: 0xece1bb, gold: 0xf5b54b };
export interface World {
  ready?: Promise<THREE.Texture[]>;
  spaceView?: ReturnType<typeof addSpaceScenery>['view'];
  updateEgypt?: (time: number, result: import('./egypt-challenge').EgyptResult | undefined, reduced: boolean, effort?: number) => void;
  scene: THREE.Scene; bike: THREE.Group; propeller: THREE.Group; wheels: THREE.Mesh[]; targets: Target[]; targetObjects: THREE.Object3D[]; updateSpace?: (time: number, state: ValleyCompanionState, reduced: boolean) => void; resetSpace?: () => void; updateValley?: (time: number, state: ValleyCompanionState, reduced: boolean) => void; resetValley?: () => void; updateTunnel?: (time: number, flow: FlowState, reduced: boolean) => void; updateRace?: (race: RaceState, timed: boolean, dt?: number) => void; update: (time: number, thrust: number, dt: number, cadence?: number) => void; resetTargets: () => void; celebrate: (index: number) => void; dispose: () => void; }
export function createWorld(quality: Quality, environment: Exclude<Environment, 'egypt'> = 'valley', valleyStyle: ValleyStyle = 'enhanced', cinematic = false, scenery: Scenery = 'tunnels'): World {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc6dcd3); scene.fog = new THREE.Fog(0xc6dcd3, 220, quality === 'low' ? 1050 : 1550);
  scene.add(new THREE.HemisphereLight(0xfff2dc, 0x68816a, 2.4));
  const sun = new THREE.DirectionalLight(0xffe6bd, 2.6); sun.position.set(-350, 600, 160); scene.add(sun);
  if (environment === 'kaleidoscope') {
    const route = addKaleidoscope(scene, quality, scenery);
    const flyer = propellerBike(scene, quality);
    let reduced = false;
    return {
      scene, bike: flyer.bike, wheels: flyer.wheels, propeller: flyer.propeller, ready: route.ready,
      targets: [], targetObjects: [], celebrate() {}, resetTargets: flyer.reset,
      updateTunnel(time, flow, quiet) {
        reduced = quiet;
        route.update(time, flyer.bike.position, flow, quiet);
      },
      update(_time, thrust, dt, cadence) {
        const rpm = cadence ?? (thrust > .01 ? 80 * Math.min(1.5, thrust) : 0);
        flyer.update(dt, rpm, thrust, reduced);
      },
      dispose() {
        route.dispose();
        disposeScene(scene);
      },
    };
  }
  const material = (color: number, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
  const groundMat = material(colors.ground), treeMat = material(colors.tree), trunkMat = material(colors.trunk), roofMat = material(colors.roof), creamMat = material(colors.cream), goldMat = material(colors.gold), rockMat = material(0x8d9b88);
  const box = new THREE.BoxGeometry(1, 1, 1), cone = new THREE.ConeGeometry(1, 1, 5), sphere = new THREE.IcosahedronGeometry(1, 1);
  const mesh = (geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, parent: THREE.Object3D = scene) => {
    const m = new THREE.Mesh(geometry, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m;
  };
  // Scenery is independent of the bike, targets and flight model.
  let animateScenery = (_time: number) => {};
  if (environment === 'valley' && valleyStyle === 'classic' && !cinematic) {
  const terrain = new THREE.PlaneGeometry(1500, 3100, quality === 'low' ? 55 : 90, quality === 'low' ? 90 : 150); terrain.rotateX(-Math.PI / 2); terrain.translate(0, 0, -1200);
  const pos = terrain.getAttribute('position'); const vertexColors = [];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), h = terrainHeight(x, z); pos.setY(i, h); const c = new THREE.Color(colors.ground); c.offsetHSL(.015 * Math.sin(z), -.02, Math.sin(x * .03 + z * .02) * .025); vertexColors.push(c.r, c.g, c.b); }
  terrain.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3)); terrain.computeVertexNormals();
  mesh(terrain, material(0xffffff, { vertexColors: true }), 0, 0, 0);
  const waterVertices: number[] = [], indices: number[] = [];
  for (let i = 0; i <= 160; i++) { const z = 350 - i * 20, x = riverX(z); waterVertices.push(x - 24, .15, z, x + 24, .15, z); if (i < 160) { const a = i * 2; indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const water = new THREE.BufferGeometry(); water.setAttribute('position', new THREE.Float32BufferAttribute(waterVertices, 3)); water.setIndex(indices); water.computeVertexNormals();
  const waterMat = material(colors.water, { side: THREE.DoubleSide }); mesh(water, waterMat, 0, 0, 0);
  animateScenery = time => { waterMat.color.setHSL(.48, .27, .53 + Math.sin(time * .5) * .008); };
  // Deterministic procedural artwork: no external asset downloads or textures.
  let seed = 57; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const dummy = new THREE.Object3D();
  const count = quality === 'low' ? 260 : quality === 'medium' ? 480 : 740;
  const trees = new THREE.InstancedMesh(cone, treeMat, count), trunks = new THREE.InstancedMesh(box, trunkMat, count); let index = 0;
  while (index < count) {
    const x = (random() - .5) * 1250, z = 300 - random() * 2950; if (Math.abs(x - riverX(z)) < 36 || Math.abs(x) < 35 || nearValleyRace(x,z,20)) continue;
    const size = 5 + random() * 8, y = terrainHeight(x, z);
    dummy.position.set(x, y + size * .8, z); dummy.rotation.set(0, random() * 6, 0); dummy.scale.set(size * .43, size * 1.4, size * .43); dummy.updateMatrix(); trees.setMatrixAt(index, dummy.matrix);
    dummy.position.y = y + size * .22; dummy.scale.set(.8, size * .6, .8); dummy.updateMatrix(); trunks.setMatrixAt(index++, dummy.matrix);
  }
  scene.add(trees, trunks);
  const mountains = new THREE.InstancedMesh(cone, rockMat, 72);
  for (let i = 0; i < 72; i++) {
    const side = i % 2 ? -1 : 1, z = 350 - Math.floor(i / 2) * 88, x = side * (490 + random() * 180), h = 110 + random() * 180;
    dummy.position.set(x, h * .38, z); dummy.rotation.set(0, random() * 6, 0); dummy.scale.set(110 + random() * 110, h, 100 + random() * 80); dummy.updateMatrix(); mountains.setMatrixAt(i, dummy.matrix);
    if (i % 3 === 0) mesh(cone, creamMat, x, h * .88, z, 30, h * .23, 28);
  } scene.add(mountains);
  for (let i = 0; i < 5; i++) {
    const z = -180 - i * 490, bridgeX = riverX(z);
    mesh(box, material(0xb0a183), bridgeX, 6, z, 70, 2, 10);
    for (const dz of [-5, 5]) { mesh(box, creamMat, bridgeX, 9, z + dz, 72, .8, .7); for (let j = -3; j <= 3; j++) mesh(box, creamMat, bridgeX + j * 11, 7.5, z + dz, .7, 4, .7); }
    for (const dx of [-20, 20]) mesh(box, rockMat, bridgeX + dx, 1, z, 5, 12, 12);
    for (let j = 0; j < 9; j++) {
      const x = 110 + random() * 110, hz = z + (random() - .5) * 160, y = terrainHeight(x, hz), scale = 6 + random() * 5;
      mesh(box, creamMat, x, y + scale * .45, hz, scale, scale * .9, scale * 1.2);
      const roof = mesh(cone, roofMat, x, y + scale * 1.2, hz, scale * .85, scale * .7, scale); roof.rotation.y = Math.PI / 4;
      mesh(box, treeMat, x, y + scale * .5, hz + scale * .61, scale * .2, scale * .35, .1);
    }
  }
  const clouds = new THREE.Group(); scene.add(clouds); const cloudMat = material(0xf5f0d9);
  for (let i = 0; i < 24; i++) { const x = (random() - .5) * 1700, y = 200 + random() * 130, z = 400 - random() * 3100; for (let j = 0; j < 3; j++) mesh(sphere, cloudMat, x + j * 20, y + (j === 1 ? 6 : 0), z, 28, 12 + random() * 9, 15); }
  }
  let seed = 57; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const enhanced = environment === 'valley' && (valleyStyle === 'enhanced' || cinematic) ? addEnhancedValley(scene, quality, terrainHeight, riverX, cinematic) : undefined;
  const valleyRace = environment === 'valley' ? addValleyRace(scene, quality, terrainHeight) : undefined;
  const wildlife = environment === 'valley' ? addValleyWildlife(scene, quality) : undefined;
  const space = environment === 'space' ? addSpaceScenery(scene, quality) : undefined;
  const beacon = space ? beacons() : undefined;
  const sputnik = space ? addSputnik(scene,quality) : undefined;
  const satellite = sputnik && scene.getObjectByName('sputnik-companion');
  let spaceReduced = false;
  const road = environment === 'road' ? addRoadScenery(scene, quality, cinematic) : undefined;
  const detailedFlight = (environment === 'valley' || environment === 'space') && cinematic;
  const balloonGeometry = detailedFlight ? new THREE.SphereGeometry(1, quality === 'low' ? 24 : 40, 20) : sphere;
  if (detailedFlight) {
    const pos=balloonGeometry.getAttribute('position'), colours=[];
    for(let i=0;i<pos.count;i++){
      const stripe=.88+.12*Math.pow(Math.abs(Math.cos(Math.atan2(pos.getZ(i),pos.getX(i))*6)),.2);
      colours.push(stripe,stripe,stripe);
    }
    balloonGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  }
  const balloonMaterial=(color:number)=>material(color,detailedFlight?{flatShading:false,vertexColors:true}:{});
  const wicker=detailedFlight?new THREE.MeshLambertMaterial({color:0x9b7850}):trunkMat;
  const ropeGeometry=detailedFlight?new THREE.CylinderGeometry(1,1,1,5):box;
  const balloonDetail=(group:THREE.Group,rx:number,ry:number,centerY:number,basketY:number,basketSize:number)=>{
    if(!detailedFlight)return;
    // Shared basket rails and four ropes retain the original target extents.
    for(const side of [-1,1])for(const layer of [-.5,.2,.9]){
      mesh(box,wicker,0,basketY+layer,basketSize*.5*side,basketSize,.18,.18,group);
      mesh(box,wicker,basketSize*.5*side,basketY+layer,0,.18,.18,basketSize,group);
    }
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const a=new THREE.Vector3(sx*basketSize*.42,basketY+1,sz*basketSize*.42),b=new THREE.Vector3(sx*rx*.25,centerY-ry*.88,sz*rx*.25),delta=b.clone().sub(a);
      const rope=mesh(ropeGeometry,creamMat,0,0,0,.045,delta.length(),.045,group);rope.position.copy(a).add(b).multiplyScalar(.5);rope.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    }
  };
  const targets = environment === 'road' ? [] : createCourse(), targetObjects: THREE.Object3D[] = [];
  const polishedGold = enhanced || detailedFlight ? new THREE.MeshStandardMaterial({ color: 0xffc65c, metalness: .45, roughness: .3, emissive: 0xb77a18, emissiveIntensity: .22 }) : goldMat;
  const ringGeo = new THREE.TorusGeometry(6.5, .45, detailedFlight ? 14 : enhanced ? 10 : 6, detailedFlight ? 64 : quality === 'low' ? 24 : 40);
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i], { x, y, z } = target;
    const group = new THREE.Group(); group.position.set(x, y, z); scene.add(group); targetObjects.push(group);
    if (beacon) { beacon(group,target); continue; }
    if (target.kind === 'ring') {
      mesh(ringGeo, polishedGold, 0, 0, 0, 1, 1, 1, group);
      for (let j = 0; j < 4; j++) { const angle = j * Math.PI / 2; mesh(sphere, creamMat, Math.sin(angle) * 6.5, Math.cos(angle) * 6.5, 0, .65, .65, .65, group); }
    } else {
      const balloonMat = balloonMaterial(i % 2 ? 0xe39668 : 0xd6b55c);
      mesh(balloonGeometry, balloonMat, 0, BALLOON_OFFSET_Y, 0, ...BALLOON_RADII, group); mesh(box, trunkMat, 0, -9, 0, 3.5, 2.5, 3.5, group);
      for (const dx of [-1.5, 1.5]) mesh(box, creamMat, dx, -6.5, 0, .12, 5, .12, group);
      balloonDetail(group,BALLOON_RADII[0],BALLOON_RADII[1],BALLOON_OFFSET_Y,-9,3.5);
    }
  }
  // Side balloons are collectible bonus targets too; they do not redirect auto-steering.
  for (let i = 0; i < (environment === 'road' ? 0 : 6); i++) {
    const x = (i % 2 ? -1 : 1) * (180 + random() * 100), y = 85 + random() * 60, z = -200 - i * 390;
    const group = new THREE.Group(); group.position.set(x, y, z); scene.add(group); targetObjects.push(group);
    targets.push({ x, y, z, radius: 13, hit: false, kind: 'balloon', bonus: true, balloonOffsetY: 0, balloonRadii: [13, 17, 13] });
    if (beacon) { beacon(group,targets[targets.length-1]); continue; }
    mesh(balloonGeometry, balloonMaterial(i % 2 ? 0xd89c74 : 0xe4cc8d), 0, 0, 0, 13, 17, 13, group); mesh(box, trunkMat, 0, -22, 0, 5, 4, 5, group); balloonDetail(group,13,17,0,-22,5);
  }
  // One reusable particle pool keeps hit feedback inexpensive on the phone.
  const burstPositions = new Float32Array(24 * 3), burstVelocity = new Float32Array(24 * 3);
  const burstGeometry = new THREE.BufferGeometry(); burstGeometry.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));
  burstGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);
  const burstMaterial = new THREE.PointsMaterial({ color: 0xffce65, size: 1.1, transparent: true, depthWrite: false });
  const burst = new THREE.Points(burstGeometry, burstMaterial); burst.visible = false; scene.add(burst); let burstAge = 0;
  const celebrate = (index: number) => {
    const target = targets[index]; burst.position.set(target.x, target.y + (target.kind === 'balloon' ? target.balloonOffsetY ?? BALLOON_OFFSET_Y : 0), target.z);
    burstPositions.fill(0); burstAge = 0; burst.visible = true; burstMaterial.opacity = 1;
    burstMaterial.color.setHex(target.kind === 'ring' ? 0xffce65 : space ? 0x79dfff : 0xf5ad83);
    for (let i = 0; i < burstVelocity.length; i++) burstVelocity[i] = (random() - .5) * 15;
    burstGeometry.getAttribute('position').needsUpdate = true;
  };
  const bike = new THREE.Group(); bike.scale.setScalar(2); scene.add(bike);
  const dark = material(0x294b43), metal = material(0xe8d9b1), orange = material(0xdf8459);
  const wheelGeo = new THREE.TorusGeometry(.65, .055, 6, 24), wheels: THREE.Mesh[] = [];
  for (const z of [-.95, .95]) { const wheel = mesh(wheelGeo, dark, 0, .72, z, 1, 1, 1, bike); wheel.rotation.y = Math.PI / 2; wheels.push(wheel); }
  function tube(a: number[], b: number[], radius: number, mat: THREE.Material, parent = bike) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), d = end.clone().sub(start);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, d.length(), 6), mat); m.position.copy(start.add(end).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); parent.add(m); return m;
  }
  for (const [a, b] of [[[0, .72, .95], [0, 1.65, .35]], [[0, 1.65, .35], [0, .72, -.05]], [[0, .72, -.05], [0, .72, .95]], [[0, .72, -.05], [0, 1.6, -.85]], [[0, 1.65, .35], [0, 1.6, -.85]], [[0, 1.8, -.9], [0, .72, -.95]]]) tube(a, b, .065, orange);
  mesh(box, dark, 0, 1.8, .37, .5, .12, .55, bike); tube([-.45, 1.94, -.85], [.45, 1.94, -.85], .05, metal);
  let tunnelRider: ReturnType<typeof createDetailedCyclingRig> | undefined;
  // Stylized rider: cream helmet, jacket and articulated legs.
  mesh(sphere, creamMat, 0, 2.85, -.15, .32, .35, .34, bike).name = 'rider-helmet'; tube([0, 1.9, .3], [0, 2.55, -.05], .24, treeMat).name = 'rider-torso';
  for (const side of [-1, 1]) { tube([side * .2, 2.5, -.05], [side * .4, 1.95, -.85], .08, creamMat); tube([side * .18, 1.92, .3], [side * .23, 1.35, -.1], .1, dark).name = `rider-thigh-${side}`; tube([side * .23, 1.35, -.1], [side * .25, .8, 0], .08, creamMat).name = `rider-shin-${side}`; }
  const propeller = new THREE.Group(); propeller.name = 'bike-rotor'; propeller.position.set(0, 1.5, -1.9); bike.add(propeller);
  let glow: THREE.MeshBasicMaterial | undefined;
  const exhausts: THREE.Group[] = [];
  if (space) {
    propeller.visible = false;
    const thrusters = new THREE.Group(); thrusters.name = 'rocket-thrusters'; bike.add(thrusters);
    const casing = new THREE.MeshStandardMaterial({ color: 0xc6d5df, metalness: .7, roughness: .3 });
    const nozzle = material(0x283b50);
    const plume = glow = new THREE.MeshBasicMaterial({ color: 0x39bfff, transparent: true, opacity: .65, blending: THREE.AdditiveBlending, depthWrite: false });
    const core = new THREE.MeshBasicMaterial({ color: 0xe1faff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
    const copper = new THREE.MeshStandardMaterial({color:0xe79543,roughness:.36,metalness:.48});
    const rim = new THREE.TorusGeometry(.298,.033,6,24);
    const enamel = new THREE.MeshStandardMaterial({color:0xfff9ea,metalness:.18});
    const bodyGeo = new THREE.CylinderGeometry(.23, .23, .85, 16);
    const nozzleGeo = new THREE.CylinderGeometry(.31, .18, .35, 16, 1, true);
    const flameGeo = new THREE.ConeGeometry(1, 1, 16);
    for (const side of [-1, 1]) {
      const x = side * .65;
      tube([0, 1.35, .45], [x, 1.35, .8], .07, metal, thrusters);
      mesh(bodyGeo, casing, x, 1.35, .95, 1, 1, 1, thrusters).rotation.x = Math.PI / 2;
      mesh(nozzleGeo, nozzle, x, 1.35, 1.45, 1, 1, 1, thrusters).rotation.x = Math.PI / 2;
      mesh(rim,copper,x,1.35,1.61,1,1,1,thrusters);
      mesh(rim,core,x,1.35,1.635,.76,.76,.74,thrusters);
      mesh(rim,copper,x,1.35,1.17,.77,.77,.84,thrusters);
      mesh(bodyGeo,enamel,x,1.35,.86,1.05,.48,1.05,thrusters).rotation.x=Math.PI/2;
      mesh(box,enamel,x+side*.22,1.53,1.12,.08,.42,.49,thrusters).rotation.z=-side*.51;
      const exhaust = new THREE.Group(); exhaust.name = `rocket-exhaust-${side}`; exhaust.position.set(x, 1.35, 1.63); thrusters.add(exhaust); exhausts.push(exhaust);
      mesh(flameGeo, plume, 0, 0, 1.17, .245, 2.34, .245, exhaust).rotation.x = Math.PI / 2;
      mesh(flameGeo, core, 0, 0, .62, .13, 1.24, .13, exhaust).rotation.x = Math.PI / 2;
      exhaust.scale.z = .18;
    }
  } else {
    tube([0, 1.5, -.85], [0, 1.5, -1.85], .1, metal);
    mesh(box, metal, 0, 0, 0, 2.4, .14, .12, propeller); mesh(sphere, orange, 0, 0, -.1, .18, .18, .2, propeller);
  }
  if (enhanced) {
    const chrome = new THREE.MeshStandardMaterial({ color: 0xd9e4df, metalness: .55, roughness: .28 });
    const hub = new THREE.CylinderGeometry(.12, .12, .34, 8);
    for (const z of [-.95, .95]) {
      const axle = mesh(hub, chrome, 0, .72, z, 1, 1, 1, bike); axle.rotation.z = Math.PI / 2;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        tube([0, .72, z], [0, .72 + Math.cos(a) * .61, z + Math.sin(a) * .61], .012, chrome);
      }
    }
    mesh(sphere, dark, 0, 2.85, -.42, .26, .1, .08, bike);
    mesh(box, orange, 0, 2.29, .19, .37, .46, .2, bike);
    for (const side of [-1, 1]) mesh(box, orange, side * 1.05, 0, 0, .28, .16, .14, propeller);
  }
  if ((environment === 'valley' || environment === 'space') && cinematic) {
    // Retain the flying bicycle's rotor while replacing its frame and articulated rider.
    bike.remove(propeller);
    const rockets=bike.getObjectByName('rocket-thrusters');if(rockets)bike.remove(rockets);
    const detailedWheels = upgradeRoadBike(bike, quality); wheels.splice(0, wheels.length, ...detailedWheels);
    bike.name = space ? 'cinematic-space-bike' : 'cinematic-valley-bike'; bike.add(propeller); if(rockets)bike.add(rockets);
    if(space)suit(bike);
    bike.getObjectByName('bike-contact-shadow')!.visible = false;
    if(!space)tube([0,1.5,-.85],[0,1.5,-1.85],.07,new THREE.MeshStandardMaterial({color:0xafbdba,metalness:.5,roughness:.35}));
    tunnelRider = createDetailedCyclingRig(bike);
  }
  if (road && cinematic) { const detailedWheels = upgradeRoadBike(bike, quality); wheels.splice(0, wheels.length, ...detailedWheels); propeller.clear(); }
  if (road) { bike.scale.setScalar(1.25); propeller.visible = false; road.attachRiders(bike); }
  const resetTargets = () => { tunnelRider?.reset(); burst.visible = false; targets.forEach((t, i) => { t.hit = false; targetObjects[i].visible = true; }); };
  return {
    ready:space?.ready,
    spaceView:space ? (camera,rider,time,post,qualified,quiet)=>{
      if(post>0){
        targetObjects.forEach(o=>{o.visible=false;});
        burst.visible=false;
        if(satellite)satellite.visible=false;
      }
      space.view(camera,rider,time,post,qualified,quiet);
    } : undefined,
    scene, bike, propeller, wheels, targets, targetObjects, resetTargets, celebrate, resetSpace: sputnik?.reset, updateSpace: sputnik ? (time,state,reduced)=>{spaceReduced=reduced;sputnik.update(time,bike,state,reduced);} : undefined, resetValley: wildlife?.reset, updateValley: wildlife ? (time, state, reduced) => { wildlife.update(time, bike, state, reduced); valleyRace?.update(time, reduced); } : undefined, updateRace: road?.update,
    update(time, thrust, dt, cadence) {
      tunnelRider?.update(cadence ?? (thrust > .01 ? 80 * Math.min(1.5, thrust) : 0), dt);
      if (burst.visible) {
        burstAge += dt; burst.visible = burstAge < .85; burstMaterial.opacity = Math.max(0, 1 - burstAge / .85);
        for (let i = 0; i < burstPositions.length; i++) burstPositions[i] += burstVelocity[i] * dt;
        burstGeometry.getAttribute('position').needsUpdate = true;
      }
      if (!space) propeller.rotation.z += dt * (thrust * 38 + 1);
      if (glow) {
        const power = THREE.MathUtils.clamp(thrust,0,1.5);
        glow.opacity=.36+.20*power;
        glow.color.setRGB(.018+.066*power,.16+.28*power,1);
      }
      exhausts.forEach((exhaust, i) => { exhaust.scale.z = .18 + Math.min(2, Math.max(0, thrust)) * (.85 + .024 * Math.sin((spaceReduced ? 0 : time) * 7 + i * 2)); });
      if (!road) wheels.forEach(w => { const wheel = detailedFlight ? w.parent! : w; wheel.rotation.z += dt * thrust * 6 * (detailedFlight ? -1 : 1); }); targets.forEach((t, i) => { targetObjects[i].visible = !t.hit && (!space || (bike.position.z-t.z<360 && bike.position.z-t.z>-24)); if (!space && t.kind === 'balloon') targetObjects[i].rotation.y = Math.sin(time * .5) * .1; }); animateScenery(time); enhanced?.update(time, bike.position); },
    dispose() { space?.dispose(); disposeScene(scene); }
  };
}

function disposeScene(scene: THREE.Scene) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  scene.traverse(o => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
      geometries.add(o.geometry);
      for (const material of Array.isArray(o.material) ? o.material : [o.material]) materials.add(material);
      if (o instanceof THREE.InstancedMesh) o.dispose();
    }
  });
  geometries.forEach(g => g.dispose());
  materials.forEach(m => m.dispose());
  scene.clear();
}
