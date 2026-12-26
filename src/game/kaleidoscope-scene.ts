import { atmosphere } from './palace/atmosphere';
import { addTunnels, approachingRingLight } from './tunnels';
export { approachingRingLight } from './tunnels';
import { palace } from './palace/architecture';
import { loadArt, smooth } from './palace/craft';
import { addCosmicDawn } from './cosmic-dawn';
import { CHECKPOINT_COUNT } from './pace-challenge';
import * as THREE from 'three';
import { companionOffset } from './companion-motion';
import type { Quality } from './world';
import { addParadiseBird } from './paradise-bird';
import { addFlower } from './palace/lotus';
import { addMandalaEncounter, lotusDistanceAt } from './mandala-encounter';
import {
  CHAPTER_STARTS,
  LOTUS_DISTANCE,
  LOTUS_PASS,
  markerDistance,
  type Scenery,
  chamberAt,
  distanceAt,
  JOURNEY_LENGTH,
  lotusOpening,
  routeX,
  routeY,
  type FlowState,
} from './kaleidoscope';

const twilight = [0x424375, 0x151735, 0x031932, 0x170e2f, 0x2d1f58, 0x050319];

export function addKaleidoscope(scene: THREE.Scene, quality: Quality, scenery: Scenery = 'tunnels') {
  const tunnels = scenery === 'tunnels';
  const art = loadArt(scenery);
  const surroundings = tunnels ? addTunnels(scene, quality, art) : palace(scene, quality, art);
  const sky = atmosphere(scene, art, tunnels);
  const background = new THREE.Color();
  const fog = new THREE.Fog(0x02030c, 55, 350);
  scene.background = background;
  scene.fog = fog;
  scene.add(new THREE.HemisphereLight(0xa7eaff, 0x4e285d, 1.8));
  const dummy = new THREE.Object3D(),
    tint = new THREE.Color();
  const guide = tunnels ? undefined : palaceGuide(scene);
  // A small blue diamond on the right leaves the route and flower unobstructed.
  const checkpoints = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ color: 0x1966ff, toneMapped: false }),
    CHECKPOINT_COUNT
  );
  checkpoints.name = 'lotus-checkpoints';
  scene.add(checkpoints);
  const frames = new THREE.InstancedMesh(
    new THREE.TorusGeometry(1, 0.054, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xffe9ad, toneMapped: false }),
    CHECKPOINT_COUNT
  );
  frames.name = 'marker-settings';
  // Isolate this falloff from the inlay atlas. Distant pollen samples the
  // smallest mip levels, where neighbouring opaque tiles leave square edges.
  const aura = new THREE.PlaneGeometry(1, 1);
  const pixels = new Uint8Array(64 * 64 * 4).fill(255);
  for (let i = 0; i < 64 * 64; i++) {
    const r = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32;
    pixels[i * 4 + 3] = 255 * Math.exp(-5 * r * r) * (1 - smooth(r, 0.65, 1));
  }
  const falloff = new THREE.DataTexture(pixels, 64, 64);
  falloff.generateMipmaps = true;
  falloff.minFilter = THREE.LinearMipmapLinearFilter;
  falloff.magFilter = THREE.LinearFilter;
  falloff.needsUpdate = true;
  const gleam = new THREE.InstancedMesh(
    aura,
    new THREE.MeshBasicMaterial({
      map: falloff,
      color: 0x168cff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    CHECKPOINT_COUNT
  );
  for (let i = 0; i < CHECKPOINT_COUNT; i++) {
    const d = markerDistance(i + 1);
    // Keep the entire setting above the gliding companion's wing tips.
    dummy.position.set(routeX(d) + 5.8, routeY(d) + 4.7, 110 - d);
    dummy.scale.set(0.55, 1, 0.55);
    dummy.updateMatrix();
    checkpoints.setMatrixAt(i, dummy.matrix);
    dummy.position.z += 0.05;
    dummy.scale.set(0.98, 1.58, 1);
    dummy.updateMatrix();
    frames.setMatrixAt(i, dummy.matrix);
    dummy.scale.set(6, 7, 1);
    dummy.updateMatrix();
    gleam.setMatrixAt(i, dummy.matrix);
  }
  scene.add(frames, gleam);
  const particleCount = quality === 'low' ? 100 : quality === 'medium' ? 240 : 400;
  // Billboards give the pollen the same feathered edge on WebGL and
  // WebGPU, including at the near plane where point sprites can turn square.
  const dust = new THREE.InstancedMesh(
    aura,
    new THREE.MeshBasicMaterial({
      map: falloff,
      color: 0xbbfaff,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    particleCount
  );
  dust.name = 'kaleidoscope-dust';
  dust.frustumCulled = false;
  scene.add(dust);
  const flower = addFlower(scene, quality, art);
  const { lotus } = flower;
  const encounterScenery = addMandalaEncounter(scene, quality, art);
  const dawn = addCosmicDawn(scene, quality, encounterScenery, art);
  const { bird, wings, tail } = addParadiseBird(scene, quality);
  bird.visible = false;
  bird.traverse((object) => {
    object.frustumCulled = false;
  });
  const birdOffset = new THREE.Vector3();
  let birdPresence = 0,
    previousBirdTime = 0;
  // Distant shell: fixed, deterministic points outside the entire playable corridor.
  // Following translation only gives a stable celestial backdrop without a recycling seam.
  const starCount = quality === 'low' ? 450 : quality === 'medium' ? 800 : 1200;
  const starPositions = new Float32Array(starCount * 3),
    starColours = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const y = 1 - (2 * (i + 0.5)) / starCount,
      angle = i * 2.399963229728653;
    const radius = 1200 + (i % 17) * 19,
      circle = Math.sqrt(1 - y * y);
    starPositions.set([Math.cos(angle) * circle * radius, y * radius, Math.sin(angle) * circle * radius], i * 3);
    const brightness = 0.35 + (i % 7) * 0.09;
    starColours.set([brightness * 0.85, brightness * 0.92, brightness], i * 3);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeometry.setAttribute('color', new THREE.BufferAttribute(starColours, 3));
  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false })
  );
  stars.name = 'kaleidoscope-starfield';
  stars.frustumCulled = false;
  scene.add(stars);
  return {
    ready: art.ready,
    update(time: number, bike: THREE.Vector3, flow: FlowState, reduced: boolean) {
      const distance = distanceAt(bike.z),
        first = Math.floor((distance - 60) / 5) * 5;
      const timed = flow.bloom !== undefined;
      const through = timed && time >= LOTUS_PASS && flow.bloom === 1;
      const cosmos = timed && (flow.bloom ?? 0) > 0;
      const resonance = timed ? flow.resonance : flow.charge / 30;
      const phase = timed ? Math.min(distance, LOTUS_DISTANCE) : distance % JOURNEY_LENGTH;
      background.setHex(twilight[0]);
      for (let i = 1; i < twilight.length; i++)
        background.lerp(tint.setHex(twilight[i]), smooth(phase, CHAPTER_STARTS[i] - 130, CHAPTER_STARTS[i]));
      if (!timed) background.lerp(tint.setHex(twilight[0]), smooth(phase, 2770, 2880));
      if (tunnels) background.lerp(tint.setHex(0x050319), 1 - smooth(phase, 1990, 2240));
      fog.color.copy(background);
      fog.far =
        (quality === 'low' ? 215 : quality === 'medium' ? 280 : 380) +
        270 * (1 - smooth(phase, 0, 290)) +
        235 * smooth(phase, 2050, 2290);
      fog.near = 54 + 120 * smooth(phase, 2130, 2370);
      surroundings(distance, time, flow, reduced);
      sky(bike, phase, through);
      frames.visible = gleam.visible = checkpoints.visible = timed && !through;
      guide?.(first, time, distance, timed, resonance, reduced);
      dust.visible = !reduced && !through;
      if (dust.visible) {
        dummy.rotation.set(0, 0, 0);
        for (let i = 0; i < particleCount; i++) {
          const d = distance - 20 + ((i * 19.71 + 230 - (distance % 230) + time * 0.24) % 230);
          const a = i * 2.39996,
            r = 5 + (i % 11);
          dummy.position.set(routeX(d) + Math.cos(a) * r, routeY(d) + Math.sin(a) * r, 110 - d);
          dummy.scale.setScalar((0.19 + 0.13 * resonance) * smooth(d - distance, -13, 1));
          dummy.updateMatrix();
          dust.setMatrixAt(i, dummy.matrix);
        }
        dust.instanceMatrix.needsUpdate = true;
      }
      const lotusDistance = timed ? LOTUS_DISTANCE : lotusDistanceAt(distance);
      lotus.position.set(routeX(lotusDistance), routeY(lotusDistance), 110 - lotusDistance);
      const opening = flow.bloom ?? lotusOpening(lotusDistance - distance, flow.charge);
      lotus.scale.setScalar(0.001 + 0.999 * smooth(distance - lotusDistance, -385, -300));
      lotus.visible =
        (!through || time < LOTUS_PASS + 1.5) && (lotusDistance - distance < 385 || (timed && time > 270));
      if (lotus.visible) flower.update(lotusDistance - distance, opening, flow.bloom, time, reduced, flow.ripple);
      encounterScenery.update(distance, time, reduced, resonance, flow.ripple);
      dawn.update(time, distance, cosmos, reduced);
      stars.position.copy(bike);
      // The companion rejoins for the crossing even if the rider has begun cooling down.
      const earnedBird = cosmos || (flow.inside && flow.streak + 1e-8 >= 30);
      if (time < previousBirdTime || (time === 0 && !earnedBird)) birdPresence = 0;
      const birdDt = Math.max(0, Math.min(0.1, time - previousBirdTime));
      previousBirdTime = time;
      birdPresence = reduced
        ? earnedBird
          ? 1
          : 0
        : THREE.MathUtils.clamp(birdPresence + birdDt * (earnedBird ? 0.5 : -1), 0, 1);
      bird.visible = birdPresence > 0.001;
      const t = reduced ? 0 : time * 0.4;
      companionOffset(birdOffset, birdPresence, t, reduced, 5.3);
      const heading = Math.atan2(routeX(distance + 20) - routeX(distance), 20);
      bird.position.set(
        bike.x + Math.cos(heading) * birdOffset.x - Math.sin(heading) * birdOffset.z,
        bike.y + birdOffset.y,
        bike.z + Math.sin(heading) * birdOffset.x + Math.cos(heading) * birdOffset.z
      );
      bird.rotation.set(Math.cos(t * 1.8) * 0.045, -heading + Math.sin(t * 0.7) * 0.12, Math.cos(t * 0.7) * 0.075);
      if (through) {
        const turn = THREE.MathUtils.smoothstep(time, LOTUS_PASS + 1, LOTUS_PASS + 9);
        bird.position.x += turn * (25 + 80 * turn);
        bird.position.y += turn * (14 + 51 * turn);
        bird.position.z -= turn * (10 + 145 * turn);
        bird.rotation.z -= Math.sin(turn * Math.PI) * 0.55;
        bird.rotation.y -= turn * 0.65;
        bird.visible = turn < 1;
        bird.scale.setScalar(1 - turn ** 3);
      } else bird.scale.setScalar(1);
      // Wings stay outstretched throughout the glide, including arrival and departure.
      wings[0].rotation.z = -0.06;
      wings[1].rotation.z = -wings[0].rotation.z;
      tail.rotation.x = reduced ? 0 : Math.sin(t * 1.8 - 0.8) * 0.06;
    },
    dispose() {
      falloff.dispose();
      dawn.dispose();
      encounterScenery.dispose();
      art.dispose();
    },
  };
}

