// The controlled offer on the real data (docs/game/04-mutations.md#the-offer, ADR 0022): its distribution over
// 100,000 seeded offers against weights worked out here from the data, the family rule, pity, bias, synergies and sockets.
import { BIOMES, BODIES, EVENTS, MUTATIONS, OBJECTIVES, ORGANISMS, RESOURCES } from '@eb/game-data';
import { Rng } from '@eb/shared';
import { type Mutation, Synergy } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import type { Grown } from '../effects/stats';
import { MAPS } from '../golden/fixture';
import { NEUTRAL_FRAME } from '../input';
import { step } from '../step';
import { completesSynergy } from '../synergy';
import { type Content, createWorld, type RunStart, type World, type WorldMap } from '../world';
import { mutate } from './evolve';
import { candidates, drawOffer, noteOffer } from './offer';

const [BIOME] = BIOMES;
const [OBJECTIVE] = OBJECTIVES;
const [BLOB] = BODIES;
if (!BIOME || !OBJECTIVE || !BLOB) throw new Error('the data has a biome, an objective and a body');

const REAL: Content = {
  ...{ bodies: BODIES, mutations: MUTATIONS, organisms: ORGANISMS, resources: RESOURCES, events: EVENTS },
  ...{ biome: BIOME, objective: OBJECTIVE },
};
const ALL: RunStart = { unlocked: MUTATIONS.map((m) => m.id) };
const byId = (id: string): Mutation => {
  const m = MUTATIONS.find((x) => x.id === id);
  if (!m) throw new Error(`the data has ${id}`);
  return m;
};
const make = (content: Partial<Content> = {}, start: RunStart = ALL): World =>
  createWorld({ map: MAPS.first_pool as WorldMap, content: { ...REAL, ...content }, seed: 1, start });
/** The offer this world would show with another seed: only the stream differs. */
const sample = (w: World, seed: number): Grown[] =>
  drawOffer({ ...w, rng: new Rng(seed), streams: new Map() });
/** One synergy of these needs; what it adds plays no part here. */
const synergy = (...needs: string[]): Synergy =>
  Synergy.parse({
    ...{ id: 'pair', name: 'test.pair.name', hint: 'test.pair.hint', clue: 'test.pair.clue', needs },
    adds: [{ kind: 'stat', stat: 'growth' }],
  });
const ids = (offer: readonly Grown[]) => offer.map((g) => g.mutation.id);

/**
 * The exact odds of the spec, worked out by every ordered draw: each card by weight among those left, the last never
 * of the one family the others share. Written apart from offer.ts on purpose.
 */
function exactOdds(weights: ReadonlyMap<Mutation, number>, cards = 3) {
  const first = new Map<Mutation, number>();
  const shown = new Map<Mutation, number>();
  const add = (map: Map<Mutation, number>, m: Mutation, p: number) => map.set(m, (map.get(m) ?? 0) + p);
  const walk = (picked: Mutation[], p: number) => {
    if (picked.length === cards) {
      for (const m of picked) add(shown, m, p);
      return;
    }
    const family = picked[0]?.family;
    const sameSoFar = picked.length === cards - 1 && picked.every((m) => m.family === family);
    const left = [...weights.keys()].filter(
      (m) => !picked.includes(m) && !(sameSoFar && m.family === family),
    );
    const total = left.reduce((s, m) => s + (weights.get(m) as number), 0);
    for (const m of left) {
      const q = p * ((weights.get(m) as number) / total);
      if (picked.length === 0) add(first, m, q);
      walk([...picked, m], q);
    }
  };
  walk([], 1);
  return { first, shown };
}

const SEEDS = 100_000;
const RARITY = { common: 6, uncommon: 3, rare: 1 } as const;

describe('the offer over 100,000 seeds', () => {
  // Everything at once: the biome's weights, a crystal's bias towards energy, and a synergy half had.
  const w = make({ synergies: [synergy('reinforced_membrane', 'regenerative_cells')] });
  w.evolutions = 1;
  w.bias = 'energy';
  mutate(w, { mutation: byId('reinforced_membrane'), rank: 1 });
  const weights = new Map(
    MUTATIONS.map((m) => {
      const family = BIOME.familyWeights[m.family] ?? 1;
      const bias = m.family === 'energy' ? 2 : 1;
      const synergy = m.id === 'regenerative_cells' ? 2 : 1;
      return [m, RARITY[m.rarity] * family * bias * synergy];
    }),
  );
  const odds = exactOdds(weights);
  const first = new Map<Mutation, number>();
  const shown = new Map<Mutation, number>();
  let threeOfOne = 0;
  for (let seed = 0; seed < SEEDS; seed++) {
    const offer = sample(w, seed);
    const [lead] = offer;
    if (offer.length !== 3 || !lead) throw new Error(`seed ${seed} gave ${offer.length} cards`);
    first.set(lead.mutation, (first.get(lead.mutation) ?? 0) + 1);
    for (const g of offer) shown.set(g.mutation, (shown.get(g.mutation) ?? 0) + 1);
    if (new Set(offer.map((g) => g.mutation.family)).size === 1) threeOfOne += 1;
  }

  it('leads with each mutation by its weight, within 1 %', () => {
    for (const m of MUTATIONS)
      expect(Math.abs((first.get(m) ?? 0) / SEEDS - (odds.first.get(m) ?? 0)), m.id).toBeLessThan(0.01);
  });

  it('shows each mutation as often as the weights and the family rule say, within 1 %', () => {
    for (const m of MUTATIONS)
      expect(Math.abs((shown.get(m) ?? 0) / SEEDS - (odds.shown.get(m) ?? 0)), m.id).toBeLessThan(0.01);
  });

  it('never shows three of one family, though the data has three of defence', () => {
    expect(MUTATIONS.filter((m) => m.family === 'defense').length).toBeGreaterThanOrEqual(3);
    expect(threeOfOne).toBe(0);
  });
});

