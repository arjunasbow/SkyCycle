import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { DEFAULT_RIDE_SECONDS } from './flight';
import { egyptChapter, egyptView } from './egypt';
import { createWorld } from './world';

describe('Ancient Egypt', () => {
  it('travels forward for five minutes and visits each chapter only once', () => {
    const eye = new Vector3(), look = new Vector3(), chapters: string[] = [];
    let lastZ = Infinity;
    for (let t = 0; t <= DEFAULT_RIDE_SECONDS; t += .25) {
      egyptView(t, eye, look);
      expect(eye.z).toBeLessThan(lastZ);
      expect(look.z).toBeLessThan(eye.z);
      lastZ = eye.z;
      const name = egyptChapter(t);
      if (chapters[chapters.length - 1] !== name) chapters.push(name);
    }
    expect(chapters).toEqual(['Along the Nile', 'The river landing', 'Temple of the Lotus',
      'Hall of the Sun', 'Twin Sphinxes', 'The pyramid causeway', 'The ascending gallery', 'Chamber of the Stars']);
    expect(eye.toArray()).toEqual([0, 8.5, -900]);
  });

  it('frames both guardians first and turns toward the right face', () => {
    const eye = new Vector3(), look = new Vector3();
    egyptView(210,eye,look);
    expect(look.x).toBe(0);
    egyptView(227,eye,look);
    expect(look.x).toBeGreaterThan(12);
    expect(look.y).toBeGreaterThan(eye.y+8);
  });

  it('ascends continuously through the apex only for the bonus ending', () => {
    const eye = new Vector3(), look = new Vector3(), prev = new Vector3();
    egyptView(288,prev,look,'stars');
    for(let frame=1;frame<=720;frame++) {
      egyptView(288+frame/60,eye,look,'stars');
      expect(eye.y).toBeGreaterThan(prev.y);
      expect(eye.distanceTo(prev)).toBeLessThan(.65);
      if(frame===420) expect(eye.toArray()).toEqual([0,130,-935]);
      prev.copy(eye);
    }
    egyptView(300,eye,look,'chamber');
    expect(eye.toArray()).toEqual([0,8.5,-900]);
  });

  it('has no collectibles and restores the riverside on replay', () => {
    const world = createWorld('high', 'egypt');
    expect(world.targets).toEqual([]);
    const visible = () => world.scene.children.filter(child => child.visible).length;
    const start = visible();
    world.update(300, 0, 0);
    expect(visible()).toBeLessThan(start);
    world.update(0, 0, 0);
    expect(visible()).toBe(start);
    world.dispose();
    expect(world.scene.children).toHaveLength(0);
  });
});
