import { CLEAR_OF_BITERS, createWorld, fitsAt } from '@eb/game-core';
import { newProfile } from '@eb/shared/schemas/profile';
import { describe, expect, it } from 'vitest';
import { runOptions } from '../game/samples';
import { crowdOf, crowdPool, thingsIn } from './crowd';

describe('a crowded pool', () => {
  it('is asked for by a count, in development only', () => {
    expect(crowdOf('?crowd=300', true)).toBe(300);
    expect(crowdOf('?crowd=300', false)).toBeNull();
    expect(crowdOf('?crowd=many', true)).toBeNull();
    expect(crowdOf('?play', true)).toBeNull();
  });

  it('holds as many things as asked, each where it fits, biters clear of the start', () => {
    const world = createWorld(runOptions('?seed=3', 1, newProfile(), true));
    const before = world.organisms.length;
    const added = crowdPool(world, 300);
    expect(added).toBeGreaterThan(0);
    expect(world.organisms.length).toBe(before + added);
    expect(thingsIn(world)).toBe(300);
    const { map } = world;
    for (const o of world.organisms.slice(before)) {
      expect(fitsAt(map, o.x, o.y, o.radius)).toBe(true);
      if (o.kind.attack)
        expect(Math.hypot(o.x - map.start.x - 0.5, o.y - map.start.y - 0.5)).toBeGreaterThanOrEqual(
          CLEAR_OF_BITERS,
        );
    }
    expect(crowdPool(world, 300)).toBe(0);
  });
});
