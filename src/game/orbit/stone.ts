import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from '../andromeda';
import { ease, seed, type Stage } from './stage';

// The camera crosses the near rim of the large basin at about 61 seconds.
// Sweep the height field once from the sunward edge to bake long cast shadows.
export function basin({ root, grain, quality }: Stage) {
  const rand = seed(301);
  const n = quality === 'low' ? 144 : quality === 'medium' ? 210 : 288;
  const width = 1100,
    length = 1420;
  const geo = new T.PlaneGeometry(width, length, n, n * 2);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -length * 0.5 + 80);
  const p = geo.attributes.position;
  const basalt = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = -p.getZ(i);
    const hills = noise(x * 0.011, z * 0.01) * 13 + noise(x * 0.04, z * 0.04) * 6 + noise(x * 0.16, z * 0.16) * 3;
    const highland = ease(Math.abs(x) + noise(z * 0.02, 0) * 45, 105, 430) + ease(z, 710, 980);
    p.setY(i, hills + highland * (noise(x * 0.012, z * 0.014) * 55 + 15));
    basalt[i] = 0.74 + 0.34 * noise(x * 0.03, z * 0.03);
  }
  function crater(cx: number, cz: number, r: number) {
    const scale = Math.min(25, r * 0.29);
    const dx = width / n,
      dz = length / (n * 2);
    for (
      let j = Math.max(0, Math.floor((cz + 80 - 1.6 * r) / dz));
      j <= Math.min(2 * n, (cz + 80 + 1.6 * r) / dz);
      j++
    )
      for (
        let k = Math.max(0, Math.floor((cx + width * 0.5 - 1.6 * r) / dx));
        k <= Math.min(n, (cx + width * 0.5 + 1.6 * r) / dx);
        k++
      ) {
        const i = j * (n + 1) + k,
          x = p.getX(i),
          z = -p.getZ(i);
        const d = Math.hypot(x - cx, z - cz) / r + 0.038 * (noise(x * 0.05, z * 0.05) - 0.5);
        const floor = 1 - ease(d, 0.66, 1);
        const wall = Math.exp(-(((d - 1) / 0.156) ** 2));
        p.setY(
          i,
          p.getY(i) * (1 - 0.64 * floor) +
            scale * (wall * (0.55 + 0.42 * noise(x * 0.12, z * 0.13)) - 0.51 * floor),
        );
        basalt[i] *= 1 - 0.33 * floor + 0.16 * wall;
      }
  }
  crater(-52, 442, 207);
  for (let i = 0; i < 200; i++) crater(rand() * 850 - 425, rand() * 1030, 6 + rand() ** 3 * 54);
  crater(51, 383, 57);
  crater(-88, 344, 39);
  crater(-22, 488, 24);
  geo.computeVertexNormals();
  for (let j = 0; j <= 2 * n; j++) {
    let horizon = -100;
    for (let k = 0; k <= n; k++) {
      const i = j * (n + 1) + k,
        h = p.getY(i);
      const direct = Math.max(0, -geo.attributes.normal.getX(i) + 0.19 * geo.attributes.normal.getY(i));
      basalt[i] *= 0.235 + (0.21 + Math.sqrt(direct) * 0.61) * ease(h - horizon, -2, 2);
      horizon = Math.max(h, horizon) - (width / n) * 0.26;
    }
  }
  geo.setAttribute('light', new T.BufferAttribute(basalt, 1));
  const fade = { value: 0 };
  const surface = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { grain: { value: grain }, fade },
      transparent: true,
      vertexShader: `attribute float light; varying float sun; varying vec2 v;
      void main(){sun=light;v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v; varying float sun;uniform float fade;uniform sampler2D grain;
      void main(){
        float dust=texture2D(grain,v*.023).b;
        float rock=texture2D(grain,v*.004).r;
        float approach=clamp(gl_FragCoord.w*100.,0.,.6);
        float alpha=smoothstep(.34-approach*.55,1.-approach*.55,fade);
        gl_FragColor=vec4(vec3(.94,.94,.98)*sun*(.27+.67*dust+.49*rock),alpha);
      }`,
    }),
  );
  surface.name = 'tranquillity-basin';
  surface.renderOrder = -50;
  root.add(surface);
  const blocks = new T.InstancedMesh(
    new T.DodecahedronGeometry(1),
    new T.MeshLambertMaterial({ color: 0x757580, flatShading: true }),
    360,
  );
  const dummy = new T.Object3D();
  for (let i = 0; i < blocks.count; i++) {
    const j = Math.floor(rand() * n + 2) * (n + 1) + Math.floor((0.27 + rand() * 0.46) * n);
    dummy.position.fromBufferAttribute(p, j);
    const size = 0.32 + rand() ** 4 * 3.4;
    dummy.scale.set(size, 0.71 * size, 1.45 * size);
    dummy.rotation.set(rand(), rand() * 5, rand());
    dummy.updateMatrix();
    blocks.setMatrixAt(i, dummy.matrix);
  }
  surface.add(blocks);
  return (time: number) => {
    fade.value = ease(time, 49, 53) * (1 - ease(time, 75, 80));
    surface.visible = fade.value > 0.001;
    blocks.visible = fade.value > 0.96;
    const rim = ease(time, 56, 61) * (1 - ease(time, 61, 65));
    const travel = (time - 51) * 24;
    const elevation = 86 - 24 * rim + 225 * (1 - ease(time, 50, 59)) + 605 * ease(time, 69, 82);
    const pitch = 0.115 + 0.055 * rim - 0.17 * ease(time, 68, 81);
    // Rotate about the point below the rider, not the distant map origin.
    surface.rotation.x = pitch;
    surface.position.set(0, -elevation - travel * Math.sin(pitch), travel * Math.cos(pitch));
  };
}

