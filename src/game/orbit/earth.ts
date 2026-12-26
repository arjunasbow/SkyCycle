import { ease, mix, type Stage } from './stage';

const globe = `
  uniform sampler2D dayMap, nightMap;
  void main(){
    vec2 q = p*1.12;
    float r=length(q), h=1.-r;
    float aa=max(.0006,fwidth(r));
    vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
    vec3 v=n;
    v.yz=turn(-param.x)*v.yz;
    vec2 uv=vec2(atan(v.x,v.z)*.159155+.5+param.y,asin(clamp(v.y,-1.,1.))*.31831+.5);
    vec3 sun=normalize(vec3(-.32,.81,param.z));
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
    float shine=pow(sat(dot(n,normalize(sun+vec3(0.,0.,1.)))),38.)*sea;
    vec3 daylight=mix(land+vec3(.63,.48,.34)*shine,vec3(1.,.992,.98),sat(veil+cloud*.98));
    daylight*=vec3(.32,.23,.17)+vec3(.83,.88,.96)*lit;
    daylight+=vec3(.065,.19,.4)*pow(1.-n.z,1.45);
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
  void main(){
    float r=length(p);
    float a=1.-smoothstep(1.-fwidth(r),1.,r);
    vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
    vec2 uv=vec2(atan(n.x,n.z)*.159155+.50,asin(n.y)*.31831+.5);
    vec3 basalt=texture2D(albedo,uv).rgb;
    float light=dot(n,normalize(vec3(-.79,.32,.49)));
    vec3 col=(basalt*1.21+vec3(.04))*(.09+.96*sqrt(sat(light)));
    gl_FragColor=vec4(col*vec3(1.,1.02,1.07),fade*a);
  }`;

export const starLight = `
  void main(){
    float r=length(p);
    float ray=exp(-abs(p.y)*165.-abs(p.x)*4.)+.24*exp(-abs(p.x)*163.-abs(p.y)*9.);
    vec3 col=param.rgb*(1.55*exp(-r*18.)+.38*exp(-r*4.8)+.39*ray);
    col+=vec3(1.,.98,.93)*(1.-smoothstep(.027,.043,r)+.5*exp(-r*31.));
    gl_FragColor=vec4(col,fade*(1.-smoothstep(.65,1.,r)));
  }`;

export function earthAndMoon({ layer, atlas }: Stage) {
  const earth = layer('blue-marble', 1170, -76, globe, false, {
    dayMap: { value: atlas('day') },
    nightMap: { value: atlas('night') },
  });
  const moon = layer('lunar-approach', 1190, -78, luna, false, { albedo: { value: atlas('moon') } });
  const sun = layer('first-light', 1130, -74, starLight, true);
  sun.param.set(1, 0.54, 0.19, 0);
  const dot = layer('pale-blue-dot', 1100, -72, starLight, true);
  dot.param.set(0.06, 0.48, 1, 0);
  return (time: number, aspect: number, home: boolean) => {
    const narrow = Math.min(1, aspect);
    const rise = ease(time, 56, 70),
      depart = ease(time, 20, 45);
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
    } else if (time < 47) {
      const climb = ease(time, 2, 34),
        flare = ease(time, 6, 14) * (1 - ease(time, 18, 29));
      const size = 2.65 - 1.6 * depart;
      const top = 0.24 - 0.16 * climb - 1.43 * depart;
      earth.place(0, top - size, size * 1.12, ease(time, -5, 0) * (1 - ease(time, 39, 45)));
      earth.param.set(-0.19 + 0.45 * climb, 0.042 + 0.024 * climb, -3.6 + 4.25 * climb, flare);
      sun.place(
        -0.58 * narrow,
        top - 0.24 + 0.58 * ease(time, 3, 24) + depart * 3,
        1.15,
        ease(time, 7, 13) * (1 - ease(time, 24, 36)),
      );
      dot.mesh.visible = false;
    } else {
      const lift = ease(time, 70, 83);
      earth.place(
        -0.45 * narrow,
        0.67 * rise - 0.25 + lift * 1.12,
        (0.246 - 0.14 * lift) * 1.12,
        ease(time, 56, 61) * (1 - ease(time, 74, 82)),
      );
      earth.param.set(0.46, 0.045, 0.58, 0);
      sun.mesh.visible = dot.mesh.visible = false;
    }
    const a = ease(time, 25, 48),
      zoom = ease(time, 43, 56);
    // Flatten the limb into the approaching ridge. The globe slips behind
    // opaque highlands before we retire it, keeping a single horizon.
    const radius = 0.048 + 0.34 * a + 2.55 * zoom + 5.2 * ease(time, 49, 56);
    const top = 0.608 + 0.03 * a - 0.23 * zoom - 0.81 * ease(time, 48, 56);
    moon.place(
      (0.75 - 0.69 * a) * narrow,
      top - radius,
      radius,
      ease(time, -5, 0) * (1 - ease(time, 55, 56)),
    );
  };
}
