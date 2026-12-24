// The flow store: which screen is showing. One line per screen; the game itself is a lazy
// chunk behind its own screen, `run`.
import { create } from 'zustand';

export type Screen =
  | 'title'
  | 'settings'
  | 'run'
  | 'result'
  | 'gallery'
  | 'field'
  | 'input'
  | 'creatures'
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
}

interface FlowState {
  screen: Screen;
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
 * `/?watch` a recorded run.
 */
export function initialScreen(search: string, dev: boolean): Screen {
  const params = new URLSearchParams(search);
  if (dev && params.has('play')) return 'run';
  if (dev && params.has('gallery')) return 'gallery';
  if (dev && params.has('field')) return 'field';
  if (dev && params.has('input')) return 'input';
  if (dev && params.has('creatures')) return 'creatures';
  if (dev && params.has('watch')) return 'watch';
  return 'title';
}

const first = initialScreen(globalThis.location?.search ?? '', import.meta.env.DEV);

export const useFlow = create<FlowState>((set) => ({
  screen: first,
  runs: first === 'run' ? 1 : 0,
  result: null,
  go: (screen) => set({ screen }),
  play: () => set((s) => ({ screen: 'run', runs: s.runs + 1 })),
  finish: (result) => set({ screen: 'result', result }),
}));
