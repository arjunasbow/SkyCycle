import * as T from 'three';
import type { Quality } from '../world';

export const ease = T.MathUtils.smoothstep;
export const mix = T.MathUtils.lerp;
export function seed(n: number) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Tileable, mip-filtered turbulence. Precompute octaves once and sample at
// different scales in the rock, gas, ice and cloud shaders.
function turbulence() {
  const size = 512,
    data = new Uint8Array(size * size * 4),
    random = seed(94);
  const field = new Float32Array(size * size);
  for (let channel = 0; channel < 3; channel++) {
    field.fill(0);
    for (let n = 8; n <= size; n *= 2) {
      const tile = Float32Array.from({ length: n * n }, () => random() - 0.5);
      const weight = (8 / n) ** (channel === 2 ? 0.27 : 0.63);
      for (let y = 0; y < size; y++) {
        const v = (y * n) / size,
          j = Math.floor(v),
          b = ease(v - j, 0, 1);
        const row = j * n,
          next = ((j + 1) % n) * n;
        for (let x = 0; x < size; x++) {
          const u = (x * n) / size,
            i = Math.floor(u),
            k = (i + 1) % n,
            a = ease(u - i, 0, 1);
          field[y * size + x] +=
            weight * mix(mix(tile[row + i], tile[row + k], a), mix(tile[next + i], tile[next + k], a), b);
        }
      }
    }
    for (let i = 0; i < field.length; i++)
      data[i * 4 + channel] = T.MathUtils.clamp(128 + field[i] * (channel === 2 ? 95 : 139), 0, 255);
  }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

export const shared = `
  uniform float t, fade;
  uniform vec4 param;
  uniform sampler2D grain;
  varying vec2 p;
  varying vec3 ray;
  float sat(float a){return clamp(a,0.,1.);}
  float bell(float a){return exp(-a*a);}
  vec2 warp(vec2 v){return texture2D(grain,v).rg-.5;}
  float dust(vec2 v){return texture2D(grain,v).b;}
  mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
`;

// Only the distant sky and the closing tableau follow the camera in depth.
// Everything on the route lives under fixed, in the same units as the bike.
export function stage(scene: T.Scene, quality: Quality) {
  const root = new T.Group();
  const fixed = new T.Group();
  scene.add(root, fixed);
  const grain = turbulence();
  const maps: T.Texture[] = [grain],
    pending: Promise<void>[] = [];
  function atlas(file: string) {
    if (typeof document === 'undefined') return grain;
    const map = new T.Texture();
    maps.push(map);
    pending.push(
      new T.ImageLoader().loadAsync('./orbit/' + file + '.jpg').then((image) => {
        const limit = quality === 'high' ? 4096 : quality === 'medium' ? 3072 : 2048;
        if (image.width > limit) {
          const canvas = document.createElement('canvas');
          canvas.width = limit;
          canvas.height = limit / 2;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(image, 0, 0, limit, limit / 2);
          map.image = canvas;
        } else map.image = image;
        map.wrapS = T.RepeatWrapping;
        map.needsUpdate = true;
      }),
    );
    return map;
  }
  const plane = new T.PlaneGeometry(2, 2);
  const clock = { value: 0 };
  // Colours are composed directly in display space, including the additive
  // layers. No bloom pass and no second tone map on the night photographs.
  function layer(name: string, depth: number, order: number, shader: string, additive = false, extra = {}) {
    const param = new T.Vector4();
    const uniforms = { t: clock, grain: { value: grain }, fade: { value: 1 }, param: { value: param }, ...extra };
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `varying vec2 p; varying vec3 ray;
        void main(){ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: shared + shader,
    });
    const mesh = new T.Mesh(plane, material);
    mesh.name = name;
    mesh.renderOrder = order;
    root.add(mesh);
    const unit = depth / Math.sqrt(3);
    return {
      mesh,
      param,
      anchor(x: number, y: number, z: number, r: number, h = r) {
        fixed.add(mesh);
        mesh.position.set(x, y, -z);
        mesh.scale.set(r, h, 1);
      },
      fade(alpha: number) {
        mesh.visible = alpha > 0.001;
        uniforms.fade.value = alpha;
      },
      place(x: number, y: number, r: number, alpha = 1, h = r) {
        mesh.visible = alpha > 0.001 && r > 0;
        mesh.position.set(x * unit, y * unit, -depth);
        mesh.scale.set(r * unit, h * unit, 1);
        uniforms.fade.value = alpha;
      },
    };
  }
  // Real mesh normals and viewing rays for close approaches. Transparent
  // objects use explicit order to composite the sky and the jump transitions.
  function surface(name: string, geometry: T.BufferGeometry, order: number, shader: string, extra = {}) {
    const fade = { value: 1 };
    const material = new T.ShaderMaterial({
      uniforms: { grain: { value: grain }, t: clock, fade, ...extra },
      transparent: true,
      depthWrite: true,
      vertexShader: `varying vec3 point,ray;
        void main(){
          point=position;
          ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: shared + 'varying vec3 point;\n' + shader,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.renderOrder = order;
    fixed.add(mesh);
    return {
      mesh,
      fade(alpha: number) {
        mesh.visible = alpha > 0.001;
        fade.value = alpha;
      },
    };
  }
  return { root, fixed, surface, layer, grain, clock, maps, pending, atlas, quality };
}
export type Stage = ReturnType<typeof stage>;
