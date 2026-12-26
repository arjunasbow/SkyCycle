import * as T from 'three';
import { ease, mix, seed, type Stage } from './stage';

// The paired logarithmic arms and gold-to-blue gradient echo the Palace sky.
const disc = `
  void main(){
    vec2 q=p+.036*warp(p*.83);
    float r=length(q);
    float a=atan(q.y,q.x)-4.*log(r+.09);
    vec2 v=vec2(r,.18*sin(a));
    float clumps=dust(p*1.7)*.53+dust(p*8.)*.29+dust(p*31.)*.18;
    float phase=a*2.+1.28*warp(v*2.).x+.68*(clumps-.5);
    float arm=.5+.5*cos(phase);
    float dustLane=pow(.5+.5*cos(phase+.89),7.);
    float dust2=pow(.5+.5*cos(phase*2.-.31),6.);
    float gaps=1.-(.62*dustLane+.29*dust2)*smoothstep(.06,.29,r);
    vec3 gold=vec3(1.,.72,.44);
    vec3 frost=vec3(.31,.59,1.);
    vec3 col=mix(gold,frost,smoothstep(.04,.61,r));
    col*=.21+(.4*arm+.68*arm*arm)*(.2+1.83*clumps);
    col+=vec3(.58,.58,.76)*arm*pow(clumps,4.)*2.;
    col+=vec3(.94,.21,.38)*smoothstep(.64,.8,clumps)*arm;
    col*=gaps*(.34+clumps*1.35)*exp(-r*1.52);
    col*=.84*smoothstep(.03,.24,r)+.16;
    col+=gold*.48*exp(-r*3.)+vec3(1.,.88,.75)*.83*bell(length(p*vec2(.8,1.3))*10.);
    col*=.84+.16*gaps;
    gl_FragColor=vec4(col,fade*(1.-smoothstep(.68,.99,r))*smoothstep(27.,138.,-ray.z));
  }`;

