import * as THREE from 'three';
import type { Quality } from './world';
import { andromedaTexture } from './andromeda';
import { radialGlass } from './palace/modules';
import { type Art, tau, smooth, instancePool, Workshop } from './palace/craft';
import { MANDALA_DISTANCE, LOTUS_DISTANCE, JOURNEY_LENGTH, routeX, routeY } from './kaleidoscope';
export { MANDALA_DISTANCE };
export const mandalaDistanceAt = (distance: number) =>
  Math.floor((distance + 250) / JOURNEY_LENGTH) * JOURNEY_LENGTH + MANDALA_DISTANCE;
export { LOTUS_DISTANCE } from './kaleidoscope';
export const lotusDistanceAt = (distance: number) =>
  Math.max(0, Math.ceil((distance - LOTUS_DISTANCE - 220) / JOURNEY_LENGTH)) * JOURNEY_LENGTH + LOTUS_DISTANCE;
/** Smooth openings wrap across laps, but do not start a new ride inside a past encounter. */
function encounterGap(distance: number, centre: number) {
  if (distance < centre - 360) return 0;
  const relative =
    ((((distance - centre + JOURNEY_LENGTH / 2) % JOURNEY_LENGTH) + JOURNEY_LENGTH) % JOURNEY_LENGTH) - JOURNEY_LENGTH / 2;
  return THREE.MathUtils.smoothstep(relative, -360, -300) * (1 - THREE.MathUtils.smoothstep(relative, 120, 180));
}
/** A fully open approach starts 300 m (~15 s at cruise) before each encounter. */
export const mandalaGapAt = (distance: number) => encounterGap(distance, MANDALA_DISTANCE);
export const lotusGapAt = (distance: number) => encounterGap(distance, LOTUS_DISTANCE);
export const encounterGapAt = (distance: number) => Math.max(mandalaGapAt(distance), lotusGapAt(distance));
// Each band of the hand-designed wheel sits on its own fluted shell. The
// radii compensate for perspective at the first full view from the palace.
export function addMandalaEncounter(scene: THREE.Scene, quality: Quality, art: Art) {
  const mandala = new THREE.Group();
  mandala.name = 'kaleidoscope-mandala';
  scene.add(mandala);
  const gold = new THREE.MeshBasicMaterial({ color: 0xffcb70, toneMapped: false, transparent: true });
  const gems = instancePool(
    mandala,
    'mandala-jewels',
    new THREE.OctahedronGeometry(1),
    new THREE.MeshPhongMaterial({ shininess: 65, emissive: 0x431e29 }),
    200
  );
  const compact = quality !== 'high';
  const wire = new THREE.TorusGeometry(1, 0.009, 4, compact ? 96 : 160);
  const cuts = [0, 0.195, 0.398, 0.605, 0.806, 1];
  const colours = [0xffc457, 0xf16bad, 0x24f4d0, 0x94cdff, 0xd78fff];
  const layers = [14, 34, 53, 70, 83].map((r, i) => {
    const outer = [35, 56, 74, 90, 104][i];
    const layer = new THREE.Group();
    layer.name = 'mandala-petal-layer-' + i;
    layer.position.z = 36 * (i - 2);
    const shell = radialGlass(art.mandala, r, outer, i ? cuts[i] : 0.04, cuts[i + 1], 6, compact ? 144 : 288);
    // A second relief of carved leaves reaches across the dark intervals.
    const tracery = new Workshop(),
      count = 8 + i * 4;
    for (let k = 0; k < count; k++) {
      const angle = (tau * k) / count;
      const span = tau / count,
        length = outer - r;
      const petal = (u: number, v: number, trim: number): [number, number, number] => {
        const t = 1 - v;
        const edge = Math.sin(t * Math.PI) ** 0.68;
        const b = angle + (u - 0.5) * span * edge * 0.94;
        const radius = r + length * (t * 1.78 - 0.24) + trim;
        const z = 4 + edge * (6 + 4 * Math.sin(u * Math.PI));
        return [radius * Math.cos(b), radius * Math.sin(b), z];
      };
      tracery.patch(
        [10, 9, 3, 0, 9][i],
        6,
        9,
        0xffffff,
        (u, v) => petal(u, v, 0),
        (u, v) => 0.43 + 0.32 * Math.sin(Math.PI * u) + 0.2 * v
      );
      for (const side of [0, 1]) {
        tracery.patch(
          5,
          1,
          16,
          0xffdb94,
          (u, v) => petal(side, v, (u - 0.5) * 1.5),
          () => 1.7
        );
      }
    }
    const leaves = new THREE.Mesh(
      tracery.finish(),
      new THREE.MeshBasicMaterial({
        map: art.atlas,
        vertexColors: true,
        toneMapped: false,
        side: THREE.DoubleSide,
        alphaTest: 0.35,
      })
    );
    for (const piece of [shell, leaves]) {
      piece.material.transparent = true;
      piece.material.forceSinglePass = true;
    }
    layer.add(shell, leaves);
    for (const radius of [r, outer]) {
      const rim = new THREE.Mesh(wire, gold);
      rim.position.z = radius === r ? 0 : 3;
      rim.scale.set(radius, radius, 32);
      layer.add(rim);
      if (!i && radius === r) rim.name = 'mandala-open-centre';
    }
    const lace = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.021, 4, compact ? 20 : 36), gold, 12 + i * 8);
    const dummy = new THREE.Object3D();
    for (let j = 0; j < lace.count; j++) {
      const a = (j * tau) / lace.count;
      dummy.position.set(Math.cos(a) * (r + 9), Math.sin(a) * (r + 9), 6);
      dummy.rotation.set(0, 0.35, a);
      dummy.scale.set(13, (Math.PI * r) / lace.count, 8);
      dummy.updateMatrix();
      lace.setMatrixAt(j, dummy.matrix);
    }
    layer.add(lace);
    mandala.add(layer);
    return { layer, lace, r, shell, leaves };
  });
  const galaxy = new THREE.Group();
  galaxy.name = 'kaleidoscope-side-galaxy';
  scene.add(galaxy);
  const count = quality === 'low' ? 1000 : quality === 'medium' ? 1800 : 2600;
  const positions = new Float32Array(count * 3),
    coloursArray = new Float32Array(count * 3),
    tint = new THREE.Color();
  let seed = 891;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const r = Math.pow(random(), 0.7) * 78,
      a = r * 0.045 + ((i % 4) * Math.PI) / 2 + (random() - 0.5) * 0.36;
    positions.set([Math.cos(a) * r, Math.sin(a) * r * 0.36, (random() - 0.5) * (3 + r * 0.045)], i * 3);
    tint.setRGB(0.62 - (r / 78) * 0.15, 0.56 - (r / 78) * 0.04, 0.43 + (r / 78) * 0.22);
    coloursArray.set([tint.r, tint.g, tint.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(coloursArray, 3));
  const stars = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      size: 1.8, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false,
      fog: false, blending: THREE.AdditiveBlending,
    })
  );
  galaxy.add(stars);
  const texture = andromedaTexture(quality);
  const disk = new THREE.Mesh(
    new THREE.PlaneGeometry(190, 76),
    new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      fog: false, blending: THREE.AdditiveBlending,
    })
  );
  disk.name = 'andromeda-dusty-disk';
  disk.position.z = -0.6;
  galaxy.add(disk);
  return {
    galaxy,
    mandala,
    disk,
    stars,
    update(distance: number, time: number, reduced: boolean, resonance: number, ripple: number) {
      const encounter = mandalaDistanceAt(distance);
      mandala.position.set(routeX(encounter), routeY(encounter), 110 - encounter);
      // Face the incoming route while keeping the centre exactly on the playable path.
      mandala.rotation.y = -Math.atan2(routeX(encounter + 1) - routeX(encounter), 1);
      mandala.rotation.x = Math.atan2(routeY(encounter + 1) - routeY(encounter), 1);
      mandala.visible = encounter - distance < 450 && distance - encounter < 130;
      const t = reduced ? 0 : time;
      const reveal = smooth(distance - encounter, -400, -256);
      gold.opacity = reveal;
      layers.forEach(({ layer, lace, r, shell, leaves }, i) => {
        const ahead = encounter - distance - layer.position.z;
        layer.visible = ahead > -46 && distance - encounter > -394 - i * 12;
        // Fade up the outer silhouette before the inner petals.
        layer.scale.setScalar(0.76 + 0.24 * reveal);
        shell.material.opacity = leaves.material.opacity = smooth(distance - encounter, -394 - i * 12, -250 - i * 12);
        if (!layer.visible || !mandala.visible) return;
        layer.rotation.z = i * 0.13 + t * (i % 2 ? -0.019 : 0.019) + 0.09 * (1 - resonance) * Math.sin(t * 0.3 + i);
        leaves.rotation.z = 0.085 * Math.sin(t * 0.21 + i);
        leaves.scale.z = 0.53 + 0.48 * resonance;
        lace.rotation.z = -0.04 * t;
        lace.scale.z = 0.5 + resonance * 0.6;
        const pulse = reduced ? 0 : Math.exp(-(((time - ripple - 0.4 * (4 - i)) / 0.64) ** 2));
        shell.material.color.setScalar(0.55 + resonance * 0.18);
        shell.material.color.b += pulse * 0.64;
        leaves.material.color.setRGB(1 - 0.35 * pulse, 1 + 0.28 * pulse, 1 + 0.94 * pulse);
        const n = 12 + i * 8;
        for (let j = 0; j < n; j++) {
          const a = (j * tau) / n + layer.rotation.z;
          if (reveal > 0)
            gems.put(
              Math.cos(a) * r * layer.scale.x,
              Math.sin(a) * r * layer.scale.x,
              layer.position.z + 1,
              (1.3 + i * 0.16) * reveal,
              colours[i],
              1.6,
              a,
              t * 0.4,
              0,
              1.2 * reveal,
              2 * reveal
            );
        }
      });
      gems.flush();
      galaxy.visible = mandala.visible;
      disk.material.opacity = stars.material.opacity = smooth(distance - encounter, -485, -290) * 0.6;
      galaxy.position.set(routeX(encounter) + 145, routeY(encounter) + 48, 110 - encounter - 80);
      galaxy.rotation.set(0.12, -0.15, reduced ? 0.55 : 0.55 + Math.sin(time * 0.008) * 0.025);
    },
    dispose() {
      texture.dispose();
    },
  };
}
