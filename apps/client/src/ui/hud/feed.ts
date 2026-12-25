// The HUD's store, written at most ten times a second and only where something changed
// (docs/systems/hud.md#the-hud). The scene calls `tick` once a frame; React reads the store.
import { createStore } from 'zustand/vanilla';
import type { Box } from './edge';
import type { HudState } from './projection';

export const WRITE_SECONDS = 0.1;
/** Frames measured a hair short still make a tenth. */
const HAIR = 1e-6;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** `next` with every part that did not change taken from `now`, so its readers rest; `now` when none did. */
export function settle(now: HudState, next: HudState): HudState {
  const settled = {
    health: same(now.health, next.health) ? now.health : next.health,
    evolution: same(now.evolution, next.evolution) ? now.evolution : next.evolution,
    objective: same(now.objective, next.objective) ? now.objective : next.objective,
    threats: same(now.threats, next.threats) ? now.threats : next.threats,
    compass: same(now.compass, next.compass) ? now.compass : next.compass,
    synergies: same(now.synergies, next.synergies) ? now.synergies : next.synergies,
    event: same(now.event, next.event) ? now.event : next.event,
    eventArrow: same(now.eventArrow, next.eventArrow) ? now.eventArrow : next.eventArrow,
    find: same(now.find, next.find) ? now.find : next.find,
    mark: same(now.mark, next.mark) ? now.mark : next.mark,
  };
  const parts = Object.keys(settled) as (keyof HudState)[];
  return parts.every((part) => settled[part] === now[part]) ? now : settled;
}

export class HudFeed {
  readonly store;
  /** Where the arrows may stand, in client px: the HUD measures it, null until it has. */
  edge: Box | null = null;
  private since = 0;

  constructor(first: HudState) {
    this.store = createStore<HudState>(() => first);
  }

  /** One drawn frame of `seconds`; asks `read` only when a write is due. */
  tick(seconds: number, read: () => HudState): void {
    this.since += seconds;
    if (this.since < WRITE_SECONDS - HAIR) return;
    this.since = 0;
    const now = this.store.getState();
    const next = settle(now, read());
    if (next !== now) this.store.setState(next, true);
  }
}
