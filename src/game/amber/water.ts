import * as T from 'three';
import { ease, mix, noise, river } from './geography';
import { Batch } from './paint';

export function addRiver(scene: T.Scene) {
  const b = new Batch(), c = new T.Color(), a = new T.Color();
  // More samples in the shallows where colour responds to the bank profile.
  const columns = [-1.04,-1,-.971,-.939,-.88,-.71,-.46,-.1,.24,.53,.73,.87,.94,.974,1,1.04];
  for(let u=-1970;u<=8000;u+=10) {
    const {x,half}=river(u),lake=ease(4360,4670,u);
    for(let i=0;i<columns.length;i++){
      const fraction=columns[i],px=x+fraction*(half+4);
      const depth=(1-Math.abs(fraction))*half;
      const shallow=1-ease(0,mix(31,130,lake),depth+noise(px*.013,u*.014)*12);
      c.setHex(0x125256).lerp(a.setHex(0x0b526a),lake);
      c.lerp(a.setHex(lake>.4?0x57caba:0x729f8b),.73*shallow);
      const k=b.vertex(px,0,-u,c,.96+noise(px*.007,u*.009)*.19,px/135,u/105);
      if(u>-1970&&i) b.quad(k-columns.length-1,k-columns.length,k,k-1);
    }
  }
  const water=b.mesh(scene,new T.MeshBasicMaterial({vertexColors:true}),'Danube and Spiegelsee',false);
  water.renderOrder=3;
  return water;
}

export interface Mirror {
  image: T.Texture;
  matrix: T.Matrix4;
  ripple: T.Texture;
}
export function webglWater(mirror: Mirror) {
  const time={value:0}, gloss={value:1};
  const mat=new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{ time,gloss, reflected:{value:mirror.image}, grain:{value:mirror.ripple}, mirrorVP:{value:mirror.matrix} },
    vertexShader:`
      varying vec3 water, world;
      void main(){
        water=color;
        world=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform mat4 mirrorVP;
      uniform sampler2D reflected,grain;
      uniform float time,gloss;
      varying vec3 water,world;
      void main() {
        vec3 ray=cameraPosition-world;
        float d=length(ray),f=1.-clamp(ray.y/d,0.,1.);
        vec4 p=mirrorVP*vec4(world,1.);
        vec2 uv=p.xy/p.w*.5+.5;
        float distanceFade=1.-smoothstep(220.,930.,d);
        vec2 v=world.xz*vec2(.031,.084);
        vec2 r=texture2D(grain,v+time*vec2(.0024,.009)).rg
               -texture2D(grain,v*.47+time*vec2(-.0038,.006)).gb;
        vec2 delta=r*vec2(.026,.068)*(.35+distanceFade);
        vec3 sky=texture2D(reflected,clamp(uv+delta,.003,.997)).rgb;
        float edge=smoothstep(.0,.06,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        float glint=smoothstep(.11,.34,r.y)*distanceFade;
        float mist=smoothstep(850.,4750.,d);
        vec3 base=water+vec3(.013,.029,.041);
        vec3 col=mix(base,sky*vec3(.72,.86,.91),gloss*edge*(.15+.56*f*f));
        col+=vec3(.115,.108,.089)*glint*glint;
        col=mix(col,vec3(.47,.67,.76),mist*.69);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return {mat,update(t:number,gain:number){time.value=t;gloss.value=gain;}};
}
