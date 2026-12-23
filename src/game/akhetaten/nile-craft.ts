import * as T from 'three';
import { Surface, paint, random, tau, type Point } from './nile-geometry';

const cedar=0x9b5330, rope=0x703f28, linen=0xffe6bc;
const ochre=0xf5b959, lake=0x1d7d81, madder=0xb94121;

export function worker(s:Surface, x:number,y:number,d:number, reaching=false) {
  const skin=0x944329;
  for(const i of [-1,1]) {
    s.rod([x+i*.135,y,d+i*.1],[x+i*.09,y+.87,d],.05,skin,.091);
    const bend:Point=[x+i*.21,y+1.05,d-.025];
    s.rod([x+i*.15,y+1.33,d],bend,.064,skin,.047);
    s.rod(bend,[x+i*.165,y+(reaching?1.19:.81),d-(reaching?.24:.08)],.052,skin,.035);
  }
  s.lathe(x,y,d,[[.83,.11],[1,.13],[1.32,.19],[1.41,.044],[1.49,.044]],skin);
  s.lathe(x,y,d,[[.57,.196],[.81,.171],[.98,.14]],linen);
  s.lathe(x,y,d,[[.94,.152],[1,.145]],ochre);
  s.lathe(x,y,d,[[1.42,.042],[1.52,.113],[1.66,.102],[1.71,.02]],skin);
  s.lathe(x,y,d,[[1.59,.117],[1.7,.1],[1.735,0]],0x251e22);
}

function hull(s:Surface, length:number, ceremonial:boolean) {
  // Raised papyrus-shaped ends, strakes, and a painted sheer band.
  const sections=24;
  const profile=[
    [-.59,.47,0x331e20],[-.17,.85,0x593024],[.16,.93,0x70311d],
    [.23,.96,ceremonial?lake:cedar],[.49,1,ceremonial?ochre:0xd98d42],
    [.535,1,ceremonial?madder:0x81351b],[.69,1,ochre],[.78,1,0x703819]
  ];
  for(const side of [-1,1]) {
    for(let i=0;i<=sections;i++) {
      const t=i/sections*2-1;
      const y=t**4*(1.56-.62*t);
      const width=(1-.97*t**4)*length*.102;
      for(let j=0;j<profile.length-1;j++) {
        const [h,r,colour]=profile[j], [hh,rr]=profile[j+1];
        const shade=(side===1?.56-t*.18:1.04+t*.07)*(.74+.26*j/6);
        s.vertex([side*r*width,h+y,t*length/2],colour,shade);
        const p=s.vertex([side*rr*width,hh+y,t*length/2],colour,shade);
        const n=(profile.length-1)*2;
        if(i)s.quad(p,p-1,p-n-1,p-n);
      }
    }
    const a=length*.32;
    s.rod([side*1.1,2.1,a-.6],[side*1.62,-.18,a+2.2],.062,cedar);
    s.rod([side*1.49,.42,a+1.47],[side*1.62,-.18,a+2.22],.19,rope,.18);
  }
  s.box(0,.54,0,length*.165,.14,length*.61,cedar);
  for(const side of [-1,1]) {
    const y=2.49-.62*side;
    s.lathe(0,y-.31,side*length*.5,[[0,.11],[.31,.119],[.48,.21],[.54,0]],ochre);
  }
}

function sail(s:Surface, stripe:number) {
  s.rod([0,.6,0],[0,11.86,0],.142,cedar,.09,7);
  for(const i of [-1,1]) {
    s.rod([0,11.65,0],[0,1.56,i*6.9],.043,rope);
    s.rod([i*5.5,10.8,0],[0,1.45,6.65],.039,rope);
    s.rod([i*5.9,3.8,0],[0,1.45,6.7],.038,rope);
    for(let k=1;k<=4;k++)s.rod([i*1.37*k,11.02-.015*k*k,0],[0,11.78,0],.029,rope);
  }
  // Individually shaded strips of linen with darker seams at tension lines.
  const rows=[0,.03,.046,.054,.072,.16,.28,.4,.52,.64,.76,.88,.94,.957,.976,1];
  for(let i=0;i<=26;i++) {
    const f=i/13-1, pull=.91+.39*(1-f*f);
    const at = (u:number):Point => [
      f*(5.95-.52*u),3.91+u*7.1-f*f*.24,
      -Math.sin(Math.PI*u)*(pull+Math.sin(i*2.9)*.035)-.11
    ];
    for(let j=0;j<rows.length-1;j++) {
      const colour=j===1||j===3||j===13?stripe:linen;
      const light=(.46+.56*rows[j]-.3*f)*(i%2?.97:1.06);
      s.vertex(at(rows[j]),colour,light);
      const p=s.vertex(at(rows[j+1]),colour,light);
      const n=(rows.length-1)*2;
      if(i)s.quad(p,p-1,p-n-1,p-n);
    }
  }
  // The strips above share a fixed row stride. Add yards after all the cloth.
  for(const u of [0,1]) for(let j=0;j<13;j++) {
    const end=(f:number):Point=>[f*(5.95-.52*u),3.91+u*7.1-f*f*.24,-.11];
    s.rod(end(j/6.5-1),end((j+1)/6.5-1),.061,cedar);
  }
  for(const i of [-1,1]) worker(s,i*.62,.69,4.2,i>0);
  worker(s,.3,.69,-4.75);
  for(let i=0;i<5;i++) {
    s.lathe(i%2-.55,.68,-2.5+i*.55,[[0,.14],[.56,.29],[.7,.13],[.78,.14],[.79,0]],0xcf763c);
  }
}

