import { MeshBasicNodeMaterial } from 'three/webgpu';
import { attribute, cameraPosition, clamp, float, min, mix, positionWorld, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import type { Mirror } from './water';

/** Same projective lookup as WebGL. WebGPU's render-target origin is top left. */
export function webgpuWater(mirror: Mirror) {
  const mat=new MeshBasicNodeMaterial({fog:false});
  const time=uniform(0),gloss=uniform(1);
  const ray=cameraPosition.sub(positionWorld),d=ray.length();
  const f=float(1).sub(clamp(ray.y.div(d),0,1));
  const p=uniform(mirror.matrix).mul(vec4(positionWorld,1));
  const uv=p.xy.div(p.w).mul(vec2(.5,-.5)).add(.5);
  const fade=float(1).sub(smoothstep(220,930,d));
  const v=positionWorld.xz.mul(vec2(.031,.084));
  const r=texture(mirror.ripple,v.add(vec2(.0024,.009).mul(time))).rg
    .sub(texture(mirror.ripple,v.mul(.47).add(vec2(-.0038,.006).mul(time))).gb);
  const shift=r.mul(vec2(.026,.068)).mul(fade.add(.35));
  const sky=texture(mirror.image,clamp(uv.add(shift),.003,.997)).rgb;
  const edge=smoothstep(0,.06,min(min(uv.x,uv.y),min(float(1).sub(uv.x),float(1).sub(uv.y))));
  const glint=smoothstep(.11,.34,r.y).mul(fade);
  const base=attribute('color','vec3').add(vec3(.013,.029,.041));
  const col=mix(base,sky.mul(vec3(.72,.86,.91)),gloss.mul(edge).mul(f.mul(f).mul(.56).add(.15)));
  mat.colorNode=mix(col.add(vec3(.115,.108,.089).mul(glint.mul(glint))),vec3(.47,.67,.76),smoothstep(850,4750,d).mul(.69));
  return {mat,update(t:number,gain:number){time.value=t;gloss.value=gain;}};
}
