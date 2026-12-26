import { ease, type Stage } from './stage';

// The ring plane, globe and two shadow intersections share a single unit
// sphere. Evaluating the near and far halves together avoids sorting errors.
const saturn = `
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
  void main(){
    vec2 q=turn(-param.y)*p*2.39;
    float tilt=param.x, c=sqrt(1.-tilt*tilt);
    vec3 pole=vec3(0.,c,tilt);
    vec3 light=normalize(vec3(-.84,.39,.45));
    float rad=length(q*vec2(1.,1.074));
    float aa=fwidth(rad);
    vec3 n=vec3(q.x,q.y*1.074,sqrt(max(0.,1.-rad*rad)));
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
    gas+=vec3(.34,.26,.17)*bell((rad-.99)*39.)*sat(lit+.24);
    float body=1.-smoothstep(1.-aa,1.+aa,rad);
    float z=-q.y*c/tilt;
    vec3 ice=vec3(q,z);
    float r=length(ice);
    float density=rings(r);
    float along=dot(ice,light);
    float umbra=(1.-smoothstep(.95,1.03,length(ice-along*light)))*(1.-step(0.,along));
    vec3 colour=mix(vec3(.87,.75,.66),vec3(1.04,.91,.77),smoothstep(1.34,1.62,r));
    colour=mix(colour,vec3(.84,.80,.76),smoothstep(1.91,2.,r));
    colour*=1.-.92*umbra;
    float ring=density*(z>0.?1.:1.-body);
    float alpha=body+(1.-body)*ring;
    gl_FragColor=vec4((gas*body*(1.-ring)+colour*ring)/max(alpha,.001),fade*alpha);
  }`;

const satellite = `
  void main(){
    vec2 q=p*1.95;
    float r=length(q);
    float phase=dot(vec3(q,sqrt(max(0.,1.-r*r))),normalize(vec3(-.8,.4,.21)));
    float ice=.8+.36*dust(q*.42);
    vec3 col=vec3(.83,.91,1.)*ice*(.065+.94*sqrt(sat(phase)));
    float jet=0.;
    for(int k=0;k<4;k++){
      float i=float(k);
      float y=-q.y-.86;
      jet+=bell((q.x+.52-i*.08-y*(i-2.)*.23)/(.023+.19*max(0.,y)))*exp(-max(0.,y)*3.)*step(0.,y);
    }
    float disc=1.-smoothstep(1.-fwidth(r),1.,r);
    gl_FragColor=vec4(mix(vec3(.52,.77,1.),col,disc),fade*max(disc,jet*.91*param.x));
  }`;

export function kingdom({ layer }: Stage) {
  const globe = layer('saturn', 1070, -68, saturn);
  const moons = Array.from({ length: 4 }, (_, i) => layer(i ? 'shepherd' : 'enceladus', 940 - i, -65, satellite));
  return (time: number, aspect: number) => {
    const fade = ease(time, 120, 122.8) * (1 - ease(time, 166, 170));
    const approach = ease(time, 119, 144),
      skim = ease(time, 134, 148) * (1 - ease(time, 151, 162));
    const leave = ease(time, 161, 176),
      crest = ease(time, 150, 161);
    const narrow = Math.min(1, aspect);
    const radius =
      (0.105 + 0.72 * approach + 0.27 * skim + 0.09 * crest) * (0.26 + 0.74 * narrow + skim * 0.48 * (1 - narrow));
    globe.place(
      (0.45 - 0.85 * approach - 0.32 * skim + 0.68 * crest) * narrow,
      0.33 - 0.14 * approach - 0.19 * skim + 0.1 * crest + 1.92 * leave,
      radius * 2.39,
      fade,
    );
    globe.param.set(
      0.035 + 0.34 * ease(time, 122, 136) - 0.361 * skim + 0.084 * crest,
      -0.29 + 0.26 * skim + 0.38 * crest,
      0,
      0,
    );
    moons.forEach((moon, i) => {
      moon.param.x = i ? 0 : 1;
      const enceladus = ease(time, 148, 164);
      moon.place(
        ([-1.42, -0.8, 1.12, 0.65][i] + (i ? 0.13 * approach : 0.49 * enceladus)) * narrow,
        [-0.47, 0.56, 0.48, -0.35][i] + 0.16 * approach,
        [0.037 + 0.154 * enceladus, 0.039, 0.023, 0.051][i],
        fade,
      );
    });
  };
}
