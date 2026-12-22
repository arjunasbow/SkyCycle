import * as T from 'three';
import { daylightGeometry } from './daylight';
import { ascentView } from './egypt-ascent';
import { addEgyptRewards } from './egypt-rewards';
import { ASCENT_TIME, type EgyptResult } from './egypt-challenge';
import type { World } from './world';

export const EGYPT_SPEED = 3;
const ease = T.MathUtils.smoothstep;
const bank = (d: number) => (12 * Math.sin(d / 33) - 6) * (1 - ease(d, 175, 245));
const riverBend = (d: number) => 90*ease(d, 214, 310);
export function egyptChapter(seconds: number) {
  const d = seconds * EGYPT_SPEED;
  return d < 110 ? 'Along the Nile' : d < 225 ? 'The river landing' : d < 370 ? 'Temple of the Lotus'
    : d < 572 ? 'Hall of the Sun' : d < 746 ? 'Twin Sphinxes' : d < 765 ? 'The pyramid causeway'
    : d < 840 ? 'The ascending gallery' : 'Chamber of the Stars';
}

export function egyptView(seconds: number, position: T.Vector3, look: T.Vector3, result?: EgyptResult, reduced = false) {
  const d = seconds * EGYPT_SPEED;
  const focus = ease(d, 635, 679) * (1 - ease(d, 688, 717));
  const y = 2.4 + 1.8 * ease(d, 180, 246) - 1.7 * ease(d, 510, 555) + 6 * ease(d, 765, 835);
  position.set(bank(d), y, -d);
  look.set(bank(d + 12) + focus * 14 - 4 * (1 - ease(d, 160, 235)),
    y + .55 + 3.2 * (ease(d,270,287)*(1-ease(d,322,351)) + ease(d,432,455)*(1-ease(d,498,526))) + focus * 9 + 3 * ease(d, 707, 727) * (1 - ease(d, 727, 753))
      + 1.6 * ease(d, 765, 788) * (1 - ease(d, 811, 840)), -d - 12);
  if (result === 'stars' && seconds >= ASCENT_TIME) {
    ascentView(seconds,position,look,reduced);
  }
}

