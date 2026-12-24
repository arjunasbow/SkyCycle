import { MathUtils, type Vector3 } from 'three';
import { GATE_TIME, type EgyptResult } from './egypt-challenge';

export const EGYPT_SPEED = 3;
const s = MathUtils.smoothstep;
// The workout and the points clock end at 300 s. Only the picture continues.
export const HORIZON_END = 308;
export const RECEPTION = 293.4;
export function receivesLife(result?: EgyptResult) {
  return result === 'chamber' || result === 'stars';
}
export function liftAt(t: number, result?: EgyptResult) {
  return receivesLife(result) ? MathUtils.smootherstep(t, RECEPTION, 305) : 0;
}

export function bank(d: number) {
  return (-4 + 8 * Math.cos((d + 20) / 31)) * (1 - s(d, 115, 175));
}
export function egyptChapter(t: number) {
  return t < 60 ? 'The Nile' : t < 120 ? 'The Procession' : t < 180 ? 'The Old Gods'
    : t < 240 ? 'The Horizon' : 'The Aten';
}

export function egyptFov(t: number, reduced = false) {
  if (reduced) return 55;
  return 55 + 5*s(t,65,84) - 12*s(t,121,172) + 13*s(t,174,191)
    - 11*s(t,209,234) + 6*s(t,245,268) - 6*s(t,271,286);
}

// Distance along the rail eases to a near standstill in the sanctuary.
// The game's route and clock continue unaltered. All movements are reversible on reset.
export function egyptView(t: number, eye: Vector3, look: Vector3, result?: EgyptResult, reduced = false) {
  const d = t * EGYPT_SPEED;
  // Integrate a smooth velocity taper so the camera comes to rest without a cut.
  const approach = MathUtils.clamp((t-282)/4, 0, 1);
  const stop = 846 + 12*(approach - approach**3 + .5*approach**4);
  const outside = result === 'sealed' && t > GATE_TIME;
  const rail = outside ? 810 + 5*(1-Math.exp(-(d-810)/5)) : t < 282 ? d : stop;
  const ascent = liftAt(t, result);
  const motion = reduced ? .35 : 1;
  const x = bank(d) + 4.5 * (s(d,544,584)-s(d,590,628)) * motion + ascent*32*motion;
  const outer = outside ? s(t,270,276.8) : 0;
  const y = 2.05 + ascent*(reduced ? 34 : 83);
  // Long, held changes of attention. Angles in degrees relative to the causeway.
  const pan = -27 - 8*s(d,0,40) + 41*s(d,40,107) - 6*s(d,107,153);
  const yaw = (pan + motion*(8*(s(d,182,201)-s(d,208,239)) - 9*(s(d,285,308)-s(d,314,343))
    - 19*(s(d,543,590)-s(d,596,642)) + 11*(s(d,633,655)-s(d,662,693))
    - 9*(s(d,729,744)-s(d,749,767)) - 22*ascent)) * Math.PI/180;
  const tilt = -3 + 6*s(d,85,172) + 11*(s(d,216,248)-s(d,249,276))
    + 7*(s(d,297,330)-s(d,330,358)) + 16*(s(d,367,410)-s(d,422,485))
    - 3*s(d,476,530) + 6*(s(d,548,591)-s(d,596,626)) + 9*(s(d,644,692)-s(d,695,724))
    + 4*(s(d,732,757)-s(d,758,785)) + 5*s(d,786,825) + 6*s(d,831,858) + 3.8*outer;
  const pitch = ((reduced ? tilt*.65 + 2.6*s(d,748,817) : tilt) - (reduced ? 15 : 26)*ascent)*Math.PI/180;
  eye.set(x,y,-rail + ascent*(reduced ? 36 : 105));
  look.set(x+15*Math.sin(yaw), y+15*Math.tan(pitch),eye.z-15*Math.cos(yaw));
}
