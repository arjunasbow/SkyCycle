import * as T from 'three';
import { bell, ease, ground, mix, noise, profile, region, river, roadGap, vineyard } from './geography';
import { Batch, type Paint } from './paint';

export const SUN = new T.Vector3(-.78,.62,.50).normalize();
export const HORIZON = 0xb7d4e4;

export function lightValley(scene: T.Scene, paint: Paint) {
  const hemi = new T.HemisphereLight(0xd3e7ff,0x939573,1.63);
  const sun = new T.DirectionalLight(0xffebce,2.25);
  sun.position.copy(SUN).multiplyScalar(260);
  const fog = new T.FogExp2(HORIZON,.00043);
  scene.fog = fog;
  scene.background = new T.Color(HORIZON);
  const dome = new T.Mesh(new T.SphereGeometry(10200,64,28,0,Math.PI*2,0,1.71),
    new T.MeshBasicMaterial({map:paint.sky,side:T.BackSide,depthWrite:false,fog:false,toneMapped:false}));
  dome.name='September sky';
  dome.frustumCulled=false;
  dome.renderOrder=80;
  scene.add(hemi,sun,sun.target,dome);
  return (eye: T.Vector3, lift: number) => {
    dome.position.copy(eye);
    const alpine = ease(2890,4720,-eye.z);
    fog.density = mix(mix(.00036,.00027,alpine),.000206,lift);
    fog.color.setHex(HORIZON).lerp(new T.Color(0xe4e1ce),lift*.32);
  };
}

// A ribbon grid follows the bank rather than putting the river on a coarse
// Cartesian grid. Where the road returns, tighten both axes to preserve camber.
const sections = [-8,0,2,4,7];
for(let i=10;i<=391;i+=3) sections.push(i);
for(let i=396;i<552;i+=6) sections.push(i);
for(let i=552;i<864;i+=13) sections.push(i);
for(let i=864;i<1572;i+=26) sections.push(i);
sections.push(1580,1650,1720,1810,1910,2050,2180,2340,2520,2760,3090,3430,3760,4280);
const rows = [-1850];
while(rows[rows.length-1]<8140) {
  const u = rows[rows.length-1];
  rows.push(u+(u < -800 || u>=6900 ? 34 : u<530 ? 10 : u<1680 ? 3 : u<2080 ? 5 : u<3230 ? 9 : u<4680 ? 7 : 14));
}
const n=sections.length;
const bankCache = rows.map(u=>river(u));
const width = rows.length*n;
let heights: Float32Array | undefined;
function survey() {
  if(heights) return heights;
  const data = new Float32Array(width*2);
  for(const side of [-1,1]) for(let i=0;i<rows.length;i++){
    const u=rows[i],bank=bankCache[i];
    for(let j=0;j<n;j++){
      const d=sections[j],x=bank.x+side*(bank.half+d);
      let h=ground(x,-u);
      const far=ease(860,2210,d);
      const ridge=270+420*noise(x*.0014,u*.0013)+130*noise(x*.008,u*.007);
      h+=far*(ridge+445*ease(2910,5550,u));
      data[(side<0?0:width)+i*n+j]=h;
    }
  }
  return heights=data;
}
function lower(table:number[],v:number) {
  let a=0,b=table.length-1;
  while (a+1<b) {
    const m=(a+b)>>1;
    if(v<table[m])b=m;else a=m;
  }
  return a;
}
/** Use the rendered triangles (even on a very steep bank) to plant each root. */
export function surface(x:number,z:number) {
  const u=-z, i=lower(rows,u), t=(u-rows[i])/(rows[i+1]-rows[i]);
  const a=bankCache[i],b=bankCache[i+1],dx=x-mix(a.x,b.x,t);
  const d=Math.abs(dx)-mix(a.half,b.half,t);
  if(d<sections[0])return -5;
  const j=lower(sections,d),s=(d-sections[j])/(sections[j+1]-sections[j]);
  const k=(dx<0?0:width)+i*n+j,H=survey();
  return s+t<=1 ? H[k]+(H[k+1]-H[k])*s+(H[k+n]-H[k])*t
    : H[k+n+1]+(H[k+n]-H[k+n+1])*(1-s)+(H[k+1]-H[k+n+1])*(1-t);
}

