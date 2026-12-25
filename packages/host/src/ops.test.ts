import type { RunSummary } from '@eb/shared/schemas';
import { DEFAULT_SETTINGS, newProfile, type Profile } from '@eb/shared/schemas/profile';
import { describe, expect, it } from 'vitest';
import { ASIDE_KEY, BrowserHost, type KeyStore, MemoryHost, PROFILE_KEY } from './index';

const RUN: RunSummary = {
  ...{
    seed: 7,
    rules: 1,
    body: 'blob',
    outcome: 'goal',
    steps: 5000,
    sizeClass: 2,
    energy: 95.5,
    biomass: 12.25,
  },
  ...{ choices: 1, mutations: [{ id: 'fin', rank: 1 }], objective: { done: 3, of: 3 } },
  ...{ eaten: [], hurtBy: [], killedBy: null, discoveries: ['grazer', 'fin'] },
};
const RECORDED = { mutations: [{ id: 'fin', nameRoot: 'velo' }], date: '2026-12-24' };
const NODE = { id: 'sparks', cost: 10 };

/** Two tabs on one device: each host has its own memory, the stores are shared. */
function device() {
  const texts = new Map<string, string>();
  const errors = { write: false };
  const store: KeyStore = {
    read: async (key) => texts.get(key) ?? null,
    write: async (key, text) => {
      if (errors.write) throw new Error('blocked');
      texts.set(key, text);
    },
  };
  let saves = 0;
  const tab = async () => {
    const host = new BrowserHost([store], () => `save${++saves}`);
    await host.load();
    return host;
  };
  return { texts, errors, tab };
}
const now = async (host: MemoryHost | BrowserHost) => (await host.load()).profile;

describe('finishRun', () => {
  it('adds the new entries, the Insight and the species of a success', async () => {
    const host = new MemoryHost({ ...newProfile(), archive: { discovered: ['grazer'] }, insight: 4 });
    const answer = await host.finishRun(RUN, RECORDED);
    // 3 for the energy, 1 for the choice, 5 for the objective, 2 for the one new entry.
    expect(answer).toMatchObject({ ok: true, gains: { entries: ['fin'], insight: 11 } });
    expect(answer.profile).toMatchObject({
      archive: { discovered: ['grazer', 'fin'] },
      insight: 15,
      species: [{ id: 'species_1', name: 'Velo minor', date: '2026-12-24' }],
    });
  });

  it('counts a run once, though a run of the same seed and length is another', async () => {
    const host = new MemoryHost();
    const { profile } = await host.finishRun(RUN, RECORDED);
    expect(await host.finishRun({ ...RUN }, RECORDED)).toEqual({
      ok: false,
      reason: 'counted',
      profile,
    });
    expect((await host.finishRun({ ...RUN, biomass: 13 }, RECORDED)).profile.species).toHaveLength(2);
  });

  it('refuses a run that goes on, and records no species of a lost one', async () => {
    const host = new MemoryHost();
    expect(await host.finishRun({ ...RUN, outcome: null }, RECORDED)).toMatchObject({ reason: 'running' });
    const lost = await host.finishRun({ ...RUN, outcome: 'quit' }, RECORDED);
    expect(lost).toMatchObject({ ok: true, gains: { species: null }, profile: { species: [] } });
  });
});

describe('research, species and the adaptation', () => {
  it('research pays the node once, and only with enough Insight', async () => {
    const host = new MemoryHost({ ...newProfile(), insight: 25 });
    expect((await host.research(NODE)).profile).toMatchObject({ insight: 15, research: ['sparks'] });
    expect(await host.research(NODE)).toMatchObject({ ok: false, reason: 'researched' });
    expect(await host.research({ id: 'depth', cost: 16 })).toMatchObject({ ok: false, reason: 'insight' });
    expect((await now(host)).insight).toBe(15);
  });

  it('a species is renamed to a free name, and may be the favourite', async () => {
    const host = new MemoryHost();
    await host.finishRun(RUN, RECORDED);
    await host.finishRun({ ...RUN, seed: 8 }, RECORDED);
    await host.renameSpecies('species_1', '  Old   Bubbles ');
    const { profile } = await host.renameSpecies('species_2', 'old bubbles');
    expect(profile.species.map((s) => s.name)).toEqual(['Old Bubbles', 'old bubbles II']);
    expect(await host.renameSpecies('species_1', '  ')).toMatchObject({ reason: 'name' });
    expect(await host.renameSpecies('species_9', 'x')).toMatchObject({ reason: 'unknown' });

    expect((await host.favourite('species_2')).profile.favourite).toBe('species_2');
    expect(await host.favourite('species_9')).toMatchObject({ reason: 'unknown' });
    expect((await host.favourite(null)).profile.favourite).toBeNull();
  });

  it('keeps the chosen adaptation', async () => {
    const host = new MemoryHost();
    expect((await host.chooseAdaptation('fin')).profile.adaptation).toBe('fin');
  });

  it('keeps the lessons learned, each once, in their order', async () => {
    const host = new MemoryHost();
    expect((await host.learnLessons(['swim', 'eat', 'swim'])).profile.lessons).toEqual(['swim', 'eat']);
    expect((await host.learnLessons(['eat', 'evolve'])).profile.lessons).toEqual(['swim', 'eat', 'evolve']);
    expect((await host.learnLessons([])).profile.lessons).toEqual(['swim', 'eat', 'evolve']);
  });
});