function royalCabin(s:Surface,length:number) {
  s.box(0,.68,0,3.45,2.72,length*.26,linen);
  for(const side of [-1,1]) {
    s.box(side*1.74,1.71,0,.06,1.13,4.62,lake);
    for(let i=-5;i<=5;i++)s.box(side*1.78,1.68,i*.44,.054,1.2,.055,ochre);
    for(let j=1;j<=6;j++)s.box(0,.68+(j-1)*.34,side*(3.28+(6-j)*.31),1.4,.36,.33,0xe9a455);
    for(const x of [-1,1]) for(const i of [-1,1]) {
      s.rod([x*.89,1,side*7.26+i*.94],[x*.89,3.65,side*7.26+i*.94],.083,ochre);
    }
    s.box(0,3.62,side*7.26,2.37,.15,2.42,lake);
    s.box(0,3.77,side*7.26,2.56,.13,2.55,ochre);
  }
  for(let i=0;i<3;i++)s.box(0,3.35+i*.146,0,3.81+i*.13,.146,6.9+i*.12,[lake,madder,ochre][i]);
  s.box(0,3.8,.12,2.6,.75,4.6,linen);
  s.box(0,4.55,.12,2.97,.16,4.96,lake);
  worker(s,1.12,.84,-5.24,true);
  worker(s,.23,.94,6.41);
}

/** A water-plane projection of the actual boat vertices. The projected
 * silhouette costs a draw but needs no extra camera, pass or render target. */
