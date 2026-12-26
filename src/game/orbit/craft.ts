import * as T from 'three';
import type { Target } from '../flight';
import { BALLOON_OFFSET_Y } from '../flight';

// One draw per visible beacon. A dark outer rail keeps the enamel legible
// over sunlit terrain. Blue ellipses retain the old balloon collision volume.
export function beacons() {
  const geo = new T.PlaneGeometry(2, 2);
  const materials = [false, true].map(
    (blue) =>
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
        uniforms: { enamel: { value: blue ? new T.Vector3(0.13, 0.74, 1) : new T.Vector3(1, 0.74, 0.29) } },
        vertexShader: `varying vec2 p;varying float distanceToEye;
      void main(){
        p=position.xy;vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;distanceToEye=-v.z;
      }`,
        fragmentShader: `varying vec2 p;varying float distanceToEye;uniform vec3 enamel;
      void main(){
        float r=length(p);
        float aa=fwidth(r);
        float a=atan(p.y,p.x);
        float ticks=abs(cos(6.*a));
        float w=max(.035,aa*.69);
        float d=abs(r-.82);
        float rail=1.-smoothstep(w+aa*.39,w+.039+aa,d);
        float band=1.-smoothstep(w*.72,w+aa*.42,d);
        float studs=smoothstep(.988,1.,ticks);
        vec3 col=mix(vec3(.045,.074,.11),enamel,band*(1.-smoothstep(.88,.96,ticks)));
        col+=vec3(.85,.96,1.)*studs*(1.-smoothstep(.026,.08+aa,d));
        col+=enamel*.54*(1.-smoothstep(.004,.012+aa,abs(r-.91)));
        float fade=(1.-smoothstep(205.,340.,distanceToEye))*smoothstep(1.,9.,distanceToEye);
        gl_FragColor=vec4(col,max(rail,1.-smoothstep(.012,.024+aa,abs(r-.91)))*fade);
      }`,
      }),
  );
  return (parent: T.Group, target: Target) => {
    const special = target.kind === 'balloon';
    const hoop = new T.Mesh(geo, materials[special ? 1 : 0]);
    hoop.name = special ? 'blue-beacon' : 'orbital-beacon';
    hoop.position.y = special ? (target.balloonOffsetY ?? BALLOON_OFFSET_Y) : 0;
    hoop.scale.set(
      (target.bonus ? 13 : special ? 7 : 6.5) / 0.82,
      (target.bonus ? 17 : special ? 9 : 6.5) / 0.82,
      1,
    );
    hoop.renderOrder = 3;
    parent.add(hoop);
  };
}

export function suit(bike: T.Group) {
  bike.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    if (part.material.name === 'rider-jersey') part.material.color.setHex(0xe4e5e2);
    if (part.material.name === 'rider-skin') part.material.color.setHex(0x697984);
    if (part.material.name === 'team-accent') part.material.color.setHex(0xd99450);
  });
  const shell = new T.MeshStandardMaterial({ color: 0xf9f4e3, roughness: 0.36, metalness: 0.18 });
  const gold = new T.MeshStandardMaterial({ color: 0xf8af4e, metalness: 0.48, roughness: 0.32 });
  const visor = new T.MeshStandardMaterial({ color: 0x172b3b, metalness: 0.57, roughness: 0.18 });
  const sphere = new T.SphereGeometry(1, 24, 16);
  const helmet = new T.Mesh(sphere, shell);
  helmet.scale.set(0.352, 0.36, 0.38);
  helmet.position.set(0, 2.73, -0.14);
  bike.add(helmet);
  const shield = new T.Mesh(sphere, visor);
  shield.scale.set(0.36, 0.246, 0.36);
  shield.position.set(0, 2.73, -0.22);
  bike.add(shield);
  const band = new T.Mesh(new T.TorusGeometry(0.35, 0.023, 6, 36), gold);
  band.position.set(0, 2.69, -0.14);
  band.rotation.x = Math.PI / 2;
  bike.add(band);
  const pack = new T.Mesh(new T.BoxGeometry(0.51, 0.55, 0.18), visor);
  pack.position.set(0, 2.18, 0.39);
  pack.rotation.x = -0.31;
  bike.add(pack);
  const wheel = new T.Mesh(new T.TorusGeometry(0.095, 0.021, 6, 24), gold);
  wheel.name = 'winged-wheel';
  wheel.position.z = 0.103;
  pack.add(wheel);
  const bar = new T.BoxGeometry(1, 1, 1);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const feather = new T.Mesh(bar, gold);
      feather.position.set(s * (0.161 - 0.009 * i), 0.071 - i * 0.042, 0.106);
      feather.scale.set(0.139 - i * 0.026, 0.022, 0.021);
      feather.rotation.z = s * 0.21;
      pack.add(feather);
    }
  const lamp = new T.Mesh(bar, new T.MeshBasicMaterial({ color: 0xa1edff }));
  lamp.position.set(0, -0.183, 0.103);
  lamp.scale.set(0.21, 0.02, 0.02);
  pack.add(lamp);
}
