// A thousand pools from seeds (docs/systems/worldgen.md#from-a-seed): every one fair, few made twice.
import { BIOMES, BODIES, MODULES, RESOURCES } from '@eb/game-data';
import { expect, it } from 'vitest';
import { FACING, generateMap, moduleAt, poolProblems } from './index';

const { console } = globalThis as unknown as { console: { log(line: string): void } };
const SEEDS = 1000;
const radii = BODIES.flatMap((b) => b.radius);
const firstThreshold = Math.max(...BODIES.map((b) => b.evolveAt[0] ?? 0));

it.each(BIOMES.filter((b) => b.available).map((b) => [b.id, b] as const))(
  `%s: ${SEEDS} seeds give fair pools`,
  (_, biome) => {
    const energy = (kind: keyof typeof biome.spots) =>
      RESOURCES.find((r) => r.id === biome.spots[kind])?.energy ?? 0;
    const failed: string[] = [];
    const tries: Record<number, number> = {};
    let without = 0;
    for (let seed = 0; seed < SEEDS; seed++) {
      const pool = generateMap({ biome, modules: MODULES, radii, seed });
      tries[pool.tries] = (tries[pool.tries] ?? 0) + 1;
      const { map } = pool;
      const problems = map ? poolProblems(map, radii) : [...pool.problems];
      if (pool.safe) problems.push('no sub-seed gave a fair map');
      if (map) {
        if (!map.modules.some((m) => m?.role === 'crystal')) without++;
        // Whichever way it leaves, the start and the next module feed the first evolution.
        const start = moduleAt(map, map.start.x, map.start.y);
        for (const door of start?.open ?? []) {
          const col = (start?.col ?? 0) + FACING[door].dx;
          const row = (start?.row ?? 0) + FACING[door].dy;
          const food = map.spots.filter((s) => {
            const m = moduleAt(map, s.x, s.y);
            return m === start || (m?.col === col && m.row === row);
          });
          const sum = food.reduce((total, s) => total + energy(s.kind), 0);
          if (sum < firstThreshold) problems.push(`${sum} energy by door ${door}, not ${firstThreshold}`);
        }
      }
      if (problems.length) failed.push(`seed ${seed}: ${problems.join('; ')}`);
    }
    const retried = SEEDS - (tries[1] ?? 0);
    console.log(
      `${biome.id}: ${((100 * retried) / SEEDS).toFixed(1)} % of ${SEEDS} seeds needed a retry; ` +
        `pools by tries ${JSON.stringify(tries)}; ${without} without a crystal module`,
    );
    expect(failed).toEqual([]);
    expect(retried / SEEDS).toBeLessThan(0.15);
  },
  600_000,
);
