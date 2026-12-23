import { describe, expect, it } from 'vitest';
import { BODY } from '../../rendering/effects/body';
import { flashOf } from './flash';

describe('a hurt organism', () => {
  it('flashes at once and fades', () => {
    expect(flashOf(0)).toBe(1);
    expect(flashOf(BODY.hurt.flash / 2)).toBeCloseTo(0.5);
    expect(flashOf(BODY.hurt.flash)).toBe(0);
  });

  it('does not flash before its first hit', () => {
    expect(flashOf(Number.NaN)).toBe(0);
  });
});
