import * as T from 'three';
import { Masonry, ivory, paint, slate, white, windowBay } from './village-masonry';
import { sign } from './signs';
import { surface } from './landscape';
import { RoadArt } from './road-art';

const both=[-1,1], wood=0x87513b;
const roofs=[0xce6046,0x964a34,0x787777,0xb86e45,0xcc583c,0x8e6e5d];

/** Stepped foundations carry a plaster lower storey and a timber hayloft.
 * The returns matter from the air as well as along the winding road. */
export function farm(a:Masonry,x:number,u:number,angle:number,style:number,kind:'hut'|'house'|'barn'='house') {
  const hut=kind==='hut',barn=kind==='barn';
  const w=hut?7:barn?22:14+style%3*2,l=hut?6:barn?13:10.4;
  const y=surface(x,-u)+.25;
  const eaves=y+(hut?4.1:barn?8.3:8.1),roof=roofs[style%6];
  const depth=hut?4.6:4,opens=hut?2:barn?5:4;
  a.at(x,u,angle,()=>{
    a.block(0,0,y-depth,w+.24,l+.24,depth+.26,0xdbcbad,paint.stone,.58);
    a.block(0,0,y,w,l,eaves-y,white,barn?paint.boards:paint.plaster,.94,false);
    for(const s of both) {
      a.at(0,0,s===1?0:Math.PI,()=>{
        if(barn) {
          for(const d of both) {
            a.block(d*4,-l/2-.15,y+.18,7.9,.35,5.86,0xb17b5d,paint.boards);
            a.wall(d*4,-l/2-.35,y+.3,7.65,5.5,white,paint.timber);
          }
          a.wall(0,-l/2-.21,eaves-1.6,w-.3,1.22,0x8b6a51,paint.boards);
        } else {
          for(let j=0;j<opens;j++){
            const cx=(j+.5-opens/2)*w/opens;
            a.wall(cx,-l/2-.035,y+.17,w/opens,3.8,white,windowBay(style%8,j===1&&s>0?2:0));
            if(!hut)a.wall(cx,-l/2-.035,y+3.97,w/opens,4.13,white,windowBay(style%8,j%2));
          }
          if(!hut&&s>0) {
            a.block(0,-l/2-.72,y+3.92,w-.2,1.62,.31,0xb9714e,paint.boards);
            a.wall(0,-l/2-1.54,y+4.18,w-.2,1.31,0xe3b995,paint.boards);
            a.block(0,-l/2-1.52,y+5.42,w,.22,.16,wood);
            for(let j=0;j<opens;j++)a.block((j+.5-opens/2)*w/opens,-l/2-1.65,y+5.31,2,.61,.41,j%2?0xb73728:0xd54d53,paint.foliage);
          }
        }
        a.at(0,0,Math.PI*.5,()=>{
          for(let j=0;j<(hut?1:3);j++){
            const cx=hut?0:(j-1)*l/3;
            if(!barn)a.wall(cx,-w/2-.03,y+.19,l/(hut?1:3),3.8,white,windowBay(style%8,3));
            if(!hut&&!barn)a.wall(cx,-w/2-.03,y+3.99,l/3,4.1,white,windowBay(style%8,0));
          }
        });
      });
    }
    a.roof(0,0,eaves,w+2.6,l+2.6,hut?2.54:4.7,style%3===0?2.8:0,roof,0xb58a65);
    a.block(0,0,eaves+(hut?2.44:4.6),w+2.68-(style%3===0?5.4:0),.44,.32,roof);
    if(!barn) {
      a.block(w*.29,1.6,eaves+.87,1.11,1.04,hut?2.2:4.9,ivory,paint.plaster);
      a.block(w*.29,1.6,eaves+(hut?3:5.7),1.33,1.24,.31,slate);
    }
  });
}

