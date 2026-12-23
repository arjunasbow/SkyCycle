import * as T from 'three';
import type { Quality } from '../world';
import { addPalms } from './nile';
import { Masonry, paintStone, tiles } from './thebes-stone';
import { seatedKing, sphinx } from './thebes-sculpture';
import { gardens, incense } from './thebes-air';

const both=[-1,1], alabaster=0xffffff, lapis=0x335991, madder=0xb9432b, gold=0xffd36a, bronze=0xba7241;

function gateway(m:Masonry,d:number,h:number,inner:boolean) {
  const opening=inner?12.4:10.4;
  for(const s of both){
    const x=s*18.6;
    m.block(x,0,d,26,h,10,inner?0xd4a17f:0xfbd1a6,inner?tiles.rock:tiles.offering,22.4,6,.46);
    if(inner){
      for(const row of [0,1])for(const offset of [-1,1]){
        m.surface(row===0?tiles.offering:tiles.glyphs,0xd7b58c,1,1,(u,v)=>{
          const y=1.5+row*12.1+v*11.4;
          return [x+offset*(.24+u*(11.7-y*.057)),y,d-5.06+y*2/h];
        },.64,.88);
      }
    }
    m.block(x,h,d,22.75,.46,6.45,madder);
    m.block(x,h+.46,d,22.74,1.9,6.42,alabaster,tiles.frieze,24.5,7.85);
    m.block(x,h+2.36,d,24.8,.24,7.92,gold);
    m.block(s*5.57,0,d,2.1,opening,10.43,alabaster,tiles.name,2.1,10.43,.56,tiles.glyphs);
    m.block(s*6.92,0,d,.61,opening+2.64,10.38,gold);
    for(const offset of [13,26.8]){
      const pole=s*offset;
      m.turn(pole,0,d-5.3,[[0,.29],[h+8,.146]],bronze,tiles.tint,9);
      for(const height of [3.7,10,h-2,h+7.86])m.turn(pole,height,d-5.3,[[0,.33],[.4,.33]],gold,tiles.tint,8);
      m.turn(pole,h+8,d-5.3,[[0,.24],[.79,0]],gold,tiles.tint,8);
      const colour=inner?0xc9583c:0xedb366;
      m.surface(tiles.tint,colour,12,4,(u,v)=>[pole+5.36*u,h+.96+6.84*v-.9*u,d-5.3-u*1.72],.93,1.8,true);
      for(const offset of [1.13,7.23]){
        m.surface(tiles.tint,inner?gold:madder,12,1,(u,v)=>[pole+5.36*u,h+offset+.35*v-.9*u,d-5.38-u*1.72],1,1.5,true);
      }
    }
  }
  m.block(0,opening,d,14.46,3.55,10.84,alabaster,tiles.wings,14.46,10.84,.85,tiles.sky);
  m.block(0,opening+3.55,d,14.6,.4,10.97,gold);
  m.block(0,opening+3.95,d,14.63,1.48,11,alabaster,tiles.frieze,16.3,11.86);
}

function column(quality:Quality,open:boolean) {
  const m=new Masonry(), r=open?1.8:1.28, h=open?20.7:12.42, n=open?(quality==='low'?16:24):12;
  m.turn(0,.1,0,[[0,r*1.29],[.52,r*1.29],[.75,r]],0xefcaab,tiles.tint,n,1,.46);
  m.turn(0,.85,0,[[0,r],[h*.76,r*.91]],alabaster,tiles.drum,n,1,.77);
  m.turn(0,.85+h*.76,0,[[0,r*.91],[.27,r*.96],[.41,r*.95]],gold,tiles.tint,n);
  const rise=h*.24-1.26;
  const profile=open?[[0,r*.92],[rise*.3,r],[rise*.6,r*1.27],[rise*.85,r*1.58],[rise,r*1.7]]
    :[[0,r*.94],[rise*.23,r*1.08],[rise*.65,r*.97],[rise,r*.7]];
  m.turn(0,1.26+h*.76,0,profile,alabaster,open?tiles.open:tiles.bud,open?8:6,open?3:2);
  m.block(0,h,0,r*1.86,.8,r*1.86,0xf5c183,tiles.titles,r*1.86,r*1.86,.62,tiles.titles);
  return m.finish();
}

