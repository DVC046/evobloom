// What frames cost one by one, for the perf spec and an agent (`window.__game.perf`): the time from frame to frame
// and each frame's draw calls (docs/systems/client.md#what-a-frame-costs). The probe's `frameMs` is a mean over half
// a second; this keeps every frame, so a long one shows. What a step costs in the page: steps.ts.
import { probeStats } from '../rendering/probe/probe-store';

export interface FrameReport {
  frames: number;
  /** Time from frame to frame, in ms. */
  medianMs: number;
  p95Ms: number;
  p99Ms: number;
  longestMs: number;
  /** The most draw calls a frame took, and their mean. */
  mostCalls: number;
  meanCalls: number;
  /** The pixel ratio at the end: the governor lowers it when frames run long. */
  ratio: number;
}

/** The `share` (0 to 1) of sorted numbers: the smallest that so many are no larger than. */
export function quantile(sorted: readonly number[], share: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.ceil(share * sorted.length) - 1)] ?? 0;
}

export function summarize(gaps: readonly number[], calls: readonly number[], ratio: number): FrameReport {
  const sorted = [...gaps].sort((a, b) => a - b);
  const round = (ms: number) => Math.round(ms * 100) / 100;
  return {
    frames: gaps.length,
    medianMs: round(quantile(sorted, 0.5)),
    p95Ms: round(quantile(sorted, 0.95)),
    p99Ms: round(quantile(sorted, 0.99)),
    longestMs: round(sorted.at(-1) ?? 0),
    mostCalls: calls.reduce((most, c) => Math.max(most, c), 0),
    meanCalls: calls.length ? Math.round(calls.reduce((sum, c) => sum + c, 0) / calls.length) : 0,
    ratio,
  };
}

let gaps: number[] = [];
let calls: number[] = [];
let last = 0;
let loop = 0;

/** Starts a recording, anew: every animation frame from now. */
export function recordFrames(): void {
  stopFrames();
  gaps = [];
  calls = [];
  last = 0;
  const each = (now: number) => {
    if (last) {
      gaps.push(now - last);
      calls.push(probeStats().calls);
    }
    last = now;
    loop = requestAnimationFrame(each);
  };
  loop = requestAnimationFrame(each);
}

/** What was recorded so far; the recording goes on. */
export function frameReport(): FrameReport {
  return summarize(gaps, calls, probeStats().ratio);
}

/** Ends the recording and returns it. */
export function stopFrames(): FrameReport {
  cancelAnimationFrame(loop);
  loop = 0;
  return frameReport();
}

/**
 * Resolves with the ms from now until the first frame drawn with a run on screen: called as the title's play is
 * pressed, how long a run takes to open. `running` tells whether a run is on screen.
 */
export function timeOpening(running: () => boolean, drawn: () => number): Promise<number> {
  const from = performance.now();
  return new Promise((done) => {
    let seen = -1;
    const each = () => {
      // The first frame counted after the run is there is one drawn with it.
      if (seen < 0 && running()) seen = drawn();
      if (seen >= 0 && drawn() > seen) done(performance.now() - from);
      else requestAnimationFrame(each);
    };
    requestAnimationFrame(each);
  });
}
