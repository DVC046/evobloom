// The Host interface: everything the client may ask of what lasts between runs. Every answer is data;
// no op rejects. The ops of the archive are typed now and answer `not_yet` until card M4.D1.
import type { Profile, Settings } from '@eb/shared/schemas/profile';

/**
 * What went wrong with the saved profile:
 * - `set_aside`: it could not be read; the text is kept beside the new profile
 * - `recovered`: one copy could not be read, the other could: nothing is lost
 * - `newer`: a newer version of the game wrote it; it is left untouched and this visit is not saved
 * - `full`: the storage has no room; the visit goes on unsaved
 * - `unavailable`: the storage cannot be used at all
 */
export type SaveProblem = 'set_aside' | 'recovered' | 'newer' | 'full' | 'unavailable';

export interface Loaded {
  profile: Profile;
  /** Whether the profile is on the device now. */
  saved: boolean;
  problems: SaveProblem[];
}

export type Changed =
  | { ok: true; profile: Profile; saved: boolean; problem: SaveProblem | null }
  | { ok: false; reason: 'not_yet' };

/** What a run leaves behind. The simulation writes it from card M4.A1 on. */
export interface RunSummary {
  seed: string;
  rulesVersion: string;
  outcome: 'won' | 'lost';
  steps: number;
  discoveries: string[];
}

export interface Host {
  load(): Promise<Loaded>;
  saveSettings(settings: Settings): Promise<Changed>;
  finishRun(summary: RunSummary): Promise<Changed>;
  research(node: string): Promise<Changed>;
  renameSpecies(species: string, name: string): Promise<Changed>;
  favourite(species: string): Promise<Changed>;
  exportProfile(): Promise<{ ok: true; text: string } | { ok: false; reason: 'not_yet' }>;
  importProfile(text: string): Promise<Changed>;
}
