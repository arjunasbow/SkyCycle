import * as T from 'three';

type Point = [x:number, y:number, d:number];
type Tile = [x:number,y:number,width:number,height:number];
const tau = Math.PI*2;
export const tiles = {
  offering:[0,0,1024,1024], drum:[1024,0,512,1024], open:[1536,0,512,320], bud:[1536,320,512,320],
  glyphs:[1536,640,512,384], wings:[0,1024,1024,256], titles:[0,1280,1024,128], frieze:[0,1408,1024,128],
  rock:[0,1536,512,512], slabs:[512,1536,512,512], sky:[1024,1024,512,512], face:[1536,1024,512,512],
  nemes:[1024,1536,256,512], collar:[1280,1536,256,512], needle:[1536,1536,256,512], name:[1792,1536,256,512],
  tint:[120,1580,95,65],
} satisfies Record<string,Tile>;

/** Model in metres, with positive d down the avenue. Each section shares one paint atlas. */
export class Masonry {
  private p:number[]=[];
  private c:number[]=[];
  private uv:number[]=[];
  private ix:number[]=[];
  private flutter:number[]=[];
  private tint=new T.Color();
  surface(tile:Tile, colour:number, cols:number, rows:number,
    point:(u:number,v:number)=>Point, baseLight=1, topLight=1, banner=false) {
    const [x,y,w,h]=tile;
    const inset=3;
    this.tint.setHex(colour);
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const u=j/cols,v=i/rows,[a,b,d]=point(u,v);
      this.p.push(a,b,-d);
      this.uv.push((x+inset+u*(w-2*inset))/2048,1-(y+inset+(1-v)*(h-2*inset))/2048);
      const light=baseLight+(topLight-baseLight)*v;
      this.c.push(this.tint.r*light,this.tint.g*light,this.tint.b*light);
      this.flutter.push(banner?u:0);
      if(i&&j){
        const k=this.p.length/3-1;
        this.ix.push(k-2-cols,k-1-cols,k,k-2-cols,k,k-1);
      }
    }
  }
  block(x:number,y:number,d:number,w:number,h:number,l:number, colour=0xffffff,
    tile=tiles.rock, topW=w, topL=l, shade=.75, side=tiles.rock){
    const hw=(v:number)=>.5*(w+(topW-w)*v), hl=(v:number)=>.5*(l+(topL-l)*v);
    for(const s of [-1,1]){
      this.surface(s===-1?tile:side,colour,1,1,(u,v)=>[x+s*(1-2*u)*hw(v),y+h*v,d+s*hl(v)],shade);
      this.surface(side,colour,1,1,(u,v)=>[x+s*hw(v),y+h*v,d+s*(2*u-1)*hl(v)],shade);
      this.surface(side,colour,1,1,(u,v)=>[x+(2*u-1)*hw((s+1)/2),y+h*(s+1)/2,d+s*(2*v-1)*hl((s+1)/2)],s<0?.65:1,s<0?.65:1);
    }
  }
  turn(x:number,y:number,d:number, profile:number[][], colour:number, tile=tiles.tint, n=14, repeats=1, shade=.76) {
    const h=profile.length-1;
    for(let j=0;j<repeats;j++){
      this.surface(tile,colour,n,h,(u,v)=>{
        const [height,r]=profile[Math.round(v*h)], t=(u+j)*tau/repeats-Math.PI/repeats;
        return [x+Math.sin(t)*r,y+height,d-Math.cos(t)*r];
      },shade);
    }
  }
  oval(x:number,y:number,d:number,rx:number,ry:number,rz:number,colour:number,n=10,m=6,angle=0){
    this.surface(tiles.tint,colour,n,m,(u,v)=>{
      const theta=(v-.5)*Math.PI, r=Math.cos(theta);
      const a=rx*r*Math.sin(u*tau),b=ry*Math.sin(theta);
      return [x+a*Math.cos(angle)-b*Math.sin(angle),y+a*Math.sin(angle)+b*Math.cos(angle),d-rz*r*Math.cos(u*tau)];
    },.45,1.1);
  }
  finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setAttribute('flutter',new T.Float32BufferAttribute(this.flutter,1));
    g.setIndex(this.ix);
    g.computeVertexNormals();
    return g;
  }
}

