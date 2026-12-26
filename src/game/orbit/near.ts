import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ease, seed, type Stage } from './stage';

export function observatory({ root }: Stage) {
  const dock = new T.Group();
  dock.name = 'orbital-observatory';
  root.add(dock);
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
    dock.position.z = time * 3 + time * time * 0.24 - extra * (1 - ease(time, 0, 9));
  };
}

export function iceField({ root, quality }: Stage) {
  const rand = seed(78);
  const count = quality === 'low' ? 1000 : quality === 'medium' ? 2100 : 3600;
  const ice = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 0),
    new T.MeshStandardMaterial({
      roughness: 0.18,
      flatShading: true,
      metalness: 0.23,
      transparent: true,
    }),
    count,
  );
  ice.name = 'ring-ice';
  ice.renderOrder = -39;
  const dummy = new T.Object3D(),
    tint = new T.Color();
  for (let i = 0; i < count; i++) {
    const side = rand() < 0.5 ? 1 : -1;
    const lane = i % 3;
    const x = side * (8 + lane * 49 + rand() ** 1.5 * 41);
    const z = rand() * 640;
    const y = (rand() - 0.5) * (i % 9 ? 6 : 54) + Math.sin(z * 0.038) * 1.3;
    const size = 0.13 + rand() ** 6 * (lane ? 3.7 : 1.75);
    dummy.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    dummy.scale.set(size, size * (0.31 + rand() * 0.53), size * 1.27);
    dummy.position.set(x, y, -z);
    dummy.updateMatrix();
    ice.setMatrixAt(i, dummy.matrix);
    ice.setColorAt(i, tint.setHex(i % 3 ? 0xd3ecff : 0xffefd7).multiplyScalar(0.45 + rand()));
  }
  root.add(ice);
  const points = new Float32Array(count * 12);
  for (let i = 0; i < points.length; i += 3) {
    points[i] = (i % 2 ? 1 : -1) * (6 + rand() * 490);
    points[i + 1] = (rand() - 0.5) * 8;
    points[i + 2] = -rand() * 930;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(points, 3));
  const dust = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { fade: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying float light;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        light=smoothstep(12.,60.,-v.z);
        gl_PointSize=clamp(280./max(10.,-v.z),1.,4.);
      }`,
      fragmentShader: `varying float light;uniform float fade;
      void main(){
        vec2 v=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.96,.89,light*fade*exp(-dot(v,v)*11.));
      }`,
    }),
  );
  dust.renderOrder = -40;
  ice.add(dust);
  return (time: number) => {
    const fade = ease(time, 137, 145) * (1 - ease(time, 153, 161));
    ice.visible = fade > 0.001;
    ice.material.opacity = fade;
    dust.material.uniforms.fade.value = fade * 0.78;
    ice.rotation.z = -0.16 + 0.2 * ease(time, 139, 160);
    ice.position.set(0, -65 * (1 - ease(time, 137, 148)) - 0.9 - 98 * ease(time, 151, 161), (time - 139) * 31);
  };
}
