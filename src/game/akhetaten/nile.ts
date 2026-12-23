import * as T from 'three';
import type { Quality } from '../world';
import { bank } from '../egypt-view';
import { Surface, random, shade, ease, tau, type Random } from './nile-geometry';
import { addPalms, foliage, spray } from './nile-plants';
import { craft, farCraft, flights, worker } from './nile-craft';

export { addPalms };

export function addFarPalms(scene:T.Scene, trees:[x:number,d:number,height:number][]) {
  const s=new Surface();
  for(const [x,d,h] of trees) {
    spray(s,x,0,d,h*.56,h,0,0xffefc4,'palm');
    spray(s,x,0,d,h*.56,h,Math.PI/2,0xe6eac5,'palm');
  }
  return s.mesh(scene,foliage(scene).leaves);
}

const shore = (d:number) => bank(d)-6-94*ease(d,124,305)+.41*Math.sin(d*.52)+.23*Math.sin(d*.89);

/** Two periodic scales and their slope, shared by water, reflections, and silt. */
function ripples() {
  const n=128,rand=random(4124),data=new Uint8Array(n*n*4);
  const height=new Float32Array(n*n);
  for(let size=2;size<=n;size*=2) {
    const field=Float32Array.from({length:size*size},rand);
    const get=(x:number,y:number)=>field[(x%size)+(y%size)*size];
    for(let i=0;i<n*n;i++) {
      const x=(i%n)*size/n,y=Math.floor(i/n)*size/n;
      const a=Math.floor(x),b=Math.floor(y);
      const u=ease(x-a,0,1),v=ease(y-b,0,1);
      const noise=(get(a,b)*(1-u)+get(a+1,b)*u)*(1-v)+(get(a,b+1)*(1-u)+get(a+1,b+1)*u)*v;
      height[i]+=noise/7;
      if(size===8)data[i*4+3]=height[i]*595;
    }
  }
  for(let i=0;i<n*n;i++) {
    const j=i%n===n-1 ? i-n+1 : i+1;
    data[i*4]=T.MathUtils.clamp((height[i]-.5)*523+128,0,255);
    data[i*4+1]=T.MathUtils.clamp((height[i]-height[j])*1080+128,0,255);
    data[i*4+2]=T.MathUtils.clamp((height[i]-height[(i+n)%(n*n)])*1080+128,0,255);
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter; map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

const vertex = `
  #include <fog_pars_vertex>
  varying vec3 world;
  varying vec3 tint;
  varying vec2 coord;
  void main(){
    world=position;
    tint=color;
    coord=uv;
    vec4 mvPosition=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;
const fragment = `
  #include <fog_pars_fragment>
  uniform sampler2D noise;
  varying vec3 world;
  varying vec3 tint;
  varying vec2 coord;
  uniform float t;
  uniform float day;`;
const grade = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const water = fragment + `
  void main(){
    vec3 eye=normalize(cameraPosition-world);
    vec2 p=world.xz;
    vec4 wide=texture2D(noise,p*vec2(.022,.095)+t*vec2(.002,-.018));
    vec4 fine=texture2D(noise,p*vec2(.103,.39)+t*vec2(-.017,.041));
    vec2 slopes=(fine.gb-.5)*.134 + (wide.gb-.5)*.21;
    float grazing=clamp(eye.y+slopes.y,0.,1.);
    float edge=min(coord.x,110.-coord.x);
    vec3 deep=mix(vec3(.014,.085,.133),vec3(.027,.149,.213),wide.a);
    vec3 sky=mix(vec3(1.,.51,.27),vec3(.97,.71,.46),day);
    vec3 reflection=mix(sky,vec3(.115,.30,.41),smoothstep(.0,.28,grazing));
    float specular=pow(1.-grazing,3.);
    vec3 c=mix(deep,reflection,.18+.66*specular);
    c*=.81+.35*wide.r;
    float shadow=smoothstep(.003,.051,grazing);
    c*=mix(.54,1.,shadow);
    c=mix(c*vec3(.36,.60,.47),c,smoothstep(.0,2.+wide.a*4.,edge));
    vec3 light=normalize(mix(vec3(-.52,.19,-1.),vec3(-.46,.65,-.65),day));
    vec3 r=reflect(-eye,normalize(vec3(slopes.x*.62,1.,slopes.y*1.6)));
    vec2 a=normalize(r.xz)-normalize(light.xz);
    float angle=dot(a,a);
    float alignment=abs(r.y-light.y);
    float wake=exp(-angle*23.) * exp(-alignment*1.9);
    float path=exp(-angle*330.) * exp(-alignment*4.6);
    float sparkle=pow(max(0.,dot(r,light)),440.);
    float flicker=smoothstep(.52,.72,wide.g*.61+fine.r*.39);
    c+=vec3(1.,.43,.075)*(wake*.45+path*.87+sparkle*2.9+flicker*wake*2.73);
    gl_FragColor=vec4(c,1.);
  ` + grade;
const soil = fragment + `
  void main(){
    vec2 p=world.xz;
    float grain=texture2D(noise,p*.49).r;
    float stone=texture2D(noise,p*.147).a;
    float flood=texture2D(noise,p*.031).r;
    float ruts=texture2D(noise,vec2(coord.x*.67,p.y*.057)).r;
    vec3 earth=tint*(.53+.33*grain+.39*stone+.32*flood+.14*ruts);
    float edge=abs(coord.x)+grain*.29+stone*.67+flood*.94;
    vec3 sand=vec3(.65,.326,.153)*(.29+.61*grain+.32*stone+.45*ruts);
    float flecks = texture2D(noise,p*1.63).r;
    sand *= .89+.19*flecks+.23*smoothstep(.76,.88,flecks)-.27*(1.-smoothstep(.14,.28,flecks));
    sand*=mix(vec3(.57,.51,.53),vec3(1.),day);
    float tread=1.-smoothstep(3.46,4.52,edge);
    gl_FragColor=vec4(mix(earth,sand,tread*coord.y),1.);
  ` + grade;

function river(scene:T.Scene,texture:T.Texture,clock:{value:number},day:{value:number}) {
  const dirt=new Surface(),channel=new Surface();
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),noise:{value:texture},t:clock,day};
  const shader=(fragmentShader:string)=>new T.ShaderMaterial({
    uniforms,vertexColors:true,vertexShader:vertex,fragmentShader,side:T.DoubleSide,fog:true
  });
  const a=shader(soil),b=shader(water);
  const edge=(x:number,y:number,d:number,c:number,path:boolean)=>{
    dirt.vertex([x,y,d],c,1,x-bank(d),path?1:0);
  };
  let first=true;
  for(let d=-38;d<=1320;d+=d<285?1:5) {
    const x=shore(d),c=bank(d);
    const k=channel.vertex([x-110,0,d],0xffffff,1,0,0);
    channel.vertex([x,0,d],0xffffff,1,110,0);
    if(k) channel.quad(k-2,k-1,k+1,k);
    const path=d<=180;
    edge(x-128,.034,d,0x806238,false);
    edge(x-114,.26,d,0x52744a,false);
    edge(x-110,-.01,d,0x47372d,false);
    edge(x,-.004,d,0x43332a,false);
    edge(x+.66,path?.082:.04,d,0x455b36,false);
    edge(x+1.23,path?.097:.04,d,0x6d7732,path);
    edge(c-3.5,.1,d,0x958340,path);
    edge(c+3.5,.1,d,0x84763c,path);
    edge(c+5,.084,d,0x9f9e3f,path);
    edge(c+10,.077,d,0xb7a745,false);
    edge(c+37,.066,d,0x788543,false);
    edge(c+62,.018,d,0xc89055,false);
    const index=k/2*12;
    if(!first)for(let j=0;j<11;j++) {
      if(j===2 || (j>=5 && !path))continue;
      const p=index+j;
      dirt.quad(p,p+1,p-11,p-12);
    }
    first=false;
  }
  dirt.mesh(scene,a);
  channel.mesh(scene,b);
}

function lotus(s:Surface,x:number,d:number,rand:Random) {
  const radius=.12+rand()*.16;
  const centre=s.vertex([x,.014,d],0x293d32);
  for(let j=0;j<=8;j++) {
    const a=.46+tau*.91*j/8;
    const p=s.vertex([x+radius*Math.cos(a),.018,d+radius*Math.sin(a)],0x758132);
    if(j)s.tri(centre,p-1,p);
  }
  if(rand()>.26)return;
  for(let j=0;j<9;j++) {
    const a=tau*j/9;
    const c=Math.cos(a),b=Math.sin(a);
    const p=s.vertex([x,.032,d],0xfed047);
    s.vertex([x-.056*b,.076,d+.056*c],0x6265db);
    s.vertex([x+.141*c,.19+rand()*.08,d+.141*b],0xe8edff);
    s.vertex([x+.056*b,.076,d-.056*c],0x9786f1);
    s.quad(p,p+1,p+2,p+3);
  }
}

function thicket(scene:T.Scene,start:number,end:number,rand:Random,low:boolean) {
  const m=foliage(scene),leaves=new Surface(),stems=new Surface();
  const ao=new Surface();
  for(let d=start;d<end;d+=low?.63:.36) {
    const c=bank(d);
    const gap=.51+.31*Math.sin(d*.33)+.19*Math.sin(d*1.41);
    const w=shore(d);
    if(gap>rand()*.81) {
      shade(ao,w+.27,d,.95,.79,.112,.62);
      spray(leaves,w+.18,.018,d,1.51,.48+1.03*rand(),rand()*tau,0x859440,'reeds');
      if(!low)spray(leaves,w+.7,.041,d,1.13,.37+.64*rand(),rand()*tau,0xbbbd64,'reeds');
    }
    if(rand()<.78) spray(leaves,c+3.98+rand()*1.36,.067,d,1.4,.26+rand()*.38,rand()*tau,0xc6b252,'reeds');
    if(gap>.48)for(let j=0;j<(low?1:2);j++) {
      const x=w-rand()*.72, y=(1+rand()*1.41)*gap;
      const top=x+rand()*.53-.25;
      stems.rod([x,-.01,d],[top,y,d],.021,0x829333,.013,3);
      spray(leaves,top,y-.093,d,.78,.56,rand()*1.25,0xacbc63,'papyrus');
      if(!low) spray(leaves,top,y-.093,d,.75,.49,-rand()*1.55,0xbdc159,'papyrus');
      if(rand()<.67)lotus(stems,w-.7-rand()*2.13,d,rand);
    }
  }
  stems.mesh(scene,m.bark);
  ao.mesh(scene,m.ao);
  
  for(let j=0;j<(low?140:389);j++) {
    const d=start+rand()*(end-start);
    const x=bank(d)+(j%2?1:-1)*(3.16+rand()*1.41);
    spray(leaves,x,.046,d,.38,.16+rand()*.18,rand()*tau,rand()>.42?0xc2b847:0x928d49,'reeds');
    if(d>126&&x<bank(d))spray(leaves,x-1.6,.043,d,.71,.42+rand()*.55,rand()*tau,0x829343,'reeds');
  }
  leaves.mesh(scene,m.leaves);
}

function farms(scene:T.Scene,rand:Random,low:boolean) {
  const m=foliage(scene),s=new Surface(),crop=new Surface(),ao=new Surface();
  for(let i=0;i<8;i++) {
    const d=19+i*19, x=bank(d)+12;
    const grain=i%3!==0;
    for(let j=0;j<8;j++) {
      const z=d+j*2.15;
      const start=bank(z)+5.42;
      s.box(start+5,.066,z,10,.09,2.13,grain?0x806324:0x62712c);
      shade(ao,start+1.5,z,3.8,1.67,.128,.73);
      for(let k=0;k<6;k++) {
        const a=start+k*1.78;
        spray(crop,a,.11,z,2.53,.81+rand()*.45,rand()*.31,
          grain?0xffd553:0x99be46,grain?'crop':'reeds');
        if(!low) spray(crop,a,.11,z,2.41,1.05,1.43,grain?0xf9cb48:0x8ab64b,grain?'crop':'reeds');
      }
    }
    for(let j=0;j<3;j++) {
      const px=x+7+j*7.7, h=3+rand()*3.43;
      const c=rand()<.52 ? 0xf2c593:0xde8957;
      s.box(px,.026,d,6,h,8,c);
      s.box(px,h,d,6.17,.23,8.2,0xc27c47);
      s.box(px,h+.23,d,6.21,.19,8.25,linen);
      s.box(px-3.04,.15,d,.09,2.17,1.54,0x3e2117);
      s.box(px-3.09,2.21,d,.19,.29,1.83,0x255964);
      for(const side of [-1,1]) {
        s.box(px-3.06,h-.92,d+side*2,.09,.55,.88,0x39211d);
        s.box(px+side*1.49,h-.92,d-4.03,1,.62,.085,0x553229);
      }
      if(rand()>.4) s.box(px+1,h+.38,d+.53,3.8,1.7,4.5,c);
      shade(ao,px-2,d,6,6,.12,.91);
    }
    if(i===2||i===5||i===6) {
      worker(s,x-2,.09,d-2);
      worker(s,x-1,.09,d-1.6,true);
      shade(ao,x-1.4,d-2,1.23,1.2,.121);
      for(let j=0;j<4;j++) s.lathe(x-3,.12,d-2+j*.36,[[0,.1],[.27,.167],[.51,.097],[.55,.09]],0xb1562c);
    }
  }
  landing(s,ao);
  s.mesh(scene,m.bark); crop.mesh(scene,m.leaves); ao.mesh(scene,m.ao);
}
const linen=0xffdb9c;

/** The Amarna quay relief shows a gangplank and mooring stakes.
 * Offloading jars echoes the cargo of the outgoing sailboat. */
function landing(s:Surface,ao:Surface) {
  const d=104, x=shore(d)+.5;
  for(const end of [-1,1]) {
    const z=d+end*9;
    const px=shore(z)+.67;
    s.rod([px,.015,z],[px,1.24,z],.081,0x80462b);
    s.rod([px,1.04,z],[-24.8-end*1.6,1.15,z+4],.032,0x875433);
  }
  for(let i=0;i<31;i++) {
    const f=i/30;
    s.box(-24.63+(x+24.63)*f,.65-.57*f,d,.36,.11,1.24,i%4===0?0xc78c51:0xad6d43);
  }
  for(const px of [x-1.5,x-6.1]) for(const side of [-1,1]) {
    s.rod([px,-.02,d+side*.51],[px,.91,d+side*.51],.079,0x8a4b2d);
  }
  worker(s,x-1,.28,d,true);
  for(let i=0;i<4;i++) {
    s.lathe(x+.32,.105,d+.74+i*.39,[[0,.087],[.32,.172],[.62,.077],[.73,.091],[.74,0]],0xb56a39);
  }
  shade(ao,x-4.9,d,5.9,1.45,.021,1.44);
  shade(ao,x+.44,d+1.18,.69,2,.119,1);
}

/** Silt berms, irrigated plots and small groups of palms beneath the cliffs. */
function westBank(parent:T.Group,scene:T.Scene) {
  const m=foliage(scene),s=new Surface(),green=new Surface(),rand=random(1778);
  const colours=[0x829342,0x59793d,0x799049,0xb99845,0x997539];
  for(let d=790;d<1200;) {
    const span=10+rand()*19;
    for(let i=0;i<3;i++) {
      const x=-218-i*12;
      const crop=colours[Math.floor(rand()*colours.length)];
      const h=.29+rand()*.31;
      s.box(x,.01,d+span*.5,11.44,h,span-.64,crop);
      for(let j=0;j<4;j++)s.box(x-4.2+j*2.8,h+.013,d+span*.5,.34,.047,span-.98,0x8c8431);
    }
    if(rand()>.36)for(let i=0;i<4;i++) {
      spray(green,-228-rand()*12,.14,d+i*3,6.17,8+rand()*6.47,1.12,0xffefc4,'palm');
    }
    for(let i=0;i<span;i+=2.31)spray(green,-211.4,.15,d+i,4.27,1.1+rand()*1.34,.94,0x9ca74e,'reeds');
    d+=span;
  }
  s.mesh(parent,m.bark);
  green.mesh(parent,m.leaves);
}

export function addNile(scene:T.Scene,quality:Quality) {
  const low=quality==='low', texture=ripples(), rand=random(39422);
  const clock={value:0}, day={value:0};
  const vessels=new T.Group(), evening=new T.Group(), flock=new T.Group();
  scene.add(vessels,evening,flock);
  river(scene,texture,clock,day);
  const boats=craft(vessels,clock,texture), birds=flights(flock,clock);
  const sails=farCraft(evening);
  westBank(evening,scene);
  for(let i=0;i<3;i++) thicket(scene,60*i-5,60*i+55,rand,low);
  farms(scene,rand,low);
  const trees:[number,number,number][]=[];
  for(const d of [5,17,29,59,68,85,101,109,132,142,156,166]) {
    const h=7+rand()*4.6;
    trees.push([bank(d)+5.3,d,h]);
  }
  for(const d of [43,54,78,100,123,136,157,167])trees.push([bank(d)-4.58,d,6.73+rand()*4.96]);
  for(let d=0;d<170;d+=11)trees.push([bank(d)+16,d,7+rand()*8]);
  addPalms(scene,trees,quality);
  const far:[number,number,number][]=[];
  for(let d=0;d<1320;d+=2+rand()*3.7) {
    const x=shore(d);
    if(Math.sin(d*.076)+rand()*.82>-.16)far.push([x-113-rand()*7,d,6+rand()*9]);
    if(d>185&&Math.sin(d*.19)+rand()>-.27)far.push([x+2.6+rand()*4.6,d,4+rand()*7.41]);
  }
  addFarPalms(scene,far);
  const shrubs=new Surface();
  for(let d=-10;d<345;d+=1.36) {
    spray(shrubs,shore(d)-111.8,.12,d,5.6,1+rand()*2.8,.93,0x829e4a,'reeds');
    if(d>179)spray(shrubs,shore(d)+1.2,.03,d,4.6,.67+rand()*1.94,.69,0xb6b646,'reeds');
  }
  const plants=foliage(scene);
  shrubs.mesh(scene,plants.leaves);
  plants.surface.value=texture;
  return (seconds:number,reduced:boolean)=>{
    clock.value=reduced?0:seconds;
    day.value=ease(seconds*3,0,208);
    plants.time.value=clock.value;
    plants.sunrise.value=day.value;
    vessels.visible=seconds<82;
    evening.visible=seconds>270;
    flock.visible=vessels.visible||evening.visible;
    if(vessels.visible) boats(clock.value);
    if(evening.visible) {
      const t=reduced ? 0 : seconds-292;
      sails.position.z=t*.49;
      birds(t,true);
    } else if(vessels.visible) {
      birds(clock.value,false);
    }
  };
}
