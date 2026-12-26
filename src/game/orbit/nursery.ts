import * as T from 'three';
import { ease, seed, type Stage } from './stage';
import { starLight } from './earth';

const veil = `
  void main(){
    vec2 v=p*vec2(.91,.53);
    vec2 f=warp(v*.72);
    vec2 q=v+f*.132+.039*warp(v*2.7+f*.11);
    float strand=warp(q*1.6).x;
    float knots=dust(q*2.4)*.68+.21*dust(q*9.)+.11*dust(q*29.);
    float d=v.y+.15*sin(v.x*6.+param.x)+.31*f.x+.16*strand;
    float light=bell(d*4.8)*(.44+.68*knots);
    float colour=smoothstep(-.4,.37,v.x+f.y*.51+param.y);
    vec3 warm=mix(vec3(.48,.039,.096),vec3(1.,.58,.26),knots*knots);
    vec3 cool=mix(vec3(.22,.087,.59),vec3(.03,.81,.94),smoothstep(.26,.82,knots));
    vec3 gas=mix(warm,cool,colour);
    gas+=vec3(.44,.16,.28)*bell((d+.095)*74.)*.43;
    gas+=vec3(.62,.42,.29)*bell((d-.047)*47.)*.49;
    gas*=.29+1.6*smoothstep(.22,.85,knots+strand*.27);
    gas*=1.-.94*bell((d+.045+strand*.35)*16.)*smoothstep(.33,.56,dust(q*.67));
    gl_FragColor=vec4(gas,fade*light*(1.-smoothstep(.48,1.,length(p))));
  }`;

const pillar = `
  float finger(vec2 q,float width){
    q.x+=q.y*.23;
    return length(vec2(q.x,max(0.,q.y)))-width+.145*min(0.,q.y);
  }
  void main(){
    vec2 v=p*vec2(.71,1.05);
    vec2 a=v+param.xy;
    vec2 f=warp(a*.96);
    vec2 q=a+.077*f+.027*warp(a*3.1+f*.085);
    float granules=dust(q*1.8)*.55+.25*dust(q*6.7)+.13*dust(q*17.)+.07*dust(q*41.);
    vec2 s=v+f*.148+.127*(granules-.5)+.028*warp(q*4.6);
    float d=finger(s-vec2(-.024,.36),.111);
    d=min(d,finger(s-vec2(.12,.21),.056));
    d=min(d,finger(s-vec2(-.18,-.088),.071));
    d=min(d,finger(s-vec2(.36,-.39),.104));
    float glow=exp(-abs(d)*8.);
    float edge=bell((d-.015)*24.);
    float hot=bell((d-.008)*112.);
    float scatter=sat(.19+granules+f.y*.34);
    vec3 ion=mix(vec3(1.,.48,.21),vec3(.32,.68,1.),param.z);
    vec3 body=mix(vec3(.011,.009,.038),vec3(.35,.125,.054),granules*granules);
    vec3 col=body*(.38+.96*glow)+ion*glow*scatter*.53;
    col+=(edge*ion*.71+hot*vec3(.71,.66,.54))*(.22+.74*granules)*smoothstep(-.65,.6,s.y+.32+f.y);
    float alpha=max(1.-smoothstep(-.028,.06,d),sat(glow*1.58));
    gl_FragColor=vec4(col,alpha*fade*(1.-smoothstep(.71,1.,max(abs(p.x),abs(p.y)))));
  }`;

