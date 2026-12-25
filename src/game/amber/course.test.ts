import { describe, expect, it } from 'vitest';
import { collectTargets, initialFlight } from '../flight';
import { initialRace, racePosition, stepRace } from '../race';
import { initialValleyCompanion, stepValleyCompanion } from '../valley-companion';
import { amberCourse, courseDistance, FLIGHT_LENGTH, flightLine, flightPose, flyAmber, flypast, loopFlight, OFFICIAL_LINE, PASS, pelotonDistance, roadProjection, SCENE_SCALE } from './course';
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
  it('keeps the finish camera under the arch until it clears the banner', () => {
    const line=roadAt(OFFICIAL_LINE);
    for(const dynamic of [true,false]) {
      let crossed=false;
      for(let tick=360;tick<=630;tick++) {
        const time=tick/60, visual=roadProjection(initialRace(),time);
        const {eye}=ridingView(visual,dynamic,time);
        if(Math.abs(eye.z-line.z)<2) {
          expect(eye.y-line.y).toBeLessThan(4);
          crossed=true;
        }
      }
      expect(crossed).toBe(true);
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
