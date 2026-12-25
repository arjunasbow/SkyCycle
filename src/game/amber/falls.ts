import * as T from 'three';
import type { Quality } from '../world';
import { Stone, crag, sides, type Point } from './fortress-stone';
import { bell, CASCADE, ease, noise, river, seeded } from './geography';
import { surface } from './landscape';
import { Batch, type Paint } from './paint';
import { fallingWater, vapour } from './spray';
import { leaves, tree } from './woodland';

const face=(u:number)=>{const b=river(u);return b.x+b.half;};

/** Two drops separated by a projecting ledge. Survey offsets are horizontal
 * distances into the rock from the east bank. The lip follows the ground. */
export function falls(scene:T.Scene,quality:Quality,paint:Paint){
  const u=CASCADE.u,rand=seeded(8854);
  const scale = CASCADE.height / 155;
  const ledges=new Stone('gneiss'),spruces=new Batch();
  const stone=[0xa28f77,0x948a79,0x88867c,0x7d7972,0x807463,0x998473];
  // Lay broken bands along the surveyed slope. Their ends go back into the
  // hill, avoiding free-standing pillars and flat shelves under the trees.
  for(const side of sides) {
    for(let j=0;j<11;j++) {
      const row = (k:number, t:number):Point => {
        const along = 13 + k*6 + 2.4*noise(j*.42,k*.71);
        const v = u + side*along;
        const d = 3 + (j+t)*4.8 + 5.2*noise(v*.045,(j+t)*.36);
        const x = face(v)+d;
        const seam = noise(v*.088,j*.7);
        const apron = bell(v,u,21,119)*bell(d,27,19,30)*ease(-.57,.25,seam);
        const lip = (3.6 + 2.7*noise(v*.061,j*2.7)) * apron;
        const y = surface(x,-v) + apron*1.6 - 4*(1-apron);
        return [x-lip*Math.sin(Math.PI*t),y,v];
      };
      for(let k=0;k<23;k++){
        const colour=stone[(j+Math.floor(k/3))%stone.length];
        const shade=.86+.11*rand();
        const a=row(k,0),b=row(k+1,0),c=row(k,.72),d=row(k+1,.72);
        ledges.face([a,b,d,c],colour,[.62,.65,shade,shade]);
        ledges.face([c,d,row(k+1,1),row(k,1)],colour,1.08);
      }
    }
    for(let j=0;j<84;j++) {
      const v=u+side*(23+rand()*129),d=j%4===0 ? 13+rand()*32 : rand()<.72?46+rand()*37:5+rand()*9;
      const x=face(v)+d,h=7+rand()*13,y=surface(x,-v);
      tree(spruces,x,y-1.6,-v,h,h*.73,j%4 ? 4+j%3 : j%3,rand()*3,0x91aa78,false);
      if(j%3===0)crag(ledges,rand,x,v,y-8,8+rand()*6,5+rand()*4,7+rand()*7,stone[j%6],-.16);
    }
  }
  for(const [z,d,h,r,a] of [[-4,63,151,16,24],[4,32,89,13,28],[-9,24,79,11,11],[11,28,76,15,12],
      [-23,2,12,10,9],[18,-3,9,10,8],[-18,-9,5,8,7],[9,9,13,7,9]]){
    crag(ledges,rand,face(u+z)+d,u+z,-4,h*scale+4,r,a,0x706d5e,-.14);
  }
  ledges.mesh(scene,quality,'Silberfall • the stair of limestone',1800);
  spruces.mesh(scene,leaves(paint),'Spruces above Silberfall',false,false).userData.amberRange=1640;
  // The main veil drapes over the lip and breaks into braided streams
  // where the lower cascade turns back towards the river.
  const path=[
    [153,72,8,13],[156,52,7,14],[153,44,6,14],[147,37,5,13],[130,31,5,12],[113,27,5,11],
    [92,23,4,12],[89,17,3,17],[84,11,1,18],[73,8,0,17],[57,4,-1,15],[33,1,-1,14],[9,-4,0,18],[0,-9,0,21]
  ];
  const sheet=new Batch();
  for(let layer=0;layer<4;layer++){
    const columns=layer===0?32:10;
    for(let i=0;i<path.length;i++){
      const [y,d,offset,r]=path[i];
      for(let j=0;j<=columns;j++){
        const s=j/columns;
        const w=layer===0?2*s-1:(layer-2)*.61+(s-.5)*.34+.14*Math.sin(i*.68+layer);
        const v=u+offset+w*r;
        const x=face(v)+d+noise(j*.32,i*.4)*1.57-1.6*layer;
        const c=new T.Color(0xe4f6ff).lerp(new T.Color(0x97c7ce),ease(0,1,Math.abs(w))*.67);
        const k=sheet.vertex(x,y*scale+.74*noise(i,j*.36),-v,c,.99+.17*noise(j,i*.25),s,y/58+layer*.34);
        if(i&&j)sheet.quad(k-columns-2,k-columns-1,k,k-1);
      }
    }
  }
  const map=fallingWater();
  const waterfall=sheet.mesh(scene,new T.MeshBasicMaterial({map,vertexColors:true,
    transparent:true,alphaTest:.04,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),'Silberfall • white water',false,false);
  waterfall.renderOrder=4;
  waterfall.userData.amberRange=1640;

  const cloud=vapour(),haze=new Batch(),froth=new Batch();
  // Plumes sit on both shelves. Gentle offsets in world space keep the
  // mist in the ravine, including when flying back in scenic mode.
  for(let j=0;j<74;j++){
    const mid=j%4===0,h=rand()**2;
    const x=face(u)+(mid?15:-8)-11*h-rand()*8,v=u+(rand()-.5)*(mid?27:37);
    const y=(mid?88*scale:3)+h*(mid?9:17),w=12+rand()*18+9*h;
    const dx=Math.cos(j*2.39)*w*.5,dz=Math.sin(j*2.39)*w*.5;
    const p=(s:number,t:number)=>new T.Vector3(x+s*dx,y+t*w*.44,-v+s*dz);
    haze.rect(p(-1,-1),p(1,-1),p(1,1),p(-1,1),0xe6f4f4,.85,1.14);
    if(!mid){
      const size=w*(1+rand()*.65);
      const q=(s:number,t:number)=>new T.Vector3(x+size*s,.16+j*.009,-v+size*t*.75);
      froth.rect(q(-1,-1),q(1,-1),q(1,1),q(-1,1),0xd3f9f4);
    }
  }
  const fog=new T.MeshBasicMaterial({map:cloud,vertexColors:true,transparent:true,opacity:.31,
    depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const base=fog.clone();base.opacity=.114;
  const mist=haze.mesh(scene,fog,'Silberfall • drift',false,false),foam=froth.mesh(scene,base,'Silberfall • plunge pool',false,false);
  for(const node of [mist,foam]){node.renderOrder=5;node.userData.amberRange=770;node.userData.noReflection=true;}
  return (time:number,reduced:boolean)=>{
    const t=reduced?0:time;
    map.offset.y=(t*.485)%1;
    mist.position.set(Math.sin(t*.59)*1.83,Math.sin(t*.93)*1.11,Math.cos(t*.4)*1.3);
    fog.opacity=.31+.026*Math.sin(t*1.6);
  };
}
