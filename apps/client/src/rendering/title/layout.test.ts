import { describe, expect, it } from 'vitest';
import { fronds, motes, POOL, rocks } from './layout';

describe('the title diorama', () => {
  it('is the same every time, and stays inside the pool', () => {
    expect(rocks()).toEqual(rocks());
    expect(motes()).toEqual(motes());
    for (const p of [...rocks(), ...fronds(), ...motes()]) expect(Math.hypot(p.x, p.z)).toBeLessThan(POOL);
  });

  it('keeps the centre free for the creature', () => {
    for (const p of [...rocks(), ...fronds()]) expect(Math.hypot(p.x, p.z)).toBeGreaterThan(1.2);
  });
});
