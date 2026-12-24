import { Rng } from '@eb/shared';
import { type EcoEvent, MIN_EVENT_WARNING_STEPS } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../events';
import { NEVER } from '../food/food';
import { LIVELY, MAPS, CONTENT as PLAIN } from '../golden/fixture';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { fitsAt } from '../move/circle';
import { type Dweller, mostAlive } from '../organisms/organism';
import { CLEAR_OF_BITERS } from '../organisms/populate';
import { OUT_OF_SIGHT } from '../organisms/spawn';
import { poolOf, CONTENT as REAL } from '../players/real';
import { step } from '../step';
import { type Content, createWorld, type World, type WorldMap } from '../world';
import { REST } from './director';
import { SURGE_PLACES, spotsOf } from './state';

const living = MAPS.living_pool as WorldMap;
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** A run nobody can end: a creature nothing hurts, an objective never done. */
function pool(map: WorldMap, content: Content, seed: number): World {
  const world = createWorld({ map, seed, content: { ...content, objective: PLAIN.objective } });
  world.creature.safeUntil = Number.MAX_SAFE_INTEGER;
  return world;
}

/** The same content with one event only, as soon as the pool is calm. */
function only(content: Content, kind: EcoEvent['effect']['kind']): Content {
  const events = content.events.filter((e) => e.effect.kind === kind).map((e) => ({ ...e, earliest: 0 }));
  return { ...content, events, biome: { ...content.biome, calm: 0, events: events.map((e) => e.id) } };
}

/** Stands still, and takes the first card of any offer. */
const wait = (world: World) => step(world, world.offer ? { ...NEUTRAL_FRAME, choose: 0 } : NEUTRAL_FRAME);

function until(world: World, type: SimEvent['type'], each?: () => void): SimEvent {
  for (let i = 0; i < 6_000; i++) {
    wait(world);
    each?.();
    const found = world.events.find((e) => e.type === type);
    if (found) return found;
  }
  throw new Error(`no ${type} in 6,000 steps`);
}

const lying = ({ food }: World) => {
  let count = 0;
  for (let i = food.spots; i < food.count; i++) if (food.left[i] !== 0) count++;
  return count;
};
const guests = (world: World) => world.organisms.filter((o) => o.health > 0 && o.visit !== 'lives');

/** Plays at random and throws on anything an event does out of its time. Counts the events begun, by id. */
function watch(world: World, seed: number, steps: number, begun: Map<string, number>): void {
  const rng = new Rng(`events ${seed}`);
  const { events: list, biome } = world.content;
  const over = new Map<string, number>();
  let now: { id: string; warned: number; steps: number; started: number } | null = null;
  let lastEnd = Number.NEGATIVE_INFINITY;
  let known = world.organisms.length;
  let frame: InputFrame = NEUTRAL_FRAME;
  for (let i = 0; i < steps; i++) {
    if (rng.chance(0.02)) frame = { x: rng.int(-127, 127), y: rng.int(-127, 127), buttons: 0 };
    step(world, world.offer ? { ...frame, choose: 0 } : frame);
    for (const e of world.events) {
      if (e.type === 'event_warned') {
        const data = list.get(e.id) as EcoEvent;
        expect(now).toBeNull();
        expect(e.steps).toBe(data.warn);
        expect(e.step).toBeGreaterThanOrEqual(Math.max(biome.calm, data.earliest, lastEnd + REST.min));
        // the pressure shortens a cooldown to `biome.pressure.cooldown` of it at most
        expect(e.step).toBeGreaterThanOrEqual(
          (over.get(e.id) ?? Number.NEGATIVE_INFINITY) + Math.round(data.cooldown * biome.pressure.cooldown),
        );
        now = { id: e.id, warned: e.step, steps: e.steps, started: -1 };
      } else if (e.type === 'event_started') {
        expect(now?.id).toBe(e.id);
        expect(e.step - (now?.warned ?? e.step)).toBe(now?.steps);
        expect(e.step - (now?.warned ?? e.step)).toBeGreaterThanOrEqual(MIN_EVENT_WARNING_STEPS);
        if (now) now.started = e.step;
        begun.set(e.id, (begun.get(e.id) ?? 0) + 1);
      } else if (e.type === 'event_ended') {
        expect(now?.id).toBe(e.id);
        expect(e.step - (now?.started ?? 0)).toBe(list.get(e.id)?.duration);
        over.set(e.id, e.step);
        lastEnd = e.step;
        now = null;
      }
    }
    // Its food lies there only while it lasts, and guests come only at its beginning.
    if ((!now || now.started < 0) && lying(world) > 0) throw new Error(`seed ${seed}: food of no event`);
    for (; known < world.organisms.length; known++)
      if (world.organisms[known]?.visit !== 'lives') expect(now?.started).toBe(world.step - 1);
  }
}

