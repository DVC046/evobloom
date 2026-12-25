// Where a sound is heard from, and which of the simulation's events sound at all.
import type { SimEvent, World } from '@eb/game-core';
import { MUTATIONS, ORGANISMS } from '@eb/game-data';
import { describe, expect, it } from 'vitest';
import { momentOf } from './moments';
import { heardFrom } from './place';

describe('a place', () => {
  it('is heard from its side, softer with distance and not at all from afar', () => {
    expect(heardFrom(0, 0, false)).toEqual({ pan: 0, gain: 1 });
    expect(heardFrom(-3, 0, false).pan).toBeLessThan(0);
    expect(heardFrom(5.7, 0, false).pan).toBeGreaterThan(0.7);
    expect(heardFrom(8, 0, false).gain).toBeLessThan(heardFrom(5, 0, false).gain);
    expect(heardFrom(0, 20, false).gain).toBe(0);
  });

  it("is never lost when it is the pool's", () => {
    expect(heardFrom(40, 40, true).gain).toBeGreaterThan(0.3);
  });
});

describe('a moment', () => {
  const byId = <T extends { id: string }>(all: readonly T[]) => new Map(all.map((one) => [one.id, one]));
  const surge = { id: 'a', effect: { kind: 'surge' } };
  const world = {
    creature: { sizeClass: 2 },
    content: { mutations: byId(MUTATIONS), organisms: byId(ORGANISMS), events: new Map([['a', surge]]) },
  } as unknown as World;
  const of = (e: object) => momentOf({ step: 1, x: 3, y: 4, ...e } as SimEvent, world);

  it('says what it is about', () => {
    expect(of({ type: 'fed' })).toMatchObject({ on: 'fed', about: { sizeClass: 2 }, x: 3, y: 4 });
    const [mutation] = MUTATIONS;
    expect(of({ type: 'mutated', id: mutation?.id })?.about).toEqual({ family: mutation?.family });
    expect(of({ type: 'event_warned', id: 'a' })).toMatchObject({
      on: 'event_warned',
      about: { eventKind: 'surge' },
      poolWide: true,
    });
  });

  it("is the creature's own meal, not another's", () => {
    expect(of({ type: 'eaten', by: -1 })?.on).toBe('fed');
    expect(of({ type: 'eaten', by: 3 })).toBeNull();
  });

  it('is a discovery only when the find is rare', () => {
    const met = (rare: boolean) =>
      of({
        type: 'discovered',
        kind: 'organism',
        id: ORGANISMS.find((o) => (o.rarity === 'rare') === rare)?.id,
      });
    expect(met(true)?.on).toBe('discovered');
    expect(met(false)).toBeNull();
  });
});
