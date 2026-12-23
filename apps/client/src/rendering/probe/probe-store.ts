// What the renderer found (docs/adr/0007-webgpu-renderer-and-tsl.md): which backend three's
// WebGPURenderer got, how many frames it drew and what a frame costs. No three.js import here: the
// title and the dev handle read this, and three stays in the lazy chunk.
import { create } from 'zustand';

export type Backend = 'pending' | 'webgpu' | 'webgl2' | 'none';

export const useProbe = create<{ backend: Backend }>(() => ({ backend: 'pending' }));

export function setBackend(backend: Backend): void {
  useProbe.setState({ backend });
}

/** `?gl=webgl2` forces the fallback (the path most phones' browsers and WebViews take today). */
export function wantsWebGL2(search: string): boolean {
  return new URLSearchParams(search).get('gl') === 'webgl2';
}

/** `?perf` shows the frame's numbers over the canvas, in any build. */
export function wantsPerf(search: string): boolean {
  return new URLSearchParams(search).has('perf');
}

/**
 * The draw calls a frame may cost, the shadow pass included. A full pool needs about 130: nine terrain
 * batches, seven organisms of four slots, food, the creature and six parts, most of them drawn twice.
 */
export const DRAW_BUDGET = 150;

export interface FrameStats {
  /** The pixel ratio drawn at. */
  ratio: number;
  /** Mean time from frame to frame over the last half second, in ms (0 until measured). */
  frameMs: number;
  /** The last frame's draw calls and triangles, the shadow pass included. */
  calls: number;
  triangles: number;
}

// Kept outside the store: a frame must not re-render React.
let frames = 0;
const stats: FrameStats = { ratio: 0, frameMs: 0, calls: 0, triangles: 0 };

export function noteFrame(): void {
  frames++;
}
export function probeFrames(): number {
  return frames;
}
export function noteStats(next: Partial<FrameStats>): void {
  Object.assign(stats, next);
}
export function probeStats(): FrameStats {
  return { ...stats };
}