function fragment(detail: number, index: number) {
  const geo = new T.IcosahedronGeometry(1, detail),
    p = geo.attributes.position;
  const scars = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const fault = x + 0.47 * y + noise(z * 3, y * 3 + index) * 0.24 - 0.19;
    const cut = Math.exp(-((fault / 0.083) ** 2));
    const ridge = noise(x * 2 + index + z, y * 2.7 + z * 2) - 0.5;
    const chips = noise(x * 8 + z * 4, y * 7 + index + z * 6);
    const d = Math.hypot(x - 0.32, y - 0.39, z - 0.88);
    const bowl = 0.15 * Math.exp(-(((d - 0.33) / 0.067) ** 2)) - 0.2 * (1 - ease(d, 0.23, 0.33));
    const r = 1 + ridge * 0.56 + 0.17 * (chips - 0.5) - 0.28 * cut + bowl;
    p.setXYZ(i, (x + 0.18 * y * z) * r, y * r + fault * 0.13, z * r * (0.84 + 0.23 * x));
    scars[i] = 0.9 + 0.3 * ridge - 0.63 * cut + 0.31 * bowl;
  }
  geo.setAttribute('scar', new T.BufferAttribute(scars, 1));
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  const smooth = mergeVertices(geo);
  smooth.computeVertexNormals();
  geo.dispose();
  return smooth;
}

const mineral = `
  varying vec3 v,n;
  varying float seam;
  uniform sampler2D grain;
  uniform float fade;
  void main(){
    vec3 dir=normalize(n);
    vec3 w=abs(normalize(v)); w*=w;
    vec3 f=texture2D(grain,v.xy*.59).rgb*w.z+texture2D(grain,v.yz*.59).rgb*w.x+texture2D(grain,v.zx*.59).rgb*w.y;
    vec3 chips=texture2D(grain,(v.xy+v.z*.74)*3.1).rgb;
    float strata=sin(v.y*56.+v.z*8.+f.r*5.+chips.g*1.7);
    dir=normalize(dir+(chips-.5)*.49+(f-.5)*.31);
    float fissure=smoothstep(.0,.13,abs(f.g-.45));
    float spec=pow(max(0.,dot(dir,normalize(vec3(-.69,.55,.49)))),22.);
    float sun=dot(dir,normalize(vec3(-.85,.41,-.09)));
    vec3 rock=mix(vec3(.29,.25,.23),vec3(.86,.74,.57),f.b+.14*strata);
    rock*=(.36+.73*fissure)*(.55+.84*chips.b);
    rock+=vec3(.18,.15,.13)*pow(abs(strata),12.)*chips.r;
    rock+=vec3(.32,.43,.52)*spec*smoothstep(.53,.71,f.r);
    vec3 col=rock*(.11+1.15*max(0.,sun))*seam+vec3(.028,.041,.08)*(1.+dir.y);
    gl_FragColor=vec4(col,fade);
  }`;

