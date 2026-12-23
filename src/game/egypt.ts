import * as T from 'three';
import type { Quality, World } from './world';
import { routeSeconds, type EgyptResult } from './egypt-challenge';
import { addThebes } from './akhetaten/thebes';
import { addNile } from './akhetaten/nile';
import { addAtmosphere, addCliffs, mineralNoise } from './akhetaten/atmosphere';
import { addSanctuary } from './akhetaten/sanctuary';
import { addAten } from './akhetaten/aten';
export { egyptChapter, egyptView, egyptFov, EGYPT_SPEED } from './egypt-view';

export function createEgypt(quality: Quality = 'high'): World {
  const scene=new T.Scene();
  const noise=mineralNoise();
  const sky=addAtmosphere(scene,noise);
  const cliffs=addCliffs(scene,quality,noise);
  const river=addNile(scene,quality);
  const thebes=addThebes(scene,quality);
  const sanctuary=addSanctuary(scene,quality,noise);
  const aten=addAten(scene,noise);
  const sand=new T.Mesh(new T.PlaneGeometry(2000,2400).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0xe9b178}));
  sand.position.set(0,-.12,-567);
  scene.add(sand);

  let elapsed=0, reduced=false, result:EgyptResult|undefined, energy=0, targetEnergy=0;
  return {
    scene, bike:new T.Group(), propeller:new T.Group(), wheels:[], targets:[], targetObjects:[],
    resetTargets(){}, celebrate(){},
    updateEgypt(time,ending,quiet,effort=0) {
      elapsed=time;result=ending;reduced=quiet;targetEnergy=effort;
    },
    update(time,_thrust,dt) {
      if (time===0) energy=0;
      if (result !== 'sealed' || time !== routeSeconds(elapsed,result)) elapsed=time;
      energy+=(targetEnergy-energy)*(1-Math.exp(-dt*1.6));
      const lift=result==='stars'?T.MathUtils.smootherstep(elapsed,288,300):0;
      sky(elapsed,reduced,lift);
      cliffs(3*time);
      river(elapsed,reduced);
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

