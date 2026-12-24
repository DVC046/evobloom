// Ten thousand pools from seeds, every one checked (docs/game/06-generation.md#fairness, M3.A5): a safe start, food at
// hand, the node reached by every size, a fair map from the first sub-seed or the safe layout. A failing seed is printed
// with its problems, so `generateMap` on that seed (with the real modules and radii) reproduces it.
import { BIOMES, BODIES, MODULES } from '@eb/game-data';
import { expect, it } from 'vitest';
import { generateMap, poolProblems } from './index';

const { console } = globalThis as unknown as { console: { log(line: string): void } };
const SEEDS = 10_000;
const radii = BODIES.flatMap((b) => b.radius);

it.each(BIOMES.filter((b) => b.available).map((b) => [b.id, b] as const))(
  `%s: ${SEEDS} seeds give fair pools, reachable by every size`,
  (_, biome) => {
    const failed: string[] = [];
    let retried = 0;
    let safe = 0;
    for (let seed = 0; seed < SEEDS; seed++) {
      const pool = generateMap({ biome, modules: MODULES, radii, seed });
      if (pool.tries > 1) retried++;
      if (pool.safe) safe++;
      const problems = pool.map ? poolProblems(pool.map, radii) : [...pool.problems];
      if (pool.safe) problems.push('no sub-seed gave a fair map');
      if (problems.length) failed.push(`seed ${seed} (${biome.id}): ${problems.join('; ')}`);
    }
    console.log(
      `${biome.id}: ${SEEDS} seeds, ${retried} needed a retry, ${safe} fell back to the safe layout`,
    );
    expect(failed.slice(0, 20)).toEqual([]);
    expect(safe).toBe(0);
    expect(retried / SEEDS).toBeLessThan(0.15);
  },
  1_800_000,
);
