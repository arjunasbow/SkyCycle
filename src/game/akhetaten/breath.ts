import * as T from 'three';
import { RECEPTION } from '../egypt-view';

// Project the actual centre of the loop into the fragment plane. Distances
// here are in pendant units, so the light follows the gold at any aspect ratio.
export function addBreath(scene: T.Scene, grain: T.Texture) {
  const centre = new T.Vector3();
  const phase = new T.Vector4();
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthWrite: false, depthTest: false, transparent: true,
    uniforms: { centre: {value:centre}, phase: {value:phase}, grain: {value:grain} },
    vertexShader: `
      uniform vec3 centre;
      varying vec2 offset, screen;
      void main(){
        vec3 eye=(viewMatrix*vec4(centre,1.)).xyz;
        screen=position.xy;
        offset=(-eye.z*screen/vec2(projectionMatrix[0][0],projectionMatrix[1][1])-eye.xy)/3.5;
        gl_Position=vec4(screen,0.,1.);
      }`,
    fragmentShader: `
      uniform vec4 phase;
      uniform sampler2D grain;
      varying vec2 offset, screen;
      void main(){
        float warmth=phase.x, unionLight=phase.y, afterglow=phase.z, breath=phase.w;
        vec2 p=offset;
        float y=p.y/.161;
        // The narrow end of the gold loop points down to the crossbar.
        float width=.075*clamp(1.+.42*y-.18*y*y,.46,1.18);
        float hollow=length(vec2(p.x/width,y));
        float light=1.-smoothstep(.42,1.32,hollow);
        float radius=length(p);
        float haze=exp(-radius*3.1)*.49+exp(-radius*9.5)*.51;
        float edge=dot(screen,screen);
        vec2 flow=screen*vec2(.21,.14)+breath*vec2(.022,.008);
        float silk=texture2D(grain,flow).g-.5;
        float halo=warmth*(.13+.73*haze+.72*light)*(.94+.06*breath);
        float amber=clamp(.19*edge+.23*screen.y+.15*silk+.09,0.,1.);
        vec3 gold=mix(vec3(1.,.945,.755),vec3(.978,.61,.233),amber);
        vec3 flame=mix(vec3(1.,.66,.215),vec3(1.,.989,.835),.48*haze+.52*light);
        float veil=max(unionLight,afterglow*min(.8,edge*.49));
        gl_FragColor=vec4(mix(flame,gold,veil),mix(min(1.,halo),1.,veil));
      }`
  }));
  veil.name='Breath light';
  veil.frustumCulled=false;
  veil.renderOrder=100;
  veil.visible=false;
  scene.add(veil);
  const ease=T.MathUtils.smootherstep;
  return (time:number, anchor:T.Vector3, enabled:boolean, reduced:boolean)=>{
    veil.visible=enabled && time>287 && time<305;
    if(!veil.visible) return;
    centre.copy(anchor);
    const reveal=ease(time,RECEPTION+.35,RECEPTION+4.9);
    const fill=ease(time,290.6,RECEPTION);
    const rhythm=reduced ? 0 : Math.sin((time-287)*1.43);
    phase.set(ease(time,287,290.9)*(1-ease(time,RECEPTION,RECEPTION+.3)),fill*(1-reveal),
      .33*reveal*(1-ease(time,299,305)),rhythm);
  };
}
