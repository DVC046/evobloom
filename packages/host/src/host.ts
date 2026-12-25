// The Host interface: everything the client may ask of what lasts between runs. Every answer is data;
// no op rejects.
import type { Research, RunSummary } from '@eb/shared/schemas';
import type { Profile, Settings } from '@eb/shared/schemas/profile';
import type { Gains, Recorded, Refusal } from './ops';

/** What a run leaves behind: game-core's summary, one type with the simulation's (@eb/shared's schemas/summary.ts). */
export type { RunSummary };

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

interface Done {
  ok: true;
  profile: Profile;
  saved: boolean;
  problem: SaveProblem | null;
}
/** Nothing was changed; the profile is the latest, which another tab may have saved. */
interface Refused {
  ok: false;
  reason: Refusal;
  profile: Profile;
}
export type Changed = Done | Refused;
export type Finished = (Done & { gains: Gains }) | Refused;

export interface Host {
  load(): Promise<Loaded>;
  saveSettings(settings: Settings): Promise<Changed>;
  /** Counts an ended run, once however often it is told. */
  finishRun(summary: RunSummary, recorded: Recorded): Promise<Finished>;
  research(node: Pick<Research, 'id' | 'cost'>): Promise<Changed>;
  renameSpecies(species: string, name: string): Promise<Changed>;
  favourite(species: string | null): Promise<Changed>;
  /** The mutation runs start with once the research allows it; null starts bare. */
  chooseAdaptation(mutation: string | null): Promise<Changed>;
  /** The lessons a run taught or the player skipped: none shows again. */
  learnLessons(ids: readonly string[]): Promise<Changed>;
  /** The text of a file. */
  exportProfile(): Promise<string>;
  /** Replaces the whole profile, the settings too. */
  importProfile(text: string): Promise<Changed>;
}