export function nursery(stage: Stage) {
  const clouds = [0, 1, 2].map((i) => stage.layer('emission-nebula', 1260 - i * 86, -89 + i, veil, true));
  const fingers = [0, 1, 2, 3].map((i) => stage.layer('molecular-cloud', 800 - i * 125, -60 + i, pillar));
  const stars = Array.from({ length: 14 }, (_, i) =>
    stage.layer(
      i < 2 ? 'binary' : 'protostar',
      i < 2 ? 275 : 900 - i,
      i < 2 ? -49 : -71 + (i % 2),
      starLight,
      true,
    ),
  );
  const rand = seed(127);
  const clusters = stars.map((star, i) => {
    const cold = i % 3 === 0;
    star.param.set(cold ? 0.24 : 1, cold ? 0.58 : 0.42, cold ? 1 : 0.11, 0);
    return [rand() * 2.9 - 1.45, rand() * 1.34 - 0.67, 0.09 + rand() ** 3 * 0.25];
  });
  return (time: number, aspect: number) => {
    const fade = ease(time, 170, 176) * (1 - ease(time, 225, 230));
    const transit = ease(time, 166, 235);
    const binary = ease(time, 195, 212) * (1 - ease(time, 219, 229));
    const narrow = Math.min(1, aspect);
    clouds.forEach((cloud, i) => {
      cloud.mesh.rotation.z = [0.42, -0.75, -0.16][i];
      cloud.param.set(2.4 * i, (i - 1) * 0.34, 0, 0);
      cloud.place(
        [-0.24, 0.84, -1.23][i] + (i - 1) * transit * 0.87,
        [0.25, 0.17, -0.37][i] + (transit - 0.5) * 0.51,
        [2.6, 1.81, 1.63][i] + transit * 0.74,
        fade * (i ? 0.86 : 0.81) * (1 - 0.49 * binary),
        1.46 + transit * 0.47,
      );
    });
    stars.forEach((star, i) => {
      if (i < 2) {
        const s = i ? 1 : -1;
        star.place(
          s * (0.19 + 0.23 * binary) * narrow,
          0.28 + s * (time - 210) * 0.014,
          (0.29 + binary * 1.23) * (i ? 0.71 : 1),
          fade * binary * 1.34,
        );
      } else {
        const [x, y, size] = clusters[i];
        star.place(x * (0.72 + transit * 0.62), y + 0.16 * transit, size, fade);
      }
    });
    fingers.forEach((finger, i) => {
      const side = i % 2 ? 1 : -1;
      const front = i >= 2;
      const u = ease(time, front ? 194 : 166, front ? 233 : 205);
      finger.param.set(0.17 * i, 0.32 * i, i === 1 || i === 2 ? 1 : 0, 0);
      finger.mesh.rotation.z = side * (front ? 2.21 : -0.46);
      const alpha = fade * ease(u, 0, 0.14) * (1 - ease(u, 0.78, 1));
      finger.place(
        side * ((front ? 0.72 : 0.4) * narrow + u * u * 1.8),
        (front ? 0.71 : -0.73) + (i % 2 ? 0.21 : -0.16),
        0.69 + u * 1.28,
        alpha,
        1.24 + u * 1.83,
      );
    });
  };
}

export function heavens({ root, quality }: Stage) {
  const rand = seed(719);
  const geo = new T.BufferGeometry(),
    stars: number[] = [],
    light: number[] = [];
  const total = quality === 'low' ? 5200 : quality === 'medium' ? 9200 : 14800;
  for (let i = 0; i < total; i++) {
    const dense = i > total * 0.44,
      cluster = i % 5;
    const spread = rand() ** 1.6 * 0.52;
    const x = dense
      ? [-0.71, 0.56, 0.67, -0.32, 1.1][cluster] + (rand() - 0.5) * spread * 2
      : (rand() - 0.5) * 5.6;
    const y = dense
      ? [0.49, 0.31, -0.42, -0.51, 0.63][cluster] + (rand() - 0.5) * spread * 2
      : (rand() - 0.5) * 2.5;
    stars.push(x * 855, y * 855, -1481);
    light.push(rand(), rand() ** 5, dense ? 1 : 0);
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(stars, 3));
  geo.setAttribute('star', new T.Float32BufferAttribute(light, 3));
  const uniforms = { shine: { value: 1 }, clusters: { value: 0 } };
  const sky = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms,
      vertexShader: `attribute vec3 star;varying vec3 tint;uniform float shine,clusters;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=1.42+star.y*2.9;
        tint=mix(vec3(.52,.72,1.),vec3(1.,.8,.57),star.x)*(.19+.76*star.y)*mix(shine,clusters,star.z);
      }`,
      fragmentShader: `varying vec3 tint;
      void main(){vec2 v=gl_PointCoord-.5;gl_FragColor=vec4(tint,exp(-dot(v,v)*19.));}`,
    }),
  );
  sky.name = 'starfield';
  sky.renderOrder = -100;
  root.add(sky);
  return (time: number, fade: number) => {
    uniforms.shine.value =
      (0.58 + 0.33 * ease(time, 25, 48) - 0.5 * ease(time, 49, 56) + 0.39 * ease(time, 70, 89)) * fade;
    uniforms.clusters.value = ease(time, 164, 188) * (1 - ease(time, 221, 240)) * 0.85;
  };
}