export function cathedral({ root, grain, quality, layer }: Stage) {
  const group = new T.Group();
  root.add(group);
  const rand = seed(1881);
  const fade = { value: 0 };
  const material = new T.ShaderMaterial({
    transparent: true,
    uniforms: { grain: { value: grain }, fade },
    vertexShader: `attribute float scar; varying vec3 v,n; varying float seam;
      void main(){v=position;n=normalMatrix*normal;seam=scar;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: mineral,
  });
  const pieces = Array.from({ length: 6 }, (_, i) =>
    fragment(quality === 'low' ? 11 : quality === 'medium' ? 17 : 24, i * 5),
  );
  // Offset, leaning piers and broken keystones. Keep the centreline open.
  const layout = [
    [-117, 5, -257, 70, 146, 69, -0.27],
    [120, -18, -272, 73, 175, 88, 0.23],
    [-39, 108, -271, 87, 46, 74, -0.08],
    [53, 106, -285, 36, 51, 58, 0.28],
    [-86, -75, -448, 62, 83, 98, -0.53],
    [115, 37, -516, 87, 83, 64, 0.1],
    [-143, 26, -714, 105, 156, 97, -0.12],
    [140, -73, -716, 96, 189, 71, -0.32],
    [-57, 104, -728, 64, 59, 93, -0.38],
    [51, 88, -753, 60, 46, 73, 0.43],
    [-198, -49, -986, 124, 111, 85, 0.3],
    [99, -65, -1063, 73, 75, 78, 0.63],
  ];
  const mountains = layout.map(([x, y, z, a, b, c, rot], i) => {
    const m = new T.Mesh(pieces[i % 6], material);
    m.position.set(x, y, z);
    m.scale.set(a, b, c);
    m.rotation.z = rot;
    m.renderOrder = -41;
    group.add(m);
    return m;
  });
  const chips = new T.InstancedMesh(
    fragment(3, 9),
    new T.MeshStandardMaterial({ color: 0x94826c, roughness: 0.82, transparent: true }),
    quality === 'low' ? 148 : 300,
  );
  chips.name = 'background-asteroids';
  chips.renderOrder = -42;
  const unit = new T.Object3D();
  for (let i = 0; i < chips.count; i++) {
    const r = 0.42 + rand() ** 4 * 10;
    unit.position.set((i % 2 ? 1 : -1) * (26 + r + rand() ** 2 * 314), rand() * 320 - 160, -60 - rand() * 1220);
    unit.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    unit.scale.set(r, r * (0.42 + 0.59 * rand()), r * 1.35);
    unit.updateMatrix();
    chips.setMatrixAt(i, unit.matrix);
  }
  group.add(chips);
  const comet = layer(
    'passing-comet',
    1150,
    -70,
    `
    void main(){
      vec2 q=turn(-.39)*p+vec2(.79,0.);
      float r=length(q);
      float x=max(.0,q.x);
      float w=.007+x*.038;
      float dustTail=bell((q.y+.074*x*x)/(.009+x*.057));
      float ion=bell(q.y/w);
      float tail=smoothstep(-.02,.04,q.x)*exp(-x*2.)*(1.-smoothstep(1.,1.7,x));
      float streak=.48+dust(vec2(x*.34,q.y*8.-.1)+.01*warp(q*2.));
      vec3 col=vec3(.46,.79,1.)*(ion+.7*bell(q.y/w*4.))*tail*streak+
        vec3(1.,.89,.7)*dustTail*.61*tail*streak+
        vec3(.34,.87,.94)*.85*exp(-r*36.)+vec3(1.7)*bell(r*95.);
      gl_FragColor=vec4(col,fade);
    }`,
    true,
  );
  return (time: number, aspect: number, quiet: boolean) => {
    fade.value = ease(time, 80, 85) * (1 - ease(time, 115, 120));
    group.visible = fade.value > 0.001;
    group.position.z = (time - 81) * 26;
    chips.material.opacity = fade.value;
    mountains.forEach((m, i) => {
      m.rotation.y = (i % 3) * 0.51 + (quiet ? 0 : (time - 92) * (i % 2 ? -0.023 : 0.018));
      m.rotation.x = 0.15 * Math.sin(i + (quiet ? 0 : time * 0.07));
    });
    const narrow = Math.min(1, aspect);
    const width = 0.52 + 0.68 * narrow;
    comet.place(
      0.73 * width + (1.034 - 2.37 * ease(time, 96, 119)) * narrow,
      0.39 * width + 0.382 - 0.88 * ease(time, 96, 119),
      width,
      ease(time, 97, 103) * (1 - ease(time, 113, 120)),
    );
  };
}