// A fixed sun means the projected footprints on the court can be painted once.
// This small, non-colour mask also includes soft contact shade around the plinths.
function courtLight(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=1024;
  const g=canvas.getContext('2d')!;
  g.scale(512/80,1024/192);g.translate(40,-168);
  g.fillStyle='white';g.fillRect(-40,168,80,192);
  function cast(x:number,d:number,w:number,l:number,h:number) {
    const u=x-w/2,v=d-l/2,a=h*.71;
    g.fillStyle='#777';
    g.beginPath();g.moveTo(u,v);g.lineTo(u,v+l);g.lineTo(u+w,v+l);
    g.lineTo(u+w+a,v+l-h);g.lineTo(u+w+a,v-h);g.lineTo(u+a,v-h);g.closePath();g.fill();
  }
  for(const s of [-1,1]){
    for(let d=187;d<=243;d+=8)cast(s*7,d,5.6,2.1,3.8);
    cast(s*18.6,270,26,10,26);
    cast(s*18.6,355,26,10,29);
    cast(s*12.8,251,2.2,2.2,28);
    cast(s*8.46,261,4.6,5.6,14);
    for(let d=282;d<350;d+=8)cast(s*15,d,2.9,3.2,13);
    cast(s*15,314,3.7,72,13);
  }
  cast(0,270,12,10,13);
  cast(0,355,12,10,16);
  function soft(x:number,d:number,w:number,l:number){
    g.save();g.translate(x,d);g.scale(w,l);
    const shadow=g.createRadialGradient(0,0,.2,0,0,1);
    shadow.addColorStop(0,'#000f');shadow.addColorStop(1,'#0000');
    g.fillStyle=shadow;g.fillRect(-1,-1,2,2);g.restore();
  }
  for(const s of [-1,1]){
    for(let d=187;d<=243;d+=8)soft(s*7,d,5.6,2.5);
    soft(s*12.8,251,4,4);soft(s*8.46,261,5,6);
    for(let d=282;d<350;d+=8)soft(s*15,d,4.7,5.2);
    for(const d of [270,355])soft(s*17,d,17,11);
  }
  const map=new T.CanvasTexture(canvas);map.flipY=false;
  return map;
}

