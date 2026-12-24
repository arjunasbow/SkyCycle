import { describe, expect, it } from 'vitest';
import { collectTargets, initialFlight } from '../flight';
import { initialRace, racePosition, stepRace } from '../race';
import { initialValleyCompanion, stepValleyCompanion } from '../valley-companion';
import { amberCourse, courseDistance, FLIGHT_LENGTH, flightLine, flightPose, flyAmber, flypast, loopFlight, OFFICIAL_LINE, PASS, pelotonDistance, roadProjection, SCENE_SCALE } from './course';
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
  it('projects distance without changing timing or classification, even in the parade', () => {
    for(const effort of [.3,1,1.5]) {
      const race=initialRace();
      for(let i=0;i<18003;i++) stepRace(race,effort,'moderate',1/60,true);
      const saved = structuredClone(race);
      expect(roadProjection(race).distance).toBeCloseTo(race.distance*SCENE_SCALE);
      const arrival = roadProjection(race,6.7);
      expect(arrival.distance).toBe(OFFICIAL_LINE);
      expect(racePosition(arrival)).toBe(racePosition(race));
      expect(race).toEqual(saved);
      expect(race.elapsed).toBe(300);
    }
  });
  it('clears the architecture, earns a robin and reaches the lake on reference power', () => {
    const f=initialFlight(), t=amberCourse(), bird=initialValleyCompanion();
    let blue=0, gold=0, balloons=0;
    for (let i=0;i<18000;i++) {
      const previous={...f};
      flyAmber(f, {steer:0,pitch:0}, 1, 1/60, true, t);
      collectTargets(previous,f,t,hit=>{
        if(hit.target.blue) { blue++; expect(hit.points).toBe(200); }
        else if(hit.target.kind==='balloon') { balloons++; expect(hit.points).toBe(250); }
        else { gold++; expect(hit.points).toBe(100); }
      });
      stepValleyCompanion(bird,previous,f,t,1/60);
      if(i===1700) expect(bird.earned).toBe(false);
      if(i===1900) expect(bird.earned).toBe(true);
    }
    expect(blue).toBeGreaterThan(5);
    expect(gold).toBeGreaterThan(20);
    expect(balloons).toBeGreaterThan(1);
    expect(bird.earned).toBe(true);
    expect(courseDistance(f)).toBeGreaterThan(PASS.lake);
    expect(-flightPose(f).z).toBeGreaterThan(4900);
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
