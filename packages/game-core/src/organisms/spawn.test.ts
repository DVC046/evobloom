import type { Organism } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { LIVING, MAPS } from '../golden/fixture';
import { NEUTRAL_FRAME } from '../input';
import { step } from '../step';
import { createWorld, type World, type WorldMap } from '../world';
import { mostAlive } from './organism';
import { CLEAR_OF_BITERS } from './populate';
import { OUT_OF_SIGHT, REFILL_EVERY, spawnOrganism } from './spawn';

const living = (seed: number) => createWorld({ map: MAPS.living_pool as WorldMap, content: LIVING, seed });
const alive = (world: World, id: string) => world.organisms.filter((o) => o.id === id && o.health > 0);
const far = (world: World, x: number, y: number) => Math.hypot(x - world.creature.x, y - world.creature.y);

describe('populations', () => {
  it('every role lives in a pool, within its numbers; what bursts far from the start and the goal (less its spread)', () => {
    for (let seed = 0; seed < 50; seed++) {
      const world = living(seed);
      for (const { organism, min, max } of LIVING.biome.populations) {
        expect(alive(world, organism).length).toBeGreaterThanOrEqual(min);
        expect(alive(world, organism).length).toBeLessThanOrEqual(max);
      }
      for (const puff of alive(world, 'puff'))
        for (const p of [world.map.start, world.map.goal])
          expect(Math.hypot(puff.x - p.x - 0.5, puff.y - p.y - 0.5)).toBeGreaterThan(CLEAR_OF_BITERS - 2.5);
    }
  });

  it('one under its min is born again out of sight, back to its min at the next refill', () => {
    const world = living(3);
    for (const o of alive(world, 'minnow')) o.health = 0;
    const before = world.organisms.length;
    for (let i = 0; i < REFILL_EVERY; i++) step(world, NEUTRAL_FRAME);
    const born = world.organisms.slice(before).filter((o) => o.id === 'minnow');
    expect(born.length).toBe(8);
    for (const o of born) expect(far(world, o.x, o.y)).toBeGreaterThanOrEqual(OUT_OF_SIGHT - 2);
  });

  it('is born nowhere when every home is in sight; else at the end of the list', () => {
    const world = living(1);
    const minnow = LIVING.organisms.find((o) => o.id === 'minnow') as Organism;
    const c = world.creature;
    [c.x, c.y] = [2.5, 2.5];
    const map = world.map as { homes: WorldMap['homes'] };
    const homes = map.homes;
    map.homes = homes.filter((h) => far(world, h.x + 0.5, h.y + 0.5) < OUT_OF_SIGHT);
    expect(spawnOrganism(world, minnow)).toBeNull();
    map.homes = homes;
    const born = spawnOrganism(world, minnow);
    expect(born?.who).toBe(world.organisms.length - 1);
  });

  it('the most alive of a kind counts its population’s max', () => {
    const most = mostAlive(living(2));
    for (const { organism, max } of LIVING.biome.populations)
      expect(most.get(organism)).toBeGreaterThanOrEqual(max);
  });
});