function palaceGuide(scene: THREE.Scene) {
  const dummy = new THREE.Object3D(),
    tint = new THREE.Color();
  const count = 90;
  const rings = new THREE.InstancedMesh(
    new THREE.TorusGeometry(1, 0.09, 4, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    count
  );
  rings.name = 'kaleidoscope-rings';
  rings.frustumCulled = false;
  scene.add(rings);
  return (first: number, time: number, distance: number, timed: boolean, resonance: number, reduced: boolean) => {
    rings.visible = !timed || time < 240;
    for (let i = 0; i < count; i++) {
      const d = first + i * 5,
        s = (d + JOURNEY_LENGTH) % JOURNEY_LENGTH;
      const size = 0.001 + (0.25 + 0.16 * resonance) * (1 - smooth(s, 2180, 2240));
      dummy.position.set(routeX(d), routeY(d) - (s > 1650 ? 4.7 : 6.7), 110 - d);
      dummy.rotation.set(Math.PI / 2, 0, Math.PI / 4);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      rings.setMatrixAt(i, dummy.matrix);
      const highlight = smooth(s, 0, 90) * (1 - smooth(s, 980, 1250)) * (1 - chamberAt(d));
      tint
        .setHex(0xffda8b)
        .multiplyScalar(0.56 + highlight * approachingRingLight(d - distance, time, d, reduced) * 1.5);
      rings.setColorAt(i, tint);
    }
    rings.instanceMatrix.needsUpdate = rings.instanceColor!.needsUpdate = true;
  };
}
