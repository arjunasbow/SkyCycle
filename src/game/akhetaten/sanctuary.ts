import * as T from 'three';
import { Masonry, tiles } from './thebes-stone';
import { limestone, panel } from './limestone';
import { addCity } from './city';
import type { Quality } from '../world';
import type { EgyptResult } from '../egypt-challenge';
import { addEgyptRewards } from '../egypt-rewards';
import { GATE_TIME } from '../egypt-challenge';

const smooth=T.MathUtils.smoothstep;
const ivory=0xfff9ed, honey=0xe9a953, ochre=0xad5424, blue=0x284666, red=0x9a3420;
const sides=[-1,1];
type Site=[x:number,d:number];

function column() {
  const b=new Masonry();
  b.turn(0,.1,0,[[0,1.51],[.27,1.51],[.4,1.22],[.64,1.22],[.69,1.08]],ivory);
  b.turn(0,.79,0,[[0,1.1],[1.84,1.14]],ivory,panel.petals,12,2);
  b.turn(0,2.63,0,[[0,1.14],[5.98,.93]],ivory,panel.names,8,4,.85);
  b.turn(0,8.61,0,[[0,.95],[.34,.95],[.48,1.04],[.7,1.04]],ivory,panel.necklace,12,2);
  b.turn(0,9.31,0,[[0,.92],[.88,1.02],[1.86,1.51],[2.25,1.91]],ivory,panel.petals,10,3);
  b.turn(0,11.56,0,[[0,1.96],[.18,1.96],[.24,1.54],[.29,.89]],honey);
  b.block(0,11.84,0,2.44,.74,2.44,ivory,panel.inlay);
  return b.finish();
}

// One bowl with an open blue water lily, buds and radiating leaves.
function bouquet(m:Masonry,x:number,y:number,d:number,scale:number) {
  const profile=[[0,.22],[.15,.42],[.4,.51],[.6,.24],[.79,.18],[.85,.29]];
  m.turn(x,y,d,profile.map(([a,b])=>[a*scale,b*scale]),0x40918c,tiles.tint,10);
  m.turn(x,y+.8*scale,d,[[0,.285*scale],[.07*scale,.285*scale]],honey,tiles.tint,10);
  for(let j=0;j<7;j++){
    const a=2.4*j, r=(.1+j*.077)*scale;
    const h=(1.87-j*.128)*scale;
    const px=x+r*Math.cos(a),pd=d+r*Math.sin(a);
    m.surface(tiles.tint,0x547645,1,1,(u,v)=>[x+(u-.5)*.078*scale+(px-x)*v,y+.78*scale+(h-.78*scale)*v,d+(pd-d)*v]);
    const n=j===0?10:5;
    for(let i=0;i<n;i++){
      const b=2*Math.PI*i/n;
      const petal=j<3?(i%2?0xa9d2fa:0x5e86dd):j%2?0xffdda1:0xed8362;
      m.surface(tiles.tint,petal,1,2,(u,v)=>{
        const lift=.36*v*scale;
        const arc=(.45+.32*v)*lift;
        const w=(u-.5)*(.02+Math.sin(v*Math.PI)*.21)*scale;
        return [px+arc*Math.cos(b)-w*Math.sin(b),y+h+lift,pd+arc*Math.sin(b)+w*Math.cos(b)];
      },.7,1.9);
    }
    m.oval(px,y+h+.064*scale,pd,.112*scale,.16*scale,.112*scale,honey,5,3);
  }
}

function offerings(kind:number) {
  const b=new Masonry();
  b.block(0,.1,0,1.79,.21,1.8,ivory);
  b.block(0,.31,0,1.55,1.04,1.5,ivory,kind===1?panel.inlay:tiles.rock,1.31,1.27,.53);
  b.block(0,1.35,0,1.5,.15,1.5,honey,tiles.tint,1.81,1.81);
  b.block(0,1.5,0,1.98,.21,1.98,ivory,tiles.tint);
  b.turn(0,1.71,0,[[0,.43],[.06,.48],[.16,.79],[.18,.74],[.07,0]],kind?ochre:honey,tiles.tint,10);
  if(kind===1)bouquet(b,0,1.8,0,.81);
  else if(kind===2) {
    for(let i=0;i<5;i++){
      const a=i*2.51;
      b.oval(Math.sin(a)*.36,i===4?2.12:1.98,Math.cos(a)*.38,.22,.33,.2,0xe29341,7,4,a*.05);
    }
  } else {
    for(let j=0;j<3;j++) b.oval((j-1)*.39,2,0,.23,.17,.4,j%2?red:0xffbc47,7,4);
  }
  return b.finish();
}

