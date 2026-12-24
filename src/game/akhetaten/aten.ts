import * as T from 'three';
import { createHand } from './hands';
import type { EgyptResult } from '../egypt-challenge';
import { egyptView, liftAt, receivesLife, RECEPTION, returnToRiver } from '../egypt-view';
import { addBreath } from './breath';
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
  // As the wrist crosses the disc, foreshortening hides its shaft behind the
  // palm. Let the last part of the ray fade into the sky above the viewer.
  const tip=new T.Mesh(new T.CylinderGeometry(.021,.079,1.35,16,1,true),new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{amount:{value:0}},
    vertexShader:`
      varying float glow;
      void main(){
        glow=(1.-smoothstep(.0,1.,uv.y))*max(.0,(normalMatrix*normal).z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float glow;
      uniform float amount;
      void main(){
        gl_FragColor=vec4(1.,.73+.19*glow,.32+.33*glow,amount*sqrt(max(.0,glow)));
      }`
  }));
  tip.position.y=.66;
  tip.renderOrder=4;
  hands[5].add(tip);
  const lightUp=addBreath(scene,noise);
  const eye=new T.Vector3(), axis=new T.Vector3(), anchor=new T.Vector3(), grip=new T.Vector3();
  return (t:number,result:EgyptResult|undefined,reduced:boolean,effort:number)=>{
    group.visible=t>157;
    const earned=receivesLife(result);
    const rise=liftAt(t,result);
    if(!group.visible) { lightUp(t,anchor,false,reduced); return; }
    const open=sweep(t,221,277);
    // Bring a distant pale disc down into the register of the reliefs.
    const retreat=earned?returnToRiver(t):0;
    const radius=5.9+5.45*open+rise*5+retreat*14;
    const centre=corona.position;
    centre.set(-52*(1-sweep(t,181,238)),33.5+51.5*(1-sweep(t,176,252))+rise*9+retreat*25,-940-180*rise);
    corona.scale.setScalar(radius);
    gold.value=open;
    time.value=reduced?0:t;
    const grace=earned?sweep(t,274,285.5):0;
    const outside=result==='sealed'?sweep(t,270,279):0;
    if (grace>0) {
      // The loop approaches the resting eye, staying in the divine hand.
      egyptView(286,eye,axis,result,reduced);
      axis.sub(eye).normalize();
      const depth=14.5*Math.exp(-3.68*sweep(t,288,RECEPTION));
      anchor.copy(eye).addScaledVector(axis,depth);
      anchor.y-=1.95*(1-sweep(t,287.5,290));
    }
    tip.visible=earned && t>287 && t<290.6;
    tip.material.uniforms.amount.value=sweep(t,287,289.25);
    lightUp(t,anchor,earned,reduced);
    const breathe=reduced?0:Math.sin(.73*t)*(.12+.07*effort);
    const metal=(hands[5].children[1] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>).material;
    metal.uniforms.radiance.value=earned?sweep(t,287,291)*(1+.08*breathe):0;
    const rest=result===undefined?sweep(t,289,299):0;
    const retract=earned?1-sweep(t,RECEPTION,299):1-.11*sweep(t,289,298);
    shafts.visible=t>245&&retract>0;
    soft.visible=shafts.visible&&!reduced;
    for(let i=0;i<hands.length;i++) {
      const index=i-5, j=Math.abs(index), side=Math.sign(index)||1;
      const progress=sweep(t,245+(5-j)*2.65,268+(5-j)*2.7)*retract;
      const hand=hands[i];
      // The central gesture ends only under the opaque wash of light.
      hand.visible=progress>.001 && !(j===0 && earned && t>=RECEPTION);
      if(!hand.visible) {
        shaft.scale.setScalar(0);shaft.updateMatrix();shafts.setMatrixAt(i,shaft.matrix);
        continue;
      }
      const reach=j===0?grace:0;
      const spread=6.9*j;
      const height=8.5+.235*j*j+(j%2===0?1:0)+breathe+rest*(j===0?4.5:1.55);
      const targetD=916-j%2*4+j*1.65;
      const size=(j===0?3.5:3.05-j*.056)*progress;
      wrist.set(side*spread,height+outside*3.8,-targetD+outside*17);
      const angle=Math.atan2(wrist.x-centre.x,centre.y-wrist.y);
      const yaw=-Math.atan2(wrist.x,targetD-Math.min(t*3,result==='sealed'?815:852));
      const bend=angle+.13*reach;
      // Return towards bas-relief at the eye. Keep the nearer fingertips
      // behind the camera's near plane as the loop fills the field of view.
      const relief=reach>0 ? 1-.94*sweep(t,289.45,291.5) : 1;
      hand.scale.set(-side*size,size,size*relief);
      hand.rotation.set(reach ? T.MathUtils.lerp(.08,Math.asin(axis.y),reach) : .08,yaw,bend,'YXZ');
      const pendant=hand.children[1];
      if(pendant) pendant.rotation.z=bend*side;
      if(reach>0) {
        // Transform the centre of the aperture through the exact finger pose.
        grip.set(0,-.157,0).applyQuaternion(pendant.quaternion).add(pendant.position)
          .multiply(hand.scale).applyQuaternion(hand.quaternion);
        wrist.lerp(grip.subVectors(anchor,grip),reach);
      }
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
    }
    shafts.instanceMatrix.needsUpdate=true;
  };
}
