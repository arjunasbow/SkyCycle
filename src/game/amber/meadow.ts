import * as T from 'three';
import type { Quality } from '../world';
import { noise, roadGap, seeded } from './geography';
import { surface } from './landscape';
import { Batch, type Paint } from './paint';
import { RoadArt, type Point } from './road-art';
import { leaves, spray, tree } from './woodland';

export function blossom(b:Batch,x:number,z:number,rng:()=>number,size=1) {
  const scale=(.68+rng()*.52)*size;
  const tile=rng()<.57?12:13+Math.floor(rng()*3);
  const a=rng()*3.14,h=surface(x,z)-.13;
  spray(b,tile,x,h,z,2.4*scale,scale*1.41,a,0xfffcd3,.21,1.08,.54);
  spray(b,tile,x,h,z,2.14*scale,scale*1.3,a+1.57,0xffedb5,-.29,1.18,.56);
}

function orchards(scene:T.Scene,canopy:T.Material) {
  const apricot=new Batch(),rng=seeded(615);
  for(const [x0,u0,rows,cols,bearing] of [
    [-291,-115,5,9,-.15],[-381,-215,3,14,.04],[-243,-242,6,6,.22],
    [-367,106,5,8,-.25],[-242,46,5,11,.16],[-252,270,5,5,.06],
    [-344,312,6,7,.14],[-238,494,4,10,.13],[-305,471,5,4,-.14],
    [-304,738,7,5,.19],[-295,601,6,3,-.08],[-201,682,6,8,.01],
    [192,727,6,4,.03],[191,808,2,5,-.33],[138,760,2,8,.12],
    [209,1370,4,6,.03],[-378,774,3,5,-.03],[193,1198,5,4,-.44]
  ]){
    const c=Math.cos(bearing),s=Math.sin(bearing);
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const x=x0+10.2*i*c-12.4*j*s+rng()*1.2,u=u0+10.2*i*s+12.4*j*c+rng()*1.8;
      const y=surface(x,-u);
      if(roadGap(x,-u)<11.15||y<2||rng()<.08||Math.abs(x+320)<20&&u<0)continue;
      if(u>579&&u<636&&x<-274||Math.hypot(x+260,u-699)<14||Math.hypot(x-212,u-799)<13)continue;
      const h=7.6+2.35*rng(),w=h*(1.07+rng()*.2);
      const color=new T.Color(rng()>.8?0xf8c854:rng()>.34?0xe6d06e:0xc2cb7c);
      color.multiplyScalar(.95+rng()*.32);
      tree(apricot,x,y-.56,-u,h,w,(i+j*2)%3,rng()*Math.PI,color);
    }
  }
  apricot.mesh(scene,canopy,'Apricot orchards',true,false).userData.amberRange=1080;
}

type Plan=[number,number];
// A wagon track undulates with the relief. The shoulders taper into the
// grass, and the barely raised centre between the wheel ruts stays green.
function lane(b:Batch,points:Plan[],width:number){
  const curve=new T.CatmullRomCurve3(points.map(([x,u])=>new T.Vector3(x,0,-u)));
  const count=Math.ceil(curve.getLength()/3);
  for(let i=0;i<=count;i++) {
    const p=curve.getPointAt(i/count),t=curve.getTangentAt(i/count);
    const profile=[-1,-.65,-.43,0,.43,.65,1];
    for(let j=0;j<profile.length;j++){
      const d=profile[j]*width;
      const x=p.x-t.z*d,z=p.z+t.x*d;
      const col=j===0||j===6?0xa4a85f:j===3?0xb8b07a:0xd9bf8f;
      const k=b.vertex(x,surface(x,z)+.097-.21*Math.abs(profile[j])**12,z,col,.94+.08*noise(x,z),x/14,z/14);
      if(i&&j)b.quad(k-8,k-7,k,k-1);
    }
  }
}

