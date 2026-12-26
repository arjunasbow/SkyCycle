import * as T from 'three';
import { upgradeRoadBike } from '../cinematic-bike';
import { createDetailedCyclingRig } from '../tunnel-rider';
import type { Quality } from '../world';
import { dressAviator } from './aviator';
import { Batch } from './paint';

export function propellerBike(scene:T.Scene,quality:Quality) {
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
