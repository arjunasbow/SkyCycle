import * as THREE from 'three';
import type { Quality } from '../world';
import { RIDER_LANES, type RaceState } from '../race';
import { clamp } from '../flight';
import { roadAt, ease, mix } from './geography';
import { CRANK, HUB, WHEEL, jerseyMaterial, riderModel, teams } from './peloton-model';

const tau = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);

// One small, softly filtered footprint. The two wheels touch the road in
// the same places at every grade, even when shadow mapping is disabled.
function makeContact() {
  const size = 64, rgba = new Uint8Array(size*size*4);
  for (let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const x = (i + .5)/size - .5, z = (j + .5)/size - .5;
    const edge = Math.exp(-x*x*15 - z*z*21);
    const wheels = Math.exp(-x*x*164 - (Math.abs(z) - .505/2.05)**2*195);
    const k = (j*size+i)*4;
    rgba[k] = rgba[k+1] = rgba[k+2] = 255;
    rgba[k+3] = 99*edge + 137*wheels;
  }
  const map = new THREE.DataTexture(rgba,size,size);
  map.needsUpdate = map.generateMipmaps = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  const geometry = new THREE.PlaneGeometry(.96,2.05).rotateX(-Math.PI/2);
  const material = new THREE.MeshBasicMaterial({ color:0x101928, map, transparent:true, depthWrite:false });
  return { geometry, material };
}

type Effort = 'cruise' | 'recover' | 'attack';

/** Resolve an elbow or a knee on a two-link chain. The perpendicular
 * bend is in the pedalling plane so the ankle can track the crank exactly. */
function bend(at: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, length: number, sign: number) {
  const dy = b.y-a.y, dz = b.z-a.z;
  const q = sign * Math.sqrt(Math.max(0,length**2 - .25*a.distanceToSquared(b))) / Math.max(.001,Math.hypot(dy,dz));
  at.set((a.x+b.x)*.5, (a.y+b.y)*.5 - dz*q, (a.z+b.z)*.5 + dy*q);
}

