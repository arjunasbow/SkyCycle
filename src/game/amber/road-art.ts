import * as THREE from 'three';

export type Point = [number, number, number];
type Section = [height: number, xRadius: number, zRadius: number, tint: number, z?: number, x?: number];

/** Append straight into a single indexed mesh. A section can belong to a
 * rigid bone so individually moving parts need neither separate meshes nor
 * per-frame vertex buffer uploads. */
export class RoadArt {
  readonly xyz: number[] = [];
  private rgb: number[] = [];
  private uv: number[] = [];
  private triangles: number[] = [];
  private joints: number[] = [];
  private paint = new THREE.Color();
  private rotate = new THREE.Quaternion();
  private axis = new THREE.Vector3(0, 1, 0);
  private direction = new THREE.Vector3();
  private point = new THREE.Vector3();
  bone = 0;

  constructor(private readonly articulated = false) {}

  get count() { return this.xyz.length / 3; }

  vertex(x: number, y: number, z: number, tint: number, u = 0, v = 0, light = 1) {
    const index = this.count;
    this.xyz.push(x, y, z);
    const c = this.paint.setHex(tint);
    this.rgb.push(c.r * light, c.g * light, c.b * light);
    this.uv.push(u, v);
    if (this.articulated) this.joints.push(this.bone, 0, 0, 0);
    return index;
  }

  tri(a: number, b: number, c: number) {
    this.triangles.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number) {
    this.triangles.push(a, b, d, b, c, d);
  }

  face(a: Point, b: Point, c: Point, d: Point, tint: number, width = 0, height = width) {
    const i = this.vertex(...a, tint);
    this.vertex(...b, tint, width, 0);
    this.vertex(...c, tint, width, height);
    this.vertex(...d, tint, 0, height);
    this.quad(i, i + 1, i + 2, i + 3);
  }

  box(x: number, y: number, z: number, width: number, height: number, depth: number, tint: number, tile = 0) {
    const l = x - width / 2, r = l + width, b = y - height / 2, t = b + height;
    const f = z - depth / 2, k = f + depth;
    this.face([l,b,k], [r,b,k], [r,t,k], [l,t,k], tint, width*tile, height*tile);
    this.face([r,b,f], [l,b,f], [l,t,f], [r,t,f], tint, width*tile, height*tile);
    this.face([l,b,f], [l,b,k], [l,t,k], [l,t,f], tint, depth*tile, height*tile);
    this.face([r,b,k], [r,b,f], [r,t,f], [r,t,k], tint, depth*tile, height*tile);
    this.face([l,t,k], [r,t,k], [r,t,f], [l,t,f], tint, width*tile, depth*tile);
    this.face([l,b,f], [r,b,f], [r,b,k], [l,b,k], tint, width*tile, depth*tile);
  }

  private band(start: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = start + i, b = start + (i + 1) % n;
      this.quad(a, b, b + n, a + n);
    }
  }

  /** Bottom to top. Pairs of identical cross-sections give a hard colour edge. */
  shape(sections: Section[], n = 10) {
    let previous: Section | undefined;
    for (const section of sections) {
      const [y, rx, rz, color, z = 0, x = 0] = section;
      for (let i = 0; i < n; i++) {
        const a = i * Math.PI * 2 / n;
        this.vertex(x + Math.sin(a) * rx, y, z + Math.cos(a) * rz, color);
      }
      if (previous && (previous[0] !== y || previous[1] !== rx || previous[2] !== rz)) this.band(this.count - 2*n, n);
      previous = section;
    }
  }

  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, tint: number, n = 8, rows = 5) {
    for (let j = 0; j <= rows; j++) {
      const a = (j / rows - .5) * Math.PI, r = Math.cos(a);
      for (let i = 0; i < n; i++) {
        const b = i * Math.PI * 2 / n;
        this.vertex(x + r * rx * Math.sin(b), y + ry * Math.sin(a), z + r * rz * Math.cos(b), tint);
      }
      if (j) this.band(this.count - 2*n, n);
    }
  }

  tube(a: Point, b: Point, radius: number, tint: number, end = radius, n = 6, caps = false) {
    this.rotate.setFromUnitVectors(this.axis, this.direction.set(b[0]-a[0], b[1]-a[1], b[2]-a[2]).normalize());
    for (const p of [a, b]) {
      const r = p === a ? radius : end;
      for (let i = 0; i < n; i++) {
        const t = i * Math.PI * 2 / n;
        const v = this.point.set(r * Math.sin(t), 0, r * Math.cos(t)).applyQuaternion(this.rotate);
        this.vertex(p[0] + v.x, p[1] + v.y, p[2] + v.z, tint);
      }
    }
    this.band(this.count - 2*n, n);
    if (caps) {
      for (const [p,r,sign] of [[a,radius,-1],[b,end,1]] as const) {
        const c = this.vertex(...p,tint);
        for (let i=0;i<n;i++) {
          const angle = sign * i * Math.PI * 2 / n;
          const v = this.point.set(r * Math.sin(angle), 0, r * Math.cos(angle)).applyQuaternion(this.rotate);
          this.vertex(p[0]+v.x,p[1]+v.y,p[2]+v.z,tint);
          this.tri(c,c+i+1,c+1+(i+1)%n);
        }
      }
    }
  }

  /** Transform only the vertices just appended, before normals are computed. */
  place(from: number, x: number, y: number, z: number, yaw: number, scale = 1) {
    const c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale;
    for (let i = from * 3; i < this.xyz.length; i += 3) {
      const vx = this.xyz[i], vz = this.xyz[i+2];
      this.xyz[i] = x + vx * c + vz * s;
      this.xyz[i+1] = y + this.xyz[i+1] * scale;
      this.xyz[i+2] = z + vz * c - vx * s;
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.triangles);
    g.computeVertexNormals();
    if (this.articulated) {
      const weights = new Uint8Array(this.count * 4);
      for (let i = 0; i < weights.length; i += 4) weights[i] = 255;
      g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.joints, 4));
      g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(weights, 4, true));
    }
    return g;
  }

  add(scene: THREE.Object3D, material: THREE.Material, name: string, range?: number) {
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.name = name;
    mesh.receiveShadow = mesh.castShadow = true;
    if (range) mesh.userData.amberRange = range;
    scene.add(mesh);
    return mesh;
  }
}

/** All bind-pose joints start at the origin. Animation sets absolute
 * mesh-local transforms. A fixed enclosing sphere avoids CPU skinning. */
export function bindArt(parent: THREE.Object3D, art: RoadArt, material: THREE.Material,
    bones: THREE.Bone[], name: string, bounds: THREE.Sphere) {
  const mesh = new THREE.SkinnedMesh(art.geometry(), material);
  mesh.name = name;
  mesh.add(...bones);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  mesh.boundingSphere = bounds;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
