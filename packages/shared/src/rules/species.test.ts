import { describe, expect, it } from 'vitest';
import { MAX_SPECIES_NAME, Species } from '../schemas/species';
import { type RecordedRun, type Recording, speciesName, speciesOf, uniqueName } from './species';

const ROOTS = {
  ...{ propulsion_tail: 'velo', reinforced_membrane: 'testa', absorption_pores: 'pora' },
  ...{ regenerative_cells: 'vivi', electric_membrane: 'volta', camouflage_skin: 'umbra' },
};
const mutations = Object.entries(ROOTS).map(([id, nameRoot]) => ({ id, nameRoot }));
const pairs = mutations.flatMap((a) => mutations.filter((b) => b !== a).map((b) => [a, b] as const));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const run: RecordedRun = {
  ...{ outcome: 'goal', seed: 7, body: 'primitive_blob', sizeClass: 2 },
  mutations: [
    { id: 'propulsion_tail', rank: 1 },
    { id: 'reinforced_membrane', rank: 1 },
  ],
};
const recording: Recording = { mutations, known: [], date: '2026-12-24' };

describe('the name', () => {
  it.each(pairs)('$0.id grown before $1.id', (a, b) => {
    const grown = (...ranks: [number, number]) => ({
      sizeClass: 5,
      mutations: [a, b].map(({ id }, i) => ({ id, rank: ranks[i] as number })),
    });
    const [first, second] = [a.nameRoot, b.nameRoot];
    expect(speciesName(grown(1, 1), mutations)).toBe(`${capital(first)}-${second} magna`);
    expect(speciesName(grown(2, 1), mutations)).toBe(`${capital(first)}-${second} magna`);
    expect(speciesName(grown(1, 2), mutations)).toBe(`${capital(second)}-${first} magna`);
  });

  it('takes the two strongest of more', () => {
    const more = [...run.mutations, { id: 'camouflage_skin', rank: 3 }];
    expect(speciesName({ sizeClass: 2, mutations: more }, mutations)).toBe('Umbra-velo minor');
  });

  it('ends by the size class', () => {
    const names = [0, 1, 2, 3, 4, 5].map(
      (sizeClass) => speciesName({ ...run, sizeClass }, mutations).split(' ')[1],
    );
    expect(names).toEqual(['minima', 'minima', 'minor', 'media', 'major', 'magna']);
  });

  it('is made of one root, or of none', () => {
    expect(speciesName({ sizeClass: 1, mutations: run.mutations.slice(0, 1) }, mutations)).toBe(
      'Velo minima',
    );
    expect(speciesName({ sizeClass: 1, mutations: [] }, mutations)).toBe('Proto minima');
  });
});

describe('a unique name', () => {
  it('takes the first free numeral', () => {
    expect(uniqueName('Velo minor', ['Vivi minor'])).toBe('Velo minor');
    expect(uniqueName('Velo minor', ['velo MINOR'])).toBe('Velo minor II');
    expect(uniqueName('Velo minor', ['Velo minor', 'Velo minor II', 'Velo minor IV'])).toBe('Velo minor III');
  });

  it('stays unique and in length however many there are', () => {
    const names: string[] = [];
    for (let i = 0; i < 60; i++) names.push(uniqueName('x'.repeat(MAX_SPECIES_NAME), names));
    expect(new Set(names).size).toBe(60);
    expect(Math.max(...names.map((n) => n.length))).toBe(MAX_SPECIES_NAME);
    expect([names[3], names[8], names[48]].map((n) => n?.split(' ')[1])).toEqual(['IV', 'IX', 'XLIX']);
  });
});

describe('the species of a run', () => {
  it('keeps what the run was, by the schema', () => {
    const species = speciesOf(run, recording);
    expect(species).toEqual({
      ...{ id: 'species_1', name: 'Velo-testa minor', body: 'primitive_blob', mutations: run.mutations },
      ...{ sizeClass: 2, colour: 'bloom_teal', seed: 7, date: '2026-12-24' },
    });
    expect(Species.parse(species)).toEqual(species);
  });

  it('is equal for equal summaries', () => {
    expect(speciesOf(JSON.parse(JSON.stringify(run)), recording)).toEqual(speciesOf(run, recording));
  });

  it('is none for a run that did not succeed', () => {
    for (const outcome of ['died', 'quit', null] as const)
      expect(speciesOf({ ...run, outcome }, recording)).toBeNull();
  });

  it('gets its own id and name beside the known ones', () => {
    const known = [
      { id: 'species_4', name: 'Velo-testa minor' },
      { id: 'species_2', name: 'My first' },
    ];
    expect(speciesOf(run, { ...recording, known })).toMatchObject({
      id: 'species_5',
      name: 'Velo-testa minor II',
    });
  });
});
