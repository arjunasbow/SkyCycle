import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ease, seed, type Stage } from './stage';

export function observatory({ fixed }: Stage) {
  const dock = new T.Group();
  dock.name = 'orbital-observatory';
  fixed.add(dock);
  const metal = new T.MeshStandardMaterial({ color: 0xcad4d7, metalness: 0.4, roughness: 0.36 });
  const titanium = new T.MeshStandardMaterial({ color: 0x536279, metalness: 0.61, roughness: 0.38 });
  const gold = new T.MeshStandardMaterial({ color: 0xe6a051, metalness: 0.52 });
  const glass = new T.MeshStandardMaterial({
    color: 0x193b64,
    emissive: 0x0a1637,
    metalness: 0.58,
    roughness: 0.2,
  });
  const lamps = new T.MeshBasicMaterial({ color: 0xc6f4ff });
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  function add(m: T.Material, g: T.BufferGeometry, x: number, y: number, z: number) {
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m)!.push(g.translate(x, y, z));
  }
  function block(m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    add(m, new T.BoxGeometry(w, h, d), x, y, z);
  }
  block(metal, 0, -12, -22, 23, 1.3, 36);
  block(titanium, 0, -11.31, -22, 16, 0.12, 35);
  for (let i = 0; i < 14; i++) {
    block(glass, 0, -11.22, -6 - i * 2.52, 10, 0.075, 2.38);
    for (const s of [-1, 1]) block(titanium, s * 9.78, -11.29, -6 - i * 2.52, 2.6, 0.12, 2.33);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      block(lamps, s * 6, -11.18, -6 - i * 3.6, 0.15, 0.13, 1.6);
      block(gold, s * 9, -11.25, -6 - i * 3.6, 1.3, 0.16, 0.12);
    }
    block(gold, s * 7.7, -11.15, -22, 0.16, 0.15, 35);
    block(metal, s * 10.36, -10.51, -22, 0.09, 0.16, 35);
    for (let i = 0; i < 11; i++) block(metal, s * 10.36, -10.92, -5 - i * 3.35, 0.105, 1, 0.105);
    const hub = s * 28;
    block(metal, s * 18, -12, -33, 21, 1.6, 3.8);
    add(metal, new T.CylinderGeometry(3.2, 3.2, 24, 24), hub, -1, -33);
    add(glass, new T.SphereGeometry(3.16, 24, 16), hub, 11, -33);
    for (const y of [-10, -8, -2, 5, 10, 11])
      add(y === 5 ? lamps : gold, new T.TorusGeometry(3.28, 0.19, 8, 36).rotateX(1.57), hub, y, -33);
    for (const y of [-7.3, 1.5, 8.5]) {
      add(titanium, new T.CylinderGeometry(3.28, 3.28, 1.7, 30), hub, y, -33);
      for (let i = -4; i <= 4; i++) {
        const a = i * 0.34;
        add(
          i % 3 ? lamps : glass,
          new T.BoxGeometry(0.64, 0.47, 0.12).rotateY(a),
          hub + 3.32 * Math.sin(a),
          y,
          -33 + 3.32 * Math.cos(a),
        );
      }
    }
    for (const y of [-6, 7]) {
      block(metal, s * 31, y, -34, 29, 0.46, 0.54);
      for (const wing of [-1, 1]) {
        const x = hub + wing * 10.7;
        block(glass, x, y, -33, 13, 6.6, 0.36);
        for (let i = -5; i <= 5; i++) block(i % 2 ? gold : metal, x + i * 1.28, y, -32.79, 0.068, 6.6, 0.07);
        for (let i = -3; i <= 3; i++) block(metal, x, y + i * 1.08, -32.78, 13, 0.055, 0.07);
      }
    }
  }
  for (const r of [17.9, 19.5, 20.2])
    add(r === 19.5 ? gold : metal, new T.TorusGeometry(r, r === 19.5 ? 0.7 : 0.24, 8, 96), 0, 1, -37);
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24;
    add(
      i % 4 ? metal : lamps,
      new T.BoxGeometry(2.4, 0.31, 1.4).rotateZ(a),
      19 * Math.cos(a),
      1 + 19 * Math.sin(a),
      -37,
    );
  }
  for (const [m, parts] of batches) {
    m.transparent = true;
    dock.add(new T.Mesh(mergeGeometries(parts)!, m));
    parts.forEach((g) => g.dispose());
    parts.length = 0;
  }
  return (time: number, aspect: number) => {
    dock.visible = time < 12 && time >= -3;
    for (const m of batches.keys()) m.opacity = ease(time, -3, 0);
    // Put the gantry farther ahead on portrait screens.
    const extra = 35 * (1 - Math.min(1, aspect));
    dock.position.z = -extra;
  };
}

// A sparse volume of fixed lights. The central corridor stays open.
// Near lights move out towards the edges, distant constellations barely move.
export function motes({ fixed, quality }: Stage) {
  const pos: number[] = [],
    colour: number[] = [];
  const rand = seed(416);
  const count = quality === 'low' ? 1500 : 2900;
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = 31 + rand() ** 1.35 * 405;
    pos.push(r * Math.cos(a), r * Math.sin(a), -rand() * 5100);
    colour.push(rand(), rand() ** 3);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('lum', new T.Float32BufferAttribute(colour, 2));
  const strength = { value: 1 };
  const lights = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { strength },
      vertexShader: `attribute vec2 lum;varying vec3 tint;uniform float strength;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*v;
      float z=-v.z;
      gl_PointSize=1.1+lum.y*clamp(510./max(1.,z),.8,3.5);
      tint=mix(vec3(.44,.67,1.),vec3(1.,.85,.64),lum.x)
        *(.16+.71*lum.y)*strength*smoothstep(18.,76.,z)*(1.-smoothstep(380.,910.,z));
    }`,
      fragmentShader: `varying vec3 tint;
    void main(){vec2 v=gl_PointCoord-.5;gl_FragColor=vec4(tint,exp(-dot(v,v)*19.));}`,
    }),
  );
  lights.name = 'depth-stars';
  lights.renderOrder = -46;
  fixed.add(lights);
  return (time: number, quiet: boolean) => {
    lights.visible = !quiet && time >= 0 && time < 300;
    strength.value = ease(time, 10, 26) * (1 - ease(time, 277, 300));
  };
}