function spiral(stage: Stage) {
  const galaxy = stage.layer('spiral-galaxy', 694, -80, disc, true);
  const satellites = [0, 1].map((i) => stage.layer('magellanic-cloud', 1175 - i, -84, disc, true));
  const rand = seed(84),
    pos: number[] = [],
    colour: number[] = [];
  const total = stage.quality === 'low' ? 5200 : stage.quality === 'medium' ? 10500 : 18600;
  for (let i = 0; i < total; i++) {
    const r = rand() ** 0.89 * 0.91;
    const a = 4 * Math.log(r + 0.09) + (i % 2) * Math.PI + (rand() - 0.5) * (i % 4 ? 1.27 : 5.7);
    const h = (rand() - 0.5) * (0.15 * Math.exp(-r * 11) + 0.047);
    pos.push(r * Math.cos(a), r * Math.sin(a), h);
    colour.push(r, rand() ** 4, rand());
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('light', new T.Float32BufferAttribute(colour, 3));
  const uniforms = { fade: { value: 0 } };
  const stars = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 light;varying vec3 tint;uniform float fade;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((.9+light.y*2.7)*640./max(190.,-v.z),1.,6.);
        tint=mix(vec3(1.,.79,.52),vec3(.38,.67,1.),smoothstep(.04,.7,light.x))+
          vec3(.38,.24,.14)*light.z;
        tint*=fade*(.22+.68*light.y)*(.29+.71*smoothstep(.01,.27,light.x))*smoothstep(20.,160.,-v.z);
      }`,
      fragmentShader: `varying vec3 tint;
      void main(){vec2 v=gl_PointCoord-.5;gl_FragColor=vec4(tint,exp(-dot(v,v)*19.));}`,
    }),
  );
  stars.renderOrder = -79;
  galaxy.mesh.add(stars);
  galaxy.anchor(-61, 56, 3100, 308);
  galaxy.mesh.rotation.set(-0.81, 0, 0.32, 'ZXY');
  satellites[0].anchor(-400, 227, 3290, 88, 54);
  satellites[1].anchor(302, -72, 3270, 73, 30);
  satellites[0].mesh.rotation.z = 0.6;
  satellites[1].mesh.rotation.z = -0.78;
  return (time: number) => {
    const alpha = ease(time, 149, 151) * (1 - ease(time, 218, 223));
    galaxy.fade(alpha);
    uniforms.fade.value = alpha;
    for (const sat of satellites) sat.fade(alpha * 0.83);
  };
}

const lens = `
  float hash(vec2 v){
    vec3 p3=fract(vec3(v.xyx)*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  void main(){
    vec2 q=turn(-.132)*p*3.24;
    float r=length(q);
    float a=atan(q.y,q.x);
    float aa=max(.003,fwidth(r));
    // Radial thin-lens mapping of the background point field.
    vec2 sky=q*(1.-1.08/max(.09,r*r))*11.;
    vec2 id=floor(sky);
    float seed=hash(id);
    float star=bell(length(fract(sky)-.5)*15.)*smoothstep(.84,1.,seed);
    vec3 skyCol=vec3(.49,.72,1.)*star;
    float hole=smoothstep(.973-aa,.973+aa,r);
    vec3 heat=vec3(1.,.39,.097);
    vec3 pale=vec3(1.,.87,.59);
    float beam=1.-.33*q.x/max(r,.03);
    float streams=.41+.79*dust(vec2(r*2.,sin(a)*.12+t*.013));
    float ring=bell((r-1.)/(.009+aa))+.31*bell((r-1.)/.056);
    float arc=bell((r-1.13-.054*cos(a))/.116);
    vec3 col=skyCol*.71+heat*arc*streams*beam*.75+heat*.39*exp(-abs(r-1.)*2.8);
    col+=pale*ring*(.81+.18*cos(a*3.));
    col*=hole;
    // Near equatorial sheet and a second, inverted image of the far sheet.
    float x=q.x;
    float y=q.y+.12+.11*bell(x*1.6);
    float disc=length(vec2(x,y*5.2));
    float bands=.25+.65*dust(vec2(y*1.28+abs(x)*.04,t*.034+x*.19))+.25*dust(vec2(y*7.,x*.53));
    float radial=1.-smoothstep(1.03,3.,disc);
    float plane=bell(y/(.053+.05*abs(x)))*bands*radial;
    float upper=length(vec2(x,(q.y-.055)*.84));
    float lower=length(vec2(x,(q.y+.082)*1.13));
    float image=bell((upper-1.17)/.119)*smoothstep(-.1,.38,q.y)
      +.67*bell((lower-1.13)/.051)*smoothstep(.07,.6,-q.y);
    float discLight=(image*streams*.85+plane*1.46)*(1.-param.x);
    col+=heat*discLight*beam+pale*discLight*discLight*.55;
    col+=heat*bell(y*.86)*radial*.19*(1.-param.x);
    col+=pale*param.x*bell((r-1.)/.046);
    gl_FragColor=vec4(col,fade*(1.-smoothstep(2.5,3.2,r)));
  }`;

export function ocean(stage: Stage) {
  const great = spiral(stage);
  // A few foreground galaxies separate from the deep field on approach.
  const outskirts = [
    [-235, 86, 3700, 102, 56, 0.41],
    [138, -56, 3770, 81, 13, -0.65],
    [270, 116, 4070, 98, 36, 0.26],
    [-406, -125, 4460, 107, 48, -0.29],
  ].map(([x, y, d, r, h, angle]) => {
    const cloud = stage.layer('island-universe', 1000, -83, disc, true);
    cloud.anchor(x, y, d, r, h);
    cloud.mesh.rotation.z = angle;
    return cloud;
  });
  const ring = stage.layer('einstein-ring', 840, -63, lens);
  ring.anchor(0, 11.085, 4230, 52.3 * 3.24);
  const distant = stage.layer('distant-lens', 835, -63, lens);
  const vista = stage.layer('last-spiral', 1120, -82, disc, true);
  // A single batched deep field of tiny tilted galaxies.
  const rand = seed(292),
    geo = new T.BufferGeometry(),
    p: number[] = [],
    v: number[] = [];
  for (let i = 0; i < 2200; i++) {
    p.push((rand() - 0.5) * 3180, (rand() - 0.5) * 1600, -2100 - rand() * 3500);
    v.push(rand(), rand(), rand() ** 4);
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('seed', new T.Float32BufferAttribute(v, 3));
  const fade = { value: 0 };
  const field = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { fade },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 seed;varying vec3 v;varying float strength;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=(5.+seed.z*33.)*clamp(950./max(1.,-eye.z),.6,2.);
        strength=smoothstep(80.,290.,-eye.z)*(1.-smoothstep(1280.,1690.,-eye.z));
        v=seed;
      }`,
      fragmentShader: `varying vec3 v;varying float strength;uniform float fade;
      void main(){
        float a=v.x*6.28;vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*(gl_PointCoord-.5);
        p.y*=1.+v.y*3.;float r=length(p);
        vec3 col=mix(vec3(.47,.67,1.),vec3(1.,.61,.38),v.x);
        gl_FragColor=vec4(col,fade*strength*exp(-r*10.)*(.76+.24*sin(atan(p.y,p.x)*2.-r*24.)));
      }`,
    }),
  );
  field.name = 'deep-field';
  field.renderOrder = -94;
  stage.fixed.add(field);
  return (time: number, aspect: number, home: boolean) => {
    great(time);
    for (const cloud of outskirts) cloud.fade(0.72 * ease(time, 229, 231) * (1 - ease(time, 277, 299)));
    const post = time - 300;
    const approach = ease(time, 235, 300);
    // Both branches must meet on exactly the same frame at the scoring cutoff.
    const leave = home ? 0 : ease(post, 2.4, 7);
    const passage = home ? ease(post, 0, 4.4) : 0;
    const narrow = Math.min(1, aspect);
    // Leave only stars before the third jump. The next deep field
    // enters under cover of hyperspace, together with the lens.
    const deepField = 1 - ease(time, 212, 223) + ease(time, 229, 235);
    fade.value = ease(time, 149, 165) * deepField * (1 - 0.68 * approach) * (1 - ease(post, 0, 4));
    field.visible = fade.value > 0.001;
    // The centre is straight ahead for the entire approach. Hold the
    // final bearing while the passage opens, or dissolve to the wide vista.
    const size = 0.34 + 0.66 * narrow;
    // Let the close lens disappear completely before revealing its distant view.
    const wide = ease(post, 2.4, 6);
    ring.mesh.scale.setScalar((52.3 + passage ** 3 * 205) * 3.24 * size);
    ring.fade(ease(time, 229, 231) * (home ? 1 - ease(post, 3.1, 4.5) : 1 - ease(post, 0, 2.4)));
    distant.place(-0.66 * narrow, 0.39, 0.156 * 3.24 * size, home ? 0 : wide * (1 - ease(post, 10, 12.5)));
    ring.param.x = home ? ease(post, 0, 2.4) : 0;
    vista.place(0.43 * narrow, -0.06, mix(0.37, 1.56, leave), leave * (1 - ease(post, 10, 12.5)), 0.49);
    vista.mesh.rotation.z = 0.31;
  };
}
