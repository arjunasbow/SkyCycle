import * as T from 'three';
import type { Graphics } from '../graphics';
import type { Quality } from '../world';
import { ease } from './geography';
import { SUN } from './landscape';
import { webglWater } from './water';

type Renderer = Graphics['renderer'];
type Ranges = {min:number; max:number; ranges:{start:number;count:number}[]};
const reflectLayer = 3;

/**
 * Renderer-neutral setup. Draw a reduced, filtered reflection from the real
 * geometry. Reproject its last view matrix, so a moving camera never drags the
 * mirrored banks along with it. Static shadow texels stay fixed in world space.
 */
export function amberRenderer(scene:T.Scene,quality:Quality,road:boolean,river:T.Mesh,grain:T.Texture) {
  const size=quality==='high'?544:quality==='medium'?384:256;
  const target=new T.WebGLRenderTarget(size,Math.ceil(size*.57),{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  target.texture.name='Amber · soft reflection';
  const mirror={image:target.texture,matrix:new T.Matrix4(),ripple:grain};
  const reflected=new T.PerspectiveCamera();
  const sun=scene.children.find(o=>o instanceof T.DirectionalLight) as T.DirectionalLight;
  const focus=new T.Vector3(),last=new T.Vector3(Infinity,0,0),look=new T.Vector3(),eye=new T.Vector3();
  const right=new T.Vector3().crossVectors(SUN,new T.Vector3(0,1,0)).normalize();
  const up=new T.Vector3().crossVectors(SUN,right);
  const clipped:{node:T.Object3D;centre:T.Vector3;distance:number}[]=[];
  const terrain:{node:T.Mesh;tile:Ranges}[]=[];
  const frustum=new T.Frustum(), vp=new T.Matrix4();
  const radius=road?61:102;
  const shadow=quality!=='low';
  const pixels=quality==='high'?1536:1024;
  let wet: ReturnType<typeof webglWater> | ReturnType<typeof import('./water-gpu').webgpuWater> | undefined;
  let lastReflection=-1,disposed=false;
  scene.traverse(node=>{
    if(node.userData.amberRange) {
      const centre=new T.Vector3(),bounds=new T.Box3().setFromObject(node);
      const sphere=bounds.getBoundingSphere(new T.Sphere());
      if(node instanceof T.Mesh && !(node instanceof T.InstancedMesh)) {
        const g=node.geometry;
        if(!g.boundingSphere)g.computeBoundingSphere();
        sphere.copy(g.boundingSphere!).applyMatrix4(node.matrixWorld);
      }
      centre.copy(sphere.center);
      clipped.push({node,centre,distance:(sphere.radius+node.userData.amberRange)**2});
    }
    if(node.userData.amberTile && node instanceof T.Mesh)terrain.push({node,tile:node.userData.amberTile});
    if(node===river||node.userData.noReflection||node.userData.amberRange<580)return;
    if(node instanceof T.Light || (node instanceof T.Mesh && !(node instanceof T.SkinnedMesh) &&
        (node.parent===scene || node.userData.reflect))) node.layers.enable(reflectLayer);
  });
  const tileSize=radius*2/pixels;
  function adjustDensity(cam:T.Camera,mirrorPass=false) {
    if(!mirrorPass)for(const entry of clipped)entry.node.visible=entry.centre.distanceToSquared(cam.position)<entry.distance;
    const u=-cam.position.z;
    cam.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem);
    for(const {node,tile} of terrain){
      node.visible=frustum.intersectsBox(node.geometry.boundingBox!);
      if(!node.visible)continue;
      const distance=Math.max(0,tile.min-u,u-tile.max)+Math.abs(cam.position.y)*.31;
      const index=mirrorPass?(distance<306?1:distance<1080?2:3)
        :distance<(road?106:145)?0:distance<492?1:distance<1390?2:3;
      const range=tile.ranges[index];
      node.geometry.setDrawRange(range.start,range.count);
    }
  }
  function shadows(cam:T.Camera) {
    if(!shadow)return;
    cam.getWorldDirection(look);
    focus.copy(cam.position).addScaledVector(look,radius*.48);
    focus.y-=6;
    if(focus.distanceToSquared(last)<(radius*.19)**2)return;
    last.copy(focus);
    for(const axis of [right,up,SUN]){
      const scalar=focus.dot(axis);
      focus.addScaledVector(axis,Math.round(scalar/tileSize)*tileSize-scalar);
    }
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(SUN,277);
    sun.shadow.needsUpdate=true;
  }
  function reflect(renderer:Renderer,cam:T.PerspectiveCamera) {
    reflected.copy(cam);
    reflected.layers.set(reflectLayer);
    cam.updateMatrixWorld();
    eye.copy(cam.position);
    eye.y*=-1;
    cam.getWorldDirection(look);
    look.y*=-1;
    reflected.position.copy(eye);
    reflected.up.set(0,1,0).applyQuaternion(cam.quaternion);
    reflected.up.y*=-1;
    reflected.lookAt(look.add(eye));
    reflected.updateMatrixWorld();
    mirror.matrix.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
    const prev=renderer.getRenderTarget() as T.WebGLRenderTarget | null;
    const update=sun.shadow.needsUpdate;
    try {
      // Only a primary pass can refresh the static shadow map. Its
      // contents must never depend on the reduced reflection layer.
      sun.shadow.needsUpdate=false;
      adjustDensity(reflected,true);
      renderer.setRenderTarget(target);
      renderer.render(scene,reflected);
    } finally {
      sun.shadow.needsUpdate=update;
      renderer.setRenderTarget(prev);
    }
  }
  return {
    async prepare(renderer:Renderer,camera:T.PerspectiveCamera) {
      renderer.toneMappingExposure=1.0;
      renderer.shadowMap.enabled=shadow;
      renderer.shadowMap.type=T.PCFShadowMap;
      sun.castShadow=shadow;
      if(shadow) {
        const c=sun.shadow.camera;
        c.left=c.bottom=-radius; c.right=c.top=radius; c.near=1;c.far=565;
        c.updateProjectionMatrix();
        sun.shadow.mapSize.set(pixels,pixels);
        sun.shadow.bias=-.00016;sun.shadow.normalBias=.116;
        sun.shadow.autoUpdate=false;
      }
      wet='isWebGPURenderer' in renderer ? (await import('./water-gpu')).webgpuWater(mirror) : webglWater(mirror);
      (river.material as T.Material).dispose();
      river.material=wet.mat;
      adjustDensity(camera);shadows(camera);
      await renderer.compileAsync(scene,camera);
    },
    render(renderer:Renderer,camera:T.PerspectiveCamera,time:number,reduced:boolean) {
      if(disposed)return;
      shadows(camera);
      const reflective=1-ease(180,420,camera.position.y);
      if(reflective>0&&(time<lastReflection||time-lastReflection>=1/(quality==='high'?30:18))) {
        reflect(renderer,camera);
        lastReflection=time;
      }
      adjustDensity(camera);
      wet?.update(reduced?0:time,reflective);
      renderer.render(scene,camera);
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      sun.shadow.dispose();
      target.dispose();
    }
  };
}
export type AmberRenderer=ReturnType<typeof amberRenderer>;
