import { describe, expect, it } from 'vitest';
import {
  fixedRatio,
  GAP_MS,
  QualityGovernor,
  RATIO_MIN,
  SETTLE,
  shadowsAt,
  startRatio,
  WINDOW,
} from './governor';

const run = (g: QualityGovernor, frames: number, ms: number) => {
  for (let i = 0; i < frames; i++) g.frame(ms);
  return g.ratio;
};
/** The frames from one step to the next while they stay long. */
const STEP = SETTLE + WINDOW;

describe('the automatic quality', () => {
  it("starts at the device's ratio, between 1 and 2, with shadows", () => {
    expect([0, 0.75, 1.5, 3].map(startRatio)).toEqual([1, 1, 1.5, 2]);
    expect(new QualityGovernor(2).shadows).toBe(true);
  });

  it("is the device's ratio or the least at a fixed quality", () => {
    expect([1, 1.5, 3].map((device) => fixedRatio('high', device))).toEqual([1, 1.5, 2]);
    expect([1, 1.5, 3].map((device) => fixedRatio('low', device))).toEqual([1, 1, 1]);
  });

  it('holds while frames are short, whatever a hidden tab adds', () => {
    const g = new QualityGovernor(2);
    run(g, 500, 16.7);
    g.frame(GAP_MS + 5000);
    expect(run(g, 500, 16.7)).toBe(2);
    expect(g.shadows).toBe(true);
  });

  it('steps the ratio down once per window of long frames while each step helps, to the lowest, and keeps the shadows', () => {
    const g = new QualityGovernor(2);
    // Frames the pixels make long: a quarter off the ratio takes a good share off them.
    const pixels = (frames: number) => {
      for (let i = 0; i < frames; i++) g.frame(15 * g.ratio ** 2);
      return g.ratio;
    };
    expect(pixels(STEP - 1)).toBe(2);
    expect(g.frame(60)).toBe(true);
    expect(g.ratio).toBe(1.75);
    expect(pixels(10 * STEP)).toBe(RATIO_MIN);
    expect(g.shadows).toBe(true);
  });

  it('takes the shadows when a step of the ratio did not help, then the rest of the ratio, and no further', () => {
    const g = new QualityGovernor(2);
    expect(run(g, STEP, 40)).toBe(1.75);
    expect(g.shadows).toBe(true);
    expect(run(g, STEP, 40)).toBe(1.75);
    expect(g.shadows).toBe(false);
    expect(run(g, 3 * STEP, 40)).toBe(RATIO_MIN);
    expect(g.frame(40)).toBe(false);
  });

  it('takes the shadows at the least ratio while frames stay long', () => {
    const g = new QualityGovernor(1);
    expect(run(g, STEP, 40)).toBe(RATIO_MIN);
    expect(g.shadows).toBe(false);
  });

  it('does not climb back', () => {
    const g = new QualityGovernor(2);
    run(g, STEP, 40);
    expect(run(g, 2000, 8)).toBe(1.75);
  });

  it('judges no frame while a canvas holds its drawing', () => {
    const g = new QualityGovernor(2);
    for (let i = 0; i < 500; i++) {
      g.hold();
      g.frame(100);
    }
    expect(g.ratio).toBe(2);
    // Held last, the next frames settle first.
    g.hold();
    expect(run(g, STEP - 1, 40)).toBe(2);
  });

  it('throws shadows at high always, at low never, at auto until they are taken', () => {
    expect([
      shadowsAt('high', false),
      shadowsAt('low', true),
      shadowsAt('auto', true),
      shadowsAt('auto', false),
    ]).toEqual([true, false, true, false]);
  });
});
