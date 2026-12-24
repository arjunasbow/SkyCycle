import type { Quality } from '../world';
import { Masonry, tiles } from './thebes-stone';

const gold=0xffce68, lapis=0x234d81, sienna=0xdca67f;
const both=[-1,1];
const exp=Math.exp;

function headdress(m:Masonry,y:number,d:number,r:number,low:boolean) {
  // Shape the cheekbones, brow, bridge, lips and tapered chin under the painted face.
  m.surface(tiles.face,0xeeccab,low?12:16,low?10:14,(u,v)=>{
    const a=2.83*(u-.5), b=2*(v-.5);
    const x=Math.sin(a)*(.607+.29*Math.min(1,v*2.7))*(1-.68*exp(-19*v));
    const dx=Math.abs(x);
    const nose=.21*exp(-x*x*54)*exp(-6*(b+.13)**2)+.145*exp(-x*x*28-125*(b+.24)**2);
    const brow=.09*exp(-19*(b-.34)**2);
    const eye=.12*exp(-32*(b-.13)**2-7*(dx-.52)**2);
    const cheek=.07*exp(-27*(b+.15)**2-9*(dx-.48)**2);
    const lips=.095*exp(-94*(b+.48)**2-7*x*x);
    const z=.23+Math.cos(a)*(.88-.38*exp(-20*v))+nose+brow-eye+cheek+lips;
    return [x*r,y+b*r*1.28,d-r*z];
  },.48,1);
  m.oval(0,y-.04*r,d+.41*r,1.09*r,1.39*r,1.01*r,lapis,12,8);
  m.oval(0,y-.54*r,d-.13*r,.806*r,.86*r,.55*r,sienna,12,6);
  m.surface(tiles.nemes,0xe9c18c,14,7,(u,v)=>{
    const a=(u-.5)*Math.PI*2;
    const radius=1.27*Math.sqrt(1-v*v);
    return [r*radius*Math.sin(a),y+r*(.49+1.23*v+.23*Math.cos(a)*(1-v)),d-r*radius*Math.cos(a)];
  },.48,1);
  for(const s of both){
    m.surface(tiles.nemes,0xedc992,8,7,(u,v)=>{
      const a=2*Math.PI*u;
      const x=1.25+.15*Math.sin(v*Math.PI)-.34*v+.43*Math.cos(a);
      return [s*r*x,y+r*(-2.03+2.73*v+.12*Math.cos(a)),d+r*(.55*Math.sin(a)-.76+1.16*v)];
    },.64,.94);
    m.oval(s*.924*r,y-.04*r,d-.41*r,.162*r,.33*r,.142*r,0xf5c28e,8,6);
    m.oval(s*.975*r,y-.018*r,d-.47*r,.118*r,.18*r,.091*r,0xa9714a,8,5);
    m.oval(s*.983*r,y-.147*r,d-.54*r,.076*r,.091*r,.068*r,0xe3aa74,7,4);
  }
  m.turn(0,y-1.81*r,d-.9*r,[[0,.16*r],[.1*r,.22*r],[.91*r,.18*r]],lapis,tiles.tint,9);
  m.oval(0,y+1.13*r,d-1.16*r,.135*r,.34*r,.14*r,gold,9,6);
  m.oval(0,y+1.44*r,d-1.23*r,.11*r,.09*r,.16*r,gold,8,4);
  m.surface(tiles.collar,0xd49961,10,5,(u,v)=>{
    const a=2.57*(u-.5);
    return [1.31*r*Math.sin(a),y-2.83*r+1.53*r*v,d-1.11*r*Math.cos(a)+r*.21*(1-v)];
  },.65,.96);
}

