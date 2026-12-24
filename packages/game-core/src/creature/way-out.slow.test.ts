// No map shuts a creature in, however large it grows (docs/systems/creature.md#growth), and what the map's part costs.
import { MUTATIONS } from '@eb/game-data';
import { moduleAt, type PoolMap, reachFrom } from '@eb/worldgen';
import { expect, it } from 'vitest';
import { playRun } from '../players/play';
import { createPlayer, PROFILES } from '../players/player';
import { CONTENT, MAP, poolOf } from '../players/real';
import { createWorld, type World } from '../world';

// Packages compile without the DOM's and Node's types; both have these two.
const { performance, console } = globalThis as unknown as {
  performance: { now(): number };
  console: { log(line: string): void };
};

const RUNS = 18;
/** Long enough to reach the last size class: more energy and evolutions than the game asks for. */
const LONG = {
  ...CONTENT.objective,
  steps: CONTENT.objective.steps.map((s) =>
    s.kind === 'collect_energy' ? { ...s, amount: 140 } : s.kind === 'evolve' ? { ...s, count: 5 } : s,
  ),
};
const unlocked = MUTATIONS.map((m) => m.id);

/** Where a run begins: as always, or fed up to the last class but still small, at the chamber's rare matter. */
type Begin = (world: World) => boolean;
const asAlways: Begin = () => true;
const inTheChamber: Begin = ({ map, creature, body }) => {
  if (!map.modules.some((m) => m?.role === 'chamber')) return false;
  // An open cell of every chamber; its middle may be rock.
  const inside = map.spots.find(
    (s) => s.kind === 'rare' && moduleAt(map as PoolMap, s.x, s.y)?.role === 'chamber',
  );
  if (!inside) throw new Error('a chamber without rare matter');
  creature.x = inside.x + 0.5;
  creature.y = inside.y + 0.5;
  creature.biomass = body.growAt.at(-1) as number;
  return true;
};

it.each([
  ['the first pool', () => MAP, asAlways],
  ['the pools by seed', poolOf, asAlways],
  ['the pools by seed, from inside their chamber,', poolOf, inTheChamber],
] as [string, (seed: number) => PoolMap, Begin][])(
  'every long run in %s ends within five minutes',
  (_, mapOf, begin) => {
    const going: string[] = [];
    let largest = 0;
    let runs = 0;
    for (const name of ['cautious', 'greedy'] as const)
      for (let seed = 1; seed <= RUNS; seed++) {
        const content = { ...CONTENT, objective: LONG };
        const world = createWorld({ map: mapOf(seed), content, seed, start: { unlocked, deepRanks: true } });
        if (!begin(world)) continue;
        runs += 1;
        playRun(world, { player: createPlayer(PROFILES[name], seed), most: 300 * 60 });
        const { x, y, sizeClass, energy } = world.creature;
        if (sizeClass === 5) largest += 1;
        if (world.ended === null)
          going.push(
            `${name} ${seed}: class ${sizeClass}, ${energy} energy, ${world.evolutions} evolutions at ${x.toFixed(1)}, ${y.toFixed(1)}`,
          );
      }
    console.log(`${going.length} of ${runs} still going, ${largest} in class 5`);
    expect(going).toEqual([]);
    expect(largest).toBeGreaterThan(runs / 2);
  },
  600_000,
);

it('the ways out of a pool are worked out in a few milliseconds', () => {
  const map = poolOf(1);
  const radii = CONTENT.bodies[0]?.radius.slice(1) ?? [];
  let best = Number.POSITIVE_INFINITY;
  for (let round = 0; round < 20; round++) {
    const before = performance.now();
    for (const radius of radii) reachFrom(map, map.goal, radius);
    best = Math.min(best, performance.now() - before);
  }
  console.log(
    `the ways out of ${map.width} × ${map.height} u for ${radii.length} sizes: ${best.toFixed(1)} ms`,
  );
  // Far above what it takes, so that only another order of cost fails.
  expect(best).toBeLessThan(40);
});
