import * as T from 'three';
import { createHand } from './hands';
import type { EgyptResult } from '../egypt-challenge';
import { ASCENT_TIME } from '../egypt-challenge';
const sweep = T.MathUtils.smootherstep;

// The corona is one depth-tested plane. The rays actually cross the court,
// with the central gesture moving from behind the altar to just above eye level.
export function addAten(scene:T.Scene, noise:T.Texture) {
  const group=new T.Group();
  group.name='Aten';
  scene.add(group);
  const gold={value:0}, time={value:0};
  const corona=new T.Mesh(new T.PlaneGeometry(8,8),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{intensity:gold,time,grain:{value:noise}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float intensity,time;
      uniform sampler2D grain;
      void main(){
        float r=length(p);
        vec2 a=p/max(.001,r);
        float n=texture2D(grain,a*.37+time*.0009).g;
        float g=texture2D(grain,p*.57+time*.001).g;
        float w=max(.001,fwidth(r));
        float outside=max(0.,r-1.);
        float halo=.65*exp(-outside*2.35)+.17*exp(-outside*.89);
        halo*=.76+.39*n;
        float core=1.-smoothstep(1.-w,1.+w,r);
        vec3 hue=mix(vec3(1.,.72,.34),vec3(1.,.92,.55),exp(-outside*4.));
        vec3 disc=mix(vec3(1.,.93,.55),vec3(1.,.36,.097),smoothstep(.0,1.08,r+.068*(g-.5)-.12*p.y));
        disc+=vec3(.04,.04,.05)*(g-.5);
        disc=mix(disc,vec3(1.,.93,.52),smoothstep(.93,.99,r));
        float band=smoothstep(.88,.9,r)*(1.-smoothstep(.9,.92,r));
        disc-=vec3(.04,.14,.03)*band*intensity;
        float rays=sin(atan(a.y,a.x)*68.)*.5+.5;
        disc+=vec3(0.,.04,.025)*rays*smoothstep(.68,.91,r)*intensity;
        disc=mix(vec3(1.,.95,.72),disc,.19+.81*intensity);
        gl_FragColor=vec4(mix(hue,disc,core),mix(halo,1.,core));
      }`
  }));
  corona.renderOrder=2;
  group.add(corona);
  const light=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 v;
      void main(){
        v=normalMatrix*mat3(instanceMatrix)*normal;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 v;
      void main(){
        float f=normalize(v).z;
        vec3 c=mix(vec3(.93,.56,.14),vec3(1.,.957,.6),smoothstep(.05,.97,f));
        gl_FragColor=vec4(c,1.);
      }`
  });
  const beam=new T.CylinderGeometry(1.85,1,1,9,1,true);
  const shafts=new T.InstancedMesh(beam,light,11);
  shafts.frustumCulled=false;
  shafts.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(shafts);
  const palm=createHand(false,false), offering=createHand(true,false);
  const hands=Array.from({length:11},(_,i)=>{
    const hand=i===5?createHand(true):(Math.abs(i-5)===3?offering:palm).clone();
    group.add(hand);
    return hand;
  });
  const up=new T.Vector3(0,1,0), dir=new T.Vector3(), shaft=new T.Object3D();
  const wrist=new T.Vector3(), start=new T.Vector3();
  return (t:number,result:EgyptResult|undefined,reduced:boolean,effort:number)=>{
    group.visible=t>157;
    if(!group.visible) return;
    const rise=result==='stars'?sweep(t,ASCENT_TIME,300):0;
    const open=sweep(t,221,277);
    // Bring a distant pale disc down into the register of the reliefs.
    const radius=5.9+5.45*open;
    const centre=corona.position;
    centre.set(-52*(1-sweep(t,181,238)),33.5+51.5*(1-sweep(t,176,252))+rise*(reduced?21:63),-940);
    corona.scale.setScalar(radius);
    gold.value=open;
    time.value=reduced?0:t;
    const grace=sweep(t,274,287)*(1-sweep(t,288,295));
    const breathe=reduced?0:Math.sin(.73*t)*(.12+.07*effort);
    const retract=1-sweep(t,288,297);
    shafts.visible=t>245&&retract>0;
    for(let i=0;i<hands.length;i++) {
      const index=i-5, j=Math.abs(index), side=Math.sign(index)||1;
      const progress=sweep(t,245+(5-j)*2.65,268+(5-j)*2.7)*retract;
      const hand=hands[i];
      hand.visible=progress>.001;
      if(!hand.visible) {
        shaft.scale.setScalar(0);shaft.updateMatrix();shafts.setMatrixAt(i,shaft.matrix);
        continue;
      }
      const reach=j===0?grace:0;
      const spread=6.9*j;
      const height=7.4+.22*j*j+(j%2===0?1:0)+breathe;
      const targetD=916-j%2*4+j*1.65;
      const nearD=result==='sealed'?851:885;
      const size=(j===0?3.5:2.72-j*.068)*progress;
      wrist.set(side*spread+1.06*reach,height+(result==='sealed'?3.76:-.72)*reach,-targetD+(targetD-nearD)*reach);
      dir.subVectors(wrist,centre);
      // Start slightly behind the painted lip, so a ray always grows out of the rim.
      const offset=radius*.946/Math.max(.01,Math.hypot(dir.x,dir.y));
      start.copy(centre).addScaledVector(dir,offset);
      start.z=centre.z+.07;
      wrist.lerpVectors(start,wrist,progress);
      dir.subVectors(start,wrist);
      const length=dir.length();
      shaft.position.lerpVectors(start,wrist,.5);
      shaft.scale.set(.078*size,length+.05*size,.078*size);
      shaft.quaternion.setFromUnitVectors(up,dir.normalize());
      shaft.updateMatrix();
      shafts.setMatrixAt(i,shaft.matrix);
      hand.position.copy(wrist);
      hand.scale.set(-side*size,size,size);
      const angle=Math.atan2(wrist.x-centre.x,centre.y-wrist.y);
      hand.rotation.set(-.14+.24*reach,-side*(.29+.17*Math.sin(j*4)),angle+.12*reach,'ZXY');
      if(hand.children[1]) hand.children[1].rotation.z=angle*side*.84;
    }
    shafts.instanceMatrix.needsUpdate=true;
  };
}

