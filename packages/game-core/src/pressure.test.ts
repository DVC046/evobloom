import type { Organism } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { cooldownOf, pressureAt, targetOf } from './pressure';
import type { World } from './world';

const world = (step: number) =>
  ({
    step,
    content: { biome: { pressure: { from: 600, full: 5400, cooldown: 0.4 } } },
  }) as unknown as World;

const hunter = { attack: { damage: 15 } } as unknown as Organism;
const grazer = {} as unknown as Organism;

describe('the pressure', () => {
  it('is 0 until its start, 1 from its full step, linear between', () => {
    expect(pressureAt(world(0))).toBe(0);
    expect(pressureAt(world(600))).toBe(0);
    expect(pressureAt(world(3000))).toBeCloseTo(0.5);
    expect(pressureAt(world(5400))).toBe(1);
    expect(pressureAt(world(9000))).toBe(1);
  });

  it('refills hunters from their min toward their max, and leaves the rest at min', () => {
    expect(targetOf(world(0), 2, 3, hunter)).toBe(2);
    expect(targetOf(world(9000), 2, 3, hunter)).toBe(3);
    expect(targetOf(world(9000), 2, 6, grazer)).toBe(2);
  });

  it('shortens cooldowns to the biome share at full pressure', () => {
    expect(cooldownOf(world(0), 1800)).toBe(1800);
    expect(cooldownOf(world(9000), 1800)).toBe(720);
  });
});
