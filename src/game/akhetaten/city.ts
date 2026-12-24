import * as T from 'three';
import { Masonry, tiles } from './thebes-stone';
import { panel } from './limestone';
import { addFarPalms, addPalms } from './nile';
import { Surface, random, paint } from './nile-geometry';
import { worker } from './nile-craft';
import type { Quality } from '../world';

type Shadow=(x:number,d:number,w:number,l:number,h:number,contact?:boolean)=>void;
const cream=0xfff6df, brick=0xd89b67, dark=0x5d3530, blue=0x2d6877;
const sides=[-1,1];

export function addCity(scene:T.Scene,quality:Quality,material:T.Material,shadow:Shadow) {
  const rand=random(3551), city=new Masonry(), street=new Masonry();
  const far:[number,number,number][]=[],palms:[number,number,number][]=[];
  const workers=new Surface();
  function house(m:Masonry,x:number,d:number,w:number,h:number,l:number,near:boolean) {
    const paint=[0xf1c796,0xd3986c,0xf6d9ae,0xffefcf,0xe2af83][Math.floor(rand()*5)];
    m.block(x,0,d,w,h,l,paint,tiles.tint,w-.43,l-.45,.55,tiles.tint);
    m.block(x,h,d,w+.16,.32,l+.16,0xffd5a0,tiles.tint,w+.18,l+.18,.82,tiles.tint);
    shadow(x,d,w,l,h,false);
    if(rand()>.36){
      m.block(x+w*.16,h+.31,d+l*.15,w*.45,1.56,l*.52,paint,tiles.tint,w*.42,l*.5,.53,tiles.tint);
      m.block(x+w*.16,h+1.87,d+l*.15,w*.48,.18,l*.56,cream,tiles.tint);
    }
    const front=d-l/2;
    m.block(x-w*.18,0,front,1.5,2.38,.22,dark,tiles.tint);
    for(const a of [-.32,-.06,.22])m.block(x+a*w,h-1,front,.73,.61,.09,0x542f2a,tiles.tint);
    if(!near)return;
    for(const j of sides) {
      m.block(x-w*.18+j*.88,0,front-.154,.21,2.77,.25,0xffcf97,tiles.tint);
    }
    m.block(x-w*.18,2.71,front-.15,2.1,.29,.26,blue,panel.edge);
    m.block(x-w*.18,3.0,front-.18,2.23,.14,.4,cream,tiles.tint);
    m.block(x,h-.16,d,w+.07,.14,l+.05,rand()>.5?0x9b4838:blue,tiles.tint);
    const s=Math.sign(x),edge=x-w*.5*s;
    m.block(edge,0,d,.29,2.9,1.8,blue,tiles.tint);
    m.block(edge-.16*s,0,d,.08,2.48,1.35,0x381c24,tiles.tint);
    for(const j of sides) {
      m.block(edge,h-1.6,d+j*l*.29,.16,.99,1.46,0x341e22,tiles.tint);
      m.block(edge,h-.57,d+j*l*.29,.29,.12,1.78,cream,tiles.tint);
    }
    if(rand()>.42) {
      const centre=edge-s*1.67;
      m.block(centre,.045,d+1.49,2.55,.61,1.13,0xa55730,panel.stalks);
      m.block(centre,.65,d+1.49,2.69,.13,1.32,0xc98b4a);
      for(let j=0;j<3;j++){
        m.turn(centre+j*.8-.8,.79,d+1.49,[[0,.24],[.14,.36],[.18,.32]],0xc36a3c,tiles.tint,9);
        for(let i=0;i<6;i++)m.oval(centre+j*.8-.8+.19*Math.sin(i*1.256),.95+(i===5?.13:0),d+1.49+.18*Math.cos(i*1.256),.14,.14,.14,
          [0xe8a537,0x9b3525,0xa1ad43][j],6,4);
      }
      for(let j=0;j<7;j++){
        m.block(centre,3.06,d-2.67+j*.89,3.44,.093,.88,j%2?0xd37447:cream,tiles.tint);
      }
      for(const sign of sides)m.block(edge-3.26*s,.03,d+sign*2.52,.118,3.02,.118,dark,tiles.tint);
      shadow(centre,d,3.46,6,3,false);
    }
    for(let i=0;i<4;i++){
      const a=i/4*Math.PI;
      m.turn(edge-s*(.8+1.2*Math.sin(a)),.03,d-2.02+Math.cos(a),
        [[0,.22],[.17,.32],[.55,.29],[.7,.12],[.78,.17]],i%2?brick:0xb06342,tiles.tint,8);
    }
  }

  for(const s of sides){
    for(let d=638;d<1138;d+=14+5*rand()) {
      if(d>684&&d<713)continue;
      for(let x=45;x<94;x+=13+rand()*2){
        if((x>=58&&x<81&&((d>736&&d<781)||(d>852&&d<897)))||rand()<.15) {far.push([s*x,d,8+rand()*6]);continue;}
        house(city,s*(x+rand()*1.8),d,8+rand()*4,3.7+rand()*5.7,9+rand()*3,false);
      }
    }
    for(let d=961;d<1116;d+=17)for(let x=17;x<45;x+=13) {
      if(rand()>.25)house(city,s*(x+rand()*4),d+rand()*3,9+rand(),3+rand()*3,11,false);
      else far.push([s*x,d,8+rand()*5]);
    }
    for(let i=0;i<61;i++){
      const d=652+rand()*463;
      far.push([s*(41+rand()*49),d,6.6+rand()*9]);
    }
    for(const d of [632,657,676,690,732,757,782,820,845,875,906,929,944]){
      for(let i=0;i<4;i++)far.push([s*(32+rand()*6),d+i*3.1,7+rand()*7]);
    }
    // A compact pair of occupied residential blocks just off the Royal Road.
    for(let i=0;i<4;i++){
      const d=639+i*16.5+(s<0?2:0);
      house(street,s*(18+rand()*2),d,9.3,4.7+rand()*3,11.3,true);
      house(street,s*31,d+4,10,5.1+rand()*4,12.7,false);
      palms.push([s*(8+rand()*1.8),d-5.8,7.6+rand()*5.6]);
      const px=s*(7.5+rand()*1.7);
      worker(workers,px,.08,d+1.4,i%2===0);
      shadow(px,d+1.4,.36,.25,1.65);
      if(i%2===0){
        worker(workers,s*9.3,.08,d-1.2,true);
        workers.lathe(s*9.3,.08,d-1.2,[[.09,.21],[.87,.14],[1.29,.19]],i===0?0xf5dfbe:0x5aab98);
        workers.lathe(s*9.3,.08,d-1.2,[[1.3,.2],[1.39,.14]],0xd7a432);
        shadow(s*9.3,d-1.2,.36,.25,1.65);
      }
    }
    // A round-topped boundary stele at the wadi mouth, before the town.
    const sx=s*11.7;
    street.block(sx,0,604,6.7,.68,3.6,brick);
    street.block(sx,.68,604,5.4,6.37,1.62,cream,s<0?panel.kingStele:panel.queenStele);
    street.surface(panel.petals,cream,28,1,(u,v)=>{
      const a=(u-.5)*Math.PI;
      return [sx+2.7*Math.sin(a),7.05+v*2.7*Math.cos(a),603.19];
    });
    street.surface(tiles.rock,cream,28,1,(u,v)=>{
      const a=(u-.5)*Math.PI;
      return [sx+2.7*Math.sin(a),7.05+2.7*Math.cos(a),603.19+1.62*v];
    });
    shadow(sx,604,5.4,2,8.5);
    // Staggered wind-blown sand fans, kept outside the 7 m track.
    for(let i=0;i<26;i++){
      const d=545+rand()*87,extent=6+rand()*17,x=s*(8+extent+rand()*25);
      const h=rand()*2.9;
      street.oval(x,-.25,d,extent,h,Math.min(d-541,9+rand()*17),rand()>.5?0xf9bd76:0xefad66,18,8);
    }
    for(let i=0;i<108;i++){
      const x=s*(4.1+rand()*13),d=547+rand()*83,r=.1+rand()**3*.49;
      street.oval(x,.01,d,r,r*.75,r*.85,i%2?0xce935c:0xedb073,5,4);
      if(r>.23)shadow(x,d,r*1.2,r*1.2,r,false);
    }
    // The rear plantation and long, low enclosure close the ceremonial axis.
    for(let i=0;i<13;i++) {
      const d=960+i*9.7;
      far.push([s*(8+rand()),d,6.6+rand()*2.2]);
      shadow(8*s,d,1,1,6,false);
      city.block(s*9.1,.027,d,5.6,.18,8.48,i%2?0x9b9e50:0x9aab63,tiles.tint);
      city.block(s*12.2,0,d,.67,1.21,9.7,cream,tiles.tint);
    }
    city.block(s*23,0,941,33,3.2,2.1,cream);
    city.block(s*23,3.2,941,33,.29,2.38,0xd8924e,tiles.tint);
    shadow(s*23,941,33,2.1,3.2);
    city.block(s*8,0,941,5.81,5.1,3.12,cream,panel.names,5.23,2.77);
    city.block(s*8,5.1,941,5.92,.56,3.14,0xd8924e,tiles.tint);
    shadow(s*8,941,5.81,3.12,5.1);
    // Palace wings, tree courts and boundary walls frame the sanctuary.
    for(const d of [762,878]){
      city.block(s*65,0,d,27,7,30,0xffedcc,tiles.rock);
      city.block(s*65,7,d,28,1,31,cream,panel.necklace);
      shadow(s*65,d,27,30,8);
      for(let j=0;j<6;j++){
        const x=s*(54+j*4.25);
        city.block(x,0,d-17,1.2,6.89,1.2,0xffdb94,panel.names);
      }
      city.block(s*65,6.88,d-17,26,1.05,3,cream,panel.petals);
    }
  }
  // Low residential quarters follow the river north and south beyond the
  // central precinct. Leave gaps for lanes, garden plots and bare desert.
  const outskirts=new Masonry(), gardens:[number,number,number][]=[];
  // A low strip of sand beneath the outer houses catches the same haze
  // as the roofs instead of ending at a vertical edge beneath them.
  outskirts.surface(tiles.tint,0xeab27f,28,18,(u,v)=>[u*874-437,-.02,536+v*684]);
  for(const s of sides) {
    for(let strip=0;strip<13;strip++) {
      const centre=116+strip*27;
      const limit=1152-rand()*74-strip*25-100*Math.sin(strip*.56)**2;
      for(let d=581+rand()*19;d<limit;d+=32+rand()*8){
        if(rand()<.15+strip*.024+(d>921?.25:0))continue;
        const x=s*(centre+rand()*3);
        const garden=rand()<.28;
        outskirts.block(x,0,d,25,.23,30,garden?0x909a49:0xdd995e,tiles.tint);
        if(garden) {
          for(let i=0;i<5;i++)gardens.push([x+rand()*21-10,d+rand()*25-12,9+rand()*6]);
          outskirts.block(x,.25,d,5,.06,18,0x59897d,tiles.tint);
          continue;
        }
        for(const lane of sides)for(const plot of sides){
          const u=x+lane*6.2,v=d+plot*7.3;
          if(rand()<.33){gardens.push([u,v,7+rand()*7]);continue;}
          const w=8+rand()*3,h=3+rand()*5;
          outskirts.block(u,.22,v,w,h,10,rand()<.35?0xffdda8:0xe9aa76,tiles.tint);
          outskirts.block(u,h+.22,v,w+.15,.28,10.16,cream,tiles.tint);
          outskirts.block(u,.22,v-5,1.8,2.4,.15,dark,tiles.tint);
          if(rand()<.38)outskirts.block(u+1,h+.5,v-1,4,1.55,5,0xf6c289,tiles.tint);
        }
      }
    }
  }
  const orchards=addFarPalms(scene,gardens);
  const district=new T.Mesh(outskirts.finish(),material);
  scene.add(district);
  city.surface(tiles.tint,0xe7b476,1,1,(u,v)=>[u*196-98,.035,715+v*423]);
  const avenue=addPalms(scene,palms,quality);
  const plantation=addFarPalms(scene,far);
  const people=workers.mesh(scene,paint());
  street.surface(tiles.tint,0xe1ad77,1,1,(u,v)=>[u*198-99,.075,540+v*175]);
  const close=new T.Mesh(street.finish(),material),town=new T.Mesh(city.finish(),material);
  scene.add(close,town);
  return (d:number,aerial:boolean)=>{
    close.visible=people.visible=d>=416&&(d<728||aerial);
    avenue.visible=d>=416&&(d<742||aerial);
    district.visible=orchards.visible=aerial;
    plantation.visible=town.visible=d>=450;
  };
}