describe('the director', () => {
  it('no event without its warning, never two at once, each in its time: random runs', () => {
    const begun = new Map<string, number>();
    for (let seed = 0; seed < 12; seed++) watch(pool(living, LIVELY, seed), seed, 5_000, begun);
    for (const { id } of LIVELY.events) expect(begun.get(id), id).toBeGreaterThan(3);
  }, 60_000);

  it('the same with the real events on pools by seed', () => {
    const begun = new Map<string, number>();
    for (let seed = 1; seed <= 4; seed++) watch(pool(poolOf(seed), REAL, seed), seed, 9_000, begun);
    for (const { id } of REAL.events) expect(begun.get(id), id).toBeGreaterThan(0);
  }, 60_000);

  it('a pool without events stays without', () => {
    const world = pool(living, PLAIN, 1);
    for (let i = 0; i < 3_000; i++) step(world, NEUTRAL_FRAME);
    expect(world.director.now).toBeNull();
    expect(world.food.count).toBe(living.spots.length);
  });

  it('refuses an event the content has not', () => {
    const biome = { ...PLAIN.biome, events: ['nothing'] };
    expect(() => pool(living, { ...PLAIN, biome }, 1)).toThrow(/no event "nothing"/);
  });
});

describe('a bloom', () => {
  it('lies in one module where its warning said, never grows back, and is gone at its end', () => {
    const world = pool(living, only(LIVELY, 'bloom'), 3);
    const { food } = world;
    until(world, 'event_warned');
    const places = world.director.now?.places ?? [];
    until(world, 'event_started');
    expect(lying(world)).toBe(40);
    const modules = new Set(places.map((p) => Math.floor(p.y / 16) * 2 + Math.floor(p.x / 16)));
    expect(modules.size).toBe(1);
    places.forEach((p, k) => {
      expect([food.x[food.spots + k], food.y[food.spots + k]]).toEqual([p.x, p.y]);
      expect(fitsAt(living, p.x, p.y, 0.15)).toBe(true);
    });
    // The creature eats one: it comes back at no time.
    const c = world.creature;
    [c.x, c.y] = [food.x[food.spots] as number, food.y[food.spots] as number];
    until(world, 'fed');
    expect(food.left[food.spots]).toBe(0);
    expect(food.ready[food.spots]).toBe(NEVER);
    until(world, 'event_ended');
    expect(lying(world)).toBe(0);
  });
});