export function createEgypt(): World {
  const scene = new T.Scene();
  scene.fog = new T.Fog(0xf4d7ae, 55, 390);
  const sky = new T.Mesh(daylightGeometry(), new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false }));
  scene.add(sky, new T.HemisphereLight(0xfff3df, 0xf0af87, 1.6));
  const sun = new T.DirectionalLight(0xffebc8, 2.15);
  sun.position.set(-7, 9, 4);
  scene.add(sun);
  let seed = 1207;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const sand = 0xe7b476, stone = 0xf1ce92, shade = 0xb87949, gold = 0xffb52e;
  const blue = 0x164477, teal = 0x108d91, red = 0xb63923, ink = 0x201926;
  const box = new T.BoxGeometry(), round = new T.SphereGeometry(1, 12, 8);
  const shaft = new T.CylinderGeometry(.9, 1, 1, 16), cup = new T.CylinderGeometry(1, .56, 1, 16);
  const peak = new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
  const hill = new T.IcosahedronGeometry(1, 1), loop = new T.TorusGeometry(1,.17,8,32);
  const paint = new T.MeshLambertMaterial();
  const dummy = new T.Object3D();
  // Group static details by shape and stretch of route for frustum culling.
  const sections: { mesh: T.InstancedMesh, end: number }[] = [];
  const batches = new Map<string, { geo: T.BufferGeometry, matrices: T.Matrix4[], colors: number[] }>();
  function put(geo: T.BufferGeometry, color: number, x: number, y: number, d: number,
    w: number, h: number, depth: number, rz = 0, ry = 0, rx = 0) {
    const key = geo.id + '/' + Math.floor(d / 100);
    let batch = batches.get(key);
    if (!batch) batches.set(key, batch = { geo, matrices: [], colors: [] });
    dummy.position.set(x, y, -d);
    dummy.rotation.set(rx, ry, rz, 'YXZ');
    dummy.scale.set(w, h, depth);
    dummy.updateMatrix();
    batch.matrices.push(dummy.matrix.clone());
    batch.colors.push(color);
  }
  const block = put.bind(null, box), oval = put.bind(null, round);
  const sides = [-1, 1];
  block(sand, 0, -1.1, 480, 1500, 2, 1600);
  for (let i = 0; i < 145; i++) {
    const d = rand() * 920, side = i % 2 ? 1 : -1;
    // Allow for the entire hill footprint, including where the Nile bends west.
    // The furthest palm is 48 + 49 m beyond the track, which swings 18 m west.
    const setback = side < 0 && d-74 < 318 ? 55 + 48 + 49 + 18 + 9 + riverBend(d+74) : 125;
    put(hill, [0xcb8457, 0xe9a869, 0xdc955b][i % 3], side * (setback + rand()*180), -6, d, 55, 18 + rand()*56, 74);
  }
  function palm(x: number, d: number, h: number) {
    oval(0x88713d, x + 1, .055, d, 2.3, .04, 1.6);
    put(shaft, 0x905330, x, h/2, d, .26, h, .26);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, r = h * .21, lift = i % 3 * .34;
      const leaf = [0x326338, 0x669437, 0x96a635][i%3];
      oval(leaf, x + Math.cos(a)*r, h+lift, d+Math.sin(a)*r, r*1.14, .17, .39, lift*.87, a);
      oval(leaf, x + Math.cos(a)*r*2.35, h+lift*2-.42, d+Math.sin(a)*r*2.35, r*.75, .12, .29, -.58, a);
    }
  }
  // Cropland and the curving riverside track.
  for (let d = -44; d < 310; d += 2) {
    const x = bank(d) - 48 - riverBend(d);
    const yaw = Math.atan((bank(d+1)-bank(d-1))/2);
    block(0x85a341, x, -.04, d, 111, .14, 2.08);
    block(0x218fa2, x, .024, d, 84, .1, 2.11);
    if (d < 245) block(0xeabd7a, bank(d), .06, d, 5, .08, 2.2, 0, -yaw);
    for (let j = 0; j < 8; j++) block(j%3 ? 0x51b9bd : 0xbde3cf, x+rand()*82-41, .09, d+rand()*2, .4+rand()*3, .012, .04+rand()*.12);
    if (d%8 === 0) palm(x-44-rand()*5, d, 5+rand()*7);
    if (d < 217 && rand()<.27) palm(bank(d) + (rand()<.4 ? -4.6 : 5+rand()*5), d, 5+rand()*5);
    for (let j=0;j<4;j++) oval(0x558636, x+42.6+rand(), .32, d+rand()*2, .09, .3+rand(), .09, rand()-.5);
  }
  for (let i=0;i<42;i++) {
    const d=50+rand()*150, x=bank(d)+16+rand()*31, h=3+rand()*5;
    block(i%2 ? stone : 0xd89053, x,h/2,d,6,h,7);
    block(shade,x,h,d,6.4,.3,7.4);
    block(ink,x,1.3,d-3.52,1.4,2.6,.1);
    for (const s of sides) block(blue,x+s*1.9,h-.9,d-3.52,.8,.85,.1);
  }
  const boats: T.Group[] = [];
  for (const [d, offset] of [[32,17],[72,39],[122,20],[154,48],[189,15],[213,32]]) {
    const boat = new T.Group();
    boat.position.set(bank(d)-offset, .45, -d);
    boat.rotation.y = -.55 + rand();
    scene.add(boat); boats.push(boat);
    function plank(color:number,x:number,y:number,w:number,h:number,l:number,angle=0) {
      const part = new T.Mesh(box,new T.MeshLambertMaterial({color}));
      part.position.set(x,y,0); part.scale.set(w,h,l); part.rotation.z=angle; boat.add(part);
    }
    plank(0x75391c,0,0,10,1,2.4);
    for (const s of sides) plank(shade, s*5.7,.67,2.6,.75,2.1,s*.69);
    plank(shade,0,5,.18,10,.18);
    plank(0xfff4ce,0,5.8,7.7,6,.1);
    for (const y of [2.8,8.8]) {
      plank(shade,0,y,8.6,.16,.22);
      plank(red,0,y===2.8?3.2:8.4,7.7,.17,.13);
    }
  }

  function column(x:number,d:number,h:number,accent:number,base=0) {
    put(shaft,stone,x,base+h*.44,d,1.08,h*.88,1.08);
    put(cup,accent,x,base+h*.88,d,1.72,h*.18,1.72);
    for (const [y,r,c] of [[.04,1.36,shade],[.12,1.1,accent],[.16,1.09,gold],[.71,1,red],[.76,1,blue],[.96,1.76,gold]])
      put(shaft,c,x,base+y*h,d,r,.38,r);
    for (let i=0;i<10;i++) {
      const a=i*Math.PI/5;
      oval(accent,x+Math.cos(a)*.96,base+h*.32,d+Math.sin(a)*.96,.1,h*.14,.16,0,a);
    }
    block(stone,x,base+h,d,3.5,.7,3.5);
    oval(shade,x+1,base+.16,d,2.7,.04,1.62);
  }
  function wings(d:number,y:number,scale:number) {
    oval(gold,0,y,d,scale,scale,.22);
    oval(red,0,y,d-.12,scale*.82,scale*.82,.23);
    for (const s of sides) for (let i=0;i<21;i++) {
      const x=1+i*.36;
      oval(i%3===0?teal:blue,s*x*scale,y+scale*(.48*Math.sin(x*.67)+.24),d,.24*scale,scale*(1.12-.09*x),.16,s*-.58);
      oval(gold,s*x*scale,y+scale*(.48*Math.sin(x*.67)+1-.06*x),d-.08,.25*scale,.14*scale,.14);
    }
  }
  function gate(d:number,h:number,accent:number) {
    for (const s of sides) {
      for (let j=0;j<20;j++) block(j%3 ? stone : 0xe7be86,s*17,(j+.5)*h/20,d,24-j*.18,h/20,9-j*.17);
      block(accent,s*17,h,d,22,1,7);
      block(gold,s*17,h+.7,d,23,.4,7.5);
      for (const x of [10,23]) {
        block(shade,s*x,h*.6,d-5,.28,h*1.2,.28);
        block(accent,s*x+1.2,h*1.07,d-5,2.4,h*.22,.12);
        block(gold,s*x+1.2,h*1.14,d-5.08,2.4,.22,.07);
      }
      put(loop,accent,s*17,h*.65,d-4.1,2.1,3,.35);
      block(accent,s*17,h*.35,d-4.46,.85,h*.38,.7);
      block(accent,s*17,h*.5,d-4.46,7,.78,.7);
    }
    block(stone,0,10,d,15,4,8);
    block(accent,0,12,d,16,.6,9);
    wings(d-4.12,10,.88);
  }
  for (let i=0;i<145;i++) {
    const d=246+i*3.6;
    block(i%2 ? 0xdeb27b : 0xe8c08a,0,.03,d,9,.2,3.57);
    for (const s of sides) block(shade,s*4.44,.14,d,.2,.1,3.6);
  }
  gate(270,21,teal); gate(431,27,red);
  const obelisk=new T.CylinderGeometry(1.05,2,26,4).rotateY(Math.PI/4);
  for (const s of sides) {
    for (let d=230;d<266;d+=8) palm(s*6,d,9);
    for (let d=281;d<361;d+=8) {
      for (const x of [6,14,22]) column(s*x,d,13,teal);

    }
    block(stone,s*26,6,317,1,12,83);

    for(let d=373;d<418;d+=9) {
      palm(s*10,d,7+rand()*5);
      oval(0x298f9b,s*16,.02,d,5,.2,5);
    }
    for (const d of [416,547]) {
      put(obelisk,stone,s*8,13,d,1,1,1);
      put(peak,gold,s*8,27.5,d,1.52,3,1.52);
      block(shade,s*8,1,d,5,2,5);
    }
    for (let d=445;d<=525;d+=10) {
      column(s*17,d,17,blue);
      column(s*6,d,17,red);
      block(stone,s*17,18,d,4,1.6,10);
    }
    block(stone,s*21,7,483,2,14,94);
    for (let d=568;d<676;d+=14) {
      block(stone,s*5,.56,d,1.3,1.2,1.3);
      put(peak,gold,s*5,1.55,d,1.3,.8,1.3);
    }
  }
  for (let d=445;d<=525;d+=10) {
    block(stone,0,18,d,36,1.6,3.6);
    block(blue,0,17.4,d-1.82,36,.26,.1);
    wings(d-2,18,.62);
  }
  // Raised central roofs admit sunlight through slotted clerestories.
  const star = new T.Shape();
  for(let i=0;i<10;i++) {
    const a=i*Math.PI/5, r=i%2 ? .4 : 1;
    const x=Math.sin(a)*r, z=Math.cos(a)*r;
    if(i===0) star.moveTo(x,z); else star.lineTo(x,z);
  }
  const ceilingStar = new T.ShapeGeometry(star).rotateX(Math.PI/2);
  const sunbeams: number[] = [];
  function roof(start:number,end:number,width:number,y:number,span:number) {
    const mid=(start+end)/2, length=end-start;
    for(const s of sides) {
      block(0x163467,s*(width+6)/2,y,mid,width-6,.8,length);
      block(stone,s*width,y-1.6,mid,1,3,length);
      block(stone,s*6,y,mid,1.3,1,length);
      block(gold,s*5.7,y+3.45,mid,.28,.22,length);
      for(let d=start;d<end;d+=span) {
        block(stone,s*6,y+1.9,d,1.1,3.8,1);
        for(let i=1;i<5 && d+i*span/5<end;i++) block(shade,s*6,y+1.9,d+i*span/5,.36,3.5,.18);
      }
    }
    block(0x102961,0,y+4,mid,13,.9,length);
    for(let d=start;d<=end;d+=span) {
      block(blue,0,y+3.35,d,12,.5,.68);
      block(gold,0,y+3.08,d,12,.08,.19);
      // Slanting shafts connect the high windows to stripes on the paving.
      for(let j=1;j<=3;j++) {
        const z=-(d+span*j/5);
        // Keep both the slanted beam and its pool of light under the roof.
        if (-z+5.3 > end) break;
        const a=[-6,y+2,z], b=[-6,y+2,z-.72];
        const c=[3,.15,z-4.1], e=[3,.15,z-5.3];
        sunbeams.push(...a,...b,...c,...b,...e,...c);
        block(0xffdf9d,1,.142,-z+3.68,6,.01,.62,0,.24);
      }
    }
    for(let d=start+1;d<end;d+=2) for(let x=-width+1;x<width;x+=2) {
      put(ceilingStar,gold,x,Math.abs(x)<6 ? y+3.5 : y-.45,d,.49,1,.49);
    }
  }
  roof(275,361,26,13.8,8);
  roof(438,530,21,19,10);
  const shafts = new T.BufferGeometry();
  shafts.setAttribute('position',new T.Float32BufferAttribute(sunbeams,3));
  scene.add(new T.Mesh(shafts,new T.MeshBasicMaterial({
    color:0xffe6aa,transparent:true,opacity:.042,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending
  })));
  // Reclining lion with a striped nemes, brow cobra and ceremonial beard.
  for (const x of [-16,16]) {
    block(shade,x,.54,714,23,1.2,76);
    oval(0xd99c5a,x,5,722,9,6.6,28);
    for (const s of sides) {
      oval(stone,x+s*5.7,3,697,3.4,2.7,17);
      oval(stone,x+s*5.7,5,707,3.9,6.7,8);
      for(let j=-1;j<=1;j++) oval(stone,x+s*5.7+j*1.66,2.55,682,1,1.5,3);
    }
    oval(stone,x,10,705,7,8,8);
    oval(blue,x,17,704,8,6.4,5.6);
    for (let j=0;j<21;j++) {
      const w=8-Math.abs(j-14)*.24;
      for(const s of sides) block(j%2 ? gold : blue,x+s*(w-1.9),10+j*.55,702,3.8,.56,6);
    }
    oval(0xe4aa67,x,16.3,700,4.7,5.45,4.1);
    for (const s of sides) {
      oval(ink,x+s*1.86,17,696.2,1.32,.42,.3,s*.12);
      oval(stone,x+s*1.86,17,696,1,.27,.15);
      oval(ink,x+s*1.8,17,695.86,.31,.31,.12);
      oval(ink,x+s*1.9,18,696.45,1.45,.16,.24,s*.12);
      oval(gold,x+s*4.66,15.7,699,.68,1.54,.8);
    }
    oval(0xd6944f,x,16,695.86,.62,1.66,.86);
    oval(0x873f27,x,14.2,696.14,1.54,.28,.26);
    put(shaft,blue,x,10.5,697,1,4,1);
    for(let i=0;i<6;i++) put(shaft,gold,x,9+i*.6,697,1.03,.15,1.03);
    oval(gold,x,20,699,5.4,.62,3.72);
    oval(gold,x,21.25,695.45,.54,1.52,.62);
    oval(red,x,22,694.9,.26,.32,.2);
  }

  for (const [px,d,w] of [[-164,734,182],[192,766,136]]) {
    put(peak,stone,px,w*.33,d,w,w*.66,w);
    put(peak,gold,px,w*.643,d,w*.06,w*.04,w*.06);
  }
  // Leave the central doorway open below the sloping casing.
  for(let i=0;i<24;i++) {
    const half=170-i*.36;
    for(const s of sides) block(i%4 ? 0xf6d8a4 : stone,s*(half+4)/2,i*.5+.25,935-half+4,half-4,.5,8);
  }
  const casing = new T.ConeGeometry(Math.SQRT1_2,1,4,1,true).rotateY(Math.PI/4);
  put(casing,0xffe6bc,0,118/2+12,935,322.72,118,322.72);
  put(casing,gold,0,125,935,30,11,30);
  for (const s of sides) {
    block(shade,s*5.7,6,768,4,12,10);
    block(blue,s*4,5,762.88,.5,10,.3);
  }
  block(stone,0,12,769,17,5,13);
  wings(762.25,12,.92);
  // A continuous incline under the camera leads to a lapis and gold sanctuary.
  // Meet adjacent blocks edge to edge. The chamber jambs start at 839.5.
  for(let d=764;d<840;d++) {
    const floor=6*ease(d,765,835);
    block(0x794634,0,floor-.13,d,8,.54,1);
    block(0x492836,0,floor+9,d,9,1,1);
    for(const s of sides) {
      block(d%4 ? 0x9e5734 : 0xb7713e,s*4,floor+4,d,1,10,1);
      for(let j=0;j<4;j++) block(j%2?0x75372a:0xa7542e,s*(3.25-j*.4),floor+5.6+j*.85,d,.8,.86,1);
      block(gold,s*3.46,floor+.64,d,.16,.12,1);
      if(d%7===0) {
        put(cup,gold,s*3,floor+2,d,.55,.55,.55);
        oval(0xffcc48,s*3,floor+2.7,d,.27,.68,.27);
      }
    }
  }
  block(0x512d35,0,5.88,881.25,40,.5,83.5);
  // The removable ceiling panel above the beam spans d=866..882.
  block(blue,0,26,852.5,40,1,27);
  block(blue,0,26,902.5,40,1,41);
  for(const s of sides) block(blue,s*13,26,874,14,1,16);
  block(blue,0,16,921,40,21,1);
  for (let i=0;i<180;i++) {
    const x=rand()*36-18, y=7+rand()*18;
    if(Math.abs(x)>4 || y>16) {
      block(gold,x,y,920.4,.07,.38,.1);
      block(gold,x,y,920.4,.32,.07,.1);
    }
  }
  block(0x512d35,0,20,840,40,12,1);
  for(const s of sides) {
    block(0x512d35,s*19,16,881,1,21,84);
    block(blue,s*11,16,840,15,21,1);
    for(let d=848;d<917;d+=11) column(s*10,d,19,blue,6);
    block(gold,s*3.46,6.17,874.75,.16,.08,70.5);
    block(red,s*6,12,915,2,12,2);
    put(peak,gold,s*6,19,915,2,2,2);
  }
  for(let i=0;i<550;i++) {
    const x=rand()*36-18, d=842+rand()*77;
    if(Math.abs(x)>6 || d<866 || d>882) oval(gold,x,25.44,d,.12,.1,.12);
  }
  wings(920,19,1.9);
  for(let j=0;j<4;j++) block(j%2?gold:blue,0,6.4+j*.65,914,11-j, .65,11-j);
  put(loop,gold,0,14,913,1.8,2.4,1);
  block(gold,0,10.5,913,.66,4,.7);
  block(gold,0,11.65,913,5,.62,.7);
  const lamp = new T.PointLight(0xffaa44, 44, 14);
  scene.add(lamp);
  for(const {geo,matrices,colors} of batches.values()) {
    const mesh=new T.InstancedMesh(geo,paint,matrices.length);
    matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(colors[i]));});
    mesh.computeBoundingBox();
    sections.push({mesh, end:-mesh.boundingBox!.min.z});
    scene.add(mesh);
  }
  const updateEgypt = addEgyptRewards(scene, bank, EGYPT_SPEED);
  return {
    updateEgypt, scene, bike:new T.Group(), propeller:new T.Group(), wheels:[], targets:[], targetObjects:[],
    resetTargets(){}, celebrate(){},
    update(time) {
      const d=time*EGYPT_SPEED;
      sky.position.z=-d;
      for(const {mesh,end} of sections) mesh.visible = d < end + 32;
      boats.forEach((boat,i)=>{boat.visible=d<260; boat.rotation.z=.034*Math.sin(time+i);boat.position.y=.51+.11*Math.sin(time*1.6+i);});
      const inside=ease(d,758,777);
      const shade = ease(d,268,283)*(1-ease(d,350,366)) + ease(d,431,446)*(1-ease(d,518,534));
      sun.intensity=2.15-1.95*inside-1.85*shade;
      lamp.intensity=inside*80;
      lamp.position.set(0,4+6*ease(d,765,835),-d-4);
    },
    dispose() {
      const geometries=new Set<T.BufferGeometry>(), materials=new Set<T.Material>();
      scene.traverse(o=>{
        if(o instanceof T.InstancedMesh) o.dispose();
        if(o instanceof T.Mesh) { geometries.add(o.geometry); materials.add(o.material); }
      });
      geometries.forEach(g=>g.dispose()); materials.forEach(m=>m.dispose()); scene.clear();
    }
  };
}
