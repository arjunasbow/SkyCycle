import * as T from 'three';
import { ease, mix, type Stage } from './stage';

const globe = `
  uniform sampler2D dayMap, nightMap;
  uniform bool departure;
  void main(){
    vec2 q = p*1.12;
    float r=length(q), h=1.-r;
    float aa=max(.0006,fwidth(r));
    vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
    if (departure) {
      // Intersect the actual line of sight with Earth. Even outside the
      // solid limb the closest ray distance gives us a thin atmosphere.
      vec3 centre=vec3(0.,-257.,-271.)-cameraPosition;
      vec3 dir=normalize(ray);
      float along=dot(centre,dir);
      vec3 closest=max(0.,along)*dir-centre;
      float tangent=length(closest)-230.;
      h=-tangent*.028;
      aa=max(.0006,fwidth(h));
      float front=along-sqrt(max(0.,-tangent*(460.+tangent)));
      n=normalize(front*dir-centre);
      q=vec2(n.x,n.y);
    }
    vec3 v=n;
    v.yz=turn(-param.x)*v.yz;
    vec2 uv=vec2(atan(v.x,v.z)*.159155+.5+param.y,asin(clamp(v.y,-1.,1.))*.31831+.5);
    vec3 sun=normalize(departure?vec3(-.31,param.z,-1.):vec3(-.32,.81,param.z));
    float l=dot(n,sun);
    float dawn=smoothstep(-.13,.18,l);
    float lit=pow(max(0.,l),.45);
    float rim=exp(-abs(h)*32.);
    float glow=exp(-abs(h)*92.);
    float scatter=pow(sat(dot(normalize(q+.00001),normalize(sun.xy))),6.);
    vec3 blue=vec3(.11,.47,1.);
    vec3 air=blue*(.39*rim+.63*glow+.09*exp(-abs(h)*21.))*(.48+.65*dawn);
    air+=vec3(.95,.38,.09)*scatter*param.w*(rim*.43+glow*.84);
    if(h < -aa){gl_FragColor=vec4(air/max(.001,max(air.b,air.r)),fade*sat(max(air.b,air.r)));return;}
    vec3 land=texture2D(dayMap,uv).rgb;
    float sea=smoothstep(.01,.08,land.b-land.r);
    land=mix(land*vec3(1.09,1.05,1.),vec3(.015,.13,.31)+land*vec3(.3,.75,.93),sea);
    vec2 c=uv*vec2(4.,2.)+vec2(t*.00035,0.);
    c.y+=.037*sin(c.x*19.+c.y*14.);
    c+=warp(c*.85)*.058;
    float cloud=smoothstep(.47,.86,dust(c*1.4)*.69+dust(c*5.)*.18+dust(c*21.)*.13);
    float veil=smoothstep(.46,.79,dust(c*vec2(.9,3.8)))*.32;
    float cap=smoothstep(.94,.995,uv.y);
    cloud=mix(cloud,.46,cap);
    veil*=1.-cap;
    float shine=pow(sat(dot(n,normalize(sun-normalize(ray)))),38.)*sea;
    vec3 daylight=mix(land+vec3(.63,.48,.34)*shine,vec3(1.,.992,.98),sat(veil+cloud*.98));
    daylight*=vec3(.32,.23,.17)+vec3(.83,.88,.96)*lit;
    daylight+=vec3(.065,.19,.4)*pow(1.-sat(dot(n,-normalize(ray))),1.45);
    vec3 lights=texture2D(nightMap,uv).rgb;
    float towns=max(0.,lights.r-.12-lights.b*.24);
    vec3 night=vec3(.005,.017,.05)+land*.105+vec3(.04,.066,.12)*(cloud+veil)
      +vec3(1.9,1.08,.38)*pow(towns,1.23)*(1.-.56*cloud);
    float polar=uv.y-.865+.012*sin(uv.x*53.)+.009*sin(uv.x*168.)+.008*dust(uv*8.);
    night+=mix(vec3(.02,.85,.58),vec3(.48,.16,.81),smoothstep(.0,.028,polar))*
      bell((polar-.01)*50.)*(.08+.54*dust(uv*vec2(37.,1.)));
    vec3 col=mix(night,daylight,dawn)+air;
    gl_FragColor=vec4(col,fade*mix(sat(max(air.b,air.r)),1.,smoothstep(-aa,aa,h)));
  }`;

