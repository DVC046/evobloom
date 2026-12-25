// Reduced motion and the text's size, asked in one place (docs/systems/client.md#settings). The root element
// carries both as `data-motion` and `data-text`, which tokens.css reads; the scenes ask `useReducedMotion`.
import type { Settings } from '@eb/shared/schemas/profile';
import { create } from 'zustand';
import { useSettings } from './settings';

/** Whether things hold still: the player's choice, or what the device asks for. */
export function isReduced(motion: Settings['motion'], device: boolean): boolean {
  return motion === 'reduced' || device;
}

const useMotion = create<{ reduced: boolean }>(() => ({ reduced: false }));

export const useReducedMotion = (): boolean => useMotion((s) => s.reduced);
export const reducedMotion = (): boolean => useMotion.getState().reduced;

/** Follows the settings and the device from now on. Call it once, before the first render. */
export function watchLook(): void {
  const device = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const apply = () => {
    const { motion, textSize } = useSettings.getState();
    const reduced = isReduced(motion, device.matches);
    root.dataset.motion = reduced ? 'reduced' : 'full';
    root.dataset.text = textSize;
    useMotion.setState({ reduced });
  };
  device.addEventListener('change', apply);
  useSettings.subscribe(apply);
  apply();
}
