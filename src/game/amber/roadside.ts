import * as T from 'three';
import type { Quality } from '../world';
import { Stone, type Point } from './fortress-stone';
import { bridgeSpan, CIRCUIT, HALF_ROAD, noise, roadAt, seeded } from './geography';
import { surface } from './landscape';
import { blossom } from './meadow';
import { Batch, type Paint } from './paint';
import { RoadArt } from './road-art';
import { sign } from './signs';
import { Masonry, white } from './village-masonry';
import { leaves } from './woodland';

const V=T.Vector3;
const crowd=[187,766,1734,2112,2222,2364];
const noPost=(d:number)=>crowd.some(at=>Math.abs(at-d)<5);
const nearWater=(d:number)=>d>361&&d<650 || d>1742&&d<2053;

function markers(scene:T.Scene,quality:Quality,boards:T.Material,facades:T.Material) {
  const signs=new Masonry(),supports=new Masonry();
  const poles=new Stone('paint');
  function board(d:number,s:number,label:keyof typeof sign,w:number,height:number,h:number,twist=0) {
    const p=roadAt(d,s*(9.6+w*.35));
    const u=-p.z,y=surface(p.x,p.z);
    const a=-p.heading+twist;
    const triangular=label==='bridge'||label==='bend';
    supports.at(p.x,u,a,()=>{
      for(const k of (w>3.4?[-1,1]:[0])) {
        supports.block(k*w*.31,0,y-.48,.126,.133,h+height*.76+.53,0x8c928e);
      }
      if(!triangular)supports.block(0,0,y+h,w+.08,.16,height+.08,0x85826e);
    });
    signs.at(p.x,u,a,()=>{
      const z=-.091;
      if(triangular){
        const peak:[number,number,number]=[0,y+h+height,z];
        signs.quad([-w/2,y+h,z],[w/2,y+h,z],peak,peak,white,sign[label],1,1,.5);
      }else signs.wall(0,z,y+h+.035,w,height,white,sign[label]);
    });
  }
  board(303,1,'bridge',2.24,2.1,2.12);
  board(690,1,'bend',2.08,1.97,1.98);
  board(1035,1,'bend',2.1,2,2);
  board(1662,1,'bridge',2.15,2.1,2.2);
  board(2174,1,'vines',4.38,1.13,2.3);
  board(2310,1,'bend',2.18,2,2.08);
  for(const d of [2372,2386,2400,2414])board(d,-1,'right',1.64,1.64,1.42,.34);
  board(2776,1,'town',5.65,1.45,2.25);
  signs.mesh(scene,'Road signs',boards,270);
  supports.mesh(scene,'Sign posts',facades,278);
  for(let d=165;d<2830;d+=33.7){
    if(nearWater(d)||noPost(d)||d>2240&&d<2671)continue;
    for(const side of [-1,1]) {
      const p=roadAt(d,side*8.46),x=p.x,u=-p.z,y=surface(x,p.z);
      poles.block(x,y-.34,u,.265,1.9,.215,0xf6f2dd);
      poles.block(x,y+1.01,u,.28,.435,.229,0x263336);
      const dx=.149*Math.sin(p.heading),du=.149*Math.cos(p.heading);
      poles.block(x-dx,y+1.13,u-du,.168,.207,.142,side>0?0xff5634:0xfff0b2);
    }
  }
  poles.mesh(scene,quality,'Black and white delineators',280);
}

function rails(scene:T.Scene,quality:Quality) {
  const rail=new Stone('paint');
  for(const [from,to,side] of [[169,248,-1],[208,327,1],[657,746,-1],[715,824,1],[813,943,-1],
    [984,1071,1],[1162,1228,1],[1515,1587,1],[1612,1726,1],[2061,2195,-1],[2664,2761,1]]) {
    let last:Point|undefined;
    for(let d=from;d<=to;d+=4.65){
      const p=roadAt(d,side*10.08);
      if(noPost(d)||bridgeSpan(p.x,-p.z)){last=undefined;continue;}
      const y=surface(p.x,p.z);
      rail.block(p.x,y-.42,-p.z,.21,2.08,.22,0x895630);
      if(last)for(const h of [.72,1.43]) {
        rail.beam([last[0],last[1]+h,last[2]],[p.x,y+h,-p.z],.096,0xab7744);
      }
      last=[p.x,y,-p.z];
    }
  }
  rail.mesh(scene,quality,'Chestnut split rails',305);
}

