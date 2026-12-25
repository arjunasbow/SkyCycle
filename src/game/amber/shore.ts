import type * as T from 'three';
import type { Quality } from '../world';
import { farm } from './farms';
import { Stone, type Point } from './fortress-stone';
import { bridgeSpan, noise, river, roadGap, seeded } from './geography';
import { surface } from './landscape';
import { Batch, type Paint } from './paint';
import { Masonry, ivory, paint as tiles, slate, white } from './village-masonry';
import { leaves, spray, tree } from './woodland';

export const bars=[
  [347,1,39,12,42],[546,-1,39,14,61],[1238,-1,43,17,78],
  [2063,1,37,8,52],[2498,-1,63,18,79],[3437,1,32,12,54],
  [3943,-1,26,10,42],[4360,1,21,8,34],[4770,1,176,41,97],
  [4945,-1,215,34,87],[5584,1,327,52,134],[6006,-1,172,46,74],
];
export function channelBar(u:number,side:number,inset:number,along:number) {
  const b=river(u+along);
  return b.x+side*(b.half-inset)+Math.sin(.034*along)*4;
}

function banks(scene:T.Scene,quality:Quality,paint:Paint) {
  const canopy=leaves(paint,.37);
  for (const [lo,hi] of [[-650,1670],[1670,3340],[3340,4520],[4520,7310]]) {
    const bank=new Stone('gneiss'),scrub=new Batch(),rng=seeded(1720+lo);
    for(const [u,side,inset,width,length] of bars) {
      if(u<lo||u>=hi)continue;
      let start:Point[]=[];
      for(let j=0;j<=28;j++){
        const f=j/14-1,along=f*length;
        const x=channelBar(u,side,inset,along),v=u+along;
        const w=Math.sqrt(1-f*f)*width*(.72+.38*rng()),h=1.6*(1-f*f);
        const row:Point[]=[[-1.3,-1],[-.83,.56],[-.6,.89],[-.24,1.67],[.4,1.4],[.59,.9],[.87,.56],[1.24,-1]]
          .map(([dx,y])=>[x+dx*w,y<0?-2:h*y,v]);
        const cols=[0xa49474,0xcfbf99,0xc3b886,0x939b49,0x829344,0xb7b078,0xc8bc9c,0x8b7b63];
        if(j)for(let k=1;k<row.length;k++){
          bank.face([start[k-1],start[k],row[k],row[k-1]],[cols[k-1],cols[k],cols[k],cols[k-1]],.9+rng()*.16);
        }
        start=row;
        if(j>2&&j<24&&rng()<.34) {
          const px=x+(rng()-.5)*w*.67,H=6+rng()*Math.min(14,width);
          tree(scrub,px,h*.53,-v,H,H*(.84+.3*rng()),j%3?3:2,rng()*Math.PI,j%2?0xb7bd87:0xb6cb98);
        }
        if(j>1&&j<27)for(let k=0;k<4;k++){
          const px=x+(k%2?1:-1)*w*(.47+rng()*.38);
          spray(scrub,12,px,h*.34,-v,5+rng()*3,2.4+rng()*2,rng()*3.14,0xded375);
        }
      }
    }
    for(let i=0;i<530;i++){
      const side=i%2?1:-1,u=lo+rng()*(hi-lo);
      if(side>0&&u>839&&u<1210||noise(u*.026,side*31)<-.29)continue;
      for(let j=0;j<7;j++){
        const v=u+14*rng(),b=river(v);
        const x=b.x+(b.half+rng()*6-1.6)*side;
        if(bridgeSpan(x,v)||roadGap(x,-v)<10.3)continue;
        const y=surface(x,-v),h=1+rng()*2.2;
        if(y>3)continue;
        spray(scrub,12,x,Math.max(-.51,y-.34),-v,2.5+rng()*2.8,h,rng()*3.14,
          rng()<.42?0xe5da94:0x9faf6e,.14);
      }
    }
    bank.mesh(scene,quality,'Gravel beds',2140);
    scrub.mesh(scene,canopy,'Willow islands and beds of rushes',false,false).userData.amberRange=730;
  }
}

