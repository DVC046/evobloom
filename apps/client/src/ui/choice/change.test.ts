import { createWorld } from '@eb/game-core';
import { SOURCE_CATALOG } from '@eb/game-data/i18n';
import { describe, expect, it } from 'vitest';
import { sampleContent, sampleMap } from '../../game/samples';
import { changeOf, opensOf } from './change';

const content = sampleContent();
const mutation = (id: string) => {
  const found = content.mutations.find((m) => m.id === id);
  if (!found) throw new Error(id);
  return found;
};

describe('what a card changes', () => {
  it('tells its first effect, and the rank before it on a rank up', () => {
    const tail = mutation('propulsion_tail');
    expect(changeOf({ mutation: tail, rank: 1 })).toEqual({ key: 'ui.change.stat.speed', value: '+12%' });
    expect(changeOf({ mutation: tail, rank: 2 })).toEqual({
      key: 'ui.change.stat.speed',
      value: '+12% → +20%',
    });
  });

  it('has a line for the first effect of every mutation, and a text for it', () => {
    for (const m of content.mutations) {
      for (let rank = 1; rank <= m.ranks.length; rank++) {
        const line = changeOf({ mutation: m, rank });
        expect(line, m.id).not.toBeNull();
        expect(SOURCE_CATALOG, m.id).toHaveProperty([line?.key ?? '']);
      }
    }
  });
});

describe('the synergies a card opens', () => {
  it('names those its mutation would complete, never a hidden one', () => {
    const world = createWorld({ map: sampleMap('first_pool', 1), content, seed: 1 });
    const offer = content.mutations.map((m) => ({ mutation: m, rank: 1 }));
    // Nothing is grown yet: no card completes a synergy of two.
    expect(opensOf(world, offer).flat()).toEqual([]);
    for (const synergy of content.synergies ?? []) {
      const [first, second] = synergy.needs.map((id) =>
        content.mutations.find((m) => m.id === id || m.tags.includes(id)),
      );
      if (!first || !second) continue;
      world.creature.mutations.splice(0, Infinity, { mutation: first, rank: 1 });
      const opens = opensOf(world, [{ mutation: second, rank: 1 }])[0];
      expect(opens, synergy.id).toEqual(synergy.hidden ? [] : [synergy.name]);
    }
  });
});
