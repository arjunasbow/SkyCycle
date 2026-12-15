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
    expect(chapters).toEqual(['The Nile', 'The river landing', 'Temple of the Lotus',
      'Court of the Sun', 'The Great Sphinx', 'The pyramid causeway', 'The ascending gallery', 'Chamber of the Stars']);
    expect(eye.toArray()).toEqual([0, 8.5, -900]);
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