// Two foxes in the sun break. Model the brush and white tip separately
// from the body so their silhouettes read from a moving bicycle.
function foxes(scene:T.Scene,colour:T.Material) {
  const b=new RoadArt();
  const russet=0xc25b21, dark=0x422a22, mask=0xf5dfb9;
  for(const [d,offset,yaw,size,alert] of [[1151,-12.1,-1.15,1.63,1],[1158,-11.6,1.12,1.29,0]]) {
    const p=roadAt(d,offset), start=b.count;
    const h=alert?.56:.26;
    b.ball(0,.35,0,.139,.158,.361,russet,10,7);
    b.ball(0,.285,-.13,.124,.108,.19,mask);
    b.tube([0,.36,-.16],[0,h,-.36],.148,russet,.11);
    b.ball(0,h,-.36,.147,.132,.16,russet,10,7);
    b.tube([0,h-.022,-.411],[0,h-.068,-.61],.104,mask,.029);
    b.ball(0,h-.052,-.602,.038,.03,.039,dark);
    for(const s of [-1,1]){
      b.tube([s*.085,h+.067,-.355],[s*.12,h+.25,-.345],.078,dark,.002,5);
      b.tube([s*.086,h+.064,-.38],[s*.12,h+.225,-.36],.076,russet,.002,5);
      b.ball(s*.082,h+.018,-.489,.022,.021,.022,dark);
      for(const end of [-1,1]){
        const z=end*.215+s*.043;
        b.tube([s*.072,.34,z],[s*.087,.163,z+.03],end===1?.085:.053,russet,.042);
        b.tube([s*.087,.173,z+.03],[s*.09,-.02,z],.042,dark,.024);
        b.ball(s*.09,.026,z-.02,.036,.035,.071,dark);
      }
    }
    b.tube([0,.37,.242],[.084,.225,.59],.063,russet,.122,9);
    b.tube([.084,.225,.59],[.19,.18,.806],.122,russet,.084,9);
    b.tube([.19,.18,.806],[.239,.204,.96],.084,mask,.005,9);
    b.place(start,p.x,surface(p.x,p.z),p.z,yaw,size);
  }
  b.add(scene,colour,'Fuchsenwald • foxes',115);
}

function drainage(scene:T.Scene,colour:T.Material){
  const gutter=new Batch(),round=new RoadArt();
  for(const side of [-1,1]) {
    for(const [from,to] of [[-141,155],[233,296],[1220,1360],[2102,2196],[2280,2580]]) {
      for(let d=from;d<=to;d+=1.25){
        const a=roadAt(d,side*(HALF_ROAD-.34)),b=roadAt(d,side*(HALF_ROAD-.08));
        const l=gutter.vertex(a.x,a.y+.018,a.z,0x727069),r=gutter.vertex(b.x,b.y+.019,b.z,0x918b7a);
        if(d>from)gutter.quad(l-2,r-2,r,l);
        if((d-from)%25===5) {
          const v=(dd:number,w:number)=>{
            const p=roadAt(d+dd,side*w);
            return new V(p.x,p.y+.037,p.z);
          };
          gutter.rect(v(-.53,7.06),v(.53,7.06),v(.53,7.54),v(-.53,7.54),0x363531);
          for(let j=0;j<5;j++){
            const t=d-.4+.2*j,p=roadAt(t,7.31*side);
            gutter.box(p.x,p.y+.053,p.z,.47,.03,.063,0x65594e,1,-p.heading);
          }
        }
      }
    }
  }
  for(const [d,offset] of [[-118,3],[-59,-3],[45,3.8],[123,-3.3],[827,4],[2070,-4],[2696,3]]){
    const p=roadAt(d,offset);
    for(const [h,r,c] of [[.021,.64,0x302e2c],[.029,.57,0x837364],[.037,.51,0x514b45]]){
      round.tube([p.x,p.y-.1,p.z],[p.x,p.y+h,p.z],r,c,r,16,true);
    }
  }
  gutter.mesh(scene,colour,'Road drainage',false).userData.amberRange=144;
  round.add(scene,colour,'Manhole covers',127).castShadow=false;
}

export function verge(scene:T.Scene,quality:Quality,road:boolean,paint:Paint,
  boards:T.Material,facades:T.Material,colour:T.Material) {
  markers(scene,quality,boards,facades);
  rails(scene,quality);
  if(!road)return;
  drainage(scene,colour);
  foxes(scene,colour);
  const canopy=leaves(paint,.44);
  for(let start=148;start<CIRCUIT-165;start+=292) {
    const layer=new Batch(),rng=seeded(start+48);
    for(let d=start;d<Math.min(CIRCUIT-165,start+292);d+=quality==='low'?2.41:1.04){
      if(nearWater(d)||noPost(d))continue;
      const side=rng()<.5?1:-1;
      if(noise(d*.068,side*.6)>.46)continue;
      if(side<0 && d>1140 && d<1161)continue;
      const edge=roadAt(d,side*(8.9+rng()*1.9));
      const size=.53+rng()*(d>1070&&d<1580?.46:.77);
      blossom(layer,edge.x,edge.z,rng,size);
      if(rng()<.67) {
        const far=roadAt(d+1.25,side*(10.78+rng()*2.2));
        blossom(layer,far.x,far.z,rng,size*1.16);
      }
    }
    const mesh=layer.mesh(scene,canopy,'Sweet clover and poppies',false,false);
    mesh.userData.amberRange=quality==='low'?67:126;
  }
}
