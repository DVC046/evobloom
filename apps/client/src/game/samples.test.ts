import { createWorld } from '@eb/game-core';
import { newProfile } from '@eb/shared/schemas/profile';
import { describe, expect, it } from 'vitest';
import { runOptions, unlocksAll } from './samples';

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

  it('keeps the page sample and the seed of the run', () => {
    const options = runOptions('?seed=40', 3, newProfile(), true);
    expect(options.seed).toBe(42);
    expect(options.map.width).toBeGreaterThan(0);
  });
});
