import { describe, expect, it } from 'vitest';
import { nodeRank } from './assets';

describe('nodeRank', () => {
  it('reads the rank a node grows at from its name', () => {
    expect(nodeRank('rank_2')).toBe(2);
    expect(nodeRank('rank_3_left')).toBe(3);
  });
  it('is rank I for every other node', () => {
    for (const node of ['root', 'plates', 'cell_2', 'ranks', 'rank_', 'franken_rank_2', 'rank_2x'])
      expect(nodeRank(node), node).toBe(1);
  });
});
