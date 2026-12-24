import { Resource } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { PLAYER } from './damage';
import { discover, SEEN_RADIUS, SEEN_STEPS } from './discover';
import { type EventInput, emit } from './events';
import { LIVING, MAPS } from './golden/fixture';
import { createWorld, type World, type WorldMap } from './world';

const relic = Resource.parse({
  ...{
    id: 'relic',
    name: 'test.relic.name',
    hint: 'test.relic.hint',
    clue: 'test.relic.clue',
    asset: 'relic',
  },
  ...{ food: 'rare', energy: 8, biomass: 4, radius: 0.3, bites: 1, discovery: true },
});

function pool(): World {
  const world = createWorld({
    map: MAPS.living_pool as WorldMap,
    content: { ...LIVING, resources: [...LIVING.resources, relic] },
    seed: 3,
  });
  // Everyone far away, so that only what a test brings near is in view.
  for (const o of world.organisms) {
    o.x = -1000;
    o.y = -1000;
  }
  return world;
}

/** One step of the system alone: the step's events, then what it found. */
function stepWith(world: World, ...events: EventInput[]): string[] {
  world.events.length = 0;
  for (const e of events) emit(world, e);
  discover(world);
  world.step += 1;
  return world.events.flatMap((e) => (e.type === 'discovered' ? [`${e.kind}:${e.id}`] : []));
}

describe('discoveries', () => {
  it('an organism is met after it was in view for a moment, once a run', () => {
    const world = pool();
    const o = world.organisms[0];
    if (!o) throw new Error('the pool has no organism');
    o.x = world.creature.x + SEEN_RADIUS + o.radius - 0.01;
    o.y = world.creature.y;
    const found: string[][] = [];
    for (let i = 0; i < SEEN_STEPS + 20; i++) found.push(stepWith(world));
    expect(found.findIndex((f) => f.length > 0)).toBe(SEEN_STEPS - 1);
    expect(found.flat()).toEqual([`organism:${o.id}`]);
  });

  it('several of a kind in view count a step once; out of view, or dead, none', () => {
    const world = pool();
    const [a, b, c] = world.organisms.filter((o) => o.id === world.organisms[0]?.id);
    if (!a || !b) throw new Error('the pool has fewer than two of a kind');
    for (const o of [a, b]) {
      o.x = world.creature.x;
      o.y = world.creature.y;
    }
    for (let i = 0; i < SEEN_STEPS - 1; i++) expect(stepWith(world)).toEqual([]);
    expect(world.discovering.seen.get(a.id)?.steps).toBe(SEEN_STEPS - 1);
    const other = world.organisms.find((o) => o.id !== a.id);
    if (!other) throw new Error('the pool has one kind');
    other.x = world.creature.x + SEEN_RADIUS + other.radius + 0.01;
    other.y = world.creature.y;
    if (c) {
      c.health = 0;
      c.x = world.creature.x;
      c.y = world.creature.y;
    }
    for (let i = 0; i < SEEN_STEPS * 2; i++) stepWith(world);
    expect(world.discovering.seen.has(other.id)).toBe(false);
  });

  it('what is eaten, grown, turned on, lived through or absorbed is met at once, each once', () => {
    const world = pool();
    const at = { x: 4, y: 5 };
    const eaten = {
      ...at,
      type: 'eaten',
      who: 0,
      by: PLAYER,
      id: 'mote',
      tag: 'nutrient',
      biomass: 1,
    } as const;
    const fed = { ...at, type: 'fed', food: 0, tag: 'rare', biomass: 4 } as const;
    expect(
      stepWith(
        world,
        eaten,
        { ...eaten, by: 1, id: 'stalker' },
        { ...fed, id: 'relic', left: 1 },
        { ...fed, id: 'crumb', left: 0 },
        { ...at, type: 'mutated', id: 'fin', rank: 1 },
        { ...at, type: 'synergy_on', id: 'pair' },
        { ...at, type: 'event_ended', id: 'feast' },
        { ...fed, id: 'relic', left: 0 },
      ),
    ).toEqual(['organism:mote', 'mutation:fin', 'synergy:pair', 'event:feast', 'resource:relic']);
    expect(stepWith(world, eaten, { ...at, type: 'mutated', id: 'fin', rank: 2 })).toEqual([]);
  });

  it('the creature met it where it was; what it ate, where that was', () => {
    const world = pool();
    stepWith(
      world,
      { x: 4, y: 5, type: 'eaten', who: 0, by: PLAYER, id: 'mote', tag: 'nutrient', biomass: 1 },
      { x: 4, y: 5, type: 'mutated', id: 'fin', rank: 1 },
    );
    const found = world.events.filter((e) => e.type === 'discovered');
    expect(found.map(({ x, y }) => [x, y])).toEqual([
      [4, 5],
      [world.creature.x, world.creature.y],
    ]);
  });
});
