import type { Organism } from '@eb/shared/schemas';
import { MIN_WARNING_STEPS } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { PLAYER } from '../damage';
import type { SimEvent } from '../events';
import { CONTENT, LIVING } from '../golden/fixture';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { step } from '../step';
import { createWorld, type World, type WorldMap } from '../world';
import { UNTOUCHED } from './organism';
import { settle } from './random-pool';
import { CLOUD_HURTS_EVERY } from './spores';

const kind = (id: string) => LIVING.organisms.find((o) => o.id === id) as Organism;
const PUFF = kind('puff');
const STALKER = kind('stalker');
const TOUCH = PUFF.onTouch as NonNullable<Organism['onTouch']>;

/** An open 30 × 30 pool, the creature at its middle, nobody else until settled. */
function pool(): World {
  const size = 30;
  const map: WorldMap = {
    ...{ width: size, height: size, start: { x: 15, y: 15 }, goal: { x: 15, y: 15 }, cols: 2 },
    cells: Array.from({ length: size * size }, (_, i) => {
      const [x, y] = [i % size, Math.floor(i / size)];
      return x === 0 || y === 0 || x === size - 1 || y === size - 1 ? 1 : 0;
    }),
    ...{ spots: [], homes: [], modules: [null, null, null, null] },
  };
  return createWorld({ map, seed: 1, content: { ...LIVING, biome: { ...CONTENT.biome, populations: [] } } });
}

function play(world: World, steps: number, frame: InputFrame = NEUTRAL_FRAME): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < steps; i++) {
    step(world, frame);
    out.push(...world.events);
  }
  return out;
}

describe('spore clouds', () => {
  it('a touch swells it, warned and still, then a cloud hurts once a second and slows; then it is ready again', () => {
    const world = pool();
    const c = world.creature;
    const puff = settle(world, PUFF, c.x + c.radius + 0.5, c.y);
    const touched = play(world, 1);
    expect(touched).toContainEqual(
      expect.objectContaining({ type: 'warning_started', who: 0, reach: 0, radius: 2, steps: TOUCH.warn }),
    );
    expect(TOUCH.warn).toBeGreaterThanOrEqual(MIN_WARNING_STEPS);
    const at = { x: puff.x, y: puff.y };
    const swelling = play(world, TOUCH.warn - 1);
    expect(swelling.map((e) => e.type)).not.toContain('damaged');
    expect({ x: puff.x, y: puff.y }).toEqual(at);

    const cloud = play(world, TOUCH.duration);
    expect(cloud[0]).toMatchObject({ type: 'spore_burst', who: 0, radius: 2, steps: TOUCH.duration });
    const hits = cloud.filter((e) => e.type === 'damaged' && e.who === PLAYER);
    expect(hits.length).toBe(TOUCH.duration / CLOUD_HURTS_EVERY);
    expect(hits.every((e) => e.type === 'damaged' && e.amount === TOUCH.damage && e.by === 0)).toBe(true);
    expect(puff.swellFrom).not.toBe(UNTOUCHED);

    // Ready again, and the creature still touches it: it swells anew.
    expect(play(world, 1).map((e) => e.type)).toContain('warning_started');
  });

  it('who swims off while it swells takes nothing, and in the cloud swims at half speed', () => {
    const world = pool();
    const c = world.creature;
    settle(world, PUFF, c.x + c.radius + 0.5, c.y);
    const away = play(world, TOUCH.warn + TOUCH.duration, { x: -127, y: 0, buttons: 0 });
    expect(away.map((e) => e.type)).toContain('spore_burst');
    expect(away.map((e) => e.type)).not.toContain('damaged');

    const slowed = pool();
    const s = slowed.creature;
    settle(slowed, PUFF, s.x + s.radius + 0.5, s.y);
    play(slowed, TOUCH.warn + 30);
    play(slowed, 45, { x: 0, y: 127, buttons: 0 });
    const free = pool();
    play(free, TOUCH.warn + 30);
    play(free, 45, { x: 0, y: 127, buttons: 0 });
    expect(Math.hypot(s.vx, s.vy)).toBeCloseTo(
      Math.hypot(free.creature.vx, free.creature.vy) * TOUCH.slow,
      5,
    );
  });

  it('hurts the organisms in it too, but not what bursts', () => {
    const world = pool();
    const c = world.creature;
    settle(world, PUFF, c.x + c.radius + 0.5, c.y);
    const other = settle(world, PUFF, c.x + 2, c.y + 1);
    const stalker = settle(world, STALKER, c.x + 1.5, c.y - 1);
    stalker.stunnedUntil = 1_000;
    const events = play(world, TOUCH.warn + 1);
    expect(events).toContainEqual(expect.objectContaining({ type: 'damaged', who: stalker.who, by: 0 }));
    expect(other.health).toBe(PUFF.health);
  });

  it('what has no `onTouch` never swells', () => {
    const world = pool();
    const c = world.creature;
    const stalker = settle(world, STALKER, c.x + c.radius + 0.5, c.y);
    play(world, 5);
    expect(stalker.swellFrom).toBe(UNTOUCHED);
  });
});