export function paintStone(map:T.Texture|null){
  if(map){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4}
  const material=new T.ShaderMaterial({
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),pigment:{value:map},courtyard:{value:courtLight()},time:{value:0}},
    side:T.DoubleSide, vertexColors:true, fog:true,
    vertexShader:`
      #include <fog_pars_vertex>
      attribute float flutter;
      uniform float time;
      varying vec3 vPosition, vNormal, vTint;
      varying vec2 vUV;
      void main() {
        vec3 p=position;
        if(flutter>0.) {
          float wind=(p.x+p.z)*2.1-.4*p.y-time*2.35;
          p.z+=flutter*(.46*sin(wind)+.12*sin(2.2*wind+.9));
          p.y+=flutter*.14*cos(wind);
        }
        vec3 n=normal;
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz;
          n=mat3(instanceMatrix)*n;
        #endif
        vPosition=p;
        vNormal=n;
        vTint=color.rgb;
        vUV=uv;
        vec4 mvPosition=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform sampler2D pigment;
      uniform sampler2D courtyard;
      varying vec3 vPosition, vNormal, vTint;
      varying vec2 vUV;

      // Transform the sun's skewed path into a horizontal line through the clerestory.
      vec3 projectLight(vec3 p) {
        return vec3(p.x,p.y+1.79*(p.x+10.5),-p.z-.72*(p.x+10.5)-365.);
      }
      // Integral of the repeated grille pattern, four openings per ten-metre bay.
      float openings(float d) {
        float u=mod(d,40.);
        float t=clamp(u-2.,0.,6.);
        float other=clamp(u-22.,0.,6.);
        return 5.2*floor(d/40.)+floor(t/1.5)+clamp((mod(t,1.5)-.25),0.,1.)
          +.30*(floor(other/1.5)+clamp((mod(other,1.5)-.25),0.,1.));
      }
      // Box-filter the projected slits over the pixel's footprint. The
      // integral preserves their average brightness even several bays away.
      float floorLight(float z,float footprint) {
        float halfWidth=.14+.74*min(footprint,20.);
        float lo=clamp(z-halfWidth,0.,160.);
        float hi=clamp(z+halfWidth,0.,160.);
        return clamp((openings(hi)-openings(lo))/(2.*halfWidth),0.,1.);
      }
      float sunRay(vec3 b) {
        vec3 a=projectLight(cameraPosition), r=b-a;
        vec3 inv=1./(r+vec3(.00001));
        vec3 t0=(vec3(-10.5,14.7,0.)-a)*inv;
        vec3 t1=(vec3(10.,20.2,160.)-a)*inv;
        vec3 lo=min(t0,t1),hi=max(t0,t1);
        float start=max(0.,max(lo.x,max(lo.y,lo.z)));
        float end=min(1.,min(hi.x,min(hi.y,hi.z)));
        float path=max(0.,end-start);
        float cover=abs(openings(a.z+r.z*end)-openings(a.z+r.z*start));
        float density=cover/(abs(r.z)*path+.03);
        float travel=length(vPosition-cameraPosition);
        float opticalDepth=path*density*travel;
        // The beam dissolves into haze before its geometric boundary, even when
        // the eye happens to graze a window plane almost exactly edge-on.
        vec3 mid=a+r*(end+start)*.5;
        float scatter=smoothstep(14.7,15.95,mid.y)*(1.-smoothstep(18.9,20.2,mid.y));
        return (1.-exp(-.132*opticalDepth))*max(0.,.76-.05*mid.x)*scatter*exp(-travel*.014);
      }

      void main(){
        vec3 n=normalize(vNormal);
        if(!gl_FrontFacing)n=-n;
        vec3 p=vPosition;
        float d=-p.z;
        // The narrow inscriptions on the plinths sweep sideways fastest.
        // Leave the large paintings and the tops of the pylons in focus.
        float plinth=(1.-smoothstep(1.56,1.73,p.y))*(1.-smoothstep(264.,266.,d))
          *smoothstep(3.,4.,abs(p.x))*(1.-abs(n.y));
        float bias=.13+.33*abs(n.y)+plinth*(.48+.38*(1.-smoothstep(5.,16.,vFogDepth)));
        vec3 pigmentColour=texture2D(pigment,vUV,bias).rgb;
        // A second, differently scaled layer of the sandstone tile supplies grain
        // and masonry courses under the coloured plaster, even on stairs and shafts.
        vec2 wall=vec2(p.x+d,p.y)*vec2(.078,.082);
        vec2 paving=vec2(p.x,d)*.11;
        bool horizontal=abs(n.y)>.69;
        vec2 st=horizontal?paving:wall;
        vec2 sx=mix(dFdx(wall),dFdx(paving),float(horizontal));
        vec2 sy=mix(dFdy(wall),dFdy(paving),float(horizontal));
        float stoneFade=1.-smoothstep(28.,94.,length(cameraPosition-p));
        // Differentiate the unwrapped tile so a seam never samples the entire atlas.
        vec2 uvGrain=(vec2(4.,4.)+504.*fract(st))/2048.;
        float grain=textureGrad(pigment,uvGrain,sx*.25,sy*.25).r;
        vec2 span=(abs(sx)+abs(sy))*vec2(2.,4.);
        vec2 lines=abs(fract(vec2(st.x*2.+floor(st.y*4.)*.5,st.y*4.))-.5);
        vec2 joint=(1.-smoothstep(vec2(0.),.015+span,lines))*.015/(.015+span);
        float course=1.-.16*max(joint.x,joint.y);
        float unpainted=1.-.94*smoothstep(.0,.42,length(pigmentColour-.5));
        vec3 stone=mix(pigmentColour,vec3(.69,.46,.27),.054+.024*unpainted)*vTint;
        stone*=mix(1.,(.29+.94*grain)*course,stoneFade*.79);
        float h=smoothstep(350.,367.,d)*(1.-smoothstep(530.,542.,d));
        vec3 day=mix(vec3(.18,.105,.11),vec3(.5,.53,.74),.5+.5*n.y);
        float sun=max(0.,dot(n,vec3(-.46,.65,-.65)));
        day+=vec3(1.11,.79,.51)*sun;
        day*=.63+.37*smoothstep(.05,3.,p.y)+.34*max(0.,n.y);
        day+=vec3(.42,.241,.11)*max(0.,-n.x)*smoothstep(180.,220.,d);
        float gateway=min(abs(d-270.),abs(d-355.));
        day*=.46+.54*smoothstep(1.,8.,gateway);
        // The lower colonnade is in deep shade, with a warmer pool on the central axis.
        float colonnade=smoothstep(274.,281.,d)*(1.-smoothstep(346.,353.,d))*smoothstep(10.,19.,abs(p.x));
        day*=mix(vec3(1.),vec3(.34,.4,.5),colonnade);
        vec2 floorUV=vec2(p.x/80.+.5,(d-168.)/192.);
        vec2 dx=dFdx(floorUV),dy=dFdy(floorUV);
        if(p.y<.28 && d<360.) {
          float mask=textureGrad(courtyard,floorUV,dx,dy).r;
          day*=mix(vec3(.055,.078,.16),vec3(1.),mix(mask*mask,1.,smoothstep(.12,.28,p.y)));
        }
        vec3 rgb=stone*day;
        vec3 q=projectLight(p);
        vec2 footprint=fwidth(q.yz);
        if(h>0.){
          float windowLight=floorLight(q.z,footprint.y)*smoothstep(-10.65,-10.45,q.x);
          float blur=.21+min(2.,footprint.x*.68);
          windowLight*=smoothstep(14.74-blur,14.74+blur,q.y)*(1.-smoothstep(20.18-blur,20.18+blur,q.y));
          vec3 daylight=vec3(1.,.69,.33)*max(0.,dot(n,vec3(-.46,.82,.33)));
          float twilight=1.-.6*smoothstep(458.,525.,d);
          vec3 shade=mix(vec3(.054,.034,.052),vec3(.095,.12,.204),.5+.5*n.y);
          vec3 ambient=twilight*(shade+.089*daylight);
          ambient*=1.-.72*smoothstep(7.,23.,abs(p.x));
          if(p.y<.2){
            float ao=length(vec2(abs(p.x)-6.4,mod(d,10.)-5.));
            ambient*=.07+.93*smoothstep(1.7,4.85,ao);
          }
          vec3 burner=vec3(abs(p.x)-3.35,p.y-1.96,mod(d-383.+15.,30.)-15.);
          vec3 ember=vec3(1.,.41,.066)*1.18/(.44+dot(burner,burner));
          vec3 interior=stone*(ambient+daylight*windowLight*2.4+ember);
          interior+=vec3(.79,.52,.225)*sunRay(q)*twilight;
          rgb=mix(rgb,interior,h);
        }
        // Warm spill from the final door reaches back along the centre aisle.
        vec2 fromDoor=vec2(max(0.,abs(p.x)-2.5),max(0.,p.y-7.5));
        float spill=exp(-length(fromDoor)*.37)*smoothstep(502.,538.,d);
        rgb+=vec3(.44,.19,.04)*spill;
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  return material;
}
