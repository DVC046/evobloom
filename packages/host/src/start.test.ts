import { newProfile } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { runStartOf } from './start';

const MUTATIONS = [
  { id: 'fin', unlock: 'start' },
  { id: 'horn', unlock: 'research' },
  { id: 'gill', unlock: 'start' },
  { id: 'spark', unlock: 'research' },
] as const;

describe('runStartOf', () => {
  it('a fresh profile unlocks nothing and starts bare', () => {
    expect(runStartOf(newProfile(), MUTATIONS)).toEqual({ unlocked: [] });
    expect(runStartOf(newProfile(), MUTATIONS, { unlockAll: false })).toEqual({ unlocked: [] });
  });

  it('unlockAll unlocks every research mutation, in the content order, and no first one', () => {
    expect(runStartOf(newProfile(), MUTATIONS, { unlockAll: true })).toEqual({ unlocked: ['horn', 'spark'] });
  });

  it('the profile does not make the run stronger: insight and discoveries change nothing', () => {
    const old = { ...newProfile(), insight: 900, archive: { discovered: ['horn', 'fin'] } };
    expect(runStartOf(old, MUTATIONS)).toEqual(runStartOf(newProfile(), MUTATIONS));
  });
});
