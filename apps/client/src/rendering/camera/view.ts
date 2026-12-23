// The camera as numbers (docs/game/11-art-direction.md#camera): from above and behind the creature's
// south, a pitch of 60° and a narrow 24° lens; how much of the pool each layout shows, how it eases out
// as the creature grows, and the follow with its small lead. World x is the screen's right, z points to
// the camera. No three here: CameraRig.tsx applies it, tests read it.
import { clamp } from '@eb/shared';
import type { Layout } from '../../app/screen-class';

export const PITCH_DEG = 60;
export const FOV_DEG = 24;

const RAD = Math.PI / 180;
const TAN_HALF = Math.tan((FOV_DEG / 2) * RAD);

/** From what the camera looks at toward the camera, length 1. */
export const TOWARD_CAMERA = { x: 0, y: Math.sin(PITCH_DEG * RAD), z: Math.cos(PITCH_DEG * RAD) } as const;

/**
 * Per layout: `span`, the world units across the window's short side for the smallest creature, and
 * `x`, `y`, the creature's shift from the window's centre as shares of the window (right and down are
 * positive). Upright, it sits a little above centre: the thumb plays below it.
 */
export const FRAMING: Record<Layout, { span: number; x: number; y: number }> = {
  column: { span: 9, x: 0, y: -0.08 },
  wide: { span: 12, x: 0, y: -0.06 },
  sideways: { span: 9, x: 0, y: 0 },
  docked: { span: 13, x: 0, y: 0 },
};

/** How much further the camera stands at each size class, 1 to 5. */
export const ZOOM_BY_SIZE = [1, 1.15, 1.32, 1.52, 1.75] as const;

/**
 * The follow's feel, in seconds: its lag, how far ahead of the creature it aims, the ease to a new size. Past its
 * own top speed (a burst) the lag grows by `surge` for each share beyond, up to one share: the creature shoots
 * ahead and the camera catches up, instead of jumping with the lead.
 */
export const FOLLOW = { lag: 0.18, lead: 0.35, zoom: 0.6, surge: 1.5 } as const;

/** Where the camera looks on the floor, and how far from there the floor is seen (the shadows cover it). */
export interface Focus {
  x: number;
  z: number;
  reach: number;
}

/** What the camera follows: a place on the floor and a velocity in u/s. */
export interface Followed {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Its own top speed (u/s); without it the lag stays plain. */
  top?: number;
}

/** The follow's lag at a speed of `speed` for a top speed of `top`, both in u/s. */
export function lagOf(speed: number, top: number | undefined): number {
  if (top === undefined || top <= 0) return FOLLOW.lag;
  return FOLLOW.lag * (1 + FOLLOW.surge * clamp(speed / top - 1, 0, 1));
}

export function spanOf(layout: Layout, sizeClass: number): number {
  const i = clamp(Math.round(sizeClass), 1, ZOOM_BY_SIZE.length) - 1;
  return FRAMING[layout].span * (ZOOM_BY_SIZE[i] as number);
}

/** How far the camera stands to show `span` units across the window's short side. */
export function distanceOf(span: number, aspect: number): number {
  return span / (2 * TAN_HALF * Math.min(1, aspect));
}

/** The furthest floor point in view from the point looked at: a far corner, where the view is widest. */
export function reachOf(distance: number, aspect: number): number {
  const top = (PITCH_DEG - FOV_DEG / 2) * RAD;
  const back = distance * (TOWARD_CAMERA.y / Math.tan(top) - TOWARD_CAMERA.z);
  // The top edge's depth along the view's axis, then its half width.
  const depth = distance + back * TOWARD_CAMERA.z;
  return Math.hypot(depth * TAN_HALF * aspect, back);
}

/** Moves `from` toward `to` with a time constant, the same at any frame rate. */
export function ease(from: number, to: number, dt: number, seconds: number): number {
  return to + (from - to) * Math.exp(-dt / seconds);
}

/** One frame of the follow, written into `focus`; `still` (reduced motion) drops the lead. */
export function followStep(focus: Focus, t: Followed, dt: number, still: boolean): void {
  const lead = still ? 0 : FOLLOW.lead;
  const lag = lagOf(Math.hypot(t.vx, t.vz), t.top);
  focus.x = ease(focus.x, t.x + t.vx * lead, dt, lag);
  focus.z = ease(focus.z, t.z + t.vz * lead, dt, lag);
}
