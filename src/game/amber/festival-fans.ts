import * as THREE from 'three';
import type { Quality } from '../world';
import { ground, roadAt, seeded, MAIN_BRIDGE } from './geography';
import { bindArt, RoadArt, type Point } from './road-art';

const coats = [0x81586b,0x366c76,0xe89c31,0xb33038,0xc45c44,0x2d4960,0x3e6693,0x64804e,0xe4caa2];
const skin = [0xe8a97e,0xc9855c,0x994e36,0xe5a075,0xf2bc87,0x8c5841];
const hair = [0x352826,0x7d432f,0x532e21,0xc6975b,0xd7cdc2];
const dark=0x20313b, cream=0xf5ebd3, red=0xc4322e;
const up=new THREE.Vector3(0,1,0);

type Gesture = 'wave' | 'flag' | 'clap' | 'rest';
type Motion = (t: number, reduced: boolean)=>void;

// Distances are on the actual continuous road. Groups leave the landing,
// entrance to the inn, steps and the buttresses at the water gate clear.
const groups: [number,number,number][] = [
  [-54,-1,3],[-13,1,4],[-8,-1,3],[4,1,4],[5,-1,3],[20,-1,3],[24,1,5],[56,-1,3],
  [187,1,4],[766,-1,3],[MAIN_BRIDGE-163,-1,4],[2112,1,4],[2222,-1,3],[2364,1,4],
];

function flag(m: RoadArt, side: number) {
  m.tube([0,.118,0],[0,1.15,0],.016,0x6a462f);
  for(let j=0;j<3;j++)for(let k=0;k<4;k++){
    const p=(a:number,b:number): Point=>[side*a*.142,.753+b*.127-.055*Math.sin(a*.86),.073*Math.sin(a*1.52)];
    m.face(p(k,j),p(k+1,j),p(k+1,j+1),p(k,j+1),j===1?cream:red);
  }
}

/** Bodies are one static batch per neighbourhood. Only bent forearms,
 * hands and pennants use the skeleton. Each wrist has a different rhythm. */
