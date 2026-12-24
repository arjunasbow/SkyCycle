import * as THREE from 'three';
import type { Quality } from '../world';
import { CIRCUIT, HALF_ROAD, noise, roadAt } from './geography';
import { OFFICIAL_LINE } from './course';
import { RoadArt } from './road-art';
import { addBridges } from './road-bridges';
import { addFestival, eventPaint } from './festival';
import { addSpectators } from './festival-fans';
import surfaceUrl from './road-asphalt.webp';

function asphalt(quality: Quality) {
  const material = new THREE.MeshLambertMaterial({ vertexColors:true });
  let ready = Promise.resolve<THREE.Texture[]>([]);
  if (typeof document !== 'undefined') {
    const loader = new THREE.TextureLoader();
    ready = new Promise((resolve,reject) => {
      const map = loader.load(surfaceUrl, () => resolve([map]), undefined, reject);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = quality==='high' ? 8 : quality==='medium' ? 4 : 2;
      map.name = 'Wachau • road and granite gutters';
      material.map = map;
    });
  } else material.color.setHex(0x696d70);
  return { material, ready };
}

/** The paint, drainage slots, repairs and iron covers are in the mipmapped
 * road itself. No decals hovering over the surface or centre line geometry. */
function pavement(scene: THREE.Scene, quality: Quality, road: boolean, material: THREE.Material) {
  const tarmac = new RoadArt(), trim = new RoadArt();
  const across = road && quality !== 'low' ? 8 : 6;
  const interval = road ? 2.2 : 3.2;
  const start = -130, end = 134, tileCount = Math.round(CIRCUIT / 61);
  const marker = 1.52;
  function ribbon(from:number,to:number,town:boolean) {
    const steps = Math.ceil((to-from)/interval);
    for(let i=0;i<=steps;i++){
      const d = from+(to-from)*i/steps;
      const p = roadAt(d);
      const c = Math.cos(p.heading), s = Math.sin(p.heading);
      for(let j=0;j<=across;j++) {
        const f=j/across, lane=(f*2-1)*HALF_ROAD;
        const x=p.x+c*lane, z=p.z+s*lane;
        const brightness = .99 + .057*noise(x*.15,z*.15) + .066*noise(x*.026,z*.026);
        const u=(town?.5:0)+(4+504*f)/1024;
        const k=tarmac.vertex(x,p.y-.08*(2*f-1)**2,z,0xffffff,u,d/CIRCUIT*tileCount,brightness);
        if (j&&i) tarmac.quad(k-across-2,k-across-1,k,k-1);
      }
    }
  }
  ribbon(start,OFFICIAL_LINE-marker*.5,true);
  ribbon(OFFICIAL_LINE+marker*.5,end,true);
  ribbon(end,start+CIRCUIT,false);

  // The permanent line replaces its own patch of tarmac. The flagstones
  // are flush even at the crest and need no depth offsets.
  for(let i=0;i<3;i++) for(let j=0;j<30;j++) {
    const a=OFFICIAL_LINE+(i/3-.5)*marker, b=a+marker/3;
    const l=HALF_ROAD*(j/15-1), r=l+HALF_ROAD/15;
    const colour = (i+j)%2 ? 0x303d43 : 0xe7dfc9;
    for(const [d,offset] of [[a,l],[a,r],[b,r],[b,l]]){
      const p=roadAt(d,offset);
      trim.vertex(p.x,p.y,p.z,colour);
    }
    const k=trim.count;
    trim.quad(k-4,k-3,k-2,k-1);
  }
  // Slim gravel shoulders disappear into the graded embankment.
  const sides=[-1,1];
  const steps=Math.ceil(CIRCUIT/(interval*1.35));
  for (const side of sides) for(let j=0;j<=steps;j++) {
    const d=start+j/steps*CIRCUIT, p=roadAt(d,side*HALF_ROAD);
    const distance = .29+.12*noise(d*.13,side);
    const k=trim.vertex(p.x,p.y,p.z,0x918678);
    trim.vertex(p.x+side*Math.cos(p.heading)*distance,p.y-.36,p.z+side*Math.sin(p.heading)*distance,0xb6a27d);
    if(j&&side>0)trim.quad(k-2,k-1,k+1,k);
    if(j&&side<0)trim.quad(k-1,k-2,k,k+1);
  }
  for(const s of sides) {
    trim.box(150+s*7.58,6.865,-1018,.23,.30,264,0xbeb39f);
  }
  const verge=trim.add(scene,new THREE.MeshLambertMaterial({vertexColors:true}),'Marienfels • timing line and shoulders');
  verge.castShadow = false;
  const roadMesh=tarmac.add(scene,material,'Wachau • crowned asphalt');
  roadMesh.castShadow = false;
}

export function addRoad(scene: THREE.Scene, quality: Quality, road: boolean, canopy?: THREE.Texture) {
  const { material, ready: surface } = asphalt(quality);
  const paint = eventPaint();
  pavement(scene,quality,road,material);
  addBridges(scene,quality);
  addFestival(scene,paint);
  const ready = Promise.all([surface,paint.ready]).then(parts=>parts.flat());
  const update = addSpectators(scene,quality,road,paint.colour);
  return Object.assign(update,{ready});
}
