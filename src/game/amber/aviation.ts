import * as T from 'three';
import { upgradeRoadBike } from '../cinematic-bike';
import { createDetailedCyclingRig } from '../tunnel-rider';
import type { Quality } from '../world';
import type { ValleyCompanionState } from '../valley-companion';
import { addValleyWildlife } from '../valley-wildlife';
import { flightLine, flypast } from './course';
import { bell, ease, mix, roadAt } from './geography';
import { dressAviator } from './aviator';
import { Batch } from './paint';
import type { AirFrame } from './view';

function propellerBike(scene:T.Scene,quality:Quality) {
  const bike=new T.Group();
  const wheels=upgradeRoadBike(bike,quality,true);
  const rig=createDetailedCyclingRig(bike);
  bike.name='The Wiesenau Flyer';
  bike.scale.setScalar(1.82);
  scene.add(bike);
  bike.getObjectByName('bike-contact-shadow')!.visible=false;
  const rotor=new T.Group();
  bike.add(rotor);
  rotor.name='Walnut propeller';
  rotor.position.set(0,1.52,-2.04);
  const brass=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.43,metalness:.15});
  const scarf=dressAviator(bike,brass);
  const body=new Batch(),prop=new Batch();
  const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
  body.rod(v(0,1.48,-.83),v(0,1.51,-2),.069,0xc69b53,.086,9);
  body.rod(v(0,1.51,-1.62),v(0,1.52,-2.1),.19,0xa65f2a,.16,12);
  for(const sign of [-1,1]){
    body.rod(v(sign*.144,1.5,-1.66),v(sign*.13,1.5,-1.94),.075,0x577a7e,.075,8);
    body.rod(v(sign*.1,1.48,-1.71),v(sign*.12,.72,-.95),.024,0xefbf60);
    // Braced linen wings. The inner spar sits behind the crank and clears
    // both panniers. Sweep and dihedral increase out towards the tips.
    const rib = (s:number,t:number) => {
      const chord = .99 - .29*s - .36*s**8;
      return v(sign*(.19+2.25*s), 1.07 + .24*s + .16*s*s + .105*Math.sin(Math.PI*t)*chord,
        .39 + .51*s*s + chord*(t-.46));
    };
    const stations = [0,.16,.32,.48,.64,.76,.81,.9,.96,1];
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1], b=stations[i];
      for(let j=0;j<6;j++){
        const p=j/6,q=(j+1)/6;
        const colour = i>=7 ? 0x1d626b : i===6 || j===0 ? 0xe9a33f : 0xffe6aa;
        body.rect(rib(a,p),rib(b,p),rib(b,q),rib(a,q),colour);
        if (i<6) body.rod(rib(b,p),rib(b,q),.009,0xc08643,.009,4);
      }
      body.rod(rib(a,0),rib(b,0),.025,0xaf6832);
      body.rod(rib(a,1),rib(b,1),.018,0xa06339);
    }
    for (const t of [.08,.95]) {
      body.rod(v(0,.71,.52),rib(.64,t),.024,0xc99247);
      body.rod(v(0,1.19,.47),rib(0,t),.034,0x714528);
    }
    const blade=[[0,.065],[.26,.084],[.75,.14],[1.14,.11],[1.28,.052],[1.32,.001]];
    for(let i=0;i<blade.length-1;i++){
      const [x,a]=blade[i],[y,b]=blade[i+1];
      prop.rect(v(sign*x,-a,.034),v(sign*y,-b,.032),v(sign*y,b,-.03),v(sign*x,a,-.035),i===3?0xffdd85:0xc57634);
    }
    body.box(sign*.3,1.57,.79,.24,.31,.34,0x955429);
    body.box(sign*.3,1.69,.79,.25,.085,.36,0xc07e39);
    for(const z of [.67,.90])body.box(sign*.3,1.59,z,.255,.32,.034,0x68351c);
  }
  prop.rod(v(0,0,.1),v(0,0,-.25),.143,0xf1ba58,.01,12);
  body.mesh(bike,brass,'Brass nacelle and leather panniers',false);
  prop.mesh(rotor,brass,'Propeller blades',false);
  return {bike,wheels,propeller:rotor,reset:rig.reset,update(dt:number,cadence:number,thrust:number,reduced:boolean) {
    rig.update(cadence,dt);
    scarf(dt,thrust,reduced);
    rotor.rotation.z+=dt*(reduced ? 4 : 7+thrust*24);
    for(const wheel of wheels)wheel.parent!.rotation.z-=dt*thrust*6;
  }};
}

