// The player's settings (docs/systems/client.md#settings): part of the profile, kept by the host. A
// zustand store holds them; every consumer reads them from here. They grow with the game: quality,
// sound, motion, the controls, vibration (card M5.C2).
import { DEFAULT_SETTINGS, type Settings } from '@eb/shared/schemas/profile';
import { create } from 'zustand';
import { saveSettings } from '../platform/host';

export const useSettings = create<Settings>(() => DEFAULT_SETTINGS);

/** Takes over the profile's settings, before the first render. */
export function adoptSettings(settings: Settings): void {
  useSettings.setState(settings);
}

export function updateSettings(patch: Partial<Settings>): void {
  useSettings.setState(patch);
  void saveSettings(useSettings.getState());
}
