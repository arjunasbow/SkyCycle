import * as T from 'three';
import type { Target } from '../flight';
import type { Quality } from '../world';
import { amberCourse, localPoint } from './course';
import { Batch } from './paint';
import { seeded } from './geography';

function envelope(fabric:T.Material,style:number) {
  const b=new Batch();
  const gores=48, rows=18;
  for(let j=0;j<=rows;j++){
    const angle=Math.PI*j/rows;
    const r=Math.max(j===rows?.114:0, Math.sin(angle)*(.92+.25*Math.cos(angle)));
    const y=Math.cos(angle);
    for(let i=0;i<gores;i++){
      const a=i*Math.PI*2/gores;
      const stripe=Math.floor(i/4);
      const color= j===4 || j===14 ? 0xf3cb67 : (stripe+style)%3===1 ?
        0xffedcd : [0xda5341,0x3784a8,0xc17a40,0x348e86][style%4];
      const edge= i%4===0?.89:1;
      const k=b.vertex(r*Math.sin(a)*edge,y,r*Math.cos(a)*edge,color,(.83+.14*y)*edge);
      if(j){
        const q=i? k-1:k+gores-1;
        b.quad(k-gores,q-gores,q,k);
      }
    }
  }
  const group=new T.Group();
  b.mesh(group,fabric,'Silk envelope',false);
  const gondola=new Batch();
  gondola.box(0,-1.34,0,.32,.26,.29,0x935e35);
  gondola.box(0,-1.222,0,.345,.034,.31,0xc69654);
  for(const a of [-1,1]) for(const c of [-1,1])
    gondola.rod(new T.Vector3(a*.15,-1.25,c*.14),new T.Vector3(a*.25,-.82,c*.25),.006,0x644e38,.006,4);
  gondola.mesh(group,fabric,'Wicker car',false);
  return group;
}

export function addTargets(scene:T.Scene,quality:Quality,road:boolean,arcade:boolean) {
  const course:Target[]=road?[]:amberCourse(arcade),groups:T.Group[]=[];
  const fabric=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const gold=new T.MeshBasicMaterial({color:0xffd457,toneMapped:false});
  const azure=new T.MeshBasicMaterial({color:0x42c8ff,toneMapped:false});
  const rim=new T.MeshBasicMaterial({color:0xffffde,toneMapped:false});
  const geometry=new T.TorusGeometry(6.5,.161,6,quality==='low'?48:72);
  const inset=new T.TorusGeometry(6.31,.048,4,64);
  const models=[0,1,2,3].map(i=>envelope(fabric,i));
  const outlines=[0xffbb33,0x34acff].map(color=>new T.MeshBasicMaterial({color,opacity:.18,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.FrontSide}));
  const haze=new T.TorusGeometry(6.5,.38,5,60);
  for(let i=0;i<course.length;i++){
    const t=course[i],group=new T.Group();
    const p=localPoint(110-t.z,t.x,t.y);
    group.position.set(p.x,p.y,p.z);group.rotation.y=-p.heading;
    if(t.kind==='ring'){
      group.name=t.blue?'Sapphire gate':'Gilt gate';
      group.add(new T.Mesh(geometry,t.blue?azure:gold),new T.Mesh(inset,rim));
      if(quality!=='low')group.add(new T.Mesh(haze,outlines[t.blue?1:0]));
    }else{
      const model=models[i%4].clone();
      model.position.y=t.balloonOffsetY??3;
      model.scale.set(...(t.balloonRadii??[7,9,7]));
      group.add(model);
    }
    groups.push(group);
    scene.add(group);
  }
  const balloons=[
    [-116,109,18],[-478,156,673],[295,166,1308],[-347,174,1872],
    [-181,224,2660],[373,257,3340],[-397,148,4879],[314,103,5310],[447,158,5530],
  ].map(([x,y,u],i)=>{
    const balloon=models[(i*3)%4].clone();
    balloon.position.set(x,y,-u);balloon.scale.set(12+i%3*3,16+i%3*4,12+i%3*3);
    scene.add(balloon);
    return {balloon,x,y};
  });
  const random=seeded(71);
  const points=new Float32Array(24*3);
  const speed=Float32Array.from(points,()=>random()*13-6.5);
  const dust=new T.BufferGeometry();
  dust.setAttribute('position',new T.BufferAttribute(points,3));
  dust.boundingSphere=new T.Sphere(new T.Vector3(),15);
  const sparks=new T.Points(dust,new T.PointsMaterial({color:0xffdaa4,size:.47,transparent:true,depthWrite:false}));
  let age=1;
  scene.add(sparks);sparks.visible=false;
  return {targets:course, targetObjects:groups,
    resetTargets(){age=1;sparks.visible=false;for(const t of course)t.hit=false;},
    celebrate(index:number){
      const t=course[index];
      age=0;
      sparks.position.copy(groups[index].position);
      sparks.material.color.setHex(t.blue?0x76dfff:0xffd878);
    },
    update(s:number,time:number,dt:number,reduced:boolean,postlude:number){
      for(let i=0;i<groups.length;i++){
        const ahead=110-course[i].z-s;
        groups[i].visible=!postlude&&!course[i].hit&&ahead>-12&&ahead<(course[i].kind==='balloon'?504:348);
      }
      for(let i=0;i<balloons.length;i++){
        const {balloon,x,y}=balloons[i], t=reduced?0:time;
        balloon.position.x=x+37*Math.sin(i+t*.023);
        balloon.position.y=y+4.1*Math.sin(t*.078+i*2);
        balloon.rotation.z=.046*Math.sin(t*.2+i);
        balloon.rotation.y=t*.025+i*.9;
      }
      age+=dt;
      sparks.visible=!reduced&&age<.67;
      if(sparks.visible){
        sparks.material.opacity=1-age/.67;
        for(let i=0;i<points.length;i++)points[i]=speed[i]*age;
        dust.getAttribute('position').needsUpdate=true;
      }
    }
  };
}