function crowd(scene: THREE.Scene, from: number, to: number, detail: boolean, material: THREE.Material) {
  const people=new RoadArt(), arms=new RoadArt(true);
  const bones: THREE.Bone[]=[], motions: Motion[]=[];
  const centre=new THREE.Vector3();
  const feet: THREE.Vector3[]=[];
  const n=detail?7:5;
  for(let g=from;g<to;g++){
    const [d,side,total]=groups[g];
    for(let i=0;i<total;i++) {
      const random=seeded(109*31*g+181*i+9473);
      const pick=(palette:number[])=>palette[Math.floor(random()*palette.length)];
      const livery=pick(coats), face=pick(skin), locks=pick(hair);
      const trousers=pick([dark,0x314460,0x75624b,0x655154]);
      const hat=random()<.36, jacket=random()<.56, skirt=random()<.23;
      const scale=(i===1 && g%3===0 ? 1 : 1.32)*(.95+random()*.15);
      const village=d<130;
      const offset=side*((village?8.14:8.36)+random()*.64);
      const p=roadAt(d+i*(1.145+.11*random()),offset);
      const y=village ? 6.96 : ground(p.x,p.z);
      const yaw=-p.heading+side*(1.93+random()*.51);
      const posture: Gesture = i===0&&g%2===0 ? 'flag' :
        (i+g)%4===0 ? 'rest' : (i+g)%3===1 ? 'wave' : 'clap';
      const first=people.count;
      const start=new THREE.Vector3(p.x,y,p.z);
      centre.add(start); feet.push(start);
      const jacketWidth=.153+.039*random();
      const depth=.102+random()*.036;
      // Stagger feet, add shoes, shirt hem, scarf and a subtly tapered torso.
      for(const s of [-1,1]){
        const shoeZ=(random()-.5)*.24;
        people.ball(s*.119,.059,shoeZ-.041,.066,.059,.127,random()<.3?cream:0x352b28,n,3);
        people.tube([s*.119,.055,shoeZ],[s*.096,.863,0],.054,skirt?face:trousers,.092,n);
      }
      if(skirt) people.tube([0,.394,0],[0,.91,0],.235,trousers,.146,n);
      people.shape([
        [.753,.146,.094,trousers],[.855,jacketWidth,depth,trousers],
        [.855,jacketWidth,depth,livery],[.960,jacketWidth*.96,depth,livery],
        [1.29,.194,depth,livery],[1.365,.197,.107,livery],[1.411,.079,.065,livery],
        [1.416,.062,.059,face],[1.505,.058,.052,face],
      ],n);
      if(jacket){
        people.face([-.043,.867,-depth],[.043,.867,-depth],[.071,1.39,-.117],[-.071,1.39,-.117],cream);
        people.tube([0,1.351,0],[0,1.43,0],.104,i%2?red:dark,.088,7);
      }
      people.ball(0,1.536,0,.108,.137,.116,face,n,5);
      people.ball(0,1.598,.026,.117,.103,.119,locks,n,4);
      if(skirt) people.ball(0,1.486,.084,.112,.166,.062,locks,n,4);
      if(hat){
        people.ball(0,1.641,0,.138,.074,.134,random()<.5?red:cream,n,3);
        people.ball(0,1.608,-.074,.146,.018,.112,livery,n,3);
      }
      if(detail) {
        people.ball(0,1.522,-.109,.021,.022,.025,face,5,3);
        for(const s of [-1,1])people.ball(s*.042,1.548,-.104,.013,.012,.008,dark,5,3);
        people.tube([-.029,1.479,-.099],[.027,1.479,-.099],.008,0x813420,.007,4);
      }
      const salute=i%2 ? -1 : 1;
      for(const s of [-1,1]){
        const moving=(posture==='wave'||posture==='flag')&&s===salute;
        const clap=posture==='clap';
        const elbow: Point=moving?[s*.404,1.49,-.164]:clap?[s*.222,1.129,-.159]:[s*.219,1.082,-.034];
        const armStart: Point=[s*.17,1.327,0];
        people.tube(armStart,elbow,.084,livery,.054,n);
        people.ball(...armStart,.085,.084,.078,livery,n,3);
        if(!moving&&!clap){
          const wrist: Point = [s*.234,.813,-.105];
          people.tube(elbow,wrist,.055,jacket?livery:face,.038,n);
          people.ball(...wrist,.043,.071,.042,face,n,3);
          continue;
        }
        const bone=new THREE.Bone();
        arms.bone=bones.push(bone)-1;
        arms.tube([0,0,0],[0,.262,0],.053,jacket?livery:face,.036,n);
        arms.ball(0,.294,0,.05,.077,.045,face,n,4);
        if (posture==='flag') flag(arms,s);
        const turn=new THREE.Quaternion().setFromAxisAngle(up,yaw);
        bone.position.set(...elbow).multiplyScalar(scale).applyQuaternion(turn).add(start);
        bone.scale.setScalar(scale);
        const axis=new THREE.Vector3();
        const rhythm=3.76+random()*1.5, phase=random()*Math.PI*2;
        motions.push((time,quiet)=>{
          const wave=quiet?0:Math.sin(time*rhythm+phase);
          const clapBeat=quiet?.52:Math.sin(time*(11.2+g*.31)+i*2.35);
          if(clap)axis.set(-s*(.478+.19*clapBeat),.53,-.57);
          else axis.set(s*(.19+wave*(posture==='flag'?.16:.39)),1,-.16+wave*.21);
          bone.quaternion.setFromUnitVectors(up,axis.normalize()).premultiply(turn);
        });
      }
      people.place(first,p.x,y-.012,p.z,yaw,scale);
    }
  }
  centre.multiplyScalar(1/feet.length);
  const radius=Math.max(...feet.map(v=>v.distanceTo(centre)))+6;
  const figures=people.add(scene,material,'Wachau • spectators',205);
  const mesh=bindArt(scene,arms,material,bones,'Wachau • cheers',new THREE.Sphere(centre,radius));
  mesh.geometry.boundingSphere=mesh.boundingSphere;
  mesh.userData.amberRange=205;
  function update(time:number, reduced:boolean) {
    if(!figures.visible && time>0)return;
    for(const motion of motions)motion(time,reduced);
  }
  update(0,false);
  return update;
}

export function addSpectators(scene: THREE.Scene, quality: Quality, road: boolean, material: THREE.Material) {
  const stands: Motion[]=[];
  const near=road && quality!=='low';
  for(const [a,b] of [[0,8],[8,9],[9,10],[10,11],[11,14]]) stands.push(crowd(scene,a,b,near,material));
  return (time:number, reduced:boolean)=>{ for(const motion of stands)motion(time,reduced); };
}