export function addSanctuary(scene:T.Scene,quality:Quality,noise:T.Texture) {
  const {shadow,material,uniforms}=limestone(noise,quality);
  const rewards=addEgyptRewards(scene,material);
  const city=addCity(scene,quality,material,shadow);
  const court=new T.Group();
  scene.add(court);
  const b=new Masonry();
  const columns:Site[]=[],tables:Site[][]=[[],[],[]];
  const copies=(geometry:T.BufferGeometry,sites:Site[])=>{
    const mesh=new T.InstancedMesh(geometry,material,sites.length);
    const matrix=new T.Matrix4();
    sites.forEach(([x,d],i)=>mesh.setMatrixAt(i,matrix.makeTranslation(x,0,-d)));
    court.add(mesh);
    return mesh;
  };

  // A long forecourt gives way to two shorter open courts. No hypostyle roof here.
  function pylon(d:number,h:number,w:number,passage:number,depth:number,outer:boolean) {
    for(const s of sides) {
      const x=s*(passage+w*.5);
      const taper=h*.115;
      b.block(x,.1,d,w,h,depth,ivory,outer?panel.royal:(s<0?panel.akhenaten:panel.queen),
        w-taper,depth-taper,.77);
      b.block(x,h+.1,d,w-taper+.29,.37,depth-taper+.29,honey,tiles.tint);
      b.block(x,h+.47,d,w-taper+.36,1.15,depth-taper+.36,ivory,panel.petals,
        w-taper+1.23,depth-taper+1.23);
      b.block(x,h+1.62,d,w-taper+1.34,.27,depth-taper+1.34,ivory,tiles.tint);
      shadow(x,d,w,depth,h+1.6);
      const gate=s*(passage+.12);
      b.block(gate,.1,d,1.41,.63*h,depth+1,ivory,panel.names,1.41,depth+1,.75,panel.stalks);
      if(outer)for(const offset of [2.41,w-2.6]) {
        const mastX=s*(passage+offset), height=h*1.48;
        b.turn(mastX,.1,d-depth*.5-.76,[[0,.23],[height,.12]],0xb36a35,tiles.tint,9);
        b.turn(mastX,height,d-depth*.5-.76,[[0,.22],[.56,0]],honey);
        const length=3.78;
        b.surface(tiles.tint,offset<5?red:ivory,12,3,(u,v)=>[mastX+u*length,height-4.9+v*4.55,d-depth*.5-.76],.68,1.31,true);
        b.surface(tiles.tint,honey,12,1,(u,v)=>[mastX+u*length,height-4.53+v*.19,d-depth*.5-.82],1,1,true);
      }
    }
    const lintel=passage*2+2;
    b.block(0,.59*h,d,lintel,1.39,depth+.76,ivory,panel.necklace);
    b.block(0,.59*h+1.39,d,lintel+.6,.53,depth+1.5,honey,tiles.tint);
    shadow(0,d,lintel,depth,.6*h,false);
  }
  pylon(718,16.3,25.6,6,6.6,true);
  pylon(774,12.7,14,5.3,4.7,false);

  for(const s of sides) {
    // The pair of eight-column porches and, beyond them, an unroofed colonnade.
    for(const d of [705,711])for(const x of [8.6,14,19.4,24.8]) columns.push([s*x,d]);
    b.block(s*16.7,12.67,708,20.2,.98,9.4,ivory,panel.stalks);
    b.block(s*16.7,13.65,708,20.7,.35,9.9,honey,tiles.tint);
    shadow(s*16.7,708,20,9,13,false);
    for(const d of [731,740,749,758]) columns.push([s*20.8,d]);
    b.block(s*20.8,12.67,744.5,2.64,.85,30,ivory,panel.edge);
    for(const d of [786,796,806,816,826]) columns.push([s*16.4,d]);
    b.block(s*16.4,12.67,806,2.9,1.09,43,ivory,panel.stalks);
    for(const d of [846,855,864,873,882])columns.push([s*22,d]);
    b.block(s*22,12.67,864,3,1.24,40,ivory,panel.edge);

    // Low walls let the sky, cliff notch and spreading rays fill the final court.
    for(let j=0;j<12;j++){
      const d=728+j*17;
      const h=j<6?5.58:2.12;
      b.block(s*28,.05,d,1.4,h,17,ivory,tiles.rock,1.21,17,.59,tiles.rock);
      b.block(s*28,h+.05,d,1.72,.26,17,0xe8a04a,tiles.tint);
      shadow(s*28,d,1.4,17,h,false);
    }
    for(const d of [728,773,837,918]){
      b.block(s*35,.03,d,14,3.98,1.67,ivory);
      b.block(s*35,4,d,14,.32,1.88,ochre);
    }
    for(const [first,last,width] of [[728,765,17],[784,830,13],[848,891,18],[900,925,25]]){
      for(let d=first;d<=last;d+=5.2) for(let x=6.1;x<width;x+=4.45){
        const type=x<7?1:1+Math.round(d/5+x)%2;
        const kind=x>10||d>897?0:type;
        tables[kind].push([x*s,d]);
        shadow(x*s,d,1.8,1.8,kind===1?3:2);
      }
    }
    for(const d of [730,758,785,808,828,849,876]){
      b.block(s*3.97,.1,d,1.27,.25,1.26,honey);
      b.block(s*3.97,.35,d,.87,.79,.87,ivory,panel.inlay);
      bouquet(b,s*3.97,1.14,d,.82);
      shadow(s*3.97,d,1.21,1.21,2.55);
    }
  }

  for(const [x,d] of columns)shadow(x,d,2.6,2.6,12.67);
  copies(column(),columns);
  const small=copies(offerings(0),tables[0]);
  const flowers=copies(offerings(1),tables[1]);
  const bread=copies(offerings(2),tables[2]);

  // Buff limestone paving and nested borders, all strips share edges.
  for(let d=715;d<940;d+=5){
    for(let j=-6;j<6;j++){
      const tint=j===-1||j===0?0xfffcf5:0xf7e4c5;
      b.surface(tiles.slabs,tint,1,1,(u,v)=>[(j+u)*5,.11,d+5*v]);
    }
    for(const s of sides)for(const [x,w,c] of [[3.48,.21,honey],[3.64,.1,red],[3.82,.20,blue],[4.02,.12,honey]]){
      b.surface(tiles.tint,c,1,1,(u,v)=>[s*x+(u-.5)*w,.124,d+v*5]);
    }
  }
  // The axis ends on a floral altar set against the wadi. The rider never intersects it.
  for(let j=0;j<5;j++)b.block(0,.11+j*.31,893,13-j*1.6,.31,8-j,ivory,j===4?panel.necklace:tiles.tint);
  b.block(0,1.66,893,5.5,1.33,3,ivory,panel.stalks);
  b.block(0,2.99,893,6.1,.42,3.4,honey);
  for(let i=-2;i<=2;i++) bouquet(b,i*1.19,3.41,893,1.21-Math.abs(i)*.19);
  shadow(0,893,10,6,4.8);

  const doors=sides.map(s=>{
    const leaf=new Masonry();
    leaf.block(-s*2,.15,0,4,3.82,.36,ivory,s<0?panel.akhenaten:panel.queen);
    leaf.block(-s*2,3.97,0,4,.13,.43,honey);
    const mesh=new T.Mesh(leaf.finish(),material);
    mesh.position.set(s*4,0,-839);
    court.add(mesh);
    b.block(s*4.61,.11,839,1.19,4.76,1.16,ivory,panel.names);
    b.block(s*4.61,4.87,839,1.54,.34,1.47,honey);
    b.block(s*12.23,.11,839,14,3.74,1.14,ivory,panel.stalks);
    b.block(s*12.23,3.85,839,14,.27,1.31,honey);
    shadow(s*12.23,839,14,1.14,4,false);
    return mesh;
  });
  court.add(new T.Mesh(b.finish(),material));

  return (t:number,d:number,reduced:boolean,result:EgyptResult|undefined,effort:number)=>{
    rewards(t,!!result,effort);
    city(d);
    court.visible=d>442;
    if(!court.visible)return;
    const angle=Math.PI*.5* smooth(t,GATE_TIME,GATE_TIME+6.6);
    doors[0].rotation.y=result==='sealed'?0:angle;
    doors[1].rotation.y=-doors[0].rotation.y;
    small.visible=d>562;
    bread.visible=flowers.visible=d>584;
    uniforms.time.value=reduced?0:t;
    uniforms.evening.value=smooth(t,221,282);
    uniforms.energy.value=effort;
    uniforms.glory.value=smooth(t,267,287);
  };
}