const luna = `
  uniform sampler2D albedo;
  // Fine, stationary impact bowls below the resolution of the albedo map.
  // Fade each octave before its raised rims become subpixel.
  float relief(vec2 coords, vec2 sun) {
    vec2 cell=floor(coords);
    vec3 hash=fract(cell.xyx*vec3(.1031,.103,.0973));
    hash+=dot(hash,hash.yzx+33.33);
    vec3 h=fract((hash.xxy+hash.yzz)*hash.zyx);
    float radius=.042+.229*h.z*h.z;
    vec2 d=(fract(coords)-.5-.32*(h.xy-.5))/radius;
    float r=length(d);
    float slope=bell((r-.78)*5.)-.64*bell((r-1.11)*6.);
    float pixel=length(fwidth(coords))/radius;
    return (slope*dot(d,sun)-.16*bell(r*1.7))*(1.-smoothstep(.09,.54,pixel));
  }
  void main(){
    vec3 n=normalize(point);
    vec2 uv=vec2(atan(n.x,n.z)*.159155+.50,asin(clamp(n.y,-1.,1.))*.31831+.5);
    vec3 basalt=texture2D(albedo,uv).rgb;
    // The survey map contains real craters. Retain the same surface
    // all the way to the limb and bring out the low-sun relief.
    vec2 stepUV=vec2(.00049,.00098);
    vec2 slope=vec2(texture2D(albedo,uv+vec2(stepUV.x,0.)).r,
                    texture2D(albedo,uv+vec2(0.,stepUV.y)).r)-basalt.r;
    vec3 east=normalize(vec3(n.z,0.,-n.x));
    vec3 light=normalize(vec3(-.85,.33,.31));
    vec3 terrain=normalize(n-1.6*(east*slope.x+cross(n,east)*slope.y));
    float lit=dot(terrain,light);
    float grainLight=(dust(uv*86.)-.5)*.12+(dust(uv*35.)-.5)*.16;
    vec2 localSun=vec2(dot(east,light),dot(cross(n,east),light));
    vec2 ground=uv*vec2(216.,128.)+.46*warp(uv*16.)+.09*warp(uv*86.);
    float craters=.36*relief(ground,localSun)+.24*relief(ground*2.39,localSun);
    vec3 col=(basalt*1.09+vec3(.035+grainLight))*(.065+.98*sqrt(sat(lit)))*(1.+craters);
    gl_FragColor=vec4(col*vec3(1.,1.02,1.07),fade);
  }`;

export const starLight = `
  void main(){
    float r=length(p);
    float ray=exp(-abs(p.y)*165.-abs(p.x)*4.)+.24*exp(-abs(p.x)*163.-abs(p.y)*9.);
    vec3 col=param.rgb*(1.55*exp(-r*18.)+.38*exp(-r*4.8)+.39*ray);
    col+=vec3(1.,.98,.93)*(1.-smoothstep(.027,.043,r)+.5*exp(-r*31.));
    gl_FragColor=vec4(col,fade*(1.-smoothstep(.65,1.,r)));
  }`;

export function earthAndMoon({ layer, atlas, surface, quality }: Stage) {
  const departure = { value: true };
  const earth = layer('blue-marble', 1170, -76, globe, false, {
    departure,
    dayMap: { value: atlas('day') },
    nightMap: { value: atlas('night') },
  });
  const resolution = quality === 'low' ? 80 : 144;
  const moon = surface('lunar-approach', new T.SphereGeometry(1, resolution, resolution / 2), -78, luna, {
    albedo: { value: atlas('moon') },
  });
  moon.mesh.position.set(58, 42, -820);
  moon.mesh.scale.setScalar(66);
  const sun = layer('first-light', 1130, -79, starLight, true);
  sun.param.set(1, 0.54, 0.19, 0);
  const dot = layer('pale-blue-dot', 1100, -72, starLight, true);
  dot.param.set(0.06, 0.48, 1, 0);
  return (time: number, aspect: number, home: boolean) => {
    const narrow = Math.min(1, aspect);
    departure.value = !home;
    moon.fade(ease(time, -3, 0) * (1 - ease(time, 74, 75)));
    const returnTime = time - 300;
    if (home) {
      const size = 0.004 + Math.min(0.63, aspect * 0.87) * ease(returnTime, 7, 18) ** 2;
      const light = ease(returnTime, 12, 19);
      const y = -0.12 * light;
      earth.place(0, y, size * 1.12, ease(returnTime, 7, 10));
      earth.param.set(0.48, 0.046, -1.45 + 2.32 * light, 1);
      dot.place(0, 0, 0.088, ease(returnTime, 5, 7) * (1 - ease(returnTime, 9, 11)));
      sun.place(
        -size * 0.37,
        y + size * 0.93 + mix(-0.1, 0.09, ease(returnTime, 14, 20)),
        0.89,
        ease(returnTime, 14, 17) * (1 - 0.15 * ease(returnTime, 18, 22)),
      );
    } else {
      const climb = ease(time, 4, 33);
      const flare = ease(time, 6, 15) * (1 - ease(time, 21, 33));
      earth.place(0, 0, aspect + 0.52, ease(time, -3, 0) * (1 - ease(time, 42, 45)), 1.42);
      earth.param.set(-0.22, 0.042, -0.13 + 1.38 * climb, flare);
      // Keep the solar disc lit all the way through the lower-left
      // corner. Only retire its outer glare once it has gone off screen.
      const exit = ease(time, 19, 46);
      sun.place(
        mix(-0.39 * narrow, -aspect - 0.78, exit),
        -0.217 - 1.44 * exit ** 1.5,
        1.14,
        ease(time, 5, 14) * (1 - ease(time, 43, 48)),
      );
      dot.mesh.visible = false;
    }
  };
}