function rider(index: number, near: boolean, scale: number, jersey: THREE.Material, contact: ReturnType<typeof makeContact>) {
  const bike = new THREE.Group(), lean = new THREE.Group();
  bike.name = index ? 'amber-opponent-' + index : 'amber-player';
  bike.scale.setScalar(scale);
  bike.add(lean);
  const rig = riderModel(lean,index,near,jersey);
  const patch = new THREE.Mesh(contact.geometry,contact.material);
  patch.position.y = .012;
  patch.name = 'bike-contact-shadow';
  bike.add(patch);

  const axis = new THREE.Vector3(), shoulder = new THREE.Vector3(), elbow = new THREE.Vector3(), glove = new THREE.Vector3();
  const hip = new THREE.Vector3(), knee = new THREE.Vector3(), ankle = new THREE.Vector3(), neck = new THREE.Vector3();
  const link = (bone: THREE.Bone, start: THREE.Vector3, end: THREE.Vector3, length: number) => {
    axis.subVectors(end,start);
    bone.scale.y = axis.length()/length;
    bone.position.copy(start);
    bone.quaternion.setFromUnitVectors(up,axis.normalize());
  };
  let pedal = index * 1.383 + .55, stand = 0, rest = 0, glance = 0, sip = -100, last = -Infinity;
  let nextDrink = 28 + (index * 27) % 70;
  function pose(distance: number, lane: number, speed: number, time: number, dt: number,
      cadence: number | undefined, effort: Effort, turn: number, reduced: boolean, fly: boolean) {
    if (time < last) {
      stand = rest = glance = 0;
      pedal = index * 1.383 + .55;
      sip = -100; nextDrink = 28 + (index * 27) % 70;
    }
    const p = roadAt(distance,lane);
    bike.position.set(p.x,p.y+.004,p.z);
    bike.rotation.set(Math.atan(p.grade),-p.heading,0,'YXZ');
    const active = ease(.2,3.8,speed), attack = effort === 'attack';
    const sprint = active * Math.max(ease(.042,.073,p.grade), attack ? .91 : 0);
    const rpm = cadence !== undefined && Number.isFinite(cadence) ? clamp(cadence,0,150)
      : clamp(speed*(10.7 + index * .29 + (attack ? 1.7 : 0) + Math.max(0,p.grade)*16),0,126);
    if (fly) {
      pedal = distance * (1.2 + index * .024) / scale + index * 1.88;
      stand = sprint;
    } else if (dt > 0) {
      const dtSafe = Math.min(dt,.1);
      const blend = 1 - Math.exp(-dtSafe * 3);
      if (time >= nextDrink && !reduced && !attack && active > .9 && Math.abs(p.grade)<.035 && Math.abs(p.curvature)<.013) {
        sip = time;
        nextDrink = time + 82 + index * 5;
      }
      pedal = (pedal + rpm*dtSafe*tau/60)%tau;
      stand += ((time-sip < 4.9 ? 0 : sprint)-stand)*blend;
      rest += ((effort === 'recover' ? 1 : 0)-rest)*blend;
      glance += (turn-glance)*blend;
    }
    last = time;
    const t = reduced ? -1 : time-sip;
    const reach = ease(0,.62,t) - ease(4.01,4.78,t);
    const lift = ease(.65,1.56,t) - ease(3.12,3.99,t);
    const drink = ease(1.48,2,t) - ease(2.69,3.12,t);
    const amplitude = reduced ? .2 : 1;
    const stride = Math.sin(pedal) * active * amplitude;
    const leanIn = Math.atan(p.curvature * speed * speed / 9.81);
    lean.rotation.z = -clamp(leanIn,-.20,.20) * (reduced ? .44 : 1) + stride*(.008 + .034*stand);
    bike.userData.crankPhase = pedal;
    bike.userData.cadence = rpm;
    bike.userData.standing = stand;
    bike.userData.drinking = lift;
    for (let i=0;i<2;i++) {
      const wheel = rig.wheels[i];
      wheel.position.set(0,WHEEL,i===0 ? -.505 : .505);
      wheel.rotation.x = -distance/(scale*WHEEL);
    }
    rig.crank.position.set(0,HUB,.085);
    rig.crank.rotation.x = -pedal;

    const rock = stride * (.011 + stand*.026), dip = (reach-lift)*.35;
    const fatigue = ease(70,270,time) * .039;
    const tilt = -.904 + .089*rest + .123*lift + fatigue - .139*stand - dip
      + active*amplitude*(.008*Math.sin(time*2.7 + index) + .007*Math.sin(pedal*2));
    rig.body.position.set(-rock,1.045 + stand*.062 + Math.abs(rock)*.6,.263 - stand*.146);
    rig.body.rotation.set(tilt, -.034*stride, -.033*stride - dip*.39, 'YXZ');
    neck.set(0,.52,-.027).applyQuaternion(rig.body.quaternion).add(rig.body.position);
    rig.helmet.position.set(neck.x + .028*reach, neck.y+.145 + .018*drink, neck.z-.143);
    rig.helmet.rotation.set(-.159 + .204*drink - .13*dip + .019*Math.sin(pedal*2)*amplitude,
      -clamp(p.curvature*6,-.19,.19) + glance*.67*amplitude - reach*.19,
      stride*.019 - reach*.075, 'YXZ');
    link(rig.collar,neck,rig.helmet.position,.204);

    // From a seat-tube cage, the right hand lifts the bottle clear of
    // the bars, then brings the spout to the mouth before returning it.
    const tip = .19 + lift*1.52 + drink*.41;
    const mouth = rig.helmet.position;
    rig.bottle.rotation.set(tip,.09*lift,-.066*lift,'YXZ');
    rig.bottle.position.set(.007 + .058*lift + .238*Math.sin(lift*Math.PI),
      mix(.587,mouth.y-.069-.109*Math.cos(tip),lift),
      mix(.086,mouth.z-.101-.109*Math.sin(tip),lift) - .05*Math.sin(lift*Math.PI));

    for (let i=0;i<2;i++) {
      const s = i===0 ? -1 : 1, side = rig.limbs[i];
      shoulder.set(s*.174,.49,0).applyQuaternion(rig.body.quaternion).add(rig.body.position);
      glove.set(s*.208,.95,-.556);
      if (s>0 && reach) {
        glove.lerp(rig.bottle.position,reach);
        glove.x += .048*reach + .112*Math.sin(reach*Math.PI);
        glove.y += .041*reach;
      }
      bend(elbow,shoulder,glove,.324,-1);
      elbow.x += s*(.044 + stand*.016);
      link(side.upper,shoulder,elbow,.324);
      link(side.lower,elbow,glove,.324);

      const phase = pedal + (i===0 ? Math.PI : 0);
      const y = HUB + CRANK*Math.cos(phase), z = .085 - CRANK*Math.sin(phase);
      side.shoe.position.set(s*.132,y,z);
      side.shoe.rotation.x = -.095 - .113*Math.sin(phase) - stand*.14;
      ankle.set(s*.132,y+.088 + stand*.013,z+.094);
      hip.set(s*.091,.002,0).applyQuaternion(rig.body.quaternion).add(rig.body.position);
      bend(knee,hip,ankle,.455,1);
      link(side.thigh,hip,knee,.455);
      link(side.shin,knee,ankle,.455);
    }
  }
  return { bike, pose };
}

