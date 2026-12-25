import { describe, expect, it } from 'vitest';
import { CIRCUIT, HALF_ROAD, MAIN_BRIDGE, MILL_BRIDGE, bridgeSpan, ground, river, roadAt, roadGap, station } from './geography';

describe('the Marienfels survey', () => {
  it('submerges both edges along the whole reach, including the tunnel and castle', () => {
    for (let u=-1850; u<8000; u+=3) {
      const {x,half}=river(u);
      for (const sign of [-1,1]) expect(ground(x+sign*(half-8),-u)).toBeLessThan(-.3);
    }
    expect(ground(180,-1600)).toBeLessThan(14);
  });
  it('uses arc length including the bends and has a seamless join', () => {
    expect(roadAt(CIRCUIT)).toEqual(roadAt(0));
    expect(roadAt(0)).toMatchObject({ x: 150, y: 7, z: -1020 });
    for (let d = -15; d <= CIRCUIT; d += 7) {
      const a = roadAt(d), b = roadAt(d + 1);
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeCloseTo(1, 3);
      expect(Math.abs(a.curvature)).toBeLessThan(.028);
      expect(Math.abs(a.grade)).toBeLessThan(.12);
      expect(roadGap(a.x, a.z)).toBeLessThan(.06);
      expect(roadGap(...xz(roadAt(d, HALF_ROAD)))).toBeCloseTo(HALF_ROAD, 1);
      if (bridgeSpan(a.x, -a.z)) continue;
      expect(ground(a.x, a.z)).toBeCloseTo(a.y - .2, 1);
      for (const lane of [-HALF_ROAD, HALF_ROAD]) {
        const verge = roadAt(d, lane);
        expect(ground(verge.x, verge.z)).toBeLessThan(verge.y);
      }
    }
  });
  it('keeps both decks clear over the water and the quay aligned with the abbey', () => {
    for (const [m, x, u, y] of [[MILL_BRIDGE,-18,680,18.5],[MAIN_BRIDGE,0,1460,13]]) {
      const p = roadAt(m);
      expect(p.x).toBeCloseTo(x);
      expect(p.z).toBeCloseTo(-u);
      expect(p.y).toBeCloseTo(y);
      expect(river(u).x).toBe(x);
      expect(ground(x, -u)).toBeLessThan(0);
    }
    expect(station(150,-910)).toBeCloseTo(110);
    expect(ground(168,-970)).toBeCloseTo(6.8);
    expect(ground(331,-1080)).toBeCloseTo(80);
    expect(ground(160,-2995)).toBeGreaterThan(110);
    expect(ground(210,-1810)).toBeLessThan(1);
  });
});
function xz(p: {x:number;z:number}): [number, number] { return [p.x, p.z]; }
