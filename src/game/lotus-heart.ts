import * as THREE from 'three';
import type { Quality } from './world';
/** A botanical seed pod and crown which part radially into a safe central passage. */
export function addLotusHeart(
  lotus: THREE.Group,
  quality: Quality,
  petalGeometry: THREE.BufferGeometry,
  silk: THREE.Material
) {
  const root = new THREE.Group();
  root.name = 'lotus-botanical-heart';
  lotus.add(root);
  const segments = quality === 'low' ? 48 : 80,
    rows = 5;
  const positions = new Float32Array((segments + 1) * (rows + 1) * 3),
    indices: number[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < segments; i++) {
      const n = j * (segments + 1) + i;
      indices.push(n, n + 1, n + segments + 1, n + 1, n + segments + 2, n + segments + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(indices);
  const hues = new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3);
  geometry.setAttribute('color', hues);
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= segments; i++) {
      const t = j / rows,
        gleam = 0.74 + 0.25 * Math.cos((i / segments) * Math.PI * 32 + t * 5);
      hues.setXYZ(j * (segments + 1) + i, gleam * (1 - t * 0.58), 0.36 * (1 - t) ** 2 * gleam, 0.08 + 0.06 * t);
    }
  const pod = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x7d2608, side: THREE.DoubleSide })
  );
  pod.name = 'lotus-seed-pod';
  root.add(pod);
  const seedCount = quality === 'low' ? 55 : 95,
    stamenCount = quality === 'low' ? 64 : 112;
  const sphere = new THREE.SphereGeometry(1, 7, 5);
  const seeds = new THREE.InstancedMesh(
    sphere,
    new THREE.MeshLambertMaterial({ color: 0xffce56, emissive: 0xd4671a }),
    seedCount
  );
  seeds.name = 'lotus-seed-pits';
  root.add(seeds);
  const stems = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1, 1, 6),
    new THREE.MeshLambertMaterial({ color: 0xffac20, emissive: 0xff7623 }),
    stamenCount
  );
  stems.name = 'lotus-stamens';
  root.add(stems);
  const tips = new THREE.InstancedMesh(
    sphere,
    new THREE.MeshLambertMaterial({ color: 0xffe6a3, emissive: 0xffcc66 }),
    stamenCount
  );
  tips.name = 'lotus-pollen-tips';
  root.add(tips);
  const crown = new THREE.InstancedMesh(petalGeometry, silk, quality === 'low' ? 20 : 32);
  crown.name = 'lotus-inner-petal-crown';
  root.add(crown);
  const dummy = new THREE.Object3D();
  let previous = NaN;
  return {
    update(distanceTo: number, opening: number, bloom?: number) {
      // The seed head is readable at a distance; its heart opens before the rider reaches it.
      const aperture = 0.35 + (bloom ?? THREE.MathUtils.smoothstep(180 - distanceTo, 0, 140)) * 18.65;
      if (Math.abs(previous - aperture) < 0.001 && root.userData.opening === opening) return;
      previous = aperture;
      root.userData.aperture = aperture;
      root.userData.opening = opening;
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= segments; i++) {
          const r = aperture + ((24 - aperture) * j) / rows,
            a = (i / segments) * Math.PI * 2,
            k = (j * (segments + 1) + i) * 3;
          positions[k] = Math.cos(a) * r;
          positions[k + 1] = Math.sin(a) * r;
          positions[k + 2] = 2 + (1 - (r * r) / 576) * 2;
        }
      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      for (let i = 0; i < seedCount; i++) {
        const t = (i + 0.5) / seedCount,
          r = aperture + 0.6 + (23 - aperture - 0.6) * Math.sqrt(t),
          a = i * 2.39996323;
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, 2.4 + (1 - (r * r) / 576) * 2);
        dummy.rotation.set(0, 0, a);
        dummy.scale.set(0.55, 0.7, 0.18);
        dummy.updateMatrix();
        seeds.setMatrixAt(i, dummy.matrix);
      }
      for (let i = 0; i < stamenCount; i++) {
        const a = (i / stamenCount) * Math.PI * 2,
          r = 24 + (i % 3) * 0.6,
          length = 2.4 + Math.sin(i * 7) * 0.7;
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, 2 + length / 2);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.set(0.085, length, 0.085);
        dummy.updateMatrix();
        stems.setMatrixAt(i, dummy.matrix);
        dummy.position.z = 2 + length;
        dummy.rotation.set(0, 0, a);
        dummy.scale.set(0.35, 0.55, 0.4);
        dummy.updateMatrix();
        tips.setMatrixAt(i, dummy.matrix);
      }
      for (let i = 0; i < crown.count; i++) {
        const a = (i / crown.count) * Math.PI * 2,
          r = 16 + opening * 9;
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, 2 + (i % 2));
        dummy.rotation.set(0, 0, a - Math.PI / 2);
        dummy.rotateX(1.93 - opening * 1.35);
        dummy.scale.set(i % 2 ? 5 : 6, i % 2 ? 11 : 13, 9);
        dummy.updateMatrix();
        crown.setMatrixAt(i, dummy.matrix);
      }
      for (const batch of [seeds, stems, tips, crown]) batch.instanceMatrix.needsUpdate = true;
    },
  };
}
