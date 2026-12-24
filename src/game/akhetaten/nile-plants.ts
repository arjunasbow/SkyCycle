import * as T from 'three';
import type { Quality } from '../world';
import { Surface, random, tau, paint, shade, shadows, type Point, type Random } from './nile-geometry';

type Palm = [x: number,d: number,height: number];

/** A single small sheet of original silhouettes, painted once per world.
 * The left panel is a single pennate date frond. The right edge is a low
 * detail version of a whole tree, only used beyond the river. */
function botanicAtlas() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width=1024; canvas.height=512;
  const ctx=canvas.getContext('2d')!;
  const rand = random(2942);
  ctx.translate(0,512); ctx.scale(1,-1);
  function blade(x:number,y:number,tipX:number,tipY:number,width:number,arc:number,colour:string) {
    ctx.fillStyle=colour;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.quadraticCurveTo((x+tipX)*.5-width+arc,(y+tipY)*.5+width,tipX,tipY);
    ctx.quadraticCurveTo((x+tipX)*.5+width+arc,(y+tipY)*.5-width,x,y);
    ctx.fill();
  }
  for(const s of [-1,1]) for(let i=0;i<71;i++) {
    const y=25+i*5.9;
    const spread = Math.pow(Math.sin(Math.PI*(i+4)/81),.6);
    const x=128+s*(85+rand()*32)*spread;
    const tip=y+37+rand()*33+i*.17;
    blade(128,y,x,tip,4+rand()*3,-s*(10+rand()*13),rand()>.45?'#cad699':'#acba97');
    blade(128,y,x,tip-1,2.1,-s*16,'#e1e9b9');
  }
  blade(127,0,128,510,9,0,'#ffec9e');

  // Cyperus papyrus umbel, reed clump, and harvest heads.
  for(let i=0;i<130;i++) {
    const a=rand()*Math.PI, x=385+Math.cos(a)*(42+rand()*79), y=302+Math.sin(a)*(67+rand()*129)-rand()*20;
    ctx.beginPath(); ctx.strokeStyle=rand()<.52?'#a2b17b':'#e5e3a2'; ctx.lineWidth=1+rand()*3;
    ctx.moveTo(385,287); ctx.quadraticCurveTo(385+(x-385)*.67,y+rand()*45,x,y); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x,y,1.8,3,a,0,tau); ctx.fillStyle='#ffcb74'; ctx.fill();
  }
  for(let i=0;i<57;i++) {
    const x=rand()*224+273;
    blade(355+rand()*60,1,x,76+rand()*168,4+rand()*9,12+rand()*26,rand()>.6?'#e4edbe':'#9da977');
  }
  for(let i=0;i<75;i++) {
    const x=rand()*212+529, y=225+rand()*213, bent=x+rand()*25-4;
    blade(x,2,bent,y,5,rand()*17,rand()>.7?'#d7c693':'#98945b');
    blade(bent,y-15,bent-11,y+37,8,1,rand()>.34?'#ffe9be':'#d7ca86');
    for(let j=0;j<3;j++) blade(bent,y+5,bent-9-j*3,y+59,1.7,-2,'#ffeca2');
  }
  // Opposite shore. Different rotations and scales break the skyline.
  ctx.fillStyle='#705344'; ctx.beginPath();
  ctx.moveTo(881,0);ctx.lineTo(899,0);ctx.lineTo(906,358);ctx.lineTo(893,358);ctx.fill();
  for(let i=0;i<21;i++) {
    const a=i/20*Math.PI*1.17-.26;
    const x=900+Math.cos(a)*(68+rand()*47), y=335+Math.sin(a)*(86+rand()*77);
    for(let j=0;j<8;j++) {
      const t=rand();
      const p=900+(x-900)*t, q=360+(y-360)*t+54*t*(1-t)*4;
      blade(p,q,p+Math.cos(a)*21,q-29-rand()*19,5,0,'#4b684d');
    }
    ctx.lineWidth=rand()*4+4; ctx.strokeStyle=rand()>.37?'#476348':'#697946';
    ctx.beginPath();ctx.moveTo(900,360);ctx.quadraticCurveTo(900+(x-900)*.5,(360+y)*.5+110,x,y);ctx.stroke();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

const groves = new WeakMap<T.Scene, ReturnType<typeof makeMaterials>>();
function makeMaterials() {
  const time = { value:0 }, sunrise = { value:0 };
  const surface = { value:null as T.Texture | null };
  // Filter coverage on every detail level. A binary cutout made subpixel
  // leaflets blink as they crossed the pixel grid on non-MSAA displays.
  const leaves = new T.MeshBasicMaterial({
    vertexColors:true, map:botanicAtlas(), side:T.DoubleSide, alphaTest:.025,
    transparent:true, depthWrite:false, forceSinglePass:true
  });
  leaves.onBeforeCompile = shader => {
    shader.uniforms.leafTime = time;
    shader.uniforms.sunrise = sunrise;
    shader.fragmentShader = 'uniform float sunrise;\n'+shader.fragmentShader;
    shader.vertexShader = 'uniform float leafTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      float lift = clamp(position.y * .54,0.,1.);
      float breeze = sin(leafTime * 1.77 + position.z*.49 + position.x*.37)
                   + .34*cos(leafTime*2.52 + position.x*1.37);
      transformed.x += lift * breeze * (uv.x < .25 ? .092*uv.y : .05);
      transformed.z += lift * breeze * .018;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      // A slight mip bias on the finely divided date fronds limits sparkle.
      diffuseColor *= texture2D(map, vMapUv, vMapUv.x < .25 ? .45 : .0);
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 c=diffuseColor.rgb/max(.79,diffuseColor.a);
      float sun=smoothstep(.04,.44,c.g);
      c *= mix(vec3(.50,.62,.86),vec3(.93,.94,.98),sunrise);
      c += vec3(.19,.084,.013)*sun;
      diffuseColor.rgb=c;
      diffuseColor.a=smoothstep(.04,.77,diffuseColor.a);`);
  };
  const bark=paint();
  bark.onBeforeCompile=shader=>{
    shader.uniforms.silt=surface;
    shader.uniforms.sunrise=sunrise;
    shader.vertexShader='varying vec3 location; varying float trunk;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlocation=position; trunk=uv.x;');
    shader.fragmentShader='varying vec3 location; varying float trunk; uniform sampler2D silt; uniform float sunrise;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=vec2(location.x+location.z,location.y);
        vec4 grit=texture2D(silt,p*.72);
        vec3 c=diffuseColor.rgb;
        c *= .72 + .26*grit.r + .22*grit.g + .13*grit.a;
        if(trunk>.5) {
          float diamond = cos(33.*p.y+grit.a*1.1) + .58*cos(37.*p.x);
          float coverage = smoothstep(.022,.095,length(fwidth(p)));
          float seam = mix(smoothstep(.49,1.08,diamond),.26,coverage);
          c *= (.63 + .71*seam + .42*grit.r);
        }
        diffuseColor.rgb=c*mix(vec3(.63,.61,.77),vec3(.91,.93,.97),sunrise);`);
  };
  return { leaves, bark, ao:shadows(), time, sunrise, surface };
}
export function foliage(scene:T.Scene) {
  let m=groves.get(scene);
  if (!m) { m=makeMaterials(); groves.set(scene,m); }
  return m;
}

