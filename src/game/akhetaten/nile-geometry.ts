import * as T from 'three';

export type Point = [x: number, y: number, distance: number];
export type Random = () => number;
export const random = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
export const tau = 2 * Math.PI;
export const ease = T.MathUtils.smoothstep;
export const lerp = T.MathUtils.lerp;
const tint = new T.Color();

/** One vertex-coloured mesh per stretch and surface. Positions use positive
 * route distance here, transformed to Three's negative z once at build time. */
export class Surface {
  private positions: number[] = [];
  private colours: number[] = [];
  private uvs: number[] = [];
  private indices: number[] = [];

  vertex([x, y, d]: Point, colour: number, light = 1, u = 0, v = 0) {
    this.positions.push(x, y, -d);
    tint.setHex(colour);
    this.colours.push(tint.r * light, tint.g * light, tint.b * light);
    this.uvs.push(u, v);
    return this.positions.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    this.indices.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, a, c, d);
  }
  face(a: Point, b: Point, c: Point, d: Point, colour: number, low = 1, high = low) {
    this.quad(this.vertex(a, colour, low), this.vertex(b, colour, low),
      this.vertex(c, colour, high), this.vertex(d, colour, high));
  }
  /** Bottom anchored, shaded walls and roof. */
  box(x: number, y: number, d: number, w: number, h: number, l: number, colour: number, shadow = .66) {
    const a: Point = [x-w/2,y,d-l/2], b: Point = [x+w/2,y,d-l/2];
    const c: Point = [x+w/2,y,d+l/2], e: Point = [x-w/2,y,d+l/2];
    const f: Point = [a[0],y+h,a[2]], g: Point = [b[0],y+h,b[2]];
    const k: Point = [c[0],y+h,c[2]], j: Point = [e[0],y+h,e[2]];
    this.face(a,b,g,f,colour,.48*shadow,.48);
    this.face(b,c,k,g,colour,.33*shadow,.33);
    this.face(c,e,j,k,colour,shadow,1);
    this.face(e,a,f,j,colour,.94*shadow,.94);
    this.face(f,g,k,j,colour,1.08);
  }
  /** Tapered pole or length of rigging. */
  rod(a: Point, b: Point, r: number, colour: number, top = r, n = 5) {
    const dx = b[0]-a[0], dy = b[1]-a[1], dz = b[2]-a[2];
    const phi = Math.atan2(dz, dx), theta = Math.atan2(dy, Math.hypot(dx,dz));
    const s = Math.sin(phi), c = Math.cos(phi), ct = Math.cos(theta), st = Math.sin(theta);
    for (let i=0; i<n; i++) {
      const t = i*tau/n, u = Math.cos(t), v = Math.sin(t);
      const x = u*s-v*st*c, y = ct*v, z = -u*c-v*st*s;
      const light = .51+.58*Math.max(0, y*.5-x*.55+z*.68);
      this.vertex([a[0]+x*r,a[1]+y*r,a[2]+z*r],colour,light*.87);
      const p = this.vertex([b[0]+x*top,b[1]+y*top,b[2]+z*top],colour,light);
      const q = i+1===n ? p-2*i : p+2;
      this.quad(p-1,p,q,q-1);
    }
  }
  /** Profile pairs are height above the foot and radius. */
  lathe(x: number, y: number, d: number, profile: number[][], colour: number, n = 7) {
    for(let i=0; i<profile.length; i++) {
      const [h,r] = profile[i];
      for(let j=0; j<n; j++) {
        const a = tau*j/n, c = Math.cos(a), s = Math.sin(a);
        const p = this.vertex([x+c*r,y+h,d+s*r],colour,
          (.5+Math.max(0,-c*.55+s*.7)*.7)*(.68+.32*ease(i,0,2)));
        if (i) {
          const q = j===n-1 ? p-(n-1) : p+1;
          this.quad(p,q,q-n,p-n);
        }
      }
    }
  }
  mesh(parent: T.Object3D, material: T.Material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colours,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2));
    g.setIndex(this.indices);
    const mesh = new T.Mesh(g,material);
    parent.add(mesh);
    return mesh;
  }
}

export function paint() {
  return new T.MeshBasicMaterial({side:T.DoubleSide, vertexColors:true});
}

/** Low sun casts long, soft-edged shadows. uv is local on each ellipse. */
export function shade(s: Surface, x: number, d: number, w: number, h: number,
  height: number, strength = 1, angle = 0) {
  const c=Math.cos(angle), b=Math.sin(angle);
  const p = (i: number,j: number) => s.vertex([x+i*w*c-j*h*b,height,d+i*w*b+j*h*c],
    0xffffff,strength,(i+1)*.5,(j+1)*.5);
  s.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1));
}
export function shadows() {
  const m = new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false});
  m.forceSinglePass = true;
  m.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vSpot;')
      .replace('#include <uv_vertex>','#include <uv_vertex>\nvSpot = uv * 2. - 1.;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vSpot;')
      .replace('#include <color_fragment>',`
        diffuseColor.a = (1.-smoothstep(.0,1.,dot(vSpot,vSpot))) * .53 * vColor.r;
        diffuseColor.rgb = vec3(.022, .018, .029);`);
  };
  return m;
}
