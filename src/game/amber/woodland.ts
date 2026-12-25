import * as T from 'three';
import type { Quality } from '../world';
import { flightLine, PASS } from './course';
import { bell, bridgeSpan, ease, noise, region, river, roadAt, roadGap, seeded, vineyard } from './geography';
import { surface, woodCover } from './landscape';
import { Batch, type Paint } from './paint';
import { inBrook } from './railway-brook';

const V=T.Vector3;
const greens=[0xb6b8bf,0xc0c8b3,0xe0d5a5,0xaec6be,0xacc7c2,0xcfc98f,0x9caeaa,0xc4c698];
const fall=[0xffad6b,0xf89553,0xffd469,0xfce085,0xffc749];
function foliage(i:number,light:number,gold=false) {
  const c=new T.Color(gold?fall[i%fall.length]:greens[i%greens.length]);
  return c.multiplyScalar(light*(gold?1.73:1));
}

/** Inset UVs preserve transparent gutters through the first mip levels.
 * The inclination turns the second tier of sprays into an overhead crown. */
export function spray(b:Batch,tile:number,x:number,y:number,z:number,w:number,h:number,angle:number,
  tint:number|T.Color,tilt=0,light=1,shade=.68) {
  const dx=Math.cos(angle)*w/2, dz=Math.sin(angle)*w/2;
  const ax=-Math.sin(angle)*Math.sin(tilt)*h,az=Math.cos(angle)*Math.sin(tilt)*h;
  const uy=Math.cos(tilt)*h;
  const l=(tile%4+.012)*.25,r=l+.244,bot=(3-Math.floor(tile/4)+.011)*.25,top=bot+.244;
  b.quad(b.vertex(x-dx,y,z-dz,tint,shade*light,l,bot),b.vertex(x+dx,y,z+dz,tint,shade*light,r,bot),
    b.vertex(x+dx+ax,y+uy,z+dz+az,tint,light,r,top),b.vertex(x-dx+ax,y+uy,z-dz+az,tint,light,l,top));
}
export function leaves(paint:Paint,filter=.384) {
  return new T.MeshBasicMaterial({map:paint.canopy,side:T.DoubleSide,alphaTest:filter,vertexColors:true});
}
export function tree(b:Batch,x:number,y:number,z:number,h:number,w:number,tile:number,angle:number,tint:number|T.Color,full=true) {
  const lean=tile===3?.02:.109;
  spray(b,tile,x,y,z,w,h,angle,tint,lean);
  spray(b,tile,x,y,z,w*.98,h*.98,angle+Math.PI*.5,tint,-lean,.94);
  if(full) {
    // At altitude the upper face of the crown hides the cruciform trunk.
    const a=angle-.4,d=w*.32;
    spray(b,tile===3?10:8+tile%2,x+Math.sin(a)*d,y+h*.68,z-Math.cos(a)*d,
      w*.75,w*.7,a,tint,1.42,.84,.83);
  }
}
function planted(b:Batch,trunks:Batch,x:number,z:number,h:number,w:number,tint:T.Color,seed:number,willow=false) {
  const y=surface(x,z)-.35,rand=seeded(seed);
  const a=rand()*6.28, fork=.3+rand()*.16;
  const foot=new V(x,y-.45,z);
  const shoulder=new V(x+Math.sin(a)*h*.05,y+h*fork,z+Math.cos(a)*h*.05);
  trunks.rod(foot,shoulder,h*.029,0x655343,h*.018,7);
  for(let i=0;i<6;i++) {
    const t=i*2.399+a,r=i===5?0:w*(.16+.13*rand());
    const end=new V(shoulder.x+Math.sin(t)*r,y+h*(i===5?.79:.49+.17*rand()),shoulder.z+Math.cos(t)*r);
    trunks.rod(shoulder,end,h*.014,0x6d5943,.04,5);
    const tile=willow?10:8+(i%2);
    const l=w*(.46+.21*rand());
    for(let j=0;j<2;j++) {
      const angle=t+j*1.55,tilt=j?.81:-.19;
      const d=Math.sin(tilt)*l*.44;
      spray(b,tile,end.x+Math.sin(angle)*d,end.y-l*.34,end.z-Math.cos(angle)*d,
        l,l*(willow?1.3:1.04),angle,tint,tilt,(.78+rand()*.31)*(i===5?1.24:1));
    }
  }
}