/** One upright cutout from the botanic atlas. */
export function spray(s: Surface, x: number,y: number,d: number,w: number,h: number,
  angle: number, colour: number, tile: 'reeds'|'crop'|'palm'|'papyrus') {
  const u = tile==='palm' ? .75 : tile==='crop' ? .5 : .25;
  const v = tile==='papyrus' ? .5 : 0;
  const top = tile==='reeds' ? .49 : 1;
  const a=w*.5*Math.cos(angle), b=w*.5*Math.sin(angle);
  const dark = tile==='papyrus' ? .54 : .21;
  s.quad(s.vertex([x-a,y,d-b],colour,dark,u+.002,v),
    s.vertex([x+a,y,d+b],colour,dark,u+.248,v),
    s.vertex([x+a,y+h,d+b],colour,1.13,u+.248,top),
    s.vertex([x-a,y+h,d-b],colour,1.36,u+.002,top));
}

function palm(trunk:Surface,leaves:Surface,shadows:Surface,rand:Random,
  [x,d,h]:Palm,low:boolean) {
  const tilt = rand()*.18-.09, drift = rand()*.12-.06;
  const root=.11+.015*h, n=low?6:8, rings=low ? 6 : 14;
  for(let i=0;i<=rings;i++) {
    const f=i/rings, y=h*f;
    const radius = root*(1-.41*f+(i===0?.37:0)+(i%2?.1:0)+(i===rings?.45:0));
    for(let j=0;j<n;j++) {
      const a = j*tau/n + (i%2)*.24;
      const c=Math.cos(a), b=Math.sin(a);
      const p=trunk.vertex([x+y*tilt+c*radius,y-.055,d+y*drift+b*radius],
        i%2 ? 0x7d5233 : 0x694730, .48+Math.max(0,-c*.6+b*.75),1);
      if(i) {
        const q=j===n-1 ? p-(n-1) : p+1;
        trunk.quad(p,q,q-n,p-n);
      }
    }
  }
  const cx=x+h*tilt, cd=d+h*drift;
  const count = low ? 12 : 19;
  const subdivisions = low ? 3 : 5;
  for(let i=0;i<count;i++) {
    const a=i*2.4+rand()*.28, c=Math.cos(a), b=Math.sin(a), f=i/count;
    const length=(2.1+h*.17)*(.87+rand()*.28);
    const reach=length*(1.07-.7*f**5);
    const width=length*(.15+.05*rand());
    const colour=f<.15 ? 0x939448 : f<.53 ? 0x5e803f : 0x94a947;
    const rim=.66+Math.max(0,-c*.53+b*.82)*.36+rand()*.38;
    for(let k=0;k<=subdivisions;k++) {
      const t=k/subdivisions;
      const y=h+length*((.24+f*1.23)*t-1.09*t*t);
      const mx=cx+c*reach*t, md=cd+b*reach*t;
      for(let j=-1;j<=1;j++) {
        const dx=j*width, dy=Math.abs(j)*width*(.18+t*.33);
        const point:Point=[mx-dx*b,y-dy,md+dx*c];
        const shade=(.48+.85*t)*rim*(j===0?1.12:j===1?.93:.79);
        const p=leaves.vertex(point,colour,shade,.125+j*.123,t);
        if(k && j>-1) leaves.quad(p,p-1,p-4,p-3);
      }
    }
  }
  if(!low) for(let j=0;j<4;j++) {
    const a=j*1.67;
    const mx=cx+Math.cos(a)*.38, md=cd+Math.sin(a)*.38;
    trunk.lathe(mx,h-.95,md,[[0,.01],[.3,.16],[.59,.12],[.92,.025]],0xb16820,5);
  }
  shade(shadows,x,d,1.3,1,.131,1.3);
  shade(shadows,x+h*.34,d-h*.59,h*.79,.39,.125,.68,-1.05);
  shade(shadows,x+h*.67,d-h*1.17,4.4,3.8,.127,.64);
  for(let j=0;j<7;j++) {
    const a=j*.91;
    shade(shadows,x+h*.67+1.6*Math.cos(a),d-h*1.17+1.6*Math.sin(a),2.2,.51,.128,.39,a);
  }
}

export function addPalms(scene:T.Scene, trees:Palm[], quality:Quality, parent:T.Object3D=scene) {
  const m=foliage(scene), trunks=new Surface(), leaves=new Surface(), ao=new Surface();
  const rand=random(1343+trees.length);
  for(const tree of trees) palm(trunks,leaves,ao,rand,tree,quality==='low');
  const grove=new T.Group();
  parent.add(grove);
  trunks.mesh(grove,m.bark);
  leaves.mesh(grove,m.leaves);
  ao.mesh(grove,m.ao);
  return grove;
}
