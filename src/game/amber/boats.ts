import * as T from 'three';
import { bell, river, seeded } from './geography';
import { Batch } from './paint';
import { RoadArt, type Point } from './road-art';

const bone=0xfff9df,blue=0x203b4d,copper=0xc68744,red=0xb63829,glass=0x294959;
const both=[-1,1];

/** Tapered displacement hull. Local bow faces -Z. */
function hull(b:RoadArt,length:number,width:number,height:number,tint:number) {
  const shape=[[-.5,.018],[-.44,.68],[-.34,.94],[-.21,1],[.28,1],[.415,.898],[.5,.59]];
  for(let i=0;i<shape.length;i++) {
    const [z,w]=shape[i];
    const y=height*(1+.26*Math.pow(Math.abs(z)*2,6));
    const dx=w*width*.5,dz=z*length;
    const k=b.vertex(-dx*.77,-.7,dz,blue);
    b.vertex(-dx*.92,.29,dz,red);
    b.vertex(-dx,y,dz,tint);
    b.vertex(dx,y,dz,tint);
    b.vertex(dx*.92,.29,dz,red);
    b.vertex(dx*.77,-.7,dz,blue);
    if(i)for(let j=k;j<k+5;j++)b.quad(j-6,j-5,j+1,j);
    if(i===0||i===shape.length-1)b.quad(k,k+2,k+3,k+5);
  }
}

function passenger(scene:T.Scene,colour:T.Material){
  const b=new RoadArt();
  hull(b,63,11.8,2.4,bone);
  b.box(0,3.8,1,9.6,3.13,42,bone);
  b.box(0,5.46,1,11.6,.38,45.8,bone);
  b.box(0,5.25,1,11.72,.16,45.88,blue);
  b.box(0,6.99,-4,8.2,2.94,28.6,bone);
  b.box(0,8.53,-4,10.6,.41,30.4,bone);
  b.box(0,8.71,-4,10.18,.19,30,0x966948);
  for(const s of both) {
    for(let i=0;i<17;i++)b.box(4.84*s,3.96,-18.5+2.42*i,.17,1.58,1.81,glass);
    for(let i=0;i<12;i++)b.box(4.11*s,7.15,-17+2.34*i,.22,1.59,1.86,glass);
    b.box(5.94*s,1.69,1,.28,.34,40,blue);
    for(let i=0;i<14;i++)b.box(5.56*s,6.21,-20+i*3.25,.126,1.29,.125,blue);
    b.box(5.56*s,6.88,1,.17,.13,42.85,copper);
    b.box(4.97*s,8.39,-3.96,.28,.23,30.62,red);
    b.ball(6.07*s,2.15,4,1.1,2.83,3.19,bone,12,6);
    b.ball(6.77*s,2.09,4,.46,2.36,2.59,red,12,6);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      b.tube([7.24*s,2.05,4],[s*7.23,2.05+Math.sin(a)*2.12,4+Math.cos(a)*2.08],.107,bone);
    }
    b.ball(7.245*s,2.09,4,.22,.52,.52,copper);
    for(let i=0;i<5;i++)b.box(-3+i*1.52,7.17,-4+14.31*s,1.18,1.59,.18,blue);
  }
  b.box(0,9.68,-12.1,6.9,2.05,4.7,bone);
  b.box(0,9.96,-12.1,6.98,1.23,4.75,glass);
  b.box(0,10.81,-12.1,7.89,.32,5.74,bone);
  b.tube([0,8.7,1],[0,13.69,2],1.45,copper,1.33,12);
  b.tube([0,12.76,1.79],[0,13.88,2],1.47,blue,1.39,12,true);
  b.tube([0,2.48,27],[0,9.75,27],.151,blue,.095);
  for(let j=0;j<3;j++)b.face([0,9.53-j*.71,27],[0,8.82-j*.71,27],[1,8.28-j*.71,30.52],[1,8.99-j*.71,30.52],j===1?bone:red);
  const boat=b.add(scene,colour,'Schöne Wachau • paddle steamer');
  boat.castShadow=false;
  return boat;
}

