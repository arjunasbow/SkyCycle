import type * as THREE from 'three';
import type { Quality } from '../world';
import { Stone, vault, type Point } from './fortress-stone';
import { MAIN_BRIDGE, MILL_BRIDGE, roadAt } from './geography';

const bridges = [
  // The downstream opening frames the flight at −18. Broad central
  // voussoirs, a low springing and a clear 17.3 metres over the channel.
  { at: MILL_BRIDGE, openings: [32,34,68,34,32], piers: [5,4,5,5,4,5], crown: 17.3, spring: 4.65 },
  { at: MAIN_BRIDGE, openings: [28,32,36,44,36,32,28], piers: [5,4,4,5,5,4,4,5], crown: 11.6, spring: 2.85 },
];

function spur(m: Stone, x: number, u: number, width: number, level: number, side: number) {
  // Polygonal upstream cutwaters and shallower lee buttresses.
  const profile = (y: number, r: number): Point[] => [
    [x-r,y,u+side*7.9], [x+r,y,u+side*7.9],
    [x+r*.88,y,u+side*9.4], [x,y,u+side*(side>0?12.4:10.8)],
    [x-r*.88,y,u+side*9.4],
  ];
  const base = width*.55;
  m.prism(profile(-1.6,base),profile(.44,base),0x8b8776,.47);
  m.prism(profile(.44,base),profile(.68,base-.17),0xb2a28d,.85);
  m.prism(profile(.68,base-.17),profile(level,base-.25),0xc4b49d,.68);
  m.prism(profile(level,base-.16),profile(level+.19,base-.14),0xead6b2);
  const point: Point = [x,level+1.6,u+side*8.15], ring = profile(level+.19,base-.14);
  for (let j=0;j<ring.length;j++) m.face([point,ring[j],ring[(j+1)%ring.length]],0xa59783);
}

/** Historic crossings share the quarry and vault builder with the
 * railway. Face, soffit and pier toes meet at common spring lines. */
export function addBridges(scene: THREE.Scene, quality: Quality) {
  for (const {at, openings, piers, crown, spring} of bridges) {
    const {x:centre,y,z} = roadAt(at), u = -z;
    const length = openings.concat(piers).reduce((a,b)=>a+b,0);
    const left = centre-length*.5;
    const stone = new Stone();
    const top = y-.29, isMill = at === MILL_BRIDGE;
    const facade = isMill ? 0xc3b197 : 0xb9ae9b;
    let x = left;
    for (let i=0;i<piers.length;i++) {
      const w = piers[i], mid = x+w*.5;
      const interior = i>0 && i<openings.length;
      stone.block(mid,-2.9,u,w,top+2.9,16.3,facade,.56);
      if (interior) {
        for (const s of [-1,1]) {
          spur(stone,mid,u,w,spring + 1.65,s);
          stone.block(mid,spring+.11,u+s*8.15,w*.58,top-spring-.38,.5,0xcbbb9e);
          stone.block(mid,top-.58,u+s*8.15,w*.72,.38,.76,0xe2ccaa);
        }
      }
      x += w;
      if (i===openings.length) break;
      const span = openings[i], radius = span*.5;
      const central = i === (openings.length-1)/2;
      const rise = crown - spring - (central ? 0 : (1-span/40)*(isMill ? 8 : 5)+.57);
      vault(stone,x+radius,u,spring,radius,rise,16.3,top,central ? .72 : .96,facade,0xecdabe,central ? 39 : 25);
      x += span;
    }
    // A continuous cornice hides the underside of the crowned asphalt.
    stone.block(centre,top,u,length,.157,16.76,0xdeccaf,.8);
    for(const s of [-1,1]){
      const edge = u+s*7.98;
      stone.block(centre,y-.133,edge,length,.19,.91,0xafa694,.84);
      stone.block(centre,y+.057,edge,length,isMill ? .94 : .68,.68,0xc5b69d,.65);
      const coping = y+(isMill ? .997 : .737);
      stone.block(centre,coping,edge,length,.145,.818,0xe5d6be,.72,.74);
      let from = left;
      for(let j=0;j<piers.length;j++){
        const w = piers[j], mid = from+w*.5;
        const end = j===0 || j===piers.length-1;
        const h = end ? 1.49 : 1.13;
        stone.block(mid,y+.074,edge,1.48,h,1.01,0xdac6a5,.78);
        stone.block(mid,y+.074+h,edge,1.63,.18,1.15,0xf2e5c7);
        stone.block(mid,y+.254+h,edge,1.45,.15,.96,0xcabb9d,.97,.94,.55);
        from += w+(openings[j]??0);
      }
    }
    stone.mesh(scene,quality,isMill?'Mühlbrücke':'Steinbrücke');
  }
}
