import * as T from 'three';
import { ASCENT_TIME } from './egypt-challenge';

export const skyTime = 295;
const angle = Math.atan2(130 - 8.5, 935 - 864);
const length = Math.hypot(130 - 8.5, 935 - 864);
const smooth = T.MathUtils.smoothstep;

// Local -Z follows the light shaft from the chamber floor to the capstone.
function alongBeam(object: T.Object3D) {
  object.position.set(0,8.5,-864);
  object.rotation.x=angle;
}
export function ascentView(time:number, position:T.Vector3, look:T.Vector3,reduced=false) {
  const t = Math.min(1,(time-ASCENT_TIME)/(skyTime-ASCENT_TIME));
  const climb = 21*t + 50*t*t + 16*Math.max(0,time-skyTime);
  position.set(0,8.5+climb*Math.tan(angle),-864-climb);
  const pitch = .046 + (angle-.046)*smooth(time,ASCENT_TIME,ASCENT_TIME+(reduced ? 2.6 : 1.9));
  look.copy(position);
  look.y += 12*Math.sin(pitch);
  look.z -= 12*Math.cos(pitch);
}

export function addAscent(scene:T.Scene) {
  const passage = new T.Group(), heavens = new T.Group();
  alongBeam(passage);
  alongBeam(heavens);
  scene.add(passage,heavens);
  const box = new T.BoxGeometry();
  const gold = new T.MeshBasicMaterial({color:0xffc252,fog:false});
  const stone = new T.MeshBasicMaterial({color:0x663428,fog:false});
  const blue = new T.MeshBasicMaterial({color:0x172753,fog:false});
  const ray = new T.MeshBasicMaterial({color:0xffe399,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false});
  function slab(group:T.Object3D, mat:T.Material,x:number,y:number,z:number,w:number,h:number,l:number) {
    const mesh = new T.Mesh(box,mat);
    mesh.scale.set(w,h,l);
    mesh.position.set(x,y,z);
    group.add(mesh);
    return mesh;
  }
  const cover = slab(scene,blue,0,26,-874,12,.98,16);
  const cap = slab(passage,gold,0,0,-length,12,12,.35);
  for(const s of [-1,1]) {
    slab(passage,stone,6*s,0,-80,.6,12,122);
    slab(passage,blue,0,6*s,-80,12,.6,122);
    for(let i=0;i<13;i++) {
      const z=-23-i*9.6;
      slab(passage,gold,5.58*s,0,z,.3,11.4,.4);
      slab(passage,gold,0,5.58*s,z,11.4,.3,.4);
    }
  }
  // A luminous core greets the rider before the viewpoint enters the shaft.
  const core = ray.clone();
  const curtain = new T.PlaneGeometry(7,22,64,1);
  const position=curtain.getAttribute('position'), light:number[]=[];
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i);
    const energy=Math.exp(-1.3*x*x)+.2*Math.exp(-.32*x*x)+.24*Math.cos(x*13)**12*Math.exp(-.32*x*x);
    light.push(energy,energy*.79,energy*.42);
  }
  core.vertexColors=true;
  curtain.setAttribute('color',new T.Float32BufferAttribute(light,3));
  const pillar = new T.Mesh(curtain,core);
  pillar.position.set(0,17,-864);
  scene.add(pillar);
  core.side=T.DoubleSide;
  pillar.visible=false;
  const tube = new T.Mesh(new T.CylinderGeometry(3.9,3.9,length,32,1,true),ray);
  tube.rotation.x=Math.PI/2;
  tube.position.z=-length/2;
  tube.material.side=T.DoubleSide;
  passage.add(tube);
  for(let i=0;i<44;i++) {
    const a=2.4*i,r=2.7+.51*(i%6);
    slab(passage,ray,r*Math.sin(a),r*Math.cos(a),-length/2,.055,.055,length);
  }

  const dome = new T.SphereGeometry(800,96,60);
  const vertices = dome.getAttribute('position'), colors:number[]=[];
  const tint = new T.Color(), violet = new T.Color(0x482561), cyan = new T.Color(0x15517e);
  for(let i=0;i<vertices.count;i++) {
    const x=vertices.getX(i)/800, y=vertices.getY(i)/800, z=vertices.getZ(i)/800;
    const dust = y+.16-.42*x+.05*Math.sin(13*x+5*z)+.025*Math.cos(23*y);
    const band = Math.exp(-18*dust*dust);
    tint.set(0x03051b).lerp(violet,band*.7).lerp(cyan,band*(.4+.3*Math.sin(x*9+y*7)));
    colors.push(tint.r,tint.g,tint.b);
  }
  dome.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  heavens.add(new T.Mesh(dome,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false})));

  const crescent = new T.Shape();
  crescent.absarc(0,0,14,Math.PI*.32,Math.PI*1.68,false);
  const tipX=14*Math.cos(.32*Math.PI),tipY=14*Math.sin(.32*Math.PI);
  crescent.bezierCurveTo(-11,-tipY*.75,-11,tipY*.75,tipX,tipY);
  const moon = new T.Mesh(new T.ShapeGeometry(crescent,64),new T.MeshBasicMaterial({color:0xfff1c8,fog:false}));
  moon.rotation.z=.48;
  moon.position.set(25,16,-175);
  heavens.add(moon);

  // Stars stretch along the flight axis, projecting radially from the vanishing point.
  const field = new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({fog:false}),2100);
  const dummy = new T.Object3D();
  let seed=814;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<field.count;i++) {
    const x=random()*240-120, y=random()*142-71;
    dummy.position.set(x,y,-100-random()*70);
    const r=.07+random()**5*.32;
    dummy.scale.set(r,r,r);
    dummy.updateMatrix();
    field.setMatrixAt(i,dummy.matrix);
    field.setColorAt(i,tint.set([0xffdd85,0xffffff,0x77dcff,0xb6aaff][i%4]));
  }
  heavens.add(field);
  const trails = new T.InstancedMesh(box,new T.MeshBasicMaterial({fog:false,transparent:true,depthWrite:false}),480);
  const paths=Array.from({length:trails.count},(_,i)=>{
    trails.setColorAt(i,tint.set([0xaacbff,0xffffff,0x60ddff,0xc0adff][i%4]));
    return {x:random()*160-80,y:random()*98-49,offset:random()*110};
  });
  trails.frustumCulled=false;
  heavens.add(trails);
  passage.visible=heavens.visible=false;
  return (time:number,bonus:boolean,reduced:boolean)=>{
    passage.visible=bonus && time>=ASCENT_TIME-3 && time<=skyTime+.5;
    cover.visible=!passage.visible;
    pillar.visible=bonus && time>ASCENT_TIME-6 && time<ASCENT_TIME+.8;
    core.opacity=(reduced ? .38 : .81)*smooth(time,ASCENT_TIME-6,ASCENT_TIME-3)*(1-smooth(time,ASCENT_TIME-1,ASCENT_TIME+.8));
    ray.opacity=(reduced ? .09 : .21)*smooth(time,ASCENT_TIME-3,ASCENT_TIME+1);
    cap.visible=time<skyTime-.6;
    heavens.visible=bonus && !cap.visible;
    if(!heavens.visible) return;
    const extra=Math.max(0,time-skyTime)*16/Math.cos(angle);
    heavens.position.set(0,130+extra*Math.sin(angle),-935-extra*Math.cos(angle));
    const warp = reduced ? 0 : smooth(time,297,299.8);
    trails.visible=warp>0;
    if(!trails.visible) return;
    trails.material.opacity=warp*.82;
    paths.forEach(({x,y,offset},i)=>{
      const depth=12+(offset+550-(time-297)**2*25)%110;
      // Leave a clear patch of sky around the crescent.
      dummy.position.set(x,y,-depth);
      const width = Math.hypot(x/depth-25/175,y/depth-16/175)<.12 ? 0 : .11;
      dummy.scale.set(width,width,warp*38);
      dummy.updateMatrix();
      trails.setMatrixAt(i,dummy.matrix);
    });
    trails.instanceMatrix.needsUpdate=true;
  };
}
