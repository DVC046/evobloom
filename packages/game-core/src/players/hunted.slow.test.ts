// What a mutation or a synergy is worth to a hunted creature (docs/systems/balance.md).
import { BODIES, MUTATIONS, SYNERGIES } from '@eb/game-data';
import type { Body, Effect, Mutation, Synergy } from '@eb/shared/schemas';
import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import { expect, it } from 'vitest';
import { PLAYER } from '../damage';
import { mutate } from '../evolve/evolve';
import { type Content, createWorld } from '../world';
import { playRun } from './play';
import { createPlayer, PROFILES } from './player';
import { CONTENT, MAP } from './real';

const { console } = globalThis as unknown as { console: { log(line: string): void } };
const seconds = (steps: number) => steps / STEPS_PER_SECOND;

/** Two minutes as small prey: it never grows or evolves, so what it is given is all that differs. */
const HUNTED: Content = {
  ...CONTENT,
  bodies: BODIES.map((b): Body => ({ ...b, growAt: b.growAt.map((_, i) => 1e6 + i), evolveAt: [1e6] })),
  objective: { ...CONTENT.objective, steps: [{ kind: 'collect_energy', amount: 1e6 }] },
};
const TWO_MINUTES = 120 * STEPS_PER_SECOND;
const HUNTED_SEEDS = 80;

/** What a greedy player goes through with these mutations at a rank, a run on average. */
function hunted(has: readonly Mutation[], rank = 1, synergies: readonly Synergy[] = []) {
  const sum = { died: 0, hits: 0, charged: 0, missing: 0, steps: 0 };
  for (let seed = 1; seed <= HUNTED_SEEDS; seed++) {
    const world = createWorld({ map: MAP, content: { ...HUNTED, synergies }, seed });
    for (const mutation of has) for (let r = 1; r <= rank; r++) mutate(world, { mutation, rank: r });
    const { creature: c } = world;
    c.health = c.maxHealth;
    const { summary } = playRun(world, {
      player: createPlayer(PROFILES.greedy, seed),
      most: TWO_MINUTES,
      onStep: ({ events }) => {
        sum.missing += c.maxHealth - c.health;
        for (const e of events) {
          // A hunter's bites: what the mutations here are against.
          if (e.type === 'damaged' && e.who === PLAYER && world.organisms[e.by]?.bite) sum.hits += 1;
          else if (e.type === 'charge_fired') sum.charged += 1;
        }
      },
    });
    sum.steps += summary.steps;
    if (summary.outcome === 'died') sum.died += 1;
  }
  return {
    died: sum.died / HUNTED_SEEDS,
    hits: sum.hits / (seconds(sum.steps) / 60),
    charged: sum.charged / HUNTED_SEEDS,
    missing: sum.missing / sum.steps,
  };
}

const adding = (kind: Effect['kind']) =>
  SYNERGIES.find((s) => s.adds.some((e) => e.kind === kind)) as Synergy;
const needed = (s: Synergy) => s.needs.map((id) => MUTATIONS.find((m) => m.id === id) as Mutation);
/** The same two mutations without their synergy and with it. */
function apart(kind: Effect['kind']) {
  const synergy = adding(kind);
  const [without, on] = [hunted(needed(synergy)), hunted(needed(synergy), 1, [synergy])];
  console.log(`${synergy.id}: without ${JSON.stringify(without)}, with ${JSON.stringify(on)}`);
  return { without, on };
}

it('regeneration saves a hunted creature, and each rank leaves room for the next', () => {
  const cells = MUTATIONS.filter((m) => m.ranks.some((effects) => effects.some((e) => e.kind === 'regen')));
  const bare = hunted([]);
  const ranks = [1, 2, 3].map((rank) => hunted(cells, rank));
  console.log(`regeneration: none ${JSON.stringify(bare)}, by rank ${JSON.stringify(ranks)}`);
  const [one, two, three] = ranks.map((r) => r.missing) as [number, number, number];
  expect(ranks[0]?.died).toBeLessThan(bare.died / 2);
  expect(one).toBeLessThan(bare.missing / 2);
  expect(two).toBeLessThan(one * 0.85);
  expect(three).toBeLessThan(two * 0.85);
}, 900_000);

it('a burst charge hurts followers and spares the creature hits', () => {
  const { without, on } = apart('burst_charge');
  expect(on.charged).toBeGreaterThan(3);
  expect(on.hits).toBeLessThan(without.hits * 0.95);
}, 900_000);

it('feeding unseen spares the creature hits', () => {
  const { without, on } = apart('feed_unseen');
  expect(on.hits).toBeLessThan(without.hits * 0.85);
}, 900_000);

it('sooner regeneration leaves the creature healthier', () => {
  const { without, on } = apart('regen_sooner');
  expect(on.missing).toBeLessThan(without.missing * 0.9);
}, 900_000);
