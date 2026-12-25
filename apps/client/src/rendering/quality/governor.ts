// The automatic quality: the steps it takes when frames run long. The pixel ratio, the device's up to 2, falls a
// quarter at a time to 1; the key light's shadows go (no shadow pass, the picture a little flatter: a third of a
// frame's cost on a slow processor, M5.D2) once the ratio is at its least, or as soon as a step of the ratio did not
// help: then the processor is what is slow, not the pixels. It never climbs back in the same visit: a picture that
// sharpens and softens flickers worse than a soft one. A fixed quality takes no step.

import type { Settings } from '@eb/shared/schemas/profile';
import { create } from 'zustand';
import { useSettings } from '../../settings/settings';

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
/** A step of the ratio helped when the frames after it are at least this much shorter than before. */
export const HELPED = 0.9;

export function startRatio(deviceRatio: number): number {
  return Math.min(RATIO_MAX, Math.max(RATIO_MIN, deviceRatio || 1));
}

/** The ratio of a fixed quality: `high` is the device's, `low` the least. `auto` has the governor's. */
export function fixedRatio(quality: 'high' | 'low', deviceRatio: number): number {
  return quality === 'high' ? startRatio(deviceRatio) : RATIO_MIN;
}

/** Counts frames and says when to take the next step down. */
export class QualityGovernor {
  ratio: number;
  shadows = true;
  private settle = SETTLE;
  private sum = 0;
  private count = 0;
  /** The mean frame before the last step of the ratio, while its help is to be judged. */
  private before = 0;

  constructor(deviceRatio: number) {
    this.ratio = startRatio(deviceRatio);
  }

  /** The frames from now are not judged until they settle: a canvas that holds its drawing (Prepare). */
  hold(): void {
    this.settle = SETTLE;
    this.sum = 0;
    this.count = 0;
  }

  /** One frame's length in milliseconds; true when it took a step. */
  frame(ms: number): boolean {
    if ((this.ratio <= RATIO_MIN && !this.shadows) || ms > GAP_MS) return false;
    if (this.settle > 0) {
      this.settle--;
      return false;
    }
    this.sum += ms;
    this.count++;
    if (this.count < WINDOW) return false;
    const mean = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    const helped = this.before === 0 || mean < this.before * HELPED;
    this.before = 0;
    if (mean <= LONG_FRAME_MS) return false;
    if (this.shadows && (this.ratio <= RATIO_MIN || !helped)) this.shadows = false;
    else {
      this.ratio = Math.max(RATIO_MIN, this.ratio - RATIO_STEP);
      this.before = mean;
    }
    this.settle = SETTLE;
    return true;
  }
}

/** The visit's governor and its steps: every canvas shares them, so the next one starts where this one ended. */
export const governor = new QualityGovernor(globalThis.devicePixelRatio ?? 1);
export const useGoverned = create<{ ratio: number; shadows: boolean }>(() => ({
  ratio: governor.ratio,
  shadows: governor.shadows,
}));

/** Tells the canvases the governor's step. */
export function noteStep(): void {
  useGoverned.setState({ ratio: governor.ratio, shadows: governor.shadows });
}

/** Whether the key light throws shadows at a quality: never at `low`, at `auto` until the governor takes them. */
export function shadowsAt(quality: Settings['quality'], governed: boolean): boolean {
  return quality === 'high' || (quality === 'auto' && governed);
}

/** Whether the key light throws shadows now. */
export function useShadows(): boolean {
  const quality = useSettings((s) => s.quality);
  const governed = useGoverned((s) => s.shadows);
  return shadowsAt(quality, governed);
}
