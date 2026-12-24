import { describe, expect, it } from 'vitest';
import { quantile, summarize } from './frames';

describe('a recording of frames', () => {
  it('reads its quantiles from the sorted times', () => {
    const sorted = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(quantile(sorted, 0.5)).toBe(50);
    expect(quantile(sorted, 0.99)).toBe(99);
    expect(quantile(sorted, 1)).toBe(100);
    expect(quantile([], 0.5)).toBe(0);
  });

  it('tells the long frame and the dearest draw', () => {
    const report = summarize([16, 17, 16, 50], [90, 120, 95, 100], 2);
    expect(report).toMatchObject({ frames: 4, medianMs: 16, longestMs: 50, mostCalls: 120, meanCalls: 101 });
    expect(report.ratio).toBe(2);
    expect(summarize([], [], 1)).toMatchObject({ frames: 0, mostCalls: 0 });
  });
});