function hangar(a:Masonry,labels:Masonry,x:number,u:number,angle:number) {
  const y=surface(x,-u);
  a.at(x,u,angle,()=>{
    a.block(0,0,y-1.9,38,21,2.1,0xcab994,paint.stone);
    a.block(0,0,y,37.5,20,11.8,0xa57354,paint.boards);
    a.wall(0,-10.07,y+.15,29,9.7,0x413a39,paint.boards,.35,1);
    for(const side of both) {
      const px=side*13.8;
      a.block(px,-10.5,y+.2,11,1,9.47,0xdfa671,paint.boards);
      a.wall(px,-11.05,y+.39,10.65,9.12,0xffddaa,paint.timber);
      a.block(side*18.6,0,y+.04,.41,20.33,1.04,0xc19776,paint.stone);
      for(let k=0;k<6;k++)a.block(side*18.75,k*3.86-9.55,y+.18,.36,.33,11.4,0x684638);
      for(let k=0;k<5;k++)a.at(0,0,side*Math.PI/2,()=>{
        a.wall(k*3.86-7.66,-18.8,y+5.34,3.51,3.56,0xcaa385,windowBay(2,3));
      });
    }
    a.block(0,-10.6,y+9.75,39.6,1.22,.57,wood);
    a.roof(0,0,y+11.8,40.5,23,5.7,0,0x67777e,0xac6a3d);
    a.block(0,0,y+17.33,40.8,.51,.36,slate);
    a.block(0,-11.7,y+9.57,12.41,.51,6.37,0x724b34,paint.boards);
    for(const s of both)a.block(s*17.68,-11.7,y+9.24,.36,.4,2.45,0x774832);
  });
  labels.at(x,u,angle,()=>labels.wall(0,-12.02,y+9.8,12,6,white,sign.field));
}

function sock(scene:T.Scene,art:RoadArt,material:T.Material,x:number,u:number) {
  const y=surface(x,-u);
  art.tube([x,y-.35,-u],[x,y+11.7,-u],.18,0x684636,.105,8);
  art.ball(x,y+11.74,-u,.26,.26,.26,0xc69759);
  const textile=new RoadArt();
  for(let i=0;i<6;i++) {
    const color=i%2?0xfff8e1:0xef5127;
    const pin=(j:number,t:number)=>{
      const r=1-.106*j;
      return textile.vertex(j*.98,-.055*j*j+Math.cos(t)*r,Math.sin(t)*r,color);
    };
    for(let k=0;k<12;k++) {
      const a=k*Math.PI/6,b=a+Math.PI/6;
      textile.quad(pin(i,a),pin(i,b),pin(i+1,b),pin(i+1,a));
    }
  }
  const mesh=textile.add(scene,material,'Wiesenau • airfield windsock',550);
  mesh.castShadow=false; mesh.position.set(x,y+11.35,-u);
  return mesh;
}

export function homesteads(scene:T.Scene,material:T.Material,boards:T.Material,colour:T.Material) {
  const hangars=new Masonry(), signs=new Masonry(), poles=new RoadArt();
  hangar(hangars,signs,-365,-241,1.04);
  hangar(hangars,signs,-365,604,1.97);
  const socks=[sock(scene,poles,colour,-344,-196),sock(scene,poles,colour,-329,598)];
  poles.add(scene,colour,'Wiesenau • masts',595);
  hangars.mesh(scene,'timber hangars',material,1350);
  signs.mesh(scene,'winged wheel',boards,575);
  const fields=new Masonry();
  farm(fields,-265,-142,-.85,0);
  farm(fields,-238,-124,-.96,2,'barn');
  farm(fields,-362,36,1.18,1,'barn');
  farm(fields,-373,70,.87,2);
  farm(fields,-314,210,1.14,4);
  farm(fields,-311,238,.46,1,'barn');
  farm(fields,-203,343,1.86,6);
  farm(fields,-247,432,1.26,1,'barn');
  farm(fields,-302,414,2.9,0);
  fields.mesh(scene,'apricot farms',material,1350);
  const loop=new Masonry();
  farm(loop,-404,587,2.99,0);
  farm(loop,-288,689,-.17,2);
  farm(loop,-260,699,-.33,1,'barn');
  farm(loop,-171,788,-1.89,5);
  farm(loop,-167,815,-1.69,1,'barn');
  farm(loop,212,799,-.8,1);
  farm(loop,229,774,-1.48,3,'barn');
  farm(loop,169,1385,1.34,0);
  farm(loop,188,1407,-1.77,1,'barn');
  farm(loop,282,1683,-.17,4);
  loop.mesh(scene,'vine growers and millers',material,1270);
  return (time:number,reduced:boolean)=>{
    for (const [i,s] of socks.entries()) {
      s.rotation.y=.35+(reduced?0:Math.sin(time*.82+i)*.19+Math.sin(time*1.72)*.09);
      s.rotation.z=reduced?0:.1*Math.sin(time*2.7+.3*i);
    }
  };
}
