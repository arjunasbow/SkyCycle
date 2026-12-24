import { MathUtils, type Vector3 } from 'three';
import { GATE_TIME, type EgyptResult } from './egypt-challenge';

export const EGYPT_SPEED = 3;
const s = MathUtils.smoothstep;
// The workout and the points clock end at 300 s. Only the picture continues.
export const HORIZON_END = 326;
export const RECEPTION = 293.4;
export function receivesLife(result?: EgyptResult) {
  return result === 'chamber' || result === 'stars';
}
export function liftAt(t: number, result?: EgyptResult) {
  return receivesLife(result) ? MathUtils.smootherstep(t, RECEPTION, 305) : 0;
}

// Looking east down the temple axis (-Z), north is left (-X).
// Riverside scenery uses local coordinates along the bank, then a quarter
// circle joins its towpath to the avenue at exactly the same riding speed.
const turn = 100, radius = 36;
export const BANK_ORIGIN = turn + radius;
export const AVENUE = turn + radius*Math.PI/2;
export const EAST_BANK = AVENUE - radius + 12;
export function bank(d: number) {
  return -12 + (8 + 8*Math.cos((d+20)/31))*(1-s(d,76,turn));
}
export function heading(d:number) {
  return MathUtils.clamp((d-AVENUE)/radius,-Math.PI/2,0);
}
export function roadX(d:number) {
  return d<turn ? BANK_ORIGIN-d : radius*(1-Math.cos(heading(d)));
}
export function roadEast(d:number) {
  return d<turn ? EAST_BANK+bank(d) : d<AVENUE ? AVENUE+radius*Math.sin(heading(d)) : d;
}
export function returnToRiver(t:number) {
  return MathUtils.smootherstep(t,RECEPTION,323);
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
  const west = ascent>0 ? returnToRiver(t) : 0;
  const settle = ascent>0 ? MathUtils.smootherstep(t,304,315) : 0;
  const x = roadX(d) + 4.5 * (s(d,544,584)-s(d,590,628)) * motion + ascent*(26*motion*(1-settle)+settle*2) + 10*s(t,316,323)*ascent;
  const outer = outside ? s(t,270,276.8) : 0;
  const y = 2.05 + ascent*((reduced ? 44 : 79)*(1-settle)+settle*(14+4*s(t,316,323)));
  // Long, held changes of attention. Angles in degrees relative to the causeway.
  const pan = -114 + 67*s(d,3,48) - 35*s(d,49,89) + 82*s(d,88,163);
  const yaw = (pan + motion*(8*(s(d,182,201)-s(d,208,239)) - 9*(s(d,285,308)-s(d,314,343))
    - 19*(s(d,543,590)-s(d,596,642)) + 11*(s(d,633,655)-s(d,662,693))
    - 9*(s(d,729,744)-s(d,749,767)) - 7*ascent*(1-settle))) * Math.PI/180;
  const tilt = -3 + 8*(s(d,16,51)-s(d,56,89)) + 6*s(d,85,172) + 11*(s(d,216,248)-s(d,249,276))
    + 7*(s(d,297,330)-s(d,330,358)) + 16*(s(d,367,410)-s(d,422,485))
    - 3*s(d,476,530) + 6*(s(d,548,591)-s(d,596,626)) + 9*(s(d,644,692)-s(d,695,724))
    + 4*(s(d,732,757)-s(d,758,785)) + 5*s(d,786,825) + 6*s(d,831,858) + 3.8*outer;
  const angle = reduced ? tilt*.65 + 2.6*s(d,748,817) : tilt;
  const downward = (reduced ? 21 : 29)*(1-settle)+settle*(19-5*s(t,316,323));
  const pitch = (angle-downward*ascent)*Math.PI/180;
  eye.set(x,y,-roadEast(rail) + west*408);
  look.set(x+15*Math.sin(yaw), y+15*Math.tan(pitch),eye.z-15*Math.cos(yaw));
}
