import * as T from 'three';
import { ease, seeded } from './geography';
import { Batch } from './paint';
import { vapour } from './spray';
import type { AirFrame } from './view';

// The illuminated mist only draws in the reward. All billows are separated
// in world depth, so the climbing camera passes through the lower shelf.
export function cloudBreak(scene:T.Scene) {
  const rand=seeded(45768),map=vapour();
  const cloth=(opacity:number)=>new T.MeshBasicMaterial({map,vertexColors:true,
    transparent:true,opacity,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    fog:false,toneMapped:false});
  const climb=new Batch(), veil=new Batch(),islands=new Batch();
  function cloud(b:Batch,x:number,y:number,z:number,w:number,h:number,angle:number,tilt:number,
    lit:boolean,alpha:number) {
    const dx=Math.cos(angle)*w/2,dz=Math.sin(angle)*w/2,up=h*.5*Math.cos(tilt);
    const rx=-Math.sin(angle)*Math.sin(tilt)*h*.5,rz=Math.cos(angle)*Math.sin(tilt)*h*.5;
    const corner=(s:number,t:number)=>b.vertex(x+dx*s+rx*t,y+up*t,z+dz*s+rz*t,
      t>0?lit?0xfff6df:0xfdf6f2:lit?0xcedde7:0x9eb7c9,alpha,.5+s*.5,.5+t*.5);
    b.quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1));
  }
  for(const s of [-1,1]) {
    for(let i=0;i<34;i++) {
      const px=s*(65+rand()*322),py=170+rand()*100,pz=-110-rand()*260;
      cloud(climb,px,py,pz,200+rand()*305,88+rand()*128,rand()*.63-.315,rand()*1.23,true,.98+rand()*.21);
    }
    for(let i=0;i<10;i++)cloud(veil,s*rand()*170,228+rand()*19,-175-rand()*140,431,198,rand()*.37,.99,true,1.08);
    for(let i=0;i<9;i++){
      const far=i>5,station=far?1908+rand()*1320:4190+rand()*1790;
      const x=s>0?1287+rand()*790:-770-rand()*980;
      const y=far?667+rand()*120:619+rand()*221;
      const size=far?670:410;
      for(let k=0;k<16;k++){
        const d=(rand()-.5)*size*2.7;
        cloud(islands,x+d,y+rand()*.22*size,-station+(rand()-.5)*size*1.6,
          size*(.87+rand()*1.56),size*(.29+rand()*.68),rand()*.85-.4,-.2-rand()*.56,k%3!==0,1.06);
      }
    }
  }
  // Wisps near the lens part to either side as the valley comes into view.
  for(let i=0;i<18;i++)cloud(islands,800+(rand()-.5)*1450,650+rand()*128,-5370+rand()*380,
    640,257,rand()*.7-.35,-.73,true,1.08);
  const lower=climb.mesh(scene,cloth(.63),'Cloud • rising edge',false,false);
  const haze=veil.mesh(scene,cloth(.38),'Cloud • luminous base',false,false);
  const high=islands.mesh(scene,cloth(.44),'Cloud • summit banks',false,false);
  for(const mesh of [lower,haze,high]) {
    mesh.visible=false;
    mesh.userData.noReflection=true;
    mesh.renderOrder=8;
  }
  return (frame:AirFrame,time:number,earned:boolean)=>{
    lower.visible=haze.visible=earned&&time>.1&&!frame.lift;
    high.visible=earned&&!!frame.lift;
    if(lower.visible) {
      const heading=frame.rider.heading;
      const d=128*ease(0,9,time);
      for(const mesh of [lower,haze]){
        mesh.position.set(frame.rider.x-d*Math.sin(heading),frame.rider.y-570*ease(0,12,time),
          frame.rider.z+d*Math.cos(heading));
        mesh.rotation.y=-heading;
      }
      lower.material.opacity=.67*ease(.1,2.77,time);
      haze.material.opacity=.42*ease(.6,4.4,time);
    }
    if(high.visible){
      high.position.x=9*(time-8);
      high.position.z=4.2*(time-8);
      high.material.opacity=.48-.39*ease(10,26,time);
    }
  };
}
