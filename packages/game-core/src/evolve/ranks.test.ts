// Ranks on the real data (docs/game/04-mutations.md#ranks): every rank of every mutation, taken through the offer in
// a run up to the last, and the numbers each rank derives. The content is passed in, never imported by the rules.
import { BIOMES, BODIES, EVENTS, MUTATIONS, OBJECTIVES, ORGANISMS, RESOURCES } from '@eb/game-data';
import type { Body, Effect, Stat } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import type { Creature } from '../creature/creature';
import { effectsOf, type Grown, isPlayed } from '../effects/stats';
import { MAPS } from '../golden/fixture';
import { NEUTRAL_FRAME } from '../input';
import { step } from '../step';
import { type Content, createWorld, type RunStart, type World, type WorldMap } from '../world';
import { mutate } from './evolve';
import { rankOf } from './offer';

const [BIOME] = BIOMES;
const [OBJECTIVE] = OBJECTIVES;
const [BLOB] = BODIES;
if (!BIOME || !OBJECTIVE || !BLOB) throw new Error('the data has a biome, an objective and a body');

/** The highest rank there is (docs/game/04-mutations.md#ranks). */
const RANK_III = 3;
/** Every rank of every mutation, and a few thresholds more that find nothing left to grow. */
const TAKES = MUTATIONS.reduce((n, m) => n + m.ranks.length, 0);
const THRESHOLDS = TAKES + 2;

/** The real content, with thresholds enough to grow everything, far apart: a meal on the way crosses none. */
const APART = 100;
const REAL: Content = {
  bodies: [{ ...BLOB, evolveAt: Array.from({ length: THRESHOLDS }, (_, i) => (i + 1) * APART) }],
  // No synergies, so each alone: what they do together is in synergy.test.ts.
  ...{ mutations: MUTATIONS, organisms: ORGANISMS, resources: RESOURCES, events: EVENTS },
  ...{ biome: BIOME, objective: OBJECTIVE },
};
/** Researched all: the offer draws from every mutation. */
const ALL: RunStart = { unlocked: MUTATIONS.map((m) => m.id), deepRanks: true };
const world = (seed: number, start = ALL): World =>
  createWorld({ map: MAPS.first_pool as WorldMap, content: REAL, seed, start });

const of = <K extends Effect['kind']>(effects: readonly Effect[], kind: K) =>
  effects.filter((e): e is Extract<Effect, { kind: K }> => e.kind === kind);

/**
 * What the data says a creature with these mutations has: (base + every add) × every mul, a rank replacing the last.
 * Camouflage hides it by its `detection` share as it is grown; in a run, stillness and meals change that (camouflage.ts).
 */
function expected(body: Body, sizeClass: number, mutations: readonly Grown[]) {
  const effects = mutations.flatMap(effectsOf);
  const stat = (name: Stat, base: number) => {
    const these = of(effects, 'stat').filter((e) => e.stat === name);
    const sum = these.reduce((s, e) => s + e.add, base);
    return Math.max(0, sum * these.reduce((p, e) => p * e.mul, 1));
  };
  const speed = body.speed * (body.speedBySize[sizeClass - body.sizeClass] as number);
  const last = <K extends Effect['kind']>(kind: K) => of(effects, kind).at(-1) ?? null;
  const pulse = mutations.filter((g) => of(effectsOf(g), 'pulse').length > 0).at(-1);
  const camouflage = last('camouflage');
  const noticedAt = stat('detection', body.detection);
  return {
    speed: stat('speed', speed),
    accel: stat('accel', speed / body.accel),
    maxHealth: stat('max_health', body.health),
    feedRadius: stat('feed_radius', body.feedRadius),
    noticedAt,
    detection: noticedAt * (camouflage?.detection ?? 1),
    growth: stat('growth', 1),
    armor: stat('armor', 0),
    burst: last('burst_on_turn'),
    magnet: last('magnet'),
    regen: last('regen'),
    pulse: pulse ? { ...last('pulse'), id: pulse.mutation.id } : null,
    camouflage,
  };
}
/** The same numbers and effects, as the creature has them. */
const derived = (c: Creature) => {
  const { speed, accel, maxHealth, feedRadius, noticedAt, detection, growth, armor } = c;
  const { burst, magnet, regen, pulse, camouflage } = c;
  return {
    speed,
    accel,
    maxHealth,
    feedRadius,
    noticedAt,
    detection,
    growth,
    armor,
    burst,
    magnet,
    regen,
    pulse,
    camouflage,
  };
};

