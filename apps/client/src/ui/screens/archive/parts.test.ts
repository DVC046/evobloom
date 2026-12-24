import { describe, expect, it } from 'vitest';
import {
  biomesOf,
  type Entry,
  entriesOf,
  GAME,
  notesOf,
  portraitOf,
  preciseIn,
  relationsOf,
  rolesWith,
  TABS,
} from './parts';

const none = new Set<string>();
const find = (tab: (typeof TABS)[number], id: string): Entry => {
  const entry = entriesOf(tab, none).find((e) => e.of.id === id);
  if (!entry) throw new Error(`no ${id} in ${tab}`);
  return entry;
};
const ids = (list: readonly { id: string }[]) => list.map((x) => x.id);

describe('the entries', () => {
  it('has every discovery of the content in one tab, the common first', () => {
    const all = TABS.flatMap((tab) => entriesOf(tab, none));
    const discoveries =
      GAME.organisms.length +
      GAME.resources.filter((r) => r.discovery).length +
      GAME.mutations.length +
      GAME.synergies.filter((s) => !s.hidden).length +
      GAME.events.length;
    expect(all).toHaveLength(discoveries);
    const organisms = entriesOf('organisms', none);
    expect(organisms[0]?.kind).toBe('organism');
    expect(organisms.at(-1)?.kind).toBe('resource');
    const mutations = entriesOf('mutations', none).map((e) => e.of as { unlock: string });
    expect(mutations.findIndex((m) => m.unlock === 'research')).toBeGreaterThan(0);
  });

  it('shows a hidden synergy only once it is found', () => {
    const lib = { ...GAME, synergies: GAME.synergies.map((s, i) => ({ ...s, hidden: i === 0 })) };
    const hidden = GAME.synergies[0]?.id ?? '';
    expect(ids(entriesOf('synergies', none, lib).map((e) => e.of))).not.toContain(hidden);
    expect(ids(entriesOf('synergies', new Set([hidden]), lib).map((e) => e.of))).toContain(hidden);
  });

  it('pictures a model, a mutation on the body, a synergy with its parts', () => {
    expect(portraitOf(find('organisms', 'small_hunter'))).toEqual({ kind: 'model', asset: 'small_hunter' });
    expect(portraitOf(find('mutations', 'propulsion_tail'))).toMatchObject({
      kind: 'creature',
      focus: 'propulsion_tail',
    });
    const synergy = portraitOf(find('synergies', 'living_fortress'));
    expect(synergy.kind === 'creature' && synergy.parts).toHaveLength(2);
    expect(portraitOf(find('events', 'energy_surge'))).toEqual({ kind: 'model', asset: 'energy_crystal' });
  });
});

describe('where and with what', () => {
  it('finds each in the biome it lives, lies, happens or is offered in', () => {
    for (const tab of TABS)
      for (const entry of entriesOf(tab, none))
        expect(ids(biomesOf(entry)), entry.of.id).toEqual(['primordial_pools']);
  });

  it('knows what eats what, what leans the offer and what grows together', () => {
    const hunter = relationsOf(find('organisms', 'small_hunter'));
    expect(ids(hunter.eats)).toContain('tiny_swimmer');
    expect(ids(hunter.eatenBy)).toEqual(['basic_predator']);
    expect(relationsOf(find('organisms', 'prism_swimmer')).leans).toBe('energy');
    const electric = relationsOf(find('mutations', 'electric_membrane'));
    expect(ids(electric.leanedBy)).toEqual(expect.arrayContaining(['prism_swimmer', 'energy_crystal']));
    expect(ids(electric.with)).toEqual(expect.arrayContaining(['arc_wake', 'overcharge']));
    expect(ids(relationsOf(find('synergies', 'living_fortress')).with)).toEqual(
      expect.arrayContaining(['reinforced_membrane', 'regenerative_cells']),
    );
    expect(ids(relationsOf(find('events', 'energy_surge')).brings)).toEqual([
      'energy_crystal',
      'prism_swimmer',
    ]);
  });
});

describe('Field Notes', () => {
  it('is bought with the research node that makes the clues precise', () => {
    const node = GAME && { research: [] as string[] };
    expect(preciseIn(node)).toBe(false);
    expect(preciseIn({ research: ['field_notes'] })).toBe(true);
  });

  it('names the densest module roles of a marker, at most two', () => {
    const module = (role: 'basin' | 'chamber' | 'garden', row: string) =>
      ({ id: role, biome: 'b', role, weight: 1, doors: [], cells: [row] }) as never;
    expect(
      rolesWith('r', [module('basin', '..r.'), module('chamber', 'rr..'), module('garden', '....')]),
    ).toEqual(['chamber', 'basin']);
    expect(rolesWith('x', [module('basin', '....')])).toEqual([]);
  });

  it('names the module and the event of each clue', () => {
    expect(notesOf(find('organisms', 'basic_predator')).where).toEqual(['territory']);
    const prism = notesOf(find('organisms', 'prism_swimmer'));
    expect(prism.where).toContain('crystal');
    expect(ids(prism.when)).toEqual(['energy_surge']);
    expect(notesOf(find('organisms', 'rare_matter')).where).toContain('chamber');
    expect(notesOf(find('events', 'energy_surge'))).toMatchObject({
      where: expect.arrayContaining(['crystal']),
    });
    expect(notesOf(find('events', 'nutrient_bloom')).from).toBeGreaterThan(0);
    expect(notesOf(find('mutations', 'electric_membrane')).research).toBe(
      'research.bioelectric_studies.name',
    );
    expect(notesOf(find('mutations', 'propulsion_tail')).research).toBeNull();
  });
});
