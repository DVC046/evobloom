// The flow store: which screen is showing. One line per screen; the game itself is a lazy
// chunk behind its own screen, `run`.
import type { DiscoveryKind } from '@eb/shared/schemas';
import { create } from 'zustand';

export type Screen =
  | 'title'
  | 'main'
  | 'settings'
  | 'run'
  | 'result'
  | 'research'
  | 'archive'
  | 'collection'
  | 'biomes'
  | 'gallery'
  | 'field'
  | 'input'
  | 'creatures'
  | 'portraits'
  | 'watch';

/** A run's end as the result screen shows it: plain data, text keys for names (docs/game/13-ui-ux.md#results). */
export interface RunResult {
  outcome: 'goal' | 'died' | 'quit';
  steps: number;
  sizeClass: number;
  /** The mutations taken, in the order they grew: the content id, the family, the name's key, the rank. */
  mutations: readonly { id: string; family: string; name: string; rank: number }[];
  /** The name's key of what ended a death, or null. */
  killedBy: string | null;
  /** The evolution energy it gathered. */
  energy: number;
  /** Steps of the objective done, of how many. */
  objective: { done: number; of: number };
  /** What the archive did not have, in the order it was met. */
  discoveries: readonly { id: string; kind: DiscoveryKind; name: string }[];
  /** What the run paid, what there is now, and the next research it leads to (null: all is in reach). */
  insight: { gained: number; total: number; next: { name: string; cost: number } | null };
  /** The species of a run that succeeded. */
  species: { id: string; name: string } | null;
}

interface FlowState {
  screen: Screen;
  /** The screen before this one: the keys go on from the door that led there (app/focus.ts). */
  from: Screen | null;
  /** Runs opened this visit: each a new session (the run screen is keyed by it) on the next seed. */
  runs: number;
  /** The last run's end, for the result screen. */
  result: RunResult | null;
  go(screen: Screen): void;
  /** Opens a new run, also over the one on screen (restart). */
  play(): void;
  /** The run on screen has ended: its result shows. */
  finish(result: RunResult): void;
}

/**
 * Development: `/?play=<sample>` opens a run on a sample map, `/?gallery` the interface kit, `/?field` the
 * materials, light and camera, `/?input` the devices, `/?creatures=<page>` every set of the creature's parts,
 * `/?portraits` fifty portraits, `/?watch` a recorded run.
 */
export function initialScreen(search: string, dev: boolean): Screen {
  const params = new URLSearchParams(search);
  if (dev && params.has('play')) return 'run';
  if (dev && params.has('gallery')) return 'gallery';
  if (dev && params.has('field')) return 'field';
  if (dev && params.has('input')) return 'input';
  if (dev && params.has('creatures')) return 'creatures';
  if (dev && params.has('portraits')) return 'portraits';
  if (dev && params.has('watch')) return 'watch';
  return 'title';
}

const first = initialScreen(globalThis.location?.search ?? '', import.meta.env.DEV);

export const useFlow = create<FlowState>((set) => ({
  screen: first,
  from: null,
  runs: first === 'run' ? 1 : 0,
  result: null,
  go: (screen) => set((s) => ({ screen, from: s.screen })),
  play: () => set((s) => ({ screen: 'run', from: s.screen, runs: s.runs + 1 })),
  finish: (result) => set({ screen: 'result', from: 'run', result }),
}));