// A shore with a small church and boathouse fronts the water at the
// narrow mouth of the lake. Keep the landings below the level of the nave.
function lakeVillage(scene:T.Scene,material:T.Material) {
  const homes=new Masonry(),docks=new Masonry();
  const west=(u:number)=>{const b=river(u);return b.x-b.half;};
  // A continuous stone quay joins the landings. Sample the curve in short
  // sections so the coping stays together even where the bank turns sharply.
  for(let u=4542;u<4762;u+=5) {
    const x=west(u),end=west(u+5);
    docks.quad([x+1,-1,u],[end+1,-1,u+5],[end+1,1.52,u+5],[x+1,1.52,u],0xb8a991,tiles.stone,.58,1);
    docks.quad([x+1,1.52,u],[end+1,1.52,u+5],[end-8,1.52,u+5],[x-8,1.52,u],0xe8d8ba,tiles.paving);
    docks.quad([x+1,1.54,u],[end+1,1.54,u+5],[end,1.54,u+5],[x,1.54,u],ivory);
    if(u%10===2) {
      docks.block(x, u,1.53,.39,.39,.84,0x776853);
      docks.block(x, u,2.36,.52,.52,.13,ivory);
    }
  }
  for(const [k,[u,d]] of [[4557,24],[4577,28],[4591,53],[4604,26],[4610,60],[4639,33],[4653,49],[4659,25],
    [4672,23],[4694,28],[4719,38],[4734,26],[4780,31],[4814,31],[4900,35],[4957,30],[5017,46]].entries()){
    const x=west(u)-d;
    const a=Math.atan2(22,west(u+11)-west(u-11));
    farm(homes,x,u,a,k%8,k===2||k===12?'barn':'house');
    if(k%2===1&&d<38){
      docks.at(west(u),u,a,()=>{
        docks.block(0,.5,.88,4,27,.56,white,tiles.boards);
        for(const z of [-11,-4,2,9])for(const s of [-1,1])docks.block(s*1.6,z,-2,.34,.34,4.14,0xa7764c);
        docks.block(0,-11.7,.87,10,3.8,.61,white,tiles.boards);
      });
    }
  }
  const u=4625,x=west(u)-26,y=surface(x,-u);
  homes.at(x,u,2.47,()=>{
    homes.block(0,0,y-6,24,12,20,0xffe6af,tiles.plaster);
    homes.roof(0,0,y+14,25,13,7.8,1,0xc3462a);
    for(let i=0;i<4;i++)homes.wall(-9+i*5,-6.05,y+4,4,9,white,tiles.nave);
    homes.block(0,0,y-6,24.38,12.38,6.65,0xd1bb93,tiles.stone);
    homes.block(0,0,y+13,24.5,12.5,.87,ivory);
    for(let i=0;i<5;i++)homes.block(-11.5+i*5,-6.14,y+.5,.72,.44,12.6,ivory);
    homes.block(8,-5,y-6,7.8,8,34,ivory,tiles.plaster);
    homes.block(8,-5,y-6,8.36,8.56,6.76,0xc0ad95,tiles.stone);
    homes.wall(8,-9.04,y-.04,4.35,6.37,white,tiles.portal);
    homes.wall(8,-9.04,y+7,3.98,5.63,white,tiles.saint);
    for (const s of [-1,1]) {
      homes.block(8+3.46*s,-9.08,y+.64,.8,.44,19.5,ivory);
      homes.block(8+3.46*s,-9.08,y+20.73,.8,.44,6.8,ivory);
    }
    homes.block(8,-5,y+13.8,8.12,8.36,.53,ivory);
    homes.block(8,-5,y+20.1,8.4,8.48,.63,0xeccba3);
    homes.block(8,-5,y+27.52,8.8,9.12,.78,slate);
    for(let i=0;i<4;i++)homes.at(8,-5,i*Math.PI/2,()=>{
      homes.wall(0,-4.06,y+21.48,4.68,5.49,white,tiles.belfry);
      homes.disc(0,-4.06,y+16.9,2.14,white,tiles.dial);
    });
    homes.turn(8,-5,y+28.1,[[0,6],[1.25,4.8],[3.1,3.35],[5,3.62],[18,.41],[19,0]],slate,8);
    homes.turn(8,-5,y+31.1,[[0,3.66],[.4,3.66]],ivory);
    homes.turn(8,-5,y+46,[[0,.32],[.55,.81],[1.15,.42]],0xeabd5a);
    homes.block(8,-5,y+46,.25,.25,3.9,0xc98843);
    homes.block(8,-5,y+48.35,2.88,.18,.23,0xc98843);
  });
  for(const [i,v] of [4787,4839,4893,4955,4980,5111,5147,5402,5720,5762].entries()) {
    const b=river(v);
    farm(homes,b.x+b.half+34,v,-1.44,i%8,i%3===0?'barn':'house');
  }
  homes.mesh(scene,'St. Leonhard am Spiegelsee',material,1900);
  docks.mesh(scene,'Larch jetties',material,1150);
}

export function shore(scene:T.Scene,quality:Quality,paint:Paint,facades:T.Material) {
  banks(scene,quality,paint);
  lakeVillage(scene,facades);
}
