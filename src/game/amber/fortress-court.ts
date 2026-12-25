import * as T from 'three';
import type { Quality } from '../world';
import { Masonry, white } from './village-masonry';
import { Stone, crag, sides, type Point } from './fortress-stone';
import { seeded } from './geography';

type Panel=[number,number,number,number];
const long=(i:number):Panel=>[256*i,0,256,512];
const square=(i:number,j:number):Panel=>[256*i,256*j,256,256];
const rose=square(6,0),light=square(7,0),blazon=square(6,1),shutter=square(7,1);
const [lancet,grille,loophole,door,austria,azure]=[0,1,2,3,4,5].map(long);
const [ivy,crown,russet,grass]=[0,2,4,6].map(i=>[256*i,512,512,512] as Panel);
const west=-Math.PI*.5, east=-west;

function interiors(stone:Stone,oak:Stone,ink:Masonry) {
  function panel(x:number,u:number,y:number,w:number,h:number,tile:Panel,angle=0) {
    ink.at(x,u,angle,()=>ink.wall(0,-.074,y,w,h,white,tile));
  }
  // Coat of arms, two hanging standards and the doors either side of the
  // gate repeat the winged wheel in the glass and cloth of the fortress.
  for(const s of sides) {
    const x=160+30.5*s;
    const face=s<0?2910.5:2909.55;
    const top=s<0?204:191;
    const front=face-.43;
    panel(x,front,top-16,6.45,14,s<0?azure:austria);
    oak.block(x,top-2.6,front,7.44,.27,.25,0x71412d);
    for(const dir of sides)oak.block(x+dir*3.47,top-2.74,front+.23,.27,.46,.88,0xe9bd7a);
    for(const j of [0,1,2]){
      const u=2914+j*6.6;
      panel(s<0?120.24:200,u,184,3.8,6.6,grille,s<0?west:east);
      panel(s<0?120.24:200,u,171,2.4,5,loophole,s<0?west:east);
    }
    panel(160,2920+s*4.68,196.75,5.6,5.6,blazon,s<0?0:Math.PI);
    panel(x,s<0?2932.54:2930.51,162,4.92,8.5,door,Math.PI);
  }
  panel(190,2909.55,163.7,5.2,8.5,door);
  panel(123.8,2910.5,175,3.9,6.4,grille);
  panel(194,2909.55,192.85,3.45,5.6,loophole);
  // Splayed arrow loops follow the twelve faces of the round towers.
  for(const [x,u,r,top] of [[133.6,2909.4,5.92,187.6],[184.4,3013.2,6.2,191.8]]){
    for(let i=0;i<12;i++){
      const a=(i+.5)*Math.PI/6,dx=Math.sin(a),du=-Math.cos(a);
      if(i%2===0)panel(x+(r+.07)*dx,u+(r+.07)*du,top-8,2.86,5.71,loophole,a);
      else panel(x+(r+.27)*dx,u+(r+.27)*du,top-19,2.56,4.6,loophole,a);
    }
  }
  panel(192.5,2951.46,161,5.5,9.25,door);
  panel(192.5,2951.46,172.4,4.6,4.6,light);
  for(const u of [2956,2964,2972,2980,2987]){
    panel(184.45,u,171.9,4.35,4.66,light,west);
    panel(200.54,u,171.3,4.13,5.53,grille,east);
    if(u!==2972)panel(184.46,u,163,3.8,4.13,light,west);
  }
  panel(184.4,2972,160,5.7,8.74,door,west);
  // Upper chapel and the stair to a raised doorway within the keep.
  panel(196.5,3012,192.15,5.26,5.26,rose);
  for(const x of [193,200])panel(x,3012,181.5,4.5,9.6,lancet);
  for(const u of [3021,3029,3037,3045]){
    panel(185.5,u,182.5,4.6,12.5,lancet,west);
    panel(207.5,u,182.5,4.6,12.5,lancet,east);
  }
  panel(185,3039,169,5,8,door,west);
  for(const u of [3054,3065]){
    panel(182.65,u,186,3.97,7.8,grille,west);
    panel(182.42,u,200,3.64,6,loophole,west);
  }
  for(const x of [188,195,202]){
    panel(x,3073,188.4,4.3,7.7,grille,Math.PI);
    panel(x,3073,174.8,3.5,5.2,loophole,Math.PI);
  }
  for(let j=0;j<21;j++) {
    const z=3024+j*.65,h=.44*(j+1);
    stone.block(181.52,159.1,z,4.2,h+.9,.65,0xc3a17f);
    if(j%4===0)oak.block(179.59,159.5+h,z,.27,2.77,.27,0x845d43);
  }
  oak.beam([179.6,162.2,3024],[179.6,171,3037],.144,0x734834);
  stone.block(182,159,3039.2,5.5,10.14,4.2,0xcfac89);
  // A short, timbered gallery occupies the surviving half of the hall.
  for(const u of [2960,2966,2972,2978]){
    oak.block(125,159.5,u,.69,9.2,.69,0x805a42);
    oak.beam([125,166.4,u],[121.8,169,u],.28,0x56372a);
    panel(120.7,u,161.6,4.2,4.4,shutter,east);
  }
  oak.block(123,168.84,2969,5.46,.63,22.72,0x65402d);
  oak.block(125.35,170.62,2969,.19,.25,22.7,0x885738);
  for(let i=0;i<14;i++)oak.block(125.35,169.32,2958.3+1.65*i,.17,1.31,.17,0x634028);
  // Stone cistern with a timber winding drum.
  const ring=(r:number,y:number):Point[]=>Array.from({length:16},(_,i)=>
    [140+r*Math.sin(i*Math.PI/8),y,2994+r*Math.cos(i*Math.PI/8)]);
  stone.prism(ring(3.49,159),ring(3.35,161.7),0xc9ac8b);
  stone.prism(ring(3.62,161.7),ring(3.62,162.24),0xe3c7a6);
  oak.face(ring(2.77,162.26),0x302a21);
  for(const s of sides)oak.block(140,161.85,2994+3*s,.33,4.57,.35,0x72452e);
  oak.block(140,165,2994,.57,.53,7.71,0x603825);
  oak.block(140,164.7,2994,1,1,2.2,0xb38756);
  oak.block(139.58,162.2,2994,.1,3,.1,0x473224);
}

