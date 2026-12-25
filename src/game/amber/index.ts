import * as T from 'three';
import type { Quality, World } from '../world';
import type { FlightState } from '../flight';
import type { RaceState } from '../race';
import type { ValleyCompanionState } from '../valley-companion';
import { addAviation } from './aviation';
import { courseDistance, PASS, pelotonDistance, roadProjection } from './course';
import { lapDistance } from './geography';
import { addFortress } from './fortress';
import { addBanks, addRanges, lightValley } from './landscape';
import { valleyPaint } from './paint';
import { addPeloton } from './peloton';
import { addRailway } from './railway';
import { amberRenderer } from './render';
import { addRoad } from './road';
import { addTargets } from './targets';
import { addVillage } from './village';
import { flyingView, frameCamera, ridingView } from './view';
import { addRiver } from './water';
import { woodland } from './woodland';
import { homesteads } from './farms';
import { villagePaint } from './village-masonry';
import { signPaint } from './signs';
import { vineyards } from './vines';
import { meadow } from './meadow';
import { verge } from './roadside';
import { shipping } from './boats';
import { shore } from './shore';
import { falls } from './falls';
import { cloudBreak } from './clouds';

export { flyAmber, loopFlight, roadPose, LAP_METRES, START_STATION, PASS, courseDistance, RACE_CODA, LAKE_CODA, SKY_CODA, flightPose, SCENE_SCALE } from './course';
export { flyingLabel, ridingLabel } from './view';

interface ViewState {
  camera:T.PerspectiveCamera; flight:FlightState; race:RaceState;
  companion:ValleyCompanionState; reduced:boolean; dynamic:boolean;
  dt:number; cadence:number; postlude:number; qualified:boolean;
}

function release(scene:T.Scene) {
  const materials=new Set<T.Material>(), textures=new Set<T.Texture>();
  const buffers=new Set<T.BufferGeometry>();
  scene.traverse(node=>{
    if(node instanceof T.Mesh || node instanceof T.Line || node instanceof T.Points) {
      buffers.add(node.geometry);
      for(const m of Array.isArray(node.material)?node.material:[node.material])materials.add(m);
      if(node instanceof T.InstancedMesh)node.dispose();
      if(node instanceof T.SkinnedMesh)node.skeleton.dispose();
    }
  });
  for (const m of materials) {
    for(const value of Object.values(m))if(value instanceof T.Texture)textures.add(value);
    m.dispose();
  }
  buffers.forEach(g=>g.dispose());
  textures.forEach(t=>t.dispose());
  scene.clear();
}

/** One scene factory for both perspectives. All encounter choreography lives
 * here, after the fixed-step simulation, and cannot feed back into the score. */
export function createAmber(quality: Quality, road: boolean, arcade = false): World & { view(input:ViewState): number } {
  const scene=new T.Scene();
  scene.name=road?'Amber Valley • The Road Race':'Amber Valley • Above the Wachau';
  const paint=valleyPaint(quality);
  const atmosphere=lightValley(scene,paint);
  addBanks(scene,paint);
  addRanges(scene,paint);
  const water=addRiver(scene);
  woodland(scene,quality,paint);
  const track=addRoad(scene,quality,road,paint.canopy);
  const palette=villagePaint(quality), signs=signPaint(quality);
  const colour=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const fields=homesteads(scene,palette.material,signs,colour);
  const steam=shipping(scene,colour,road);
  shore(scene,quality,paint,palette.material);
  const cascade=road?undefined:falls(scene,quality,paint);
  const clouds=road?undefined:cloudBreak(scene);
  vineyards(scene,quality,paint,palette.material);
  meadow(scene,quality,paint,colour);
  verge(scene,quality,road,paint,signs,palette.material,colour);
  const abbey=addVillage(scene,quality,road,paint.canopy,palette);
  const castle=addFortress(scene,quality,road);
  const train=addRailway(scene,quality,road);
  const pack=addPeloton(scene,quality,road);
  const flyer=addAviation(scene,quality,road);
  const gates=addTargets(scene,quality,road,arcade);
  const ready=Promise.all([paint.ready,track.ready,abbey,castle,train.ready]).then(sets=>[...new Set(sets.flat())]);
  const pipeline=amberRenderer(scene,quality,road,water,paint.heath);
  scene.userData.amber=pipeline;
  let disposed=false;
  return { scene,ready,bike:road?pack.bike:flyer.bike,propeller:flyer.propeller,wheels:flyer.wheels,
    targets:gates.targets,targetObjects:gates.targetObjects,celebrate:gates.celebrate,
    resetTargets(){gates.resetTargets();flyer.reset();},
    update(){ /* The view uses the full, synchronized frame state below. */ },
    view({camera,flight,race,companion,dt,cadence,reduced,dynamic,qualified,postlude}) {
      const time=flight.elapsed+postlude, s=courseDistance(flight);
      const air=road?undefined:flyingView(flight,reduced,postlude,qualified);
      const visual=road?roadProjection(race,postlude):undefined;
      const frame=air??ridingView(visual!,dynamic&&!reduced,postlude);
      frameCamera(camera,frame);
      atmosphere(camera.position,frame.lift);
      const metres=visual?.distance??pelotonDistance(s);
      if(visual)pack.update(visual,dt,postlude?75:cadence,reduced);
      else pack.flyby(metres,time,reduced);
      flyer.pose(air,metres,time,dt,postlude?70:cadence,flight.thrust,reduced,companion);
      gates.update(s,time,dt,reduced,postlude);
      track(time,reduced);
      fields(time,reduced);
      steam(time,reduced);
      cascade?.(time,reduced);
      if(air)clouds?.(air,air.climbTime ?? postlude,qualified);
      const railTime=road ? 105+(lapDistance(visual!.distance)-2140)/10
        : 105+(s-PASS.rail)/20.7+4;
      train(railTime,reduced);
      return frame.veil;
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      pipeline.dispose();
      delete scene.userData.amber;
      release(scene);
    }
  };
}