function sail(b:RoadArt,x:number,u:number,size:number,heading:number,stripe:number){
  const index=b.count;
  hull(b,14.4,4.2,1.16,bone);
  b.box(0,1.24,.63,2.92,1.16,4.72,0xaf8055);
  b.box(0,1.86,.68,3.06,.23,4.81,bone);
  b.tube([0,1,-1.7],[0,19,-1.7],.133,blue,.069);
  b.tube([0,2.76,-1.7],[2.5,2.46,5.71],.087,blue);
  for(const side of both) {
    const point=(s:number,t:number):Point=>[
      (Math.sin(s*Math.PI)*1.17+(side>0?2.45:.61)*s)*(1-t),
      2.71+(side>0?15.94:12.67)*t-.18*s,
      -1.7+side*(.29+(side>0?7.06:4.7)*s)*(1-t)
    ];
    const bands=[0,.07,.17,.62,.68,.77,1];
    for(let j=0;j<6;j++)for(let i=0;i<6;i++) {
      const t=bands[j],v=bands[j+1];
      b.face(point(i/6,t),point((i+1)/6,t),point((i+1)/6,v),point(i/6,v),
        j===1||j===4&&side>0?stripe:side>0?bone:0xf4e7ca);
    }
  }
  b.place(index,x,0,-u,heading,size);
}

/** The steamer returns to the channel outside the village and uses
 * the broad centre arches at the mill and the upper road bridge. */
export function steamerPosition(u:number) {
  const at=(s:number)=>river(s).x+bell(s,1006,116,317)*68;
  return {x:at(u),z:-u,heading:Math.atan2(at(u-15)-at(u+15),30)};
}

export function shipping(scene:T.Scene,colour:T.Material,road:boolean) {
  const boat=passenger(scene,colour),sails=new RoadArt(),wake=new Batch(),rng=seeded(1914);
  boat.scale.setScalar(.78);
  // Two ribbons of broken foam widen and die away downstream.
  for(const s of both)for(let k=0;k<4;k++){
    let prev=-1;
    for(let j=0;j<55;j++){
      const t=j/54,d=t*89;
      const x=s*(4.68+d*(.16+.025*k)+.33*Math.sin(j*.83+k)+rng()*.7);
      const z=-18+d;
      const v=wake.vertex(x,.083,z,0xb7e4dc,.8+rng()*.52,t,0);
      wake.vertex(x+s*(1-t)*(.7+rng()*.69),.083,z,0xe5f7ea,1,t,1);
      if(prev>=0&&(rng()>.63*t||k===1))wake.quad(prev,prev+1,v+1,v);
      prev=v;
    }
  }
  const foam=wake.mesh(boat,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,
    transparent:true,opacity:.46,depthWrite:false}),'Feathered wake',false,false);
  foam.userData.noReflection=true;
  const moored=new RoadArt();
  for(const [x,u,size] of [[-60,1081,.55],[-48,1104,.88],[82,1323,.73],[54,772,.97],[-176,1973,.67],[-128,4576,.68],[-211,4619,.76],[-280,4654,.55],[-338,4684,.82]]){
    const first=moored.count;
    hull(moored,11,3.8,1.1,0xbc7544);
    moored.box(0,1.21,.19,3.22,.19,6,0x6a4834);
    moored.box(0,1.48,1.45,3.44,.67,2.7,bone);
    moored.place(first,x,0,-u,.14+u%3*.19,size);
  }
  moored.add(scene,colour,'River launches',645).castShadow=false;
  if(!road){
    for(const [x,u,size,angle,c] of [
      [-128,4705,1.19,1.09,0xca5837],[47,4805,1.41,-1.04,0x328197],[-292,4950,1.13,1.26,0x426681],
      [-153,5080,1.5,-1.54,0xad3935],[-349,5135,.92,.6,0x326779],[-304,5266,1.03,1.58,0xb59048],
      [-119,5315,.81,1.58,0x326779],[12,5347,1.38,-1.3,0xba5344],[53,5479,.87,-.86,0xc1aa77],
      [232,5063,1.12,-1.3,0xa46c4c],[338,4987,1.41,-1.26,0x4e8b9b],[115,5712,1.22,1.36,0xc98d36],
      [-18,5945,1.36,-1.55,0xd18c35],[215,6201,1.16,-.6,0x964a34],[421,5663,1.14,1.1,0xd07455]
    ])sail(sails,x,u,size,angle,c);
    sails.add(scene,colour,'Silk sails on Spiegelsee',1740).castShadow=false;
  }
  return (time:number,reduced:boolean)=>{
    const u=((road?415:741)+time*4.38+1870)%4570-1870;
    const {x,z,heading}=steamerPosition(u);
    boat.position.set(x,reduced?0:Math.sin(time*.95)*.085,z);
    boat.rotation.y=heading;
    boat.rotation.z=reduced?0:Math.cos(time*.47)*.012;
    foam.material.opacity=reduced?.42:.42+.056*Math.sin(time*3.1);
  };
}
