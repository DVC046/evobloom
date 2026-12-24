import type { Species } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { backFrom, compare, orderOf, portraitOf, shownOf } from './parts';

const species = (id: string, mutations: Species['mutations'] = []): Species => ({
  ...{ id, name: id, body: 'primitive_blob', mutations, sizeClass: 3, colour: 'bloom_teal', seed: 1 },
  date: '2026-12-24',
});
const list = [species('species_1'), species('species_2'), species('species_3')];
const ids = (of: Species[]) => of.map((s) => s.id);

describe('the collection', () => {
  it('goes back one step at a time, and out from the list', () => {
    expect(backFrom({ at: 'two', id: 'a', other: 'b' })).toEqual({ at: 'one', id: 'a' });
    expect(backFrom({ at: 'pick', id: 'a' })).toEqual({ at: 'one', id: 'a' });
    expect(backFrom({ at: 'one', id: 'a' })).toEqual({ at: 'list' });
    expect(backFrom({ at: 'list' })).toBeNull();
  });

  it('puts the favourite first, then the newest', () => {
    expect(ids(orderOf({ species: list, favourite: 'species_2' }))).toEqual([
      'species_2',
      'species_3',
      'species_1',
    ]);
    expect(ids(orderOf({ species: list, favourite: null }))[0]).toBe('species_3');
  });

  it('shows the favourite on the main screen, else the newest, else none', () => {
    expect(shownOf({ species: list, favourite: 'species_1' })?.id).toBe('species_1');
    // A favourite an imported profile does not hold.
    expect(shownOf({ species: list, favourite: 'species_9' })?.id).toBe('species_3');
    expect(shownOf({ species: [], favourite: null })).toBeNull();
  });

  it('compares the ranks of every mutation either has', () => {
    const a = species('a', [
      { id: 'propulsion_tail', rank: 2 },
      { id: 'absorption_pores', rank: 1 },
    ]);
    const b = species('b', [
      { id: 'camouflage_skin', rank: 1 },
      { id: 'propulsion_tail', rank: 1 },
    ]);
    expect(compare(a, b).map((s) => [s.mutation.id, ...s.ranks])).toEqual([
      ['propulsion_tail', 2, 1],
      ['absorption_pores', 1, 0],
      ['camouflage_skin', 0, 1],
    ]);
  });

  it('draws a species with its parts, its size and its colour', () => {
    const portrait = portraitOf(species('a', [{ id: 'propulsion_tail', rank: 2 }]));
    expect(portrait).toMatchObject({ sizeClass: 3, colour: 'bloom_teal', parts: [{ rank: 2 }] });
    expect(portrait.body).not.toBe('');
  });
});