export function sphinx(quality:Quality) {
  const m=new Masonry(), low=quality==='low',n=low?8:12;
  m.block(0,.05,0,2.44,.27,6.45,0xbb896e);
  m.block(0,.32,0,2.19,.61,6.24,0xfff1db,tiles.glyphs,2.04,6.1,.55,tiles.titles);
  m.block(0,.93,0,2.37,.16,6.42,0xd18d5e);
  function body(x:number,sections:number[][],color:number) {
    m.surface(tiles.tint,color,n,sections.length-1,(u,v)=>{
      const [d,y,w,h]=sections[Math.round(v*(sections.length-1))],theta=u*Math.PI*2;
      return [x+w*Math.sin(theta),y+h*Math.cos(theta),d];
    });
  }
  body(0,[[-1.85,1.92,.17,.28],[-1.66,2.18,.66,.82],[-1.15,2.22,.84,1.04],
    [-.69,2.1,.94,.96],[-.12,1.86,.89,.76],[.6,1.71,.71,.67],[1.44,1.81,.73,.68],
    [2.26,1.81,.69,.56],[2.65,1.65,.42,.46],[2.79,1.54,.01,.01]],sienna);
  for(const s of both){
    // Forelegs extend along the plinth. The folded haunch sits higher at the far end.
    body(s*.608,[[-2.92,1.24,.19,.16],[-2.71,1.31,.353,.229],[-2.42,1.33,.293,.255],
      [-1.84,1.41,.349,.327],[-1.35,1.58,.376,.56],[-.96,1.87,.412,.787],
      [-.63,1.79,.357,.76],[-.17,1.54,.096,.337]],sienna);
    body(s*.658,[[.27,1.26,.1,.132],[.52,1.31,.29,.246],[.88,1.52,.343,.468],
      [1.27,1.77,.421,.73],[1.83,1.84,.438,.762],[2.38,1.68,.4,.587],[2.68,1.56,.137,.286]],sienna);
    for(let i=-1.5;i<2;i++)m.oval(s*.608+i*.167,1.24,-2.83,.112,.166,.245-Math.abs(i)*.041,sienna,6,4);
  }
  m.surface(tiles.tint,sienna,6,10,(u,v)=>{
    const theta=v*Math.PI*1.09, radius=.088+.037*v;
    return [.625+.438*Math.sin(theta)+radius*Math.cos(u*6.28),1.294+radius*Math.sin(u*6.28),2.085+.75*Math.cos(theta)];
  });
  headdress(m,3.148,-1.436,.492,low);
  return m.finish();
}

export function seatedKing(quality:Quality) {
  const m=new Masonry(), stone=0x995e52;
  m.block(0,.08,0,5.7,.56,6.8,0xb47250);
  m.block(0,.64,0,5.5,.9,6.6,0xc4856d,tiles.titles);
  m.block(0,1.54,.8,4.35,3.8,4.32,stone,tiles.needle,4.15,4.1,.65,tiles.glyphs);
  m.block(0,5,1.69,3.86,5.1,2.14,stone);
  m.surface(tiles.tint,0xba8266,18,12,(u,v)=>{
    const a=6.28*u,w=1.65+.54*v-.33*Math.sin(Math.PI*v)-1.48*v**9;
    return [Math.sin(a)*w,5.66+4.96*v,.16-Math.cos(a)*(1.02+.31*v-.35*v**9)];
  });
  for(const s of both){
    m.oval(s*.94,1.86,-2.15,.73,.47,1.14,stone,12,6);
    for(let i=0;i<5;i++)m.oval(s*(.48+i*.265),1.724,-3.04+i*.047,.194-i*.009,.187,.41,0xad6c52,7,5);
    m.turn(s*.94,1.87,-1.98,[[0,.49],[1.3,.51],[2.5,.81],[3.86,.75]],0xa46751,tiles.tint,14);
    m.oval(s*.88,5.48,-1,.98,1.11,1.78,stone,12,8);
    m.oval(s*1.84,8,.12,.65,2.12,.85,0xb47c61,12,8,s*.14);
    m.oval(s*1.51,6.47,-1.07,.52,.51,1.26,0xc48869,12,8);
    m.oval(s*1.26,6.52,-2.16,.5,.24,.55,0xb87858,12,6);
    for(let i=-2;i<3;i++)m.oval(s*1.26+i*.171,6.37,-2.51,.115,.22,.46-Math.abs(i)*.068,0xc58a66,8,5);
    m.turn(s*1.76,7.85,.1,[[0,.72],[.18,.72],[.22,.69]],gold,tiles.tint,10);
  }
  m.block(0,5.1,-.82,3.67,1.04,3.51,0xe6b28b,tiles.nemes,3.17,3.37,.8);
  m.block(0,5.01,-2.6,.89,1.43,.2,0xffffef,tiles.name);
  headdress(m,11.29,-.55,1.025,quality==='low');
  return m.finish();
}
