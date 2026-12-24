import * as THREE from 'three';
import { roadAt } from './geography';
import { OFFICIAL_LINE } from './course';
import { RoadArt, type Point } from './road-art';

const rectangles = {
  title:[8,8,1008,128], crest:[8,148,220,220], sky:[240,148,508,120], marienfels:[240,284,508,120],
  town:[8,420,488,130], mill:[512,420,504,130], bridge:[8,562,488,126], wachau:[512,562,504,126],
  right:[8,704,240,240], left:[264,704,240,240], bend:[520,704,240,240], limit:[776,704,240,240],
  austria:[8,958,1008,58],
};
export type Print = keyof typeof rectangles;

export function eventPaint() {
  const signs = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const colour = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  let ready = Promise.resolve<THREE.Texture[]>([]);
  if (typeof document !== 'undefined') {
    ready = new Promise((resolve,reject) => {
      const url = new URL('./road-event.webp',import.meta.url);
      const map = new THREE.TextureLoader().load(url.href,() => resolve([map]),undefined,reject);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      map.name = 'Marienfels • race cloth and waymarks';
      signs.map = map;
    });
  }
  return { signs, colour, ready };
}
export type EventPaint = ReturnType<typeof eventPaint>;

export function print(board:RoadArt, tile:Print, x:number,y:number,z:number,w:number,h:number, yaw=0) {
  const [u,v,width,height] = rectangles[tile];
  const count = tile==='limit' || tile==='crest' ? 32 : 4;
  const polygon: number[][] = tile==='bend' ? [[0,0],[1,0],[.5,1]]
    : count===4 ? [[0,0],[1,0],[1,1],[0,1]]
    : Array.from({length:count},(_,i)=>[.5+.493*Math.cos(i*2*Math.PI/count),.5+.493*Math.sin(i*2*Math.PI/count)]);
  const first = board.count;
  for(const [a,b] of polygon) {
    const k=board.vertex(x+w*(a-.5)*Math.cos(yaw),y+(b-.5)*h,z-w*(a-.5)*Math.sin(yaw),
      0xffffff,(u+a*width)/1024,1-(v+(1-b)*height)/1024);
    if(k>first+1) board.tri(first,k-1,k);
  }
}

const yellow=0xe6b04f, dark=0x143745, wood=0x864d31, blue=0x17616e, red=0xc0332c, white=0xfff0cf;
const colours = [red,white,red,yellow,blue,white,blue,yellow];
function string(art:RoadArt, a:Point, b:Point, count:number, dip:number) {
  const at=(t:number):Point=>[
    a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-dip*4*t*(1-t),a[2]+(b[2]-a[2])*t
  ];
  for(let j=0;j<count;j++){
    const p=at(j/count), q=at((j+1)/count);
    art.tube(p,q,.021,0x765844,.021,4);
    const v=at((j+.5)/count);
    const k=art.vertex(...at((j+.11)/count),colours[j%colours.length]);
    art.vertex(...at((j+.89)/count),colours[j%colours.length]);
    art.vertex(v[0]+.08+.07*Math.sin(j*2.35),v[1]-.65+.1*Math.sin(j*5),v[2]+.08,colours[j%colours.length]);
    art.tri(k,k+1,k+2);
  }
}

function arch(art:RoadArt, signs:RoadArt) {
  for (const side of [-1,1]) {
    const x=side*7.95;
    art.box(x,.26,0,1.31,1,1.92,dark);
    art.box(x,.75,0,1.14,.11,1.69,yellow);
    art.box(x,3.8,0,.92,6.35,.97,blue);
    art.box(x,1.58,0,.95,.18,1.025,white);
    art.box(x,1.82,0,.95,.14,1.025,yellow);
    art.box(x,4.96,0,1.16,.19,1.2,yellow);
    art.box(x,6.96,0,1.18,.2,1.15,dark);
    art.ball(x,7.23,0,.205,.226,.205,yellow);
    for(const z of [-.42,.42]){
      art.tube([x,3.57,z],[x-side*1.94,5.51,z],.107,dark);
      art.tube([x,4.21,z],[x-side*1.38,5.56,z],.058,yellow);
      art.tube([x-side*.43,.72,z],[x-side*.43,5.13,z],.055,yellow);
    }
    for (let k=0;k<3;k++) {
      art.box(x,2.64+.57*k,0,.933,.53,1.04,k===1?white:red);
    }
    print(signs,'crest',x,3.21,.56,.79,.79);
  }
  art.box(0,5.925,0,16.9,1.985,.84,dark);
  art.box(0,4.93,0,17,.11,.99,yellow);
  art.box(0,6.99,0,17.04,.11,.99,yellow);
  for(const s of [-1,1]) print(signs,'title',0,5.935,s*.543,16.84,1.9,s>0 ? 0 : Math.PI);
  art.tube([0,7.39,-.204],[0,7.39,.204],.785,yellow,.785,28);
  print(signs,'crest',0,7.39,.221,1.52,1.52);
  print(signs,'crest',0,7.39,-.221,1.52,1.52,Math.PI);
}

function barrier(art:RoadArt, signs:RoadArt, side:number, start:number, count:number) {
  const w=4.4, x=side*7.29;
  for(let j=0;j<=count;j++) {
    const z=OFFICIAL_LINE-start-w*j;
    art.box(x,.59,z,.105,1.37,.112,wood);
    art.box(x,.025,z,.66,.093,.13,wood);
    if(j===count)continue;
    art.box(x,1.19,z-w*.5,.109,.115,w,wood);
    art.box(x,.17,z-w*.5,.088,.118,w,wood);
    print(signs,j%2?'marienfels':'sky',x-side*.068,.689,z-w*.5,w-.069,1.03,-side*Math.PI/2);
  }
}

export function addFestival(scene: THREE.Scene, paint: EventPaint) {
  const art=new RoadArt(), signs=new RoadArt(), flags=new RoadArt();
  arch(art,signs);
  for(const side of [-1,1]) {
    barrier(art,signs,side,side>0?-23:-16,side>0?5:4);
    barrier(art,signs,side,3,2);
    barrier(art,signs,side,17,side>0?4:5);
    for(const [start,count] of [[-84,3],[-32,2],[22,3],[74,1]]) {
      const x=side*8.46;
      for(let j=0;j<=count;j++) {
        const z=OFFICIAL_LINE-start-j*13;
        const h=4.25+(j%2)*.48;
        flags.tube([x,-.15,z],[x,h,z],.074,wood,.052,6);
        flags.ball(x,h+.056,z,.094,.138,.094,yellow,6,3);
        if (j) string(flags,[x,4.25+((j-1)%2)*.48,z+13],[x,h,z],19,1.05);
      }
    }
  }
  // The tower has its own clear stretch of sky. Save the overhead cords
  // for the turn into the market and the lane just before the old gate.
  for(const d of [-92,-39,40,82]){
    const z=OFFICIAL_LINE-d;
    for(const s of [-1,1]){
      const x=8.86*s;
      flags.tube([x,-.16,z],[x,7.4,z],.073,wood,.054,6);
      flags.ball(x,7.47,z,.122,.163,.122,yellow,6,3);
    }
    string(flags,[-8.86,7.35,z],[8.86,7.35,z],23,1.82);
  }
  const p=roadAt(OFFICIAL_LINE);
  for(const m of [art,signs,flags])m.place(0,p.x,p.y,p.z,-p.heading);
  art.add(scene,paint.colour,'Marienfels • fixed event arch');
  signs.add(scene,paint.signs,'Marienfels • Wachauer Radtag');
  flags.add(scene,paint.colour,'Marienfels • silk pennants',190).castShadow=false;
}
