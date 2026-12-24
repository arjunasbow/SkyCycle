import * as T from 'three';
import { COLUMN_COUNT, COLUMN_SECONDS } from './egypt-challenge';
import { heading, roadX, roadEast, EGYPT_SPEED } from './egypt-view';
import { Masonry } from './akhetaten/thebes-stone';
import { Surface, shade, shadows } from './akhetaten/nile-geometry';
import { panel } from './akhetaten/limestone';

// A lapis and electrum pair marks the exact plane of each 30 s boundary.
// Its light follows live effort. Only EgyptChallenge scores the entire interval.
export function addEgyptRewards(scene:T.Scene, material:T.Material) {
  const marker=new Masonry(), gilt=0xffbc43;
  marker.turn(0,0,0,[[0,.61],[.22,.61],[.31,.53],[.5,.48],[.56,.45],[.62,.45]],gilt);
  marker.turn(0,.6,0,[[0,.45],[2.65,.35]],0x235281);
  marker.turn(0,.6,0,[[0,.46],[.87,.44]],0xa6c8ff,panel.petals,16);
  for(const h of [1.49,1.63,2.88,3.04]){
    const radius=.49-.034*h;
    marker.turn(0,h,0,[[0,radius],[.071,radius]],gilt);
  }
  marker.turn(0,3.25,0,[[0,.35],[.47,.45],[.72,.68]],0x81b3ee,panel.petals);
  marker.turn(0,3.97,0,[[0,.69],[.086,.69],[.11,0]],gilt);
  const drum=marker.finish();
  const orb=new T.SphereGeometry(.38,15,12);
  const solar=new T.MeshPhongMaterial({color:0xdd9826,emissive:0x9a3106,specular:0xffef99,shininess:27});
  const contact=new Surface();
  const group=new T.Group();
  scene.add(group);
  const pairs=Array.from({length:COLUMN_COUNT},(_,i)=>{
    const d=(i+1)*COLUMN_SECONDS*EGYPT_SPEED;
    const pair=new T.Group();
    pair.name='Column '+(i+1);
    pair.position.set(roadX(d),0,-roadEast(d));
    pair.rotation.y=-heading(d);
    for(const s of [-1,1]) {
      const column=new T.Mesh(drum,material);
      shade(contact,pair.position.x+s*3.35*Math.cos(heading(d)),roadEast(d)-s*3.35*Math.sin(heading(d)),1.31,1.31,.141,1.25);
      column.position.x=s*3.35;
      const tip=new T.Mesh(orb,solar);
      tip.position.y=4.34;
      column.add(tip);pair.add(column);
    }
    group.add(pair);
    return pair;
  });
  contact.mesh(group,shadows());
  const honey=new T.Color(0x932c07), light=new T.Color(0xffe281);
  return (time:number,challenge:boolean,power:number)=>{
    group.visible=challenge;
    if(!challenge)return;
    const strength=T.MathUtils.smoothstep(power,0,1.12);
    solar.emissive.copy(honey).lerp(light,strength);
    for(let i=0;i<pairs.length;i++) {
      const ahead=(i+1)*COLUMN_SECONDS-time;
      pairs[i].visible=ahead>=-1.5&&ahead<=93;
    }
  };
}
