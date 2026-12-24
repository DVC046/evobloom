import { MemoryHost, NO_GAINS } from '@eb/host';
import { newProfile } from '@eb/shared/schemas/profile';
import { describe, expect, it } from 'vitest';
import { InputState } from '../input/state';
import { dayOf, nextResearch, resultOf } from './result';
import { sampleContent, sampleMap } from './samples';
import { Session } from './session';

const nothing = { profile: newProfile(), gains: NO_GAINS };

function played(): Session {
  const session = new Session(
    { map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 },
    new InputState('keys'),
  );
  for (let i = 0; i < 90; i++) session.advance(1 / 60, () => null);
  return session;
}

describe('the end of a run', () => {
  it('is null while the run goes on, then its facts with the names’ keys', () => {
    const session = played();
    expect(resultOf(session, nothing)).toBeNull();
    session.quit();
    expect(resultOf(session, nothing)).toMatchObject({
      outcome: 'quit',
      steps: session.world.step,
      sizeClass: 1,
      mutations: [],
      killedBy: null,
      species: null,
    });
  });

  it('shows what is new to the archive with its kind, and pays for it', async () => {
    const session = played();
    session.quit();
    const summary = {
      ...session.summary(),
      outcome: 'goal' as const,
      energy: 95,
      choices: 1,
      mutations: [{ id: 'propulsion_tail', rank: 1 }],
      discoveries: ['nutrient_cell', 'propulsion_tail', 'arc_wake', 'energy_surge', 'rare_matter'],
    };
    session.summary = () => summary;
    const host = new MemoryHost({ ...newProfile(), archive: { discovered: ['nutrient_cell'] }, insight: 4 });
    const kept = await host.finishRun(summary, {
      mutations: [...session.world.content.mutations.values()],
      date: '2026-12-24',
    });
    if (!kept.ok) throw new Error(kept.reason);
    const result = resultOf(session, kept);
    expect(result?.discoveries.map(({ id, kind }) => [id, kind])).toEqual([
      ['propulsion_tail', 'mutation'],
      ['arc_wake', 'synergy'],
      ['energy_surge', 'event'],
      ['rare_matter', 'resource'],
    ]);
    // 3 for the energy, 1 for the choice, 5 for the objective, 2 for each of four entries.
    expect(result?.insight).toMatchObject({ gained: 17, total: 21 });
    expect(kept.profile.species).toMatchObject([{ id: 'species_1', date: '2026-12-24' }]);
    expect(result?.species).toEqual({ id: 'species_1', name: kept.profile.species[0]?.name });
  });

  it('names the cheapest research out of reach and not bought', () => {
    const first = nextResearch(0, []);
    expect(first).not.toBeNull();
    expect(nextResearch(first?.cost ?? 0, [])?.cost).toBeGreaterThan(first?.cost ?? 0);
    expect(nextResearch(0, ['field_notes'])?.name).not.toBe(first?.name);
    expect(nextResearch(1e6, [])).toBeNull();
  });

  it('writes the day as the species wants it', () => {
    expect(dayOf(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
