import * as T from 'three';
import type { Quality } from '../world';

// Coordinates in the same 2:1 space as the architectural sheet. Printed
// together so that all boards, including the hangar roundel, share mipmaps.
export const sign = {
  field:[0,0,1024,512], town:[1024,0,1024,256], vines:[1024,256,1024,256],
  bend:[0,512,512,512], bridge:[512,512,512,512], left:[1024,512,512,512], right:[1536,512,512,512]
} satisfies Record<string,[number,number,number,number]>;

export function signPaint(quality: Quality) {
  const material = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  if (typeof document === 'undefined') return material;
  const canvas=document.createElement('canvas');
  canvas.width=1024; canvas.height=512;
  const g=canvas.getContext('2d')!;
  g.scale(.5,.5);
  const chalk='#fff6dd', blue='#133966', russet='#b53623';
  function rect(x:number,y:number,w:number,h:number,c:string) {
    g.fillStyle=c; g.fillRect(x,y,w,h);
  }
  function line(coords:number[],w:number,c:string,fill=false) {
    g.beginPath();
    for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
    g.lineWidth=w; g.strokeStyle=c; g.stroke();
    if(fill){g.fillStyle=c;g.fill();}
  }
  function circle(x:number,y:number,r:number,c:string) {
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  }
  function letters(x:number,y:number,font:string,text:string,c:string) {
    g.font=font;g.textAlign='center';g.fillStyle=c;g.fillText(text,x,y);
  }
  rect(0,0,1024,512,blue);rect(14,14,996,484,'#dca95e');rect(22,22,980,468,blue);
  for(const s of [-1,1]) {
    g.save();g.translate(512,158);g.scale(s,1);
    for(let k=0;k<4;k++){
      const y=-52+k*33;
      line([85,y,391-42*k,y-34,367-42*k,y-4,85,y+22],2,chalk,true);
    }
    g.restore();
  }
  circle(512,150,108,'#dca95e');circle(512,150,94,blue);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    line([512,150,512+93*Math.cos(a),150+93*Math.sin(a)],5,chalk);
  }
  circle(512,150,27,chalk);circle(512,150,12,blue);
  letters(510,394,'italic bold 162px Georgia','SkyCycle',chalk);
  letters(512,465,'bold 41px Arial','F L U G F E L D    •    W I E S E N A U','#f5c87d');
  for(const [j,label] of ['Marienfels','Weinweg'].entries()) {
    const y=256*j;
    rect(1024,y,1024,256,chalk);
    rect(1038,y+14,996,228,j?'#476548':blue);
    rect(1056,y+32,960,192,j?'#476548':chalk);
    letters(1536,y+179,'bold 149px Arial',label,j?chalk:'#172233');
  }
  g.lineJoin='round';g.lineCap='round';
  for(let i=0;i<4;i++) {
    g.save();g.translate(256+i*512,768);
    rect(-256,-256,512,512,chalk);
    if(i<2) {
      line([0,-210,209,174,-209,174,0,-210],48,russet);
      if(!i)line([-64,111,-64,51,46,15,46,-46],40,'#162331');
      else for(const s of [-1,1])line([s*76,110,s*76,60,s*41,8,s*41,-30],30,'#162331');
    }else{
      g.scale(i===2?1:-1,1);
      line([131,-211,-100,0,131,211],118,russet);
    }
    g.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=quality==='low'?1:4;
  material.map=map;
  return material;
}
