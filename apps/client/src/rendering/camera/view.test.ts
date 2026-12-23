import { describe, expect, it } from 'vitest';
import type { Layout } from '../../app/screen-class';
import { distanceOf, type Focus, FRAMING, followStep, reachOf, spanOf, ZOOM_BY_SIZE } from './view';

const LAYOUTS = Object.keys(FRAMING) as Layout[];

describe('the camera', () => {
  it('eases out one step per size class, in every layout', () => {
    for (const layout of LAYOUTS) {
      const spans = ZOOM_BY_SIZE.map((_, i) => spanOf(layout, i + 1));
      expect(spans).toEqual([...spans].sort((a, b) => a - b));
      expect(new Set(spans).size).toBe(ZOOM_BY_SIZE.length);
    }
    expect(spanOf('column', 0)).toBe(spanOf('column', 1));
    expect(spanOf('column', 9)).toBe(spanOf('column', 5));
  });

  it('shows the span across the short side, whichever side that is', () => {
    const acrossHeight = (d: number) => 2 * d * Math.tan((12 * Math.PI) / 180);
    expect(acrossHeight(distanceOf(9, 390 / 844)) * (390 / 844)).toBeCloseTo(9);
    expect(acrossHeight(distanceOf(9, 844 / 390))).toBeCloseTo(9);
  });

  it('sits a little above centre only where the thumb plays below', () => {
    expect(FRAMING.column.y).toBeLessThan(0);
    expect([FRAMING.sideways, FRAMING.docked].map((f) => [f.x, f.y])).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });

  it('reaches further than what the middle of the window shows', () => {
    expect(reachOf(distanceOf(13, 1.6), 1.6)).toBeGreaterThan((13 * 1.6) / 2);
  });

  const swim = (hz: number, still = false): Focus => {
    const focus = { x: 0, z: 0, reach: 0 };
    for (let i = 1; i <= hz * 3; i++)
      followStep(focus, { x: (3.6 * i) / hz, z: 0, vx: 3.6, vz: 0 }, 1 / hz, still);
    return focus;
  };

  it('looks a little ahead of a swimming creature, and never ahead with reduced motion', () => {
    const at = 3.6 * 3;
    expect(swim(60).x - at).toBeGreaterThan(0.3);
    expect(swim(60).x - at).toBeLessThan(1);
    expect(swim(60, true).x).toBeLessThan(at);
  });

  it('follows alike at 30 and 120 frames a second', () => {
    expect(Math.abs(swim(30).x - swim(120).x)).toBeLessThan(0.06);
  });
});
