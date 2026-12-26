import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CHECKPOINT_SECONDS } from '../pace-challenge';
import { ease, seed, type Stage } from './stage';
import { starLight } from './earth';

// Two matching halves of a timing station. The lamps approach on fixed
// bearings in the chase rig, independent of heading and altitude corrections.
export function navigation({ root, layer }: Stage) {
  const parts: T.BufferGeometry[] = [];
  const enamel = 0xfff6df,
    brass = 0xf6a440,
    graphite = 0x263344,
    panel = 0x254476,
    signal = 0x65efff;
  function part(geometry: T.BufferGeometry, colour: number, x: number, y: number, z = 0) {
    geometry.translate(x, y, z);
    const c = new T.Color(colour);
    const colours = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colours.length; i += 3) c.toArray(colours, i);
    geometry.setAttribute('color', new T.BufferAttribute(colours, 3));
    parts.push(geometry);
  }
  function hull(top: number, bottom: number, height: number, y: number, colour: number) {
    part(new T.CylinderGeometry(top, bottom, height, 16), colour, 0, y);
  }
  hull(0.2, 0.2, 0.44, 0, graphite);
  hull(0.23, 0.23, 0.47, 0, signal);
  for (const sign of [-1, 1]) {
    hull(0.39, 0.39, 0.09, sign * 0.25, brass);
    hull(0.34, 0.34, 0.1, sign * 0.34, graphite);
    hull(sign > 0 ? 0.19 : 0.35, sign > 0 ? 0.35 : 0.19, 0.33, sign * 0.54, enamel);
    hull(0.17, 0.17, 0.1, sign * 0.75, brass);
    hull(0.024, 0.024, 0.6, sign * 1.03, enamel);
    part(new T.SphereGeometry(0.055, 8, 6), signal, 0, sign * 1.35);
    // Folding photovoltaic wings, edged with gold foil.
    part(new T.BoxGeometry(0.64, 0.066, 0.07), brass, sign * 0.59, -0.34);
    part(new T.BoxGeometry(0.37, 1.24, 0.09), graphite, sign * 0.86, -0.24);
    for (let i = 0; i < 5; i++) part(new T.BoxGeometry(0.31, 0.202, 0.096), panel, sign * 0.86, -0.7 + i * 0.23);
    for (const edge of [-1, 1])
      part(new T.BoxGeometry(0.38, 0.045, 0.104), brass, sign * 0.86, -0.24 + edge * 0.61);
  }
  const geo = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.37,
    roughness: 0.43,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  });
  const stations = [-1, 1].map((side) => {
    const body = new T.Mesh(geo, material);
    body.name = 'orbital-beacon';
    body.renderOrder = -6;
    root.add(body);
    const lamp = layer('navigation-light', 30, -5, starLight, true);
    lamp.param.set(0.06, 0.61, 1, 0);
    return { body, lamp, side };
  });
  return (time: number, aspect: number, active: boolean) => {
    const remaining = CHECKPOINT_SECONDS - (time % CHECKPOINT_SECONDS);
    const alpha = active ? (1 - ease(remaining, 7, 10)) * ease(remaining, 0, 0.32) : 0;
    const depth = 32 + remaining * 17;
    const scale = 32 / depth;
    material.opacity = alpha;
    for (const { body, lamp, side } of stations) {
      body.visible = lamp.mesh.visible = alpha > 0.001;
      if (!body.visible) continue;
      const x = side * scale * aspect * 0.95,
        y = -0.32 - 0.09 * scale;
      const size = Math.min(1, aspect * 1.35);
      body.position.set((x * depth) / Math.sqrt(3), (y * depth) / Math.sqrt(3), -depth);
      body.scale.setScalar(3 * size);
      body.rotation.set(0.09, -side * 0.22, side * 0.09);
      lamp.place(x, y, 0.49 * scale * size, alpha);
    }
  };
}

// A single batch of tapered, perspective stellar trails.
// The quiet setting keeps just the short dip into a dark, blue sky.
export function crossings({ root, layer, quality }: Stage) {
  const sky = layer(
    'interstellar-dusk',
    38,
    -10,
    `
    void main(){
      vec2 q=p*vec2(param.x,1.);
      float r=length(q);
      float halo=exp(-r*3.4);
      vec3 ink=vec3(.004,.009,.029)+vec3(.10,.24,.46)*halo;
      gl_FragColor=vec4(ink,fade*.99);
    }`,
  );
  const rand = seed(748);
  const count = quality === 'low' ? 460 : 900;
  const geometry = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(2, 2);
  geometry.setIndex(quad.index);
  geometry.setAttribute('position', quad.attributes.position);
  const stars = Float32Array.from({ length: count * 4 }, () => rand());
  geometry.setAttribute('star', new T.InstancedBufferAttribute(stars, 4));
  geometry.instanceCount = count;
  const progress = { value: 0 },
    strength = { value: 0 };
  const rays = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { progress, strength },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute vec4 star;
      uniform float progress,strength;
      varying vec2 uvTrail;
      varying vec3 light;
      void main(){
        float a=star.x*6.2831853;
        vec2 axis=vec2(cos(a),sin(a));
        float u=fract(star.y+progress*(.58+star.z*.66));
        float r=.035+2.9*u*u;
        float len=.004+strength*r*(.038+.28*star.z*star.z);
        vec2 xy=axis*(r+position.x*len)+vec2(-axis.y,axis.x)*position.y*(.0017+.003*star.w);
        gl_Position=projectionMatrix*vec4(xy*20.8,-36.,1.);
        uvTrail=position.xy;
        light=mix(vec3(.24,.56,1.),vec3(1.,.87,.65),star.w*star.w)
          *strength*(.27+star.z*.94)*smoothstep(.0,.32,u)*(1.-smoothstep(.88,1.,u));
      }`,
      fragmentShader: `varying vec2 uvTrail;varying vec3 light;
      void main(){
        float head=exp(-pow(abs(uvTrail.x-.65)*5.,2.));
        float v=uvTrail.y;
        float line=exp(-v*v*8.)*(.44+.4*uvTrail.x+.58*head);
        gl_FragColor=vec4(light,line*(1.-smoothstep(.79,1.,abs(uvTrail.x))));
      }`,
    }),
  );
  rays.name = 'hyperspace';
  rays.frustumCulled = false;
  rays.renderOrder = -9;
  root.add(rays);
  return (time: number, aspect: number, quiet: boolean) => {
    const centre = time < 100 ? 80 : time < 145 ? 120 : time < 200 ? 170 : 230;
    const d = Math.abs(time - centre);
    const intensity = 1 - ease(d, 0.24, 2.85);
    sky.param.x = aspect;
    sky.place(0, 0, aspect, intensity, 1);
    rays.visible = !quiet && intensity > 0.001;
    strength.value = intensity;
    progress.value = 1.6 * ease(time - centre, -2.85, 2.85);
  };
}
