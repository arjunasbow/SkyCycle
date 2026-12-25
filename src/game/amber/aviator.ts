import * as T from 'three';
import { RoadArt } from './road-art';

// The amber flyer keeps the bicycle's original leg rig. The head, leather
// flying coat and gauntlets share a single batch in the rider's local frame.
export function dressAviator(bike:T.Group, material:T.Material) {
  const pilot=bike.getObjectByName('detailed-tunnel-rider')!;
  const a=new RoadArt();
  const hide=0x8c4a26, seam=0x502918, shearling=0xedd2a0, brass=0xe6b659;
  const cap=0x5b3020, wool=0x796144, skin=0xe6aa79, scarf=0xba2319;
  a.ball(0,1.94,.3,.28,.2,.26,wool);
  a.shape([
    [1.86,.315,.274,hide,.318],[1.94,.319,.27,hide,.295],
    [2.07,.258,.25,hide,.23],[2.074,.271,.256,seam,.23],
    [2.151,.271,.254,seam,.197],[2.155,.259,.248,hide,.195],
    [2.43,.316,.231,hide,.046],[2.51,.313,.208,hide,.005],
    [2.54,.297,.21,shearling,-.008],[2.614,.255,.203,shearling,-.058],
    [2.637,.205,.168,skin,-.092],[2.7,.14,.14,skin,-.12]
  ],18);
  a.box(0,2.117,.46,.115,.076,.027,brass);
  a.box(0,2.118,.476,.075,.04,.011,hide);
  a.ball(0,2.782,-.174,.243,.249,.25,skin,18,12);
  a.ball(0,2.742,-.424,.049,.056,.055,skin);
  // Leather skullcap with a raised centre seam, ear flaps and goggle band.
  a.shape([
    [2.84,.268,.279,cap,-.168],[2.911,.282,.299,cap,-.16],
    [3.005,.261,.275,cap,-.151],[3.102,.182,.199,cap,-.145],
    [3.148,.091,.11,cap,-.14],[3.161,0,0,cap,-.14]
  ],20);
  a.ball(0,2.83,-.045,.251,.225,.191,cap,18,12);
  a.shape([[2.823,.281,.306,0x331d17,-.16],[2.899,.29,.315,0x3c2117,-.16]],20);
  a.box(0,2.863,.16,.108,.073,.018,brass);
  a.box(0,2.864,.172,.074,.044,.014,cap);
  for (const s of [-1,1]) {
    a.tube([s*.207,2.451,.01],[s*.322,2.232,-.27],.139,hide,.111,10);
    a.ball(s*.236,2.463,-.006,.134,.129,.15,hide);
    a.ball(s*.323,2.234,-.265,.113,.108,.118,hide);
    a.tube([s*.32,2.23,-.27],[s*.39,2.02,-.715],.115,hide,.085,10);
    a.tube([s*.38,2.065,-.607],[s*.39,2.055,-.646],.113,shearling,.112,10);
    a.tube([s*.39,2.055,-.646],[s*.42,1.961,-.835],.104,seam,.074,10);
    a.ball(s*.42,1.96,-.836,.094,.084,.116,seam);
    a.tube([s*.12,2.15,.42],[s*.201,2.508,.178],.023,seam);
    a.ball(s*.248,2.775,-.128,.054,.146,.11,cap);
    a.ball(s*.293,2.767,-.127,.019,.073,.062,brass);
    a.ball(s*.305,2.768,-.125,.015,.057,.046,seam);
    a.ball(s*.119,2.845,-.415,.135,.108,.06,seam,14);
    a.ball(s*.119,2.845,-.448,.12,.099,.048,brass,14);
    a.ball(s*.119,2.845,-.467,.101,.079,.039,0x274852,14);
    a.ball(s*.1,2.872,-.499,.046,.017,.01,0x9bd8df);
    for(let i=0;i<4;i++)a.ball(s*.093,2.19+i*.084,-.074-i*.04,.02,.02,.018,brass);
    for(let i=0;i<12;i++){
      const seamPoint=(j:number):[number,number,number]=>{
        const angle=j*.236-1.42;
        return [s*.07,2.899+.251*Math.cos(angle),-.154+.297*Math.sin(angle)];
      };
      a.tube(seamPoint(i),seamPoint(i+1),.009,0xb37440,.009,4);
    }
  }
  a.ball(0,2.608,-.074,.272,.096,.24,scarf,18);
  a.ball(-.16,2.617,.115,.119,.1,.118,0xdd4327);
  a.add(pilot,material,'Leather flying coat, cap and brass goggles');

  // A pair of narrow, striped scarf tails trail aft from the knot. Only
  // their centre lines change, with less motion in reduced effects mode.
  const cloth=new RoadArt(), steps=20;
  for(let k=0;k<2;k++) for(let i=0;i<steps;i++){
    const c=i===16||i===18 ? 0xffe6b2 : k?0xb72216:0xeb3c1b;
    cloth.face([0,0,0],[0,0,0],[0,0,0],[0,0,0],c);
  }
  const silk=cloth.add(pilot,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'Silk muffler');
  silk.frustumCulled=false;
  silk.castShadow=false;
  const pos=silk.geometry.getAttribute('position');
  let phase=0;
  return (dt:number,thrust:number,reduced:boolean)=>{
    if(!reduced)phase+=dt*(4+Math.min(thrust,1)*3);
    const t=reduced?0:phase;
    for(let k=0;k<2;k++)for(let i=0;i<steps;i++)for(let j=0;j<4;j++){
      const f=(i+(j===1||j===2?1:0))/steps, edge=(j<2?-1:1)*(.078-.015*f);
      const wave=7*f-t+k*1.7;
      pos.setXYZ(4*(steps*k+i)+j,
        -.16-f*(k?.81:.59)+.12*f*Math.sin(wave)+edge,
        2.622+f*(k?-.23:.14)+.093*f*Math.cos(wave)+edge*Math.cos(4*f-t)*.66,
        .12+(k?1.04:1.55)*f);
    }
    pos.needsUpdate=true;
  };
}
