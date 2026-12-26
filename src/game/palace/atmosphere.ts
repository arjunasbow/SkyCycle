import * as T from 'three';
import { smooth, type Art } from './craft';

// The firmament translates without rotating. A separate rim of light at the
// horizon silhouettes the domes while keeping the zenith dark.
export function atmosphere(scene: T.Scene, art: Art, tunnels: boolean) {
  const geo = new T.SphereGeometry(1100, 48, 64);
  const position = geo.attributes.position;
  const colours = new T.Float32BufferAttribute(new Float32Array(position.count * 3), 3);
  const skyColour = new T.Color(),
    horizon = new T.Color(),
    zenith = new T.Color();
  geo.setAttribute('color', colours);
  const sky = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, depthWrite: false, toneMapped: false, fog: false })
  );
  sky.name = 'palace-twilight';
  sky.renderOrder = -10;
  const mist = new T.Mesh(
    new T.PlaneGeometry(3300, 1680),
    new T.MeshBasicMaterial({
      map: art.nebula,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    })
  );
  mist.renderOrder = -5;
  mist.position.z = -960;
  sky.add(mist);
  scene.add(sky);
  let previous = -1;
  return (bike: T.Vector3, phase: number, through: boolean) => {
    sky.position.copy(bike);
    sky.visible = !through;
    if (through) return;
    const garden = tunnels ? 0 : 1 - smooth(phase, 330, 450) + smooth(phase, 2780, 2880);
    const space = tunnels ? 1 - smooth(phase, 1990, 2240) : 0;
    const astral = (1 - space) * smooth(phase, 1560, 1830) * (1 - smooth(phase, 2040, 2360));
    const key = Math.round(space * 256) * 262144 + Math.round(garden * 256) + Math.round(astral * 256) * 512;
    if (previous === key) return;
    previous = key;
    mist.material.opacity = 0.035 + 0.19 * space + 0.16 * garden + 0.19 * astral;
    horizon
      .setHex(0x261349)
      .lerp(skyColour.setHex(0x070525), space)
      .lerp(skyColour.setHex(0xffae9d), garden)
      .lerp(skyColour.setHex(0xbd7399), astral);
    zenith.setHex(0x03051a).lerp(skyColour.setHex(0x252659), garden);
    for (let i = 0; i < position.count; i++) {
      const h = position.getY(i) / 1100;
      const brightness = Math.exp(-Math.abs(h - 0.012) * 7.4);
      skyColour.copy(zenith).lerp(horizon, brightness);
      skyColour.b += garden * 0.21 * Math.exp(-Math.abs(h - 0.26) * 7);
      skyColour.g += garden * 0.29 * Math.exp(-Math.abs(h - 0.13) * 12);
      if (h < 0) skyColour.multiplyScalar(0.72 + 0.28 * Math.exp(h * 15));
      colours.setXYZ(i, skyColour.r, skyColour.g, skyColour.b);
    }
    colours.needsUpdate = true;
  };
}
