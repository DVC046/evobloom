// The profile a spec begins with, as runs and the settings would have left it: a later copy of the same save.
import type { Page } from '@playwright/test';

/** Lays these over the saved profile; the page reads it when it opens next. Call it once the game has opened. */
export const giveProfile = (page: Page, changes: Record<string, unknown>): Promise<void> =>
  page.evaluate((changes) => {
    const copy = JSON.parse(localStorage.getItem('eb.profile') ?? 'null');
    copy.rev += 1;
    const { settings, ...rest } = changes as { settings?: object };
    Object.assign(copy.profile, rest);
    Object.assign(copy.profile.settings, settings);
    localStorage.setItem('eb.profile', JSON.stringify(copy));
  }, changes);

const species = (n: number, name: string, sizeClass: number, mutations: [string, number][]) => ({
  id: `species_${n}`,
  name,
  body: 'primitive_blob',
  mutations: mutations.map(([id, rank]) => ({ id, rank })),
  sizeClass,
  colour: 'bloom_teal',
  seed: n,
  date: `2026-12-2${n}`,
});

/** A profile with something on every screen: species, discoveries, Insight for a node, the lessons done. */
export const RICH = {
  insight: 95,
  lessons: ['swim', 'eat', 'grow', 'evolve', 'beware'],
  archive: { discovered: ['floating_grazer', 'small_hunter', 'propulsion_tail', 'electric_membrane'] },
  species: [
    species(1, 'Velo-testa media', 3, [
      ['propulsion_tail', 2],
      ['reinforced_membrane', 1],
    ]),
    species(2, 'Volta-umbra magna', 5, [
      ['electric_membrane', 3],
      ['camouflage_skin', 2],
    ]),
  ],
};