describe('export and import', () => {
  async function exported(): Promise<{ text: string; profile: Profile }> {
    const host = new MemoryHost({ ...newProfile(), settings: { ...DEFAULT_SETTINGS, language: 'hu' } });
    const { profile } = await host.finishRun(RUN, RECORDED);
    return { text: await host.exportProfile(), profile };
  }

  it('a file brings the whole profile to another device, which keeps its old one aside', async () => {
    const { text, profile } = await exported();
    const { texts, tab } = device();
    const host = await tab();
    await host.saveSettings({ ...DEFAULT_SETTINGS, language: 'de' });
    expect(await host.importProfile(text)).toMatchObject({ ok: true, profile, saved: true });
    expect(await now(await tab())).toEqual(profile);
    expect(texts.get(`${ASIDE_KEY}.1`)).toContain('"language":"de"');
  });

  it('refuses a bad file with the reason and changes nothing', async () => {
    const { text } = await exported();
    const { texts, tab } = device();
    const host = await tab();
    const before = texts.get(PROFILE_KEY);
    const bad = [
      [text.replace('"insight":13', '"insight":999'), 'tampered'],
      [text.slice(0, 80), 'not_a_profile'],
      ['null', 'not_a_profile'],
      ['{"seed":1}', 'not_a_profile'],
    ];
    for (const [file, reason] of bad) {
      expect(file).not.toBe(text);
      expect(await host.importProfile(file as string)).toMatchObject({ ok: false, reason });
    }
    expect([...texts]).toEqual([[PROFILE_KEY, before]]);
  });

  it('refuses the file of a newer version, and one whose profile is broken', async () => {
    const fileOf = (profile: object) => new MemoryHost(profile as Profile).exportProfile();
    const host = new MemoryHost();
    const newer = await fileOf({ ...newProfile(), version: 99 });
    expect(await host.importProfile(newer)).toMatchObject({ reason: 'newer' });
    const broken = await fileOf({ ...newProfile(), insight: -4 });
    expect(await host.importProfile(broken)).toMatchObject({ reason: 'corrupt' });
  });
});

describe('two tabs', () => {
  it('add to one profile, neither undoes the other', async () => {
    const { tab } = device();
    const [one, two] = [await tab(), await tab()];
    await one.finishRun(RUN, RECORDED);
    await two.saveSettings({ ...DEFAULT_SETTINGS, language: 'hu' });
    expect((await two.finishRun({ ...RUN, seed: 8 }, RECORDED)).profile.species).toHaveLength(2);
    expect(await one.finishRun({ ...RUN, seed: 8 }, RECORDED)).toMatchObject({ reason: 'counted' });
    const profile = await now(await tab());
    expect(profile.settings.language).toBe('hu');
    expect(profile.species.map((s) => s.id)).toEqual(['species_1', 'species_2']);
  });

  it('what one could not save is made again over what the other did', async () => {
    const { errors, tab } = device();
    const [one, two] = [await tab(), await tab()];
    errors.write = true;
    expect(await one.finishRun(RUN, RECORDED)).toMatchObject({ ok: true, saved: false });
    errors.write = false;
    await two.saveSettings({ ...DEFAULT_SETTINGS, language: 'hu' });
    await one.chooseAdaptation('fin');
    expect(await now(await tab())).toMatchObject({
      settings: { ...DEFAULT_SETTINGS, language: 'hu' },
      adaptation: 'fin',
      species: [{ id: 'species_1' }],
    });
  });

  it('that began two saves at once play the one that stayed, the other is set aside', async () => {
    const { texts, tab } = device();
    const one = await tab();
    await one.finishRun(RUN, RECORDED);
    const kept = texts.get(PROFILE_KEY) as string;
    texts.delete(PROFILE_KEY);
    const two = await tab();
    await two.saveSettings({ ...DEFAULT_SETTINGS, language: 'hu' });
    await one.chooseAdaptation('fin');
    const mine = JSON.parse(texts.get(`${ASIDE_KEY}.1`) as string);
    expect(mine).toEqual(JSON.parse(kept));
    expect(await now(await tab())).toMatchObject({
      settings: { ...DEFAULT_SETTINGS, language: 'hu' },
      adaptation: 'fin',
      species: [],
    });
  });

  it('stops writing when the other is a newer version of the game', async () => {
    const { texts, tab } = device();
    const host = await tab();
    const newer = JSON.stringify({ save: 'save1', rev: 9, profile: { version: 99 } });
    texts.set(PROFILE_KEY, newer);
    expect(await host.chooseAdaptation('fin')).toMatchObject({ ok: true, saved: false, problem: 'newer' });
    expect(texts.get(PROFILE_KEY)).toBe(newer);
  });
});
