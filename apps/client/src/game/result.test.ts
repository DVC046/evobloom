import { newProfile } from '@eb/shared/schemas/profile';
import { describe, expect, it } from 'vitest';
import { InputState } from '../input/state';
import { dayOf, endOf, nextResearch } from './result';
import { sampleContent, sampleMap } from './samples';
import { Session } from './session';

const before = { profile: newProfile(), species: [], date: '2026-12-24' };

function played(): Session {
  const session = new Session(
    { map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 },
    new InputState('keys'),
  );
  for (let i = 0; i < 90; i++) session.advance(1 / 60, () => null);
  return session;
}

describe('the end of a run', () => {
  it('is null while the run goes on, then the summary with the names’ keys', () => {
    const session = played();
    expect(endOf(session, before)).toBeNull();
    session.quit();
    const end = endOf(session, before);
    expect(end?.summary).toEqual(session.summary());
    expect(end?.gains.species).toBeNull();
    expect(end?.result).toMatchObject({
      outcome: 'quit',
      steps: session.world.step,
      sizeClass: 1,
      mutations: [],
      killedBy: null,
      species: null,
    });
  });

  it('shows what is new to the archive with its kind, and pays for it', () => {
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
    const profile = { archive: { discovered: ['nutrient_cell'] }, insight: 4 };
    const end = endOf(session, { ...before, profile });
    expect(end?.result.discoveries.map(({ id, kind }) => [id, kind])).toEqual([
      ['propulsion_tail', 'mutation'],
      ['arc_wake', 'synergy'],
      ['energy_surge', 'event'],
      ['rare_matter', 'resource'],
    ]);
    // 3 for the energy, 1 for the choice, 5 for the objective, 2 for each of four entries.
    expect(end?.result.insight).toMatchObject({ gained: 17, total: 21 });
    expect(end?.gains.species).toMatchObject({ id: 'species_1', date: '2026-12-24' });
    expect(end?.result.species).toEqual({ id: 'species_1', name: end?.gains.species?.name });
  });

  it('names the cheapest research still out of reach', () => {
    const first = nextResearch(0);
    expect(first).not.toBeNull();
    expect(nextResearch(first?.cost ?? 0)?.cost).toBeGreaterThan(first?.cost ?? 0);
    expect(nextResearch(1e6)).toBeNull();
  });

  it('writes the day as the species wants it', () => {
    expect(dayOf(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
