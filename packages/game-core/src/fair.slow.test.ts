// Fair from the seed, as players find it (docs/game/07-fairness.md, docs/game/06-generation.md#fairness, M3.A5): on
// 200 pools by seed, each its own map, a beginner survives its first minute, few are hurt in the first 20 s, and the way
// out of the start is open at every size the creature may grow to. A failing seed is printed with its profile.
import { MUTATIONS } from '@eb/game-data';
import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import type { PoolMap } from '@eb/worldgen';
import { expect, it } from 'vitest';
import { hasWayOut, waysOut } from './creature/way-out';
import { playRun } from './players/play';
import { createPlayer, PROFILES, type ProfileName } from './players/player';
import { CONTENT, poolOf } from './players/real';
import { createWorld } from './world';

const { console } = globalThis as unknown as { console: { log(line: string): void } };
const SEEDS = 200;
const MINUTE = 60 * STEPS_PER_SECOND;
const CALM = 20 * STEPS_PER_SECOND;
const TIMEOUT = 900_000;
const unlocked = MUTATIONS.map((m) => m.id);
const pools: PoolMap[] = Array.from({ length: SEEDS }, (_, i) => poolOf(i + 1));

/** One minute of each seed's pool with a profile; the seed is its index plus one. */
const minutes = (name: ProfileName) =>
  pools.map((map, i) => {
    const seed = i + 1;
    const world = createWorld({ map, content: CONTENT, seed, start: { unlocked } });
    return { seed, played: playRun(world, { player: createPlayer(PROFILES[name], seed), most: MINUTE }) };
  });

it.each(['cautious', 'greedy', 'random'] as ProfileName[])(
  'a %s player is hurt in its first 20 s on few of the pools',
  (name) => {
    const hurt = minutes(name).filter(({ played }) => played.firstHurt !== null && played.firstHurt < CALM);
    const calm = 1 - hurt.length / SEEDS;
    console.log(
      `${name}: ${(calm * 100).toFixed(1)} % of ${SEEDS} pools calm in 20 s; hurt on seeds ${hurt.map((h) => h.seed).join(', ')}`,
    );
    // The random player sees no danger by design: its floor is the one balance.ts holds it to.
    const floor = name === 'random' ? 0.7 : 0.95;
    expect(calm, `${name} hurt on seeds ${hurt.map((h) => h.seed).join(', ')}`).toBeGreaterThanOrEqual(floor);
  },
  TIMEOUT,
);

it(
  'a cautious player survives its first minute on 99 pools in 100',
  () => {
    const died = minutes('cautious').filter(({ played }) => played.summary.outcome === 'died');
    const survived = 1 - died.length / SEEDS;
    console.log(
      `cautious: ${(survived * 100).toFixed(1)} % survive the first minute; died on seeds ${died.map((d) => d.seed).join(', ')}`,
    );
    expect(survived, `cautious died on seeds ${died.map((d) => d.seed).join(', ')}`).toBeGreaterThanOrEqual(
      0.99,
    );
  },
  TIMEOUT,
);

it(
  'from the start, the way out is open at every size the creature may grow to',
  () => {
    const shut: string[] = [];
    pools.forEach((map, i) => {
      const { creature, body } = createWorld({ map, content: CONTENT, seed: i + 1, start: { unlocked } });
      waysOut(map, body).forEach((way, k) => {
        if (!hasWayOut(map, way, creature.x, creature.y)) shut.push(`seed ${i + 1} at size class ${k + 2}`);
      });
    });
    console.log(`${shut.length} sizes with no way out from the start`);
    expect(shut.slice(0, 20)).toEqual([]);
  },
  TIMEOUT,
);