export function woodCover(x:number,u:number,h:number,bank:number) {
  const farm=region(x,u,-298,153,282,549,142);
  const upland = ease(24,128,h);
  const gorge = bell(u,3610,772,1590);
  const grove = region(x,u,-235,1104,89,222,106);
  const edge=.53*noise(x*.009,u*.01)+.18*noise(x*.021,u*.035)+.08*noise(x*.082,u*.075);
  return ease(-.43,.2,edge+.59*upland+grove+.36*gorge-.89*farm-.16)*ease(1,13,bank);
}
const grass = new T.Color(),shade = new T.Color();
function groundTint(x:number,u:number,h:number,d:number,grade:number) {
  const light=noise(x*.015,u*.013);
  const cultivated = u>655 && u<1710 && vineyard(x,u);
  const woods = cultivated ? 0 : woodCover(x,u,h,d);
  grass.setHex(cultivated ? 0xb4a152 : 0x98ac5b).lerp(shade.setHex(0xb9b96a),.35+.32*light);
  if(x<-55 && x>-556 && u<870 && u>-559 && h<52) {
    // Hedged plots turned slightly to the river. Paint them into the
    // relief so that no second ground surface can fight the road or woods.
    const belt=region(x,u,-274,180,156,571,84)*ease(4,36,d)*(1-ease(20,54,h));
    const px=x-.19*u+8*noise(x*.007,u*.008),pu=u+.16*x;
    const i=Math.floor(px/62),j=Math.floor((pu+i*31)/107);
    const pick=Math.abs(7*i+11*j+i*j)%7;
    const palette=[0xd4b664,0xba9e5d,0xcac37b,0x8d9f4a,0x809747,0xabb762,0xb18458];
    const furrows=.9+.1*Math.cos((pick%2?px:pu)*.455);
    grass.lerp(shade.setHex(palette[pick]).multiplyScalar(furrows),.85*belt);
    grass.lerp(shade.setHex(0x91ab5d),region(x,u,-320,-137,19,256,22));
    grass.lerp(shade.setHex(0xaff18b),.22*region(x,u,-320,-122,5,241,3));
  }
  grass.lerp(shade.setHex(0x415e36),woods);
  grass.lerp(shade.setHex(0x27483d),ease(135,650,h)*.82);
  const rock=ease(.65,1.43,grade)*ease(15,100,h);
  grass.lerp(shade.setHex(0x948975),rock*.92);
  grass.lerp(shade.setHex(0x9ca9a8),ease(720,1070,h));
  grass.lerp(shade.setHex(0xb6ab8e),1-ease(2,7+3.1*light,d));
  if (u>520 && u<1690 && Math.abs(x)<450) {
    const road=roadGap(x,-u);
    grass.lerp(shade.setHex(0xb5a782),1-ease(8,9.8,road));
  }
  return grass.multiplyScalar((1.03+.16*light+.16*noise(x*.048,u*.071))*(1-.18*ease(40,440,h)));
}

// Three levels share the same heights. Retain all boundary points on long
// sections, and stitch the decimated interior back to the full border.
function landscapeIndex(count:number,side:number,stride:number) {
  const result:number[]=[];
  const tri=(a:number,b:number,c:number)=>side>0?result.push(a,b,c):result.push(a,c,b);
  function stripe(i:number,jump:number) {
    const line=(r:number)=>{
      const vertices:number[]=[];
      const s=(r===0||r===count)?1:stride;
      for(let j=0;j<n-1;j+=s)vertices.push(j);
      vertices.push(n-1);
      return vertices;
    };
    const a=line(i),b=line(i+jump);
    let p=0,q=0;
    while(p<a.length-1||q<b.length-1){
      const k=i*n+a[p],l=(i+jump)*n+b[q];
      if(q===b.length-1||a[p+1]<=b[q+1])tri(k,i*n+a[++p],l);
      else tri(k,(i+jump)*n+b[++q],l);
    }
  }
  for(let i=0;i<count;i+=stride)stripe(i,Math.min(stride,count-i));
  return result;
}
export function addBanks(scene:T.Scene,paint:Paint) {
  const H=survey(),mat=new T.MeshLambertMaterial({vertexColors:true,map:paint.heath});
  for(const side of [-1,1]) {
    const offset=side<0?0:width;
    for(let start=0;start<rows.length-1;) {
      const end=Math.min(start+70,rows.length-1);
      const batch=new Batch();
      for(let i=start;i<=end;i++){
        const u=rows[i], bank=bankCache[i];
        for(let j=0;j<n;j++){
          const d=sections[j],x=bank.x+side*(bank.half+d);
          const k=offset+i*n+j,h=H[k];
          const slope=Math.abs(H[k+1]-h)/Math.max(1,sections[j+1]-d);
          const tint=groundTint(x,u,h,d,Number.isFinite(slope)?slope:1);
          batch.vertex(x,h,-u,tint,1,(x+h*.4)/65,(u+h*.68)/65);
        }
      }
      batch.index=landscapeIndex(end-start,side,1);
      const mesh=batch.mesh(scene,mat,'Riverside relief',false);
      mesh.receiveShadow=true;
      const base=mesh.geometry;
      // Frustum bounds of the outer ridges extend kilometres behind the
      // camera. Select density by upstream station, independent of those bounds.
      const ranges=[{start:0,count:batch.index.length}];
      for (const stride of [3,7]) {
        const idx=landscapeIndex(end-start,side,stride);
        ranges.push({start:batch.index.length,count:idx.length});
        batch.index.push(...idx);
      }
      base.setIndex(batch.index);
      base.setDrawRange(0,ranges[0].count);
      mesh.userData.amberTile={min:rows[start],max:rows[end],ranges};
      start=end;
    }
  }
}