function ruins(ink:Masonry,flakes:Stone) {
  const rand=seeded(8353);
  for(const [x,u,y,w,h,angle] of [
    [123.6,2910.25,166,9,17,0],[189,2909.32,158,24,17,0],[180.11,2910,187,9,14,0],
    [191.24,2943,159.6,22,12,west],[184.19,2960,159.9,13,16,west],[184.2,2984,160,12,10,west],
    [120.91,2972,160,18,14,east],[125,2955,160,14,19,0],[130.02,3031,159.8,15,12,east-.2],
    [181.92,3055,160,18,20,west],[192,3073.44,166,26,23,Math.PI],[203,3073,183,12,15,Math.PI]
  ])ink.at(x,u,angle,()=>ink.wall(0,-.1,y,w,h,white,rand()>.21?ivy:russet));
  for (const [x,u,size] of [[135,2945,9],[184,2938,6],[133,2978,11],[128,3002,9],[139,3030,6],[179,2993,7],[176,3060,6],[141,3066,7]]) {
    for(let j=0;j<17;j++){
      const w=(.53+rand()*1.8)*size/7;
      const X=x+(rand()-.5)*8,U=u+(rand()-.5)*10;
      crag(flakes,rand,X,U,158.6,1.52+w*.53,w*.78,w*.76,j%3?0xb8a181:0xd9c298,.13);
    }
    for(let k=0;k<4;k++) {
      const px=x+rand()*3-1.5,pu=u+(rand()-.5)*9;
      const h=size*(.35+rand()*.83);
      for(const a of [rand(),rand()+1.57])ink.at(px,pu,a,()=>ink.wall(0,0,159.33,h*1.1,h,white,crown));
    }
  }
  for(let i=0;i<227;i++){
    const u=2914+rand()*162,side=i%2?1:-1,d=11+rand()*(u<3030?14:7);
    const x=160+side*d;
    const h=.77+rand()*2.17;
    const angle=rand()*3.14;
    for (const a of [angle,angle+Math.PI/2])
      ink.at(x,u,a,()=>ink.wall(0,0,159.89,h*1.68,h*1.74,white,grass));
  }
}

export function paintCourt(scene:T.Scene,quality:Quality,stone:Stone,rock:Stone) {
  if(typeof document==='undefined')return Promise.resolve<T.Texture[]>([]);
  const structure=new Masonry(),ivyWall=new Masonry(),oak=new Stone('paint');
  interiors(stone,oak,structure);
  ruins(ivyWall,rock);
  oak.mesh(scene,quality,'Falkenstein • timber gallery and well',825);
  let atlas!:T.Texture;
  const ready=new Promise<T.Texture[]>((resolve,reject)=>{
    atlas=new T.TextureLoader().load(new URL('./fortress-court.webp',import.meta.url).href,
      image=>resolve([image]),undefined,reject);
  });
  atlas.colorSpace=T.SRGBColorSpace;
  atlas.anisotropy=quality==='high'?4:2;
  const material=new T.MeshLambertMaterial({map:atlas,alphaTest:.39,side:T.DoubleSide,vertexColors:true});
  structure.mesh(scene,'Falkenstein • leaded glass and standards',material,1250,false);
  ivyWall.mesh(scene,'Falkenstein • wild grape and meadow',material,685);
  return ready;
}
