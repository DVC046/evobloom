import { newProfile } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { adaptationsOf, isFirstRun, runStartOf } from './start';

const MUTATIONS = [
  { id: 'fin', unlock: 'start', rarity: 'common' },
  { id: 'horn', unlock: 'research', rarity: 'common' },
  { id: 'gill', unlock: 'start', rarity: 'rare' },
  { id: 'spark', unlock: 'research', rarity: 'rare' },
] as const;
const CONTENT = {
  mutations: MUTATIONS,
  research: [
    { id: 'sparks', unlocks: { kind: 'mutation', mutation: 'spark' } },
    { id: 'horns', unlocks: { kind: 'mutation', mutation: 'horn' } },
    { id: 'again', unlocks: { kind: 'reroll', perRun: 2 } },
    { id: 'depth', unlocks: { kind: 'deep_ranks' } },
    { id: 'head_start', unlocks: { kind: 'starting_adaptation', rarity: 'common' } },
  ],
} as const;

const BARE = { unlocked: [], rerolls: 0, deepRanks: false };

describe('isFirstRun', () => {
  it('a new profile runs its first run gently; one counted run ends it', () => {
    expect(isFirstRun(newProfile())).toBe(true);
    expect(isFirstRun({ ...newProfile(), counted: ['7:300:abc'] })).toBe(false);
  });
});

describe('runStartOf', () => {
  it('a fresh profile unlocks nothing and starts bare', () => {
    expect(runStartOf(newProfile(), CONTENT)).toEqual(BARE);
    expect(runStartOf(newProfile(), CONTENT, { unlockAll: false })).toEqual(BARE);
  });

  it('unlockAll unlocks every research mutation, in the content order, a reroll and deep ranks', () => {
    expect(runStartOf(newProfile(), CONTENT, { unlockAll: true })).toEqual({
      unlocked: ['horn', 'spark'],
      rerolls: 1,
      deepRanks: true,
    });
  });

  it('the profile does not make the run stronger: insight and discoveries change nothing', () => {
    const old = { ...newProfile(), insight: 900, archive: { discovered: ['horn', 'fin'] } };
    expect(runStartOf(old, CONTENT)).toEqual(runStartOf(newProfile(), CONTENT));
  });

  it('research opens its mutations in the content order, rerolls and deep ranks', () => {
    const profile = { ...newProfile(), research: ['sparks', 'horns', 'again', 'depth', 'no_longer_there'] };
    expect(runStartOf(profile, CONTENT)).toEqual({
      unlocked: ['horn', 'spark'],
      rerolls: 2,
      deepRanks: true,
    });
  });

  it('starts with the chosen adaptation once researched, of its rarity and in the pool', () => {
    const start = (adaptation: string, research: string[]) =>
      runStartOf({ ...newProfile(), adaptation, research }, CONTENT).adaptation;
    expect(start('fin', ['head_start'])).toBe('fin');
    expect(start('fin', [])).toBeUndefined();
    expect(start('gill', ['head_start'])).toBeUndefined();
    expect(start('horn', ['head_start'])).toBeUndefined();
    expect(start('horn', ['head_start', 'horns'])).toBe('horn');
    expect(start('gone', ['head_start'])).toBeUndefined();
  });

  it('tells which adaptations there are to choose from: none before the research', () => {
    expect(adaptationsOf({ research: ['horns'] }, CONTENT)).toEqual([]);
    expect(adaptationsOf({ research: ['head_start'] }, CONTENT)).toEqual(['fin']);
    expect(adaptationsOf({ research: ['head_start', 'horns', 'sparks'] }, CONTENT)).toEqual(['fin', 'horn']);
  });
});
