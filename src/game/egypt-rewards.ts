import * as T from 'three';
import { ASCENT_TIME, COLUMN_COUNT, COLUMN_SECONDS, GATE_TIME, type EgyptResult } from './egypt-challenge';

const smooth = T.MathUtils.smoothstep;
export const skyTime = ASCENT_TIME + 4;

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

  const beam = new T.Group();
  rewards.add(beam);
  beam.position.set(0,6,-876);
  const glow = new T.MeshBasicMaterial({color:0xffe399,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
  const cylinder = new T.CylinderGeometry(1,1,22,32,1,true);
  for(const r of [1.3,2.1,3.4]) piece(beam,cylinder,glow,0,11,0,r,1,r);
  for(let i=0;i<30;i++) {
    const a=i*2.4,r=1.5+(i%5)*.49;
    piece(beam,box,glow,Math.sin(a)*r,11,Math.cos(a)*r,.055,22,.055);
  }
  const stars = new T.Group();
  rewards.add(stars);
  stars.position.set(0,400,-876);
  const night = new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false});
  const dome = new T.SphereGeometry(200,128,80);
  const pos = dome.getAttribute('position'), colors = [];
  const tint = new T.Color(), violet = new T.Color(0x592578), cyan = new T.Color(0x146e9f);
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i)/200, y=pos.getY(i)/200, z=pos.getZ(i)/200;
    const dust = y-.48-.42*x+.05*Math.sin(13*x+5*z)+.025*Math.cos(23*y);
    const band = Math.exp(-18*dust*dust);
    tint.set(0x03051b).lerp(violet,band*.7).lerp(cyan,band*(.4+.3*Math.sin(x*9+y*7)));
    colors.push(tint.r,tint.g,tint.b);
  }
  dome.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  piece(stars,dome,night,0,0,0);
  const field = new T.InstancedMesh(gem,new T.MeshBasicMaterial({fog:false}),2800);
  const dummy = new T.Object3D();
  const colour = new T.Color();
  let seed=814;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<field.count;i++) {
    const a=random()*Math.PI*2, r=10+random()*140;
    const y=i%2 ? random()*240-100 : r*(.55*Math.cos(a)+.38)+(random()-.5)*36;
    dummy.position.set(r*Math.cos(a),y,r*Math.sin(a));
    dummy.scale.setScalar(.35+random()**4*1.25);
    dummy.updateMatrix();
    field.setMatrixAt(i,dummy.matrix);
    field.setColorAt(i,colour.set([0xffdd85,0xffffff,0x77dcff,0xb6aaff][i%4]));
  }
  stars.add(field);
  // A winged solar disc echoes the temple gates above the stars.
  const disc = new T.Group();
  stars.add(disc);
  disc.position.set(0,65,-80);
  piece(disc,new T.SphereGeometry(6,32,16),gold,0,0,0);
  piece(disc,ring,gold,0,0,0,18,18,3);
  for(const s of [-1,1]) for(let i=0;i<22;i++) {
    const x=10+i*1.3;
    piece(disc,gem,i%3 ? aqua : gold,s*x,Math.sin(i*.22)*3,0,2.2,22-i*.7,2).rotation.z=-s*.56;
  }
  rewards.visible=false;
  return (time:number,result:EgyptResult | undefined,reduced:boolean)=>{
    rewards.visible=!!result;
    if(!result) return;
    columns.forEach((pair,i)=>{
      const ahead=(i+1)*COLUMN_SECONDS-time;
      pair.visible=ahead>=-2 && ahead<45;
    });
    gate.position.y=6+((result==='chamber'||result==='stars') ? 11*smooth(time,GATE_TIME,GATE_TIME+6) : 0);
    const bonus=result==='stars';
    beam.visible=bonus && time>=ASCENT_TIME-3 && time<skyTime;
    glow.opacity=(reduced ? .055 : .13)*smooth(time,ASCENT_TIME-3,ASCENT_TIME+1);
    stars.visible=bonus && time>=skyTime;
    if(stars.visible) {
      const reveal=smooth(time,skyTime,skyTime+(reduced ? 2 : 1.4));
      night.color.setScalar(1).lerp(new T.Color(0xffe6ab),1-reveal);
      field.rotation.y=reduced ? 0 : (time-skyTime)*.016;
    }
  };
}