describe('pity', () => {
  it('always fires by the fifth offer, while an uncommon is left, at any place', () => {
    const places = new Set<number>();
    for (let seed = 0; seed < 2000; seed++) {
      // The start pool alone: three commons and one uncommon; the player takes a common whenever it can.
      const w = createWorld({ map: MAPS.first_pool as WorldMap, content: REAL, seed, start: {} });
      let dry = 0;
      for (let n = 0; n < 12; n++) {
        const left = candidates(w).some((m) => m.rarity !== 'common');
        const offer = drawOffer(w);
        if (offer.length === 0) break;
        const at = offer.findIndex((g) => g.mutation.rarity !== 'common');
        dry = at < 0 ? dry + 1 : 0;
        if (left) expect(dry, `seed ${seed}, offer ${n + 1}`).toBeLessThanOrEqual(4);
        if (w.pity >= 4 && at >= 0) places.add(at);
        noteOffer(w, offer);
        expect(w.pity).toBe(dry);
        w.evolutions += 1;
        mutate(w, offer.find((g) => g.mutation.rarity === 'common') ?? (offer[0] as Grown));
      }
    }
    expect([...places].sort()).toEqual([0, 1, 2]);
  });
});

describe('what shapes the offer', () => {
  it('the first of a run is of the start pool’s commons, even with everything researched', () => {
    const w = make();
    for (let seed = 0; seed < 200; seed++)
      for (const g of sample(w, seed))
        expect([g.mutation.rarity, g.mutation.unlock]).toEqual(['common', 'start']);
  });

  it('a family the biome weighs 0 never comes', () => {
    const w = make({ biome: { ...BIOME, familyWeights: { defense: 0 } } });
    w.evolutions = 1;
    for (let seed = 0; seed < 500; seed++)
      expect(sample(w, seed).some((g) => g.mutation.family === 'defense')).toBe(false);
  });

  it('two cards when all that is left is of one family', () => {
    const defence = MUTATIONS.filter((m) => m.family === 'defense');
    const w = make({ mutations: defence }, { unlocked: defence.map((m) => m.id) });
    w.evolutions = 1;
    for (let seed = 0; seed < 50; seed++) expect(sample(w, seed)).toHaveLength(2);
  });

  it('skips a part whose socket is full; the skin holds several', () => {
    const tail = byId('propulsion_tail');
    const twin: Mutation = { ...tail, id: 'second_tail' };
    const w = make({ mutations: [...MUTATIONS, twin] }, { unlocked: [...(ALL.unlocked ?? []), twin.id] });
    w.evolutions = 1;
    mutate(w, { mutation: tail, rank: 1 });
    mutate(w, { mutation: byId('reinforced_membrane'), rank: 1 });
    const left = candidates(w).map((m) => m.id);
    expect(left).not.toContain('second_tail');
    expect(left).toEqual(expect.arrayContaining(['propulsion_tail', 'camouflage_skin']));
  });

  it('an energy crystal leans the next offer towards energy, and the offer spends it', () => {
    const cells = Array.from({ length: 256 }, () => 0);
    const map: WorldMap = {
      ...{ width: 16, height: 16, cells, start: { x: 3, y: 5 }, goal: { x: 9, y: 9 }, homes: [] },
      ...{ spots: [{ kind: 'crystal' as const, x: 3, y: 5 }], cols: 1, modules: [null] },
    };
    const w = createWorld({ map, content: REAL, seed: 1, start: ALL });
    expect(w.bias).toBeNull();
    step(w, NEUTRAL_FRAME);
    expect(w.bias).toBe('energy');
    noteOffer(w, sample(w, 1));
    expect(w.bias).toBeNull();
  });

  it('a synergy boosts what would complete it, by id or by tag, only when half had', () => {
    const w = make({ synergies: [synergy('guard', 'charge')] });
    const membrane = byId('electric_membrane');
    expect(completesSynergy(w, membrane)).toBe(false);
    mutate(w, { mutation: byId('reinforced_membrane'), rank: 1 });
    expect(completesSynergy(w, membrane)).toBe(true);
    expect(completesSynergy(w, byId('propulsion_tail'))).toBe(false);
    mutate(w, { mutation: membrane, rank: 1 });
    expect(completesSynergy(w, membrane)).toBe(false);
    expect(ids(sample(make(), 1))).toHaveLength(3);
  });
});
