import * as T from 'three';
import { ease, seed, type Stage } from './stage';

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
      gl_FragColor=vec4(ink,fade);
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
    const centre = time < 115 ? 80 : time < 190 ? 150 : 230;
    const d = Math.abs(time - centre);
    const intensity = 1 - ease(d, 1, 5);
    sky.param.x = aspect;
    sky.place(0, 0, aspect + 0.45, intensity, 1.35);
    rays.visible = !quiet && intensity > 0.001;
    strength.value = intensity;
    progress.value = 2.5 * ease(time - centre, -5, 5);
  };
}
