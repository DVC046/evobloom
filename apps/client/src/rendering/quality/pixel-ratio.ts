// The pixel ratio that falls when frames run long: the device's, up to 2, stepped down while the mean
// frame stays over budget. It never climbs back in the same visit: a ratio that rises and falls flickers
// worse than a soft picture.
import { create } from 'zustand';

export const RATIO_MAX = 2;
export const RATIO_MIN = 1;
export const RATIO_STEP = 0.25;
/** Frames judged together, and the mean length over which they are too long (under 45 a second). */
export const WINDOW = 45;
export const LONG_FRAME_MS = 1000 / 45;
/** Frames ignored at the start (shaders compile) and after a step (the canvas resizes). */
export const SETTLE = 30;
/** A gap this long is a hidden tab or a stall, not a frame. */
export const GAP_MS = 250;

export function startRatio(deviceRatio: number): number {
  return Math.min(RATIO_MAX, Math.max(RATIO_MIN, deviceRatio || 1));
}

/** The ratio of a fixed quality: `high` is the device's, `low` the least. `auto` has the governor's. */
export function fixedRatio(quality: 'high' | 'low', deviceRatio: number): number {
  return quality === 'high' ? startRatio(deviceRatio) : RATIO_MIN;
}

/** Counts frames and says when to step the ratio down. */
export class PixelRatioGovernor {
  ratio: number;
  private settle = SETTLE;
  private sum = 0;
  private count = 0;

  constructor(deviceRatio: number) {
    this.ratio = startRatio(deviceRatio);
  }

  /** One frame's length in milliseconds; returns the new ratio when it changes, else null. */
  frame(ms: number): number | null {
    if (this.ratio <= RATIO_MIN || ms > GAP_MS) return null;
    if (this.settle > 0) {
      this.settle--;
      return null;
    }
    this.sum += ms;
    this.count++;
    if (this.count < WINDOW) return null;
    const mean = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    if (mean <= LONG_FRAME_MS) return null;
    this.ratio = Math.max(RATIO_MIN, this.ratio - RATIO_STEP);
    this.settle = SETTLE;
    return this.ratio;
  }
}

/** The visit's governor and its ratio: every canvas shares them, so the next one starts where this one ended. */
export const governor = new PixelRatioGovernor(globalThis.devicePixelRatio ?? 1);
export const usePixelRatio = create<{ ratio: number }>(() => ({ ratio: governor.ratio }));
