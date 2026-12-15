import * as T from 'three';
import { COLUMN_COUNT, COLUMN_SECONDS, GATE_TIME, type EgyptResult } from './egypt-challenge';

import { addAscent } from './egypt-ascent';

const smooth = T.MathUtils.smoothstep;

export function addEgyptRewards(scene: T.Scene, bank: (d: number) => number, speed: number) {
  const rewards = new T.Group();
  scene.add(rewards);
  const gold = new T.MeshBasicMaterial({ color: 0xffcc48 });
  const lapis = new T.MeshLambertMaterial({ color: 0x103576 });
  const aqua = new T.MeshBasicMaterial({ color: 0x50ffeb });
  const box = new T.BoxGeometry();
  const drum = new T.CylinderGeometry(.41,.5,1,16);
  const ring = new T.TorusGeometry(.45,.085,8,24);
  const gem = new T.OctahedronGeometry(.34);
  function piece(parent:T.Group, geo:T.BufferGeometry, mat:T.Material, x:number,y:number,z:number,w=1,h=1,l=1) {
    const mesh = new T.Mesh(geo,mat);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,l);
    parent.add(mesh);
    return mesh;
  }
  const columns = Array.from({length:COLUMN_COUNT}, (_,i) => {
    const d = (i+1)*COLUMN_SECONDS*speed;
    const pair = new T.Group();
    pair.position.set(bank(d),6*smooth(d,765,835),-d);
    rewards.add(pair);
    for(const side of [-1,1]) {
      const x = side*(d>765 ? 2.25 : 3.2);
      piece(pair,drum,lapis,x,2,0,1,4,1);
      for(const y of [.4,3.55,3.9]) piece(pair,drum,gold,x,y,0,1.18,.18,1.18);
      piece(pair,ring,gold,x,4.52,0);
      piece(pair,gem,aqua,x,4.52,0);
    }
    return pair;
  });

  const gate = new T.Group();
  rewards.add(gate);
  gate.position.set(0,6,-839);
  piece(gate,box,lapis,0,4.5,0,8,10,.5);
  for(const s of [-1,1]) {
    for(const x of [1.65,2.1,2.6]) piece(gate,box,gold,x*s,4,.28,.08,9,.06);
    for(let i=0;i<5;i++) piece(gate,gem,gold,1.88*s,1+i*1.35,.35,.55,1,.5);
  }
  piece(gate,ring,gold,0,3.6,.38,2,2,1);
  piece(gate,box,gold,0,1.97,.38,.19,1.76,.12);
  piece(gate,box,gold,0,2.55,.38,1.75,.18,.12);

  const ascent = addAscent(scene);
  rewards.visible=false;
  return (time:number,result:EgyptResult | undefined,reduced:boolean)=>{
    ascent(time,result==='stars',reduced);
    rewards.visible=!!result;
    if(!result) return;
    columns.forEach((pair,i)=>{
      const ahead=(i+1)*COLUMN_SECONDS-time;
      pair.visible=ahead>=-2 && ahead<45;
    });
    gate.position.y=6+((result==='chamber'||result==='stars') ? 11*smooth(time,GATE_TIME,GATE_TIME+6) : 0);
  };
}