function zeppelin(scene:T.Scene) {
  const b=new Batch();
  const steps=48,segments=32;
  // Taut silver panels with dark ribs, dorsal rudder and glazed observation car.
  for(let i=0;i<=steps;i++){
    const s=i/steps,z=(s-.5)*157;
    const r=17.8*Math.pow(Math.sin(Math.PI*s),.49)*(.86+.14*Math.sin(Math.PI*s));
    for(let j=0;j<=segments;j++){
      const t=j/segments*Math.PI*2;
      const seam=i%6===0;
      const c=(i===7||i===40)?0xd0a766:i===8||i===39?0x285765:seam?0xb7bdbe:0xf7f6f1;
      const k=b.vertex(r*Math.cos(t),r*Math.sin(t),z,c,(.88+.09*Math.sin(t))*(j%2?.97:1));
      if(i&&j)b.quad(k-segments-2,k-segments-1,k,k-1);
    }
  }
  for(const side of [-1,1]){
    for(const vertical of [true,false]){
      const p=(a:number,z:number)=>new T.Vector3(vertical?0:a*side,vertical?a*side:0,z);
      b.rect(p(7,40),p(23,64),p(22,76),p(6,70),0xaebeca);
      b.rect(p(6,65),p(23,70),p(22,72),p(6,67),0x25596d);
      b.rect(p(6,67),p(22,72),p(22,73),p(6,68),0xe0b356);
    }
    b.rod(new T.Vector3(side*12,-10,-6),new T.Vector3(side*17,-14,0),.53,0x476171);
    b.rod(new T.Vector3(side*17,-14,-6),new T.Vector3(side*17,-14,6),2.3,0x9ca9aa,1.7,9);
    for(let j=0;j<12;j++)b.box(side*3.16,-19,-22+1.93*j,.23,1.58,1.45,0x274251);
  }
  b.box(0,-18.95,-11.6,6.26,5,25,0xe5dcc3);
  b.box(0,-21.5,-11.6,6.41,.63,25.32,0x806041);
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.41,metalness:.24});
  return b.mesh(scene,mat,'Silberpfeil',false);
}

function castFlyer(scene:T.Scene) {
  // Articulated silhouette, projected onto the camber under the encounter.
  const data=new Uint8Array(128*128*4);
  function stroke(x:number,y:number,u:number,v:number,r:number){
    for(let j=0;j<128;j++) for(let i=0;i<128;i++){
      const dx=u-x,dy=v-y,t=T.MathUtils.clamp(((i-x)*dx+(j-y)*dy)/(dx*dx+dy*dy||1),0,1);
      const d=Math.hypot(i-x-dx*t,j-y-dy*t);
      const off=(j*128+i)*4;
      data[off]=data[off+1]=data[off+2]=255;
      data[off+3]=Math.max(data[off+3],Math.round(160*(1-ease(r,r+3.1,d))));
    }
  }
  for(let j=0;j<2;j++) {
    for(let k=0;k<16;k++){
      const a=k*Math.PI/8,b=a+Math.PI/8;
      stroke(76+10*Math.cos(a),42+j*43+16*Math.sin(a),76+10*Math.cos(b),42+j*43+16*Math.sin(b),1.2);
    }
  }
  stroke(68,45,68,87,3);stroke(65,67,48,53,7);stroke(45,50,45,46,6);
  stroke(65,68,76,48,4);stroke(45,55,67,42,3);stroke(62,37,62,20,2);stroke(33,21,91,21,2.4);
  for(const s of [-1,1]) {
    stroke(64,68,64+s*34,74,7);
    stroke(64+s*34,74,64+s*48,81,5);
  }
  const map=new T.DataTexture(data,128,128);
  map.needsUpdate=map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  const shadow=new T.Mesh(new T.PlaneGeometry(10,11).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map,transparent:true,opacity:.63,depthWrite:false,color:0x102032,polygonOffset:true,polygonOffsetFactor:-2}));
  scene.add(shadow);
  shadow.name='Flyer shadow on bridge';
  return shadow;
}

