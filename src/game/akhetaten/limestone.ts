import * as T from 'three';
import atlas from './amarna.webp';
import type { Quality } from '../world';

// The matching coordinate system in scripts/amarna-atlas.html doubles as the UV plan.
type Tile=[x:number,y:number,w:number,h:number];
export const panel={
  royal:[0,0,2048,1024], akhenaten:[0,0,1024,1024], queen:[1024,0,1024,1024],
  petals:[0,1024,1024,512], stalks:[1024,1024,512,512], inlay:[1536,1024,512,512],
  names:[1024,1536,512,512], lotus:[1536,1536,512,512],
  edge:[1536,1550,512,52], necklace:[1550,1650,490,190],
} satisfies Record<string,Tile>;

// Project architectural footprints into a shared light map, including the
// smaller secondary shadows around table feet. Only generated when Egypt starts.
export function limestone(noise:T.Texture,quality:Quality) {
  const size=quality==='low'?512:1024;
  const canvas=typeof document==='undefined'?null:document.createElement('canvas');
  if(canvas) {canvas.width=size;canvas.height=size*2;}
  const g=canvas?.getContext('2d');
  if(g){
    g.fillStyle='white';g.fillRect(0,0,size,size*2);
    g.scale(size/208,size/208);g.translate(104,-534);
  }
  function shadow(x:number,d:number,w:number,l:number,h:number,contact=true){
    if(!g)return;
    const a=x-w/2,b=d-l/2,dx=h*.45,dz=-h*1.52;
    g.fillStyle='#777';
    g.beginPath();g.moveTo(a,b);g.lineTo(a,b+l);g.lineTo(a+w,b+l);
    g.lineTo(a+w+dx,b+l+dz);g.lineTo(a+w+dx,b+dz);
    g.lineTo(a+dx,b+dz);g.closePath();g.fill();
    if(contact){
      g.save();g.translate(x,d);g.scale(w*.86+.48,l*.86+.48);
      const shade=g.createRadialGradient(0,0,.24,0,0,1);
      shade.addColorStop(0,'#1c1c1c');shade.addColorStop(1,'#2220');
      g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
    }
  }
  const shade=canvas?new T.CanvasTexture(canvas):null;
  if(shade)shade.flipY=false;
  const pigment=canvas?new T.TextureLoader().load(atlas):null;
  if(pigment){pigment.colorSpace=T.SRGBColorSpace;pigment.anisotropy=quality==='high'?4:2;}
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),pigment:{value:pigment},mineral:{value:noise},
    shade:{value:shade},time:{value:0}, evening:{value:0}, energy:{value:0},glory:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,fog:true,side:T.DoubleSide,vertexColors:true,
    vertexShader:`
      #include <fog_pars_vertex>
      uniform float time;
      attribute float flutter;
      varying vec3 p,N,colour;
      varying vec2 st;
      void main(){
        vec4 v=vec4(position,1.);
        vec3 n=normal;
        #ifdef USE_INSTANCING
          v=instanceMatrix*v;
          n=mat3(instanceMatrix)*normal;
        #endif
        p=(modelMatrix*v).xyz;
        N=mat3(modelMatrix)*n;
        if(flutter>0.){
          float a=p.x*2.7+p.y*.63+time*1.9;
          p.z+=flutter*(.41*sin(a)+.11*sin(a*2.7));
          p.y+=flutter*(.16*cos(a)-.22);
        }
        st=uv;colour=color.rgb;
        vec4 mvPosition=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform sampler2D pigment, mineral, shade;
      uniform float evening, energy, glory;
      varying vec3 p,N,colour;
      varying vec2 st;
      void main(){
        vec3 n=normalize(N);
        if(!gl_FrontFacing)n=-n;
        float d=-p.z;
        vec3 rock=texture2D(pigment,st).rgb*colour;
        vec2 uv=vec2(p.x+.7*p.z,p.y+.19*p.z);
        vec3 dust=texture2D(mineral,uv*.165).rgb;
        float grain=dot(dust-.5,vec3(.16,.18,.09));
        rock*=1.+grain;
        vec3 ambient=mix(vec3(.36,.20,.14),vec3(.55,.53,.65),.5+.5*n.y);
        vec3 direct=mix(vec3(1.,.84,.63),vec3(1.43,.68,.26),evening);
        float diffuse=max(0.,dot(n,normalize(vec3(-.45,1.,-1.52))));
        vec3 lit=ambient+direct*diffuse;
        if(p.y<.24 && d>530.){
          vec2 lightUV=vec2(p.x+104.,d-534.)/vec2(208.,416.);
          float visibility=texture2D(shade,clamp(lightUV,.003,.997)).r;
          visibility=mix(visibility,1.,smoothstep(.46,.51,max(abs(lightUV.x-.5),abs(lightUV.y-.5))));
          lit*=mix(vec3(.11,.135,.205),vec3(1.),visibility*visibility);
          if(d<714.){
            vec3 sand=texture2D(mineral,p.xz*.023).rgb;
            float road=1.-smoothstep(3.,4.9,abs(p.x)+sand.g*1.12-.46);
            rock*=.65+.54*sand.g+.23*road;
            rock*=1.-.086*(1.-smoothstep(.09,.26,abs(abs(p.x)-1.44+(.5-sand.g)*.42)));
          }
          // The sun draws a narrow ribbon of reflected light on polished slabs.
          float path=exp(-abs(p.x)*.22)*smoothstep(716.,810.,d);
          lit+=vec3(1.,.5,.18)*path*visibility*(.48+energy*.18+glory*.95);
        }
        vec3 rgb=rock*lit;
        float aureole=glory*exp(-abs(p.x)*.064)*smoothstep(842.,911.,d);
        rgb+=vec3(1.,.46,.125)*aureole*.48;
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  return {material,uniforms,shadow};
}

