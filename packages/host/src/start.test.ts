import { newProfile } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { runStartOf } from './start';

const MUTATIONS = [
  { id: 'fin', unlock: 'start' },
  { id: 'horn', unlock: 'research' },
  { id: 'gill', unlock: 'start' },
  { id: 'spark', unlock: 'research' },
] as const;

const BARE = { unlocked: [], rerolls: 0, deepRanks: false };

describe('runStartOf', () => {
  it('a fresh profile unlocks nothing and starts bare', () => {
    expect(runStartOf(newProfile(), MUTATIONS)).toEqual(BARE);
    expect(runStartOf(newProfile(), MUTATIONS, { unlockAll: false })).toEqual(BARE);
  });

  it('unlockAll unlocks every research mutation, in the content order, a reroll and deep ranks', () => {
    expect(runStartOf(newProfile(), MUTATIONS, { unlockAll: true })).toEqual({
      unlocked: ['horn', 'spark'],
      rerolls: 1,
      deepRanks: true,
    });
  });

  it('the profile does not make the run stronger: insight and discoveries change nothing', () => {
    const old = { ...newProfile(), insight: 900, archive: { discovered: ['horn', 'fin'] } };
    expect(runStartOf(old, MUTATIONS)).toEqual(runStartOf(newProfile(), MUTATIONS));
  });
});
