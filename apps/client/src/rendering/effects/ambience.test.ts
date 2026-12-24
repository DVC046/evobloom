import { describe, expect, it } from 'vitest';
import { AMBIENT_SPRITES, Ambience, MOTES } from './ambience';
import { MOST_SPRITES, PLACES } from './show';
import { Sprites } from './sprites';

const sprites = () => new Sprites(PLACES * MOST_SPRITES + AMBIENT_SPRITES);
const camera = { x: 0, z: 0, radius: 0.5 };
const at = (s: Sprites) =>
  Array.from({ length: s.count }, (_, i) => [...s.matrices.slice(i * 16 + 12, i * 16 + 15)]);

describe('the ambience', () => {
  it('drifts motes round the camera within its window, and fits the batch', () => {
    const to = sprites();
    new Ambience([]).write(to, camera, false);
    expect(to.count).toBe(MOTES);
    for (const [x, , z] of at(to)) expect(Math.hypot(x as number, z as number)).toBeLessThan(25);
    for (const v of [...to.matrices, ...to.colors, ...to.shapes]) expect(v).not.toBeNaN();
  });

  it('shows a wake only while the creature swims above 80 % of its top speed', () => {
    const slow = sprites();
    new Ambience([]).write(slow, { ...camera, vx: 1, vz: 0, top: 2 }, false);
    const fast = sprites();
    new Ambience([]).write(fast, { ...camera, vx: 2, vz: 0, top: 2 }, false);
    expect(fast.count - slow.count).toBe(3);
    // Behind it: the wake's discs lie at negative x while the creature moves along +x.
    const wake = at(fast).slice(MOTES);
    for (const [x] of wake) expect(x as number).toBeLessThan(0);
  });

  it('rises bubbles only from the vents in view, two each', () => {
    const vents = [
      { x: 2, z: 2, look: 0.1 },
      { x: 90, z: 90, look: 0.5 },
    ];
    const to = sprites();
    new Ambience(vents).write(to, camera, false);
    expect(to.count - MOTES).toBe(2);
  });

  it('holds still in reduced motion: the same frame at any time', () => {
    const a = new Ambience([{ x: 2, z: 2, look: 0.3 }]);
    const first = sprites();
    a.write(first, camera, true);
    a.advance(5);
    const later = sprites();
    a.write(later, camera, true);
    expect(at(later)).toEqual(at(first));
  });
});
