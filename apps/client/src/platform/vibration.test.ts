import { PLAYER, type SimEvent } from '@eb/game-core';
import { describe, expect, it } from 'vitest';
import { buzzOf, vibrate } from './vibration';

const hurt = (who: number) => ({
  type: 'damaged',
  who,
  by: 3,
  id: 'x',
  amount: 1,
  left: 2,
  angle: 0,
  x: 0,
  y: 0,
});

describe('vibration', () => {
  it('buzzes for the creature hurt and a mutation grown, the stronger first', () => {
    expect(buzzOf([hurt(4)] as SimEvent[])).toBeNull();
    expect(buzzOf([hurt(PLAYER)] as SimEvent[])).toEqual([35]);
    expect(buzzOf([hurt(PLAYER), { type: 'mutated', id: 'm', rank: 1, x: 0, y: 0 }] as SimEvent[])).toEqual([
      20, 60, 40,
    ]);
  });

  it('is silent where the browser has none, or throws', () => {
    expect(vibrate([35], {})).toBe(false);
    expect(vibrate([35], undefined)).toBe(false);
    expect(
      vibrate([35], {
        vibrate: () => {
          throw new Error('no');
        },
      }),
    ).toBe(false);
    const got: unknown[] = [];
    expect(vibrate([35], { vibrate: (p) => got.push(p) > 0 })).toBe(true);
    expect(got).toEqual([[35]]);
  });
});
