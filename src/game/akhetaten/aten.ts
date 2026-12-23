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
        float halo=.68*exp(-outside*2.22)+.27*exp(-outside*.85);
        float radial=texture2D(grain,a*.91-time*.00075).b;
        halo+=.12*radial*radial*exp(-outside*.85);
        halo*=1.-smoothstep(2.4,3.,outside);
        halo*=.76+.39*n;
        float core=1.-smoothstep(1.-w,1.+w,r);
        vec3 hue=mix(vec3(1.,.72,.34),vec3(1.,.92,.55),exp(-outside*4.));
        vec3 disc=mix(vec3(1.,.93,.55),vec3(1.,.36,.097),smoothstep(.0,1.08,r+.068*(g-.5)-.12*p.y));
        disc+=vec3(.04,.04,.05)*(g-.5);
        disc=mix(disc,vec3(1.,.93,.52),smoothstep(.93,.99,r));
        float band=smoothstep(.88,.9,r)*(1.-smoothstep(.9,.92,r));
        disc-=vec3(.04,.14,.03)*band*intensity;
        float phase=atan(a.y,a.x+.00001);
        float rays=sin(phase*68.)*.5+.5;
        float trace=smoothstep(.79,.81,r)*(1.-smoothstep(.82,.84,r));
        disc+=vec3(.1,.146,.071)*trace*intensity;
        float ticks=smoothstep(.12,.78,sin(phase*46.));
        disc+=vec3(.0,.13,.09)*ticks*intensity*smoothstep(.81,.88,r)*(1.-smoothstep(.87,.9,r));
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
        v=normalMatrix*mat3(instanceMatrix)*vec3(normal.x,0.,normal.z);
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
  const beam=new T.CylinderGeometry(1.38,1,1,9,1,true);
  const shafts=new T.InstancedMesh(beam,light,11);
  shafts.frustumCulled=false;
  shafts.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // A soft translucent sleeve around each solid ray. It uses the same
  // instance buffer, so it remains attached when the rays tilt toward the eye.
  const mist=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      varying float facing;
      varying float along;
      void main(){
        vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*vec3(normal.x,0.,normal.z));
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
        facing=dot(n,normalize(-mv.xyz));
        along=uv.y;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying float facing;
      varying float along;
      void main(){
        float falloff=pow(max(0.,facing),4.)*smoothstep(.0,.26,along)*(1.-smoothstep(.83,1.,along));
        gl_FragColor=vec4(1.,.51,.125,falloff*.19);
      }`
  });
  const soft=new T.InstancedMesh(new T.CylinderGeometry(12,5,1,14,4,true),mist,11);
  soft.frustumCulled=false;
  soft.instanceMatrix=shafts.instanceMatrix;
  soft.renderOrder=3;
  group.add(shafts,soft);
  const palm=createHand(false,false), offering=createHand(true,false);
  const hands=Array.from({length:11},(_,i)=>{
    const hand=i===5?createHand(true):(Math.abs(i-5)===3?offering:palm).clone();
    hand.name=i===5?'Breath of life':'Hand '+i;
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
    const grace=sweep(t,273,286)*(1-sweep(t,289,296));
    const breathe=reduced?0:Math.sin(.73*t)*(.12+.07*effort);
    // In the courts the gesture settles back into the painted fan. During the
    // flight the rays withdraw entirely, opening a clear sightline to the wadi.
    const rest=result==='stars'?0:sweep(t,289,299);
    const retract=1-(result==='stars'?1:.11)*sweep(t,289,298);
    shafts.visible=t>245&&retract>0;
    soft.visible=shafts.visible&&!reduced;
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
      const height=8.5+.235*j*j+(j%2===0?1:0)+breathe+rest*(j===0?4.5:1.55);
      const targetD=916-j%2*4+j*1.65;
      const nearD=result==='sealed'?851:885;
      const size=(j===0?3.5:3.05-j*.056)*progress;
      // The leading ankh hangs clear of the lower edge of the disc in both courts.
      wrist.set(side*spread+.95*reach,height+(result==='sealed'?-1.34:-2.06)*reach,-targetD+(targetD-nearD)*reach);
      dir.subVectors(wrist,centre);
      // Start slightly behind the painted lip, so a ray always grows out of the rim.
      const offset=radius*.946/Math.max(.01,Math.hypot(dir.x,dir.y));
      start.copy(centre).addScaledVector(dir,offset);
      start.z=centre.z+.07;
      wrist.lerpVectors(start,wrist,progress);
      dir.subVectors(start,wrist);
      const length=dir.length();
      shaft.position.lerpVectors(start,wrist,.5);
      shaft.scale.set(.073*size,length+.05*size,.073*size);
      shaft.quaternion.setFromUnitVectors(up,dir.normalize());
      shaft.updateMatrix();
      shafts.setMatrixAt(i,shaft.matrix);
      hand.position.copy(wrist);
      hand.scale.set(-side*size,size,size);
      const angle=Math.atan2(wrist.x-centre.x,centre.y-wrist.y);
      const viewDistance=targetD-Math.min(t*3,result==='sealed'?831:868);
      const yaw=-Math.atan2(wrist.x,viewDistance);
      const bend=angle+.13*reach;
      hand.rotation.set(.08,yaw,bend,'YXZ');
      if(hand.children[1]) hand.children[1].rotation.z=bend*side;
    }
    shafts.instanceMatrix.needsUpdate=true;
  };
}