/** Lanes affect the drawings only. Distances, order and AI decisions
 * are always those of the simulation, including during an overtake. */
export function addPeloton(scene: THREE.Scene, quality: Quality, road: boolean) {
  const jersey = jerseyMaterial(road), contact = makeContact();
  const riders = teams.map((_,i)=>rider(i,road && (quality !== 'low' || i===0),road ? 1.54 : 1.76,jersey,contact));
  scene.add(...riders.map(r=>r.bike));
  const bike = riders[0].bike;
  // Stagger alternating sides at the grid. Keep the simulation's natural
  // meander about each rider's assigned line as the field spreads out.
  const lanes = [-4.26,5.9,1.98,-2.14,3.94];

  function update(race: RaceState, dt: number, cadence: number | undefined, reduced: boolean) {
    const t = race.elapsed;
    // A compact echelon, with daylight between handlebars even at an
    // overtake. Relative lane order is preserved for the entire ride.
    const spacing = .78 + .024*Math.sin(t*.12);
    const gaps = race.riders;
    const attack = race.speed > 7.24;
    let look = 0;
    for (let i=0;i<gaps.length;i++) {
      const other = gaps[i];
      const offset = other.distance-race.distance;
      if (offset > -4 && offset < 1 && other.speed > race.speed + .58) look = -Math.sign(lanes[i]);
    }
    riders[0].pose(race.distance,0,race.speed,t,dt,cadence,attack?'attack':'cruise',look,reduced,false);
    for(let i=0;i<gaps.length;i++){
      const r = gaps[i], rig = riders[i+1];
      // Orient the head toward a rider about to come alongside.
      let nearest = 7, glance = 0;
      for(let j=0;j<=gaps.length;j++) {
        const other = j===gaps.length ? race : gaps[j];
        const diff = other.distance - r.distance;
        if (Math.abs(diff)>=nearest || (other.speed-r.speed)*diff >= -.6) continue;
        nearest = Math.abs(diff);
        glance = Math.sign(lanes[i]-(lanes[j] ?? 0)) * (1-ease(3,7,nearest));
      }
      const lane = lanes[i]*spacing + (r.lane-RIDER_LANES[i])*.64;
      rig.pose(r.distance,lane,r.speed,t,dt,undefined,r.phase,glance,reduced,false);
    }
  }

  function flyby(distance: number, time: number, reduced: boolean) {
    for(let i=0;i<riders.length;i++) {
      const offset = (i-2.5)*3.9 + (reduced ? 0 : 1.7*Math.sin(time*.15+i));
      const lane = (i%2 ? 1 : -1)*(1.36 + .78*Math.sin(i*1.49));
      riders[i].pose(distance+offset,lane,6.6,time,0,undefined,i===5?'attack':'cruise',0,reduced,true);
    }
  }
  return { bike, update, flyby };
}
