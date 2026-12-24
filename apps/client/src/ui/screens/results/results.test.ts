import { describe, expect, it } from 'vitest';
import { COUNT_MS, clockOf, countAt, nameFrom } from './parts';

describe('the results', () => {
  it('tells the time of a run in minutes and seconds', () => {
    expect(clockOf(0)).toEqual({ minutes: 0, seconds: '00' });
    expect(clockOf(59)).toEqual({ minutes: 0, seconds: '00' });
    expect(clockOf(60 * 65 + 30)).toEqual({ minutes: 1, seconds: '05' });
  });

  it('counts up from nothing to the whole, never past it', () => {
    expect(countAt(17, -200)).toBe(0);
    expect(countAt(17, COUNT_MS / 2)).toBeGreaterThan(8);
    expect(countAt(17, COUNT_MS)).toBe(17);
    expect(countAt(17, COUNT_MS * 9)).toBe(17);
  });

  it('takes a typed name tidied, keeps the old one for an empty one, and gives a taken one a numeral', () => {
    expect(nameFrom('  Old   Bubbles ', 'Proto minor', [])).toBe('Old Bubbles');
    expect(nameFrom('   ', 'Proto minor', [])).toBe('Proto minor');
    expect(nameFrom('bubbles', 'Proto minor', ['Bubbles'])).toBe('bubbles II');
    expect(nameFrom('x'.repeat(60), 'Proto minor', [])).toHaveLength(40);
  });
});
