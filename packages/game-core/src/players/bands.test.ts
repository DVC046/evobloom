import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import { expect, it } from 'vitest';
import type { RunSummary } from '../summary';
import { BANDS, choiceShares, measure, outside, synergyEdges } from './bands';
import type { Played } from './play';

const played = (
  seconds: number,
  outcome: 'goal' | 'died' | null,
  taken: string[],
  hurt: number | null,
  synergies: string[] = [],
) =>
  ({
    summary: {
      ...{ steps: seconds * STEPS_PER_SECOND, outcome, sizeClass: 3, energy: 100, choices: taken.length },
      discoveries: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
      killedBy: outcome === 'died' ? 'hunter' : null,
    } as RunSummary,
    firstHurt: hurt === null ? null : hurt * STEPS_PER_SECOND,
    offered: ['fin', 'shell', 'pore'],
    taken,
    synergies,
    stepsShown: outcome === 'goal' ? [0, 2] : [0],
  }) satisfies Played;

it('measures medians, shares and what each mutation led to', () => {
  const m = measure([
    played(20, 'goal', ['fin', 'fin', 'shell'], null),
    played(30, 'goal', ['shell', 'shell', 'shell'], 25),
    played(40, 'died', ['fin'], 5),
    // Left when its time was up: neither won nor died.
    played(600, null, [], 20),
  ]);
  expect(m).toMatchObject({ runs: 4, length: [20, 40, 600], size: 3, won: 0.5, died: 0.25, calm: 0.75 });
  // 3 for 100 energy, 5 for the objective, 1 for each card taken; the lost runs do not count.
  expect(m.insight).toEqual([11, 11, 11]);
  // 2 more for each of the seven it met.
  expect(m.firstInsight).toEqual([25, 25, 25]);
  expect(m.killedBy).toEqual({ hunter: 1 });
  expect(m.shown).toEqual({ fin: 4, shell: 4, pore: 4 });
  expect(m.taken).toEqual({ fin: 3, shell: 4 });
  expect(m.had).toEqual({ fin: 2, shell: 2 });
  expect(m.wonWith).toEqual({ fin: 1, shell: 2 });
});

it('names the bands that break', () => {
  const good = measure(
    Array.from({ length: 10 }, () => played(93, 'goal', ['fin', 'fin', 'fin', 'shell', 'shell'], null)),
  );
  expect(outside(good, BANDS.cautious)).toEqual([]);
  const bad = measure([played(200, 'died', ['fin', 'fin', 'fin', 'shell', 'shell'], 3)]);
  expect(outside(bad, BANDS.cautious)).toEqual(['length', 'won', 'died', 'calm']);
});

it("weighs each synergy's wins against the player's, and each mutation's share of the cards taken", () => {
  const m = measure([
    played(20, 'goal', ['fin', 'shell'], null, ['armour']),
    played(20, 'goal', ['fin', 'shell'], null, ['armour', 'armour']),
    played(20, 'died', ['fin', 'shell', 'pore', 'pore'], null, ['armour', 'speed']),
    played(20, 'died', ['pore', 'pore'], null, ['speed']),
  ]);
  // Half the runs won; two of three with armour did, none with speed.
  expect(synergyEdges(m)).toEqual({ armour: 2 / 3 / 0.5, speed: 0 });
  expect(choiceShares(m, ['fin', 'shell', 'pore', 'tail'])).toEqual({
    fin: 0.3,
    shell: 0.3,
    pore: 0.4,
    tail: 0,
  });
  expect(m.stepShown).toEqual({ 0: 4, 2: 2 });
});