function pavement(m:Masonry,first:number,end:number,width:number) {
  const span=8, strips=Math.ceil(width/span);
  for(let i=0;i<strips;i++)for(let d=first;d<end;d+=span) {
    const l=Math.min(end-d,span);
    m.surface(tiles.slabs,alabaster,1,1,(u,v)=>[(i+u)*width/strips-width*.5,.1,d+v*l]);
  }
}

function avenue(m:Masonry) {
  pavement(m,180,254,21.6);pavement(m,254,360,61.6);
  for(const s of both){
    m.block(s*3.86,.097,0.5*(180+349),.13,.052,169,0xcba078);
    m.block(s*10.79,-.08,217,.39,.39,74,0xc49357);
    m.block(s*18.5,-.17,217,15,.19,74,0x829d4a);
    m.block(s*27,-.28,211,2,2.46,94,0xecdbb1);
    // Granite needles with three vertical registers and electrum pyramidia.
    m.block(s*12.8,-.08,251,4.2,1.84,4.2,0xdfa678,tiles.titles);
    m.block(s*12.8,1.76,251,3.75,.52,3.75,bronze);
    m.block(s*12.8,2.28,251,2.78,24.23,2.78,0xffe6c6,tiles.needle,1.49,1.49,.73,tiles.needle);
    m.block(s*12.8,26.51,251,1.49,2.5,1.49,gold,tiles.tint,.01,.01,.96,tiles.tint);
    m.block(s*28,.05,312.5,1.8,13.2,75,0xfac694,tiles.glyphs);
    for(let d=282;d<350;d+=8){
      m.block(s*15,13.2,d,3.83,1.46,8,alabaster,tiles.titles,3.83,8,.6,tiles.titles);
      m.block(s*21,14.66,d,15,.96,8,alabaster,tiles.frieze,15,8,.8,tiles.frieze);
      m.surface(tiles.offering,0xffd8be,1,1,(u,v)=>[s*27,1+v*10,d+(u-.5)*8]);
    }
    for(const center of [292,313,334]){
      for(const x of [5.06,9.69])m.block(s*x,.08,center,.32,.29,15.6,0xffd5a5);
      for(const end of [-1,1])m.block(s*7.375,.08,center+end*7.94,4.95,.29,.28,0xffd5a5);
      m.block(s*11.51,.081,center,3.32,.08,16.16,0x638445,tiles.tint,3.32,16.16,.85,tiles.tint);
    }
  }
  gateway(m,270,24,false);gateway(m,355,26,true);
}

function hall(m:Masonry,first:number,end:number) {
  pavement(m,first,end,66);
  for(let d=first;d<end;d+=10) {
    // Stars are on the soffit of each slab. Narrow walls of the lower roof carry
    // window grilles facing over the nave. The fragment shader integrates the
    // path of light through the same four openings used in this geometry.
    m.surface(tiles.sky,alabaster,1,1,(u,v)=>[22*(u-.5),23.48,d+10*v]);
    m.block(0,21.5,d+5,21,1.96,2,alabaster,tiles.titles,21,2,.8,tiles.sky);
    for(const s of both) {
      m.block(s*6.39,21.5,d,3.88,1.99,10,alabaster,tiles.titles,3.88,10,.65,tiles.frieze);
      m.block(s*32.5,.05,d+5,1,14.7,10,0xdbc0a3,tiles.glyphs);
      m.block(s*21.35,13.2,d+5,22.1,1.5,10,alabaster,tiles.frieze,22.1,10,.62,tiles.sky);
      m.block(s*10.7,14.7,d+5,1.6,5.5,4,0xd3c2a8,tiles.glyphs);
      m.block(s*10.7,20.2,d,1.69,3.27,10,alabaster,tiles.titles,1.69,10,.63,tiles.frieze);
      if(d<520)for(let k=0;k<=4;k++)
        m.block(s*10.54,14.7,d+7+k*1.5,.31,5.5,.5,0xf1d1b3);
    }
  }
}

