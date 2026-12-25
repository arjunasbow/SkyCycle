import * as T from 'three';
import { addLotusHeart } from '../lotus-heart';
import type { Quality } from '../world';
import { Workshop, tau, sin, cos, smooth, type Art } from './craft';

// A last echo of the mandala in the light behind the resting flower.
function nimbus(lotus: T.Group) {
  const pattern = new Workshop();
  for (let k = 0; k < 32; k++) {
    for (const direction of [-1, 1]) {
      pattern.patch(5, 1, 16, 0xffd18c, (u, v) => {
        const angle = (tau * (k + 0.5 * direction * sin(v * Math.PI))) / 32;
        const r = 37 + v * (k % 2 ? 34 : 49) + u * 0.82;
        return [r * cos(angle), r * sin(angle), -14 + 8 * sin(v * Math.PI)];
      });
    }
  }
  const rays = new T.Mesh(
    pattern.finish(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    })
  );
  rays.material.forceSinglePass = true;
  rays.name = 'lotus-evening-light';
  lotus.add(rays);
  return rays;
}

export function addFlower(scene: T.Scene, quality: Quality, art: Art) {
  const lotus = new T.Group();
  lotus.name = 'kaleidoscope-lotus';
  scene.add(lotus);
  const silk = new T.MeshBasicMaterial({
    map: art.atlas,
    side: T.DoubleSide,
    vertexColors: true,
    toneMapped: false,
    transparent: true,
    opacity: 0.985,
  });
  silk.forceSinglePass = true;
  const botanical = new Workshop();
  const columns = quality === 'high' ? 18 : quality === 'medium' ? 12 : 8;
  botanical.patch(
    10,
    columns,
    columns + 8,
    0xffffff,
    (a, b) => {
      const u = a * 2 - 1,
        t = 1 - b,
        curve = sin(Math.PI * t);
      const width = Math.pow(curve, 0.68) * (0.77 + 0.31 * t);
      return [
        u * width,
        t * 2,
        0.66 * curve * (1 - u * u) - 0.35 * u * u * curve - 0.62 * t ** 4 + 0.07 * sin(7 * u) * t * t,
      ];
    },
    (u, v) => 0.29 + 0.54 * sin(Math.PI * u) + 0.17 * v + 0.16 * cos(5 * u + v * 4)
  );
  const petalGeometry = botanical.finish();
  const colours = [0x9670da, 0xf6a0db, 0xffdec6];
  const layers = [16, 12, 10].map((count, index) => {
    const material = silk.clone();
    material.color.setHex(colours[index]);
    const mesh = new T.InstancedMesh(petalGeometry, material, count);
    mesh.name = 'lotus-whorl-' + index;
    mesh.renderOrder = index + 1;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    lotus.add(mesh);
    return mesh;
  });
  const petal = new T.Object3D();
  const heart = addLotusHeart(lotus, quality, petalGeometry, silk);
  heart.update(385, 0, 0); // Prepare the closed bud for WebGPU compilation.
  const halo = new Workshop();
  halo.patch(11, 1, 1, 0xffffff, (u, v) => [u - 0.5, 0.5 - v, 0]);
  const glow = new T.Mesh(
    halo.finish(),
    new T.MeshBasicMaterial({
      map: art.atlas,
      color: 0xffac5a,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  glow.scale.set(133, 133, 1);
  glow.position.z = 54;
  glow.renderOrder = 6;
  lotus.add(glow);
  const rays = nimbus(lotus);
  return {
    lotus,
    update(ahead: number, opening: number, bloom: number | undefined, time: number, reduced: boolean, ripple: number) {
      heart.update(ahead, opening, bloom);
      const breath = reduced ? 0 : sin(time * 0.67);
      const evening = bloom === 0 ? smooth(time, 281, 296) : 0;
      rays.visible = evening > 0;
      rays.rotation.z = reduced ? 0 : time * 0.026;
      rays.material.opacity = evening * (0.53 + 0.09 * breath);
      rays.scale.setScalar(0.78 + 0.22 * evening);
      const pulse = reduced ? 0 : Math.exp(-((time - ripple - 1) ** 2));
      layers.forEach((mesh, layer) => {
        mesh.material.color.setHex(colours[layer]).multiplyScalar(1 + evening * 0.3 + pulse * 0.44);
        mesh.material.color.b += pulse * 0.46;
        for (let i = 0; i < mesh.count; i++) {
          const phase = i / mesh.count,
            a = tau * phase + layer * 0.23;
          const delay = 0.13 * layer + phase * 0.14;
          const spread = smooth(opening, delay, 0.57 + delay);
          const radius = 8 + layer * 2 + spread * (20 - 3 * layer);
          petal.position.set(-sin(a) * radius, cos(a) * radius, layer * 4 - 7);
          petal.rotation.set(
            0.74 + layer * 0.52 - spread * (0.8 + layer * 0.37) + breath * 0.017,
            0.07 * sin(phase * tau) + 0.1 * (1 - spread),
            a,
            'ZXY'
          );
          petal.scale.set(16 - layer * 1.6, 32 - layer * 5, 12 - layer);
          petal.updateMatrix();
          mesh.setMatrixAt(i, petal.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      });
      glow.material.opacity = (0.128 + 0.035 * breath + opening * 0.16 + 0.15 * evening) * (1 - smooth(opening, 0.55, 1));
      lotus.rotation.z = reduced ? 0 : sin(time * 0.13) * 0.11;
    },
  };
}
