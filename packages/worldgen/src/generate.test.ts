import { BIOMES, BODIES, MODULES } from '@eb/game-data';
import { MODULE_SIZE, ModuleRole } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import {
  assembleMap,
  type GeneratedPool,
  generateMap,
  MAX_TRIES,
  type PoolMap,
  type PoolRequest,
  poolProblems,
  printMap,
  safeLayout,
} from './index';

const radii = BODIES.flatMap((b) => b.radius);
const biome = BIOMES.find((b) => b.available);
if (!biome) throw new Error('no biome to test on');
const make = (seed: string | number, over: Partial<PoolRequest> = {}): GeneratedPool =>
  generateMap({ biome, modules: MODULES, radii, seed, ...over });
const mapOf = ({ map, problems }: { map: PoolMap | null; problems: readonly string[] }): PoolMap => {
  expect(problems).toEqual([]);
  if (!map) throw new Error('no map');
  return map;
};
const rolesOf = (map: PoolMap) => map.modules.map((m) => m?.role);
const count = (map: PoolMap, role: ModuleRole) => rolesOf(map).filter((r) => r === role).length;

describe('a map from a seed', () => {
  const maps = Array.from({ length: 24 }, (_, seed) => mapOf(make(seed)));

  it('is the same for the same seed, and another for another', () => {
    for (const seed of [0, 7, 'daily-2026-12-23']) expect(make(seed)).toEqual(make(seed));
    expect(make('7')).toEqual(make(7));
    expect(new Set(maps.map(printMap)).size).toBe(maps.length);
  });

  it('has the biome’s size and its roles in their numbers', () => {
    for (const map of maps) {
      expect([map.cols, map.rows]).toEqual([biome.cols, biome.rows]);
      for (const role of ['start', 'goal', 'territory', 'garden'] as const) expect(count(map, role)).toBe(1);
      expect(count(map, 'chamber')).toBeLessThanOrEqual(1);
    }
    const seen = new Set(maps.flatMap(rolesOf));
    expect(ModuleRole.options.filter((r) => !seen.has(r))).toEqual([]);
  });

  it('is fair, with the goal at least three modules from the start', () => {
    for (const map of maps) {
      expect(poolProblems(map, radii)).toEqual([]);
      const [start, goal] = (['start', 'goal'] as const).map((r) => map.modules.find((m) => m?.role === r));
      if (!start || !goal) throw new Error('no start or goal');
      expect(Math.abs(start.col - goal.col) + Math.abs(start.row - goal.row)).toBeGreaterThanOrEqual(3);
    }
  });

  it('is printed', () => {
    expect(printMap(mapOf(make(1)))).toMatchSnapshot();
  });

  it.each(ModuleRole.options)('prints a %s as it lies on a map', (role) => {
    const map = maps.find((m) => count(m, role) > 0);
    const module = map?.modules.find((m) => m?.role === role);
    if (!map || !module) throw new Error(`no map with the role ${role}`);
    const lines = printMap(map)
      .split('\n')
      .slice(module.row * MODULE_SIZE, (module.row + 1) * MODULE_SIZE)
      .map((line) => line.slice(module.col * MODULE_SIZE, (module.col + 1) * MODULE_SIZE));
    expect(`${module.id}, open ${module.open.join(' ')}\n${lines.join('\n')}`).toMatchSnapshot();
  });

  it('draws by weight', () => {
    const modules = MODULES.map((m) =>
      m.role === 'tunnels' || m.role === 'chamber' ? { ...m, weight: 0 } : m,
    );
    for (let seed = 0; seed < 8; seed++) {
      const map = mapOf(make(seed, { modules }));
      expect(count(map, 'tunnels') + count(map, 'chamber')).toBe(0);
    }
  });
});

describe('when no seed will do', () => {
  it.each([
    [4, 3],
    [3, 2],
    [2, 4],
    [8, 8],
  ])('the safe layout of %i × %i modules is fair', (cols, rows) => {
    const map = mapOf(assembleMap(safeLayout({ cols, rows }, MODULES)));
    expect(poolProblems(map, radii)).toEqual([]);
    expect(count(map, 'territory')).toBe(1);
  });

  it('tries every sub-seed, then says what is wrong with the safe layout', () => {
    const modules = MODULES.map((m) =>
      m.role === 'start' ? { ...m, cells: m.cells.map((row) => row.replace(/[na]/g, '.')) } : m,
    );
    const { map, problems, tries, safe } = make(1, { modules, biome: { ...biome, cols: 3, rows: 2 } });
    expect([map, tries, safe]).toEqual([null, MAX_TRIES, true]);
    expect(problems).toEqual([expect.stringMatching(/^\d food spots near the start, not 6$/)]);
  });

  it('names what the data lacks', () => {
    const without = (...roles: ModuleRole[]) =>
      make(1, { modules: MODULES.filter((m) => !roles.includes(m.role)) }).problems;
    expect(without('garden')).toEqual([`${biome.id} has no module with the role garden`]);
    expect(without('basin', 'tunnels', 'crystal')).toEqual([`${biome.id} has no module to fill its map`]);
    expect(make(1, { biome: { ...biome, id: 'elsewhere' } }).problems).toHaveLength(5);
    expect(make(1, { biome: { ...biome, cols: 2, rows: 2 } }).problems).toEqual([
      '2 × 2 modules leave no place for a territory away from the start',
    ]);
    expect(make(1, { radii: [] }).problems).toEqual(['no body radius to check the map for']);
  });
});

it('the checks see dens by the start, a goal too far in and what is shut off', () => {
  const map = mapOf(make(1));
  const { start } = map;
  const den = { ...map, homes: [{ kind: 'hunter' as const, x: start.x, y: start.y }] };
  expect(poolProblems(den, radii)).toEqual([
    `a hunter den at (${start.x}, ${start.y}) is in or next to the start module`,
  ]);
  expect(poolProblems(map, [0.5, 3])).toEqual(['a body of radius 3 does not reach the goal']);
  const shut = { ...map, spots: [...map.spots, { kind: 'rare' as const, x: 0, y: 0 }] };
  expect(poolProblems(shut, radii)).toEqual(['1 spots and dens are shut off, the first at (0, 0)']);
});
