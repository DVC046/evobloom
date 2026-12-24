import { describe, expect, it } from 'vitest';
import type { Archive } from '../schemas/profile';
import { insightFor, newEntries, type PaidRun } from './insight';

const empty: Archive = { discovered: [] };
const run = (of: Partial<PaidRun>): PaidRun => ({
  ...{ outcome: 'goal', energy: 0, choices: 0, discoveries: [] },
  ...of,
});
/** What a won run pays beyond the objective's 5. */
const beyond = (of: Partial<PaidRun>, archive = empty) => insightFor(run(of), archive) - 5;

describe('what a won run pays, by the table', () => {
  it('5 for the objective', () => {
    expect(insightFor(run({}), empty)).toBe(5);
  });

  it('1 for every 30 energy, nothing for the rest', () => {
    expect([0, 29, 30, 59, 100].map((energy) => beyond({ energy }))).toEqual([0, 0, 1, 1, 3]);
  });

  it('1 for each mutation chosen', () => {
    expect([1, 5].map((choices) => beyond({ choices }))).toEqual([1, 5]);
  });

  it('2 for each entry the archive has not, once', () => {
    const discoveries = ['grazer', 'hunter', 'grazer', 'bloom'];
    expect(beyond({ discoveries })).toBe(6);
    expect(beyond({ discoveries }, { discovered: ['hunter'] })).toBe(4);
    expect(beyond({ discoveries }, { discovered: discoveries })).toBe(0);
    expect(newEntries({ discoveries }, { discovered: ['hunter'] })).toEqual(['grazer', 'bloom']);
  });
});

describe('a failed run', () => {
  it('pays half, rounded up, and nothing for the objective', () => {
    expect(insightFor(run({ outcome: 'died', energy: 60, choices: 2 }), empty)).toBe(2);
    expect(insightFor(run({ outcome: 'died', energy: 60, choices: 3 }), empty)).toBe(3);
    expect(insightFor(run({ outcome: 'quit', energy: 30 }), empty)).toBe(1);
    expect(insightFor(run({ outcome: 'died' }), empty)).toBe(0);
  });

  it('pays its new entries in full', () => {
    const discoveries = ['grazer', 'hunter', 'bloom'];
    expect(insightFor(run({ outcome: 'died', energy: 60, choices: 2, discoveries }), empty)).toBe(8);
  });
});
