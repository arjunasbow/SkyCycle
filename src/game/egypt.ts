import * as T from 'three';
import type { Quality, World } from './world';
import { liftAt } from './egypt-view';
import type { EgyptResult } from './egypt-challenge';
import thebanPaint from './akhetaten/thebes-paint.webp';
import sunPaint from './akhetaten/amarna.webp';
import { addThebes } from './akhetaten/thebes';
import { addNile } from './akhetaten/nile';
import { addAtmosphere, addCliffs, mineralNoise } from './akhetaten/atmosphere';
import { addSanctuary } from './akhetaten/sanctuary';
import { addAten } from './akhetaten/aten';
export { egyptChapter, egyptView, egyptFov, EGYPT_SPEED } from './egypt-view';

export function createEgypt(quality: Quality = 'high'): World {
  const scene=new T.Scene();
  const manager=new T.LoadingManager();
  const ready=new Promise<void>((resolve,reject)=>{
    manager.onLoad=resolve;
    manager.onError=()=>reject(new Error('Temple textures could not be loaded'));
    if(typeof document==='undefined') resolve();
  });
  const loader=typeof document==='undefined'?null:new T.TextureLoader(manager);
  const theban=loader?.load(thebanPaint)??null;
  const amarna=loader?.load(sunPaint)??null;
  const noise=mineralNoise();
  const sky=addAtmosphere(scene,noise);
  const cliffs=addCliffs(scene,quality,noise);
  const river=addNile(scene,quality);
  const thebes=addThebes(scene,quality,theban);
  const sanctuary=addSanctuary(scene,quality,noise,amarna);
  const aten=addAten(scene,noise);
  const sand=new T.Mesh(new T.PlaneGeometry(2000,2400).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0xe9b178}));
  sand.position.set(0,-.12,-567);
  scene.add(sand);

  let clock:number|undefined;
  let previous=0, reduced=false, result:EgyptResult|undefined, energy=0, targetEnergy=0;
  return {
    scene, ready:ready.then(()=>theban&&amarna?[theban,amarna]:[]), bike:new T.Group(), propeller:new T.Group(), wheels:[], targets:[], targetObjects:[],
    resetTargets(){}, celebrate(){},
    updateEgypt(time,ending,quiet,effort=0) {
      clock=time;result=ending;reduced=quiet;targetEnergy=effort;
    },
    update(time,_thrust,dt) {
      // The sealed camera slows to a halt, but the sun keeps moving for all riders.
      const elapsed=clock??time;
      clock=undefined;
      if (elapsed<previous || elapsed===0) energy=0;
      previous=elapsed;
      energy+=(targetEnergy-energy)*(1-Math.exp(-dt*1.6));
      const lift=liftAt(elapsed,result);
      sky(elapsed,reduced,lift);
      cliffs(3*time,lift);
      river(elapsed,reduced,lift);
      thebes(elapsed,reduced);
      sanctuary(elapsed,time*3,reduced,result,energy);
      aten(elapsed,result,reduced,energy);
    },
    dispose() {
      const owned=new Set<T.BufferGeometry|T.Material|T.Texture|T.InstancedMesh>();
      scene.traverse(o=>{
        if(o instanceof T.InstancedMesh) owned.add(o);
        if(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points || o instanceof T.Sprite) {
          if (!(o instanceof T.Sprite)) owned.add(o.geometry);
          for(const m of Array.isArray(o.material)?o.material:[o.material]) {
            if(owned.has(m)) continue;
            owned.add(m);
            for(const value of Object.values(m)) if(value instanceof T.Texture) owned.add(value);
            if(m instanceof T.ShaderMaterial) for(const uniform of Object.values(m.uniforms)) {
              if(uniform.value instanceof T.Texture) owned.add(uniform.value);
            }
          }
        }
      });
      owned.forEach(item=>item.dispose());
      scene.clear();
    }
  };
}