// The three cirques have different geological profiles. Long benches of
// resistant stone stand above broken fans of scree. Snow sits in the hollows.
const crown = profile([
  [-5500,924],[-3880,950],[-3310,1430],[-3020,1020],[-2420,1340],[-2140,1270],
  [-1720,1450],[-1480,1000],[-1060,1160],[-918,1465],[-750,1535],[-648,1410],
  [-470,1390],[-327,1710],[-148,1680],[69,1160],[226,1180],[388,1450],
  [555,1425],[783,1715],[936,1740],[1120,1530],[1348,1230],[1567,1290],
  [1812,1740],[2032,1685],[2290,1200],[2830,1600],[3140,1010],[4230,1470],[5550,1045],
],1);
export function addRanges(scene:T.Scene,paint:Paint) {
  const mat = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:paint.heath});
  const distant = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:paint.heath,fog:false});
  const peaks=new T.Color(), cool=new T.Color();
  for(let id=0;id<7;id++){
    const b=new Batch(),main=id===0,near=id<3,side=id===1||id===3?-1:1;
    const steps=main?540:near?284:230,levels=main?27:near?16:10;
    for(let i=0;i<=steps;i++){
      const a=i/steps, s=(a-.5)*(main?9800:near?4850:13700);
      const top=(main?crown(s):near?1010+noise(s*.0019,id*82)*395:800+460*noise(s*.0011,id*22))+
        (noise(s*.011,49*id)*119+noise(s*.037,9+id)*47+noise(s*.17,21)*26);
      const toe=(main?6660:near?820:3220)+noise(s*.0013,id*71)*245;
      for(let k=0;k<=levels;k++){
        const t=k/levels;
        const cut=1-Math.pow(1-t,1.75);
        const fold=noise(s*.006+5*t,k*.133+56*id)*117+noise(s*.019,k*.177+19)*50+noise(s*.07,k*.25)*29;
        const y=top*t*(main?.62:near?.76:.84)+fold*.37-(1-t)*140;
        const width=main?1200:near?680:1300;
        const h=toe+cut*width+fold+53*Math.sin(16*t+s*.002)-88*ease(.62,.67,t);
        let x=s,u=h+385;
        if(id===1||id===2) { x=side*(h+155); u=s+6150+side*167; }
        if(id===3||id===4) { x=side*h; u=s+3250; }
        if(id===5) u=-h+655;
        if(id===6) u=h+5390;
        const snow = ease(590,890,y)*ease(10,-71,fold+Math.sin(t*21)*50+noise(s*.029,k*.43)*55);
        peaks.setHex(0x375850).lerp(cool.setHex(0x89857d),ease(290,870,y+fold*1.6));
        peaks.lerp(cool.setHex(0xd7d5c6),ease(520,1150,y)).lerp(cool.setHex(0xfffcf4),snow);
        if(!near)peaks.setHex(0x7794ad).lerp(cool.setHex(0xbed0db),.22+.24*t+fold*.0014);
        const vertex=b.vertex(x,y,-u,peaks,(.96+noise(s*.025,k*.43)*.13)*(1+snow*.55),s/260,(y+fold*.62)/156);
        if(i&&k){
          const l=levels+1;
          b.quad(vertex-l-1,vertex-1,vertex,vertex-l);
        }
      }
    }
    const mesh=b.mesh(scene,near ? mat : distant,main?'Dachstein cirque':'Limestone range',false,near);
    mesh.renderOrder=-2;
  }
}