export function addAviation(scene:T.Scene,quality:Quality,road:boolean) {
  const flyer=propellerBike(scene,quality);
  const shadow=road?castFlyer(scene):undefined;
  const companions=addValleyWildlife(scene,quality);
  const bird=scene.getObjectByName('valley-curious-bird')!;
  const ships=scene.getObjectByName('valley-zeppelins')!;
  const airship=zeppelin(scene);
  const gliders: T.Group[]=[];
  if(!road) {
    const body=new Batch();
    const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
    for(const sign of [-1,1]){
      body.rect(v(0,0,-.38),v(.75*sign,.28,-.04),v(1.26*sign,.2,.43),v(0,0,.23),0x795b3b);
      body.rect(v(0,0,.12),v(.32*sign,.08,.92),v(0,.15,.86),v(0,0,.49),0x4a3e34);
    }
    body.rod(v(0,0,-.61),v(0,.06,.47),.22,0xae6841,.07,6);
    const glider=new T.Group();
    body.mesh(glider,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),'Swallow',false);
    for(let i=0;i<9;i++){
      const g=glider.clone();
      scene.add(g);gliders.push(g);
    }
  }
  const always={streak:90,earned:true,inside:true};
  return { ...flyer, reset(){flyer.reset();companions.reset();},
    pose(frame:AirFrame|undefined,metres:number,time:number,dt:number,cadence:number,thrust:number,reduced:boolean,companion:ValleyCompanionState) {
      const pass=flypast(metres);
      const {bike}=flyer;
      const p=frame?.rider??flightLine(pass.s);
      bike.position.set(p.x,p.y,p.z);
      bike.rotation.set(frame?.rider.pitch??Math.atan(p.grade),-p.heading,-(frame?.rider.bank??.06),'YXZ');
      bike.visible=!!frame || pass.visible;
      flyer.update(dt,road?77:cadence,road?1:thrust,reduced);
      const t=reduced?0:time;
      const victory=frame?.lift===1;
      companions.update(time,bike,road||victory?always:companion,reduced);
      if(!bike.visible)bird.visible=false;
      if(bird.visible){
        bird.rotation.z+=bike.rotation.z*.57;
        const glide=reduced?0:ease(.19,.62,Math.sin(t*.81));
        for(const child of bird.children)if(child instanceof T.Group)child.rotation.z*=1-.91*glide;
        bird.rotation.y+=glide*.3*Math.sin(t*.52);
        bird.position.y+=.32*glide;
      }
      ships.children[0].position.z=-982;
      ships.children[1].position.z=-2580;
      ships.children[1].position.y=297;
      if(shadow) {
        shadow.visible=Math.abs(pass.delta)<4.8;
        shadow.material.opacity=.7*bell(pass.delta,0,1.8,4.7);
        const deck=roadAt(metres);
        shadow.position.set(p.x+2.6,deck.y+.039,p.z+1.3);
        shadow.rotation.y=-p.heading;
      }
      gliders.forEach((g,i)=>{
        g.visible=!!victory;
        if(!g.visible)return;
        const sign=i%2?-1:1;
        const x=sign*(6+i*.83+Math.sin(t*.45+i)*.76),z=-4-i*2.6+Math.sin(t*.62+i);
        g.position.set(p.x+Math.cos(p.heading)*x-Math.sin(p.heading)*z,
          p.y+3+Math.sin(i*3+t*.9)*1.6+i*.63,p.z+Math.sin(p.heading)*x+Math.cos(p.heading)*z);
        g.rotation.set(.16*Math.sin(t+i),-p.heading,.32*Math.sin(i+t*.71),'YXZ');
      });
      if(victory&&frame){
        const beat=ease(308,329,time);
        airship.scale.setScalar(1.3);
        airship.rotation.y=-Math.PI*.47;
        const a=frame.rider.heading;
        const cross=mix(365,-423,beat);
        airship.position.set(frame.eye.x+Math.sin(a)*475+Math.cos(a)*cross,
          frame.eye.y+mix(24,-32,beat)-56*Math.sin(beat*Math.PI),
          frame.eye.z-Math.cos(a)*475+Math.sin(a)*cross);
      }else{
        airship.scale.setScalar(1);
        airship.position.set(-228+116*Math.sin(t*.024),236,-908+210*Math.cos(t*.018));
        airship.rotation.y=-1.05;
      }
    }};
}