function innerGate(m:Masonry) {
  for(const s of both){
    m.block(s*18.64,.05,535,28.72,24,10,0x9c7273,tiles.offering);
    m.block(s*4.82,.05,535,2.72,15,10.63,alabaster,tiles.name,2.72,10.63,.58,tiles.glyphs);
    m.block(s*3.35,.05,534,.29,9.3,9.12,gold);
  }
  m.block(0,9.25,535,12.41,3.26,10.69,alabaster,tiles.wings,12.41,10.69,.67,tiles.sky);
  m.block(0,12.51,535,13.27,1.66,11,alabaster,tiles.frieze,14,11.48);
  m.block(0,14.17,535,13.36,9.7,10.25,0xe3b98d,tiles.offering);
}

function brazier(){
  const m=new Masonry();
  m.turn(0,.1,0,[[0,.46],[.18,.46],[.32,.19],[1.26,.17],[1.42,.25],[1.61,.55],[1.74,.56]],0x684d45);
  m.turn(0,1.83,0,[[0,.58],[.12,.58],[.17,.41],[.19,.01]],gold);
  for(const height of [.33,1.35])m.turn(0,height,0,[[0,.23],[.08,.23]],gold,tiles.tint,9);
  return m.finish();
}

export function addThebes(scene:T.Scene,quality:Quality,paint:T.Texture|null) {
  const material=paintStone(paint);
  const sections:{mesh:T.Object3D;start:number;end:number}[]=[];
  function show(mesh:T.Object3D,start:number,end:number) {
    scene.add(mesh);sections.push({mesh,start,end});
  }
  type Location=[x:number,d:number,angle?:number];
  function repeat(geometry:T.BufferGeometry,locations:Location[],start:number,end:number) {
    const mesh=new T.InstancedMesh(geometry,material,locations.length),matrix=new T.Matrix4();
    locations.forEach(([x,d,angle=0],i)=>mesh.setMatrixAt(i,matrix.makeRotationY(angle).setPosition(x,0,-d)));
    show(mesh,start,end);
  }
  const palms:[number,number,number][]=[], guardians:Location[]=[], court:Location[]=[];
  const oldTown=new Masonry();
  avenue(oldTown);
  show(new T.Mesh(oldTown.finish(),material),0,363);
  for(const s of both){
    for(let d=187;d<=243;d+=8){
      guardians.push([s*7.38,d,-s*1.09]);
      palms.push([s*13,d,7+2.6*Math.cos(d*.8+s)]);
      if(quality!=='low')palms.push([s*20,d+2,9+3.3*Math.sin(d*.7)]);
    }
    for(let d=282;d<350;d+=8)court.push([s*15,d],[s*24,d]);
    for(const d of [292,313,334])for(const offset of [-4.6,4.6])palms.push([s*11.86,d+offset,8+1.6*Math.sin(d)]);
  }
  const grove=addPalms(scene,palms,quality);
  sections.push({mesh:grove,start:0,end:361});
  gardens(scene,quality,material.uniforms.time);
  show(incense(quality,material.uniforms.time),298,531);
  const lion=sphinx(quality);
  for(let i=0;i<8;i+=2){
    const d=187+i*8;
    repeat(lion,guardians.filter(([,a])=>a>=d&&a<d+16),d-188,d+13);
  }
  repeat(seatedKing(quality),[[-8.46,261],[8.46,261]],32,268);
  const bud=column(quality,false),flower=column(quality,true),coal=brazier();
  repeat(bud,court,105,357);
  for(const first of [360,420,480]){
    const interior=new Masonry();
    hall(interior,first,first+60);
    if(first===480)innerGate(interior);
    show(new T.Mesh(interior.finish(),material),first-191,first+67);
    const tall:Location[]=[],closed:Location[]=[],offering:Location[]=[];
    for(const s of both){
      for(let d=first+5;d<Math.min(first+60,530);d+=10) {
        tall.push([s*6.4,d]);
        for(const x of [12,19,26])closed.push([s*x,d]);
      }
      for(let d=first+23;d<Math.min(first+60,530);d+=30)offering.push([s*3.35,d]);
    }
    repeat(flower,tall,first-184,first+60);
    repeat(bud,closed,first-152,first+60);
    repeat(coal,offering,first-124,first+60);
  }
  return (time:number,reduced:boolean)=>{
    material.uniforms.time.value=reduced?0:time;
    const d=time*3;
    for(const section of sections)section.mesh.visible=d>=section.start&&d<section.end;
  };
}
