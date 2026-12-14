import * as THREE from 'three';

/** Bake the sky once per world. Both renderers only interpolate vertex colours. */
export function daylightGeometry() {
  const sky = new THREE.SphereGeometry(1450, 96, 48);
  const positions = sky.getAttribute('position');
  const colors = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3);
  const horizon = new THREE.Color(0xc5dce1), zenith = new THREE.Color(0x397bb5);
  const haze = new THREE.Color(0xffddb1), ice = new THREE.Color(0xfff9ed);
  const light = new THREE.Vector3(-.44, .27, -1).normalize();
  const ray = new THREE.Vector3(), tint = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    ray.fromBufferAttribute(positions, i).normalize();
    const { x, y, z } = ray;
    const elevation = THREE.MathUtils.smoothstep(y, 0, .8);
    const facing = Math.max(0, ray.dot(light));
    tint.copy(horizon).lerp(zenith, Math.sqrt(elevation));
    tint.lerp(haze, .54 * facing ** 8 * Math.exp(-6 * Math.abs(y - .11)));
    // Thin, wind-stretched high cloud bands fade out at the horizon and poles.
    const band = Math.sin(54 * y + 4 * x + 2 * Math.sin(7 * z)) + .5 * Math.sin(26 * y - 9 * x);
    const veil = THREE.MathUtils.smoothstep(band, .35, 1.5) * THREE.MathUtils.smoothstep(y, .08, .3);
    tint.lerp(ice, veil * .22 * (1 - elevation));
    const glow = .38 * facing ** 24 + .85 * facing ** 180;
    tint.r += glow; tint.g += glow * .82; tint.b += glow * .55;
    colors.setXYZ(i, tint.r, tint.g, tint.b);
  }
  sky.setAttribute('color', colors);
  return sky;
}
