import { describe, expect, it } from 'vitest';
import { fixedRatio, GAP_MS, PixelRatioGovernor, RATIO_MIN, SETTLE, startRatio, WINDOW } from './pixel-ratio';

const run = (g: PixelRatioGovernor, frames: number, ms: number) => {
  for (let i = 0; i < frames; i++) g.frame(ms);
  return g.ratio;
};

describe('the pixel ratio', () => {
  it("starts at the device's, between 1 and 2", () => {
    expect([0, 0.75, 1.5, 3].map(startRatio)).toEqual([1, 1, 1.5, 2]);
  });

  it("is the device's or the least at a fixed quality", () => {
    expect([1, 1.5, 3].map((device) => fixedRatio('high', device))).toEqual([1, 1.5, 2]);
    expect([1, 1.5, 3].map((device) => fixedRatio('low', device))).toEqual([1, 1, 1]);
  });

  it('holds while frames are short, whatever a hidden tab adds', () => {
    const g = new PixelRatioGovernor(2);
    run(g, 500, 16.7);
    g.frame(GAP_MS + 5000);
    expect(run(g, 500, 16.7)).toBe(2);
  });

  it('steps down once per window of long frames, to the lowest and no further', () => {
    const g = new PixelRatioGovernor(2);
    expect(run(g, SETTLE + WINDOW - 1, 40)).toBe(2);
    expect(run(g, 1, 40)).toBe(1.75);
    expect(run(g, 2000, 40)).toBe(RATIO_MIN);
  });

  it('does not climb back', () => {
    const g = new PixelRatioGovernor(2);
    run(g, SETTLE + WINDOW, 40);
    expect(run(g, 2000, 8)).toBe(1.75);
  });
});
