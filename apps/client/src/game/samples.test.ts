import { createWorld } from '@eb/game-core';
import { newProfile } from '@eb/shared/schemas/profile';
import { describe, expect, it } from 'vitest';
import { adaptationOf, runOptions, unlocksAll } from './samples';

const poolOf = (search: string, dev = true) =>
  createWorld(runOptions(search, 1, newProfile(), dev)).pool.map((m) => m.id);

describe('runOptions', () => {
  it('a fresh profile never has the research mutations in its pool', () => {
    const pool = poolOf('');
    expect(pool).not.toContain('camouflage_skin');
    expect(pool).not.toContain('electric_membrane');
    expect(pool).toContain('propulsion_tail');
  });

  it('?unlock=all in development puts Camouflage Skin and Electric Membrane in the pool', () => {
    expect(poolOf('?unlock=all')).toEqual(expect.arrayContaining(['camouflage_skin', 'electric_membrane']));
  });

  it('?unlock=all does nothing in a production build, nor any other value', () => {
    expect(unlocksAll('?unlock=all', false)).toBe(false);
    expect(unlocksAll('?unlock=some', true)).toBe(false);
    expect(poolOf('?unlock=all', false)).toEqual(poolOf(''));
  });

  it('?adapt=<id> in development begins the run with that mutation at rank I, never in production', () => {
    const grown = (search: string, dev = true) =>
      createWorld(runOptions(search, 1, newProfile(), dev)).creature.mutations.map((m) => [
        m.mutation.id,
        m.rank,
      ]);
    expect(grown('?adapt=regenerative_cells')).toEqual([['regenerative_cells', 1]]);
    expect(grown('?adapt=regenerative_cells', false)).toEqual([]);
    expect(grown('')).toEqual([]);
    expect(adaptationOf('?adapt=', true)).toBeNull();
    expect(() => grown('?adapt=no_such')).toThrow(/no mutation "no_such"/);
  });

  it('gives each run the pool of its seed, and first_pool whatever the seed', () => {
    const mapOf = (search: string, run: number) => runOptions(search, run, newProfile(), true).map;
    const first = mapOf('', 1);
    expect(first).toMatchObject({ width: 64, height: 48 });
    expect(mapOf('', 2).cells).not.toEqual(first.cells);
    expect(mapOf('?seed=1', 1)).toEqual(first);
    expect(mapOf('?play=first_pool', 2)).toEqual(mapOf('?play=first_pool', 1));
  });

  it('keeps the page sample and the seed of the run', () => {
    const options = runOptions('?seed=40', 3, newProfile(), true);
    expect(options.seed).toBe(42);
    expect(options.map.width).toBeGreaterThan(0);
  });
});
