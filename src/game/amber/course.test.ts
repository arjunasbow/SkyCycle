import { describe, expect, it } from 'vitest';
import { collectTargets, initialFlight } from '../flight';
import { initialRace, racePosition, stepRace, stepRoadRide, type RoadRide } from '../race';
import { initialValleyCompanion, stepValleyCompanion } from '../valley-companion';
import { amberCourse, courseDistance, FLIGHT_LENGTH, flightLine, flightPose, flyAmber, flypast, loopFlight, LAP_METRES, START_STATION, OFFICIAL_LINE, PASS, pelotonDistance, roadProjection, SCENE_SCALE } from './course';
import { flyingLabel, flyingView, ridingLabel, ridingView } from './view';
import { CIRCUIT, ground, MAIN_BRIDGE, roadAt } from './geography';

describe('the two views of Amber Valley', () => {
  it('flies a closed return journey with altitude over the entire survey', () => {
    const start = flightLine(0);
    expect(flightLine(FLIGHT_LENGTH)).toEqual(start);
    for (let d=0; d<FLIGHT_LENGTH; d+=6) {
      const p=flightLine(d), q=flightLine(d+1);
      expect(p.y - ground(p.x,p.z)).toBeGreaterThan(1);
      expect(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)).toBeCloseTo(1,2);
    }
    const f = initialFlight();
    f.elapsed=800; f.z -= FLIGHT_LENGTH+3;
    expect(loopFlight(f)).toBe(true);
    expect(courseDistance(f)).toBeCloseTo(3);
    expect(f.elapsed).toBe(800);
  });
  it('stages the same encounter over the actual road on every lap', () => {
    for (const lap of [0,1,7]) {
      const distance = MAIN_BRIDGE + lap*CIRCUIT;
      const road = roadAt(distance), crossing = flypast(distance);
      expect(crossing.visible).toBe(true);
      const air = flightLine(crossing.s);
      expect(pelotonDistance(crossing.s)).toBeCloseTo(MAIN_BRIDGE);
      expect(air.x).toBeCloseTo(road.x,1);
      expect(air.z).toBeCloseTo(road.z,1);
      expect(air.y-road.y).toBeCloseTo(10,1);
    }
  });
  it.each([0,.9,1,1.3])('locks one lap at the first front wheel for effort %s', effort => {
    const race=initialRace(LAP_METRES);
    const start=roadProjection(race);
    expect(start.riders.every(r=>r.distance===start.distance)).toBe(true);
    for(let i=0;i<24000&&!race.winner;i++) stepRace(race,effort,'moderate',1/60);
    expect(race.winner).toBeTruthy();
    expect(race.winner==='You').toBe(effort===1.3);
    if(effort<1)expect(race.elapsed).toBeGreaterThan(300);
    else expect(race.elapsed).toBeLessThan(300);
    const snap=structuredClone(race);
    const atLine=roadProjection(race);
    const first=Math.max(atLine.distance,...atLine.riders.map(r=>r.distance));
    expect(first + .848*SCENE_SCALE).toBeCloseTo(CIRCUIT+OFFICIAL_LINE,6);
    expect(first-START_STATION).toBeCloseTo(CIRCUIT,6);
    for(let i=0;i<600;i++) stepRace(race,1.5,'challenging',1/60);
    expect(racePosition(roadProjection(race,3))).toBe(racePosition(snap));
    expect(race).toEqual(snap);
    for(const dynamic of [true,false]){
      const {eye}=ridingView(atLine,dynamic,0);
      expect(Math.abs(eye.z-roadAt(OFFICIAL_LINE).z)).toBeGreaterThan(10);
    }
  });

  it.each([1,2,3,4,5])('finishes only on lap %i and keeps the photo through the cool down', laps=>{
    const ride:RoadRide=initialRace(laps*LAP_METRES);
    const target=laps*300;
    for(let lap=1;lap<=laps;lap++) {
      while(ride.distance<lap*LAP_METRES-1 && !ride.winner && ride.elapsed<target)
        stepRoadRide(ride,1.5,'moderate',1/60,target);
      expect(ride.winner).toBeUndefined();
      const frame=ridingView(roadProjection(ride),false,0);
      expect(frame.fov).toBe(lap===laps?49:60);
    }
    for(let i=0;i<60&&!ride.photo;i++) stepRoadRide(ride,1.5,'moderate',1/60,target);
    expect(ride.winner).toBe('You');
    const photo=structuredClone(ride.photo!);
    expect(photo.distance).toBeCloseTo(laps*LAP_METRES);
    expect(photo.elapsed).toBeLessThan(target);
    for(let i=0;i<60*(target-photo.elapsed)+2;i++) stepRoadRide(ride,0,'moderate',1/60,target);
    expect(ride.elapsed).toBe(target);
    expect(ride.speed).toBeCloseTo(0);
    expect(ride.distance).toBeGreaterThan(photo.distance);
    expect(ride.riders.some(r=>r.distance>ride.distance)).toBe(true);
    expect(racePosition(ride)).toBe(1);
    expect(ride.photo).toEqual(photo);
    expect(ridingView(roadProjection(ride),false,0).fov).toBe(60);
    expect(ridingView(roadProjection(photo,3.8),false,3.8).fov).toBe(58);
  });

  it('allows the race to run past the target and adds no cool down after a late finish',()=>{
    const ride:RoadRide=initialRace(2*LAP_METRES);
    for(let i=0;i<60*900&&!ride.winner;i++) stepRoadRide(ride,.7,'gentle',1/60,600);
    expect(ride.photo?.elapsed).toBeGreaterThan(600);
    const snap=structuredClone(ride);
    stepRoadRide(ride,1,'gentle',1/60,600);
    expect(ride).toEqual(snap);
  });

  it('uses the earliest crossing within one tick even if another rider ends the tick farther ahead',()=>{
    const race=initialRace(LAP_METRES);
    race.distance=LAP_METRES-.01;
    race.speed=2;
    race.riders[0].distance=LAP_METRES-.07;
    race.riders[0].speed=8;
    stepRace(race,0,'moderate',1/60);
    expect(race.winner).toBe('You');
    expect(race.elapsed).toBeLessThan(.006);
    expect(race.distance).toBeCloseTo(LAP_METRES);
    expect(race.riders[0].distance).toBeLessThan(LAP_METRES);
  });

  it('lets the group keep riding through the stripe',()=>{
    const race=initialRace();
    for(let i=0;i<19800;i++) stepRace(race,1,'moderate',1/60);
    expect(race.distance).toBeGreaterThan(LAP_METRES);
    expect(race.winner).toBeUndefined();
  });

  it('ends the arcade targets at the castle and leaves the scenic loop intact', () => {
    const targets = amberCourse(true);
    expect(targets.length).toBe(27);
    expect(targets.every(t => !t.bonus && 110-t.z < PASS.exit)).toBe(true);
    expect(targets.at(-1)).toMatchObject({kind:'ring',blue:true});
    expect(-flightLine(110-targets.at(-1)!.z).z).toBeCloseTo(3060, 0);
    expect(amberCourse().some(t => t.bonus && 110-t.z > PASS.lake)).toBe(true);
    expect(ridingLabel(1110)).toBe('Fuchsenwald');
  });

  it('leaves the first target unclaimed until the rider pedals', () => {
    const f=initialFlight(), targets=amberCourse(true);
    for(let i=0;i<1800;i++) flyAmber(f,{steer:0,pitch:0},0,1/60,true,targets,true);
    expect(courseDistance(f)).toBe(0);
  });

  it.each([.75,.9,1,1.25])('reaches the lakeside village at five minutes at %s effort', effort => {
    const f=initialFlight(), targets=amberCourse(true);
    let lastHit=0;
    for(let i=0;i<18000;i++) {
      const prev={...f};
      flyAmber(f,{steer:0,pitch:0},effort,1/60,true,targets,true);
      if(collectTargets(prev,f,targets)) lastHit=f.elapsed;
    }
    const clean = targets.every(t=>t.hit);
    expect(clean).toBe(effort===.9 || effort===1);
    expect(lastHit).toBeLessThan(221);
    expect(courseDistance(f)).toBeCloseTo(PASS.village,2);
    expect(flyingLabel(f)).toContain('St. Leonhard');
    expect(flyingLabel(f,6,clean)).toBeUndefined();
    expect(flyingLabel(f,12,clean)).toBe(clean ? 'The Way Home' : undefined);
    expect(flyingLabel(f,18,clean)).toBeUndefined();
    const end=flyingView(f,false), next=flyingView(f,false,.001,clean);
    expect(next.rider.x).toBeCloseTo(end.rider.x,1);
    expect(next.rider.y).toBeCloseTo(end.rider.y,1);
    expect(next.rider.z).toBeCloseTo(end.rider.z,1);
    expect(flyingView(f,false,12,clean).lift).toBe(clean?1:0);
  });

  it('shows St. Leonhard even when a late arrival needs a dissolve', () => {
    const f=initialFlight();
    f.elapsed=300;
    expect(flyingView(f,true,2,true).veil).toBe(1);
    expect(flyingView(f,true,2,false).rider.z).toBeCloseTo(-4650,0);
    expect(flyingView(f,true,12,true).lift).toBe(1);
  });

  it('keeps reference targets in the openings, in both directions', () => {
    const course = amberCourse();
    for(const [s,x,y] of [[PASS.mill,-18,6.4],[PASS.rail,210,19],[PASS.gate,160,169],[PASS.returnMill,-18,6.4]]) {
      const p = flightLine(s);
      expect(p.x).toBeCloseTo(x,1);
      expect(p.y).toBeCloseTo(y,1);
      expect(course.some(t=>t.blue && Math.abs(110-t.z-s)<.01)).toBe(true);
    }
  });
});
