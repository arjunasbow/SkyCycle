import * as T from 'three';
import type { Quality } from '../world';
import { farm } from './farms';
import { Stone, type Point } from './fortress-stone';
import { noise, roadAt, roadGap, seeded, vineyard, vineyardFoot } from './geography';
import { surface } from './landscape';
import { Batch, type Paint } from './paint';
import { Masonry } from './village-masonry';
import { leaves, spray } from './woodland';

const autumn=[0xffd054,0xf5c54f,0xe3ce68,0xe7d148,0xfdd06c];
const verdant=[0xb2c23a,0xb0cb5d,0xc3ca54,0xacc561,0xa0bc4d];
const cellars=[
  [278,816,-1.24],[347,959,-1.45],[412,1196,-1.6],[272,1257,-1.8],
  [355,1358,-1.11],[364,1443,-1.35],[422,1557,-1.69],[325,1525,2.4],[233,1281,-1.68]
];

/** Long courses of rubble masonry with grassy shelves let vines change
 * direction round each spur. Short gaps are kept for the harvest paths. */
export function vineyards(scene:T.Scene,quality:Quality,paint:Paint,facades:T.Material) {
  const homes=new Masonry(),material=leaves(paint,.35);
  for(const [i,[x,u,a]] of cellars.entries())farm(homes,x,u,a,i,'hut');
  homes.mesh(scene,'Weingärten • press houses',facades,1000);
  const local=seeded(1612);
  const edges=new Stone(), trellis=new Stone('paint');
  const green=new Batch(), tips=new Batch();
  const vine=(b:Batch,x:number,u:number,y:number,angle:number,width:number,h:number,gold:boolean,dense=false)=>{
    const tint=new T.Color((gold?autumn:verdant)[Math.floor(local()*5)]).multiplyScalar((gold?1.95:1.33)*(.74+.32*local()));
    spray(b,8+Math.floor(local()*2),x,y-.35,-u,width,h,angle,tint,.18,1,.47);
    if(dense){
      spray(b,9,x-.38*Math.sin(angle),y+.24,-u+.38*Math.cos(angle),width*.91,h*.72,angle,tint,-1.14,1,.72);
    }
  };
  function wall(a:Point,b:Point,w:number,across:number,cap:number,rise:number){
    const [x,y,u]=a,[X,Y,U]=b;
    edges.face([[x,y-.91,u],[X,Y-.91,U],[X,Y+rise,U],[x,y+rise,u]],0xdfc79e,[.4,.4,1,1]);
    edges.face([[x,y+rise,u],[X,Y+rise,U],[X+w,Y+rise+cap,U+across],[x+w,y+rise+cap,u+across]],0xbec563);
    // Turn the cut end into the hillside. A small battered toe remains
    // visible where the retaining course meets a lane or a cellar.
    if(rise>1.5)for(const [p,h,q] of [a,b]) {
      edges.face([[p,h-.91,q],[p,h+rise,q],[p+w,h+rise+cap,q],[p+w,h-2,q]],0xc8b591,[.5,1,.96,.46]);
    }
  }
  for(let k=0;k<12;k++){
    const offset=5+k*14.3;
    const at=(u:number):Point=>{
      const x=vineyardFoot(u)+offset+noise(k*.19,u*.016)*5.1+Math.sin(k*.81+u*.026)*2.1;
      return [x,surface(x,-u),u];
    };
    for(let u=752+local()*57;u<1650-k*1.7;u+=6.8){
      const a=at(u),b=at(u+6.8);
      const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,v=u+3.4;
      if(!vineyard(x,v)||roadGap(x,-v)<17||Math.abs(b[1]-a[1])>5.5)continue;
      if(Math.abs(Math.sin(v*.017+offset*.006))<.09 || noise(x*.012,v*.012)>.75)continue;
      if(cellars.some(([cx,cu])=>Math.abs(cx-x-4)<8&&Math.abs(cu-v)<7))continue;
      const height=Math.min(3.2,Math.max(1.7,surface(x+6,-v)-y));
      wall(a,b,7.9,0,.49,height);
      const gold=noise(k*.22-.08,u*.015)>.02;
      const angle=Math.atan2(-6.8,b[0]-a[0]);
      const w=Math.hypot(6.8,b[0]-a[0])*1.34;
      vine(green,x+1.65,v,y+height,angle,w,3.54,gold,k<3);
      vine(green,x+5.68,v,Math.max(y+height+.32,surface(x+5.68,-v)),angle,w,3.26,gold);
      if(quality!=='low')vine(tips,x+10.27,v,surface(x+10.27,-v),angle,w,2.8,!gold&&k%3===0||gold);
    }
  }
  // Descending side of the hairpin, with a second series of small holdings
  // on the flatter land between the bend and the abbey.
  for(const [from,to,side,rows] of [[2253,2390,-1,2],[2355,2476,1,4],[2480,2593,-1,3],[2522,2630,1,4],
    [2640,2770,-1,5],[2690,2760,1,1],[2243,2325,1,3]]) {
    for(let j=0;j<rows;j++){
      const d=(10.1+4.05*j)*side;
      const point=(m:number):Point=>{
        const p=roadAt(m,d);
        return [p.x,surface(p.x,p.z),-p.z];
      };
      for(let m=from+local()*3;m<to-j*3;m+=4.3){
        const a=point(m),b=point(m+4.3),p=roadAt(m+2.15,d+side*1.19);
        if(roadGap(p.x,p.z)<10.3||Math.abs(a[1]-b[1])>3.7||vineyard(p.x,-p.z)&&roadGap(p.x,p.z)>17)continue;
        if(cellars.some(([x,u])=>Math.hypot(p.x-x,p.z+u)<7))continue;
        const h=surface(p.x,p.z),w=Math.hypot(a[0]-b[0],a[2]-b[2]);
        const rise=j===0?1.37:0;
        if(!j)wall(a,b,side*2.7*Math.cos(p.heading),-side*2.7*Math.sin(p.heading),-.15,rise);
        const base=Math.max(h,(a[1]+b[1])/2+rise);
        vine(green,p.x,-p.z,base,p.heading-Math.PI/2,w*1.44,2.25+local()*.72,noise(j*.52,m*.021)>-.1,true);
        trellis.block(a[0],a[1]-.34,a[2],.16,rise+2.47,.16,0x966f4b);
      }
    }
  }
  edges.mesh(scene,quality,'Dry-stone terraces',1620);
  trellis.mesh(scene,quality,'Vine stakes',170);
  const crop=green.mesh(scene,material,'Grüner Veltliner and golden Riesling',true,false);
  crop.receiveShadow=false;
  crop.userData.amberRange=1450;
  if(tips.index.length)tips.mesh(scene,material,'High vineyard rows',false,false).userData.amberRange=650;
}