describe('a surge', () => {
  it('sprouts round every spot of its resource, or in one module without any, and brings the rare one', () => {
    const seen = { spots: 0, none: 0, rare: 0 };
    for (let seed = 1; seed <= 12; seed++) {
      const made = poolOf(seed);
      // About 1 pool in 100 has no crystal module; here every third.
      const map = seed % 3 ? made : { ...made, spots: made.spots.filter((s) => s.kind !== 'crystal') };
      const spots = spotsOf(map, REAL.biome, 'energy_crystal');
      const world = pool(map, only(REAL, 'surge'), seed);
      until(world, 'event_started');
      const places = world.director.now?.places ?? [];
      expect(places.length).toBe(3 * (spots.length || SURGE_PLACES));
      expect(lying(world)).toBe(places.length);
      for (const p of places) expect(fitsAt(map, p.x, p.y, 0.3)).toBe(true);
      for (const s of spots)
        expect(places.filter((p) => far(p, { x: s.x + 0.5, y: s.y + 0.5 }) < 2).length).toBeGreaterThan(2);
      seen[spots.length > 0 ? 'spots' : 'none']++;
      const rare = guests(world);
      expect(rare.length).toBeLessThanOrEqual(2);
      if (rare.length > 0) seen.rare++;
      for (const o of rare) expect(o.id).toBe('prism_swimmer');
    }
    expect(seen.spots).toBeGreaterThan(0);
    expect(seen.none).toBeGreaterThan(0);
    expect(seen.rare).toBeGreaterThan(0);
  });

  it('its guests go once it is over and they are out of sight', () => {
    const world = pool(living, only(LIVELY, 'surge'), 2);
    until(world, 'event_started');
    expect(guests(world).length).toBeGreaterThan(0);
    until(world, 'event_ended', () => {
      if (world.director.now) for (const o of guests(world)) expect(o.visit).toBe('visits');
    });
    for (const o of guests(world)) expect(far(o, world.creature)).toBeLessThan(OUT_OF_SIGHT + 0.1);
  });
});

describe('a migration', () => {
  it('enters out of sight at an edge, clear of start and goal, crosses the pool and leaves', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const map = poolOf(seed);
      // Nobody else: nothing to hunt on the way but the creature, which hides.
      const content = only(REAL, 'migration');
      const alone = { ...content, biome: { ...content.biome, populations: [] } };
      const world = pool(map, { ...alone, biome: { ...alone.biome } }, seed);
      world.creature.sizeClass = 5;
      const warned = until(world, 'event_warned');
      expect(far(warned, world.creature)).toBeGreaterThanOrEqual(OUT_OF_SIGHT);
      for (const p of [map.start, map.goal])
        expect(far(warned, { x: p.x + 0.5, y: p.y + 0.5 })).toBeGreaterThanOrEqual(CLEAR_OF_BITERS);
      const way = world.director.now?.way?.steps ?? [];
      until(world, 'event_started');
      const two = guests(world);
      expect(two.length).toBe(2);
      const left = (o: Dweller) => way[Math.floor(o.y) * map.width + Math.floor(o.x)] ?? -1;
      const from = two.map(left);
      expect(Math.min(...from)).toBeGreaterThanOrEqual(24);
      for (let i = 0; i < 3_600; i++) {
        wait(world);
        for (const o of two)
          if (o.health > 0) expect(fitsAt(map, o.x, o.y, o.radius), `seed ${seed}`).toBe(true);
      }
      // Gone, or in sight at the end of its way; the event's 30 seconds take it most of the way.
      two.forEach((o, i) => {
        expect(o.health <= 0 || o.way === null, `seed ${seed}`).toBe(true);
        expect(left(o), `seed ${seed}`).toBeLessThan((from[i] as number) / 2);
      });
    }
  });

  it('those who live here are still refilled, and the most alive counts who may come', () => {
    const world = pool(living, only(LIVELY, 'migration'), 4);
    const lives = () =>
      world.organisms.filter((o) => o.id === 'brute' && o.health > 0 && o.visit === 'lives').length;
    expect(mostAlive(world).get('brute')).toBe(3);
    until(world, 'event_started');
    expect(guests(world).length).toBe(2);
    for (const o of world.organisms) if (o.id === 'brute' && o.visit === 'lives') o.health = 0;
    world.creature.x = 2.5;
    world.creature.y = 2.5;
    for (let i = 0; i < 301; i++) step(world, NEUTRAL_FRAME);
    expect(lives()).toBe(1);
  });
});