function cattle(b:RoadArt,x:number,u:number,a:number,size:number,graze:boolean,brown:boolean){
  const y=surface(x,-u),coat=brown?0x8a4727:0x493733,cream=0xfff6d5;
  const p=(dx:number,dy:number,dz:number):Point=>[x+size*(Math.cos(a)*dx+Math.sin(a)*dz),y+size*dy,
    -u+size*(Math.cos(a)*dz-Math.sin(a)*dx)];
  const leg=(dx:number,dz:number)=>{
    b.tube(p(dx,.95,dz),p(dx-.09,.4,dz),.135,coat,.087);
    b.tube(p(dx-.09,.4,dz),p(dx+.06,-.12,dz),.093,cream,.077);
  };
  for (const side of [-1,1]) {
    leg(.59,side*.21);leg(-.59,side*.21);
    b.ball(...p(.34,.99,side*.116),.4,.4,.296,cream,6,4);
    b.ball(...p(-.58,.98,side*.11),.33,.432,.282,cream,6,4);
  }
  b.tube(p(-.61,.98,0),p(.61,.98,0),.416,coat,.39,9);
  b.ball(...p(-.1,.94,0),.457,.47,.441,coat);
  const neck=graze?.54:1.28,nose=graze?.23:1.19;
  b.tube(p(.67,1,0),p(1,neck,0),.32,coat,.205,7);
  b.ball(...p(1.09,neck,0),.25,.285,.23,cream);
  b.ball(...p(1.23,nose,0),.21,.17,.17,0xaa7860,6,4);
  for (const d of [-1,1]) b.tube(p(1.08,neck+.14,d*.1),p(1,neck+.22,d*.39),.104,coat,.047);
  b.tube(p(-.91,1.18,0),p(-1.04,.36,.15),.041,coat,.055);
}

function hay(b:RoadArt,x:number,u:number,angle:number) {
  const y=surface(x,-u)+1.08;
  const p=(t:number):Point=>[x+Math.cos(angle)*t,y,-u+Math.sin(angle)*t];
  b.tube(p(-1.61),p(1.61),1.24,0xdcab54,1.24,13,true);
  for (const k of [-1,1]) {
    b.tube(p(k),p(k+.11),1.265,0xb38a51,1.265,13);
    b.tube(p(k*1.615),p(k*1.63),.96,0xc89448,.96,13,true);
    b.tube(p(k*1.635),p(k*1.655),.67,0xd7aa67,.67,11,true);
  }
}

export function meadow(scene:T.Scene,quality:Quality,paint:Paint,colour:T.Material) {
  const rng=seeded(791), wild=new Batch(), tracks=new Batch(), field=new RoadArt();
  const grass=leaves(paint,.35);
  orchards(scene,grass);
  // Mown runway, flanked by mixed flowers in clumps.
  for(let i=0;i<350;i++){
    const u=-366+rng()*352,x=-320+(i%2?1:-1)*(6.6+rng()**1.8*57);
    for(let j=0;j<(quality==='low'?5:10);j++) {
      const px=x+rng()*10-5,z=-(u+rng()*13-6);
      if(Math.abs(px+320)<5.5||Math.abs(px+365)<23&&Math.abs(z-241)<24)continue;
      blossom(wild,px,z,rng,1.39);
    }
  }
  wild.mesh(scene,grass,'Wiesenau • meadow flowers',false,false).userData.amberRange=310;
  for(let i=0;i<10;i++)for(const s of [-1,1]){
    const z=342-i*33;
    field.box(-320+s*6.8,8.07,z,.6,.18,4,0xffefcf);
    field.box(-320+s*6.8,8.12,z-1.42,.61,.18,1.14,0xa93526);
  }
  lane(tracks,[[-342,-228],[-338,-181],[-334,-49],[-345,48],[-316,152],[-293,205],[-279,309],[-245,412],[-252,541],[-235,625]],2.45);
  lane(tracks,[[-332,-32],[-289,-28],[-252,-50],[-236,-98]],2.3);
  lane(tracks,[[-336,614],[-316,572],[-322,520],[-297,454],[-248,411]],2.26);
  lane(tracks,[[-324,696],[-298,710],[-260,728],[-211,753],[-192,791]],1.98);
  lane(tracks,[[210,819],[192,805],[184,794]],2.32);
  lane(tracks,[[167,1451],[153,1415],[158,1375],[184,1331]],2.22);
  lane(tracks,[[250,1614],[260,1661],[295,1668],[324,1706]],1.97);
  const earth=new T.MeshLambertMaterial({vertexColors:true,map:paint.heath,side:T.DoubleSide});
  tracks.mesh(scene,earth,'Farm lanes',false).userData.amberRange=780;
  for(const [x,u] of [[-278,-215],[-261,-182],[-296,-113],[-245,145],[-210,215],[-215,196],[-279,260],[-224,396],[-230,382],
      [-233,444],[-286,557],[-255,569],[-234,604],[-345,743],[-345,722],[-208,730],[153,1532],[133,1535],[219,1647],[198,1644]]) {
    hay(field,x,u,rng()*3.14);
  }
  for(const [i,[x,u]] of [[-281,52],[-274,63],[-290,87],[-285,69],[-311,598],[-290,616],[-357,696],
    [-366,705],[-357,716],[-349,706],[148,1541],[154,1553],[139,1551],[166,1577]].entries()) {
    cattle(field,x,u,rng()*6.28,1.16,i%3!==1,i%4!==2);
  }
  field.add(scene,colour,'Mown strip, baled hay and Fleckvieh',465);
}
