import { RESEARCH } from '@eb/game-data';
import { describe, expect, it } from 'vitest';
import { iconOf, orderOf } from './parts';

describe('the research screen', () => {
  it('shows the cheapest first while nothing is bought', () => {
    const costs = orderOf(RESEARCH, []).map((n) => n.cost);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    expect(costs).toHaveLength(RESEARCH.length);
  });

  it('puts the choice before a run first once bought, and other bought nodes last', () => {
    const choice = RESEARCH.find((n) => n.unlocks.kind === 'starting_adaptation')?.id ?? '';
    const other = RESEARCH.find((n) => n.unlocks.kind === 'mutation')?.id ?? '';
    const ids = orderOf(RESEARCH, [other, choice]).map((n) => n.id);
    expect(ids[0]).toBe(choice);
    expect(ids.at(-1)).toBe(other);
  });

  it('has an icon of its own for every node', () => {
    const icons = RESEARCH.map(iconOf);
    expect(new Set(icons).size).toBe(RESEARCH.length);
    expect(icons).not.toContain('research');
  });
});
