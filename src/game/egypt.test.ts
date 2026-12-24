import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { DEFAULT_RIDE_SECONDS } from './flight';
import { createEgypt, egyptChapter, egyptFov, egyptView } from './egypt';
import { COLUMN_COUNT, COLUMN_SECONDS, routeSeconds } from './egypt-challenge';
import { HORIZON_END, RECEPTION } from './egypt-view';
import { RideFrames } from './egypt-diagnostics';

describe('Akhetaten', () => {
  it('rides north, rounds the bank and continues east on the ground', () => {
    const eye = new Vector3(), look = new Vector3(), chapters = new Set<string>();
    const prev=new Vector3();
    for (let t = 0; t <= DEFAULT_RIDE_SECONDS; t += .25) {
      egyptView(t, eye, look);
      if(t>0 && t<=33) expect(prev.x-eye.x).toBeCloseTo(.75);
      if(t>100/3 && t<=286) expect(eye.z).toBeLessThan(prev.z);
      if(t>0 && t<=60) expect(eye.distanceTo(prev)).toBeCloseTo(.75,1);
      if(t>286) expect(eye).toEqual(prev);
      expect(eye.y).toBe(2.05);
      if(t<=33) expect(look.x).toBeLessThan(eye.x);
      else expect(look.z).toBeLessThan(eye.z);
      prev.copy(eye);
      chapters.add(egyptChapter(t));
    }
    expect([...chapters]).toEqual(['The Nile', 'The Procession', 'The Old Gods', 'The Horizon', 'The Aten']);
    expect(eye.z).toBe(-852);
  });

  it('keeps the stelae and temple approach straight down the middle', () => {
    const eye=new Vector3(), look=new Vector3();
    for(const reduced of [true,false]){
      for(let t=180;t<=260;t+=.25) {
        egyptView(t,eye,look,'riding',reduced);
        expect(eye.x).toBe(0);
        expect(eye.y).toBe(2.05);
        expect(eye.z).toBeCloseTo(-3*t);
        expect(look.x).toBeCloseTo(0);
        expect(look.z).toBeLessThan(eye.z);
      }
    }
  });

  it('keeps the gate in front of riders below goal and the open court in view', () => {
    const eye = new Vector3(), look = new Vector3();
    egyptView(routeSeconds(300,'sealed'),eye,look,'sealed');
    expect(-eye.z).toBeGreaterThan(810);
    expect(-eye.z).toBeLessThan(839);
    expect(look.y).toBeGreaterThan(eye.y);
    expect(eye.y).toBe(2.05);
    egyptView(RECEPTION,eye,look,'chamber');
    expect(-eye.z).toBeGreaterThan(839);
    expect(eye.y).toBeLessThan(4);
  });

  it.each(['chamber','stars'] as const)('rises only after reception and holds the horizon for %s', result => {
    for(const reduced of [true,false]){
      const eye = new Vector3(), look = new Vector3(), prev = new Vector3();
      for(let t=0;t<RECEPTION;t+=.25) {
        egyptView(t,eye,look,result,reduced);
        expect(eye.y).toBe(2.05);
      }
      egyptView(RECEPTION,prev,look,result,reduced);
      expect(prev.y).toBe(2.05);
      let crossed=false;
      for(let frame=1;frame<=1776;frame++) {
        const t=RECEPTION+frame/60;
        egyptView(t,eye,look,result,reduced);
        if(t<=304)expect(eye.y).toBeGreaterThan(prev.y);
        expect(eye.z).toBeGreaterThanOrEqual(prev.z);
        if(prev.z < -491 && eye.z >= -491){
          expect(eye.y).toBeGreaterThan(14);
          expect(eye.y).toBeLessThan(18);
          expect(Math.abs(eye.x-1)).toBeLessThan(3);
          crossed=true;
        }
        expect(eye.distanceTo(prev)).toBeLessThan(.5);
        expect(look.z).toBeLessThan(eye.z);
        if(reduced) expect(egyptFov(t,true)).toBe(55);
        prev.copy(eye);
      }
      expect(crossed).toBe(true);
      expect(eye.z).toBeCloseTo(-444);
      expect(eye.y).toBeCloseTo(20.05);
      const horizon=look.clone();
      egyptView(HORIZON_END,eye,look,result,reduced);
      expect(eye).toEqual(prev);
      expect(look).toEqual(horizon);
    }
  });

  it('crosses each lit pair on its scoring tick and hides them all in Explore', () => {
    const w=createEgypt('low');
    const eye=new Vector3(), look=new Vector3();
    for(let i=1;i<=COLUMN_COUNT;i++){
      const time=i*COLUMN_SECONDS;
      const pair=w.scene.getObjectByName('Column '+i)!;
      w.updateEgypt!(time,'riding',false,1);
      w.update(time,1,1/60);
      egyptView(time,eye,look);
      expect(pair.visible && pair.parent!.visible).toBe(true);
      expect(pair.position.x).toBeCloseTo(eye.x);
      expect(pair.position.z).toBeCloseTo(eye.z);
      expect(pair.children).toHaveLength(2);
      const across=new Vector3(1,0,0).applyQuaternion(pair.quaternion);
      expect(Math.abs(i===1 ? across.z : across.x)).toBeCloseTo(1);
      w.updateEgypt!(time,undefined,false,1);
      w.update(time,1,1/60);
      expect(pair.parent!.visible).toBe(false);
    }
    w.dispose();
  });

  it('presents all eleven hands edge-on while the three ankhs hang upright', () => {
    const w = createEgypt('medium');
    const aten = w.scene.getObjectByName('Aten')!;
    const hands = aten.children.filter(child => child.name);
    expect(hands).toHaveLength(11);
    const eye = new Vector3(), look = new Vector3();
    for (const result of ['sealed', 'chamber'] as const) {
      for (const t of [282, 286, 287]) {
        const route = routeSeconds(t, result);
        w.updateEgypt!(t, result, false);
        w.update(route, 1, 1/60);
        egyptView(route, eye, look, result);
        aten.updateMatrixWorld(true);
        let ankhs = 0;
        for (const pose of hands) {
          expect(pose.visible).toBe(true);
          const [hand, ankh] = pose.children;
          const sight = eye.clone().sub(pose.position).normalize();
          const normal = new Vector3(0, 0, 1).transformDirection(hand.matrixWorld);
          expect(Math.abs(normal.dot(sight))).toBeLessThan(.35);
          if (ankh) {
            ankhs++;
            expect(new Vector3(0, 1, 0).transformDirection(ankh.matrixWorld).y).toBeGreaterThan(.98);
          }
        }
        expect(ankhs).toBe(3);
      }
    }
    w.dispose();
  });

  it.each(['low','medium','high'] as const)('restores the same scene on replay at %s', quality => {
    const w=createEgypt(quality);
    expect(w.targets).toEqual([]);
    const reset=()=>{
      w.updateEgypt!(0,'riding',false); w.update(0,0,0);
      return w.scene.children.filter(c=>c.visible).length;
    };
    const start=reset();
    const aten=w.scene.getObjectByName('Aten')!;
    const hand=aten.getObjectByName('Breath of life')!;
    expect(aten.visible).toBe(false);
    for(const result of ['sealed','stars','chamber',undefined] as const) {
      w.updateEgypt!(287,result,true); w.update(routeSeconds(287,result),0,1/60);
      expect(aten.visible && hand.visible).toBe(true);
      const earned=result==='stars'||result==='chamber';
      if(earned) {
        const pose=hand.position.clone();
        w.updateEgypt!(285.5,result,true); w.update(285.5,0,1/60);
        expect(hand.position.distanceTo(pose)).toBeLessThan(1e-6);
        expect(egyptFov(286)).toBe(egyptFov(288));
      }
      const light=w.scene.getObjectByName('Breath light')!;
      expect(hand.position.z > -880).toBe(earned);
      w.updateEgypt!(291,result,true); w.update(routeSeconds(291,result),0,1/60);
      expect(light.visible).toBe(earned);
      expect(hand.visible).toBe(true);
      if(earned) {
        const eye=new Vector3(), look=new Vector3();
        egyptView(291,eye,look,result,true);
        const loop=hand.children[1].localToWorld(new Vector3(0,-.157,0));
        expect(loop.distanceTo(eye)).toBeLessThan(2);
        expect(loop.sub(eye).normalize().dot(look.sub(eye).normalize())).toBeCloseTo(1,6);
      }
      // Even at the closed door the gesture finishes on the five-minute clock.
      w.updateEgypt!(300,result,true); w.update(routeSeconds(300,result),0,1/60);
      expect(hand.visible).toBe(!earned);
      w.updateEgypt!(315,result,true); w.update(routeSeconds(315,result),0,1/60);
      const sail=w.scene.getObjectByName('Homeward sail')!;
      expect(sail.parent!.visible).toBe(earned);
      expect(sail.position.z).toBe(-491);
      expect(reset()).toBe(start);
      expect(light.visible).toBe(false);
      expect(aten.visible).toBe(false);
    }
    w.dispose();
    expect(w.scene.children).toHaveLength(0);
  });
});

it('reports frame gaps over active windows and excludes pauses',()=>{
  const stats=new RideFrames();
  for(let i=1;i<=501;i++)stats.sample(i*20);
  stats.pause();
  stats.sample(99999);stats.sample(100039);stats.sample(100099);
  expect(stats.summary()).toContain('worst 10 s 50.0 fps · 2 over 34 ms · 1 over 50 ms · peak 60 ms');
});
