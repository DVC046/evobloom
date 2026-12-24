import type { World } from '@eb/game-core';
import { describe, expect, it } from 'vitest';
import { sampleContent, sampleMap } from '../../game/samples';
import { Session, STEP_SECONDS } from '../../game/session';
import { InputState } from '../../input/state';
import { type Box, edgeOf } from './edge';
import { HudFeed } from './feed';
import { hudOf, type Sight } from './projection';

const nowhere = () => null;
const make = () =>
  new Session({ map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 }, new InputState('keys'));

const BOX: Box = { left: 0, top: 100, right: 400, bottom: 500 };
/** Ten pixels a unit, the creature at (200, 300). */
const sightOn = ({ creature: c }: World): Sight => ({
  window: { left: 0, top: 0, right: 400, bottom: 800 },
  edge: BOX,
  place: (x, y) => ({ x: 200 + (x - c.x) * 10, y: 300 + (y - c.y) * 10 }),
});

describe('the edge', () => {
  it('puts an arrow where the way out of view crosses the box', () => {
    const from = { x: 200, y: 300 };
    expect(edgeOf(BOX, from, { x: 900, y: 300 })).toEqual({ x: 400, y: 300, angle: 0 });
    expect(edgeOf(BOX, from, { x: 200, y: 900 })).toEqual({ x: 200, y: 500, angle: 90 });
    expect(edgeOf(BOX, from, { x: -200, y: -100 })).toEqual({ x: 0, y: 100, angle: -135 });
  });

  it('stays on the box when the creature is outside it', () => {
    const { x, y } = edgeOf(BOX, { x: 200, y: 700 }, { x: 200, y: 900 });
    expect([x, y]).toEqual([200, 500]);
  });
});

describe('the projection', () => {
  it('counts energy from the last threshold, and is full after the last', () => {
    const { world } = make();
    const [first = 0, second = 0] = world.body.evolveAt;
    world.creature.energy = first + 3.5;
    world.evolutions = 1;
    expect(hudOf(world, null).evolution).toEqual({ now: 3, of: second - first, times: 1 });
    world.evolutions = world.body.evolveAt.length;
    const { now, of } = hudOf(world, null).evolution;
    expect(now).toBe(of);
  });

  it('names the synergies that are on, in the order they turned on', () => {
    const { world } = make();
    expect(hudOf(world, null).synergies).toEqual([]);
    const [one, two] = world.content.synergies;
    if (!one || !two) throw new Error('two synergies in the sample');
    world.creature.synergies.push(two, one);
    expect(hudOf(world, null).synergies).toEqual([two.name, one.name]);
  });

  it('never shows no health while the creature lives', () => {
    const { world } = make();
    world.creature.health = 0.2;
    expect(hudOf(world, null).health.now).toBe(1);
  });

  it('points at what hunts the creature out of view, and only at that', () => {
    const { world } = make();
    const hunter = world.organisms.find((d) => d.bite);
    if (!hunter) throw new Error('nobody bites in the sample');
    hunter.x = world.creature.x + 30;
    hunter.y = world.creature.y;
    expect(hudOf(world, sightOn(world)).threats).toEqual([]);
    hunter.prey = -1;
    const arrow = { who: hunter.who, x: 400, y: 300, angle: 0 };
    expect(hudOf(world, sightOn(world)).threats).toEqual([{ ...arrow, state: 'hunting' }]);
    hunter.attack.phase = 'warn';
    expect(hudOf(world, sightOn(world)).threats).toEqual([{ ...arrow, state: 'warning' }]);
    hunter.x = world.creature.x + 10;
    expect(hudOf(world, sightOn(world)).threats).toEqual([]);
  });
});

describe('the feed', () => {
  it('writes at most ten times a second, and only what changed', () => {
    const session = make();
    const feed = new HudFeed(hudOf(session.world, null));
    let writes = 0;
    feed.store.subscribe((now, before) => {
      writes++;
      expect(now).not.toEqual(before);
    });
    session.input.press('KeyD');
    let reads = 0;
    for (let i = 0; i < 600; i++) {
      session.advance(STEP_SECONDS, nowhere);
      feed.tick(STEP_SECONDS, () => {
        reads++;
        return hudOf(session.world, sightOn(session.world));
      });
    }
    expect(reads).toBe(100);
    expect(writes).toBeLessThanOrEqual(reads);

    const { health } = feed.store.getState();
    const settled = writes;
    for (let i = 0; i < 60; i++) feed.tick(STEP_SECONDS, () => hudOf(session.world, sightOn(session.world)));
    expect(writes - settled).toBeLessThanOrEqual(1);
    expect(feed.store.getState().health).toBe(health);
  });
});
