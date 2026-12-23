// The flow store: which screen is showing. One line per screen; the game itself is a lazy
// chunk behind its own screen, `run`.
import { create } from 'zustand';

export type Screen = 'title' | 'settings' | 'run' | 'gallery' | 'field' | 'input';

interface FlowState {
  screen: Screen;
  go(screen: Screen): void;
}

/**
 * Development: `/?play=<sample>` opens a run on a sample map, `/?gallery` the interface kit, `/?field` the
 * materials, light and camera, `/?input` the devices.
 */
export function initialScreen(search: string, dev: boolean): Screen {
  const params = new URLSearchParams(search);
  if (dev && params.has('play')) return 'run';
  if (dev && params.has('gallery')) return 'gallery';
  if (dev && params.has('field')) return 'field';
  if (dev && params.has('input')) return 'input';
  return 'title';
}

export const useFlow = create<FlowState>((set) => ({
  screen: initialScreen(globalThis.location?.search ?? '', import.meta.env.DEV),
  go: (screen) => set({ screen }),
}));
