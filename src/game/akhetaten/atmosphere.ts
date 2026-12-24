import * as T from 'three';
import type { Quality } from '../world';
const ease = T.MathUtils.smoothstep;

// A small, periodic noise pyramid supplies strata, stone and long thin clouds.
export function mineralNoise() {
  const size = 256;
  const bytes = new Uint8Array(size*size*4);
  let seed = 539;
  const field = Float32Array.from({length:size*size}, () => (seed = seed*16807%2147483647)/2147483647);
  const at = (x:number,y:number) => field[(x&255)+256*(y&255)];
  function blend(x:number,y:number,p:number) {
    const i=x-x%p, j=y-y%p;
    const a=ease(x-i,0,p), b=ease(y-j,0,p);
    return (at(i,j)*(1-a)+at(i+p,j)*a)*(1-b)+(at(i,j+p)*(1-a)+at(i+p,j+p)*a)*b;
  }
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const i=4*(x+y*size);
    bytes[i]=255*at(x,y);
    bytes[i+1]=255*(.46*blend(x,y,32)+.28*blend(x,y,16)+.14*blend(x,y,8)+.08*blend(x,y,4)+.04*at(x,y));
    bytes[i+2]=255*(.58*blend(x,y,8)+.25*blend(x,y,4)+.17*at(x,y));
    bytes[i+3]=255;
  }
  const map=new T.DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipMapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export function addAtmosphere(scene:T.Scene, noise:T.Texture) {
  const fog=scene.fog=new T.Fog(0xffc892,30,260);
  const sun=new T.DirectionalLight();
  const hemi=new T.HemisphereLight();
  const uniforms={
    sky:{value:new T.Color()}, horizon:{value:fog.color}, sun:{value:new T.Vector3()},
    clouds:{value:noise}, dawn:{value:0}, time:{value:0}, disc:{value:1}, dusk:{value:0},
  };
  const dome=new T.Mesh(new T.SphereGeometry(1300,40,20),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 vDir;
      void main(){
        vDir=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }`,
    fragmentShader:`
      varying vec3 vDir;
      uniform vec3 sky, horizon, sun;
      uniform float dawn, time, disc, dusk;
      uniform sampler2D clouds;
      void main(){
        vec3 d=normalize(vDir);
        float h=max(.0,d.y), dist=length(d-sun);
        vec3 col=mix(sky,horizon,exp(-(4.2+5.6*dusk)*h));
        col=mix(col,vec3(.035,.10,.26),smoothstep(.15,.89,h)*.53);
        vec2 uv=d.xz/(h+.075)*vec2(.07,.19)+vec2(time*.00029,0.);
        float v=texture2D(clouds,uv).g;
        float veil=texture2D(clouds,uv*2.9).g;
        float cirrus=smoothstep(.55,.82,v*.74+veil*.26)*smoothstep(.04,.31,h);
        col=mix(col,vec3(1.,.84,.68),cirrus*(.18+dawn*.32-dusk*.26));
        col+=disc*vec3(1.,.49,.18)*(.28*exp(-3.2*dist)+.58*exp(-12.*dist)+1.4*exp(-50.*dist));
        col+=disc*vec3(2.,1.4,.74)*(1.-smoothstep(.032,.035,dist));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)/255.;
      }`
  }));
  dome.frustumCulled=false;
  dome.renderOrder=10;
  scene.add(dome,sun,hemi);
  const tmp=new T.Color();
  const blend=(color:T.Color,a:number,b:number,t:number)=>color.setHex(a).lerp(tmp.setHex(b),t);
  return (time:number,reduced:boolean,lift:number)=>{
    const d=time*3;
    const morning=ease(d,0,208);
    const inside=ease(d,346,376)-ease(d,520,542);
    const amarna=ease(d,518,550);
    const sunset=ease(d,666,846);
    blend(fog.color,0xffc892,0xffe2b7,morning).lerp(tmp.setHex(0xa28066),inside);
    const portal=ease(d,447,517)*(1-ease(d,517,555));
    fog.color.lerp(tmp.setHex(0xffdfae),portal*.52);
    fog.color.lerp(tmp.setHex(0xf4cab0),amarna).lerp(tmp.setHex(0xf7a871),sunset*.77);
    fog.near=30-25*inside+12*amarna;
    fog.far=260-139*inside+83*amarna+335*lift+portal*19;
    blend(uniforms.sky.value,0x6991b1,0x317bae,morning).lerp(tmp.setHex(0x356991),amarna).lerp(tmp.setHex(0x282e5d),sunset);
    uniforms.dawn.value=1-morning+sunset;
    uniforms.dusk.value=sunset;
    uniforms.time.value=reduced?0:time;
    uniforms.disc.value=1-ease(d,320,357);
    const sunrise=ease(d,0,165);
    sun.position.set(-.51+.05*morning-.26*inside,.035+.615*sunrise+.055*(ease(d,8,47)-ease(d,50,160))-.07*inside,-1+.35*morning+.94*inside);
    uniforms.sun.value.copy(sun.position).normalize();
    blend(hemi.color,0xfff2eb,0x8ba2cd,inside).lerp(tmp.setHex(0xffdcc6),sunset);
    blend(hemi.groundColor,0xd6957e,0xae6753,inside).lerp(tmp.setHex(0xd28365),sunset);
    hemi.intensity=1.55-.9*inside;
    blend(sun.color,0xffce90,0xfff1d2,morning).lerp(tmp.setHex(0xffdc8c),inside).lerp(tmp.setHex(0xffbb60),sunset);
    sun.intensity=2.1+.5*morning-1.95*inside;
  };
}

// A single, layered limestone formation. Shared crest coordinates keep the
// benches continuous while an irregular talus apron hides the bottom edge.
export function addCliffs(scene:T.Scene, quality:Quality, noise:T.Texture) {
  const positions:number[]=[], indices:number[]=[], colours:number[]=[];
  const strata=[[0,-40,.69],[.19,-18,.76],[.29,-10,.85],[.37,-8,.73],[.42,-6,.84],[.46,-5,.9],
    [.47,-5.7,.64],[.58,-4,.79],[.61,-2,.9],[.62,-2.8,.74],[.85,-1,.88],[.94,1,.97],[1,2,1],[1.013,5,.93]];
  function range(count:number,path:(i:number)=>[number,number,number,number,number]) {
    const n=strata.length;
    for(let i=0;i<=count;i++) {
      const [x,d,h,nx,nd]=path(i/count);
      const rib=3.4*Math.sin(i*.68)+2.2*Math.sin(i*1.6)+1.8*Math.sin(i*3.47);
      for(let j=0;j<n;j++) {
        const [scale,off,c]=strata[j];
        const k=positions.length/3, a=off+rib*(.64+.47*scale)+.45*Math.sin(i*4+j*9);
        positions.push(x+nx*a,scale*h-4+1.6*Math.sin(i*.32+j/7),-d-nd*a);
        colours.push(c,c*(.69+scale*.12),c*(.5+scale*.2));
        if(i && j) indices.push(k-n-1,k-n,k,k-n-1,k,k-1);
      }
    }
  }
  const n=quality==='low'?165:276;
  const crest=(i:number)=>Math.sin(i*12)+.59*Math.sin(i*34)+.18*Math.sin(i*97)+.09*Math.sin(i*438);
  // Distant river bends in the north and south. Leave the alluvial plain open.
  for(const side of [-1,1]) range(Math.floor(n/3),i=>[side*(425+16*crest(i)),-120+1150*i,39+9*crest(i+.2),side,0]);
  // One long eastern limestone shelf, interrupted by the mouth of the royal wadi.
  range(n*2,i=>[(i-.5)*1980,1190+9*crest(i*2), (69+3.1*crest(i*4))* (.27+.73*ease(Math.abs(i-.5),.004,.039)),0,1]);
  // Shallow spurs and scree along the base of the escarpment.
  range(n,i=>[(i-.5)*1720,1144+17*crest(i*1.6), (19+7*crest(i*3)) * ease(Math.abs(i-.5),0,.06),0,1]);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const dusk={value:0};
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,
    uniforms:{dusk,clouds:{value:noise},horizon:{value:scene.fog!.color}},
    vertexShader:`
      varying vec3 p, col;
      varying float mist;
      void main(){
        p=position;
        vec3 eye=cameraPosition-p;
        vec3 n=dot(eye,normal)>0.?normal:-normal;
        float light=dot(n,normalize(vec3(-.72,.45,.36)));
        col=color*mix(vec3(.31,.28,.44),vec3(1.,.89,.71),.21+.79*light);
        mist=smoothstep(29.,640.,length(eye))*.72+.13;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p,col;
      varying float mist;
      uniform sampler2D clouds;
      uniform vec3 horizon;
      uniform float dusk;
      void main(){
        vec2 uv=vec2(p.x+p.z,p.y);
        vec3 g=texture2D(clouds,uv*vec2(.012,.002)).rgb;
        float layer=texture2D(clouds,uv*vec2(.001,.023)+g.g*.03).b;
        vec3 rock=col*(.54+.43*g.g+.22*g.r+.24*layer);
        vec3 cliff=mix(rock,horizon,mist);
        float strata=texture2D(clouds,vec2(uv.x*.004,uv.y*.1+g.g*.11)).b;
        cliff*=.84+.32*strata;
        cliff=mix(cliff,cliff*vec3(.35,.25,.46)+vec3(.051,.025,.054),dusk);
        gl_FragColor=vec4(cliff,1.);
        #include <colorspace_fragment>
      }`
  });
  const cliffs=new T.Mesh(geo,mat);
  scene.add(cliffs);
  return (d:number,lift:number)=>{
    dusk.value=ease(d,655,848)*(1-.59*lift);
    cliffs.visible=d<373||d>483;
  };
}
