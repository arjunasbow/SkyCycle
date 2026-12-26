import * as T from 'three';
import { ease, type Stage } from './stage';

// All distances in the two shaders are in equatorial radii. The sun and
// pole stay fixed as the camera moves above the near side of the rings.
const illumination = `
  const vec3 pole = normalize(vec3(.31,.91,.25));
  const vec3 light = normalize(vec3(.81,.32,.56));
  float rings(float r){
    float aa=min(.025,max(.001,fwidth(r)));
    float a=smoothstep(1.17,1.35,r)*.31+.52*smoothstep(1.49,1.55,r);
    a-=.69*smoothstep(1.91-aa,1.92+aa,r);
    a+=.48*smoothstep(2.-aa,2.01+aa,r);
    a*=1.-smoothstep(2.24-aa,2.26+aa,r);
    a+=.32*bell((r-2.33)/(.004+aa));
    a*=1.-.55*bell((r-2.195)/(.006+aa));
    float bands=texture2D(grain,vec2(r*2.,.44)).r;
    float fine=texture2D(grain,vec2(r*9.,.81)).b;
    a+=.071*sin(r*311.)*(1.-smoothstep(.002,.016,aa))*smoothstep(1.47,1.56,r)*(1.-smoothstep(1.86,1.92,r));
    return sat(a*(.38+.78*bands+.42*fine));
  }
`;
const saturn =
  illumination +
  `
  void main(){
    vec3 n=normalize(point);
    float limb=sat(dot(n,-normalize(ray)));
    float lat=dot(n,pole);
    vec2 uv=vec2(atan(n.z,n.x)*.27+t*.003,lat*2.);
    float vortices=warp(uv*vec2(.65,1.7)).x;
    vec2 eye=(uv-vec2(.996,.67))*vec2(17.,29.);
    float eddy=bell(length(eye)*.54);
    float zone=lat+.026*vortices+.012*(dust(uv*4.)-.5)+.028*eddy*sin(length(eye)*3.);
    float wisps=dust(uv*vec2(2.,11.)+vec2(0.,zone))* .15;
    float band=.42+.17*sin(zone*24.)+.09*cos(zone*73.)+.15*sin(zone*12.)+.18*warp(vec2(zone*3.,.5)).r;
    vec3 gas=mix(vec3(.61,.385,.21),vec3(1.16,1.035,.85),band);
    gas+=.11*bell(zone*9.)+wisps-.062;
    gas=mix(gas,vec3(.39,.46,.49),smoothstep(.59,1.,abs(lat))*.72);
    gas+=.14*eddy;
    float shade=-lat/dot(light,pole);
    float eclipse=rings(length(n+shade*light))*smoothstep(.0,.06,shade);
    float lit=dot(n,light);
    gas*=vec3(.061,.049,.048)+vec3(1.14,1.15,1.21)*pow(sat(lit+.04),.47)*(1.-.98*eclipse);
    gas+=vec3(.34,.26,.17)*bell(limb*6.)*sat(lit+.24);
    gl_FragColor=vec4(gas,fade);
  }`;
const sheet =
  illumination +
  `
  uniform vec3 centre;
  uniform float radius;
  void main(){
    vec3 ice=(cameraPosition+ray-centre)/radius;
    float r=length(ice);
    float density=rings(r);
    float along=dot(ice,light);
    float umbra=(1.-smoothstep(.95,1.03,length(ice-along*light)))*(1.-step(0.,along));
    vec3 colour=mix(vec3(.87,.75,.66),vec3(1.04,.91,.77),smoothstep(1.34,1.62,r));
    colour=mix(colour,vec3(.84,.80,.76),smoothstep(1.91,2.,r));
    colour*=1.-.92*umbra;
    gl_FragColor=vec4(colour,fade*density);
  }`;

const satellite = `
  void main(){
    vec3 n=normalize(point);
    float phase=dot(n,normalize(vec3(.81,.32,.56)));
    float ice=.75+.41*dust(n.xy*.42)+.18*(dust(n.yz*3.)-.5);
    vec3 col=vec3(.83,.91,1.)*ice*(.085+.94*sqrt(sat(phase)));
    gl_FragColor=vec4(col,fade);
  }`;

export function kingdom({ surface, quality }: Stage) {
  const segments = quality === 'low' ? 96 : 160;
  const globe = surface('saturn', new T.SphereGeometry(1, segments, segments / 2), -68, saturn);
  // Compress the entire system about the arrival point, preserving
  // the apparent size, relative moon positions and shadow geometry.
  const scale = 0.72;
  const depth = (d: number) => 1030 + (d - 1030) * scale;
  const radius = 127 * scale;
  globe.mesh.position.set(-145 * scale, -53 * scale, -depth(1950));
  globe.mesh.scale.setScalar(radius);
  const pole = new T.Vector3(0.31, 0.91, 0.25).normalize();
  // Compress along the polar axis, retaining the orientation of the bands.
  const sphere = globe.mesh.geometry;
  const pos = sphere.attributes.position,
    v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.addScaledVector(pole, -0.068 * v.dot(pole));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  const rings = surface('saturn-rings', new T.RingGeometry(1.16, 2.38, segments * 2), -66, sheet, {
    centre: { value: globe.mesh.position },
    radius: { value: radius },
  });
  rings.mesh.position.copy(globe.mesh.position);
  rings.mesh.scale.setScalar(radius);
  rings.mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), pole);
  rings.mesh.material.depthWrite = false;
  rings.mesh.material.side = T.DoubleSide;
  rings.mesh.material.forceSinglePass = true;

  const moons = [
    [135, 78, 1490, 16],
    [-200, -130, 1610, 12],
    [83, -40, 1820, 9],
    [310, 96, 2260, 24],
    [-390, 183, 2110, 19],
  ].map(([x, y, d, r], i) => {
    const moon = surface(i === 2 ? 'enceladus' : 'shepherd', new T.SphereGeometry(1, 48, 32), -69, satellite);
    moon.mesh.position.set(x * scale, y * scale, -depth(d));
    moon.mesh.scale.setScalar(r * scale);
    return moon;
  });
  return (time: number) => {
    const alpha = ease(time, 79, 81) * (1 - ease(time, 144, 145));
    globe.fade(alpha);
    rings.fade(alpha);
    for (const moon of moons) moon.fade(alpha);
  };
}