function reflection(clock: {value:number}, texture:T.Texture) {
  return new T.ShaderMaterial({
    uniforms:{clock,noise:{value:texture}},transparent:true,side:T.DoubleSide,
    depthWrite:false,forceSinglePass:true,vertexColors:true,
    vertexShader:`
      uniform float clock;
      varying vec3 pigment;
      varying vec3 surface;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        p.y = -max(.001,p.y);
        float k=cameraPosition.y / max(.01,cameraPosition.y-p.y);
        surface=mix(cameraPosition,p,k);
        surface.x += .086*sin(surface.z*5.+clock*.93);
        surface.y=.014;
        pigment=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      uniform sampler2D noise;
      varying vec3 pigment;
      varying vec3 surface;
      void main(){
        float wave=texture2D(noise,surface.xz*vec2(.13,.62)+vec2(.04,-.11)*clock).r;
        float falloff=1.-smoothstep(20.,104.,distance(cameraPosition,surface));
        gl_FragColor=vec4(pigment*.52+vec3(.012,.065,.09),
          falloff*(.093+.75*smoothstep(.23,.71,wave)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

export function craft(parent:T.Group,clock:{value:number},texture:T.Texture) {
  const painted=paint(), mirror=reflection(clock,texture);
  const ships=[
    [-29,31,1.12,-.09,0],
    [-65,98,.71,.19,1],
    [-26,108,1,.16,2],
    [-79,177,1.04,-.69,0],
    [-53,172,.69,.25,1],
    [-99,216,.83,.3,1],
  ].map(([x,d,size,yaw,kind])=>{
    const boat=new T.Group();
    boat.position.set(x,0,-d);
    boat.scale.setScalar(size);
    boat.rotation.y=yaw;
    const s=new Surface();
    hull(s,kind===2?24:16,kind===2);
    if(kind===2) royalCabin(s,24);
    else sail(s,kind===1?lake:madder);
    const hullMesh=s.mesh(boat,painted);
    const echo=new T.Mesh(hullMesh.geometry,mirror);
    echo.renderOrder=1;
    boat.add(echo);
    parent.add(boat);
    return {boat,x,d,yaw,moored:kind===2};
  });
  return (time:number)=>{
    for(let i=0;i<ships.length;i++) {
      const {boat,x,d,yaw,moored}=ships[i];
      const flow=moored?0:time*(.28+.07*i);
      boat.position.x=x+flow*Math.sin(yaw);
      boat.position.z=-d+flow*Math.cos(yaw);
      boat.rotation.z=.014*Math.sin(time*.75+i);
      boat.position.y=.038*Math.sin(time*1.29+i);
    }
  };
}

/** Distant sails catch the evening light in the closing aerial view. The whole
 * flotilla shares one mesh, including the dark water beneath each hull. */
export function farCraft(parent:T.Group) {
  const s=new Surface();
  for(const [x,d,size,a] of [
    [-125,866,1,.02], [-178,911,1.08,-.24], [-133,935,.69,.34],
    [-163,1001,.84,-.09], [-195,1027,.58,.29], [-127,1048,.76,.14]
  ]) {
    const c=Math.cos(a)*size, b=Math.sin(a)*size;
    const p=(u:number,y:number,v:number):Point=>[x+u*c-v*b,size*y,d+u*b+v*c];
    for(let i=0;i<10;i++) {
      const lo=i*.2-1, hi=lo+.2;
      const rim=(f:number,side:number,y=0)=>p((1-f**4)*1.76*side,1.17+2.45*f**4+y,9*f);
      s.face(rim(lo,-1),rim(hi,-1),rim(hi,1),rim(lo,1),0xb16a3d);
      for(const side of [-1,1]) {
        s.face(rim(lo,side,-1.34),rim(hi,side,-1.34),rim(hi,side),rim(lo,side),rope,.56,.91);
        s.face(rim(lo,side,-.21),rim(hi,side,-.21),rim(hi,side),rim(lo,side),ochre);
      }
      const cloth=(f:number,y:number):Point=>p(f*(6.9-.068*y),y-.33*f*f,-.97*Math.sin((y-3.8)*.385));
      for(const [bottom,top,colour] of [[3.8,4.27,madder],[4.27,8.2,linen],[8.2,11.6,linen],[11.6,12,madder]]) {
        s.face(cloth(lo,bottom),cloth(hi,bottom),cloth(hi,top),cloth(lo,top),colour,.78+.19*lo,1.31);
      }
    }
    s.rod(p(0,1.16,0),p(0,12.58,0),.16,cedar,.11,4);
    for(const v of [-5.1,4.52]) {
      s.rod(p(.1,1.17,v),p(.1,2.1,v),.27,linen,.17,4);
      s.rod(p(.1,2.1,v),p(.1,2.8,v),.19,rope,.154,4);
      s.rod(p(-.53,1.17,v*.69),p(-.53,1.96,v*.69),.38,0x96432e,.27,4);
    }
    for(const side of [-1,1]) {
      s.rod(p(0,12.48,0),p(0,2.52,side*7.8),.064,rope,.064,3);
      s.face(p(0,.034,-8.7),p(1.95*side,.034,-2),p(2.31*side,.034,5.47),p(0,.034,10),0x2d6570,.31,.89);
    }
  }
  return s.mesh(parent,paint());
}

/** Egrets in loose flights. uv holds wing extension and phase. */
export function flights(parent:T.Group,clock:{value:number}) {
  const birds=paint(),rand=random(1791);
  birds.onBeforeCompile=shader=>{
    shader.uniforms.flightTime=clock;
    shader.vertexShader='uniform float flightTime;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
        float wing = sin(flightTime*10.8+uv.y);
        transformed.y += uv.x * wing * .72;
        transformed.z -= uv.x * uv.x * .14 * cos(flightTime*10.8+uv.y);`);
  };
  const flocks=[7,13,9].map(n=>{
    const s=new Surface();
    for(let i=0;i<n;i++) {
      const side=i%2?1:-1;
      const x=-i*1.13+rand()*.65,y=rand()*2.13,d=side*i*1.26+rand();
      const f=rand()*tau;
      s.rod([x-.29,y,d],[x+.26,y,d],.084,linen,.059);
      s.rod([x+.12,y,d],[x+.32,y+.095,d],.047,linen,.055);
      s.rod([x+.32,y+.095,d],[x+.54,y+.095,d],.032,rope,.004);
      for(const wing of [-1,1]) {
        const p=s.vertex([x-.18,y,d],0xefe9d2);
        s.vertex([x+.092,y,d],0xede7de);
        s.vertex([x+.123,y+.14,d+wing*.39],0xefdfca,1,.36,f);
        s.vertex([x-.175,y+.07,d+wing*.39],0xbeb9ac,1,.36,f);
        s.vertex([x-.31,y+.094,d+wing*.84],0x67636a,1,.89,f);
        s.quad(p,p+1,p+2,p+3);
        s.tri(p+2,p+3,p+4);
      }
    }
    return s.mesh(parent,birds);
  });
  return (time:number,evening:boolean)=>{
    birds.color.setHex(evening?0x765049:0xffffff);
    for(let i=0;i<flocks.length;i++) {
      flocks[i].scale.setScalar((i===1?1.41:1.11)*(evening?1.79:1));
      if(evening) {
        const x=-163-i*21+time*7.33;
        flocks[i].position.set(x,47+i*8+time*1.1+Math.sin(time*.49),-894-i*87-time*.61);
        continue;
      }
      const t=time-i*19;
      const x=(t-9)*5.35;
      flocks[i].position.set(x,(i===1?13:6.5)+t*.092+Math.sin(t*.5),-49-i*58-t*.12);
      // Let the camera frustum cull the flock. A fixed x cutoff can switch
      // birds on in plain sight during the early turn toward the river.
    }
  };
}