describe('ranks on the real data', () => {
  it('every mutation is played, unlockable and has at most rank III', () => {
    expect(MUTATIONS.length).toBeGreaterThanOrEqual(6);
    for (const m of MUTATIONS) {
      expect(isPlayed(m), m.id).toBe(true);
      expect(m.ranks.length, m.id).toBeGreaterThanOrEqual(1);
      expect(m.ranks.length, m.id).toBeLessThanOrEqual(RANK_III);
    }
    expect(world(1).pool).toEqual(MUTATIONS);
  });

  it('each rank of each mutation derives the numbers and effects its data lists, and replaces the rank before', () => {
    for (const mutation of MUTATIONS) {
      const w = world(1);
      mutation.ranks.forEach((_, i) => {
        const grown: Grown = { mutation, rank: i + 1 };
        mutate(w, grown);
        const c = w.creature;
        const want = expected(w.body, c.sizeClass, [grown]);
        const label = `${mutation.id} rank ${grown.rank}`;
        expect(c.mutations, label).toEqual([grown]);
        expect(derived(c), label).toEqual(want);
        expect(c.health, label).toBe(c.maxHealth);
      });
    }
  });

  it('without Deep Ranks no offer gives rank III, and every mutation still reaches rank II', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const w = world(seed, { unlocked: ALL.unlocked ?? [] });
      for (let at = 1; at <= THRESHOLDS; at++) {
        w.creature.energy = at * APART;
        step(w, NEUTRAL_FRAME);
        for (const { rank } of w.offer ?? []) expect(rank).toBeLessThan(RANK_III);
        if (w.offer) step(w, { ...NEUTRAL_FRAME, choose: at % w.offer.length });
      }
      for (const m of MUTATIONS) expect(rankOf(w, m), m.id).toBe(Math.min(m.ranks.length, RANK_III - 1));
    }
  });

  for (const seed of [1, 2, 3, 7, 11, 42]) {
    it(`a run takes every mutation to its last rank through the offer, never past it (seed ${seed})`, () => {
      const w = world(seed);
      const c = w.creature;
      let taken = 0;
      for (let at = 1; at <= THRESHOLDS; at++) {
        c.energy = at * APART;
        step(w, NEUTRAL_FRAME);
        expect(w.evolutions).toBe(at);
        const offer = w.offer;
        if (taken === TAKES) {
          expect(offer, 'nothing left to grow: the threshold passes').toBeNull();
          continue;
        }
        expect(offer?.length).toBeGreaterThan(0);
        if (!offer) return;
        expect(new Set(offer.map((g) => g.mutation)).size).toBe(offer.length);
        for (const card of offer) {
          expect(card.rank, card.mutation.id).toBe(rankOf(w, card.mutation) + 1);
          expect(card.rank, card.mutation.id).toBeLessThanOrEqual(card.mutation.ranks.length);
          expect(card.rank, card.mutation.id).toBeLessThanOrEqual(RANK_III);
        }
        const choose = (seed + at) % offer.length;
        const card = offer[choose] as Grown;
        step(w, { ...NEUTRAL_FRAME, choose });
        taken += 1;
        expect(w.offer).toBeNull();
        expect(rankOf(w, card.mutation)).toBe(card.rank);
        const now = { detection: c.detection };
        expect({ ...derived(c), ...now }).toEqual({ ...expected(w.body, c.sizeClass, c.mutations), ...now });
      }
      expect(taken).toBe(TAKES);
      expect(c.mutations.map((g) => [g.mutation.id, g.rank]).sort()).toEqual(
        MUTATIONS.map((m) => [m.id, m.ranks.length]).sort(),
      );
    });
  }
});
