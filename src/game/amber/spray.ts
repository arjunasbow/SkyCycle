import * as T from 'three';
import { ease, noise } from './geography';

function mistMap(w:number,h:number,pixel:(s:number,t:number)=>[number,number]) {
  const values=new Uint8Array(w*h*4);
  for(let i=0;i<w*h;i++) {
    const [white,alpha]=pixel(i%w/w,Math.floor(i/w)/h);
    values[i*4]=values[i*4+1]=values[i*4+2]=Math.min(255,255*white);
    values[i*4+3]=255*Math.max(0,Math.min(1,alpha));
  }
  const map=new T.DataTexture(values,w,h);
  map.needsUpdate=map.generateMipmaps=true;
  map.magFilter=T.LinearFilter; map.minFilter=T.LinearMipmapLinearFilter;
  return map;
}

/** Low-frequency light and vapour. The same soft edges are used by the
 * waterfall drift and the banks of sunlit cloud over the lake. */
export function vapour() {
  return mistMap(128,128,(s,t)=>{
    const x=(s-.5)*2,y=(t-.5)*2,r=Math.hypot(x,y);
    const puff=noise(x*3.5+3,y*3.5)*.49+noise(x*9,y*9)*.26+noise(x*22,y*22)*.145;
    return [.92+.08*puff, (1-ease(.09,.88,r-.18*puff))*(1-ease(.79,1,r))*(.81+.3*puff)];
  });
}

export function fallingWater() {
  const map=mistMap(256,256,(s,t)=>{
    const phase=t*Math.PI*2;
    const streak=(freq:number,repeat:number)=>noise(s*freq+.45*Math.sin(phase*repeat+s*23),
      Math.cos(phase)*repeat+3*s)+.64*noise(s*freq+Math.sin(phase)*repeat,Math.sin(phase)*repeat);
    const foam=.46*streak(14,1)+.26*streak(51,3)+.19*streak(95,5);
    return [.78+.32*foam, (.77+.43*foam)*ease(0,.15,s)*(1-ease(.83,1,s))];
  });
  map.wrapT=T.RepeatWrapping;
  return map;
}