const flights = new Map<number,ReturnType<typeof flightLine>[]>();
for(let s=0;s<PASS.lake+70;s+=9) {
  const p=flightLine(s);
  for(let i=-1;i<=1;i++) {
    const k=Math.floor(-p.z/40)+i,a=flights.get(k);
    if(a)a.push(p);else flights.set(k,[p]);
  }
}
export function alongFlight(x:number,z:number,top:number,pad=21){
  return flights.get(Math.floor(-z/40))?.some(p=>Math.abs(p.x-x)<pad && p.y<top+8)??false;
}

const glade = roadAt(1151,-17);
function inGlade(x:number,z:number) {
  return ((x-glade.x)/14)**2 + ((z-glade.z)/21)**2 < 1;
}
function reserve(x:number,u:number) {
  return region(x,u,180,1020,66,169,6) || region(x,u,330,1080,26,26,8)
    || region(x,u,161,2987,67,125,1) || region(x,u,264,1810,232,26,1)
    || region(x,u,50,3820,68,33,12) || region(x,u,-318,-73,42,349,12)
    || region(x,u,-381,554,75,84,6) || region(x,u,-253,706,37,44,10)
    || region(x,u,-163,803,29,39,5) || region(x,u,219,785,23,26,2)
    || region(x,u,182,1395,22,22,2) || region(x,u,282,1683,15,12,2)
    || inBrook(x,u) || bridgeSpan(x,u)
    || vineyard(x,u);
}
export function woodland(scene:T.Scene,quality:Quality,paint:Paint) {
  const mat=leaves(paint), wood=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const low=quality==='low';
  // Irregular groves rather than white noise. The first draw determines
  // location on all quality levels, with independent seeds for finer details.
  for(let start=-1140;start<7500;start+=480){
    const grove=new Batch(),forest=new Batch(),trunks=new Batch();
    const local=seeded(50039+start);
    for(let i=0;i<4360;i++){
      const side=i%2?1:-1,u=start+local()*480, bank=river(u);
      const d=2+local()**1.54*850, x=bank.x+side*(bank.half+d), z=-u;
      const probability=local(),kind=local(),variation=local(),ang=local()*6.28;
      if(u>4527&&u<5068&&d<63&&d>8&&side<0)continue;
      if(u>4760&&u<5790&&d<49&&d>16&&side>0)continue;
      if(inGlade(x,z)||reserve(x,u)||roadGap(x,z)<13.3) continue;
      const y=surface(x,z);
      if(y<.3||y>476)continue;
      const margin=bell(d,8,7,23);
      let cover=woodCover(x,u,y,d);
      if(u<570&&side<0)cover=Math.max(cover,ease(13,54,y)*.84);
      if(u>550&&u<1530&&side<0)cover=Math.max(cover,.34*ease(54,116,d));
      const foothill=region(x,u,290,1090,94,180,100);
      cover=Math.max(cover,foothill*.79);
      const forestEdge=bell(u,3880,950,1380)*ease(1,11,d);
      const cut=1-.93*region(x,u,205,1630,68,110,46);
      const density=(.006+cover*.62+.15*margin+.16*forestEdge)*cut*(1-.95*ease(506,848,d));
      if(probability>density || (low && d>112 && i%5===1)) continue;
      let h=(9+variation*13)*(1+ease(120,544,d)*.51);
      if(margin>.4)h*=.66;
      if(alongFlight(x,z,y+h,24))continue;
      const conifer=kind<.18+.45*ease(45,235,y)+.35*forestEdge;
      const autumn=!conifer && hashFall(x,u,variation);
      const willow=margin>.61 && !conifer;
      const tile=willow?3:conifer?4+(i%3):i%3;
      const w=h*(conifer?.76:.84+.23*kind);
      // Break up a stand with gaps over limestone and scree.
      if(y>21 && Math.abs(surface(x+3,z)-y)>5.3)continue;
      const light=(.69+.19*noise(x*.022,u*.025)+.45*variation)*(1-.2*ease(52,221,y));
      const color=foliage(i,light*(conifer?1.24:1),autumn);
      if(!conifer && (willow || roadGap(x,z)<54) && i%3===0 && d<270) {
        planted(forest,trunks,x,z,h,w,color,i+774,willow);
      }else tree(grove,x,y-(.65+Math.min(3,h*.071)),z,h,w,tile,ang,color,!conifer&&(!low||d<120));
    }
    // A close double avenue with occasional sun breaks on the west bank.
    if(start>650&&start<1070) {
      const rand=seeded(133),colors=[0xb9c681,0xa5ad95,0xc4c9a9,0xd3cdb3,0xceb26b];
      for(let d=920;d<1650;d+=4+rand()*5){
        if(bell(d,1352,17,28)>.2||bell(d,1044,10,19)>.45)continue;
        const sign=rand()>.5?1:-1;
        const p=roadAt(d,sign*(11.7+rand()*4));
        const h=14+rand()*11;
        const w=h*(.78+rand()*.36),tint=new T.Color(colors[Math.floor(rand()*5)]);
        if(!inGlade(p.x,p.z))planted(forest,trunks,p.x,p.z,h,w,tint,Math.floor(1991+d));
        const q=roadAt(d+3,-sign*(12.5+rand()*5));
        if(rand()<.74&&!inGlade(q.x,q.z))planted(forest,trunks,q.x,q.z,h*.9,h*.82,new T.Color(0xd0d5b9),Math.floor(497+d));
      }
    }
    hillside(grove,start,low);
    if(grove.index.length){
      const cover=grove.mesh(scene,mat,'Riparian woods and hillside forest',true,false);
      cover.receiveShadow=false;
      cover.userData.amberRange=low?1040:1960;
    }
    if(forest.index.length) {
      const canopy=forest.mesh(scene,mat,'Near beech and willow crowns',true,false);
      canopy.receiveShadow=false;
      const stems=trunks.mesh(scene,wood,'Forked trunks');
      canopy.userData.amberRange=stems.userData.amberRange=low?680:1060;
    }
  }
}
function hashFall(x:number,u:number,v:number) {
  return v>.92+.14*noise(x*.014,u*.017);
}

