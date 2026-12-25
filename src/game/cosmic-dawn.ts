import * as T from 'three';
import type { Art } from './palace/craft';
import { noise } from './andromeda';
import { LOTUS_DISTANCE, routeX, routeY } from './kaleidoscope';
import type { addMandalaEncounter } from './mandala-encounter';
import type { Quality } from './world';

const smooth = T.MathUtils.smoothstep;

// Generate ocean, continental shelves and curls of cloud once. The surface
// turns independently of the light on the limb as the rider approaches.
function blueMarble(quality: Quality) {
  const width = quality === 'low' ? 512 : 1024,
    height = width / 2;
  const pixels = new Uint8Array(width * height * 4);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const x = (i / width) * 16,
        y = (j / height) * 8;
      const terrain = noise(x, y) + 0.36 * noise(x * 4, y * 4) + 0.16 * noise(x * 15, y * 15);
      const land = smooth(terrain, 0.84, 0.89);
      const shelf = Math.exp(-Math.abs(terrain - 0.84) * 24);
      const u = x * 4 + 2 * noise(x * 3, y * 4);
      const v = y * 9 + 1.7 * Math.sin(x * 3 + noise(x * 4, y * 3) * 2);
      const cloud = smooth(noise(u, v) + 0.48 * noise(u * 3, v * 3) + 0.27 * noise(x * 42, y * 67), 0.88, 1.56);
      const sand = land * noise(x * 2, y * 4);
      const k = (j * width + i) * 4;
      pixels[k] = Math.min(255, 7 + 34 * land + 80 * sand + 172 * cloud);
      pixels[k + 1] = Math.min(255, 48 + 42 * land + 35 * sand + 49 * shelf + 154 * cloud);
      pixels[k + 2] = Math.min(255, 129 - 65 * land + 43 * shelf + 123 * cloud);
      pixels[k + 3] = 255;
    }
  const map = new T.DataTexture(pixels, width, height);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function addCosmicDawn(scene: T.Scene, quality: Quality, encounter: ReturnType<typeof addMandalaEncounter>, art: Art) {
  const root = new T.Group();
  root.name = 'cosmic-dawn';
  root.position.set(routeX(LOTUS_DISTANCE), routeY(LOTUS_DISTANCE), 110 - LOTUS_DISTANCE);
  root.visible = false;
  scene.add(root);

  const halo = new Uint8Array(128 * 128 * 4);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const r = Math.hypot(x - 63.5, y - 63.5) / 64;
      const a = Math.exp(-r * 5) * (1 - smooth(r, 0.65, 1));
      halo.set([255, 255, 255, Math.round(255 * a)], (y * 128 + x) * 4);
    }
  const glow = new T.DataTexture(halo, 128, 128);
  glow.magFilter = glow.minFilter = T.LinearFilter;
  glow.needsUpdate = true;
  const plane = new T.PlaneGeometry();
  function light(color: number, width: number, height: number) {
    const mesh = new T.Mesh(
      plane,
      new T.MeshBasicMaterial({
        color,
        map: glow,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        fog: false,
      })
    );
    mesh.scale.set(width, height, 1);
    root.add(mesh);
    return mesh;
  }
  const portal = light(0xffdf96, 110, 110);
  portal.position.z = -16;
  const star = new T.Mesh(new T.CircleGeometry(13, 64), new T.MeshBasicMaterial({ color: 0xfff8d8, fog: false }));
  star.name = 'dawn-sun';
  root.add(star);
  const corona = light(0xff993a, 440, 440),
    flare = light(0xffcf78, 650, 32);
  const core = light(0xffe6aa, 145, 145);
  const map = blueMarble(quality);
  const globe = new T.Mesh(new T.SphereGeometry(345, 56, 32), new T.MeshBasicMaterial({ map, fog: false }));
  globe.name = 'dawn-earth';
  // A tilted axis keeps the texture seam and the pole away from the horizon.
  globe.rotation.z = 1.2;
  const atmosphere = new T.Mesh(
    new T.SphereGeometry(350, 56, 32),
    new T.MeshBasicMaterial({
      side: T.BackSide,
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  atmosphere.name = 'dawn-atmosphere';
  root.add(globe, atmosphere);
  const surface = globe.geometry.attributes.position,
    shell = atmosphere.geometry.attributes.position;
  const rim = new T.BufferAttribute(new Float32Array(shell.count * 3), 3);
  atmosphere.geometry.setAttribute('color', rim);
  const sight = new T.Vector3(),
    normal = new T.Vector3();
  const surfaceLight = new T.BufferAttribute(new Float32Array(surface.count * 3), 3);
  globe.geometry.setAttribute('color', surfaceLight);
  globe.material.vertexColors = true;

  // Reuse the mandala's distant spiral. Both encounters share one disk texture.
  const { galaxy, stars, disk } = encounter;
  const haze = light(0x6649ed, 1750, 620);
  haze.rotation.z = 0.38;
  function dust(texture: T.Texture, width: number, height: number, x: number, y: number, z: number, tilt: number) {
    const m = new T.Mesh(
      plane,
      new T.MeshBasicMaterial({
        map: texture,
        fog: false,
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
        toneMapped: false,
      })
    );
    m.scale.set(width, height, 1);
    m.position.set(x, y, z);
    m.rotation.z = tilt;
    root.add(m);
    return m;
  }
  const sky = dust(art.nebula, 3200, 1820, 0, 60, -1230, 0);
  const spiral = dust(art.spiral, 1310, 875, 0, 30, -1000, 0.31);
  const companions = [dust(art.spiral, 270, 77, 527, 226, -1060, -0.55), dust(art.spiral, 180, 112, -508, -163, -920, 0.8)];
  let previous = -1;
  return {
    update(time: number, distance: number, enabled: boolean, reduced: boolean) {
      root.visible = enabled;
      if (!enabled) {
        galaxy.scale.setScalar(1);
        disk.material.color.setHex(0xffffff);
        stars.material.size = 1.8;
        return;
      }
      const reveal = smooth(time, 278, 284),
        rise = smooth(time, 284, 296);
      const sunrise = smooth(time, 294, 300);
      portal.material.opacity = (reduced ? 0.25 : 0.66) * smooth(time, 275, 281) * (1 - smooth(time, 281, 282.5));
      const drift = smooth(time, 284, 298);
      galaxy.position.copy(root.position);
      galaxy.visible = true;
      sky.material.opacity = 0.69 * reveal;
      spiral.material.opacity = 0.93 * reveal;
      spiral.rotation.z = 0.31 + (reduced ? 0 : drift * 0.095);
      spiral.position.y = 30 + 52 * drift;
      for (const m of companions) m.material.opacity = reveal * 0.68;
      disk.material.opacity = 0.13 * reveal;
      stars.material.opacity = 0.31 * reveal;
      galaxy.position.y += 30 + 52 * drift;
      galaxy.position.z -= 920;
      galaxy.scale.setScalar(5.5 + 2 * reveal);
      galaxy.rotation.set(0.16, -0.12, 0.38);
      disk.material.color.setRGB(1.35, 1.38, 2.4).multiplyScalar(1 - 0.78 * smooth(time, 290, 300));
      stars.material.size = 4 - 2 * rise;
      haze.position.copy(galaxy.position).sub(root.position);
      haze.material.opacity = reveal * (0.18 - 0.11 * rise);
      globe.visible = atmosphere.visible = time >= 286;
      globe.position.set(0, -345 - 167 - (1 - rise) * 480, -760);
      atmosphere.position.copy(globe.position);
      globe.rotation.y = reduced ? 0 : (time - 286) * 0.009;
      star.visible = time >= 294;
      star.position.set(-68, -300 + 157 * sunrise, -790);
      for (const layer of [corona, core, flare]) {
        layer.position.copy(star.position);
        layer.position.z += 1;
        layer.material.opacity = smooth(time, 294, 299) * (reduced ? 0.95 : 1.8);
      }
      if (!globe.visible || previous === time) return;
      previous = time;
      // Light the grazing edge of both shells in camera space.
      sight.set(0, 3 - globe.position.y, 776 - (distance - LOTUS_DISTANCE));
      globe.updateMatrix();
      for (let i = 0; i < shell.count; i++) {
        normal.fromBufferAttribute(shell, i).normalize();
        const edge = Math.exp(-Math.abs(normal.dot(sight) - 350) * 0.023);
        rim.setXYZ(i, edge * 0.12, edge * 0.56, edge);
        normal.fromBufferAttribute(surface, i).transformDirection(globe.matrix);
        const limb = Math.exp(-Math.abs(normal.dot(sight) - 345) * 0.009);
        const day = 0.08 + limb * 0.92 + sunrise * 0.26;
        surfaceLight.setXYZ(i, day, day + 0.1, day + 0.34);
      }
      rim.needsUpdate = surfaceLight.needsUpdate = true;
    },
    dispose() {
      map.dispose();
      glow.dispose();
    },
  };
}
