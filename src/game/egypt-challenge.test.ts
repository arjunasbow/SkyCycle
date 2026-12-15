import { describe, expect, it } from 'vitest';
import { EgyptChallenge, routeSeconds, GATE_TIME, ASCENT_TIME } from './egypt-challenge';
import { DEFAULT_CALIBRATION } from './flight';

describe('Star challenge', () => {
  function ride() {
    const quest = new EgyptChallenge(DEFAULT_CALIBRATION);
    const pedal = (seconds:number, pace:number) => {
      for (let i=0; i<seconds*60; i++) quest.step(pace);
    };
    return {quest,pedal};
  }

  it('awards each pair once, then freezes the gate average through the finale', () => {
    const {quest,pedal}=ride();
    pedal(29,1);
    expect(quest.score).toBe(0);
    pedal(1,1);
    expect(quest.score).toBe(100);
    pedal(240,1);
    pedal(30,0);
    expect(quest).toMatchObject({columns:9, score:900, result:'chamber', percent:100});
  });

  it('allows an above-target stretch to make up for a missed pair', () => {
    const {quest,pedal}=ride();
    pedal(30,0);
    pedal(30,2);
    pedal(210,1);
    expect(quest).toMatchObject({columns:8, score:800, result:'chamber', percent:100});
  });

  it('keeps a shortfall outside the chamber even when very close', () => {
    const {quest,pedal}=ride();
    pedal(GATE_TIME,.9999);
    pedal(30,2);
    expect(quest.result).toBe('sealed');
    expect(quest.percent).toBeLessThan(100);
    expect(routeSeconds(300,quest.result)*3).toBeLessThan(839);
    expect(routeSeconds(300)).toBe(300);
  });

  it('gives the ascent bonus only once, when entering the beam', () => {
    const {quest,pedal}=ride();
    pedal(GATE_TIME,1.02);
    expect(quest).toMatchObject({result:'stars',score:900});
    pedal(ASCENT_TIME-GATE_TIME,0);
    expect(quest.score).toBe(1400);
    pedal(300-ASCENT_TIME,0);
    expect(quest).toMatchObject({percent:102,score:1400});
  });
});