// Each patch follows the local fall line. The four corners are surveyed
// independently so the understorey wraps over spurs and into hollows.
// In the high view this closes the gaps between widely spaced tall trees.
function hillside(patch:Batch,start:number,low:boolean) {
  const rng=seeded(start+82331);
  for(let i=0;i<(low?1280:2160);i++){
    const side=i%2?1:-1,u=start+rng()*480,b=river(u);
    const d=45+rng()**1.42*1200,x=b.x+(b.half+d)*side,z=-u;
    const y=surface(x,z);
    if(y<34||y>592||reserve(x,u)||roadGap(x,z)<32)continue;
    const edge=ease(0,100,y)*(1-ease(700,1210,d));
    const patchiness=noise(x*.009,u*.009);
    if(rng()>(.29+woodCover(x,u,y,d)*.78+.23*patchiness)*edge)continue;
    const w=8.5+7*ease(130,680,d)+rng()*7,ang=rng()*3.14;
    const dx=Math.cos(ang)*w,dz=Math.sin(ang)*w;
    const tile=rng()<.5?8:9;
    const c=new T.Color(patchiness>.24?0xa4a991:0x97aaa6);
    c.multiplyScalar((.65+rng()*.45)*(.97-.19*ease(112,648,d)));
    // On a steep bank a horizontal canopy square becomes a long vertical
    // stripe. A single upright stand keeps a readable crown on those faces.
    if (Math.max(Math.abs(surface(x+w,z)-surface(x-w,z)), Math.abs(surface(x,z+w)-surface(x,z-w))) > 2.15*w) {
      tree(patch,x,y-3,z,w*1.52,w*1.25,4+i%3,ang,0x899f81,false);
      continue;
    }
    const corner=(a:number,l:number)=>{
      const X=x+dx*a-dz*l,Z=z+dz*a+dx*l;
      const Y=surface(X,Z);
      return patch.vertex(X,Y+1.3,Z,c,.65+.21*noise(X*.019,Z*.014)+.17*l,
        ((a+1)*.477+.02+tile%4)*.25,((l+1)*.477+1.02)*.25);
    };
    const sw=corner(-1,-1),se=corner(1,-1),nw=corner(-1,1),ne=corner(1,1);
    const centre=patch.vertex(x,y+11.1,z,c,1.22,(tile%4+.5)*.25,.375);
    patch.index.push(sw,se,centre,se,ne,centre,ne,nw,centre,nw,sw,centre);
  }
}
