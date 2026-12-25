import * as T from 'three';
import type { Quality } from '../world';
import meadowURL from './heath.webp';
import skyURL from './september.webp';
import treeURL from './canopy.webp';

export function valleyPaint(quality: Quality) {
  const waiting: Promise<T.Texture>[] = [];
  function map(url: string, wrap = false, filter = 2) {
    const load = typeof document !== 'undefined';
    const result = new T.Texture();
    if (load) waiting.push(new Promise((resolve,reject) => {
      // The image is assigned asynchronously by TextureLoader. Await the same
      // request, including the browser's image decode, before the clock runs.
      const manager = new T.ImageLoader();
      manager.load(url, image => {
        result.image = image;
        result.needsUpdate = true;
        resolve(result);
      }, undefined, reject);
    }));
    result.colorSpace = T.SRGBColorSpace;
    if (wrap) result.wrapS = result.wrapT = T.RepeatWrapping;
    result.anisotropy = quality === 'low' ? 1 : filter;
    return result;
  }
  const sky = map(skyURL), heath = map(meadowURL,true,4), canopy = map(treeURL);
  return { sky, heath, canopy, ready: Promise.all(waiting) };
}
export type Paint = ReturnType<typeof valleyPaint>;

/** Shared indexed geometry for static pieces. All positions are in Three world coordinates. */
export class Batch {
  pos: number[] = [];
  uv: number[] = [];
  rgb: number[] = [];
  index: number[] = [];
  private color = new T.Color();

  vertex(x: number, y: number, z: number, color: number | T.Color, gain=1, s=0, t=0) {
    const i = this.pos.length / 3;
    this.pos.push(x,y,z);
    this.uv.push(s,t);
    const c = typeof color === 'number' ? this.color.setHex(color) : color;
    this.rgb.push(c.r*gain,c.g*gain,c.b*gain);
    return i;
  }
  quad(a:number,b:number,c:number,d:number) { this.index.push(a,b,d,b,c,d); }
  rect(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, col: number, bottom=1, top=1) {
    this.quad(this.vertex(a.x,a.y,a.z,col,bottom,0,0),this.vertex(b.x,b.y,b.z,col,bottom,1,0),
      this.vertex(c.x,c.y,c.z,col,top,1,1),this.vertex(d.x,d.y,d.z,col,top,0,1));
  }
  box(x:number,y:number,z:number,w:number,h:number,l:number,col:number,shade=.72,angle=0) {
    const v=(a:number,b:number,c:number) => new T.Vector3(x+a*Math.cos(angle)+c*Math.sin(angle),y+b,z+c*Math.cos(angle)-a*Math.sin(angle));
    const a=v(-w/2,-h/2,l/2),b=v(w/2,-h/2,l/2),c=v(w/2,-h/2,-l/2),d=v(-w/2,-h/2,-l/2);
    const top=(p:T.Vector3)=>p.clone().add(new T.Vector3(0,h,0));
    const e=top(a),f=top(b),g=top(c),j=top(d);
    this.rect(a,b,f,e,col,shade);this.rect(b,c,g,f,col,shade);
    this.rect(c,d,j,g,col,shade);this.rect(d,a,e,j,col,shade);
    this.rect(e,f,g,j,col);this.rect(d,c,b,a,col,shade,shade);
  }
  rod(a:T.Vector3,b:T.Vector3,r:number,col:number,top=r,sides=5) {
    const axis=b.clone().sub(a).normalize();
    const u=new T.Vector3(0,0,1);
    if(Math.abs(axis.z)>.9)u.set(0,1,0);
    u.cross(axis).normalize();
    const v=axis.clone().cross(u);
    for(let i=0;i<sides;i++){
      const t=2*Math.PI*i/sides;
      const n=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
      const k=this.vertex(a.x+r*n.x,a.y+r*n.y,a.z+r*n.z,col,.68);
      this.vertex(b.x+top*n.x,b.y+top*n.y,b.z+top*n.z,col);
      const q=i===sides-1?k-2*i:k+2;
      this.quad(k,q,q+1,k+1);
    }
  }
  mesh(parent:T.Object3D, mat:T.Material, name:string, shadow=true, normals=true) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    geometry.setIndex(this.index);
    if(normals)geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh=new T.Mesh(geometry,mat);
    mesh.name=name; mesh.castShadow=shadow; mesh.receiveShadow=shadow;
    parent.add(mesh);
    return mesh;
  }
}
