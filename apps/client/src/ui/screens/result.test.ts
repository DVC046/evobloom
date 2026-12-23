import { describe, expect, it } from 'vitest';
import { clockOf } from './Result';

describe('the result', () => {
  it('tells the time of a run in minutes and seconds', () => {
    expect(clockOf(0)).toEqual({ minutes: 0, seconds: '00' });
    expect(clockOf(59)).toEqual({ minutes: 0, seconds: '00' });
    expect(clockOf(60 * 65 + 30)).toEqual({ minutes: 1, seconds: '05' });
  });
});
