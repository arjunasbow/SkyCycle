import * as T from 'three';
import type { Quality } from '../world';
import { Surface, paint, random, tau, type Random } from './nile-geometry';
import { foliage, spray } from './nile-plants';

/** Reflect the colonnade by intersecting the reflected sightline with its two
 * main planes. These small pools don't need another render of the temple. */
function water(time:T.IUniform) {
  return new T.ShaderMaterial({
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),time},fog:true,side:T.DoubleSide,
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 vPosition;
      void main(){
        vPosition=position;
        vec4 mvPosition=viewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform float time;
      varying vec3 vPosition;
      void main(){
        vec3 p=vPosition;
        float d=-p.z;
        // A grazing pixel can cover several ripples. Suppress unresolved
        // wavelengths before they distort the reflected architecture.
        vec2 phase=vec2(5.2,12.6)*d+vec2(1.7,-2.3)*p.x+time*vec2(.72,-.93);
        vec2 weight=1.-smoothstep(vec2(.48),vec2(2.6),fwidth(phase));
        float ripple=dot(weight*vec2(.68,.32),sin(phase));
        vec3 ray=p-cameraPosition;
        float depth=-ray.z/max(.1,abs(ray.x));
        float atColumn=d+(15.-abs(p.x))*depth;
        float atPalm=d+(11.86-abs(p.x))*depth;
        // Measure before wrapping or adding the filtered ripple. Nested
        // derivatives of the ripple's pixel footprint are undefined in GLSL.
        float wc=.23+.76*fwidth(atColumn);
        float wt=.13+.76*fwidth(atPalm);
        atColumn+=.23*ripple;
        atPalm+=.09*ripple;
        float column=1.-smoothstep(1.21-wc,1.21+wc,abs(mod(atColumn-278.,8.)-4.));
        column=mix(column,.30,smoothstep(.9,2.4,wc));
        float tree=1.-smoothstep(.27-wt,.27+wt,abs(abs(mod(atPalm-281.5,21.)-10.5)-4.6));
        tree*=1.-smoothstep(.17,.58,wt);
        vec3 under=vec3(.009,.117,.127);
        vec3 reflection=mix(vec3(.065,.19,.207),vec3(.49,.392,.25),column);
        reflection=mix(reflection,vec3(.047,.036,.021),tree*.7);
        float fresnel=pow(1.-clamp(-ray.y/length(ray),.0,1.),3.);
        vec3 c=mix(under,reflection,fresnel);
        c+=vec3(.105,.078,.043)*smoothstep(.34,1.,ripple)*fresnel;
        float edge=min(2.225-abs(abs(p.x)-7.375),7.8-abs(mod(d-292.+10.5,21.)-10.5));
        c*=.43+.57*smoothstep(.02,.69,edge);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

function lily(m:Surface,x:number,d:number,rand:Random) {
  const size=.13+rand()*.19,y=.313+rand()*.011;
  const center=m.vertex([x,y,d],0x38492d);
  const a=rand()*tau;
  for(let i=0;i<=9;i++){
    const t=a+i*.63;
    const k=m.vertex([x+size*Math.sin(t),y+.009,d+size*Math.cos(t)],0x8e9c42);
    if(i>0)m.tri(center,k-1,k);
  }
  if(rand()>.36)return;
  const white=rand()>.42;
  for(let j=0;j<10;j++){
    const u=j*tau/10,s=Math.sin(u),c=Math.cos(u);
    const length=.13+.022*(j%3),tip=white?0xffecd4:0xadc4ff;
    const k=m.vertex([x,y+.04,d],0xffca4e);
    m.vertex([x-.056*s,y+.11,d+.056*c],white?0xfda430:0x6357c1);
    m.vertex([x+length*c,y+.21+rand()*.13,d+length*s],tip);
    m.vertex([x+.056*s,y+.11,d-.056*c],white?0xfff9d1:0x655be3);
    m.quad(k,k+1,k+2,k+3);
  }
}

export function gardens(scene:T.Scene,quality:Quality,time:T.IUniform) {
  const plants=new Surface(),pads=new Surface(),pool=new Surface(),rand=random(623);
  for(const s of [-1,1]){
    for(const d of [292,313,334]){
      pool.face([s*5.15,.297,d-7.8],[s*9.6,.297,d-7.8],[s*9.6,.297,d+7.8],[s*5.15,.297,d+7.8],0xffffff);
      for(let j=0;j<(quality==='low'?14:26);j++){
        const x=s*(5.72+3.26*rand()),depth=d+(rand()-.5)*14.49;
        lily(pads,x,depth,rand);
      }
      for(let i=0;i<32;i++){
        const x=s*(10.3+rand()*2.2),z=d+(rand()-.5)*14.6;
        spray(plants,x,.102,z,1.65,.85+rand()*1.08,-s*.55,0xacc171,i%4?'reeds':'papyrus');
      }
    }
    for(let i=0;i<56;i++){
      const x=s*(11.28+rand()*4),d=181+rand()*63;
      spray(plants,x,.038,d,2,1.04+rand()*1.1,-s*.8,0xd0c875,i%6?'reeds':'papyrus');
    }
  }
  plants.mesh(scene,foliage(scene).leaves);
  pads.mesh(scene,paint());
  pool.mesh(scene,water(time));
}

/** The grille lights a few drifting grains. Incense and ember haloes share the
 * same point buffer. Everything is a function of ride time, including on replay. */
export function incense(quality:Quality,time:T.IUniform) {
  const pos:number[]=[],seed:number[]=[],id:number[]=[],rand=random(503);
  function put(x:number,y:number,d:number,type:number,offset:number) {
    pos.push(x,y,-d);seed.push(offset);id.push(type);
  }
  const low=quality==='low';
  for(let d=383;d<530;d+=30)for(const s of [-1,1]){
    put(s*3.35,1.99,d,1,rand());
    const count=low?9:22;
    for(let j=0;j<count;j++)put(s*3.35,1.99,d,2,(j+rand()*.3)/count);
  }
  for(let i=0;i<(low?320:1300);i++)put((rand()-.5)*14,.3+rand()*12,363+rand()*165,0,rand());
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seed,1));
  geometry.setAttribute('kind',new T.Float32BufferAttribute(id,1));
  const size=new T.Vector2();
  const mat=new T.ShaderMaterial({
    uniforms:{time,viewport:{value:size}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute float kind,seed;
      varying vec4 tint;
      uniform float time;
      uniform vec2 viewport;
      void main(){
        vec3 p=position;
        float phase=seed*6.283+p.x;
        float diameter=1.;
        if(kind>1.5){
          float t=fract(seed+.18*time);
          p.y+=t*3.46;
          p.x+=.04*sin(phase)+(.065+t*.42)*sin(t*7.-time*1.72)-t*.41;
          p.z+=.08*sin(phase*2.)+t*.41*sin(t*5.+time*1.57);
          tint=vec4(mix(vec3(1.,.51,.19),vec3(.91,.83,.76),t*2.),.103*(1.-t));
          diameter=.25+.87*t;
        }else if(kind>.5){
          tint=vec4(1.,.32,.075,.63+.05*sin(phase+time*2.7));
          diameter=1.69;
        }else{
          p.x+=.34*sin(time*.33+phase);
          p.z+=.39*cos(time*.67+phase);
          p.y+=.21*sin(time*.46+p.z);
          float lit=1.-smoothstep(1.,3.,abs(p.y+1.79*(p.x+10.5)-17.5));
          tint=vec4(1.,.83,.57,.07+.36*lit);
          diameter=.04+.044*seed;
        }
        vec4 mv=viewMatrix*vec4(p,1.);
        tint.a*=(1.-smoothstep(32.,84.,-mv.z))*smoothstep(.24,2.1,-mv.z);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(.5*viewport.y*projectionMatrix[1][1]*diameter/max(.1,-mv.z),1.,kind>.5?152.:3.2);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        vec2 uv=2.*gl_PointCoord-1.;
        float falloff=max(0.,1.-dot(uv,uv));
        gl_FragColor=vec4(tint.rgb,tint.a*falloff*falloff*falloff);
      }`,
  });
  const points=new T.Points(geometry,mat);
  points.onBeforeRender=(renderer)=>{renderer.getDrawingBufferSize(size)};
  return points;
}
